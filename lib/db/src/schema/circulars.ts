import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  date,
} from "drizzle-orm/pg-core";

export const circularsTable = pgTable("circulars", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  referenceNo: text("reference_no").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull().default("general"),
  language: text("language").notNull().default("english"),
  audience: text("audience").notNull().default("all"),
  status: text("status").notNull().default("draft"),
  isAiGenerated: boolean("is_ai_generated").notNull().default(false),
  createdBy: text("created_by"),
  circularDate: date("circular_date", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const circularAuditLogsTable = pgTable("circular_audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  circularId: uuid("circular_id"),
  circularTitle: text("circular_title"),
  action: text("action").notNull(),
  performedBy: text("performed_by"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Circular = typeof circularsTable.$inferSelect;
export type NewCircular = typeof circularsTable.$inferInsert;
export type CircularAuditLog = typeof circularAuditLogsTable.$inferSelect;
