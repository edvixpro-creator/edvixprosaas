import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  date,
} from "drizzle-orm/pg-core";

export const plansTable = pgTable("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  monthlyPrice: doublePrecision("monthly_price").notNull().default(0),
  maxStudents: integer("max_students").notNull().default(0),
  maxStaff: integer("max_staff").notNull().default(0),
  features: text("features").array().notNull().default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const schoolsTable = pgTable("schools", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  logoUrl: text("logo_url"),
  adminEmail: text("admin_email"),
  planId: uuid("plan_id"),
  subscriptionStatus: text("subscription_status").notNull().default("trial"),
  selfPayEnabled: boolean("self_pay_enabled").notNull().default(false),
  monthlyPrice: doublePrecision("monthly_price").notNull().default(0),
  maxStudents: integer("max_students").notNull().default(500),
  maxStaff: integer("max_staff").notNull().default(100),
  currentPeriodEnd: date("current_period_end", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const subscriptionInvoicesTable = pgTable("subscription_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  invoiceNumber: text("invoice_number"),
  schoolId: uuid("school_id").notNull(),
  periodStart: date("period_start", { mode: "string" }).notNull(),
  periodEnd: date("period_end", { mode: "string" }).notNull(),
  dueDate: date("due_date", { mode: "string" }),
  amount: doublePrecision("amount").notNull(),
  status: text("status").notNull().default("unpaid"),
  method: text("method"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const billingBanksTable = pgTable("billing_banks", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  accountTitle: text("account_title"),
  accountNumber: text("account_number"),
  iban: text("iban"),
  branchCode: text("branch_code"),
  swiftCode: text("swift_code"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Plan = typeof plansTable.$inferSelect;
export type School = typeof schoolsTable.$inferSelect;
export type SubscriptionInvoice = typeof subscriptionInvoicesTable.$inferSelect;
export type BillingBank = typeof billingBanksTable.$inferSelect;
