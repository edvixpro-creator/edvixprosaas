import {
  pgTable,
  uuid,
  text,
  timestamp,
  doublePrecision,
  integer,
  boolean,
} from "drizzle-orm/pg-core";

export const affiliatesTable = pgTable("affiliates", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  cnic: text("cnic"),
  referralCode: text("referral_code").notNull().unique(),
  paymentMethod: text("payment_method"),
  paymentDetails: text("payment_details"),
  status: text("status").notNull().default("pending"),
  level: text("level").notNull().default("bronze"),
  totalReferrals: integer("total_referrals").notNull().default(0),
  totalConversions: integer("total_conversions").notNull().default(0),
  totalEarnings: doublePrecision("total_earnings").notNull().default(0),
  pendingPayouts: doublePrecision("pending_payouts").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referralClicksTable = pgTable("referral_clicks", {
  id: uuid("id").primaryKey().defaultRandom(),
  affiliateId: uuid("affiliate_id").notNull(),
  referralCode: text("referral_code").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const commissionsTable = pgTable("commissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  affiliateId: uuid("affiliate_id").notNull(),
  referenceType: text("reference_type").notNull(),
  referenceId: text("reference_id"),
  referenceLabel: text("reference_label"),
  amount: doublePrecision("amount").notNull(),
  commissionType: text("commission_type").notNull().default("fixed"),
  rate: doublePrecision("rate"),
  status: text("status").notNull().default("pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const affiliatePayoutsTable = pgTable("affiliate_payouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  affiliateId: uuid("affiliate_id").notNull(),
  amount: doublePrecision("amount").notNull(),
  method: text("method"),
  accountDetails: text("account_details"),
  status: text("status").notNull().default("requested"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  notes: text("notes"),
});

export const commissionRulesTable = pgTable("commission_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(),
  commissionType: text("commission_type").notNull().default("fixed"),
  amount: doublePrecision("amount").notNull().default(500),
  isActive: boolean("is_active").notNull().default(true),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const affiliateLeadsTable = pgTable("affiliate_leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  affiliateId: uuid("affiliate_id").notNull(),
  schoolName: text("school_name").notNull(),
  contactPerson: text("contact_person"),
  phone: text("phone"),
  email: text("email"),
  city: text("city"),
  notes: text("notes"),
  status: text("status").notNull().default("New"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const marketingResourcesTable = pgTable("marketing_resources", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull().default("document"),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Affiliate = typeof affiliatesTable.$inferSelect;
export type ReferralClick = typeof referralClicksTable.$inferSelect;
export type Commission = typeof commissionsTable.$inferSelect;
export type AffiliatePayoutRecord = typeof affiliatePayoutsTable.$inferSelect;
export type CommissionRule = typeof commissionRulesTable.$inferSelect;
export type AffiliateLead = typeof affiliateLeadsTable.$inferSelect;
export type MarketingResource = typeof marketingResourcesTable.$inferSelect;
