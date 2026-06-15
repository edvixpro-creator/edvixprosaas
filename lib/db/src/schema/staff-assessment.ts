import { pgTable, uuid, text, timestamp, integer, doublePrecision, boolean } from "drizzle-orm/pg-core";

export const staffAssessmentCyclesTable = pgTable("staff_assessment_cycles", {
  id:          uuid("id").primaryKey().defaultRandom(),
  schoolId:    uuid("school_id").notNull(),
  name:        text("name").notNull(),
  type:        text("type").notNull().default("annual"),
  startDate:   text("start_date").notNull(),
  endDate:     text("end_date").notNull(),
  status:      text("status").notNull().default("draft"),
  description: text("description"),
  createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffAssessmentCriteriaTable = pgTable("staff_assessment_criteria", {
  id:          uuid("id").primaryKey().defaultRandom(),
  schoolId:    uuid("school_id").notNull(),
  cycleId:     uuid("cycle_id").notNull(),
  name:        text("name").notNull(),
  category:    text("category").notNull().default("general"),
  weightage:   integer("weightage").notNull().default(10),
  maxScore:    integer("max_score").notNull().default(10),
  description: text("description"),
  createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffAssessmentsTable = pgTable("staff_assessments", {
  id:             uuid("id").primaryKey().defaultRandom(),
  schoolId:       uuid("school_id").notNull(),
  cycleId:        uuid("cycle_id").notNull(),
  staffId:        uuid("staff_id").notNull(),
  assessorType:   text("assessor_type").notNull().default("principal"),
  assessorId:     uuid("assessor_id"),
  status:         text("status").notNull().default("pending"),
  overallScore:   doublePrecision("overall_score"),
  overallGrade:   text("overall_grade"),
  overallPercent: doublePrecision("overall_percent"),
  aiRemarks:      text("ai_remarks"),
  notes:          text("notes"),
  createdAt:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt:      timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffAssessmentScoresTable = pgTable("staff_assessment_scores", {
  id:           uuid("id").primaryKey().defaultRandom(),
  assessmentId: uuid("assessment_id").notNull(),
  criterionId:  uuid("criterion_id").notNull(),
  score:        doublePrecision("score").notNull().default(0),
  remarks:      text("remarks"),
  createdAt:    timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffCertSettingsTable = pgTable("staff_cert_settings", {
  id:                    uuid("id").primaryKey().defaultRandom(),
  schoolId:              uuid("school_id").notNull().unique(),
  certTitle:             text("cert_title").notNull().default("Certificate of Excellence"),
  certBody:              text("cert_body").notNull().default("This is to proudly certify that"),
  signerName:            text("signer_name").notNull().default(""),
  signerDesignation:     text("signer_designation").notNull().default("Principal"),
  backgroundImageBase64: text("background_image_base64"),
  updatedAt:             timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
