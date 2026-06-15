import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  date,
  numeric,
  unique,
} from "drizzle-orm/pg-core";

export const classesTable = pgTable("classes", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  gradeLevel: text("grade_level"),
  section: text("section"),
  classTeacherId: uuid("class_teacher_id"),
  inchargeId: uuid("incharge_id"),
  academicYear: text("academic_year"),
  fee: doublePrecision("fee").notNull().default(0),
  examMarkingSystem: text("exam_marking_system").default("grade_based"),
  sequence: integer("sequence"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sectionsTable = pgTable("sections", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  classId: uuid("class_id").notNull(),
  name: text("name").notNull(),
  displayOrder: doublePrecision("display_order").notNull().default(1),
  inchargeId: uuid("incharge_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const subjectsTable = pgTable("subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  code: text("code"),
  classId: uuid("class_id"),
  passingPercentage: numeric("passing_percentage", { precision: 5, scale: 2 }),
});

export const termsTable = pgTable("terms", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  academicYear: text("academic_year"),
  startDate: date("start_date", { mode: "string" }),
  endDate: date("end_date", { mode: "string" }),
  resultDate: date("result_date", { mode: "string" }),
  isCurrent: boolean("is_current").notNull().default(false),
  classId: uuid("class_id"),
  passingPercentage: numeric("passing_percentage", { precision: 5, scale: 2 }),
  finalWeightage: numeric("final_weightage", { precision: 5, scale: 2 }),
  details: text("details"),
});

export const attendanceTable = pgTable(
  "attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").notNull(),
    classId: uuid("class_id").notNull(),
    studentId: uuid("student_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    status: text("status").notNull(),
  },
  (t) => [unique().on(t.studentId, t.date)],
);

export const examsTable = pgTable("exams", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  termId: uuid("term_id"),
  subjectId: uuid("subject_id"),
  classId: uuid("class_id"),
  sectionId: uuid("section_id"),
  maxMarks: doublePrecision("max_marks").notNull().default(100),
  passingMarks: doublePrecision("passing_marks"),
  date: date("date", { mode: "string" }),
  category: text("category").notNull().default("test"),
  examType: text("exam_type"),
  status: text("status").notNull().default("draft"),
  venue: text("venue"),
  duration: integer("duration"),
  description: text("description"),
  startDate: date("start_date", { mode: "string" }),
  endDate: date("end_date", { mode: "string" }),
  resultDate: date("result_date", { mode: "string" }),
  finalWeightage: doublePrecision("final_weightage"),
  multiClassIds: text("multi_class_ids"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const gradesTable = pgTable(
  "grades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").notNull(),
    examId: uuid("exam_id").notNull(),
    studentId: uuid("student_id").notNull(),
    marks: doublePrecision("marks"),
    isAbsent: boolean("is_absent").notNull().default(false),
    teacherRemarks: text("teacher_remarks"),
  },
  (t) => [unique().on(t.examId, t.studentId)],
);

export const gradeConfigTable = pgTable(
  "grade_config",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").notNull(),
    label: text("label").notNull(),
    minPercent: doublePrecision("min_percent").notNull(),
    maxPercent: doublePrecision("max_percent").notNull(),
    gpa: doublePrecision("gpa").notNull().default(0),
    description: text("description"),
    colorHex: text("color_hex"),
  },
  (t) => [unique().on(t.schoolId, t.label)],
);

export const timetableTable = pgTable("timetable_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  classId: uuid("class_id").notNull(),
  subjectId: uuid("subject_id"),
  teacherId: uuid("teacher_id"),
  dayOfWeek: integer("day_of_week").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  room: text("room"),
  periodId: uuid("period_id"),
  roomId: uuid("room_id"),
  subjectColor: text("subject_color"),
  notes: text("notes"),
  sectionId: uuid("section_id"),
});

export const timetablePeriodsTable = pgTable("timetable_periods", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  isBreak: boolean("is_break").notNull().default(false),
  sequence: integer("sequence").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const timetableRoomsTable = pgTable("timetable_rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull().default("classroom"),
  capacity: integer("capacity"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const performanceTestsTable = pgTable("performance_tests", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  testType: text("test_type").default("class_test"),
  date: date("date", { mode: "string" }),
  classId: uuid("class_id"),
  subjectId: uuid("subject_id"),
  maxMarks: doublePrecision("max_marks").notNull().default(100),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const performanceResultsTable = pgTable(
  "performance_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").notNull(),
    testId: uuid("test_id").notNull(),
    studentId: uuid("student_id").notNull(),
    marks: doublePrecision("marks"),
    grade: text("grade"),
    remarks: text("remarks"),
    isAbsent: boolean("is_absent").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.testId, t.studentId)],
);

export type ClassRoom = typeof classesTable.$inferSelect;
export type Section = typeof sectionsTable.$inferSelect;
export type Subject = typeof subjectsTable.$inferSelect;
export type Term = typeof termsTable.$inferSelect;
export type Attendance = typeof attendanceTable.$inferSelect;
export type Exam = typeof examsTable.$inferSelect;
export type Grade = typeof gradesTable.$inferSelect;
export type GradeConfig = typeof gradeConfigTable.$inferSelect;
export type TimetableEntry = typeof timetableTable.$inferSelect;
export type TimetablePeriod = typeof timetablePeriodsTable.$inferSelect;
export type TimetableRoom = typeof timetableRoomsTable.$inferSelect;
