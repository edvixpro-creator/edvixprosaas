import {
  db,
  announcementsTable,
  studentsTable,
  guardianStudentsTable,
  guardiansTable,
  staffTable,
  notificationLogsTable,
  campusSettingsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "./logger";

type NotifRecipient = {
  name: string;
  role: "student" | "parent" | "teacher";
  email: string | null;
  phone: string | null;
};

export async function resolveRecipients(
  schoolId: string,
  audience: string,
  classId: string | null | undefined,
): Promise<NotifRecipient[]> {
  const recipients: NotifRecipient[] = [];

  const wantStudents = audience === "all" || audience === "students" || audience === "class";
  const wantParents = audience === "all" || audience === "parents" || audience === "class";
  const wantTeachers = audience === "all" || audience === "teachers";

  if (wantStudents) {
    const rows = await db
      .select({
        id: studentsTable.id,
        firstName: studentsTable.firstName,
        lastName: studentsTable.lastName,
        email: studentsTable.email,
        classId: studentsTable.classId,
      })
      .from(studentsTable)
      .where(
        and(
          eq(studentsTable.schoolId, schoolId),
          eq(studentsTable.status, "active"),
        ),
      );
    for (const s of rows) {
      if (audience === "class" && classId && s.classId !== classId) continue;
      recipients.push({
        name: `${s.firstName} ${s.lastName}`.trim(),
        role: "student",
        email: s.email ?? null,
        phone: null,
      });
    }
  }

  if (wantParents) {
    const studentRows = await db
      .select({
        id: studentsTable.id,
        classId: studentsTable.classId,
        guardianEmail: studentsTable.guardianEmail,
        guardianPhone: studentsTable.guardianPhone,
        guardianName: studentsTable.guardianName,
      })
      .from(studentsTable)
      .where(
        and(
          eq(studentsTable.schoolId, schoolId),
          eq(studentsTable.status, "active"),
        ),
      );

    const seen = new Set<string>();
    for (const s of studentRows) {
      if (audience === "class" && classId && s.classId !== classId) continue;
      const contact = s.guardianEmail || s.guardianPhone;
      if (!contact) continue;
      if (seen.has(contact)) continue;
      seen.add(contact);
      recipients.push({
        name: s.guardianName || "Parent/Guardian",
        role: "parent",
        email: s.guardianEmail ?? null,
        phone: s.guardianPhone ?? null,
      });
    }

    const guardianRows = await db
      .select({
        id: guardiansTable.id,
        firstName: guardiansTable.firstName,
        lastName: guardiansTable.lastName,
        email: guardiansTable.email,
        phone: guardiansTable.phone,
        studentId: guardianStudentsTable.studentId,
      })
      .from(guardiansTable)
      .innerJoin(
        guardianStudentsTable,
        eq(guardianStudentsTable.guardianId, guardiansTable.id),
      )
      .innerJoin(
        studentsTable,
        eq(studentsTable.id, guardianStudentsTable.studentId),
      )
      .where(
        and(
          eq(guardiansTable.schoolId, schoolId),
          eq(studentsTable.status, "active"),
        ),
      );

    for (const g of guardianRows) {
      if (audience === "class" && classId) {
        const [s] = await db
          .select({ classId: studentsTable.classId })
          .from(studentsTable)
          .where(eq(studentsTable.id, g.studentId));
        if (!s || s.classId !== classId) continue;
      }
      const contact = g.email || g.phone;
      if (!contact || seen.has(contact)) continue;
      seen.add(contact);
      recipients.push({
        name: `${g.firstName} ${g.lastName}`.trim(),
        role: "parent",
        email: g.email ?? null,
        phone: g.phone ?? null,
      });
    }
  }

  if (wantTeachers) {
    const staffRows = await db
      .select({
        firstName: staffTable.firstName,
        lastName: staffTable.lastName,
        email: staffTable.email,
        mobileNumber: staffTable.mobileNumber,
        phone: staffTable.phone,
      })
      .from(staffTable)
      .where(
        and(
          eq(staffTable.schoolId, schoolId),
          eq(staffTable.status, "active"),
        ),
      );
    for (const st of staffRows) {
      recipients.push({
        name: `${st.firstName} ${st.lastName}`.trim(),
        role: "teacher",
        email: st.email ?? null,
        phone: st.mobileNumber ?? st.phone ?? null,
      });
    }
  }

  return recipients;
}

export async function dispatchAnnouncementNotifications(
  announcementId: string,
  schoolId: string,
  sendSms: boolean,
  sendEmail: boolean,
  audience: string,
  classId: string | null | undefined,
): Promise<void> {
  if (!sendSms && !sendEmail) return;

  const [[ann], [campusSettings], recipients] = await Promise.all([
    db
      .select({ title: announcementsTable.title, body: announcementsTable.body })
      .from(announcementsTable)
      .where(eq(announcementsTable.id, announcementId)),
    db
      .select()
      .from(campusSettingsTable)
      .where(eq(campusSettingsTable.schoolId, schoolId)),
    resolveRecipients(schoolId, audience, classId),
  ]);

  const title = ann?.title ?? "";
  const body = ann?.body ?? "";

  const twilioSid = campusSettings?.twilioAccountSid ?? null;
  const twilioToken = campusSettings?.twilioAuthToken ?? null;
  const twilioFrom = campusSettings?.twilioFromNumber ?? null;
  const resendKey = campusSettings?.resendApiKey ?? null;
  const resendFrom = campusSettings?.resendFromEmail ?? "notifications@schoolsphere.app";

  const dispatchResults = await Promise.all(
    recipients.flatMap((r) => {
      const tasks: Promise<{
        announcementId: string;
        schoolId: string;
        channel: string;
        recipientName: string;
        recipientContact: string;
        recipientRole: string;
        status: string;
        errorMessage: string | null;
      }>[] = [];

      if (sendEmail && r.email) {
        tasks.push(
          (async () => {
            let status = "simulated";
            let errorMessage: string | null = null;
            if (resendKey) {
              try {
                const resp = await fetch("https://api.resend.com/emails", {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${resendKey}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    from: resendFrom,
                    to: [r.email],
                    subject: title,
                    text: body,
                  }),
                });
                if (resp.ok) {
                  status = "sent";
                } else {
                  const txt = await resp.text().catch(() => resp.statusText);
                  status = "failed";
                  errorMessage = `HTTP ${resp.status}: ${txt}`.slice(0, 500);
                }
              } catch (err) {
                status = "failed";
                errorMessage = String(err).slice(0, 500);
              }
            }
            return {
              announcementId,
              schoolId,
              channel: "email",
              recipientName: r.name,
              recipientContact: r.email!,
              recipientRole: r.role,
              status,
              errorMessage,
            };
          })(),
        );
      }

      if (sendSms && r.phone) {
        tasks.push(
          (async () => {
            let status = "simulated";
            let errorMessage: string | null = null;
            if (twilioSid && twilioToken && twilioFrom) {
              try {
                const params = new URLSearchParams({
                  From: twilioFrom,
                  To: r.phone!,
                  Body: `${title}\n\n${body}`,
                });
                const resp = await fetch(
                  `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
                  {
                    method: "POST",
                    headers: {
                      Authorization: `Basic ${Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64")}`,
                      "Content-Type": "application/x-www-form-urlencoded",
                    },
                    body: params.toString(),
                  },
                );
                if (resp.ok) {
                  status = "sent";
                } else {
                  const txt = await resp.text().catch(() => resp.statusText);
                  status = "failed";
                  errorMessage = `HTTP ${resp.status}: ${txt}`.slice(0, 500);
                }
              } catch (err) {
                status = "failed";
                errorMessage = String(err).slice(0, 500);
              }
            }
            return {
              announcementId,
              schoolId,
              channel: "sms",
              recipientName: r.name,
              recipientContact: r.phone!,
              recipientRole: r.role,
              status,
              errorMessage,
            };
          })(),
        );
      }

      return tasks;
    }),
  );

  if (dispatchResults.length > 0) {
    await db.insert(notificationLogsTable).values(dispatchResults);
  }

  await db
    .update(announcementsTable)
    .set({ dispatchedAt: new Date() })
    .where(eq(announcementsTable.id, announcementId));

  logger.info(
    { announcementId, dispatched: dispatchResults.length },
    "Dispatched announcement notifications",
  );
}
