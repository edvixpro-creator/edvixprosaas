import { Router, type IRouter } from "express";
import { eq, and, desc, inArray, sql, gte } from "drizzle-orm";
import { z } from "zod";
import { autoPostEntry } from "./accounting";
import {
  db,
  schoolsTable,
  staffTable,
  staffAttendanceTable,
  dateSheetEntriesTable,
  payrollRecordsTable,
  salaryStructuresTable,
  salaryIncrementsTable,
  securityHoldsTable,
  holdLedgerTable,
  loansTable,
  settlementsTable,
  payrollAuditTable,
  payrollPolicyTable,
  accountingEntriesTable,
  campusSettingsTable,
  hrSettingsTable,
  moduleVisibilityTable,
  activityLogsTable,
} from "@workspace/db";
import { requireRole, requireActiveSchool, getCtx } from "../lib/auth";

// ── Module Visibility — canonical defaults ────────────────────────────────────
export const MODULE_DEFAULTS: Record<string, Record<string, boolean>> = {
  admin: {
    summary_stats: true,
    attendance_ring: true,
    fee_summary: true,
    exam_timeline: true,
    quick_actions: true,
  },
  teacher: {
    classes: true,
    attendance: true,
    grades: true,
    curriculum: true,
    timetable: true,
    messages: true,
    announcements: true,
    performance_tests: false,
    date_sheet: false,
    exam_results: false,
    payroll_view: false,
    fee_view: false,
    student_profiles: false,
    leave_requests: false,
    ptm: false,
    add_test: false,
  },
  student: {
    timetable: true,
    attendance: true,
    grades: true,
    fees: true,
    messages: true,
    announcements: true,
    performance: false,
    date_sheet: false,
    certificates: false,
  },
  parent: {
    children: true,
    fee_payments: true,
    messages: true,
    announcements: true,
    attendance_view: false,
    performance_view: false,
    date_sheet: false,
    timetable: false,
    ptm: false,
  },
};

const router: IRouter = Router();

router.use(requireActiveSchool);

// ─────────────────────────────────────────────────────────────────────────────
// DATE SHEET
// ─────────────────────────────────────────────────────────────────────────────

const DateSheetEntryBody = z.object({
  examName: z.string().min(1),
  examId: z.string().nullable().optional(),
  classId: z.string().nullable().optional(),
  className: z.string().nullable().optional(),
  sectionId: z.string().nullable().optional(),
  sectionName: z.string().nullable().optional(),
  subjectId: z.string().nullable().optional(),
  subjectName: z.string().nullable().optional(),
  examDate: z.string(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  duration: z.number().int().nullable().optional(),
  venue: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(["draft", "published"]).optional(),
});

router.get("/date-sheet", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(dateSheetEntriesTable)
    .where(eq(dateSheetEntriesTable.schoolId, ctx.schoolId!))
    .orderBy(dateSheetEntriesTable.examDate);
  res.json(rows);
});

router.post("/date-sheet", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = DateSheetEntryBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db
    .insert(dateSheetEntriesTable)
    .values({ schoolId: ctx.schoolId!, ...parsed.data, updatedAt: new Date() })
    .returning();
  res.status(201).json(row);
});

router.patch("/date-sheet/:entryId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = DateSheetEntryBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db
    .update(dateSheetEntriesTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(dateSheetEntriesTable.id, String(req.params.entryId)), eq(dateSheetEntriesTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.post("/date-sheet/:entryId/publish", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { status } = z.object({ status: z.enum(["draft", "published"]) }).parse(req.body);
  const [row] = await db
    .update(dateSheetEntriesTable)
    .set({ status, publishedAt: status === "published" ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(dateSheetEntriesTable.id, String(req.params.entryId)), eq(dateSheetEntriesTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.post("/date-sheet/bulk-publish", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { ids, status } = z.object({ ids: z.array(z.string()), status: z.enum(["draft", "published"]) }).parse(req.body);
  await db
    .update(dateSheetEntriesTable)
    .set({ status, publishedAt: status === "published" ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(dateSheetEntriesTable.schoolId, ctx.schoolId!), inArray(dateSheetEntriesTable.id, ids)));
  res.json({ ok: true, count: ids.length });
});

router.delete("/date-sheet/:entryId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db
    .delete(dateSheetEntriesTable)
    .where(and(eq(dateSheetEntriesTable.id, String(req.params.entryId)), eq(dateSheetEntriesTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ─────────────────────────────────────────────────────────────────────────────
// PAYROLL
// ─────────────────────────────────────────────────────────────────────────────

const PayrollBody = z.object({
  staffId: z.string(),
  month: z.string(),
  basicSalary: z.number().default(0),
  allowances: z.number().default(0),
  deductions: z.number().default(0),
  notes: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
});

router.get("/payroll", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select({
      id: payrollRecordsTable.id,
      schoolId: payrollRecordsTable.schoolId,
      staffId: payrollRecordsTable.staffId,
      staffName: staffTable.firstName,
      staffLastName: staffTable.lastName,
      month: payrollRecordsTable.month,
      basicSalary: payrollRecordsTable.basicSalary,
      allowances: payrollRecordsTable.allowances,
      deductions: payrollRecordsTable.deductions,
      netSalary: payrollRecordsTable.netSalary,
      status: payrollRecordsTable.status,
      paidAt: payrollRecordsTable.paidAt,
      notes: payrollRecordsTable.notes,
      createdAt: payrollRecordsTable.createdAt,
    })
    .from(payrollRecordsTable)
    .leftJoin(staffTable, eq(staffTable.id, payrollRecordsTable.staffId))
    .where(eq(payrollRecordsTable.schoolId, ctx.schoolId!))
    .orderBy(desc(payrollRecordsTable.month));
  res.json(rows.map((r) => ({
    ...r,
    staffName: r.staffName && r.staffLastName ? `${r.staffName} ${r.staffLastName}` : (r.staffName ?? null),
  })));
});

router.post("/payroll", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = PayrollBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [staff] = await db
    .select({ id: staffTable.id })
    .from(staffTable)
    .where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, parsed.data.staffId)));
  if (!staff) { res.status(400).json({ error: "staffId does not belong to this school" }); return; }
  const net = (parsed.data.basicSalary ?? 0) + (parsed.data.allowances ?? 0) - (parsed.data.deductions ?? 0);
  const [row] = await db
    .insert(payrollRecordsTable)
    .values({
      schoolId: ctx.schoolId!,
      staffId: parsed.data.staffId,
      month: parsed.data.month,
      basicSalary: parsed.data.basicSalary ?? 0,
      allowances: parsed.data.allowances ?? 0,
      deductions: parsed.data.deductions ?? 0,
      netSalary: net,
      status: parsed.data.status ?? "draft",
      notes: parsed.data.notes ?? null,
    })
    .returning();
  res.status(201).json({ ...row, staffName: null });
});

router.patch("/payroll/:recordId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = PayrollBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  if (parsed.data.staffId) {
    const [staff] = await db
      .select({ id: staffTable.id })
      .from(staffTable)
      .where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, parsed.data.staffId)));
    if (!staff) { res.status(400).json({ error: "staffId does not belong to this school" }); return; }
  }
  const set: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.basicSalary !== undefined || parsed.data.allowances !== undefined || parsed.data.deductions !== undefined) {
    const [existing] = await db.select().from(payrollRecordsTable).where(and(eq(payrollRecordsTable.id, String(req.params.recordId)), eq(payrollRecordsTable.schoolId, ctx.schoolId!)));
    if (existing) {
      set.netSalary =
        (parsed.data.basicSalary ?? existing.basicSalary) +
        (parsed.data.allowances ?? existing.allowances) -
        (parsed.data.deductions ?? existing.deductions);
    }
  }
  if (parsed.data.status === "paid") set.paidAt = new Date();
  const [row] = await db
    .update(payrollRecordsTable)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .set(set as any)
    .where(and(eq(payrollRecordsTable.id, String(req.params.recordId)), eq(payrollRecordsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...row, staffName: null });
});

router.delete("/payroll/:recordId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db
    .delete(payrollRecordsTable)
    .where(and(eq(payrollRecordsTable.id, String(req.params.recordId)), eq(payrollRecordsTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

router.patch("/payroll/:recordId/status", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { status } = z.object({ status: z.enum(["draft", "reviewed", "approved", "paid"]) }).parse(req.body);
  const set: Record<string, unknown> = { status };
  if (status === "reviewed") set.reviewedAt = new Date();
  if (status === "approved") set.approvedAt = new Date();
  if (status === "paid") set.paidAt = new Date();
  const [row] = await db.update(payrollRecordsTable).set(set as never)
    .where(and(eq(payrollRecordsTable.id, String(req.params.recordId)), eq(payrollRecordsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: row.staffId, action: `payroll_${status}`, entityType: "payroll", entityId: row.id, description: `Payroll for ${row.month} marked ${status}` });
  if (status === "paid") {
    await autoPostEntry({
      schoolId: ctx.schoolId!,
      entryType: "expense",
      amount: row.netSalary,
      description: `Payroll disbursement — ${row.month} (staff ID: ${row.staffId.slice(-6).toUpperCase()})`,
      voucherType: "BPV",
      entryDate: new Date().toISOString().slice(0, 10),
    });
  }
  res.json(row);
});

router.post("/payroll/bulk-generate", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { month } = z.object({ month: z.string() }).parse(req.body);
  const structures = await db.select().from(salaryStructuresTable).where(and(eq(salaryStructuresTable.schoolId, ctx.schoolId!), eq(salaryStructuresTable.isActive, true)));
  const existing = await db.select({ staffId: payrollRecordsTable.staffId }).from(payrollRecordsTable).where(and(eq(payrollRecordsTable.schoolId, ctx.schoolId!), eq(payrollRecordsTable.month, month)));
  const existingIds = new Set(existing.map((e) => e.staffId));
  const toCreate = structures.filter((s) => !existingIds.has(s.staffId));
  const rows = [];
  for (const s of toCreate) {
    const totalAllowances = s.houseRent + s.medicalAllowance + s.conveyanceAllowance + s.specialAllowance + s.otherAllowance;
    const totalDeductions = s.incomeTax + s.providentFund + s.eobiContribution + s.otherDeduction;
    const gross = s.basicSalary + totalAllowances;
    const net = gross - totalDeductions;
    const [row] = await db.insert(payrollRecordsTable).values({ schoolId: ctx.schoolId!, staffId: s.staffId, month, basicSalary: s.basicSalary, allowances: totalAllowances, deductions: totalDeductions, grossSalary: gross, netSalary: net, status: "draft" }).returning();
    rows.push(row);
  }
  res.json({ created: rows.length, skipped: existingIds.size });
});

// ── Payroll Seed Demo Data ────────────────────────────────────────────────────
router.post("/payroll/seed-demo", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  const existingRecords = await db.select({ id: payrollRecordsTable.id }).from(payrollRecordsTable)
    .where(eq(payrollRecordsTable.schoolId, schoolId));
  if (existingRecords.length >= 5) {
    res.json({ message: "Demo data already present", records: existingRecords.length }); return;
  }

  const allStaff = await db.select().from(staffTable).where(eq(staffTable.schoolId, schoolId)).limit(10);
  if (allStaff.length === 0) {
    res.status(400).json({ error: "Please add staff members first." }); return;
  }

  const getSal = (desig: string | null) => {
    const d = (desig ?? "").toLowerCase();
    if (d.includes("principal"))                      return { basic: 85000, hr: 34000, med: 9000, conv: 4500 };
    if (d.includes("head") || d.includes("coord"))   return { basic: 68000, hr: 27200, med: 7500, conv: 3800 };
    if (d.includes("senior"))                         return { basic: 56000, hr: 22400, med: 6500, conv: 3200 };
    if (d.includes("librarian") || d.includes("admin") || d.includes("clerk")) return { basic: 36000, hr: 14400, med: 4500, conv: 2200 };
    return { basic: 46000, hr: 18400, med: 5500, conv: 2800 };
  };

  const existingSS = await db.select({ staffId: salaryStructuresTable.staffId }).from(salaryStructuresTable)
    .where(eq(salaryStructuresTable.schoolId, schoolId));
  const existingSSIds = new Set(existingSS.map(s => s.staffId));

  for (const s of allStaff) {
    if (existingSSIds.has(s.id)) continue;
    const sal = getSal(s.designation);
    await db.insert(salaryStructuresTable).values({
      schoolId, staffId: s.id,
      basicSalary: sal.basic, houseRent: sal.hr,
      medicalAllowance: sal.med, conveyanceAllowance: sal.conv,
      specialAllowance: 0, otherAllowance: 0,
      incomeTax: Math.round(sal.basic * 0.05),
      providentFund: Math.round(sal.basic * 0.05),
      eobiContribution: 370, otherDeduction: 0,
      effectiveFrom: "2026-01-01", isActive: true,
    });
  }

  const now = new Date();
  const months = Array.from({ length: 3 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (2 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  let created = 0;
  for (const month of months) {
    const existingForMonth = await db.select({ staffId: payrollRecordsTable.staffId }).from(payrollRecordsTable)
      .where(and(eq(payrollRecordsTable.schoolId, schoolId), eq(payrollRecordsTable.month, month)));
    const eIds = new Set(existingForMonth.map(e => e.staffId));
    for (const s of allStaff) {
      if (eIds.has(s.id)) continue;
      const sal = getSal(s.designation);
      const allowances = sal.hr + sal.med + sal.conv;
      const deductions = Math.round(sal.basic * 0.05) + Math.round(sal.basic * 0.05) + 370;
      const gross = sal.basic + allowances;
      const net = gross - deductions;
      const isPaid = month < months[months.length - 1];
      await db.insert(payrollRecordsTable).values({
        schoolId, staffId: s.id, month,
        basicSalary: sal.basic, allowances, deductions,
        grossSalary: gross, netSalary: net,
        status: isPaid ? "paid" : "approved",
        paidAt: isPaid ? new Date() : null,
      });
      created++;
    }
  }

  res.json({ message: "Payroll demo data seeded", records: created, staff: allStaff.length });
});

// ─────────────────────────────────────────────────────────────────────────────
// SALARY STRUCTURES
// ─────────────────────────────────────────────────────────────────────────────

const SalaryStructureBody = z.object({
  staffId: z.string(),
  basicSalary: z.number().default(0),
  houseRent: z.number().default(0),
  medicalAllowance: z.number().default(0),
  conveyanceAllowance: z.number().default(0),
  specialAllowance: z.number().default(0),
  otherAllowance: z.number().default(0),
  incomeTax: z.number().default(0),
  providentFund: z.number().default(0),
  eobiContribution: z.number().default(0),
  otherDeduction: z.number().default(0),
  effectiveFrom: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

router.get("/salary-structures", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select({ ...salaryStructuresTable, staffFirstName: staffTable.firstName, staffLastName: staffTable.lastName, designation: staffTable.designation })
    .from(salaryStructuresTable).leftJoin(staffTable, eq(staffTable.id, salaryStructuresTable.staffId))
    .where(eq(salaryStructuresTable.schoolId, ctx.schoolId!)).orderBy(salaryStructuresTable.createdAt);
  res.json(rows.map((r) => ({ ...r, staffName: r.staffFirstName && r.staffLastName ? `${r.staffFirstName} ${r.staffLastName}` : null })));
});

router.post("/salary-structures", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = SalaryStructureBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  await db.update(salaryStructuresTable).set({ isActive: false }).where(and(eq(salaryStructuresTable.schoolId, ctx.schoolId!), eq(salaryStructuresTable.staffId, parsed.data.staffId)));
  const [row] = await db.insert(salaryStructuresTable).values({ schoolId: ctx.schoolId!, ...parsed.data }).returning();
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: parsed.data.staffId, action: "salary_structure_created", entityType: "salary_structure", entityId: row.id, description: `Salary structure set: Basic ${parsed.data.basicSalary}` });
  res.status(201).json(row);
});

router.patch("/salary-structures/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = SalaryStructureBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(salaryStructuresTable).set(parsed.data)
    .where(and(eq(salaryStructuresTable.id, String(req.params.id)), eq(salaryStructuresTable.schoolId, ctx.schoolId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/salary-structures/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(salaryStructuresTable).where(and(eq(salaryStructuresTable.id, String(req.params.id)), eq(salaryStructuresTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ─────────────────────────────────────────────────────────────────────────────
// SECURITY HOLDS
// ─────────────────────────────────────────────────────────────────────────────

const SecurityHoldBody = z.object({
  staffId: z.string(),
  holdType: z.enum(["fixed", "percentage"]).optional(),
  fixedAmount: z.number().nullable().optional(),
  percentage: z.number().nullable().optional(),
  monthlyDeduction: z.number().default(0),
  startDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.string().optional(),
});

router.get("/security-holds", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select({ ...securityHoldsTable, staffFirstName: staffTable.firstName, staffLastName: staffTable.lastName })
    .from(securityHoldsTable).leftJoin(staffTable, eq(staffTable.id, securityHoldsTable.staffId))
    .where(eq(securityHoldsTable.schoolId, ctx.schoolId!)).orderBy(securityHoldsTable.createdAt);
  res.json(rows.map((r) => ({ ...r, staffName: r.staffFirstName && r.staffLastName ? `${r.staffFirstName} ${r.staffLastName}` : null })));
});

router.post("/security-holds", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = SecurityHoldBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.insert(securityHoldsTable).values({ schoolId: ctx.schoolId!, ...parsed.data }).returning();
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: parsed.data.staffId, action: "hold_created", entityType: "security_hold", entityId: row.id, description: `Security hold created: ${parsed.data.holdType} ${parsed.data.fixedAmount ?? parsed.data.percentage + "%"}` });
  res.status(201).json(row);
});

router.patch("/security-holds/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = SecurityHoldBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(securityHoldsTable).set(parsed.data as never)
    .where(and(eq(securityHoldsTable.id, String(req.params.id)), eq(securityHoldsTable.schoolId, ctx.schoolId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.post("/security-holds/:id/release", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { amount, notes, type } = z.object({ amount: z.number(), notes: z.string().optional(), type: z.enum(["partial", "full"]).optional() }).parse(req.body);
  const [hold] = await db.select().from(securityHoldsTable).where(and(eq(securityHoldsTable.id, String(req.params.id)), eq(securityHoldsTable.schoolId, ctx.schoolId!)));
  if (!hold) { res.status(404).json({ error: "Not found" }); return; }
  const releaseAmt = type === "full" ? hold.balance : Math.min(amount, hold.balance);
  const newReleased = hold.totalReleased + releaseAmt;
  const newBalance = hold.balance - releaseAmt;
  const newStatus = newBalance <= 0 ? "released" : "partial_release";
  const [updated] = await db.update(securityHoldsTable).set({ totalReleased: newReleased, balance: newBalance, status: newStatus }).where(eq(securityHoldsTable.id, String(req.params.id))).returning();
  await db.insert(holdLedgerTable).values({ schoolId: ctx.schoolId!, holdId: hold.id, staffId: hold.staffId, type: "release", amount: releaseAmt, runningBalance: newBalance, notes: notes ?? null });
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: hold.staffId, action: "hold_released", entityType: "security_hold", entityId: hold.id, amount: releaseAmt, description: `Security hold released: ${releaseAmt}` });
  res.json(updated);
});

router.delete("/security-holds/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(securityHoldsTable).where(and(eq(securityHoldsTable.id, String(req.params.id)), eq(securityHoldsTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ─────────────────────────────────────────────────────────────────────────────
// HOLD LEDGER
// ─────────────────────────────────────────────────────────────────────────────

router.get("/hold-ledger", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const staffId = req.query.staffId as string | undefined;
  const holdId = req.query.holdId as string | undefined;
  let q = db.select().from(holdLedgerTable).where(eq(holdLedgerTable.schoolId, ctx.schoolId!)).$dynamic();
  if (staffId) q = q.where(eq(holdLedgerTable.staffId, staffId));
  if (holdId) q = q.where(eq(holdLedgerTable.holdId, holdId));
  const rows = await q.orderBy(desc(holdLedgerTable.createdAt));
  res.json(rows);
});

// ─────────────────────────────────────────────────────────────────────────────
// LOANS & ADVANCES
// ─────────────────────────────────────────────────────────────────────────────

const LoanBody = z.object({
  staffId: z.string(),
  loanType: z.enum(["loan", "advance"]).optional(),
  principalAmount: z.number().default(0),
  remainingBalance: z.number().optional(),
  monthlyInstallment: z.number().default(0),
  startMonth: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  status: z.string().optional(),
  notes: z.string().nullable().optional(),
});

router.get("/loans", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select({ ...loansTable, staffFirstName: staffTable.firstName, staffLastName: staffTable.lastName })
    .from(loansTable).leftJoin(staffTable, eq(staffTable.id, loansTable.staffId))
    .where(eq(loansTable.schoolId, ctx.schoolId!)).orderBy(desc(loansTable.createdAt));
  res.json(rows.map((r) => ({ ...r, staffName: r.staffFirstName && r.staffLastName ? `${r.staffFirstName} ${r.staffLastName}` : null })));
});

router.post("/loans", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = LoanBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const remaining = parsed.data.remainingBalance ?? parsed.data.principalAmount;
  const [row] = await db.insert(loansTable).values({ schoolId: ctx.schoolId!, ...parsed.data, remainingBalance: remaining }).returning();
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: parsed.data.staffId, action: `${parsed.data.loanType ?? "loan"}_created`, entityType: "loan", entityId: row.id, amount: parsed.data.principalAmount, description: `${parsed.data.loanType ?? "Loan"} of ${parsed.data.principalAmount} created` });
  res.status(201).json(row);
});

router.patch("/loans/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = LoanBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(loansTable).set(parsed.data as never)
    .where(and(eq(loansTable.id, String(req.params.id)), eq(loansTable.schoolId, ctx.schoolId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.post("/loans/:id/pay-installment", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { amount } = z.object({ amount: z.number() }).parse(req.body);
  const [loan] = await db.select().from(loansTable).where(and(eq(loansTable.id, String(req.params.id)), eq(loansTable.schoolId, ctx.schoolId!)));
  if (!loan) { res.status(404).json({ error: "Not found" }); return; }
  const newBalance = Math.max(0, loan.remainingBalance - amount);
  const newStatus = newBalance <= 0 ? "settled" : "active";
  const [updated] = await db.update(loansTable).set({ remainingBalance: newBalance, status: newStatus }).where(eq(loansTable.id, String(req.params.id))).returning();
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: loan.staffId, action: "installment_paid", entityType: "loan", entityId: loan.id, amount, description: `Installment paid: ${amount}, remaining: ${newBalance}` });
  res.json(updated);
});

router.delete("/loans/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(loansTable).where(and(eq(loansTable.id, String(req.params.id)), eq(loansTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ─────────────────────────────────────────────────────────────────────────────
// FINAL SETTLEMENT
// ─────────────────────────────────────────────────────────────────────────────

const SettlementBody = z.object({
  staffId: z.string(),
  settlementDate: z.string().nullable().optional(),
  lastWorkingDay: z.string().nullable().optional(),
  pendingSalary: z.number().default(0),
  securityHoldBalance: z.number().default(0),
  loanBalance: z.number().default(0),
  otherDeductions: z.number().default(0),
  gratuity: z.number().default(0),
  netSettlement: z.number().default(0),
  status: z.string().optional(),
  notes: z.string().nullable().optional(),
});

router.get("/settlements", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select({ ...settlementsTable, staffFirstName: staffTable.firstName, staffLastName: staffTable.lastName })
    .from(settlementsTable).leftJoin(staffTable, eq(staffTable.id, settlementsTable.staffId))
    .where(eq(settlementsTable.schoolId, ctx.schoolId!)).orderBy(desc(settlementsTable.createdAt));
  res.json(rows.map((r) => ({ ...r, staffName: r.staffFirstName && r.staffLastName ? `${r.staffFirstName} ${r.staffLastName}` : null })));
});

router.post("/settlements", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = SettlementBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const net = (parsed.data.pendingSalary ?? 0) + (parsed.data.securityHoldBalance ?? 0) + (parsed.data.gratuity ?? 0) - (parsed.data.loanBalance ?? 0) - (parsed.data.otherDeductions ?? 0);
  const [row] = await db.insert(settlementsTable).values({ schoolId: ctx.schoolId!, ...parsed.data, netSettlement: parsed.data.netSettlement || net }).returning();
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: parsed.data.staffId, action: "settlement_created", entityType: "settlement", entityId: row.id, amount: net, description: `Final settlement created: Net ${net}` });
  res.status(201).json(row);
});

router.patch("/settlements/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = SettlementBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(settlementsTable).set(parsed.data as never)
    .where(and(eq(settlementsTable.id, String(req.params.id)), eq(settlementsTable.schoolId, ctx.schoolId!))).returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  await db.insert(payrollAuditTable).values({ schoolId: ctx.schoolId!, staffId: row.staffId, action: `settlement_${row.status}`, entityType: "settlement", entityId: row.id, description: `Settlement status: ${row.status}` });
  res.json(row);
});

// ─────────────────────────────────────────────────────────────────────────────
// PAYROLL AUDIT LOG
// ─────────────────────────────────────────────────────────────────────────────

router.get("/payroll-audit", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const staffId = req.query.staffId as string | undefined;
  const rows = await db.select({ ...payrollAuditTable, staffFirstName: staffTable.firstName, staffLastName: staffTable.lastName })
    .from(payrollAuditTable).leftJoin(staffTable, eq(staffTable.id, payrollAuditTable.staffId as never))
    .where(eq(payrollAuditTable.schoolId, ctx.schoolId!))
    .orderBy(desc(payrollAuditTable.createdAt)).limit(200);
  const filtered = staffId ? rows.filter((r) => r.staffId === staffId) : rows;
  res.json(filtered.map((r) => ({ ...r, staffName: r.staffFirstName && r.staffLastName ? `${r.staffFirstName} ${r.staffLastName}` : null })));
});

// ─────────────────────────────────────────────────────────────────────────────
// ACCOUNTING
// ─────────────────────────────────────────────────────────────────────────────

const AccountingBody = z.object({
  type: z.enum(["income", "expense"]),
  category: z.string().min(1),
  description: z.string().nullable().optional(),
  amount: z.number(),
  entryDate: z.string(),
  reference: z.string().nullable().optional(),
});

router.get("/accounting", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(accountingEntriesTable)
    .where(eq(accountingEntriesTable.schoolId, ctx.schoolId!))
    .orderBy(desc(accountingEntriesTable.entryDate));
  res.json(rows);
});

router.post("/accounting", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = AccountingBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db
    .insert(accountingEntriesTable)
    .values({ schoolId: ctx.schoolId!, ...parsed.data })
    .returning();
  res.status(201).json(row);
});

router.patch("/accounting/:entryId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = AccountingBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db
    .update(accountingEntriesTable)
    .set(parsed.data)
    .where(and(eq(accountingEntriesTable.id, String(req.params.entryId)), eq(accountingEntriesTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/accounting/:entryId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db
    .delete(accountingEntriesTable)
    .where(and(eq(accountingEntriesTable.id, String(req.params.entryId)), eq(accountingEntriesTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ─────────────────────────────────────────────────────────────────────────────
// CAMPUS SETTING
// ─────────────────────────────────────────────────────────────────────────────

const CampusSettingBody = z.object({
  name: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  logoUrl: z.string().nullable().optional(),
  academicYear: z.string().nullable().optional(),
  timezone: z.string().nullable().optional(),
  currency: z.string().nullable().optional(),
  motto: z.string().nullable().optional(),
  principalName: z.string().nullable().optional(),
  workingDays: z.number().int().nullable().optional(),
  sessionStartMonth: z.number().int().nullable().optional(),
  admissionPrefix: z.string().nullable().optional(),
  twilioAccountSid: z.string().nullable().optional(),
  twilioAuthToken: z.string().nullable().optional(),
  twilioFromNumber: z.string().nullable().optional(),
  resendApiKey: z.string().nullable().optional(),
  resendFromEmail: z.string().nullable().optional(),
});

router.get("/campus-setting", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, ctx.schoolId!));
  const [settings] = await db.select().from(campusSettingsTable).where(eq(campusSettingsTable.schoolId, ctx.schoolId!));
  if (!school) { res.status(404).json({ error: "School not found" }); return; }
  res.json({
    schoolId: ctx.schoolId,
    name: school.name,
    address: school.address,
    phone: school.phone,
    email: school.email,
    logoUrl: school.logoUrl,
    academicYear: settings?.academicYear ?? null,
    timezone: settings?.timezone ?? null,
    currency: settings?.currency ?? null,
    motto: settings?.motto ?? null,
    principalName: settings?.principalName ?? null,
    workingDays: settings?.workingDays ?? null,
    sessionStartMonth: settings?.sessionStartMonth ?? null,
    admissionPrefix: settings?.admissionPrefix ?? "ADM",
    twilioConfigured: !!(settings?.twilioAccountSid && settings?.twilioAuthToken),
    twilioFromNumber: settings?.twilioFromNumber ?? null,
    resendConfigured: !!settings?.resendApiKey,
    resendFromEmail: settings?.resendFromEmail ?? null,
  });
});

router.put("/campus-setting", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = CampusSettingBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { name, address, phone, email, logoUrl, ...settingsFields } = parsed.data;
  // Update core school fields
  const schoolSet: Record<string, unknown> = {};
  if (name !== undefined) schoolSet.name = name;
  if (address !== undefined) schoolSet.address = address;
  if (phone !== undefined) schoolSet.phone = phone;
  if (email !== undefined) schoolSet.email = email;
  if (logoUrl !== undefined) schoolSet.logoUrl = logoUrl;
  if (Object.keys(schoolSet).length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.update(schoolsTable).set(schoolSet as any).where(eq(schoolsTable.id, ctx.schoolId!));
  }
  // Upsert campus_settings — never overwrite a secret with null/empty (treat empty string as "no change")
  const settingsSet: Record<string, unknown> = { updatedAt: new Date() };
  const secretFields = ["twilioAccountSid", "twilioAuthToken", "resendApiKey"] as const;
  for (const [k, v] of Object.entries(settingsFields)) {
    if (secretFields.includes(k as typeof secretFields[number])) {
      if (v !== null && v !== undefined && v !== "") settingsSet[k] = v;
    } else {
      if (v !== undefined) settingsSet[k] = v;
    }
  }
  const [existing] = await db.select().from(campusSettingsTable).where(eq(campusSettingsTable.schoolId, ctx.schoolId!));
  if (existing) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.update(campusSettingsTable).set(settingsSet as any).where(eq(campusSettingsTable.schoolId, ctx.schoolId!));
  } else {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.insert(campusSettingsTable).values({ schoolId: ctx.schoolId!, ...(settingsSet as any) });
  }
  const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, ctx.schoolId!));
  const [settings] = await db.select().from(campusSettingsTable).where(eq(campusSettingsTable.schoolId, ctx.schoolId!));
  res.json({
    schoolId: ctx.schoolId,
    name: school.name,
    address: school.address,
    phone: school.phone,
    email: school.email,
    logoUrl: school.logoUrl,
    academicYear: settings?.academicYear ?? null,
    timezone: settings?.timezone ?? null,
    currency: settings?.currency ?? null,
    motto: settings?.motto ?? null,
    principalName: settings?.principalName ?? null,
    workingDays: settings?.workingDays ?? null,
    sessionStartMonth: settings?.sessionStartMonth ?? null,
    admissionPrefix: settings?.admissionPrefix ?? "ADM",
    twilioConfigured: !!(settings?.twilioAccountSid && settings?.twilioAuthToken),
    twilioFromNumber: settings?.twilioFromNumber ?? null,
    resendConfigured: !!settings?.resendApiKey,
    resendFromEmail: settings?.resendFromEmail ?? null,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PAYROLL POLICY
// ─────────────────────────────────────────────────────────────────────────────

router.get("/payroll-policy", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const [policy] = await db.select().from(payrollPolicyTable).where(eq(payrollPolicyTable.schoolId, schoolId));
  if (!policy) {
    res.json({
      absentDeductionEnabled: true, absentDeductionType: "per_day_percentage", absentDeductionValue: 100,
      leaveDeductionEnabled: true, leaveDeductionType: "per_day_percentage", leaveAllowedMonthly: 1, leaveDeductionValue: 100,
      lateArrivalDeductionEnabled: true, lateArrivalDeductionType: "per_day_percentage", lateArrivalAllowedMonthly: 0, lateArrivalDeductionValue: 33,
      shortLeaveDeductionEnabled: true, shortLeaveDeductionType: "per_day_percentage", shortLeaveAllowedMonthly: 0, shortLeaveDeductionValue: 50,
    });
    return;
  }
  res.json(policy);
});

router.put("/payroll-policy", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const schema = z.object({
    absentDeductionEnabled: z.boolean().optional(),
    absentDeductionType: z.string().optional(),
    absentDeductionValue: z.number().min(0).optional(),
    leaveDeductionEnabled: z.boolean().optional(),
    leaveDeductionType: z.string().optional(),
    leaveAllowedMonthly: z.number().int().min(0).optional(),
    leaveDeductionValue: z.number().min(0).optional(),
    lateArrivalDeductionEnabled: z.boolean().optional(),
    lateArrivalDeductionType: z.string().optional(),
    lateArrivalAllowedMonthly: z.number().int().min(0).optional(),
    lateArrivalDeductionValue: z.number().min(0).optional(),
    shortLeaveDeductionEnabled: z.boolean().optional(),
    shortLeaveDeductionType: z.string().optional(),
    shortLeaveAllowedMonthly: z.number().int().min(0).optional(),
    shortLeaveDeductionValue: z.number().min(0).optional(),
  });
  const body = schema.parse(req.body);
  const [existing] = await db.select({ id: payrollPolicyTable.id }).from(payrollPolicyTable).where(eq(payrollPolicyTable.schoolId, schoolId));
  let result;
  if (existing) {
    [result] = await db.update(payrollPolicyTable).set({ ...body, updatedAt: new Date() }).where(eq(payrollPolicyTable.schoolId, schoolId)).returning();
  } else {
    [result] = await db.insert(payrollPolicyTable).values({ schoolId, ...body }).returning();
  }
  res.json(result);
});

// ─────────────────────────────────────────────────────────────────────────────
// HR SETTINGS (generic section KV)
// ─────────────────────────────────────────────────────────────────────────────

router.get("/hr-settings/:section", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { section } = req.params;
  const rows = await db.select().from(hrSettingsTable)
    .where(and(eq(hrSettingsTable.schoolId, ctx.schoolId!), eq(hrSettingsTable.section, section)));
  if (!rows.length) { res.json({}); return; }
  try { res.json(JSON.parse(rows[0].data)); } catch { res.json({}); }
});

router.put("/hr-settings/:section", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { section } = req.params;
  const data = JSON.stringify(req.body);
  const [existing] = await db.select({ id: hrSettingsTable.id }).from(hrSettingsTable)
    .where(and(eq(hrSettingsTable.schoolId, ctx.schoolId!), eq(hrSettingsTable.section, section)));
  if (existing) {
    await db.update(hrSettingsTable).set({ data, updatedAt: new Date() }).where(eq(hrSettingsTable.id, existing.id));
  } else {
    await db.insert(hrSettingsTable).values({ schoolId: ctx.schoolId!, section, data });
  }
  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// MODULE VISIBILITY
// ─────────────────────────────────────────────────────────────────────────────

// GET is intentionally accessible to any authenticated school member (all roles fetch this at boot
// via ModuleVisibilityProvider). Only write operations are restricted to school_admin.
router.get("/modules/visibility", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(moduleVisibilityTable)
    .where(eq(moduleVisibilityTable.schoolId, ctx.schoolId!));

  const result: Record<string, Record<string, boolean>> = {};
  for (const role of Object.keys(MODULE_DEFAULTS)) {
    result[role] = { ...MODULE_DEFAULTS[role] };
  }
  let maxUpdatedAt: Date | null = null;
  for (const row of rows) {
    if (result[row.role] && row.moduleKey in (MODULE_DEFAULTS[row.role] ?? {})) {
      result[row.role][row.moduleKey] = row.enabled;
    }
    if (row.updatedAt && (!maxUpdatedAt || row.updatedAt > maxUpdatedAt)) {
      maxUpdatedAt = row.updatedAt;
    }
  }
  res.json({ visibility: result, updatedAt: maxUpdatedAt ? maxUpdatedAt.toISOString() : null });
});

router.patch("/modules/visibility", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const body = z.object({
    updates: z.array(z.object({
      role: z.string(),
      moduleKey: z.string(),
      enabled: z.boolean(),
    })),
  }).safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  for (const update of body.data.updates) {
    if (!(update.role in MODULE_DEFAULTS) || !(update.moduleKey in (MODULE_DEFAULTS[update.role] ?? {}))) {
      res.status(400).json({ error: `Unknown role or moduleKey: ${update.role}/${update.moduleKey}` });
      return;
    }
    const existing = await db
      .select({ id: moduleVisibilityTable.id })
      .from(moduleVisibilityTable)
      .where(and(
        eq(moduleVisibilityTable.schoolId, ctx.schoolId!),
        eq(moduleVisibilityTable.role, update.role),
        eq(moduleVisibilityTable.moduleKey, update.moduleKey),
      ));
    if (existing.length > 0) {
      await db
        .update(moduleVisibilityTable)
        .set({ enabled: update.enabled, updatedAt: new Date() })
        .where(eq(moduleVisibilityTable.id, existing[0].id));
    } else {
      await db
        .insert(moduleVisibilityTable)
        .values({
          schoolId: ctx.schoolId!,
          role: update.role,
          moduleKey: update.moduleKey,
          enabled: update.enabled,
        });
    }
  }
  await db.insert(activityLogsTable).values({
    schoolId: ctx.schoolId!,
    userId: ctx.user.id,
    userName: [ctx.user.firstName, ctx.user.lastName].filter(Boolean).join(" ") || null,
    userEmail: ctx.user.email ?? null,
    action: "modules_visibility_updated",
    module: "settings",
    details: `Updated ${body.data.updates.length} module visibility setting${body.data.updates.length !== 1 ? "s" : ""}: ${body.data.updates.map((u) => `${u.role}/${u.moduleKey}=${u.enabled}`).join(", ")}`,
  });

  res.json({ ok: true, updated: body.data.updates.length });
});

// ─────────────────────────────────────────────────────────────────────────────
// STAFF PROFILES
// ─────────────────────────────────────────────────────────────────────────────

// GET /staff-profiles/:staffId  — full profile (staff + salary structure + balances)
router.get("/staff-profiles/:staffId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { staffId } = req.params;

  const [staff] = await db.select().from(staffTable)
    .where(and(eq(staffTable.id, staffId), eq(staffTable.schoolId, ctx.schoolId!)));
  if (!staff) { res.status(404).json({ error: "Staff not found" }); return; }

  const [salaryStructure] = await db.select().from(salaryStructuresTable)
    .where(and(eq(salaryStructuresTable.staffId, staffId), eq(salaryStructuresTable.schoolId, ctx.schoolId!), eq(salaryStructuresTable.isActive, true)));

  const activeLoans = await db.select({ bal: loansTable.remainingBalance }).from(loansTable)
    .where(and(eq(loansTable.staffId, staffId), eq(loansTable.schoolId, ctx.schoolId!), eq(loansTable.status, "active")));
  const loanBalance = activeLoans.reduce((s, l) => s + (l.bal ?? 0), 0);

  const activeHolds = await db.select({ bal: securityHoldsTable.balance }).from(securityHoldsTable)
    .where(and(eq(securityHoldsTable.staffId, staffId), eq(securityHoldsTable.schoolId, ctx.schoolId!), eq(securityHoldsTable.status, "active")));
  const holdBalance = activeHolds.reduce((s, h) => s + (h.bal ?? 0), 0);

  const [lastPayment] = await db.select().from(payrollRecordsTable)
    .where(and(eq(payrollRecordsTable.staffId, staffId), eq(payrollRecordsTable.schoolId, ctx.schoolId!), eq(payrollRecordsTable.status, "paid")))
    .orderBy(desc(payrollRecordsTable.month)).limit(1);

  const [incCount] = await db.select({ c: sql<number>`count(*)` }).from(salaryIncrementsTable)
    .where(and(eq(salaryIncrementsTable.staffId, staffId), eq(salaryIncrementsTable.schoolId, ctx.schoolId!)));

  res.json({
    ...staff,
    salaryStructure: salaryStructure ?? null,
    loanBalance,
    holdBalance,
    lastPayment: lastPayment ?? null,
    incrementCount: Number(incCount?.c ?? 0),
  });
});

// GET /staff-profiles/:staffId/payment-history
router.get("/staff-profiles/:staffId/payment-history", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select().from(payrollRecordsTable)
    .where(and(eq(payrollRecordsTable.staffId, req.params.staffId), eq(payrollRecordsTable.schoolId, ctx.schoolId!)))
    .orderBy(desc(payrollRecordsTable.month));
  res.json(rows);
});

// GET /staff-profiles/:staffId/increments
router.get("/staff-profiles/:staffId/increments", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select().from(salaryIncrementsTable)
    .where(and(eq(salaryIncrementsTable.staffId, req.params.staffId), eq(salaryIncrementsTable.schoolId, ctx.schoolId!)))
    .orderBy(desc(salaryIncrementsTable.incrementDate));
  res.json(rows);
});

// POST /staff-profiles/:staffId/increments
router.post("/staff-profiles/:staffId/increments", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const body = z.object({
    incrementDate: z.string(),
    incrementType: z.enum(["fixed", "percentage"]),
    previousSalary: z.number(),
    incrementValue: z.number(),
    newSalary: z.number(),
    reason: z.string().nullable().optional(),
    approvedBy: z.string().nullable().optional(),
    remarks: z.string().nullable().optional(),
  }).parse(req.body);

  const [row] = await db.insert(salaryIncrementsTable).values({
    schoolId: ctx.schoolId!,
    staffId: req.params.staffId,
    ...body,
  }).returning();

  // Update the active salary structure's basicSalary to the new salary
  await db.update(salaryStructuresTable)
    .set({ basicSalary: body.newSalary })
    .where(and(
      eq(salaryStructuresTable.staffId, req.params.staffId),
      eq(salaryStructuresTable.schoolId, ctx.schoolId!),
      eq(salaryStructuresTable.isActive, true)
    ));

  await db.insert(payrollAuditTable).values({
    schoolId: ctx.schoolId!,
    staffId: req.params.staffId,
    action: "salary_increment",
    entityType: "increment",
    entityId: row.id,
    amount: body.incrementValue,
    description: `Salary increment: ${body.previousSalary} → ${body.newSalary} (${body.incrementType === "percentage" ? body.incrementValue + "%" : "Rs " + body.incrementValue})`,
  });

  res.status(201).json(row);
});

// GET /staff-profiles/:staffId/attendance-summary
router.get("/staff-profiles/:staffId/attendance-summary", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - 90);
  const fromDateStr = fromDate.toISOString().slice(0, 10);

  const records = await db.select({ status: staffAttendanceTable.status })
    .from(staffAttendanceTable)
    .where(and(
      eq(staffAttendanceTable.staffId, req.params.staffId),
      eq(staffAttendanceTable.schoolId, ctx.schoolId!),
      gte(staffAttendanceTable.date, fromDateStr)
    ));

  const counts: Record<string, number> = {};
  for (const r of records) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const total = records.length;
  const present = (counts.present ?? 0) + (counts.late ?? 0) + (counts.halfday ?? 0);

  res.json({
    totalDays: total,
    present: counts.present ?? 0,
    absent: counts.absent ?? 0,
    late: counts.late ?? 0,
    leave: counts.leave ?? 0,
    halfday: counts.halfday ?? 0,
    attendanceRate: total > 0 ? Math.round((present / total) * 100) : 0,
  });
});

export default router;
