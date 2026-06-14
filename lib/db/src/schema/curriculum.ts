import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  unique,
} from "drizzle-orm/pg-core";

// ── Curriculum Maps ───────────────────────────────────────────────────────────
// A curriculum plan for a specific subject + class + term / academic year
export const curriculumMapsTable = pgTable("curriculum_maps", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  subjectId: uuid("subject_id").notNull(),
  classId: uuid("class_id").notNull(),
  termId: uuid("term_id"),
  academicYear: text("academic_year").notNull(),
  title: text("title").notNull(),
  titleUrdu: text("title_urdu"),
  description: text("description"),
  language: text("language").notNull().default("english"), // english | urdu | both
  totalPeriods: integer("total_periods").notNull().default(0),
  completedPeriods: integer("completed_periods").notNull().default(0),
  status: text("status").notNull().default("draft"), // draft | active | archived
  approvedBy: uuid("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Curriculum Chapters ───────────────────────────────────────────────────────
export const curriculumChaptersTable = pgTable("curriculum_chapters", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  curriculumId: uuid("curriculum_id").notNull(),
  title: text("title").notNull(),
  titleUrdu: text("title_urdu"),
  sequence: integer("sequence").notNull().default(1),
  description: text("description"),
  estimatedPeriods: integer("estimated_periods").notNull().default(0),
  completedPeriods: integer("completed_periods").notNull().default(0),
  status: text("status").notNull().default("pending"), // pending | in_progress | completed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Curriculum Topics ─────────────────────────────────────────────────────────
export const curriculumTopicsTable = pgTable("curriculum_topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  curriculumId: uuid("curriculum_id").notNull(),
  chapterId: uuid("chapter_id").notNull(),
  title: text("title").notNull(),
  titleUrdu: text("title_urdu"),
  sequence: integer("sequence").notNull().default(1),
  description: text("description"),
  type: text("type").notNull().default("theory"), // theory | practical | activity | discussion | assessment
  estimatedPeriods: integer("estimated_periods").notNull().default(1),
  // JSON-encoded arrays stored as text
  learningOutcomes: text("learning_outcomes"),   // JSON: string[]
  learningOutcomesUrdu: text("learning_outcomes_urdu"),
  resources: text("resources"),                  // JSON: {type,url,title}[]
  assessmentType: text("assessment_type"),        // none | quiz | assignment | project
  status: text("status").notNull().default("pending"), // pending | in_progress | completed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Lesson Plans ──────────────────────────────────────────────────────────────
export const lessonPlansTable = pgTable("lesson_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  curriculumId: uuid("curriculum_id"),
  topicId: uuid("topic_id"),
  classId: uuid("class_id").notNull(),
  subjectId: uuid("subject_id").notNull(),
  teacherId: uuid("teacher_id").notNull(),
  title: text("title").notNull(),
  date: date("date", { mode: "string" }).notNull(),
  startTime: text("start_time"),
  endTime: text("end_time"),
  duration: integer("duration"), // minutes
  objectives: text("objectives"),
  objectivesUrdu: text("objectives_urdu"),
  previousKnowledge: text("previous_knowledge"),
  // JSON-encoded for rich structure
  activities: text("activities"),  // JSON: [{phase, activity, duration, method}]
  materials: text("materials"),    // JSON: string[]
  assessment: text("assessment"),
  homework: text("homework"),
  differentiationNotes: text("differentiation_notes"),
  notes: text("notes"),
  language: text("language").notNull().default("english"), // english | urdu | both
  status: text("status").notNull().default("draft"), // draft | submitted | approved | rejected
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  approvedBy: uuid("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  rejectedBy: uuid("rejected_by"),
  rejectedAt: timestamp("rejected_at", { withTimezone: true }),
  reviewerNotes: text("reviewer_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Curriculum Resources ──────────────────────────────────────────────────────
export const curriculumResourcesTable = pgTable("curriculum_resources", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  curriculumId: uuid("curriculum_id"),
  topicId: uuid("topic_id"),
  lessonPlanId: uuid("lesson_plan_id"),
  title: text("title").notNull(),
  titleUrdu: text("title_urdu"),
  type: text("type").notNull().default("link"), // link | document | video | image | activity | worksheet
  url: text("url"),
  description: text("description"),
  language: text("language").notNull().default("english"), // english | urdu | both
  tags: text("tags"), // comma-separated
  isSharedWithStudents: boolean("is_shared_with_students").notNull().default(false),
  isSharedWithParents: boolean("is_shared_with_parents").notNull().default(false),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Topic Progress (per-class completion tracking) ────────────────────────────
export const topicProgressTable = pgTable(
  "topic_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").notNull(),
    topicId: uuid("topic_id").notNull(),
    classId: uuid("class_id").notNull(),
    teacherId: uuid("teacher_id"),
    completedDate: date("completed_date", { mode: "string" }),
    periodsUsed: integer("periods_used").notNull().default(1),
    remarks: text("remarks"),
    studentPerformanceNotes: text("student_performance_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.topicId, t.classId)],
);

// ── Academic Sessions ─────────────────────────────────────────────────────────
export const academicSessionsTable = pgTable("academic_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  academicYear: text("academic_year").notNull(),
  title: text("title").notNull().default("Academic Session"),
  sessionStart: date("session_start", { mode: "string" }).notNull(),
  sessionEnd: date("session_end", { mode: "string" }).notNull(),
  workingDaysPerWeek: integer("working_days_per_week").notNull().default(5),
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Session Vacations ─────────────────────────────────────────────────────────
export const sessionVacationsTable = pgTable("session_vacations", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  sessionId: uuid("session_id").notNull(),
  title: text("title").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Curriculum Subject Teachers ───────────────────────────────────────────────
// Assigns a teacher to a subject in the curriculum context
export const curriculumSubjectTeachersTable = pgTable(
  "curriculum_subject_teachers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id").notNull(),
    subjectId: uuid("subject_id").notNull(),
    staffId: uuid("staff_id").notNull(),
    classId: uuid("class_id"),
    role: text("role").notNull().default("subject_teacher"), // subject_teacher | subject_coordinator | co_teacher
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.schoolId, t.subjectId, t.staffId)],
);

// ── Types ─────────────────────────────────────────────────────────────────────
export type CurriculumMap             = typeof curriculumMapsTable.$inferSelect;
export type CurriculumChapter         = typeof curriculumChaptersTable.$inferSelect;
export type CurriculumTopic           = typeof curriculumTopicsTable.$inferSelect;
export type LessonPlan                = typeof lessonPlansTable.$inferSelect;
export type CurriculumResource        = typeof curriculumResourcesTable.$inferSelect;
export type TopicProgress             = typeof topicProgressTable.$inferSelect;
export type AcademicSession           = typeof academicSessionsTable.$inferSelect;
export type SessionVacation           = typeof sessionVacationsTable.$inferSelect;
export type CurriculumSubjectTeacher  = typeof curriculumSubjectTeachersTable.$inferSelect;
