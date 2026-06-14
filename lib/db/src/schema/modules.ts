import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  date,
  unique,
} from "drizzle-orm/pg-core";

// ── Date Sheet ──────────────────────────────────────────────────────────────
export const dateSheetEntriesTable = pgTable("date_sheet_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  examName: text("exam_name").notNull(),
  examId: uuid("exam_id"),
  classId: uuid("class_id"),
  className: text("class_name"),
  sectionId: uuid("section_id"),
  sectionName: text("section_name"),
  subjectId: uuid("subject_id"),
  subjectName: text("subject_name"),
  examDate: date("exam_date", { mode: "string" }).notNull(),
  startTime: text("start_time"),
  endTime: text("end_time"),
  duration: integer("duration"),
  venue: text("venue"),
  notes: text("notes"),
  status: text("status").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Payroll ──────────────────────────────────────────────────────────────────
export const payrollRecordsTable = pgTable("payroll_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  month: text("month").notNull(),
  basicSalary: doublePrecision("basic_salary").notNull().default(0),
  allowances: doublePrecision("allowances").notNull().default(0),
  deductions: doublePrecision("deductions").notNull().default(0),
  netSalary: doublePrecision("net_salary").notNull().default(0),
  grossSalary: doublePrecision("gross_salary").notNull().default(0),
  holdDeduction: doublePrecision("hold_deduction").notNull().default(0),
  loanDeduction: doublePrecision("loan_deduction").notNull().default(0),
  advanceDeduction: doublePrecision("advance_deduction").notNull().default(0),
  presentDays: integer("present_days"),
  attendanceDays: integer("attendance_days"),
  status: text("status").notNull().default("draft"),  // draft | reviewed | approved | paid
  paidAt: timestamp("paid_at", { withTimezone: true }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Salary Structure ──────────────────────────────────────────────────────────
export const salaryStructuresTable = pgTable("salary_structures", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  basicSalary: doublePrecision("basic_salary").notNull().default(0),
  houseRent: doublePrecision("house_rent").notNull().default(0),
  medicalAllowance: doublePrecision("medical_allowance").notNull().default(0),
  conveyanceAllowance: doublePrecision("conveyance_allowance").notNull().default(0),
  specialAllowance: doublePrecision("special_allowance").notNull().default(0),
  otherAllowance: doublePrecision("other_allowance").notNull().default(0),
  incomeTax: doublePrecision("income_tax").notNull().default(0),
  providentFund: doublePrecision("provident_fund").notNull().default(0),
  eobiContribution: doublePrecision("eobi_contribution").notNull().default(0),
  otherDeduction: doublePrecision("other_deduction").notNull().default(0),
  effectiveFrom: date("effective_from", { mode: "string" }),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Security Hold ─────────────────────────────────────────────────────────────
export const securityHoldsTable = pgTable("security_holds", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  holdType: text("hold_type").notNull().default("fixed"),  // fixed | percentage
  fixedAmount: doublePrecision("fixed_amount"),
  percentage: doublePrecision("percentage"),
  monthlyDeduction: doublePrecision("monthly_deduction").notNull().default(0),
  totalAccumulated: doublePrecision("total_accumulated").notNull().default(0),
  totalReleased: doublePrecision("total_released").notNull().default(0),
  balance: doublePrecision("balance").notNull().default(0),
  startDate: date("start_date", { mode: "string" }),
  notes: text("notes"),
  status: text("status").notNull().default("active"),  // active | partial_release | released
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Hold Ledger ───────────────────────────────────────────────────────────────
export const holdLedgerTable = pgTable("hold_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  holdId: uuid("hold_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  month: text("month"),
  type: text("type").notNull().default("deduction"),  // deduction | release
  amount: doublePrecision("amount").notNull().default(0),
  runningBalance: doublePrecision("running_balance").notNull().default(0),
  reference: text("reference"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Loans & Advances ──────────────────────────────────────────────────────────
export const loansTable = pgTable("loans", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  loanType: text("loan_type").notNull().default("loan"),  // loan | advance
  principalAmount: doublePrecision("principal_amount").notNull().default(0),
  remainingBalance: doublePrecision("remaining_balance").notNull().default(0),
  monthlyInstallment: doublePrecision("monthly_installment").notNull().default(0),
  startMonth: text("start_month"),
  purpose: text("purpose"),
  status: text("status").notNull().default("active"),  // active | settled
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Final Settlement ──────────────────────────────────────────────────────────
export const settlementsTable = pgTable("settlements", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  settlementDate: date("settlement_date", { mode: "string" }),
  lastWorkingDay: date("last_working_day", { mode: "string" }),
  pendingSalary: doublePrecision("pending_salary").notNull().default(0),
  securityHoldBalance: doublePrecision("security_hold_balance").notNull().default(0),
  loanBalance: doublePrecision("loan_balance").notNull().default(0),
  otherDeductions: doublePrecision("other_deductions").notNull().default(0),
  gratuity: doublePrecision("gratuity").notNull().default(0),
  netSettlement: doublePrecision("net_settlement").notNull().default(0),
  status: text("status").notNull().default("draft"),  // draft | approved | paid
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Salary Increments ─────────────────────────────────────────────────────────
export const salaryIncrementsTable = pgTable("salary_increments", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  incrementDate: date("increment_date", { mode: "string" }).notNull(),
  incrementType: text("increment_type").notNull().default("fixed"), // fixed | percentage
  previousSalary: doublePrecision("previous_salary").notNull().default(0),
  incrementValue: doublePrecision("increment_value").notNull().default(0),
  newSalary: doublePrecision("new_salary").notNull().default(0),
  reason: text("reason"),
  approvedBy: text("approved_by"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Payroll Audit Log ─────────────────────────────────────────────────────────
export const payrollAuditTable = pgTable("payroll_audit", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  staffId: uuid("staff_id"),
  action: text("action").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  description: text("description"),
  amount: doublePrecision("amount"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Accounting ────────────────────────────────────────────────────────────────
export const accountingEntriesTable = pgTable("accounting_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  type: text("type").notNull(),           // income | expense
  category: text("category").notNull(),
  description: text("description"),
  amount: doublePrecision("amount").notNull().default(0),
  entryDate: date("entry_date", { mode: "string" }).notNull(),
  reference: text("reference"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Payroll Policy ────────────────────────────────────────────────────────────
export const payrollPolicyTable = pgTable("payroll_policy", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull().unique(),
  absentDeductionEnabled: boolean("absent_deduction_enabled").notNull().default(true),
  absentDeductionType: text("absent_deduction_type").notNull().default("per_day_percentage"),
  absentDeductionValue: doublePrecision("absent_deduction_value").notNull().default(100),
  leaveDeductionEnabled: boolean("leave_deduction_enabled").notNull().default(true),
  leaveDeductionType: text("leave_deduction_type").notNull().default("per_day_percentage"),
  leaveAllowedMonthly: integer("leave_allowed_monthly").notNull().default(1),
  leaveDeductionValue: doublePrecision("leave_deduction_value").notNull().default(100),
  lateArrivalDeductionEnabled: boolean("late_arrival_deduction_enabled").notNull().default(true),
  lateArrivalDeductionType: text("late_arrival_deduction_type").notNull().default("per_day_percentage"),
  lateArrivalAllowedMonthly: integer("late_arrival_allowed_monthly").notNull().default(0),
  lateArrivalDeductionValue: doublePrecision("late_arrival_deduction_value").notNull().default(33),
  shortLeaveDeductionEnabled: boolean("short_leave_deduction_enabled").notNull().default(true),
  shortLeaveDeductionType: text("short_leave_deduction_type").notNull().default("per_day_percentage"),
  shortLeaveAllowedMonthly: integer("short_leave_allowed_monthly").notNull().default(0),
  shortLeaveDeductionValue: doublePrecision("short_leave_deduction_value").notNull().default(50),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── HR Settings (generic section KV store) ───────────────────────────────────
export const hrSettingsTable = pgTable("hr_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  section: text("section").notNull(),
  data: text("data").notNull().default("{}"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── CMS Categories ────────────────────────────────────────────────────────────
export const cmsCategoriesTable = pgTable("cms_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── CMS Content ──────────────────────────────────────────────────────────────
// Platform-owner managed content: blog posts, help articles, announcements,
// testimonials, static pages, FAQs, and navigation items.
export const cmsContentTable = pgTable("cms_content", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull().default("post"), // post | article | announcement | testimonial | page | faq | nav
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  body: text("body").notNull().default(""),
  excerpt: text("excerpt"),
  status: text("status").notNull().default("draft"), // draft | published | archived | scheduled
  author: text("author"),
  tags: text("tags"),
  coverImageUrl: text("cover_image_url"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  // SEO fields
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  ogImageUrl: text("og_image_url"),
  canonicalUrl: text("canonical_url"),
  // Publishing controls
  isFeatured: boolean("is_featured").notNull().default(false),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  sortOrder: integer("sort_order").notNull().default(0),
  viewCount: integer("view_count").notNull().default(0),
  categoryId: uuid("category_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── CMS Revisions ─────────────────────────────────────────────────────────────
export const cmsRevisionsTable = pgTable("cms_revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  contentId: uuid("content_id").notNull(),
  snapshot: text("snapshot").notNull().default("{}"), // JSON
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: text("created_by"),
});

// ── CMS Media ─────────────────────────────────────────────────────────────────
export const cmsMediaTable = pgTable("cms_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  mimeType: text("mime_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Module Visibility ──────────────────────────────────────────────────────────
// Per-school, per-role toggle for each module/widget key.
// Absence of a row means the module is enabled by default.
export const moduleVisibilityTable = pgTable("module_visibility", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  role: text("role").notNull(),       // admin | teacher | student | parent
  moduleKey: text("module_key").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  uniq: unique().on(t.schoolId, t.role, t.moduleKey),
}));

// ── Campus Setting (school_settings) ──────────────────────────────────────────
// Extends the core schools table; additional per-school config lives here.
export const campusSettingsTable = pgTable("campus_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull().unique(),
  academicYear: text("academic_year"),
  timezone: text("timezone"),
  currency: text("currency").default("PKR"),
  motto: text("motto"),
  principalName: text("principal_name"),
  workingDays: integer("working_days").default(5),
  sessionStartMonth: integer("session_start_month").default(4),
  admissionPrefix: text("admission_prefix").default("ADM"),
  twilioAccountSid: text("twilio_account_sid"),
  twilioAuthToken: text("twilio_auth_token"),
  twilioFromNumber: text("twilio_from_number"),
  resendApiKey: text("resend_api_key"),
  resendFromEmail: text("resend_from_email"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const performanceRemarkConfigsTable = pgTable("performance_remark_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  grade: text("grade").notNull(),
  markFrom: integer("mark_from").notNull(),
  markUpto: integer("mark_upto").notNull(),
  icon: text("icon").notNull().default("⭐"),
  remarksComment: text("remarks_comment").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const performancePermissionsTable = pgTable("performance_permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull().unique(),
  viewByTeacher: boolean("view_by_teacher").notNull().default(true),
  viewByStudent: boolean("view_by_student").notNull().default(false),
  viewByParent: boolean("view_by_parent").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
