import { db, schoolsTable, subscriptionInvoicesTable, announcementsTable } from "@workspace/db";
import { eq, inArray, lt, and, isNull, lte, or } from "drizzle-orm";
import { logger } from "./logger";
import { dispatchAnnouncementNotifications } from "./announcements";

async function expireOverdueSubscriptions(): Promise<void> {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

  // Find distinct school IDs that have an unpaid invoice past due date
  const overdueRows = await db
    .selectDistinct({ schoolId: subscriptionInvoicesTable.schoolId })
    .from(subscriptionInvoicesTable)
    .where(
      and(
        eq(subscriptionInvoicesTable.status, "unpaid"),
        lt(subscriptionInvoicesTable.dueDate, today),
      ),
    );

  if (overdueRows.length === 0) return;

  const schoolIds = overdueRows
    .map((r) => r.schoolId)
    .filter((id): id is string => !!id);

  // Transition active/trial schools to past_due (suspended schools stay suspended)
  const expired = await db
    .update(schoolsTable)
    .set({ subscriptionStatus: "past_due" })
    .where(
      and(
        inArray(schoolsTable.id, schoolIds),
        inArray(schoolsTable.subscriptionStatus, ["active", "trial"]),
      ),
    )
    .returning({ id: schoolsTable.id, name: schoolsTable.name });

  if (expired.length > 0) {
    logger.info(
      { count: expired.length, schools: expired.map((s) => s.name) },
      "Auto-expired overdue subscriptions",
    );
  }
}

async function publishScheduledAnnouncements(): Promise<void> {
  const now = new Date();

  // Find scheduled announcements whose publishAt has arrived and haven't been dispatched yet
  const due = await db
    .select({
      id: announcementsTable.id,
      schoolId: announcementsTable.schoolId,
      sendSms: announcementsTable.sendSms,
      sendEmail: announcementsTable.sendEmail,
      audience: announcementsTable.audience,
      classId: announcementsTable.classId,
    })
    .from(announcementsTable)
    .where(
      and(
        // Has a scheduled publish time that has now passed
        lte(announcementsTable.publishAt, now),
        // Not null publish time (i.e., was actually scheduled, not immediate)
        or(isNull(announcementsTable.dispatchedAt)),
      ),
    );

  if (due.length === 0) return;

  logger.info({ count: due.length }, "Publishing scheduled announcements");

  for (const ann of due) {
    try {
      await dispatchAnnouncementNotifications(
        ann.id,
        ann.schoolId,
        ann.sendSms,
        ann.sendEmail,
        ann.audience,
        ann.classId,
      );
    } catch (err) {
      logger.error({ err, announcementId: ann.id }, "Failed to dispatch scheduled announcement");
    }
  }
}

export function startScheduler(): void {
  // Run immediately when server boots
  expireOverdueSubscriptions().catch((err) =>
    logger.error({ err }, "Scheduler error on startup"),
  );
  publishScheduledAnnouncements().catch((err) =>
    logger.error({ err }, "Announcement scheduler error on startup"),
  );

  // Subscription expiry: check every hour
  setInterval(() => {
    expireOverdueSubscriptions().catch((err) =>
      logger.error({ err }, "Scheduler error"),
    );
  }, 60 * 60 * 1000);

  // Scheduled announcements: check every minute
  setInterval(() => {
    publishScheduledAnnouncements().catch((err) =>
      logger.error({ err }, "Announcement scheduler error"),
    );
  }, 60 * 1000);

  logger.info("Schedulers started (subscriptions: 1h, announcements: 1m)");
}
