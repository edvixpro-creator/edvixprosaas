import { pgTable, uuid, text, timestamp, date, unique } from "drizzle-orm/pg-core";

export const staffAcademicRecordsTable = pgTable("staff_academic_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  staffId: uuid("staff_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  degree: text("degree"),
  year: text("year"),
  rollNo: text("roll_no"),
  marks: text("marks"),
  institute: text("institute"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffWorkExperienceTable = pgTable("staff_work_experience", {
  id: uuid("id").primaryKey().defaultRandom(),
  staffId: uuid("staff_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  designation: text("designation"),
  fromDate: text("from_date"),
  toDate: text("to_date"),
  institute: text("institute"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffAttendanceTable = pgTable(
  "staff_attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    staffId: uuid("staff_id").notNull(),
    schoolId: uuid("school_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    status: text("status").notNull(), // present, absent, late, halfday, leave, holiday
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.staffId, t.date)],
);
