import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";

export const jobPostingsTable = pgTable("job_postings", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  title: text("title").notNull(),
  department: text("department"),
  designation: text("designation"),
  description: text("description"),
  requirements: text("requirements"),
  status: text("status").notNull().default("open"),
  deadline: text("deadline"),
  vacancies: integer("vacancies").notNull().default(1),
  employmentType: text("employment_type"),
  salaryFrom: text("salary_from"),
  salaryTo: text("salary_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const applicationsTable = pgTable("applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  jobPostingId: uuid("job_posting_id"),
  applicantName: text("applicant_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  qualification: text("qualification"),
  experience: text("experience"),
  coverLetter: text("cover_letter"),
  status: text("status").notNull().default("pending"),
  notes: text("notes"),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});

export const interviewsTable = pgTable("interviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  applicationId: uuid("application_id"),
  jobPostingId: uuid("job_posting_id"),
  applicantName: text("applicant_name").notNull(),
  jobTitle: text("job_title"),
  interviewDate: text("interview_date"),
  interviewTime: text("interview_time"),
  interviewType: text("interview_type").notNull().default("in-person"),
  interviewers: text("interviewers"),
  venue: text("venue"),
  status: text("status").notNull().default("scheduled"),
  result: text("result").notNull().default("pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
