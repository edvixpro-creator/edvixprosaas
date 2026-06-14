import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  clerkUserId: text("clerk_user_id").unique(),
  email: text("email").notNull().unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  isPlatformOwner: boolean("is_platform_owner").notNull().default(false),
  activeSchoolId: uuid("active_school_id"),
  viewAsRole: text("view_as_role"),
  viewAsMembershipId: uuid("view_as_membership_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const membershipsTable = pgTable("memberships", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  userId: uuid("user_id"),
  email: text("email").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull().default("active"),
  linkedStudentId: uuid("linked_student_id"),
  linkedStaffId: uuid("linked_staff_id"),
  linkedGuardianId: uuid("linked_guardian_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const parentStudentLinksTable = pgTable("parent_student_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  membershipId: uuid("membership_id").notNull(),
  studentId: uuid("student_id").notNull(),
  relationship: text("relationship").notNull().default("guardian"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof usersTable.$inferSelect;
export type Membership = typeof membershipsTable.$inferSelect;
export type ParentStudentLink = typeof parentStudentLinksTable.$inferSelect;
