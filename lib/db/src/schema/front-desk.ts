import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  date,
} from "drizzle-orm/pg-core";


// ── Visitors ──────────────────────────────────────────────────────────────────
export const frontDeskVisitorsTable = pgTable("front_desk_visitors", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  visitorName: text("visitor_name").notNull(),
  fatherName: text("father_name"),
  cnic: text("cnic"),
  mobileNumber: text("mobile_number"),
  email: text("email"),
  address: text("address"),
  visitDate: date("visit_date", { mode: "string" }).notNull(),
  purposeOfVisit: text("purpose_of_visit"),
  personToMeet: text("person_to_meet"),
  vehicleNumber: text("vehicle_number"),
  photoUrl: text("photo_url"),
  checkInTime: text("check_in_time"),
  checkOutTime: text("check_out_time"),
  status: text("status").notNull().default("checked_in"), // checked_in | checked_out
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Admission Inquiries ────────────────────────────────────────────────────────
export const frontDeskInquiriesTable = pgTable("front_desk_inquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  studentName: text("student_name").notNull(),
  fatherName: text("father_name"),
  mobileNumber: text("mobile_number"),
  whatsappNumber: text("whatsapp_number"),
  email: text("email"),
  address: text("address"),
  interestedClass: text("interested_class"),
  previousSchool: text("previous_school"),
  inquiryDate: date("inquiry_date", { mode: "string" }).notNull(),
  inquirySource: text("inquiry_source"),
  followUpDate: date("follow_up_date", { mode: "string" }),
  counselorAssigned: text("counselor_assigned"),
  status: text("status").notNull().default("new"), // new | follow_up_pending | interested | admission_confirmed | not_interested | closed
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Complaint History ─────────────────────────────────────────────────────────
export const frontDeskComplaintHistoryTable = pgTable("front_desk_complaint_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  complaintId: uuid("complaint_id").notNull(),
  action: text("action").notNull().default("note"), // status_changed | note_added | assigned | resolved
  previousStatus: text("previous_status"),
  newStatus: text("new_status"),
  note: text("note"),
  performedBy: text("performed_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Complaints ────────────────────────────────────────────────────────────────
export const frontDeskComplaintsTable = pgTable("front_desk_complaints", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolId: uuid("school_id").notNull(),
  complaintNumber: text("complaint_number"),
  complainantName: text("complainant_name").notNull(),
  complainantType: text("complainant_type").notNull().default("parent"), // parent | student | staff
  mobileNumber: text("mobile_number"),
  category: text("category").notNull().default("other"), // academic | teacher_related | fee_related | transport | it_support | discipline | administration | other
  priority: text("priority").notNull().default("medium"), // low | medium | high | urgent
  complaintDetails: text("complaint_details"),
  assignedTo: text("assigned_to"),
  complaintDate: date("complaint_date", { mode: "string" }).notNull(),
  resolutionDate: date("resolution_date", { mode: "string" }),
  status: text("status").notNull().default("open"), // open | in_progress | pending | resolved | closed
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
