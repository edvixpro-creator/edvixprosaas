import { z } from "zod";
import { Router, type IRouter } from "express";
import { eq, and, desc, sql, gte, lte } from "drizzle-orm";
import {
  db,
  schoolsTable,
  subscriptionInvoicesTable,
  studentsTable,
  staffTable,
  classesTable,
  sectionsTable,
  attendanceTable,
  feeInvoicesTable,
  feePaymentsTable,
  guardiansTable,
  guardianStudentsTable,
  payrollRecordsTable,
  accountingEntriesTable,
  announcementsTable,
  jobPostingsTable,
  applicationsTable,
  interviewsTable,
  staffAcademicRecordsTable,
  staffWorkExperienceTable,
  staffAttendanceTable,
} from "@workspace/db";
import {
  GetSchoolSubscriptionResponse,
  CreateSubscriptionCheckoutBody,
  CreateSubscriptionCheckoutResponse,
  GetSchoolSummaryResponse,
  UpdateClassParams,
  DeleteClassParams,
  UpdateSectionParams,
  DeleteSectionParams,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireRole,
  requireActiveSchool,
  getCtx,
} from "../lib/auth";
import { serializeSchool } from "../lib/serialize";
import { createCheckout } from "../lib/stripe";

const router: IRouter = Router();

router.use(requireSchool);
router.use(requireRole("school_admin"));

router.get("/school/subscription", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.id, ctx.schoolId!));
  if (!school) {
    res.status(404).json({ error: "School not found" });
    return;
  }
  const invoices = await db
    .select({
      id: subscriptionInvoicesTable.id,
      invoiceNumber: subscriptionInvoicesTable.invoiceNumber,
      schoolId: subscriptionInvoicesTable.schoolId,
      schoolName: schoolsTable.name,
      periodStart: subscriptionInvoicesTable.periodStart,
      periodEnd: subscriptionInvoicesTable.periodEnd,
      dueDate: subscriptionInvoicesTable.dueDate,
      amount: subscriptionInvoicesTable.amount,
      status: subscriptionInvoicesTable.status,
      method: subscriptionInvoicesTable.method,
      paidAt: subscriptionInvoicesTable.paidAt,
      createdAt: subscriptionInvoicesTable.createdAt,
    })
    .from(subscriptionInvoicesTable)
    .leftJoin(
      schoolsTable,
      eq(schoolsTable.id, subscriptionInvoicesTable.schoolId),
    )
    .where(eq(subscriptionInvoicesTable.schoolId, ctx.schoolId!))
    .orderBy(desc(subscriptionInvoicesTable.createdAt));

  res.json(
    GetSchoolSubscriptionResponse.parse({
      school: await serializeSchool(school),
      invoices: invoices.map((r) => ({
        ...r,
        schoolName: r.schoolName ?? "",
      })),
    }),
  );
});

router.post(
  "/school/subscription/checkout",
  async (req, res): Promise<void> => {
    const parsed = CreateSubscriptionCheckoutBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const ctx = getCtx(req);
    const [school] = await db
      .select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, ctx.schoolId!));
    if (!school) {
      res.status(404).json({ error: "School not found" });
      return;
    }
    if (!school.selfPayEnabled) {
      res.status(403).json({
        error: "Online self-payment is not enabled for this school.",
        code: "self_pay_disabled",
      });
      return;
    }
    const result = await createCheckout({
      amount: school.monthlyPrice,
      description: `${school.name} — monthly subscription`,
      successUrl: parsed.data.successUrl,
      cancelUrl: parsed.data.cancelUrl,
      metadata: { type: "subscription", schoolId: school.id },
    });
    res.json(CreateSubscriptionCheckoutResponse.parse(result));
  },
);

router.get("/school/summary", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  const today = new Date().toISOString().slice(0, 10);
  const todayStart = new Date(today);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  const firstDayOfMonth = new Date();
  firstDayOfMonth.setDate(1);
  firstDayOfMonth.setHours(0, 0, 0, 0);

  const firstDayOfYear = new Date();
  firstDayOfYear.setMonth(0, 1);
  firstDayOfYear.setHours(0, 0, 0, 0);

  // ── 1. Student & Staff Statistics ──
  const [{ totalStudents }] = await db
    .select({ totalStudents: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(eq(studentsTable.schoolId, schoolId));
  const [{ activeStudents }] = await db
    .select({ activeStudents: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.status, "active")));
  const [{ activeStaff }] = await db
    .select({ activeStaff: sql<number>`count(*)::int` })
    .from(staffTable)
    .where(eq(staffTable.schoolId, schoolId));
  const [{ families }] = await db
    .select({ families: sql<number>`count(distinct ${guardiansTable.id})::int` })
    .from(guardiansTable)
    .where(eq(guardiansTable.schoolId, schoolId));

  // ── 2. Daily Statistics ──
  const todayPayments = await db
    .select()
    .from(feePaymentsTable)
    .where(
      and(
        eq(feePaymentsTable.schoolId, schoolId),
        gte(feePaymentsTable.createdAt, todayStart),
        lte(feePaymentsTable.createdAt, todayEnd),
      ),
    );
  const todayFeeCollection = todayPayments.reduce((sum, p) => sum + p.amount, 0);

  const todayExpenses = await db
    .select()
    .from(accountingEntriesTable)
    .where(
      and(
        eq(accountingEntriesTable.schoolId, schoolId),
        eq(accountingEntriesTable.type, "expense"),
        eq(accountingEntriesTable.entryDate, today),
      ),
    );
  const todayExpensesTotal = todayExpenses.reduce((sum, e) => sum + e.amount, 0);

  const [{ newAdmissionsToday }] = await db
    .select({ newAdmissionsToday: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, schoolId),
        gte(studentsTable.enrolledAt, todayStart),
        lte(studentsTable.enrolledAt, todayEnd),
      ),
    );

  const [{ withdrawalsToday }] = await db
    .select({ withdrawalsToday: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, schoolId),
        eq(studentsTable.status, "withdrawn"),
        gte(studentsTable.withdrawnAt, todayStart),
        lte(studentsTable.withdrawnAt, todayEnd),
      ),
    );

  // ── 3. Fee Statistics ──
  const invoices = await db
    .select()
    .from(feeInvoicesTable)
    .where(eq(feeInvoicesTable.schoolId, schoolId));
  const totalFeesAmount = invoices.reduce((sum, i) => sum + i.amount, 0);
  const feesReceived = invoices.reduce((sum, i) => sum + i.amountPaid, 0);
  const feesOutstanding = invoices.reduce((sum, i) => sum + (i.amount - i.amountPaid), 0);
  const badDebts = invoices
    .filter((i) => i.status === "overdue")
    .reduce((sum, i) => sum + (i.amount - i.amountPaid), 0);
  const defaultersCount = invoices.filter((i) => i.amountPaid < i.amount && i.status !== "paid").length;

  // ── 4. Defaulters by Month ──
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const defaultersByMonth = [];
  for (let i = 0; i < 6; i++) {
    const monthDate = new Date();
    monthDate.setMonth(monthDate.getMonth() - i);
    const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59, 999);
    const monthInvoices = invoices.filter((inv) => {
      const d = new Date(inv.createdAt);
      return d >= monthStart && d <= monthEnd;
    });
    const monthDefaulters = monthInvoices.filter((inv) => inv.amountPaid < inv.amount).length;
    const monthOutstanding = monthInvoices.reduce((sum, inv) => sum + (inv.amount - inv.amountPaid), 0);
    defaultersByMonth.push({
      month: monthNames[monthDate.getMonth()],
      defaulters: monthDefaulters,
      outstanding: monthOutstanding,
    });
  }
  defaultersByMonth.reverse();

  // ── 5. Payroll Statistics ──
  const payrollRecords = await db
    .select()
    .from(payrollRecordsTable)
    .where(eq(payrollRecordsTable.schoolId, schoolId));
  const currentMonth = new Date().toISOString().slice(0, 7);
  const currentMonthPayroll = payrollRecords.filter((r) => r.month === currentMonth);
  const totalSalary = currentMonthPayroll.reduce((sum, r) => sum + r.netSalary, 0);
  const salaryPaid = currentMonthPayroll
    .filter((r) => r.status === "paid")
    .reduce((sum, r) => sum + r.netSalary, 0);
  const salaryPayable = totalSalary - salaryPaid;
  const salarySlips = currentMonthPayroll.length;
  const paidSlips = currentMonthPayroll.filter((r) => r.status === "paid").length;

  // ── 6. Attendance Summary ──
  const [todayStudentAttendance, todayStaffAttendance] = await Promise.all([
    db.select({ status: attendanceTable.status })
      .from(attendanceTable)
      .where(and(eq(attendanceTable.schoolId, schoolId), eq(attendanceTable.date, today))),
    db.select({ status: staffAttendanceTable.status })
      .from(staffAttendanceTable)
      .innerJoin(staffTable, eq(staffAttendanceTable.staffId, staffTable.id))
      .where(and(eq(staffTable.schoolId, schoolId), eq(staffAttendanceTable.date, today))),
  ]);

  const countByStatus = (rows: { status: string }[], s: string) => rows.filter((a) => a.status === s).length;

  const studentPresent = countByStatus(todayStudentAttendance, "present");
  const studentAbsent  = countByStatus(todayStudentAttendance, "absent");
  const studentLate    = countByStatus(todayStudentAttendance, "late");
  const studentHalfday = countByStatus(todayStudentAttendance, "halfday");
  const studentLeave   = countByStatus(todayStudentAttendance, "leave");
  const studentHoliday = countByStatus(todayStudentAttendance, "holiday");
  const studentAttendanceRate = todayStudentAttendance.length > 0
    ? Math.round(((studentPresent + studentLate) / todayStudentAttendance.length) * 100)
    : 0;

  const staffPresent  = countByStatus(todayStaffAttendance, "present");
  const staffAbsent   = countByStatus(todayStaffAttendance, "absent");
  const staffLate     = countByStatus(todayStaffAttendance, "late");
  const staffHalfday  = countByStatus(todayStaffAttendance, "halfday");
  const staffLeave    = countByStatus(todayStaffAttendance, "leave");
  const staffHoliday  = countByStatus(todayStaffAttendance, "holiday");
  const staffAttendanceRate = todayStaffAttendance.length > 0
    ? Math.round(((staffPresent + staffLate) / todayStaffAttendance.length) * 100)
    : 0;

  const recentAnn = await db
    .select()
    .from(announcementsTable)
    .where(eq(announcementsTable.schoolId, schoolId))
    .orderBy(desc(announcementsTable.createdAt))
    .limit(5);

  res.json(
    GetSchoolSummaryResponse.parse({
      // 1. Student & Staff
      activeStudents: Number(activeStudents),
      activeStaff: Number(activeStaff),
      families: Number(families),
      totalStudents: Number(totalStudents),

      // 2. Daily
      todayFeeCollection,
      todayExpenses: todayExpensesTotal,
      newAdmissionsToday: Number(newAdmissionsToday),
      withdrawalsToday: Number(withdrawalsToday),

      // 3. Fee
      totalFeesAmount,
      badDebts,
      feesReceived,
      feesOutstanding,
      defaultersCount,

      // 4. Defaulters by month
      defaultersByMonth,

      // 5. Payroll
      salarySlips,
      totalSalary,
      salaryPaid,
      salaryPayable,
      paidSlips,

      // 6. Attendance
      studentPresent,
      studentAbsent,
      studentLate,
      studentHalfday,
      studentLeave,
      studentHoliday,
      studentAttendanceRate,
      staffPresent,
      staffAbsent,
      staffLate,
      staffHalfday,
      staffLeave,
      staffHoliday,
      staffAttendanceRate,

      // Announcements
      recentAnnouncements: recentAnn.map((a) => ({
        id: a.id,
        schoolId: a.schoolId,
        title: a.title,
        body: a.body,
        audience: a.audience as "all" | "teachers" | "students" | "parents" | "class",
        classId: a.classId,
        className: null,
        authorName: a.authorName,
        createdAt: a.createdAt,
      })),
    }),
  );
});

// ── Classes CRUD ──

router.get("/classes", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  const classes = await db
    .select()
    .from(classesTable)
    .where(eq(classesTable.schoolId, schoolId))
    .orderBy(classesTable.sequence, classesTable.createdAt);

  if (classes.length === 0) {
    res.json([]);
    return;
  }

  const classIds = new Set(classes.map((c) => c.id));

  // Fetch all active students for this school, filter by classId in memory
  const allStudents = await db
    .select({ id: studentsTable.id, classId: studentsTable.classId, status: studentsTable.status })
    .from(studentsTable)
    .where(eq(studentsTable.schoolId, schoolId));

  const studentCountMap: Record<string, number> = {};
  const studentToClass: Record<string, string> = {};
  const allStudentIds: string[] = [];

  for (const s of allStudents) {
    if (s.classId && classIds.has(s.classId)) {
      studentToClass[s.id] = s.classId;
      allStudentIds.push(s.id);
      if (s.status === "active") {
        studentCountMap[s.classId] = (studentCountMap[s.classId] ?? 0) + 1;
      }
    }
  }

  // Paid fee amounts per class (via students)
  const budgetMap: Record<string, number> = {};
  if (allStudentIds.length > 0) {
    const feeRows = await db
      .select({
        studentId: feeInvoicesTable.studentId,
        amountPaid: sql<number>`sum(${feeInvoicesTable.amountPaid})::float`,
      })
      .from(feeInvoicesTable)
      .where(eq(feeInvoicesTable.schoolId, schoolId))
      .groupBy(feeInvoicesTable.studentId);

    const studentIdSet = new Set(allStudentIds);
    for (const row of feeRows) {
      if (!studentIdSet.has(row.studentId)) continue;
      const cid = studentToClass[row.studentId];
      if (cid) budgetMap[cid] = (budgetMap[cid] ?? 0) + Number(row.amountPaid);
    }
  }

  // Incharge names — fetch all staff, filter in memory
  const allStaff = await db
    .select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName })
    .from(staffTable)
    .where(eq(staffTable.schoolId, schoolId));

  const inchargeMap: Record<string, string> = Object.fromEntries(
    allStaff.map((s) => [s.id, `${s.firstName} ${s.lastName}`]),
  );

  res.json(
    classes.map((c) => {
      const studentCount = studentCountMap[c.id] ?? 0;
      const totalFee = studentCount * (c.fee ?? 0);
      const budget = budgetMap[c.id] ?? 0;
      return {
        id: c.id,
        schoolId: c.schoolId,
        name: c.name,
        gradeLevel: c.gradeLevel,
        section: c.section,
        classTeacherId: c.classTeacherId,
        classTeacherName: null,
        inchargeId: c.inchargeId,
        inchargeName: c.inchargeId ? (inchargeMap[c.inchargeId] ?? null) : null,
        academicYear: c.academicYear,
        fee: c.fee ?? 0,
        examMarkingSystem: c.examMarkingSystem,
        sequence: c.sequence,
        studentCount,
        totalFee,
        budget,
      };
    }),
  );
});

router.post("/classes", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { name, gradeLevel, section, classTeacherId, inchargeId, academicYear, fee, examMarkingSystem, sequence } = req.body;

  if (!name) {
    res.status(400).json({ error: "name is required" });
    return;
  }

  const [created] = await db
    .insert(classesTable)
    .values({
      schoolId,
      name,
      gradeLevel: gradeLevel ?? null,
      section: section ?? null,
      classTeacherId: classTeacherId ?? null,
      inchargeId: inchargeId ?? null,
      academicYear: academicYear ?? null,
      fee: fee ?? 0,
      examMarkingSystem: examMarkingSystem ?? "grade_based",
      sequence: sequence ?? null,
    })
    .returning();

  res.status(201).json({
    id: created.id,
    schoolId: created.schoolId,
    name: created.name,
    gradeLevel: created.gradeLevel,
    section: created.section,
    classTeacherId: created.classTeacherId,
    classTeacherName: null,
    inchargeId: created.inchargeId,
    inchargeName: null,
    academicYear: created.academicYear,
    fee: created.fee,
    examMarkingSystem: created.examMarkingSystem,
    sequence: created.sequence,
    studentCount: 0,
    totalFee: 0,
    budget: 0,
  });
});

router.patch("/classes/:classId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = UpdateClassParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: "Invalid classId" }); return; }
  const classId = parsed.data.classId;
  const { name, gradeLevel, section, classTeacherId, inchargeId, academicYear, fee, examMarkingSystem, sequence } = req.body;

  type ClassUpdate = {
    name?: string;
    gradeLevel?: string | null;
    section?: string | null;
    classTeacherId?: string | null;
    inchargeId?: string | null;
    academicYear?: string | null;
    fee?: number;
    examMarkingSystem?: string | null;
    sequence?: number | null;
  };
  const updates: ClassUpdate = {};
  if (name !== undefined) updates.name = name as string;
  if (gradeLevel !== undefined) updates.gradeLevel = gradeLevel as string | null;
  if (section !== undefined) updates.section = section as string | null;
  if (classTeacherId !== undefined) updates.classTeacherId = classTeacherId as string | null;
  if (inchargeId !== undefined) updates.inchargeId = inchargeId as string | null;
  if (academicYear !== undefined) updates.academicYear = academicYear as string | null;
  if (fee !== undefined) updates.fee = fee as number;
  if (examMarkingSystem !== undefined) updates.examMarkingSystem = examMarkingSystem as string | null;
  if (sequence !== undefined) updates.sequence = sequence as number | null;

  const [updated] = await db
    .update(classesTable)
    .set(updates)
    .where(and(eq(classesTable.id, classId), eq(classesTable.schoolId, schoolId)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Class not found" });
    return;
  }

  res.json({
    id: updated.id,
    schoolId: updated.schoolId,
    name: updated.name,
    gradeLevel: updated.gradeLevel,
    section: updated.section,
    classTeacherId: updated.classTeacherId,
    classTeacherName: null,
    inchargeId: updated.inchargeId,
    inchargeName: null,
    academicYear: updated.academicYear,
    fee: updated.fee,
    examMarkingSystem: updated.examMarkingSystem,
    sequence: updated.sequence,
    studentCount: 0,
    totalFee: 0,
    budget: 0,
  });
});

router.delete("/classes/:classId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = DeleteClassParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: "Invalid classId" }); return; }
  const classId = parsed.data.classId;

  await db
    .delete(classesTable)
    .where(and(eq(classesTable.id, classId), eq(classesTable.schoolId, schoolId)));

  res.status(204).send();
});

// ── Sections CRUD ──

router.get("/sections", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const classIdFilter = req.query.classId as string | undefined;

  const sections = await db
    .select()
    .from(sectionsTable)
    .where(
      classIdFilter
        ? and(eq(sectionsTable.schoolId, schoolId), eq(sectionsTable.classId, classIdFilter))
        : eq(sectionsTable.schoolId, schoolId),
    )
    .orderBy(sectionsTable.classId, sectionsTable.displayOrder);

  const allClasses = await db
    .select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable)
    .where(eq(classesTable.schoolId, schoolId));
  const classMap = Object.fromEntries(allClasses.map((c) => [c.id, c.name]));

  const allStaff = await db
    .select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName })
    .from(staffTable)
    .where(eq(staffTable.schoolId, schoolId));
  const staffMap = Object.fromEntries(allStaff.map((s) => [s.id, `${s.firstName} ${s.lastName}`]));

  res.json(
    sections.map((s) => ({
      id: s.id,
      schoolId: s.schoolId,
      classId: s.classId,
      className: classMap[s.classId] ?? null,
      name: s.name,
      displayOrder: s.displayOrder,
      inchargeId: s.inchargeId,
      inchargeName: s.inchargeId ? (staffMap[s.inchargeId] ?? null) : null,
    })),
  );
});

router.post("/sections", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { classId, name, displayOrder, inchargeId } = req.body;

  if (!name) {
    res.status(400).json({ error: "name is required" });
    return;
  }

  const [created] = await db
    .insert(sectionsTable)
    .values({
      schoolId,
      classId: classId ?? null,
      name,
      displayOrder: displayOrder ?? 1,
      inchargeId: inchargeId ?? null,
    })
    .returning();

  const allClasses = await db
    .select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable)
    .where(eq(classesTable.schoolId, schoolId));
  const classMap = Object.fromEntries(allClasses.map((c) => [c.id, c.name]));

  const allStaff = await db
    .select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName })
    .from(staffTable)
    .where(eq(staffTable.schoolId, schoolId));
  const staffMap = Object.fromEntries(allStaff.map((s) => [s.id, `${s.firstName} ${s.lastName}`]));

  res.status(201).json({
    id: created.id,
    schoolId: created.schoolId,
    classId: created.classId,
    className: classMap[created.classId] ?? null,
    name: created.name,
    displayOrder: created.displayOrder,
    inchargeId: created.inchargeId,
    inchargeName: created.inchargeId ? (staffMap[created.inchargeId] ?? null) : null,
  });
});

router.patch("/sections/:sectionId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = UpdateSectionParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: "Invalid sectionId" }); return; }
  const sectionId = parsed.data.sectionId;

  const { classId, name, displayOrder, inchargeId } = req.body;

  const [existing] = await db
    .select()
    .from(sectionsTable)
    .where(and(eq(sectionsTable.id, sectionId), eq(sectionsTable.schoolId, schoolId)));

  if (!existing) {
    res.status(404).json({ error: "Section not found" });
    return;
  }

  const [updated] = await db
    .update(sectionsTable)
    .set({
      classId: classId !== undefined ? (classId as string) : existing.classId,
      name: name !== undefined ? (name as string) : existing.name,
      displayOrder: displayOrder !== undefined ? (displayOrder as number) : existing.displayOrder,
      inchargeId: inchargeId !== undefined ? (inchargeId as string | null) : existing.inchargeId,
    })
    .where(and(eq(sectionsTable.id, sectionId), eq(sectionsTable.schoolId, schoolId)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Section not found" });
    return;
  }

  const allClasses = await db
    .select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable)
    .where(eq(classesTable.schoolId, schoolId));
  const classMap = Object.fromEntries(allClasses.map((c) => [c.id, c.name]));

  const allStaff = await db
    .select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName })
    .from(staffTable)
    .where(eq(staffTable.schoolId, schoolId));
  const staffMap = Object.fromEntries(allStaff.map((s) => [s.id, `${s.firstName} ${s.lastName}`]));

  res.json({
    id: updated.id,
    schoolId: updated.schoolId,
    classId: updated.classId,
    className: classMap[updated.classId] ?? null,
    name: updated.name,
    displayOrder: updated.displayOrder,
    inchargeId: updated.inchargeId,
    inchargeName: updated.inchargeId ? (staffMap[updated.inchargeId] ?? null) : null,
  });
});

router.delete("/sections/:sectionId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = DeleteSectionParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: "Invalid sectionId" }); return; }
  const sectionId = parsed.data.sectionId;

  await db
    .delete(sectionsTable)
    .where(and(eq(sectionsTable.id, sectionId), eq(sectionsTable.schoolId, schoolId)));

  res.status(204).send();
});

// ── Staff Academic Records & Work Experience ──────────────────────────────────

const AcademicRecordBody = z.object({
  degree:    z.string().nullable().optional(),
  year:      z.string().nullable().optional(),
  rollNo:    z.string().nullable().optional(),
  marks:     z.string().nullable().optional(),
  institute: z.string().nullable().optional(),
});

const WorkExperienceBody = z.object({
  designation: z.string().nullable().optional(),
  fromDate:    z.string().nullable().optional(),
  toDate:      z.string().nullable().optional(),
  institute:   z.string().nullable().optional(),
});

router.get("/staff/:staffId/academic-records", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId } = req.params;
  const rows = await db.select().from(staffAcademicRecordsTable)
    .where(and(eq(staffAcademicRecordsTable.staffId, staffId), eq(staffAcademicRecordsTable.schoolId, schoolId)))
    .orderBy(staffAcademicRecordsTable.createdAt);
  res.json(rows);
});

router.post("/staff/:staffId/academic-records", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId } = req.params;
  const parsed = AcademicRecordBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [row] = await db.insert(staffAcademicRecordsTable).values({
    staffId, schoolId,
    degree: b.degree ?? null, year: b.year ?? null,
    rollNo: b.rollNo ?? null, marks: b.marks ?? null,
    institute: b.institute ?? null,
  }).returning();
  res.status(201).json(row);
});

router.delete("/staff/:staffId/academic-records/:recordId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId, recordId } = req.params;
  await db.delete(staffAcademicRecordsTable)
    .where(and(
      eq(staffAcademicRecordsTable.id, recordId),
      eq(staffAcademicRecordsTable.staffId, staffId),
      eq(staffAcademicRecordsTable.schoolId, schoolId)
    ));
  res.status(204).send();
});

router.get("/staff/:staffId/work-experience", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId } = req.params;
  const rows = await db.select().from(staffWorkExperienceTable)
    .where(and(eq(staffWorkExperienceTable.staffId, staffId), eq(staffWorkExperienceTable.schoolId, schoolId)))
    .orderBy(staffWorkExperienceTable.createdAt);
  res.json(rows);
});

router.post("/staff/:staffId/work-experience", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId } = req.params;
  const parsed = WorkExperienceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [row] = await db.insert(staffWorkExperienceTable).values({
    staffId, schoolId,
    designation: b.designation ?? null, fromDate: b.fromDate ?? null,
    toDate: b.toDate ?? null, institute: b.institute ?? null,
  }).returning();
  res.status(201).json(row);
});

router.delete("/staff/:staffId/work-experience/:experienceId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId, experienceId } = req.params;
  await db.delete(staffWorkExperienceTable)
    .where(and(
      eq(staffWorkExperienceTable.id, experienceId),
      eq(staffWorkExperienceTable.staffId, staffId),
      eq(staffWorkExperienceTable.schoolId, schoolId)
    ));
  res.status(204).send();
});

// ── Staff Attendance ──────────────────────────────────────────────────────────
const StaffAttendanceBody = z.object({
  date:   z.string(),
  status: z.enum(["present", "absent", "late", "halfday", "leave", "holiday"]),
  note:   z.string().nullable().optional(),
});

router.get("/staff/:staffId/attendance", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId } = req.params;
  const year = req.query.year ? Number(req.query.year) : new Date().getFullYear();
  const startDate = `${year}-01-01`;
  const endDate   = `${year}-12-31`;
  const rows = await db.select().from(staffAttendanceTable)
    .where(and(
      eq(staffAttendanceTable.staffId, staffId),
      eq(staffAttendanceTable.schoolId, schoolId),
      gte(staffAttendanceTable.date, startDate),
      lte(staffAttendanceTable.date, endDate),
    ))
    .orderBy(staffAttendanceTable.date);
  res.json(rows);
});

router.get("/staff/attendance/daily", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  const rows = await db
    .select({
      staffId:     staffTable.id,
      firstName:   staffTable.firstName,
      lastName:    staffTable.lastName,
      department:  staffTable.department,
      designation: staffTable.designation,
      photoUrl:    staffTable.photoUrl,
      employeeId:  staffTable.employeeId,
      status:      staffAttendanceTable.status,
      note:        staffAttendanceTable.note,
    })
    .from(staffTable)
    .leftJoin(
      staffAttendanceTable,
      and(
        eq(staffAttendanceTable.staffId, staffTable.id),
        eq(staffAttendanceTable.date, date),
        eq(staffAttendanceTable.schoolId, schoolId),
      ),
    )
    .where(and(eq(staffTable.schoolId, schoolId), eq(staffTable.status, "active")))
    .orderBy(staffTable.firstName, staffTable.lastName);
  res.json(rows);
});

router.post("/staff/:staffId/attendance", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { staffId } = req.params;
  const parsed = StaffAttendanceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const { date, status, note } = parsed.data;
  const [row] = await db.insert(staffAttendanceTable)
    .values({ staffId, schoolId, date, status, note: note ?? null })
    .onConflictDoUpdate({
      target: [staffAttendanceTable.staffId, staffAttendanceTable.date],
      set: { status, note: note ?? null },
    })
    .returning();
  res.json(row);
});

// ── Recruitment ──────────────────────────────────────────────────────────────

const JobPostingBody = z.object({
  title: z.string(),
  department: z.string().nullable().optional(),
  designation: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  requirements: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
  vacancies: z.number().int().nullable().optional(),
  employmentType: z.string().nullable().optional(),
  salaryFrom: z.string().nullable().optional(),
  salaryTo: z.string().nullable().optional(),
});

const ApplicationBody = z.object({
  jobPostingId: z.string().uuid().nullable().optional(),
  applicantName: z.string(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  qualification: z.string().nullable().optional(),
  experience: z.string().nullable().optional(),
  coverLetter: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const InterviewBody = z.object({
  applicationId: z.string().uuid().nullable().optional(),
  jobPostingId: z.string().uuid().nullable().optional(),
  applicantName: z.string(),
  jobTitle: z.string().nullable().optional(),
  interviewDate: z.string().nullable().optional(),
  interviewTime: z.string().nullable().optional(),
  interviewType: z.string().nullable().optional(),
  interviewers: z.string().nullable().optional(),
  venue: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  result: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

// Job Postings
router.get("/job-postings", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const rows = await db
    .select()
    .from(jobPostingsTable)
    .where(eq(jobPostingsTable.schoolId, schoolId))
    .orderBy(desc(jobPostingsTable.createdAt));
  res.json(rows);
});

router.post("/job-postings", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = JobPostingBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [row] = await db.insert(jobPostingsTable).values({
    schoolId,
    title: b.title,
    department: b.department ?? null,
    designation: b.designation ?? null,
    description: b.description ?? null,
    requirements: b.requirements ?? null,
    status: b.status ?? "open",
    deadline: b.deadline ?? null,
    vacancies: b.vacancies ?? 1,
    employmentType: b.employmentType ?? null,
    salaryFrom: b.salaryFrom ?? null,
    salaryTo: b.salaryTo ?? null,
  }).returning();
  res.status(201).json(row);
});

router.patch("/job-postings/:jobPostingId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const jobPostingId = req.params.jobPostingId;
  const parsed = JobPostingBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [existing] = await db.select().from(jobPostingsTable)
    .where(and(eq(jobPostingsTable.id, jobPostingId), eq(jobPostingsTable.schoolId, schoolId)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const [updated] = await db.update(jobPostingsTable).set({
    title: b.title ?? existing.title,
    department: b.department !== undefined ? b.department : existing.department,
    designation: b.designation !== undefined ? b.designation : existing.designation,
    description: b.description !== undefined ? b.description : existing.description,
    requirements: b.requirements !== undefined ? b.requirements : existing.requirements,
    status: b.status ?? existing.status,
    deadline: b.deadline !== undefined ? b.deadline : existing.deadline,
    vacancies: b.vacancies ?? existing.vacancies,
    employmentType: b.employmentType !== undefined ? b.employmentType : existing.employmentType,
    salaryFrom: b.salaryFrom !== undefined ? b.salaryFrom : existing.salaryFrom,
    salaryTo: b.salaryTo !== undefined ? b.salaryTo : existing.salaryTo,
  }).where(and(eq(jobPostingsTable.id, jobPostingId), eq(jobPostingsTable.schoolId, schoolId))).returning();
  res.json(updated);
});

router.delete("/job-postings/:jobPostingId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const jobPostingId = req.params.jobPostingId;
  await db.delete(jobPostingsTable).where(and(eq(jobPostingsTable.id, jobPostingId), eq(jobPostingsTable.schoolId, schoolId)));
  res.status(204).send();
});

// Applications
router.get("/applications", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const rows = await db
    .select()
    .from(applicationsTable)
    .where(eq(applicationsTable.schoolId, schoolId))
    .orderBy(desc(applicationsTable.appliedAt));
  res.json(rows);
});

router.post("/applications", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = ApplicationBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [row] = await db.insert(applicationsTable).values({
    schoolId,
    jobPostingId: b.jobPostingId ?? null,
    applicantName: b.applicantName,
    email: b.email ?? null,
    phone: b.phone ?? null,
    qualification: b.qualification ?? null,
    experience: b.experience ?? null,
    coverLetter: b.coverLetter ?? null,
    status: b.status ?? "pending",
    notes: b.notes ?? null,
  }).returning();
  res.status(201).json(row);
});

router.patch("/applications/:applicationId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const applicationId = req.params.applicationId;
  const parsed = ApplicationBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [existing] = await db.select().from(applicationsTable)
    .where(and(eq(applicationsTable.id, applicationId), eq(applicationsTable.schoolId, schoolId)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const [updated] = await db.update(applicationsTable).set({
    jobPostingId: b.jobPostingId !== undefined ? b.jobPostingId : existing.jobPostingId,
    applicantName: b.applicantName ?? existing.applicantName,
    email: b.email !== undefined ? b.email : existing.email,
    phone: b.phone !== undefined ? b.phone : existing.phone,
    qualification: b.qualification !== undefined ? b.qualification : existing.qualification,
    experience: b.experience !== undefined ? b.experience : existing.experience,
    coverLetter: b.coverLetter !== undefined ? b.coverLetter : existing.coverLetter,
    status: b.status ?? existing.status,
    notes: b.notes !== undefined ? b.notes : existing.notes,
  }).where(and(eq(applicationsTable.id, applicationId), eq(applicationsTable.schoolId, schoolId))).returning();
  res.json(updated);
});

router.delete("/applications/:applicationId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const applicationId = req.params.applicationId;
  await db.delete(applicationsTable).where(and(eq(applicationsTable.id, applicationId), eq(applicationsTable.schoolId, schoolId)));
  res.status(204).send();
});

// Interviews
router.get("/interviews", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const rows = await db
    .select()
    .from(interviewsTable)
    .where(eq(interviewsTable.schoolId, schoolId))
    .orderBy(desc(interviewsTable.createdAt));
  res.json(rows);
});

router.post("/interviews", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const parsed = InterviewBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [row] = await db.insert(interviewsTable).values({
    schoolId,
    applicationId: b.applicationId ?? null,
    jobPostingId: b.jobPostingId ?? null,
    applicantName: b.applicantName,
    jobTitle: b.jobTitle ?? null,
    interviewDate: b.interviewDate ?? null,
    interviewTime: b.interviewTime ?? null,
    interviewType: b.interviewType ?? "in-person",
    interviewers: b.interviewers ?? null,
    venue: b.venue ?? null,
    status: b.status ?? "scheduled",
    result: b.result ?? "pending",
    notes: b.notes ?? null,
  }).returning();
  res.status(201).json(row);
});

router.patch("/interviews/:interviewId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const interviewId = req.params.interviewId;
  const parsed = InterviewBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }
  const b = parsed.data;
  const [existing] = await db.select().from(interviewsTable)
    .where(and(eq(interviewsTable.id, interviewId), eq(interviewsTable.schoolId, schoolId)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const [updated] = await db.update(interviewsTable).set({
    applicationId: b.applicationId !== undefined ? b.applicationId : existing.applicationId,
    jobPostingId: b.jobPostingId !== undefined ? b.jobPostingId : existing.jobPostingId,
    applicantName: b.applicantName ?? existing.applicantName,
    jobTitle: b.jobTitle !== undefined ? b.jobTitle : existing.jobTitle,
    interviewDate: b.interviewDate !== undefined ? b.interviewDate : existing.interviewDate,
    interviewTime: b.interviewTime !== undefined ? b.interviewTime : existing.interviewTime,
    interviewType: b.interviewType ?? existing.interviewType,
    interviewers: b.interviewers !== undefined ? b.interviewers : existing.interviewers,
    venue: b.venue !== undefined ? b.venue : existing.venue,
    status: b.status ?? existing.status,
    result: b.result ?? existing.result,
    notes: b.notes !== undefined ? b.notes : existing.notes,
  }).where(and(eq(interviewsTable.id, interviewId), eq(interviewsTable.schoolId, schoolId))).returning();
  res.json(updated);
});

router.delete("/interviews/:interviewId", requireActiveSchool, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const interviewId = req.params.interviewId;
  await db.delete(interviewsTable).where(and(eq(interviewsTable.id, interviewId), eq(interviewsTable.schoolId, schoolId)));
  res.status(204).send();
});

export default router;
