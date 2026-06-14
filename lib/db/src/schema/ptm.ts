import { pgTable, uuid, text, integer, timestamp, date, boolean } from "drizzle-orm/pg-core";

export const ptmSessionsTable = pgTable("ptm_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  title: text("title").notNull(),
  ptmType: text("ptm_type").notNull().default("individual_single"),
  date: date("date").notNull(),
  venue: text("venue"),
  onlineLink: text("online_link"),
  description: text("description"),
  status: text("status").notNull().default("draft"),
  classId: uuid("class_id"),
  slotDuration: integer("slot_duration").notNull().default(15),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ptmSlotsTable = pgTable("ptm_slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  status: text("status").notNull().default("available"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ptmMeetingsTable = pgTable("ptm_meetings", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull(),
  slotId: uuid("slot_id"),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id"),
  staffId: uuid("staff_id"),
  status: text("status").notNull().default("scheduled"),
  parentAttended: text("parent_attended").notNull().default("unknown"),
  teacherAttended: text("teacher_attended").notNull().default("unknown"),
  scheduledTime: text("scheduled_time"),
  meetingNotes: text("meeting_notes"),
  discussionPoints: text("discussion_points"),
  teacherFeedback: text("teacher_feedback"),
  parentFeedback: text("parent_feedback"),
  actionItems: text("action_items"),
  improvementPlan: text("improvement_plan"),
  followUpRequired: boolean("follow_up_required").notNull().default(false),
  followUpDate: date("follow_up_date"),
  followUpNotes: text("follow_up_notes"),
  aiAgenda: text("ai_agenda"),
  aiRemarks: text("ai_remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ptmAttendeesTable = pgTable("ptm_attendees", {
  id: uuid("id").primaryKey().defaultRandom(),
  meetingId: uuid("meeting_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  relationship: text("relationship").notNull().default("guardian"),
  attended: boolean("attended").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PtmSession  = typeof ptmSessionsTable.$inferSelect;
export type PtmSlot     = typeof ptmSlotsTable.$inferSelect;
export type PtmMeeting  = typeof ptmMeetingsTable.$inferSelect;
export type PtmAttendee = typeof ptmAttendeesTable.$inferSelect;
