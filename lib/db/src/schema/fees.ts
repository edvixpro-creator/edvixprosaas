import {
  pgTable,
  uuid,
  text,
  doublePrecision,
  timestamp,
  date,
  boolean,
  integer,
} from "drizzle-orm/pg-core";

export const feeHeadsTable = pgTable("fee_heads", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull().default("other"),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  feeType: text("fee_type").notNull().default("monthly"),
  isRefundable: boolean("is_refundable").notNull().default(false),
  isSecurity: boolean("is_security").notNull().default(false),
  taxApplicable: boolean("tax_applicable").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const feeStructuresTable = pgTable("fee_structures", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  name: text("name").notNull(),
  classId: uuid("class_id"),
  termId: uuid("term_id"),
  feeHeadId: uuid("fee_head_id"),
  month: text("month"),
  amount: doublePrecision("amount").notNull(),
  dueDate: date("due_date", { mode: "string" }),
  lateFineType: text("late_fine_type"),
  lateFineAmount: doublePrecision("late_fine_amount"),
  lateFineAfterDays: integer("late_fine_after_days"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const feeInvoicesTable = pgTable("fee_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  feeStructureId: uuid("fee_structure_id"),
  feeHeadId: uuid("fee_head_id"),
  month: text("month"),
  description: text("description").notNull(),
  amount: doublePrecision("amount").notNull(),
  amountPaid: doublePrecision("amount_paid").notNull().default(0),
  fineAmount: doublePrecision("fine_amount").notNull().default(0),
  concessionAmount: doublePrecision("concession_amount").notNull().default(0),
  status: text("status").notNull().default("unpaid"),
  dueDate: date("due_date", { mode: "string" }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const feePaymentsTable = pgTable("fee_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  invoiceId: uuid("invoice_id").notNull(),
  studentId: uuid("student_id"),
  amount: doublePrecision("amount").notNull(),
  method: text("method"),
  reference: text("reference"),
  receivedBy: text("received_by"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const feeConcessionsTable = pgTable("fee_concessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  invoiceId: uuid("invoice_id"),
  type: text("type").notNull().default("fixed"),
  amount: doublePrecision("amount").notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const feeReceiptsTable = pgTable("fee_receipts", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  receiptNo: text("receipt_no").notNull(),
  invoiceIds: text("invoice_ids").array().notNull().default([]),
  totalAmount: doublePrecision("total_amount").notNull(),
  method: text("method").notNull().default("cash"),
  receivedBy: text("received_by"),
  notes: text("notes"),
  printCount: integer("print_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feeRefundsTable = pgTable("fee_refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  invoiceId: uuid("invoice_id"),
  receiptId: uuid("receipt_id"),
  refundNo: text("refund_no").notNull(),
  amount: doublePrecision("amount").notNull(),
  reason: text("reason"),
  status: text("status").notNull().default("pending"),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feeAdvancePaymentsTable = pgTable("fee_advance_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  referenceNo: text("reference_no").notNull(),
  amount: doublePrecision("amount").notNull(),
  adjustedAmount: doublePrecision("adjusted_amount").notNull().default(0),
  method: text("method").notNull().default("cash"),
  description: text("description"),
  receivedBy: text("received_by"),
  status: text("status").notNull().default("available"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feeAuditLogsTable = pgTable("fee_audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  performedBy: text("performed_by"),
  description: text("description").notNull(),
  meta: text("meta"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type FeeHead = typeof feeHeadsTable.$inferSelect;
export type FeeStructure = typeof feeStructuresTable.$inferSelect;
export type FeeInvoice = typeof feeInvoicesTable.$inferSelect;
export type FeePayment = typeof feePaymentsTable.$inferSelect;
export type FeeConcession = typeof feeConcessionsTable.$inferSelect;
export type FeeReceipt = typeof feeReceiptsTable.$inferSelect;
export type FeeRefund = typeof feeRefundsTable.$inferSelect;
export type FeeAdvancePayment = typeof feeAdvancePaymentsTable.$inferSelect;
export type FeeAuditLog = typeof feeAuditLogsTable.$inferSelect;
