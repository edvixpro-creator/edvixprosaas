import {
  db,
  pool,
  plansTable,
  schoolsTable,
  subscriptionInvoicesTable,
  membershipsTable,
  usersTable,
  staffTable,
  studentsTable,
  guardiansTable,
  guardianStudentsTable,
  classesTable,
  subjectsTable,
  termsTable,
  attendanceTable,
  examsTable,
  gradesTable,
  feeHeadsTable,
  feeStructuresTable,
  feeInvoicesTable,
  feePaymentsTable,
  feeConcessionsTable,
  feeReceiptsTable,
  feeRefundsTable,
  feeAdvancePaymentsTable,
  feeAuditLogsTable,
  announcementsTable,
} from "@workspace/db";
import { ne } from "drizzle-orm";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

function monthStart(year: number, month: number) {
  return new Date(year, month, 1);
}

async function main() {
  console.log("Clearing existing demo data...");
  await db.delete(feeAuditLogsTable);
  await db.delete(feeAdvancePaymentsTable);
  await db.delete(feeRefundsTable);
  await db.delete(feeReceiptsTable);
  await db.delete(feeConcessionsTable);
  await db.delete(feePaymentsTable);
  await db.delete(feeInvoicesTable);
  await db.delete(feeStructuresTable);
  await db.delete(feeHeadsTable);
  await db.delete(gradesTable);
  await db.delete(examsTable);
  await db.delete(attendanceTable);
  await db.delete(announcementsTable);
  await db.delete(guardianStudentsTable);
  await db.delete(guardiansTable);
  await db.delete(studentsTable);
  await db.delete(staffTable);
  await db.delete(subjectsTable);
  await db.delete(termsTable);
  await db.delete(subscriptionInvoicesTable);
  await db.delete(membershipsTable);
  await db.delete(schoolsTable);
  await db.delete(plansTable);

  // ─── Plans ─────────────────────────────────────────────────────────────────
  console.log("Seeding plans...");
  const [starter, growth] = await db
    .insert(plansTable)
    .values([
      { name: "Starter",  monthlyPrice: 49,  maxStudents: 200,  maxStaff: 25,  features: ["Student management", "Attendance", "Announcements"], active: true },
      { name: "Growth",   monthlyPrice: 149, maxStudents: 1000, maxStaff: 120, features: ["Everything in Starter", "Grades & report cards", "Fees & invoicing", "Parent portal"], active: true },
    ])
    .returning();

  // ─── School ─────────────────────────────────────────────────────────────────
  console.log("Seeding school...");
  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);
  const [school] = await db
    .insert(schoolsTable)
    .values({
      name: "Greenwood High",
      slug: "greenwood-high",
      address: "120 Maple Avenue, Springfield",
      phone: "+92 21 555 0100",
      email: "office@greenwood.edu",
      adminEmail: "admin@greenwood.edu",
      planId: growth.id,
      subscriptionStatus: "active",
      selfPayEnabled: true,
      monthlyPrice: 149,
      maxStudents: 1000,
      maxStaff: 120,
      currentPeriodEnd: isoDate(periodEnd),
    })
    .returning();
  const schoolId = school.id;

  // ─── Terms ──────────────────────────────────────────────────────────────────
  console.log("Seeding terms...");
  const [term1, term2] = await db
    .insert(termsTable)
    .values([
      { schoolId, name: "Term 1", academicYear: "2025-2026", startDate: isoDate(new Date(2025, 8, 1)),  endDate: isoDate(new Date(2025, 11, 20)), isCurrent: true },
      { schoolId, name: "Term 2", academicYear: "2025-2026", startDate: isoDate(new Date(2026, 0, 5)),  endDate: isoDate(new Date(2026, 3, 30)),  isCurrent: false },
    ])
    .returning();

  const subjects = await db
    .insert(subjectsTable)
    .values([
      { schoolId, name: "Mathematics",   code: "MATH" },
      { schoolId, name: "English",       code: "ENG" },
      { schoolId, name: "Science",       code: "SCI" },
      { schoolId, name: "Social Studies",code: "SS" },
      { schoolId, name: "Urdu",          code: "URD" },
    ])
    .returning();

  // ─── Staff ──────────────────────────────────────────────────────────────────
  console.log("Seeding staff...");
  const staff = await db
    .insert(staffTable)
    .values([
      { schoolId, firstName: "Sarah",   lastName: "Mitchell", email: "sarah.mitchell@greenwood.edu",  phone: "+92 21 555 0111", title: "Senior Teacher",   department: "Mathematics",    employeeId: "EMP001", role: "teacher" },
      { schoolId, firstName: "David",   lastName: "Owens",    email: "david.owens@greenwood.edu",     phone: "+92 21 555 0112", title: "Head of English",  department: "English",        employeeId: "EMP002", role: "teacher" },
      { schoolId, firstName: "Priya",   lastName: "Sharma",   email: "priya.sharma@greenwood.edu",    phone: "+92 21 555 0113", title: "Science Teacher",  department: "Science",        employeeId: "EMP003", role: "teacher" },
      { schoolId, firstName: "Ahmed",   lastName: "Khan",     email: "ahmed.khan@greenwood.edu",      phone: "+92 21 555 0114", title: "Accounts Officer", department: "Administration", employeeId: "EMP004", role: "admin" },
      { schoolId, firstName: "Fatima",  lastName: "Siddiqui", email: "fatima.siddiqui@greenwood.edu", phone: "+92 21 555 0115", title: "Class Teacher",    department: "Arts",           employeeId: "EMP005", role: "teacher" },
    ])
    .returning();

  for (const s of staff) {
    await db.insert(membershipsTable).values({
      schoolId, email: s.email!.toLowerCase(),
      role: s.role === "admin" ? "admin" : "teacher",
      status: "active", linkedStaffId: s.id,
    });
  }

  // ─── Classes ────────────────────────────────────────────────────────────────
  console.log("Seeding classes...");
  const classes = await db
    .insert(classesTable)
    .values([
      { schoolId, name: "Grade 5A", gradeLevel: "5", section: "A", classTeacherId: staff[0].id, academicYear: "2025-2026" },
      { schoolId, name: "Grade 6B", gradeLevel: "6", section: "B", classTeacherId: staff[1].id, academicYear: "2025-2026" },
      { schoolId, name: "Grade 7A", gradeLevel: "7", section: "A", classTeacherId: staff[2].id, academicYear: "2025-2026" },
      { schoolId, name: "Grade 8C", gradeLevel: "8", section: "C", classTeacherId: staff[4].id, academicYear: "2025-2026" },
    ])
    .returning();

  // ─── Students (20 students across 4 classes) ────────────────────────────────
  console.log("Seeding students...");
  const students = await db
    .insert(studentsTable)
    .values([
      // Grade 5A (5 students)
      { schoolId, firstName: "Emma",     lastName: "Johnson",   email: "emma.j@student.greenwood.edu",      admissionNo: "ADM0001", classId: classes[0].id, gender: "female", dateOfBirth: isoDate(new Date(2015, 3, 12)),  guardianName: "Michael Johnson",   guardianPhone: "+92 300 2010001", guardianEmail: "michael.johnson@example.com", status: "active" },
      { schoolId, firstName: "Liam",     lastName: "Brown",     admissionNo: "ADM0002", classId: classes[0].id, gender: "male",   dateOfBirth: isoDate(new Date(2015, 7,  3)),  guardianName: "Anna Brown",        guardianPhone: "+92 300 2020002", status: "active" },
      { schoolId, firstName: "Mia",      lastName: "Garcia",    admissionNo: "ADM0003", classId: classes[0].id, gender: "female", dateOfBirth: isoDate(new Date(2015, 0, 20)),  guardianName: "Maria Garcia",      guardianPhone: "+92 300 2020003", status: "active" },
      { schoolId, firstName: "Omar",     lastName: "Farooq",    admissionNo: "ADM0004", classId: classes[0].id, gender: "male",   dateOfBirth: isoDate(new Date(2015, 5, 14)),  guardianName: "Tariq Farooq",      guardianPhone: "+92 300 2020004", status: "active" },
      { schoolId, firstName: "Zara",     lastName: "Sheikh",    admissionNo: "ADM0005", classId: classes[0].id, gender: "female", dateOfBirth: isoDate(new Date(2015, 9, 22)),  guardianName: "Bilal Sheikh",      guardianPhone: "+92 300 2020005", status: "active" },
      // Grade 6B (5 students)
      { schoolId, firstName: "Olivia",   lastName: "Davis",     admissionNo: "ADM0006", classId: classes[1].id, gender: "female", dateOfBirth: isoDate(new Date(2014, 1, 22)),  guardianName: "Michael Johnson",   guardianPhone: "+92 300 2010001", guardianEmail: "michael.johnson@example.com", status: "active" },
      { schoolId, firstName: "Noah",     lastName: "Wilson",    admissionNo: "ADM0007", classId: classes[1].id, gender: "male",   dateOfBirth: isoDate(new Date(2014, 5, 15)),  guardianName: "James Wilson",      guardianPhone: "+92 300 2020006", status: "active" },
      { schoolId, firstName: "Sara",     lastName: "Ahmed",     admissionNo: "ADM0008", classId: classes[1].id, gender: "female", dateOfBirth: isoDate(new Date(2014, 3,  8)),  guardianName: "Imran Ahmed",       guardianPhone: "+92 300 2020007", status: "active" },
      { schoolId, firstName: "Hamza",    lastName: "Malik",     admissionNo: "ADM0009", classId: classes[1].id, gender: "male",   dateOfBirth: isoDate(new Date(2014, 10, 1)),  guardianName: "Asif Malik",        guardianPhone: "+92 300 2020008", status: "active" },
      { schoolId, firstName: "Isha",     lastName: "Rehman",    admissionNo: "ADM0010", classId: classes[1].id, gender: "female", dateOfBirth: isoDate(new Date(2014, 7, 17)),  guardianName: "Khalid Rehman",     guardianPhone: "+92 300 2020009", status: "active" },
      // Grade 7A (5 students)
      { schoolId, firstName: "Sophia",   lastName: "Martinez",  admissionNo: "ADM0011", classId: classes[2].id, gender: "female", dateOfBirth: isoDate(new Date(2013, 8, 30)),  guardianName: "Carlos Martinez",   guardianPhone: "+92 300 2020010", status: "active" },
      { schoolId, firstName: "James",    lastName: "Anderson",  admissionNo: "ADM0012", classId: classes[2].id, gender: "male",   dateOfBirth: isoDate(new Date(2013, 2, 18)),  guardianName: "Linda Anderson",    guardianPhone: "+92 300 2020011", status: "active" },
      { schoolId, firstName: "Lucas",    lastName: "Robinson",  admissionNo: "ADM0013", classId: classes[2].id, gender: "male",   dateOfBirth: isoDate(new Date(2013, 11, 8)),  guardianName: "Robert Robinson",   guardianPhone: "+92 300 2020012", status: "active" },
      { schoolId, firstName: "Ali",      lastName: "Hassan",    admissionNo: "ADM0014", classId: classes[2].id, gender: "male",   dateOfBirth: isoDate(new Date(2013, 4, 25)),  guardianName: "Amjad Hassan",      guardianPhone: "+92 300 2020013", status: "active" },
      { schoolId, firstName: "Nadia",    lastName: "Qureshi",   admissionNo: "ADM0015", classId: classes[2].id, gender: "female", dateOfBirth: isoDate(new Date(2013, 6, 12)),  guardianName: "Pervaiz Qureshi",   guardianPhone: "+92 300 2020014", status: "active" },
      // Grade 8C (5 students)
      { schoolId, firstName: "Aisha",    lastName: "Patel",     admissionNo: "ADM0016", classId: classes[3].id, gender: "female", dateOfBirth: isoDate(new Date(2012, 6, 25)),  guardianName: "Raj Patel",         guardianPhone: "+92 300 2020015", status: "active" },
      { schoolId, firstName: "Ethan",    lastName: "Thomas",    admissionNo: "ADM0017", classId: classes[3].id, gender: "male",   dateOfBirth: isoDate(new Date(2012, 10, 5)),  guardianName: "Susan Thomas",      guardianPhone: "+92 300 2020016", status: "active" },
      { schoolId, firstName: "Rania",    lastName: "Baig",      admissionNo: "ADM0018", classId: classes[3].id, gender: "female", dateOfBirth: isoDate(new Date(2012, 1, 19)),  guardianName: "Nadeem Baig",       guardianPhone: "+92 300 2020017", status: "active" },
      { schoolId, firstName: "Faisal",   lastName: "Chaudhry",  admissionNo: "ADM0019", classId: classes[3].id, gender: "male",   dateOfBirth: isoDate(new Date(2012, 8,  3)),  guardianName: "Usman Chaudhry",    guardianPhone: "+92 300 2020018", status: "active" },
      { schoolId, firstName: "Layla",    lastName: "Hussain",   admissionNo: "ADM0020", classId: classes[3].id, gender: "female", dateOfBirth: isoDate(new Date(2012, 3, 28)),  guardianName: "Sajid Hussain",     guardianPhone: "+92 300 2020019", status: "active" },
    ])
    .returning();

  // Student memberships (for students with email)
  await db.insert(membershipsTable).values({
    schoolId, email: "emma.j@student.greenwood.edu",
    role: "student", status: "active", linkedStudentId: students[0].id,
  });

  // ─── Guardians ──────────────────────────────────────────────────────────────
  console.log("Seeding guardians...");
  const [guardian] = await db
    .insert(guardiansTable)
    .values({
      schoolId, firstName: "Michael", lastName: "Johnson",
      email: "michael.johnson@example.com", phone: "+92 300 2010001", relation: "Father",
    })
    .returning();
  await db.insert(membershipsTable).values({
    schoolId, email: "michael.johnson@example.com",
    role: "parent", status: "active", linkedGuardianId: guardian.id,
  });
  await db.insert(guardianStudentsTable).values([
    { schoolId, guardianId: guardian.id, studentId: students[0].id },
    { schoolId, guardianId: guardian.id, studentId: students[5].id },
  ]);

  // ─── Attendance ─────────────────────────────────────────────────────────────
  console.log("Seeding attendance...");
  const today = isoDate(new Date());
  const yesterday = isoDate(daysAgo(1));
  await db.insert(attendanceTable).values([
    { schoolId, classId: classes[0].id, studentId: students[0].id, date: today, status: "present" },
    { schoolId, classId: classes[0].id, studentId: students[1].id, date: today, status: "late" },
    { schoolId, classId: classes[0].id, studentId: students[2].id, date: today, status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[5].id, date: today, status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[6].id, date: today, status: "absent" },
    { schoolId, classId: classes[0].id, studentId: students[0].id, date: yesterday, status: "present" },
    { schoolId, classId: classes[0].id, studentId: students[1].id, date: yesterday, status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[5].id, date: yesterday, status: "absent" },
  ]);

  // ─── Exams & Grades ─────────────────────────────────────────────────────────
  console.log("Seeding exams & grades...");
  const exams = await db
    .insert(examsTable)
    .values([
      { schoolId, name: "Mid-Term Math",    termId: term1.id, subjectId: subjects[0].id, classId: classes[0].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 15)), status: "result_declared" },
      { schoolId, name: "Mid-Term English", termId: term1.id, subjectId: subjects[1].id, classId: classes[0].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 17)), status: "result_declared" },
      { schoolId, name: "Mid-Term Science", termId: term1.id, subjectId: subjects[2].id, classId: classes[1].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 19)), status: "completed" },
      { schoolId, name: "Final Exam – Math",    termId: term1.id, subjectId: subjects[0].id, classId: classes[0].id, maxMarks: 100, date: isoDate(daysFromNow(12)) },
      { schoolId, name: "Final Exam – Science", termId: term1.id, subjectId: subjects[2].id, classId: classes[1].id, maxMarks: 100, date: isoDate(daysFromNow(15)) },
    ])
    .returning();

  await db.insert(gradesTable).values([
    { schoolId, examId: exams[0].id, studentId: students[0].id, marks: 88 },
    { schoolId, examId: exams[0].id, studentId: students[1].id, marks: 72 },
    { schoolId, examId: exams[0].id, studentId: students[2].id, marks: 95 },
    { schoolId, examId: exams[1].id, studentId: students[0].id, marks: 91 },
    { schoolId, examId: exams[1].id, studentId: students[1].id, marks: 65 },
    { schoolId, examId: exams[2].id, studentId: students[5].id, marks: 78 },
    { schoolId, examId: exams[2].id, studentId: students[6].id, marks: 84 },
  ]);

  // ─── Fee Heads ──────────────────────────────────────────────────────────────
  console.log("Seeding fee heads...");
  const feeHeads = await db
    .insert(feeHeadsTable)
    .values([
      { schoolId, name: "Tuition Fee",      category: "tuition",   description: "Monthly tuition charges",        isActive: true },
      { schoolId, name: "Transport Fee",    category: "transport", description: "School bus / van charges",        isActive: true },
      { schoolId, name: "Exam Fee",         category: "exam",      description: "Per-term examination fee",        isActive: true },
      { schoolId, name: "Library Fee",      category: "other",     description: "Annual library subscription",     isActive: true },
      { schoolId, name: "Lab Fee",          category: "other",     description: "Science lab usage charges",       isActive: true },
      { schoolId, name: "Sports Fee",       category: "other",     description: "Sports & extracurricular",        isActive: true },
      { schoolId, name: "Development Fund", category: "other",     description: "Annual school development levy",  isActive: true },
    ])
    .returning();
  // short aliases
  const [hTuition, hTransport, hExam, hLibrary, hLab, hSports, hDev] = feeHeads;

  // ─── Fee Structures (per class per month × 3 months + one-time fees) ────────
  console.log("Seeding fee structures...");
  const feeStructures = await db
    .insert(feeStructuresTable)
    .values([
      // Tuition – Grade 5A
      { schoolId, name: "Grade 5 Tuition – Sep 2025",  classId: classes[0].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1200, month: "2025-09", dueDate: "2025-09-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 5 Tuition – Oct 2025",  classId: classes[0].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1200, month: "2025-10", dueDate: "2025-10-31", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 5 Tuition – Nov 2025",  classId: classes[0].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1200, month: "2025-11", dueDate: "2025-11-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      // Tuition – Grade 6B
      { schoolId, name: "Grade 6 Tuition – Sep 2025",  classId: classes[1].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1350, month: "2025-09", dueDate: "2025-09-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 6 Tuition – Oct 2025",  classId: classes[1].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1350, month: "2025-10", dueDate: "2025-10-31", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 6 Tuition – Nov 2025",  classId: classes[1].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1350, month: "2025-11", dueDate: "2025-11-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      // Tuition – Grade 7A
      { schoolId, name: "Grade 7 Tuition – Sep 2025",  classId: classes[2].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1500, month: "2025-09", dueDate: "2025-09-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 7 Tuition – Oct 2025",  classId: classes[2].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1500, month: "2025-10", dueDate: "2025-10-31", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 7 Tuition – Nov 2025",  classId: classes[2].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1500, month: "2025-11", dueDate: "2025-11-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      // Tuition – Grade 8C
      { schoolId, name: "Grade 8 Tuition – Sep 2025",  classId: classes[3].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1650, month: "2025-09", dueDate: "2025-09-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 8 Tuition – Oct 2025",  classId: classes[3].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1650, month: "2025-10", dueDate: "2025-10-31", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 8 Tuition – Nov 2025",  classId: classes[3].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1650, month: "2025-11", dueDate: "2025-11-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      // Transport (all grades, flat monthly)
      { schoolId, name: "Transport Fee – Sep 2025",    termId: term1.id, feeHeadId: hTransport.id, amount: 450,  month: "2025-09", dueDate: "2025-09-30" },
      { schoolId, name: "Transport Fee – Oct 2025",    termId: term1.id, feeHeadId: hTransport.id, amount: 450,  month: "2025-10", dueDate: "2025-10-31" },
      { schoolId, name: "Transport Fee – Nov 2025",    termId: term1.id, feeHeadId: hTransport.id, amount: 450,  month: "2025-11", dueDate: "2025-11-30" },
      // Exam fee (one-time per term)
      { schoolId, name: "Exam Fee – Term 1",           termId: term1.id, feeHeadId: hExam.id,      amount: 200,  dueDate: "2025-10-01" },
      // One-time annual fees
      { schoolId, name: "Annual Library Fee",          feeHeadId: hLibrary.id, amount: 150 },
      { schoolId, name: "Annual Lab Fee",              feeHeadId: hLab.id,     amount: 300 },
      { schoolId, name: "Annual Sports Fee",           feeHeadId: hSports.id,  amount: 250 },
      { schoolId, name: "Development Fund",            feeHeadId: hDev.id,     amount: 500 },
    ])
    .returning();

  // helpers
  const [
    fs5Sep, fs5Oct, fs5Nov,
    fs6Sep, fs6Oct, fs6Nov,
    fs7Sep, fs7Oct, fs7Nov,
    fs8Sep, fs8Oct, fs8Nov,
    fsTrnSep, fsTrnOct, fsTrnNov,
    fsExam, fsLib, fsLab, fsSports, fsDev,
  ] = feeStructures;

  // ─── Fee Invoices ─────────────────────────────────────────────────────────
  console.log("Seeding fee invoices...");

  // ── Grade 5A students ──────────────────────────────────────────────────────
  //  0 Emma – Sep(paid), Oct(paid), Nov(paid) + transport Sep(paid) + library(paid)
  //  1 Liam – Sep(partial/fine), Oct(unpaid/overdue/fine), Nov(unpaid) + transport Oct(unpaid)
  //  2 Mia  – Sep(paid), Oct(paid), Nov(paid) + exam(paid)
  //  3 Omar – Sep(unpaid/overdue/fine), Oct(unpaid/fine), Nov(unpaid) + sports(unpaid)
  //  4 Zara – Sep(paid), Oct(partial), Nov(unpaid)

  // ── Grade 6B students ──────────────────────────────────────────────────────
  //  5 Olivia – Sep(paid), Oct(paid), Nov(partial)
  //  6 Noah   – Sep(unpaid/overdue/fine×2), Oct(unpaid/fine), Nov(unpaid) — heavy defaulter
  //  7 Sara   – Sep(paid), Oct(paid), Nov(paid) + transport(paid)
  //  8 Hamza  – Sep(partial), Oct(unpaid/fine), Nov(unpaid)
  //  9 Isha   – Sep(paid), Oct(paid)

  // ── Grade 7A students ──────────────────────────────────────────────────────
  // 10 Sophia – Sep(paid), Oct(paid), Nov(paid) + lab(paid) + sports(paid)
  // 11 James  – Sep(partial), Oct(unpaid/fine), Nov(unpaid)
  // 12 Lucas  – Sep(partial), Oct(unpaid)
  // 13 Ali    – Sep(paid), Oct(paid), Nov(paid)
  // 14 Nadia  – Sep(paid), Nov(unpaid)

  // ── Grade 8C students ──────────────────────────────────────────────────────
  // 15 Aisha  – Sep(paid), Oct(paid), Nov(paid) + dev(paid)
  // 16 Ethan  – Sep(unpaid/overdue/fine), Oct(unpaid/fine), Nov(unpaid)
  // 17 Rania  – Sep(paid), Oct(paid)
  // 18 Faisal – Sep(partial/fine), Oct(unpaid)
  // 19 Layla  – Sep(paid), Oct(paid), Nov(paid) + exam(paid)

  const invoices = await db.insert(feeInvoicesTable).values([
    // ── Emma (0) ──────────────────────────────────────────────────────────────
    { schoolId, studentId: students[0].id, feeStructureId: fs5Sep.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(62) },   // 0
    { schoolId, studentId: students[0].id, feeStructureId: fs5Oct.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(32) },   // 1
    { schoolId, studentId: students[0].id, feeStructureId: fs5Nov.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(8) },    // 2
    { schoolId, studentId: students[0].id, feeStructureId: fsTrnSep.id, feeHeadId: hTransport.id, description: "Transport Fee – Sep 2025",  amount: 450,  amountPaid: 450,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(62) },   // 3
    { schoolId, studentId: students[0].id, feeStructureId: fsLib.id, feeHeadId: hLibrary.id,    description: "Annual Library Fee",          amount: 150,  amountPaid: 150,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },   // 4
    // ── Liam (1) ──────────────────────────────────────────────────────────────
    { schoolId, studentId: students[1].id, feeStructureId: fs5Sep.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025",  amount: 1200, amountPaid: 600,  status: "partial", dueDate: "2025-09-30", fineAmount: 50 },        // 5
    { schoolId, studentId: students[1].id, feeStructureId: fs5Oct.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025",  amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 100 },       // 6
    { schoolId, studentId: students[1].id, feeStructureId: fs5Nov.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025",  amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 7
    { schoolId, studentId: students[1].id, feeStructureId: fsTrnOct.id, feeHeadId: hTransport.id, description: "Transport Fee – Oct 2025",  amount: 450,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 50 },        // 8
    // ── Mia (2) ───────────────────────────────────────────────────────────────
    { schoolId, studentId: students[2].id, feeStructureId: fs5Sep.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(55) },   // 9
    { schoolId, studentId: students[2].id, feeStructureId: fs5Oct.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(25) },   // 10
    { schoolId, studentId: students[2].id, feeStructureId: fs5Nov.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(5) },    // 11
    { schoolId, studentId: students[2].id, feeStructureId: fsExam.id, feeHeadId: hExam.id,      description: "Exam Fee – Term 1",           amount: 200,  amountPaid: 200,  status: "paid",    dueDate: "2025-10-01", paidAt: daysAgo(40) },   // 12
    // ── Omar (3) — heavy defaulter ────────────────────────────────────────────
    { schoolId, studentId: students[3].id, feeStructureId: fs5Sep.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025",  amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 150 },       // 13
    { schoolId, studentId: students[3].id, feeStructureId: fs5Oct.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025",  amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 100 },       // 14
    { schoolId, studentId: students[3].id, feeStructureId: fs5Nov.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025",  amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 15
    { schoolId, studentId: students[3].id, feeStructureId: fsSports.id, feeHeadId: hSports.id,  description: "Annual Sports Fee",           amount: 250,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 25 },        // 16
    // ── Zara (4) ──────────────────────────────────────────────────────────────
    { schoolId, studentId: students[4].id, feeStructureId: fs5Sep.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025",  amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(58) },   // 17
    { schoolId, studentId: students[4].id, feeStructureId: fs5Oct.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025",  amount: 1200, amountPaid: 600,  status: "partial", dueDate: "2025-10-31" },                         // 18
    { schoolId, studentId: students[4].id, feeStructureId: fs5Nov.id, feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025",  amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 19
    // ── Olivia (5) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[5].id, feeStructureId: fs6Sep.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(58) },   // 20
    { schoolId, studentId: students[5].id, feeStructureId: fs6Oct.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(28) },   // 21
    { schoolId, studentId: students[5].id, feeStructureId: fs6Nov.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025",  amount: 1350, amountPaid: 800,  status: "partial", dueDate: "2025-11-30" },                         // 22
    // ── Noah (6) — defaulter ──────────────────────────────────────────────────
    { schoolId, studentId: students[6].id, feeStructureId: fs6Sep.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025",  amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 200 },       // 23
    { schoolId, studentId: students[6].id, feeStructureId: fs6Oct.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025",  amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 150 },       // 24
    { schoolId, studentId: students[6].id, feeStructureId: fs6Nov.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025",  amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 25
    { schoolId, studentId: students[6].id, feeStructureId: fsTrnSep.id, feeHeadId: hTransport.id, description: "Transport Fee – Sep 2025",  amount: 450,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 50 },        // 26
    // ── Sara (7) ──────────────────────────────────────────────────────────────
    { schoolId, studentId: students[7].id, feeStructureId: fs6Sep.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },   // 27
    { schoolId, studentId: students[7].id, feeStructureId: fs6Oct.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(30) },   // 28
    { schoolId, studentId: students[7].id, feeStructureId: fs6Nov.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(4) },    // 29
    { schoolId, studentId: students[7].id, feeStructureId: fsTrnSep.id, feeHeadId: hTransport.id, description: "Transport Fee – Sep 2025",  amount: 450,  amountPaid: 450,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },   // 30
    // ── Hamza (8) ─────────────────────────────────────────────────────────────
    { schoolId, studentId: students[8].id, feeStructureId: fs6Sep.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025",  amount: 1350, amountPaid: 700,  status: "partial", dueDate: "2025-09-30" },                         // 31
    { schoolId, studentId: students[8].id, feeStructureId: fs6Oct.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025",  amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 75 },        // 32
    { schoolId, studentId: students[8].id, feeStructureId: fs6Nov.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025",  amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 33
    // ── Isha (9) ──────────────────────────────────────────────────────────────
    { schoolId, studentId: students[9].id, feeStructureId: fs6Sep.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(59) },   // 34
    { schoolId, studentId: students[9].id, feeStructureId: fs6Oct.id, feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025",  amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(29) },   // 35
    // ── Sophia (10) ───────────────────────────────────────────────────────────
    { schoolId, studentId: students[10].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Sep 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(61) },   // 36
    { schoolId, studentId: students[10].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Oct 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(31) },   // 37
    { schoolId, studentId: students[10].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Nov 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(6) },    // 38
    { schoolId, studentId: students[10].id, feeStructureId: fsLab.id, feeHeadId: hLab.id,       description: "Annual Lab Fee",              amount: 300,  amountPaid: 300,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(61) },   // 39
    { schoolId, studentId: students[10].id, feeStructureId: fsSports.id, feeHeadId: hSports.id, description: "Annual Sports Fee",           amount: 250,  amountPaid: 250,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(61) },   // 40
    // ── James (11) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[11].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Sep 2025",  amount: 1500, amountPaid: 750,  status: "partial", dueDate: "2025-09-30" },                         // 41
    { schoolId, studentId: students[11].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Oct 2025",  amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 75 },        // 42
    { schoolId, studentId: students[11].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Nov 2025",  amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 43
    // ── Lucas (12) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[12].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Sep 2025",  amount: 1500, amountPaid: 300,  status: "partial", dueDate: "2025-09-30" },                         // 44
    { schoolId, studentId: students[12].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Oct 2025",  amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 75 },        // 45
    // ── Ali (13) ──────────────────────────────────────────────────────────────
    { schoolId, studentId: students[13].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Sep 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(57) },   // 46
    { schoolId, studentId: students[13].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Oct 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(27) },   // 47
    { schoolId, studentId: students[13].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Nov 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(7) },    // 48
    // ── Nadia (14) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[14].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Sep 2025",  amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(56) },   // 49
    { schoolId, studentId: students[14].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,  description: "Grade 7 Tuition – Nov 2025",  amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 50
    // ── Aisha (15) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[15].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Sep 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(63) },   // 51
    { schoolId, studentId: students[15].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Oct 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(33) },   // 52
    { schoolId, studentId: students[15].id, feeStructureId: fs8Nov.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Nov 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(9) },    // 53
    { schoolId, studentId: students[15].id, feeStructureId: fsDev.id, feeHeadId: hDev.id,       description: "Development Fund",            amount: 500,  amountPaid: 500,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(63) },   // 54
    // ── Ethan (16) — defaulter ────────────────────────────────────────────────
    { schoolId, studentId: students[16].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Sep 2025",  amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 200 },       // 55
    { schoolId, studentId: students[16].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Oct 2025",  amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 150 },       // 56
    { schoolId, studentId: students[16].id, feeStructureId: fs8Nov.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Nov 2025",  amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },                         // 57
    { schoolId, studentId: students[16].id, feeStructureId: fsExam.id, feeHeadId: hExam.id,     description: "Exam Fee – Term 1",           amount: 200,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-01", fineAmount: 20 },        // 58
    // ── Rania (17) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[17].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Sep 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },   // 59
    { schoolId, studentId: students[17].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Oct 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(30) },   // 60
    // ── Faisal (18) ───────────────────────────────────────────────────────────
    { schoolId, studentId: students[18].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Sep 2025",  amount: 1650, amountPaid: 800,  status: "partial", dueDate: "2025-09-30", fineAmount: 82 },        // 61
    { schoolId, studentId: students[18].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Oct 2025",  amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 82 },        // 62
    // ── Layla (19) ────────────────────────────────────────────────────────────
    { schoolId, studentId: students[19].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Sep 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(64) },   // 63
    { schoolId, studentId: students[19].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Oct 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(34) },   // 64
    { schoolId, studentId: students[19].id, feeStructureId: fs8Nov.id, feeHeadId: hTuition.id,  description: "Grade 8 Tuition – Nov 2025",  amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(10) },   // 65
    { schoolId, studentId: students[19].id, feeStructureId: fsExam.id, feeHeadId: hExam.id,     description: "Exam Fee – Term 1",           amount: 200,  amountPaid: 200,  status: "paid",    dueDate: "2025-10-01", paidAt: daysAgo(40) },   // 66
  ]).returning();

  // ─── Fee Payments ───────────────────────────────────────────────────────────
  console.log("Seeding fee payments...");
  await db.insert(feePaymentsTable).values([
    // Emma – all paid, multiple methods
    { schoolId, invoiceId: invoices[0].id,  studentId: students[0].id,  amount: 1200, method: "bank_transfer", reference: "TXN-20250910-001", receivedBy: "Ahmed Khan",     createdAt: daysAgo(62) },
    { schoolId, invoiceId: invoices[1].id,  studentId: students[0].id,  amount: 1200, method: "jazzcash",      reference: "JZ-20251101-002",  receivedBy: "System",         createdAt: daysAgo(32) },
    { schoolId, invoiceId: invoices[2].id,  studentId: students[0].id,  amount: 1200, method: "easypaisa",     reference: "EP-20251122-003",  receivedBy: "System",         createdAt: daysAgo(8) },
    { schoolId, invoiceId: invoices[3].id,  studentId: students[0].id,  amount: 450,  method: "bank_transfer", reference: "TXN-20250910-004", receivedBy: "Ahmed Khan",     createdAt: daysAgo(62) },
    { schoolId, invoiceId: invoices[4].id,  studentId: students[0].id,  amount: 150,  method: "cash",          reference: "RCP-SEP-001",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(60) },
    // Liam – partial
    { schoolId, invoiceId: invoices[5].id,  studentId: students[1].id,  amount: 600,  method: "cash",          reference: "RCP-SEP-002",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(50) },
    // Mia – all paid
    { schoolId, invoiceId: invoices[9].id,  studentId: students[2].id,  amount: 1200, method: "cheque",        reference: "CHQ-44512",        receivedBy: "Sarah Mitchell", createdAt: daysAgo(55) },
    { schoolId, invoiceId: invoices[10].id, studentId: students[2].id,  amount: 1200, method: "bank_transfer", reference: "TXN-20251025-005", receivedBy: "Ahmed Khan",     createdAt: daysAgo(25) },
    { schoolId, invoiceId: invoices[11].id, studentId: students[2].id,  amount: 1200, method: "online",        reference: "ONLN-20251125-006",receivedBy: "System",         createdAt: daysAgo(5) },
    { schoolId, invoiceId: invoices[12].id, studentId: students[2].id,  amount: 200,  method: "cash",          reference: "RCP-OCT-003",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(40) },
    // Zara – Sep paid, Oct partial
    { schoolId, invoiceId: invoices[17].id, studentId: students[4].id,  amount: 1200, method: "online",        reference: "ONLN-20250915-007",receivedBy: "System",         createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[18].id, studentId: students[4].id,  amount: 600,  method: "cash",          reference: "RCP-OCT-004",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(30) },
    // Olivia – Sep+Oct paid, Nov partial
    { schoolId, invoiceId: invoices[20].id, studentId: students[5].id,  amount: 1350, method: "jazzcash",      reference: "JZ-20250912-008",  receivedBy: "System",         createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[21].id, studentId: students[5].id,  amount: 1350, method: "jazzcash",      reference: "JZ-20251014-009",  receivedBy: "System",         createdAt: daysAgo(28) },
    { schoolId, invoiceId: invoices[22].id, studentId: students[5].id,  amount: 800,  method: "cash",          reference: "RCP-NOV-005",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(7) },
    // Sara – all paid
    { schoolId, invoiceId: invoices[27].id, studentId: students[7].id,  amount: 1350, method: "cheque",        reference: "CHQ-44513",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(60) },
    { schoolId, invoiceId: invoices[28].id, studentId: students[7].id,  amount: 1350, method: "bank_transfer", reference: "TXN-20251016-010", receivedBy: "Ahmed Khan",     createdAt: daysAgo(30) },
    { schoolId, invoiceId: invoices[29].id, studentId: students[7].id,  amount: 1350, method: "easypaisa",     reference: "EP-20251126-011",  receivedBy: "System",         createdAt: daysAgo(4) },
    { schoolId, invoiceId: invoices[30].id, studentId: students[7].id,  amount: 450,  method: "cheque",        reference: "CHQ-44514",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(60) },
    // Hamza – partial
    { schoolId, invoiceId: invoices[31].id, studentId: students[8].id,  amount: 700,  method: "cash",          reference: "RCP-SEP-006",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(45) },
    // Isha – Sep+Oct paid
    { schoolId, invoiceId: invoices[34].id, studentId: students[9].id,  amount: 1350, method: "online",        reference: "ONLN-20250918-012",receivedBy: "System",         createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[35].id, studentId: students[9].id,  amount: 1350, method: "online",        reference: "ONLN-20251020-013",receivedBy: "System",         createdAt: daysAgo(29) },
    // Sophia – all paid
    { schoolId, invoiceId: invoices[36].id, studentId: students[10].id, amount: 1500, method: "bank_transfer", reference: "TXN-20250908-014", receivedBy: "Ahmed Khan",     createdAt: daysAgo(61) },
    { schoolId, invoiceId: invoices[37].id, studentId: students[10].id, amount: 1500, method: "bank_transfer", reference: "TXN-20251010-015", receivedBy: "Ahmed Khan",     createdAt: daysAgo(31) },
    { schoolId, invoiceId: invoices[38].id, studentId: students[10].id, amount: 1500, method: "bank_transfer", reference: "TXN-20251124-016", receivedBy: "Ahmed Khan",     createdAt: daysAgo(6) },
    { schoolId, invoiceId: invoices[39].id, studentId: students[10].id, amount: 300,  method: "cash",          reference: "RCP-SEP-007",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(61) },
    { schoolId, invoiceId: invoices[40].id, studentId: students[10].id, amount: 250,  method: "cash",          reference: "RCP-SEP-008",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(61) },
    // James – partial
    { schoolId, invoiceId: invoices[41].id, studentId: students[11].id, amount: 750,  method: "cash",          reference: "RCP-SEP-009",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(50) },
    // Lucas – partial
    { schoolId, invoiceId: invoices[44].id, studentId: students[12].id, amount: 300,  method: "cash",          reference: "RCP-SEP-010",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(55) },
    // Ali – all paid
    { schoolId, invoiceId: invoices[46].id, studentId: students[13].id, amount: 1500, method: "easypaisa",     reference: "EP-20250911-017",  receivedBy: "System",         createdAt: daysAgo(57) },
    { schoolId, invoiceId: invoices[47].id, studentId: students[13].id, amount: 1500, method: "easypaisa",     reference: "EP-20251013-018",  receivedBy: "System",         createdAt: daysAgo(27) },
    { schoolId, invoiceId: invoices[48].id, studentId: students[13].id, amount: 1500, method: "easypaisa",     reference: "EP-20251123-019",  receivedBy: "System",         createdAt: daysAgo(7) },
    // Nadia – Sep paid
    { schoolId, invoiceId: invoices[49].id, studentId: students[14].id, amount: 1500, method: "cheque",        reference: "CHQ-44515",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(56) },
    // Aisha – all paid
    { schoolId, invoiceId: invoices[51].id, studentId: students[15].id, amount: 1650, method: "bank_transfer", reference: "TXN-20250907-020", receivedBy: "Ahmed Khan",     createdAt: daysAgo(63) },
    { schoolId, invoiceId: invoices[52].id, studentId: students[15].id, amount: 1650, method: "bank_transfer", reference: "TXN-20251009-021", receivedBy: "Ahmed Khan",     createdAt: daysAgo(33) },
    { schoolId, invoiceId: invoices[53].id, studentId: students[15].id, amount: 1650, method: "jazzcash",      reference: "JZ-20251121-022",  receivedBy: "System",         createdAt: daysAgo(9) },
    { schoolId, invoiceId: invoices[54].id, studentId: students[15].id, amount: 500,  method: "bank_transfer", reference: "TXN-20250907-023", receivedBy: "Ahmed Khan",     createdAt: daysAgo(63) },
    // Rania – Sep+Oct paid
    { schoolId, invoiceId: invoices[59].id, studentId: students[17].id, amount: 1650, method: "online",        reference: "ONLN-20250920-024",receivedBy: "System",         createdAt: daysAgo(60) },
    { schoolId, invoiceId: invoices[60].id, studentId: students[17].id, amount: 1650, method: "online",        reference: "ONLN-20251022-025",receivedBy: "System",         createdAt: daysAgo(30) },
    // Faisal – partial
    { schoolId, invoiceId: invoices[61].id, studentId: students[18].id, amount: 800,  method: "cash",          reference: "RCP-SEP-011",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(50) },
    // Layla – all paid
    { schoolId, invoiceId: invoices[63].id, studentId: students[19].id, amount: 1650, method: "cheque",        reference: "CHQ-44516",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(64) },
    { schoolId, invoiceId: invoices[64].id, studentId: students[19].id, amount: 1650, method: "cheque",        reference: "CHQ-44517",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(34) },
    { schoolId, invoiceId: invoices[65].id, studentId: students[19].id, amount: 1650, method: "bank_transfer", reference: "TXN-20251125-026", receivedBy: "Ahmed Khan",     createdAt: daysAgo(10) },
    { schoolId, invoiceId: invoices[66].id, studentId: students[19].id, amount: 200,  method: "cash",          reference: "RCP-OCT-012",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(40) },
    // Today's collection – for dashboard demo
    { schoolId, invoiceId: invoices[29].id, studentId: students[7].id,  amount: 1350, method: "cash",          reference: "RCP-TODAY-001",    receivedBy: "Ahmed Khan",     createdAt: new Date() },
  ]);

  // ─── Fee Concessions ────────────────────────────────────────────────────────
  console.log("Seeding fee concessions...");
  await db.insert(feeConcessionsTable).values([
    { schoolId, studentId: students[1].id,  invoiceId: invoices[5].id,  type: "fixed",   amount: 200, reason: "Sibling discount (elder sibling enrolled)" },
    { schoolId, studentId: students[1].id,  invoiceId: invoices[6].id,  type: "fixed",   amount: 200, reason: "Sibling discount (elder sibling enrolled)" },
    { schoolId, studentId: students[12].id, invoiceId: invoices[44].id, type: "percent", amount: 20,  reason: "Need-based scholarship (approved by principal)" },
    { schoolId, studentId: students[11].id, invoiceId: invoices[41].id, type: "fixed",   amount: 150, reason: "Merit scholarship – Academic excellence" },
    { schoolId, studentId: students[3].id,  invoiceId: invoices[13].id, type: "fixed",   amount: 100, reason: "Orphan welfare concession" },
    { schoolId, studentId: students[8].id,  invoiceId: invoices[31].id, type: "percent", amount: 10,  reason: "Early payment discount" },
    { schoolId, studentId: students[14].id, invoiceId: invoices[49].id, type: "fixed",   amount: 200, reason: "Sports scholarship – District-level hockey player" },
  ]);

  // ─── Fee Receipts ───────────────────────────────────────────────────────────
  console.log("Seeding fee receipts...");
  const receipts = await db
    .insert(feeReceiptsTable)
    .values([
      { schoolId, studentId: students[0].id,  receiptNo: "RCT-2025-0001", invoiceIds: [invoices[0].id, invoices[3].id, invoices[4].id], totalAmount: 1800, method: "bank_transfer", receivedBy: "Ahmed Khan",     notes: "Sep tuition + transport + library", printCount: 2 },
      { schoolId, studentId: students[0].id,  receiptNo: "RCT-2025-0002", invoiceIds: [invoices[1].id], totalAmount: 1200, method: "jazzcash",      receivedBy: "System",         notes: "Oct tuition via JazzCash",          printCount: 1 },
      { schoolId, studentId: students[0].id,  receiptNo: "RCT-2025-0003", invoiceIds: [invoices[2].id], totalAmount: 1200, method: "easypaisa",     receivedBy: "System",         notes: "Nov tuition via EasyPaisa",         printCount: 1 },
      { schoolId, studentId: students[2].id,  receiptNo: "RCT-2025-0004", invoiceIds: [invoices[9].id, invoices[12].id], totalAmount: 1400, method: "cheque", receivedBy: "Sarah Mitchell", notes: "Cheque no. 44512 + exam fee",    printCount: 1 },
      { schoolId, studentId: students[2].id,  receiptNo: "RCT-2025-0005", invoiceIds: [invoices[10].id], totalAmount: 1200, method: "bank_transfer", receivedBy: "Ahmed Khan",     notes: "Oct tuition",                      printCount: 0 },
      { schoolId, studentId: students[2].id,  receiptNo: "RCT-2025-0006", invoiceIds: [invoices[11].id], totalAmount: 1200, method: "online",        receivedBy: "System",         notes: "Nov tuition online",                printCount: 1 },
      { schoolId, studentId: students[4].id,  receiptNo: "RCT-2025-0007", invoiceIds: [invoices[17].id], totalAmount: 1200, method: "online",        receivedBy: "System",         notes: "Sep tuition via portal",            printCount: 1 },
      { schoolId, studentId: students[5].id,  receiptNo: "RCT-2025-0008", invoiceIds: [invoices[20].id], totalAmount: 1350, method: "jazzcash",      receivedBy: "System",         notes: "Sep tuition – JazzCash",            printCount: 1 },
      { schoolId, studentId: students[5].id,  receiptNo: "RCT-2025-0009", invoiceIds: [invoices[21].id], totalAmount: 1350, method: "jazzcash",      receivedBy: "System",         notes: "Oct tuition – JazzCash",            printCount: 1 },
      { schoolId, studentId: students[7].id,  receiptNo: "RCT-2025-0010", invoiceIds: [invoices[27].id, invoices[30].id], totalAmount: 1800, method: "cheque", receivedBy: "Ahmed Khan", notes: "Sep tuition + transport CHQ-44513", printCount: 2 },
      { schoolId, studentId: students[9].id,  receiptNo: "RCT-2025-0011", invoiceIds: [invoices[34].id], totalAmount: 1350, method: "online",        receivedBy: "System",         notes: "Sep online payment",                printCount: 1 },
      { schoolId, studentId: students[9].id,  receiptNo: "RCT-2025-0012", invoiceIds: [invoices[35].id], totalAmount: 1350, method: "online",        receivedBy: "System",         notes: "Oct online payment",                printCount: 0 },
      { schoolId, studentId: students[10].id, receiptNo: "RCT-2025-0013", invoiceIds: [invoices[36].id, invoices[39].id, invoices[40].id], totalAmount: 2050, method: "bank_transfer", receivedBy: "Ahmed Khan", notes: "Sep tuition + lab + sports",  printCount: 1 },
      { schoolId, studentId: students[13].id, receiptNo: "RCT-2025-0014", invoiceIds: [invoices[46].id], totalAmount: 1500, method: "easypaisa",     receivedBy: "System",         notes: "Sep tuition – EasyPaisa",           printCount: 1 },
      { schoolId, studentId: students[15].id, receiptNo: "RCT-2025-0015", invoiceIds: [invoices[51].id, invoices[54].id], totalAmount: 2150, method: "bank_transfer", receivedBy: "Ahmed Khan", notes: "Sep tuition + development fund",  printCount: 1 },
      { schoolId, studentId: students[15].id, receiptNo: "RCT-2025-0016", invoiceIds: [invoices[52].id], totalAmount: 1650, method: "bank_transfer", receivedBy: "Ahmed Khan",     notes: "Oct tuition",                      printCount: 0 },
      { schoolId, studentId: students[17].id, receiptNo: "RCT-2025-0017", invoiceIds: [invoices[59].id], totalAmount: 1650, method: "online",        receivedBy: "System",         notes: "Sep online transfer",               printCount: 1 },
      { schoolId, studentId: students[19].id, receiptNo: "RCT-2025-0018", invoiceIds: [invoices[63].id, invoices[66].id], totalAmount: 1850, method: "cheque", receivedBy: "Ahmed Khan", notes: "Sep tuition + exam fee CHQ-44516",  printCount: 2 },
    ])
    .returning();

  // ─── Fee Refunds ─────────────────────────────────────────────────────────────
  console.log("Seeding fee refunds...");
  await db.insert(feeRefundsTable).values([
    { schoolId, studentId: students[5].id,  invoiceId: invoices[20].id, receiptId: receipts[7].id,  refundNo: "REF-2025-0001", amount: 200,  reason: "Student withdrawn from transport – Sep refund",                    status: "approved",  approvedBy: "Ahmed Khan", approvedAt: daysAgo(50), notes: "Bank transfer processed" },
    { schoolId, studentId: students[0].id,  invoiceId: invoices[3].id,  receiptId: receipts[0].id,  refundNo: "REF-2025-0002", amount: 150,  reason: "Excess collection – balance credit forward to Oct",               status: "approved",  approvedBy: "Ahmed Khan", approvedAt: daysAgo(40), notes: "Adjusted against Oct invoice" },
    { schoolId, studentId: students[2].id,  invoiceId: invoices[12].id, receiptId: receipts[3].id,  refundNo: "REF-2025-0003", amount: 100,  reason: "Exam fee waived for scholarship student",                         status: "pending",   notes: "Awaiting principal approval" },
    { schoolId, studentId: students[10].id, invoiceId: invoices[40].id, receiptId: receipts[12].id, refundNo: "REF-2025-0004", amount: 100,  reason: "Student did not participate in sports this term",                 status: "rejected",  approvedBy: "Ahmed Khan", approvedAt: daysAgo(15), notes: "Rejected: policy – no refund after participation cutoff" },
    { schoolId, studentId: students[7].id,  invoiceId: invoices[27].id, receiptId: receipts[9].id,  refundNo: "REF-2025-0005", amount: 200,  reason: "Double payment detected on Sep cheque",                           status: "pending",   notes: "Under investigation" },
    { schoolId, studentId: students[17].id, invoiceId: invoices[59].id, receiptId: receipts[16].id, refundNo: "REF-2025-0006", amount: 300,  reason: "Rania promoted early – partial month refund",                     status: "approved",  approvedBy: "Fatima Siddiqui", approvedAt: daysAgo(5), notes: "Refund via JazzCash" },
  ]);

  // ─── Fee Advance Payments ────────────────────────────────────────────────────
  console.log("Seeding fee advance payments...");
  await db.insert(feeAdvancePaymentsTable).values([
    { schoolId, studentId: students[0].id,  referenceNo: "ADV-2025-0001", amount: 3600, adjustedAmount: 3600, method: "bank_transfer", description: "Annual advance – 3 months tuition (Oct, Nov, Dec)",   receivedBy: "Ahmed Khan",    status: "fully_adjusted" },
    { schoolId, studentId: students[10].id, referenceNo: "ADV-2025-0002", amount: 2000, adjustedAmount: 1750, method: "cash",          description: "Advance deposit for remaining Term 1 fees",            receivedBy: "Ahmed Khan",    status: "partial" },
    { schoolId, studentId: students[15].id, referenceNo: "ADV-2025-0003", amount: 1650, adjustedAmount: 0,    method: "bank_transfer", description: "Advance for Dec 2025 tuition",                         receivedBy: "Ahmed Khan",    status: "available" },
    { schoolId, studentId: students[19].id, referenceNo: "ADV-2025-0004", amount: 3300, adjustedAmount: 3300, method: "cheque",        description: "Full term advance – Oct, Nov, Dec tuition",            receivedBy: "Ahmed Khan",    status: "fully_adjusted" },
    { schoolId, studentId: students[7].id,  referenceNo: "ADV-2025-0005", amount: 500,  adjustedAmount: 0,    method: "cash",          description: "Partial advance for transport & exam fees",             receivedBy: "Ahmed Khan",    status: "available" },
    { schoolId, studentId: students[13].id, referenceNo: "ADV-2025-0006", amount: 4500, adjustedAmount: 4500, method: "easypaisa",     description: "3-month advance (Oct–Dec) via EasyPaisa",              receivedBy: "System",        status: "fully_adjusted" },
    { schoolId, studentId: students[4].id,  referenceNo: "ADV-2025-0007", amount: 600,  adjustedAmount: 600,  method: "online",        description: "Oct partial advance – adjusted",                        receivedBy: "System",        status: "fully_adjusted" },
    { schoolId, studentId: students[9].id,  referenceNo: "ADV-2025-0008", amount: 1350, adjustedAmount: 0,    method: "online",        description: "Nov tuition advance deposited",                         receivedBy: "System",        status: "available" },
  ]);

  // ─── Fee Audit Logs ──────────────────────────────────────────────────────────
  console.log("Seeding fee audit logs...");
  await db.insert(feeAuditLogsTable).values([
    { schoolId, action: "STRUCTURE_CREATED",  entityType: "structure",       entityId: feeStructures[0].id,  performedBy: "Ahmed Khan",      description: `Fee structure 'Grade 5 Tuition – Sep 2025' created (Rs 1,200)`,              createdAt: daysAgo(70) },
    { schoolId, action: "STRUCTURE_CREATED",  entityType: "structure",       entityId: feeStructures[3].id,  performedBy: "Ahmed Khan",      description: `Fee structure 'Grade 6 Tuition – Sep 2025' created (Rs 1,350)`,              createdAt: daysAgo(70) },
    { schoolId, action: "INVOICE_CREATED",    entityType: "invoice",         entityId: invoices[0].id,       performedBy: "Ahmed Khan",      description: `Invoice created: Emma Johnson – Grade 5 Tuition Sep 2025 (Rs 1,200)`,        createdAt: daysAgo(68) },
    { schoolId, action: "INVOICE_CREATED",    entityType: "invoice",         entityId: invoices[13].id,      performedBy: "Ahmed Khan",      description: `Invoice created: Omar Farooq – Grade 5 Tuition Sep 2025 (Rs 1,200)`,        createdAt: daysAgo(68) },
    { schoolId, action: "PAYMENT_RECEIVED",   entityType: "payment",         entityId: invoices[0].id,       performedBy: "Ahmed Khan",      description: `Rs 1,200 received from Emma Johnson via bank transfer – Sep tuition`,        createdAt: daysAgo(62) },
    { schoolId, action: "RECEIPT_ISSUED",     entityType: "receipt",         entityId: receipts[0].id,       performedBy: "Ahmed Khan",      description: `Receipt RCT-2025-0001 issued to Emma Johnson for Rs 1,800`,                  createdAt: daysAgo(62) },
    { schoolId, action: "PAYMENT_RECEIVED",   entityType: "payment",         entityId: invoices[27].id,      performedBy: "Ahmed Khan",      description: `Rs 1,350 received from Sara Ahmed via cheque (CHQ-44513)`,                   createdAt: daysAgo(60) },
    { schoolId, action: "PAYMENT_RECEIVED",   entityType: "payment",         entityId: invoices[51].id,      performedBy: "Ahmed Khan",      description: `Rs 1,650 received from Aisha Patel via bank transfer – Sep tuition`,         createdAt: daysAgo(63) },
    { schoolId, action: "ADVANCE_RECORDED",   entityType: "advance_payment", entityId: students[0].id,       performedBy: "Ahmed Khan",      description: `Advance ADV-2025-0001 of Rs 3,600 recorded for Emma Johnson (3-month)`,     createdAt: daysAgo(65) },
    { schoolId, action: "CONCESSION_APPLIED", entityType: "concession",      entityId: students[1].id,       performedBy: "Ahmed Khan",      description: `Sibling discount Rs 200 applied to Liam Brown – Sep & Oct tuition`,          createdAt: daysAgo(60) },
    { schoolId, action: "FINE_APPLIED",       entityType: "invoice",         entityId: invoices[6].id,       performedBy: "System",          description: `Late fine Rs 100 auto-applied: Liam Brown – Oct tuition 7+ days overdue`,   createdAt: daysAgo(45) },
    { schoolId, action: "FINE_APPLIED",       entityType: "invoice",         entityId: invoices[13].id,      performedBy: "System",          description: `Late fine Rs 150 auto-applied: Omar Farooq – Sep tuition 7+ days overdue`,  createdAt: daysAgo(55) },
    { schoolId, action: "FINE_APPLIED",       entityType: "invoice",         entityId: invoices[23].id,      performedBy: "System",          description: `Late fine Rs 200 auto-applied: Noah Wilson – Sep tuition 7+ days overdue`,  createdAt: daysAgo(55) },
    { schoolId, action: "FINE_APPLIED",       entityType: "invoice",         entityId: invoices[55].id,      performedBy: "System",          description: `Late fine Rs 200 auto-applied: Ethan Thomas – Sep tuition 7+ days overdue`, createdAt: daysAgo(54) },
    { schoolId, action: "REFUND_REQUESTED",   entityType: "refund",          entityId: receipts[7].id,       performedBy: "Ahmed Khan",      description: `Refund REF-2025-0001 raised for Olivia Davis – Rs 200 transport refund`,    createdAt: daysAgo(55) },
    { schoolId, action: "REFUND_APPROVED",    entityType: "refund",          entityId: receipts[7].id,       performedBy: "Ahmed Khan",      description: `Refund REF-2025-0001 approved – Rs 200 for Olivia Davis`,                   createdAt: daysAgo(50) },
    { schoolId, action: "PAYMENT_RECEIVED",   entityType: "payment",         entityId: invoices[1].id,       performedBy: "System",          description: `Rs 1,200 received from Emma Johnson via JazzCash – Oct tuition`,            createdAt: daysAgo(32) },
    { schoolId, action: "RECEIPT_ISSUED",     entityType: "receipt",         entityId: receipts[1].id,       performedBy: "System",          description: `Receipt RCT-2025-0002 issued to Emma Johnson for Rs 1,200`,                 createdAt: daysAgo(32) },
    { schoolId, action: "ADVANCE_ADJUSTED",   entityType: "advance_payment", entityId: students[10].id,      performedBy: "Ahmed Khan",      description: `Rs 1,750 from ADV-2025-0002 adjusted against Sophia Martinez invoices`,     createdAt: daysAgo(30) },
    { schoolId, action: "REMINDER_SENT",      entityType: "invoice",         entityId: students[3].id,       performedBy: "System",          description: `Automated fee reminder sent to Omar Farooq (3 invoices overdue, Rs 3,600)`, createdAt: daysAgo(25) },
    { schoolId, action: "REMINDER_SENT",      entityType: "invoice",         entityId: students[6].id,       performedBy: "System",          description: `Automated fee reminder sent to Noah Wilson (4 invoices overdue, Rs 3,600)`,  createdAt: daysAgo(25) },
    { schoolId, action: "REMINDER_SENT",      entityType: "invoice",         entityId: students[16].id,      performedBy: "System",          description: `Automated fee reminder sent to Ethan Thomas (4 invoices overdue, Rs 3,520)`, createdAt: daysAgo(24) },
    { schoolId, action: "CONCESSION_APPLIED", entityType: "concession",      entityId: students[14].id,      performedBy: "Ahmed Khan",      description: `Sports scholarship Rs 200 applied to Nadia Qureshi – Sep tuition`,          createdAt: daysAgo(56) },
    { schoolId, action: "PAYMENT_RECEIVED",   entityType: "payment",         entityId: invoices[2].id,       performedBy: "System",          description: `Rs 1,200 received from Emma Johnson via EasyPaisa – Nov tuition`,           createdAt: daysAgo(8) },
    { schoolId, action: "FINE_WAIVED",        entityType: "invoice",         entityId: invoices[5].id,       performedBy: "Ahmed Khan",      description: `Fine Rs 50 waived for Liam Brown – financial hardship (principal approval)`, createdAt: daysAgo(10) },
    { schoolId, action: "RECEIPT_PRINTED",    entityType: "receipt",         entityId: receipts[0].id,       performedBy: "Ahmed Khan",      description: `Receipt RCT-2025-0001 reprinted (copy #2) – parent request`,               createdAt: daysAgo(3) },
    { schoolId, action: "REFUND_REQUESTED",   entityType: "refund",          entityId: receipts[16].id,      performedBy: "Fatima Siddiqui", description: `Refund REF-2025-0006 raised for Rania Baig – early promotion Rs 300`,       createdAt: daysAgo(7) },
    { schoolId, action: "REFUND_APPROVED",    entityType: "refund",          entityId: receipts[16].id,      performedBy: "Fatima Siddiqui", description: `Refund REF-2025-0006 approved Rs 300 for Rania Baig via JazzCash`,          createdAt: daysAgo(5) },
  ]);

  // ─── Announcements ───────────────────────────────────────────────────────────
  console.log("Seeding announcements...");
  await db.insert(announcementsTable).values([
    { schoolId, title: "Welcome to Term 1!", body: "We are excited to kick off Term 1 of 2025-2026. Check the updated timetable.", audience: "all", authorName: "Greenwood Admin" },
    { schoolId, title: "Parent-Teacher Meeting", body: "PTM is scheduled for next Friday at 4 PM in the main hall.", audience: "parents", authorName: "Greenwood Admin" },
    { schoolId, title: "Fee Payment Deadline – November", body: "Kindly ensure all November fees are cleared before 30 Nov. Late fine Rs 50 applies after 7 days.", audience: "parents", authorName: "Ahmed Khan" },
    { schoolId, title: "Mid-Term Exams Schedule", body: "Mid-term exams commence 15 October. Timetable posted on the notice board.", audience: "all", authorName: "Sarah Mitchell" },
    { schoolId, title: "Defaulter Notice – Action Required", body: "7 students have outstanding fees exceeding 60 days. Accounts office will take action.", audience: "parents", authorName: "Ahmed Khan" },
  ]);

  // ─── Subscription Invoice ────────────────────────────────────────────────────
  console.log("Seeding subscription invoice...");
  const periodStart = new Date();
  await db.insert(subscriptionInvoicesTable).values({
    schoolId, periodStart: isoDate(periodStart), periodEnd: isoDate(periodEnd),
    amount: 149, status: "paid", method: "manual", paidAt: new Date(),
  });

  // ─── Summary ────────────────────────────────────────────────────────────────
  // ─── Fix platform owner's active school pointer ──────────────────────────────
  // Re-seeding deletes and recreates the school with a new UUID. Any platform
  // owner whose active_school_id still points to the old UUID gets 402 on every
  // API call. Update all platform owners to point at the freshly seeded school.
  const platformOwners = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(ne(usersTable.isPlatformOwner, false));
  if (platformOwners.length > 0) {
    await db
      .update(usersTable)
      .set({ activeSchoolId: schoolId })
      .where(ne(usersTable.isPlatformOwner, false));
    console.log(`   Fixed active_school_id for ${platformOwners.length} platform owner(s) → ${schoolId}`);
  }

  console.log("\n✅ Seed complete!");
  console.log(`   School:      Greenwood High`);
  console.log(`   Students:    ${students.length} (5 per class × 4 classes)`);
  console.log(`   Invoices:    ${invoices.length} (3 months × all students + one-time fees)`);
  console.log(`   Payments:    44 (cash, cheque, bank_transfer, online, jazzcash, easypaisa)`);
  console.log(`   Concessions: 7  (sibling discount, scholarship, merit, orphan, sports)`);
  console.log(`   Receipts:    ${receipts.length}`);
  console.log(`   Refunds:     6  (2 approved, 2 pending, 1 rejected)`);
  console.log(`   Advances:    8  (available, partial, fully_adjusted)`);
  console.log(`   Audit Logs:  28`);
  console.log(`   Fee Heads:   7  (tuition, transport, exam, library, lab, sports, dev fund)`);
  console.log(`   Structures:  20 (3 months × 4 classes + one-time fees)`);
  console.log(`   Defaulters:  Omar, Noah, Ethan (all 3 months unpaid with fines)`);

  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
