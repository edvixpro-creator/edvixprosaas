import {
  pgTable,
  uuid,
  text,
  timestamp,
  date,
  integer,
  numeric,
} from "drizzle-orm/pg-core";

export const studentsTable = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  admissionNo: text("admission_no").notNull(),
  classRollNo: text("class_roll_no"),
  classId: uuid("class_id"),
  sectionId: uuid("section_id"),
  gender: text("gender"),
  dateOfBirth: date("date_of_birth", { mode: "string" }),
  guardianName: text("guardian_name"),
  guardianPhone: text("guardian_phone"),
  guardianEmail: text("guardian_email"),
  fatherCnic: text("father_cnic"),
  status: text("status").notNull().default("active"),
  photoUrl: text("photo_url"),
  enrolledAt: timestamp("enrolled_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
});

export const staffTable = pgTable("staff", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  title: text("title"),
  department: text("department"),
  employeeId: text("employee_id"),
  role: text("role").notNull().default("teacher"),
  designation: text("designation"),
  salary: text("salary"),
  status: text("status").notNull().default("active"),
  photoUrl: text("photo_url"),
  // Personal information
  cnicNumber: text("cnic_number"),
  cnicExpiry: text("cnic_expiry"),
  fatherName: text("father_name"),
  motherName: text("mother_name"),
  maritalStatus: text("marital_status"),
  nationality: text("nationality"),
  birthPlace: text("birth_place"),
  religion: text("religion"),
  gender: text("gender"),
  bloodGroup: text("blood_group"),
  qualification: text("qualification"),
  dateOfBirth: text("date_of_birth"),
  writingHand: text("writing_hand"),
  caste: text("caste"),
  disability: text("disability"),
  tags: text("tags"),
  // Contact information
  landlinePhone: text("landline_phone"),
  mobileNumber: text("mobile_number"),
  whatsappNumber: text("whatsapp_number"),
  currentAddress: text("current_address"),
  permanentAddress: text("permanent_address"),
  postalCode: text("postal_code"),
  // Emergency contact
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactPhone: text("emergency_contact_phone"),
  emergencyContactMobile: text("emergency_contact_mobile"),
  emergencyContactRelation: text("emergency_contact_relation"),
  emergencyContactAddress: text("emergency_contact_address"),
  // Professional information
  employmentType: text("employment_type"),
  paymentMethod: text("payment_method"),
  bankName: text("bank_name"),
  bankBranch: text("bank_branch"),
  bankAccountNumber: text("bank_account_number"),
  socialSecurityNo: text("social_security_no"),
  eobiNo: text("eobi_no"),
  taxNumber: text("tax_number"),
  activeTaxPayer: text("active_tax_payer"),
  joinedAt: timestamp("joined_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const guardiansTable = pgTable("guardians", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  relation: text("relation"),
  cnic: text("cnic"),
  familyNumber: integer("family_number"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const guardianStudentsTable = pgTable("guardian_students", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  guardianId: uuid("guardian_id").notNull(),
  studentId: uuid("student_id").notNull(),
});

export const extraCoachingTable = pgTable("extra_coaching", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  subject: text("subject").notNull(),
  tutorName: text("tutor_name"),
  schedule: text("schedule"),
  notes: text("notes"),
  fee: numeric("fee", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const studentHistoryTable = pgTable("student_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull().default("general"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentPromotionsTable = pgTable("student_promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  fromAcademicYear: text("from_academic_year").notNull(),
  toAcademicYear: text("to_academic_year").notNull(),
  fromClassId: uuid("from_class_id").notNull(),
  toClassId: uuid("to_class_id").notNull(),
  notes: text("notes"),
  promotedBy: text("promoted_by"),
  totalStudents: integer("total_students").notNull().default(0),
  promotedCount: integer("promoted_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentPromotionItemsTable = pgTable("student_promotion_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  promotionId: uuid("promotion_id").notNull(),
  schoolId: uuid("school_id").notNull(),
  studentId: uuid("student_id").notNull(),
  fromClassId: uuid("from_class_id").notNull(),
  toClassId: uuid("to_class_id"),
  promotionStatus: text("promotion_status").notNull().default("promoted"),
  rollNo: text("roll_no"),
  remarks: text("remarks"),
  promotedAt: timestamp("promoted_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Student = typeof studentsTable.$inferSelect;
export type NewStudent = typeof studentsTable.$inferInsert;
export type Staff = typeof staffTable.$inferSelect;
export type Guardian = typeof guardiansTable.$inferSelect;
export type GuardianStudent = typeof guardianStudentsTable.$inferSelect;
export type ExtraCoaching = typeof extraCoachingTable.$inferSelect;
export type StudentHistory = typeof studentHistoryTable.$inferSelect;
