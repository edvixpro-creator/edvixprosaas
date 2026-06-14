import {
  pgTable,
  uuid,
  text,
  timestamp,
  unique,
  boolean,
} from "drizzle-orm/pg-core";

export const announcementsTable = pgTable("announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  audience: text("audience").notNull().default("all"),
  classId: uuid("class_id"),
  authorName: text("author_name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  publishAt: timestamp("publish_at", { withTimezone: true }),
  sendSms: boolean("send_sms").notNull().default(false),
  sendEmail: boolean("send_email").notNull().default(false),
  dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
});

export const messageThreadsTable = pgTable("message_threads", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  subject: text("subject").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
});

export const threadParticipantsTable = pgTable("thread_participants", {
  id: uuid("id").primaryKey().defaultRandom(),
  threadId: uuid("thread_id").notNull(),
  membershipId: uuid("membership_id"),
  name: text("name").notNull(),
});

export const messagesTable = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  threadId: uuid("thread_id").notNull(),
  senderMembershipId: uuid("sender_membership_id"),
  senderName: text("sender_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const announcementReadsTable = pgTable(
  "announcement_reads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    announcementId: uuid("announcement_id").notNull(),
    userId: text("user_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("announcement_reads_unique").on(t.announcementId, t.userId)],
);

export const notificationLogsTable = pgTable("notification_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  announcementId: uuid("announcement_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  channel: text("channel").notNull(),
  recipientName: text("recipient_name").notNull(),
  recipientContact: text("recipient_contact").notNull(),
  recipientRole: text("recipient_role").notNull(),
  status: text("status").notNull().default("simulated"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notificationLogReadsTable = pgTable(
  "notification_log_reads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    logId: uuid("log_id").notNull(),
    userId: text("user_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("notification_log_reads_unique").on(t.logId, t.userId)],
);

export type Announcement = typeof announcementsTable.$inferSelect;
export type MessageThread = typeof messageThreadsTable.$inferSelect;
export type ThreadParticipant = typeof threadParticipantsTable.$inferSelect;
export type MessageRow = typeof messagesTable.$inferSelect;
export type NotificationLog = typeof notificationLogsTable.$inferSelect;
export type NotificationLogRead = typeof notificationLogReadsTable.$inferSelect;
