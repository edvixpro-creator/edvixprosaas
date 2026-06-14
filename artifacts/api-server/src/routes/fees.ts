import { Router, type IRouter } from "express";
import { eq, and, desc, inArray, lt, sql, gte, lte, or, like, isNotNull, ne } from "drizzle-orm";
import { autoPostEntry } from "./accounting";
import {
  db,
  feeHeadsTable,
  feeStructuresTable,
  feeInvoicesTable,
  feePaymentsTable,
  feeConcessionsTable,
  feeReceiptsTable,
  feeRefundsTable,
  feeAdvancePaymentsTable,
  feeAuditLogsTable,
  studentsTable,
  classesTable,
  termsTable,
  guardiansTable,
  guardianStudentsTable,
  schoolsTable,
} from "@workspace/db";
import {
  ListFeeStructuresResponse,
  CreateFeeStructureBody,
  GenerateFeeInvoicesParams,
  ListFeeInvoicesQueryParams,
  ListFeeInvoicesResponse,
  RecordFeePaymentParams,
  RecordFeePaymentBody,
  RecordFeePaymentResponse,
  CreateFeeCheckoutParams,
  CreateFeeCheckoutBody,
  CreateFeeCheckoutResponse,
  ListFeeHeadsResponse,
  CreateFeeHeadBody,
  UpdateFeeHeadParams,
  UpdateFeeHeadBody,
  UpdateFeeHeadResponse,
  DeleteFeeHeadParams,
  ListFeeConcessionsQueryParams,
  ListFeeConcessionsResponse,
  CreateFeeConcessionBody,
  DeleteFeeConcessionParams,
  ListDefaultersQueryParams,
  ListDefaultersResponse,
  ListFamilyFeesQueryParams,
  ListFamilyFeesResponse,
  CollectFamilyFeesParams,
  CollectFamilyFeesBody,
  CollectFamilyFeesResponse,
  ApplyLateFinesParams,
  ApplyLateFinesResponse,
  GetFeeCollectionReportQueryParams,
  GetFeeCollectionReportResponse,
  GetClassWiseFeeReportQueryParams,
  GetClassWiseFeeReportResponse,
  GetHeadWiseFeeReportQueryParams,
  GetHeadWiseFeeReportResponse,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireRole,
  requireActiveSchool,
  getCtx,
} from "../lib/auth";
import { createCheckout } from "../lib/stripe";

const router: IRouter = Router();
export const publicFeesRouter = Router();

// ─── Public AI Reminder Generator (no auth required) ─────────────────────────

function generateReminderContent(params: {
  type: string; studentName: string | null; className: string | null;
  amount: number | null; dueDate: string | null; monthsOverdue: number | null;
  language: string; tone: string;
}): { title: string; message: string; smsText: string; whatsappText: string } {
  const { type, studentName, className, amount, dueDate, monthsOverdue, language, tone } = params;
  const name = studentName || "Student";
  const cls = className || "";
  const amtStr = amount ? `PKR ${amount.toLocaleString()}` : "outstanding fees";
  const months = monthsOverdue ?? 1;

  if (language === "urdu") {
    if (type === "reminder") {
      return {
        title: `فیس ادائیگی کی یاددہانی - ${name}`,
        message: `محترم والدین،\n\nیہ ${name}${cls ? ` (${cls})` : ""} کی فیس کی یاددہانی ہے۔\n\nادا کی جانے والی رقم: ${amtStr}${dueDate ? `\nآخری تاریخ: ${dueDate}` : ""}\n\nبراہ کرم جلد از جلد فیس جمع کروائیں تاکہ کوئی پریشانی نہ ہو۔\n\nشکریہ\nانتظامیہ`,
        smsText: `${name}${cls ? ` (${cls})` : ""} فیس ${amtStr} جمع کروائیں۔${dueDate ? ` آخری تاریخ: ${dueDate}` : ""} - اسکول انتظامیہ`,
        whatsappText: `🏫 *فیس یاددہانی*\n\n${name}${cls ? ` (${cls})` : ""}\nرقم: *${amtStr}*${dueDate ? `\nآخری تاریخ: *${dueDate}*` : ""}\n\nبراہ کرم ادائیگی یقینی بنائیں۔\nشکریہ`,
      };
    }
    return {
      title: `فیس کی عدم ادائیگی - فوری اطلاع - ${name}`,
      message: `محترم والدین،\n\n${name}${cls ? ` (${cls})` : ""} کی ${months > 1 ? `${months} مہینوں` : "ایک مہینے"} سے فیس جمع نہیں ہوئی۔\n\nواجب الادا رقم: ${amtStr}\n\nفوری ادائیگی نہ ہونے کی صورت میں طالب علم کے امتحان اور نتائج روکے جا سکتے ہیں۔\n\nانتظامیہ`,
      smsText: `URGENT: ${name} کی ${amtStr} فیس ${months} ماہ سے واجب الادا ہے۔ فوری ادائیگی کریں۔`,
      whatsappText: `⚠️ *فوری اطلاع*\n\n${name}${cls ? ` (${cls})` : ""}\n*واجب الادا: ${amtStr}*\n*مدت: ${months} ماہ*\n\nفوری ادائیگی ضروری ہے۔\nانتظامیہ`,
    };
  }

  if (language === "bilingual") {
    const eng = type === "reminder"
      ? `Fee Reminder: ${name}${cls ? ` (${cls})` : ""} — ${amtStr} due${dueDate ? ` by ${dueDate}` : ""}. Please pay promptly.`
      : `OVERDUE: ${name}${cls ? ` (${cls})` : ""} — ${amtStr} overdue for ${months} month(s). Immediate payment required.`;
    const urd = type === "reminder"
      ? `${name} کی فیس ${amtStr} ادا کریں۔`
      : `${name} کی ${amtStr} فیس ${months} ماہ سے واجب الادا ہے۔`;
    return {
      title: `Fee Reminder / فیس یاددہانی — ${name}`,
      message: `${eng}\n\n${urd}`,
      smsText: `${eng} | ${urd}`,
      whatsappText: `🏫 *Fee Reminder | فیس یاددہانی*\n\n${eng}\n\n${urd}`,
    };
  }

  // English
  const tonePrefix = tone === "strict" ? "IMPORTANT NOTICE" : tone === "friendly" ? "Kind Reminder" : "Fee Notice";
  if (type === "reminder") {
    const msg = `Dear Parent/Guardian,\n\nThis is a ${tone === "friendly" ? "friendly " : ""}reminder regarding the fee payment for ${name}${cls ? ` (Class ${cls})` : ""}.\n\nAmount Due: ${amtStr}${dueDate ? `\nDue Date: ${dueDate}` : ""}\n\nPlease ensure timely payment to avoid inconvenience.\n\nRegards,\nSchool Administration`;
    return {
      title: `${tonePrefix}: Fee Payment Reminder — ${name}`,
      message: msg,
      smsText: `${name}${cls ? ` (${cls})` : ""}: Fee ${amtStr} is due${dueDate ? ` by ${dueDate}` : ""}. Please pay promptly. - School Admin`,
      whatsappText: `🏫 *${tonePrefix}*\n\n*Student:* ${name}${cls ? ` | ${cls}` : ""}\n*Amount Due:* ${amtStr}${dueDate ? `\n*Due Date:* ${dueDate}` : ""}\n\nPlease ensure timely payment.\n\nRegards,\nSchool Administration`,
    };
  }
  const msg = `Dear Parent/Guardian,\n\nWe wish to bring to your attention that the fee for ${name}${cls ? ` (Class ${cls})` : ""} is OVERDUE by ${months} month(s).\n\nOutstanding Amount: ${amtStr}\n\n${tone === "strict" ? "Failure to pay may result in suspension from exams and withholding of results. " : ""}Please clear the outstanding balance immediately.\n\nRegards,\nSchool Administration`;
  return {
    title: `${tone === "strict" ? "URGENT" : "Follow-up"}: Overdue Fee Notice — ${name}`,
    message: msg,
    smsText: `OVERDUE: ${name}${cls ? ` (${cls})` : ""} fee ${amtStr} overdue ${months} month(s). Pay immediately. - School`,
    whatsappText: `⚠️ *Overdue Fee Notice*\n\n*Student:* ${name}${cls ? ` | ${cls}` : ""}\n*Outstanding:* ${amtStr}\n*Overdue:* ${months} month(s)\n\n${tone === "strict" ? "Immediate payment required or exams may be withheld." : "Please clear the balance immediately."}\n\nSchool Administration`,
  };
}

publicFeesRouter.post("/fee-reminders/generate", async (req, res) => {
  try {
    const { type = "reminder", studentName, className, amount, dueDate, monthsOverdue, language = "english", tone = "formal" } = req.body;
    const result = generateReminderContent({ type, studentName, className, amount, dueDate, monthsOverdue, language, tone });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Generation failed" });
  }
});

router.use(requireSchool);
router.use(requireActiveSchool);

async function parentChildIds(
  schoolId: string,
  guardianId: string | null,
): Promise<string[]> {
  if (!guardianId) return [];
  const links = await db
    .select({ studentId: guardianStudentsTable.studentId })
    .from(guardianStudentsTable)
    .where(
      and(
        eq(guardianStudentsTable.schoolId, schoolId),
        eq(guardianStudentsTable.guardianId, guardianId),
      ),
    );
  return links.map((l) => l.studentId);
}

function computeInvoiceStatus(
  amount: number,
  amountPaid: number,
  fineAmount: number,
  concessionAmount: number,
  dueDate: string | null,
): "unpaid" | "partial" | "paid" | "overdue" {
  const net = amount + fineAmount - concessionAmount;
  if (amountPaid >= net) return "paid";
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate && dueDate < today && amountPaid === 0) return "overdue";
  if (amountPaid > 0) return "partial";
  return "unpaid";
}

function serializeInvoiceRow(r: {
  id: string;
  schoolId: string;
  studentId: string;
  studentFirst: string | null;
  studentLast: string | null;
  admissionNo: string | null;
  className: string | null;
  feeStructureId: string | null;
  feeHeadId: string | null;
  feeHeadName: string | null;
  month: string | null;
  description: string;
  amount: number;
  amountPaid: number;
  fineAmount: number;
  concessionAmount: number;
  status: string;
  dueDate: string | null;
  paidAt: Date | null;
  createdAt: Date;
}) {
  const net = r.amount + r.fineAmount - r.concessionAmount;
  return {
    id: r.id,
    schoolId: r.schoolId,
    studentId: r.studentId,
    studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
    admissionNo: r.admissionNo,
    className: r.className,
    feeStructureId: r.feeStructureId,
    feeHeadId: r.feeHeadId,
    feeHeadName: r.feeHeadName,
    month: r.month,
    description: r.description,
    amount: r.amount,
    amountPaid: r.amountPaid,
    fineAmount: r.fineAmount,
    concessionAmount: r.concessionAmount,
    netDue: Math.max(0, net - r.amountPaid),
    status: computeInvoiceStatus(
      r.amount,
      r.amountPaid,
      r.fineAmount,
      r.concessionAmount,
      r.dueDate,
    ),
    dueDate: r.dueDate ? new Date(r.dueDate) : null,
    paidAt: r.paidAt ?? null,
    createdAt: r.createdAt,
  };
}

async function fetchInvoiceRow(schoolId: string, id: string) {
  const [r] = await db
    .select({
      id: feeInvoicesTable.id,
      schoolId: feeInvoicesTable.schoolId,
      studentId: feeInvoicesTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      className: classesTable.name,
      feeStructureId: feeInvoicesTable.feeStructureId,
      feeHeadId: feeInvoicesTable.feeHeadId,
      feeHeadName: feeHeadsTable.name,
      month: feeInvoicesTable.month,
      description: feeInvoicesTable.description,
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      status: feeInvoicesTable.status,
      dueDate: feeInvoicesTable.dueDate,
      paidAt: feeInvoicesTable.paidAt,
      createdAt: feeInvoicesTable.createdAt,
    })
    .from(feeInvoicesTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeInvoicesTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .leftJoin(feeHeadsTable, eq(feeHeadsTable.id, feeInvoicesTable.feeHeadId))
    .where(
      and(eq(feeInvoicesTable.schoolId, schoolId), eq(feeInvoicesTable.id, id)),
    );
  if (!r) return null;
  return serializeInvoiceRow(r);
}

// ─── Fee Heads ───────────────────────────────────────────────────────────────

router.get("/fee-heads", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(feeHeadsTable)
    .where(eq(feeHeadsTable.schoolId, ctx.schoolId!))
    .orderBy(feeHeadsTable.name);
  res.json(ListFeeHeadsResponse.parse(rows));
});

router.post("/fee-heads", requireRole("school_admin"), async (req, res): Promise<void> => {
  const parsed = CreateFeeHeadBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const [row] = await db.insert(feeHeadsTable).values({
    schoolId: ctx.schoolId!,
    name: parsed.data.name,
    category: parsed.data.category,
    description: parsed.data.description ?? null,
    isActive: parsed.data.isActive ?? true,
    feeType: parsed.data.feeType ?? "monthly",
    isRefundable: parsed.data.isRefundable ?? false,
    isSecurity: parsed.data.isSecurity ?? false,
    taxApplicable: parsed.data.taxApplicable ?? false,
  }).returning();
  res.status(201).json(ListFeeHeadsResponse.element.parse(row));
});

router.put("/fee-heads/:headId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const params = UpdateFeeHeadParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = UpdateFeeHeadBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const [row] = await db
    .update(feeHeadsTable)
    .set({
      name: parsed.data.name,
      category: parsed.data.category,
      description: parsed.data.description ?? null,
      isActive: parsed.data.isActive ?? true,
      feeType: parsed.data.feeType ?? "monthly",
      isRefundable: parsed.data.isRefundable ?? false,
      isSecurity: parsed.data.isSecurity ?? false,
      taxApplicable: parsed.data.taxApplicable ?? false,
    })
    .where(and(eq(feeHeadsTable.schoolId, ctx.schoolId!), eq(feeHeadsTable.id, params.data.headId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Fee head not found" }); return; }
  res.json(UpdateFeeHeadResponse.parse(row));
});

router.delete("/fee-heads/:headId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const params = DeleteFeeHeadParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const ctx = getCtx(req);
  await db
    .update(feeHeadsTable)
    .set({ isActive: false })
    .where(and(eq(feeHeadsTable.schoolId, ctx.schoolId!), eq(feeHeadsTable.id, params.data.headId)));
  res.status(204).send();
});

// ─── Fee Structures ───────────────────────────────────────────────────────────

router.get("/fee-structures", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select({
      id: feeStructuresTable.id,
      schoolId: feeStructuresTable.schoolId,
      name: feeStructuresTable.name,
      classId: feeStructuresTable.classId,
      className: classesTable.name,
      termId: feeStructuresTable.termId,
      termName: termsTable.name,
      feeHeadId: feeStructuresTable.feeHeadId,
      feeHeadName: feeHeadsTable.name,
      month: feeStructuresTable.month,
      amount: feeStructuresTable.amount,
      dueDate: feeStructuresTable.dueDate,
      lateFineType: feeStructuresTable.lateFineType,
      lateFineAmount: feeStructuresTable.lateFineAmount,
      lateFineAfterDays: feeStructuresTable.lateFineAfterDays,
    })
    .from(feeStructuresTable)
    .leftJoin(classesTable, eq(classesTable.id, feeStructuresTable.classId))
    .leftJoin(termsTable, eq(termsTable.id, feeStructuresTable.termId))
    .leftJoin(feeHeadsTable, eq(feeHeadsTable.id, feeStructuresTable.feeHeadId))
    .where(eq(feeStructuresTable.schoolId, ctx.schoolId!))
    .orderBy(desc(feeStructuresTable.createdAt));
  res.json(
    ListFeeStructuresResponse.parse(
      rows.map((r) => ({ ...r, dueDate: r.dueDate ? new Date(r.dueDate) : null })),
    ),
  );
});

router.post("/fee-structures", requireRole("school_admin"), async (req, res): Promise<void> => {
  const parsed = CreateFeeStructureBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [s] = await db
    .insert(feeStructuresTable)
    .values({
      schoolId: ctx.schoolId!,
      name: b.name,
      classId: b.classId ?? null,
      termId: b.termId ?? null,
      feeHeadId: (b as any).feeHeadId ?? null,
      month: (b as any).month ?? null,
      amount: b.amount,
      dueDate: b.dueDate ? new Date(b.dueDate).toISOString().slice(0, 10) : null,
      lateFineType: (b as any).lateFineType ?? null,
      lateFineAmount: (b as any).lateFineAmount ?? null,
      lateFineAfterDays: (b as any).lateFineAfterDays ?? null,
    })
    .returning();
  res.status(201).json(
    ListFeeStructuresResponse.element.parse({
      id: s.id,
      schoolId: s.schoolId,
      name: s.name,
      classId: s.classId,
      className: null,
      termId: s.termId,
      termName: null,
      feeHeadId: s.feeHeadId,
      feeHeadName: null,
      month: s.month,
      amount: s.amount,
      dueDate: s.dueDate ? new Date(s.dueDate) : null,
      lateFineType: s.lateFineType,
      lateFineAmount: s.lateFineAmount,
      lateFineAfterDays: s.lateFineAfterDays,
    }),
  );
});

router.put("/fee-structures/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { id } = req.params;
  const b = req.body ?? {};
  const [existing] = await db.select().from(feeStructuresTable)
    .where(and(eq(feeStructuresTable.schoolId, ctx.schoolId!), eq(feeStructuresTable.id, id)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const [updated] = await db.update(feeStructuresTable).set({
    name: b.name ?? existing.name,
    classId: b.classId !== undefined ? (b.classId || null) : existing.classId,
    feeHeadId: b.feeHeadId !== undefined ? (b.feeHeadId || null) : existing.feeHeadId,
    month: b.month !== undefined ? (b.month || null) : existing.month,
    amount: b.amount != null ? parseFloat(b.amount) : existing.amount,
    dueDate: b.dueDate !== undefined ? (b.dueDate || null) : existing.dueDate,
    lateFineType: b.lateFineType !== undefined ? (b.lateFineType || null) : existing.lateFineType,
    lateFineAmount: b.lateFineAmount !== undefined ? (b.lateFineAmount != null ? parseFloat(b.lateFineAmount) : null) : existing.lateFineAmount,
    lateFineAfterDays: b.lateFineAfterDays !== undefined ? (b.lateFineAfterDays != null ? parseInt(b.lateFineAfterDays) : null) : existing.lateFineAfterDays,
  }).where(eq(feeStructuresTable.id, id)).returning();
  res.json(updated);
});

router.post(
  "/fee-structures/:structureId/generate-invoices",
  requireRole("school_admin"),
  async (req, res): Promise<void> => {
    const params = GenerateFeeInvoicesParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const ctx = getCtx(req);
    const [structure] = await db
      .select()
      .from(feeStructuresTable)
      .where(
        and(eq(feeStructuresTable.schoolId, ctx.schoolId!), eq(feeStructuresTable.id, params.data.structureId)),
      );
    if (!structure) { res.status(404).json({ error: "Fee structure not found" }); return; }
    const classId = (req.body as any)?.classId ?? structure.classId;
    const month = (req.body as any)?.month ?? structure.month;
    const students = classId
      ? await db.select().from(studentsTable).where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, classId)))
      : await db.select().from(studentsTable).where(eq(studentsTable.schoolId, ctx.schoolId!));

    let created = 0;
    for (const s of students) {
      const conditions = [eq(feeInvoicesTable.studentId, s.id), eq(feeInvoicesTable.feeStructureId, structure.id)];
      if (month) conditions.push(eq(feeInvoicesTable.month, month));
      const existing = await db.select().from(feeInvoicesTable).where(and(...conditions));
      if (existing.length > 0) continue;
      await db.insert(feeInvoicesTable).values({
        schoolId: ctx.schoolId!,
        studentId: s.id,
        feeStructureId: structure.id,
        feeHeadId: structure.feeHeadId ?? null,
        month: month ?? null,
        description: `${structure.name}${month ? ` - ${month}` : ""}`,
        amount: structure.amount,
        amountPaid: 0,
        fineAmount: 0,
        concessionAmount: 0,
        status: "unpaid",
        dueDate: structure.dueDate,
      });
      created += 1;
    }
    res.status(201).json({ created });
  },
);

// ─── Apply Late Fines ─────────────────────────────────────────────────────────

router.post(
  "/fee-structures/:structureId/apply-late-fines",
  requireRole("school_admin"),
  async (req, res): Promise<void> => {
    const params = ApplyLateFinesParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const ctx = getCtx(req);
    const [structure] = await db
      .select()
      .from(feeStructuresTable)
      .where(and(eq(feeStructuresTable.schoolId, ctx.schoolId!), eq(feeStructuresTable.id, params.data.structureId)));
    if (!structure) { res.status(404).json({ error: "Fee structure not found" }); return; }
    if (!structure.lateFineType || !structure.lateFineAmount) {
      res.status(400).json({ error: "No late fine configured on this structure" });
      return;
    }
    const graceDays = structure.lateFineAfterDays ?? 0;
    const today = new Date();
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - graceDays);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    const invoices = await db
      .select()
      .from(feeInvoicesTable)
      .where(
        and(
          eq(feeInvoicesTable.schoolId, ctx.schoolId!),
          eq(feeInvoicesTable.feeStructureId, structure.id),
        ),
      );

    let updated = 0;
    for (const inv of invoices) {
      if (inv.status === "paid") continue;
      if (!inv.dueDate || inv.dueDate >= cutoffStr) continue;
      const fine =
        structure.lateFineType === "percent"
          ? (inv.amount * structure.lateFineAmount) / 100
          : structure.lateFineAmount;
      await db
        .update(feeInvoicesTable)
        .set({ fineAmount: fine })
        .where(eq(feeInvoicesTable.id, inv.id));
      updated++;
    }
    res.json(ApplyLateFinesResponse.parse({ updated }));
  },
);

// ─── Waive Fine ───────────────────────────────────────────────────────────────

router.post(
  "/fee-invoices/:invoiceId/waive-fine",
  requireRole("school_admin"),
  async (req, res): Promise<void> => {
    const { invoiceId } = req.params;
    const ctx = getCtx(req);
    const reason: string | undefined = req.body?.reason;
    const [inv] = await db
      .select()
      .from(feeInvoicesTable)
      .where(and(eq(feeInvoicesTable.schoolId, ctx.schoolId!), eq(feeInvoicesTable.id, invoiceId)));
    if (!inv) { res.status(404).json({ error: "Invoice not found" }); return; }
    const [updated] = await db
      .update(feeInvoicesTable)
      .set({ fineAmount: 0 })
      .where(eq(feeInvoicesTable.id, invoiceId))
      .returning();
    if (reason) {
      await db.insert(feeAuditLogsTable).values({
        schoolId: ctx.schoolId!,
        action: "FINE_WAIVED",
        entityType: "invoice",
        entityId: invoiceId,
        performedBy: ctx.userEmail ?? "Admin",
        description: `Fine waived for invoice ${invoiceId}${reason ? ` — ${reason}` : ""}`,
      });
    }
    res.json(updated);
  },
);

// ─── Fee Invoices ─────────────────────────────────────────────────────────────

router.get("/fee-invoices/defaulters", requireRole("school_admin"), async (req, res): Promise<void> => {
  const q = ListDefaultersQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const today = new Date().toISOString().slice(0, 10);
  const conds = [
    eq(feeInvoicesTable.schoolId, ctx.schoolId!),
    lt(feeInvoicesTable.dueDate, today),
  ];
  if (q.data.classId) conds.push(eq(studentsTable.classId, q.data.classId));

  const rows = await db
    .select({
      studentId: feeInvoicesTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      classId: studentsTable.classId,
      className: classesTable.name,
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      dueDate: feeInvoicesTable.dueDate,
      invoiceId: feeInvoicesTable.id,
    })
    .from(feeInvoicesTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeInvoicesTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(...conds));

  const byStudent = new Map<string, {
    studentId: string; studentName: string; admissionNo: string | null;
    classId: string | null; className: string | null;
    totalDue: number; totalPaid: number; fineAmount: number;
    oldestDueDate: string | null; count: number;
  }>();

  for (const r of rows) {
    const net = r.amount + r.fineAmount - r.concessionAmount;
    const outstanding = net - r.amountPaid;
    if (outstanding <= 0) continue;
    const existing = byStudent.get(r.studentId);
    if (existing) {
      existing.totalDue += net;
      existing.totalPaid += r.amountPaid;
      existing.fineAmount += r.fineAmount;
      if (r.dueDate && (!existing.oldestDueDate || r.dueDate < existing.oldestDueDate)) {
        existing.oldestDueDate = r.dueDate;
      }
      existing.count++;
    } else {
      byStudent.set(r.studentId, {
        studentId: r.studentId,
        studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
        admissionNo: r.admissionNo,
        classId: r.classId,
        className: r.className,
        totalDue: net,
        totalPaid: r.amountPaid,
        fineAmount: r.fineAmount,
        oldestDueDate: r.dueDate,
        count: 1,
      });
    }
  }

  const minDays = q.data.minDays ? parseInt(q.data.minDays, 10) : 0;
  const result = [...byStudent.values()]
    .map((s) => {
      const oldest = s.oldestDueDate ? new Date(s.oldestDueDate) : null;
      const daysOverdue = oldest
        ? Math.floor((Date.now() - oldest.getTime()) / 86400000)
        : 0;
      return {
        studentId: s.studentId,
        studentName: s.studentName,
        admissionNo: s.admissionNo,
        classId: s.classId,
        className: s.className,
        totalDue: s.totalDue,
        totalPaid: s.totalPaid,
        outstanding: s.totalDue - s.totalPaid,
        fineAmount: s.fineAmount,
        oldestDueDate: s.oldestDueDate,
        daysOverdue,
        invoiceCount: s.count,
      };
    })
    .filter((s) => s.daysOverdue >= minDays)
    .sort((a, b) => b.outstanding - a.outstanding);

  res.json(ListDefaultersResponse.parse(result));
});

router.get("/fee-invoices/family", requireRole("school_admin"), async (req, res): Promise<void> => {
  const q = ListFamilyFeesQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);

  const guardianConds: ReturnType<typeof eq>[] = [eq(guardianStudentsTable.schoolId, ctx.schoolId!)];
  if (q.data.guardianId) guardianConds.push(eq(guardianStudentsTable.guardianId, q.data.guardianId));

  const links = await db
    .select({
      guardianId: guardianStudentsTable.guardianId,
      studentId: guardianStudentsTable.studentId,
      guardianFirst: guardiansTable.firstName,
      guardianLast: guardiansTable.lastName,
      guardianPhone: guardiansTable.phone,
      guardianCnic: guardiansTable.cnic,
      guardianFamilyNumber: guardiansTable.familyNumber,
    })
    .from(guardianStudentsTable)
    .leftJoin(guardiansTable, eq(guardiansTable.id, guardianStudentsTable.guardianId))
    .where(and(
      ...guardianConds,
      ...(q.data.search ? [or(
        like(guardiansTable.firstName, `%${q.data.search}%`),
        like(guardiansTable.lastName, `%${q.data.search}%`),
        like(guardiansTable.phone, `%${q.data.search}%`),
      )] : []),
    ));

  if (links.length === 0) { res.json([]); return; }

  const studentIds = [...new Set(links.map((l) => l.studentId))];
  const invoices = await db
    .select({
      id: feeInvoicesTable.id,
      schoolId: feeInvoicesTable.schoolId,
      studentId: feeInvoicesTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      className: classesTable.name,
      feeStructureId: feeInvoicesTable.feeStructureId,
      feeHeadId: feeInvoicesTable.feeHeadId,
      feeHeadName: feeHeadsTable.name,
      month: feeInvoicesTable.month,
      description: feeInvoicesTable.description,
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      status: feeInvoicesTable.status,
      dueDate: feeInvoicesTable.dueDate,
      paidAt: feeInvoicesTable.paidAt,
      createdAt: feeInvoicesTable.createdAt,
    })
    .from(feeInvoicesTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeInvoicesTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .leftJoin(feeHeadsTable, eq(feeHeadsTable.id, feeInvoicesTable.feeHeadId))
    .where(
      and(
        eq(feeInvoicesTable.schoolId, ctx.schoolId!),
        inArray(feeInvoicesTable.studentId, studentIds),
      ),
    );

  const byGuardian = new Map<string, {
    guardianId: string; guardianName: string; phone: string | null; cnic: string | null; familyNumber: number | null;
    children: Map<string, { studentId: string; studentName: string; className: string | null; invoices: ReturnType<typeof serializeInvoiceRow>[] }>;
  }>();

  for (const link of links) {
    if (!byGuardian.has(link.guardianId)) {
      byGuardian.set(link.guardianId, {
        guardianId: link.guardianId,
        guardianName: `${link.guardianFirst ?? ""} ${link.guardianLast ?? ""}`.trim(),
        phone: link.guardianPhone,
        cnic: link.guardianCnic,
        familyNumber: link.guardianFamilyNumber,
        children: new Map(),
      });
    }
    const g = byGuardian.get(link.guardianId)!;
    if (!g.children.has(link.studentId)) {
      const studentInvoices = invoices.filter((i) => i.studentId === link.studentId);
      g.children.set(link.studentId, {
        studentId: link.studentId,
        studentName: studentInvoices[0]
          ? `${studentInvoices[0].studentFirst ?? ""} ${studentInvoices[0].studentLast ?? ""}`.trim()
          : link.studentId,
        className: studentInvoices[0]?.className ?? null,
        invoices: studentInvoices.map((i) => serializeInvoiceRow(i)),
      });
    }
  }

  const searchLower = q.data.search?.toLowerCase();
  const result = [...byGuardian.values()]
    .filter((g) => {
      if (!searchLower) return true;
      return g.guardianName.toLowerCase().includes(searchLower) ||
        g.phone?.includes(searchLower);
    })
    .map((g) => {
      const children = [...g.children.values()];
      const totalOutstanding = children.reduce(
        (sum, c) => sum + c.invoices.reduce((s, inv) => s + inv.netDue, 0),
        0,
      );
      return { guardianId: g.guardianId, guardianName: g.guardianName, phone: g.phone, cnic: g.cnic, familyNumber: g.familyNumber, totalOutstanding, children };
    });

  res.json(ListFamilyFeesResponse.parse(result));
});

router.post(
  "/fee-invoices/family/:guardianId/collect",
  requireRole("school_admin"),
  async (req, res): Promise<void> => {
    const params = CollectFamilyFeesParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const parsed = CollectFamilyFeesBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
    const ctx = getCtx(req);
    let collected = 0;
    for (const p of parsed.data.payments) {
      const [invoice] = await db
        .select()
        .from(feeInvoicesTable)
        .where(and(eq(feeInvoicesTable.schoolId, ctx.schoolId!), eq(feeInvoicesTable.id, p.invoiceId)));
      if (!invoice) continue;
      await db.insert(feePaymentsTable).values({
        schoolId: ctx.schoolId!,
        invoiceId: invoice.id,
        studentId: invoice.studentId,
        amount: p.amount,
        method: p.method ?? "cash",
        reference: p.reference ?? null,
        note: p.note ?? null,
      });
      const amountPaid = invoice.amountPaid + p.amount;
      const net = invoice.amount + invoice.fineAmount - invoice.concessionAmount;
      const status = amountPaid >= net ? "paid" : amountPaid > 0 ? "partial" : "unpaid";
      const now = amountPaid >= net ? new Date() : null;
      await db
        .update(feeInvoicesTable)
        .set({ amountPaid, status, ...(now ? { paidAt: now } : {}) })
        .where(eq(feeInvoicesTable.id, invoice.id));
      collected++;
    }
    res.json(CollectFamilyFeesResponse.parse({ collected }));
  },
);

router.get("/fee-invoices", async (req, res): Promise<void> => {
  const q = ListFeeInvoicesQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(feeInvoicesTable.schoolId, ctx.schoolId!)];
  if (ctx.role === "parent") {
    const childIds = await parentChildIds(ctx.schoolId!, ctx.guardianId);
    if (childIds.length === 0) { res.json([]); return; }
    conds.push(inArray(feeInvoicesTable.studentId, childIds));
  } else if (ctx.role === "student") {
    if (!ctx.studentId) { res.json([]); return; }
    conds.push(eq(feeInvoicesTable.studentId, ctx.studentId));
  } else if (ctx.role !== "school_admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (q.data.studentId) conds.push(eq(feeInvoicesTable.studentId, q.data.studentId));
  if (q.data.status) conds.push(eq(feeInvoicesTable.status, q.data.status));
  const rows = await db
    .select({
      id: feeInvoicesTable.id,
      schoolId: feeInvoicesTable.schoolId,
      studentId: feeInvoicesTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      className: classesTable.name,
      feeStructureId: feeInvoicesTable.feeStructureId,
      feeHeadId: feeInvoicesTable.feeHeadId,
      feeHeadName: feeHeadsTable.name,
      month: feeInvoicesTable.month,
      description: feeInvoicesTable.description,
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      status: feeInvoicesTable.status,
      dueDate: feeInvoicesTable.dueDate,
      paidAt: feeInvoicesTable.paidAt,
      createdAt: feeInvoicesTable.createdAt,
    })
    .from(feeInvoicesTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeInvoicesTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .leftJoin(feeHeadsTable, eq(feeHeadsTable.id, feeInvoicesTable.feeHeadId))
    .where(and(...conds))
    .orderBy(desc(feeInvoicesTable.createdAt));
  res.json(ListFeeInvoicesResponse.parse(rows.map((r) => serializeInvoiceRow(r))));
});

router.post(
  "/fee-invoices/:invoiceId/payments",
  requireRole("school_admin"),
  async (req, res): Promise<void> => {
    const params = RecordFeePaymentParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const parsed = RecordFeePaymentBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
    const ctx = getCtx(req);
    const [invoice] = await db
      .select()
      .from(feeInvoicesTable)
      .where(and(eq(feeInvoicesTable.schoolId, ctx.schoolId!), eq(feeInvoicesTable.id, params.data.invoiceId)));
    if (!invoice) { res.status(404).json({ error: "Invoice not found" }); return; }
    await db.insert(feePaymentsTable).values({
      schoolId: ctx.schoolId!,
      invoiceId: invoice.id,
      studentId: invoice.studentId,
      amount: parsed.data.amount,
      method: parsed.data.method ?? "cash",
      reference: parsed.data.reference ?? null,
      note: (parsed.data as any).note ?? null,
    });
    const amountPaid = invoice.amountPaid + parsed.data.amount;
    const net = invoice.amount + invoice.fineAmount - invoice.concessionAmount;
    const status = amountPaid >= net ? "paid" : amountPaid > 0 ? "partial" : "unpaid";
    const paidAt = amountPaid >= net ? new Date() : undefined;
    await db
      .update(feeInvoicesTable)
      .set({ amountPaid, status, ...(paidAt ? { paidAt } : {}) })
      .where(eq(feeInvoicesTable.id, invoice.id));
    const payMethod = parsed.data.method ?? "cash";
    await autoPostEntry({
      schoolId: ctx.schoolId!,
      entryType: "income",
      amount: parsed.data.amount,
      description: `Fee payment — invoice #${invoice.id.slice(-6).toUpperCase()} (${payMethod})`,
      voucherType: payMethod === "bank" ? "BRV" : "CRV",
      entryDate: new Date().toISOString().slice(0, 10),
    });
    res.json(RecordFeePaymentResponse.parse(await fetchInvoiceRow(ctx.schoolId!, invoice.id)));
  },
);

router.post(
  "/fee-invoices/:invoiceId/checkout",
  async (req, res): Promise<void> => {
    const params = CreateFeeCheckoutParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const parsed = CreateFeeCheckoutBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
    const ctx = getCtx(req);
    const [invoice] = await db
      .select()
      .from(feeInvoicesTable)
      .where(and(eq(feeInvoicesTable.schoolId, ctx.schoolId!), eq(feeInvoicesTable.id, params.data.invoiceId)));
    if (!invoice) { res.status(404).json({ error: "Invoice not found" }); return; }
    if (ctx.role !== "school_admin") {
      if (ctx.role === "parent") {
        const childIds = await parentChildIds(ctx.schoolId!, ctx.guardianId);
        if (!childIds.includes(invoice.studentId)) { res.status(403).json({ error: "Forbidden" }); return; }
      } else { res.status(403).json({ error: "Forbidden" }); return; }
    }
    const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, ctx.schoolId!));
    if (!school?.selfPayEnabled) {
      res.status(403).json({ error: "Online payment is not enabled for this school.", code: "self_pay_disabled" });
      return;
    }
    const net = invoice.amount + invoice.fineAmount - invoice.concessionAmount;
    const due = net - invoice.amountPaid;
    if (due <= 0) { res.status(409).json({ error: "Invoice is already fully paid.", code: "invoice_already_paid" }); return; }
    const result = await createCheckout({
      amount: due,
      description: invoice.description,
      successUrl: parsed.data.successUrl,
      cancelUrl: parsed.data.cancelUrl,
      metadata: { type: "fee", schoolId: ctx.schoolId!, invoiceId: invoice.id },
    });
    res.json(CreateFeeCheckoutResponse.parse(result));
  },
);

// ─── Fee Concessions ──────────────────────────────────────────────────────────

router.get("/fee-concessions", requireRole("school_admin"), async (req, res): Promise<void> => {
  const q = ListFeeConcessionsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(feeConcessionsTable.schoolId, ctx.schoolId!)];
  if (q.data.studentId) conds.push(eq(feeConcessionsTable.studentId, q.data.studentId));
  const rows = await db
    .select({
      id: feeConcessionsTable.id,
      schoolId: feeConcessionsTable.schoolId,
      studentId: feeConcessionsTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      invoiceId: feeConcessionsTable.invoiceId,
      invoiceDescription: feeInvoicesTable.description,
      type: feeConcessionsTable.type,
      amount: feeConcessionsTable.amount,
      reason: feeConcessionsTable.reason,
      createdAt: feeConcessionsTable.createdAt,
    })
    .from(feeConcessionsTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeConcessionsTable.studentId))
    .leftJoin(feeInvoicesTable, eq(feeInvoicesTable.id, feeConcessionsTable.invoiceId))
    .where(and(...conds))
    .orderBy(desc(feeConcessionsTable.createdAt));
  res.json(
    ListFeeConcessionsResponse.parse(
      rows.map((r) => ({
        ...r,
        studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
        type: r.type as "fixed" | "percent",
      })),
    ),
  );
});

router.post("/fee-concessions", requireRole("school_admin"), async (req, res): Promise<void> => {
  const parsed = CreateFeeConcessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [con] = await db
    .insert(feeConcessionsTable)
    .values({
      schoolId: ctx.schoolId!,
      studentId: b.studentId,
      invoiceId: b.invoiceId ?? null,
      type: b.type,
      amount: b.amount,
      reason: b.reason ?? null,
    })
    .returning();

  if (b.invoiceId) {
    const [inv] = await db.select().from(feeInvoicesTable).where(eq(feeInvoicesTable.id, b.invoiceId));
    if (inv) {
      const concessionAmt =
        b.type === "percent" ? (inv.amount * b.amount) / 100 : b.amount;
      const concessionAmount = inv.concessionAmount + concessionAmt;
      const net = inv.amount + inv.fineAmount - concessionAmount;
      const status = inv.amountPaid >= net ? "paid" : inv.amountPaid > 0 ? "partial" : "unpaid";
      await db.update(feeInvoicesTable).set({ concessionAmount, status }).where(eq(feeInvoicesTable.id, inv.id));
    }
  }

  const [full] = await db
    .select({
      id: feeConcessionsTable.id,
      schoolId: feeConcessionsTable.schoolId,
      studentId: feeConcessionsTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      invoiceId: feeConcessionsTable.invoiceId,
      invoiceDescription: feeInvoicesTable.description,
      type: feeConcessionsTable.type,
      amount: feeConcessionsTable.amount,
      reason: feeConcessionsTable.reason,
      createdAt: feeConcessionsTable.createdAt,
    })
    .from(feeConcessionsTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeConcessionsTable.studentId))
    .leftJoin(feeInvoicesTable, eq(feeInvoicesTable.id, feeConcessionsTable.invoiceId))
    .where(eq(feeConcessionsTable.id, con.id));

  res.status(201).json(
    ListFeeConcessionsResponse.element.parse({
      ...full,
      studentName: `${full?.studentFirst ?? ""} ${full?.studentLast ?? ""}`.trim(),
      type: full?.type as "fixed" | "percent",
    }),
  );
});

router.delete("/fee-concessions/:concessionId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const params = DeleteFeeConcessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const ctx = getCtx(req);
  const [con] = await db
    .select()
    .from(feeConcessionsTable)
    .where(and(eq(feeConcessionsTable.schoolId, ctx.schoolId!), eq(feeConcessionsTable.id, params.data.concessionId)));
  if (!con) { res.status(404).json({ error: "Concession not found" }); return; }
  if (con.invoiceId) {
    const [inv] = await db.select().from(feeInvoicesTable).where(eq(feeInvoicesTable.id, con.invoiceId));
    if (inv) {
      const reverseAmt = con.type === "percent" ? (inv.amount * con.amount) / 100 : con.amount;
      const concessionAmount = Math.max(0, inv.concessionAmount - reverseAmt);
      await db.update(feeInvoicesTable).set({ concessionAmount }).where(eq(feeInvoicesTable.id, inv.id));
    }
  }
  await db.delete(feeConcessionsTable).where(eq(feeConcessionsTable.id, con.id));
  res.status(204).send();
});

// ─── Fee Reports ──────────────────────────────────────────────────────────────

router.get("/fee-reports/collection", requireRole("school_admin"), async (req, res): Promise<void> => {
  const q = GetFeeCollectionReportQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(feePaymentsTable.schoolId, ctx.schoolId!)];
  if (q.data.from) conds.push(gte(feePaymentsTable.createdAt, new Date(q.data.from)));
  if (q.data.to) {
    const toDate = new Date(q.data.to);
    toDate.setDate(toDate.getDate() + 1);
    conds.push(lt(feePaymentsTable.createdAt, toDate));
  }

  const payments = await db
    .select({
      amount: feePaymentsTable.amount,
      method: feePaymentsTable.method,
      createdAt: feePaymentsTable.createdAt,
      headName: feeHeadsTable.name,
    })
    .from(feePaymentsTable)
    .leftJoin(feeInvoicesTable, eq(feeInvoicesTable.id, feePaymentsTable.invoiceId))
    .leftJoin(feeHeadsTable, eq(feeHeadsTable.id, feeInvoicesTable.feeHeadId))
    .where(and(...conds));

  const invoiceConds = [eq(feeInvoicesTable.schoolId, ctx.schoolId!)];
  if (q.data.from) invoiceConds.push(gte(feeInvoicesTable.createdAt, new Date(q.data.from)));
  if (q.data.to) {
    const toDate = new Date(q.data.to);
    toDate.setDate(toDate.getDate() + 1);
    invoiceConds.push(lt(feeInvoicesTable.createdAt, toDate));
  }
  const invoices = await db
    .select({ amount: feeInvoicesTable.amount, amountPaid: feeInvoicesTable.amountPaid })
    .from(feeInvoicesTable)
    .where(and(...invoiceConds));

  const totalCollected = payments.reduce((s, p) => s + p.amount, 0);
  const totalInvoiced = invoices.reduce((s, i) => s + i.amount, 0);
  const totalOutstanding = invoices.reduce((s, i) => s + Math.max(0, i.amount - i.amountPaid), 0);

  const byMethod = new Map<string, { amount: number; count: number }>();
  const byHead = new Map<string, { amount: number; count: number }>();
  const byDate = new Map<string, number>();

  for (const p of payments) {
    const method = p.method ?? "cash";
    const bm = byMethod.get(method) ?? { amount: 0, count: 0 };
    bm.amount += p.amount; bm.count++; byMethod.set(method, bm);

    const head = p.headName ?? "General";
    const bh = byHead.get(head) ?? { amount: 0, count: 0 };
    bh.amount += p.amount; bh.count++; byHead.set(head, bh);

    const date = p.createdAt.toISOString().slice(0, 10);
    byDate.set(date, (byDate.get(date) ?? 0) + p.amount);
  }

  res.json(
    GetFeeCollectionReportResponse.parse({
      totalCollected,
      totalInvoiced,
      totalOutstanding,
      byMethod: [...byMethod.entries()].map(([method, v]) => ({ method, ...v })),
      byHead: [...byHead.entries()].map(([headName, v]) => ({ headName, ...v })),
      dailyTotals: [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date, amount })),
    }),
  );
});

router.get("/fee-reports/class-wise", requireRole("school_admin"), async (req, res): Promise<void> => {
  const q = GetClassWiseFeeReportQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);

  const classes = await db
    .select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable)
    .where(eq(classesTable.schoolId, ctx.schoolId!));

  const invoiceConds = [eq(feeInvoicesTable.schoolId, ctx.schoolId!)];
  if (q.data.month) invoiceConds.push(eq(feeInvoicesTable.month, q.data.month));

  const invoices = await db
    .select({
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      status: feeInvoicesTable.status,
      classId: studentsTable.classId,
    })
    .from(feeInvoicesTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeInvoicesTable.studentId))
    .where(and(...invoiceConds));

  const studentCounts = await db
    .select({ classId: studentsTable.classId, count: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(eq(studentsTable.schoolId, ctx.schoolId!))
    .groupBy(studentsTable.classId);

  const countMap = new Map(studentCounts.map((s) => [s.classId, s.count]));

  const result = classes.map((cls) => {
    const clsInvoices = invoices.filter((i) => i.classId === cls.id);
    const totalInvoiced = clsInvoices.reduce((s, i) => s + i.amount + i.fineAmount - i.concessionAmount, 0);
    const totalCollected = clsInvoices.reduce((s, i) => s + i.amountPaid, 0);
    const totalOutstanding = totalInvoiced - totalCollected;
    const defaulterCount = clsInvoices.filter((i) => i.status !== "paid").length;
    return {
      classId: cls.id,
      className: cls.name,
      studentCount: countMap.get(cls.id) ?? 0,
      totalInvoiced,
      totalCollected,
      totalOutstanding: Math.max(0, totalOutstanding),
      defaulterCount,
    };
  });

  res.json(GetClassWiseFeeReportResponse.parse(result));
});

router.get("/fee-reports/head-wise", requireRole("school_admin"), async (req, res): Promise<void> => {
  const q = GetHeadWiseFeeReportQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);

  const invoiceConds = [eq(feeInvoicesTable.schoolId, ctx.schoolId!)];
  if (q.data.month) invoiceConds.push(eq(feeInvoicesTable.month, q.data.month));

  const invoices = await db
    .select({
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      feeHeadId: feeInvoicesTable.feeHeadId,
      headName: feeHeadsTable.name,
      category: feeHeadsTable.category,
    })
    .from(feeInvoicesTable)
    .leftJoin(feeHeadsTable, eq(feeHeadsTable.id, feeInvoicesTable.feeHeadId))
    .where(and(...invoiceConds));

  const byHead = new Map<string, { headId: string | null; headName: string; category: string; totalInvoiced: number; totalCollected: number; count: number }>();

  for (const inv of invoices) {
    const key = inv.feeHeadId ?? "__general__";
    const existing = byHead.get(key) ?? { headId: inv.feeHeadId, headName: inv.headName ?? "General", category: inv.category ?? "other", totalInvoiced: 0, totalCollected: 0, count: 0 };
    existing.totalInvoiced += inv.amount + inv.fineAmount - inv.concessionAmount;
    existing.totalCollected += inv.amountPaid;
    existing.count++;
    byHead.set(key, existing);
  }

  const result = [...byHead.values()].map((h) => ({
    headId: h.headId,
    headName: h.headName,
    category: h.category,
    totalInvoiced: h.totalInvoiced,
    totalCollected: h.totalCollected,
    totalOutstanding: Math.max(0, h.totalInvoiced - h.totalCollected),
    invoiceCount: h.count,
  }));

  res.json(GetHeadWiseFeeReportResponse.parse(result));
});

// ─── Outstanding Report ───────────────────────────────────────────────────────

router.get("/fee-reports/outstanding", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classId = req.query.classId as string | undefined;
  const minDays = req.query.minDays ? parseInt(req.query.minDays as string, 10) : 0;
  const today = new Date().toISOString().slice(0, 10);

  const conds = [
    eq(feeInvoicesTable.schoolId, ctx.schoolId!),
    ne(feeInvoicesTable.status, "paid"),
  ];
  if (classId) conds.push(eq(classesTable.id, classId));

  const rows = await db
    .select({
      studentId: feeInvoicesTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      className: classesTable.name,
      phone: studentsTable.phone,
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      fineAmount: feeInvoicesTable.fineAmount,
      concessionAmount: feeInvoicesTable.concessionAmount,
      dueDate: feeInvoicesTable.dueDate,
    })
    .from(feeInvoicesTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeInvoicesTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(...conds));

  const byStudent = new Map<string, {
    studentId: string; studentName: string; admissionNo: string | null;
    className: string | null; phone: string | null;
    totalDue: number; totalPaid: number; daysOverdue: number; invoiceCount: number;
  }>();

  for (const r of rows) {
    const net = r.amount + r.fineAmount - r.concessionAmount;
    const outstanding = Math.max(0, net - r.amountPaid);
    if (outstanding <= 0) continue;
    const days = r.dueDate
      ? Math.max(0, Math.floor((new Date(today).getTime() - new Date(r.dueDate).getTime()) / 86400000))
      : 0;
    if (days < minDays) continue;
    const key = r.studentId;
    const existing = byStudent.get(key) ?? {
      studentId: r.studentId,
      studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
      admissionNo: r.admissionNo,
      className: r.className,
      phone: r.phone,
      totalDue: 0, totalPaid: 0, daysOverdue: 0, invoiceCount: 0,
    };
    existing.totalDue += net;
    existing.totalPaid += r.amountPaid;
    existing.daysOverdue = Math.max(existing.daysOverdue, days);
    existing.invoiceCount++;
    byStudent.set(key, existing);
  }

  const result = [...byStudent.values()].map((s) => ({
    ...s,
    outstanding: Math.max(0, s.totalDue - s.totalPaid),
  })).sort((a, b) => b.outstanding - a.outstanding);

  res.json(result);
});

// ─── Fee Receipts ─────────────────────────────────────────────────────────────

function nextReceiptNo(existing: string[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .filter((n) => n.startsWith(`RCP/${year}/`))
    .map((n) => parseInt(n.split("/")[2] ?? "0", 10));
  const max = nums.length ? Math.max(...nums) : 0;
  return `RCP/${year}/${String(max + 1).padStart(4, "0")}`;
}

router.get("/fee-receipts", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const studentId = req.query.studentId as string | undefined;
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;

  const conds = [eq(feeReceiptsTable.schoolId, ctx.schoolId!)];
  if (studentId) conds.push(eq(feeReceiptsTable.studentId, studentId));

  const rows = await db
    .select({
      id: feeReceiptsTable.id,
      schoolId: feeReceiptsTable.schoolId,
      studentId: feeReceiptsTable.studentId,
      receiptNo: feeReceiptsTable.receiptNo,
      invoiceIds: feeReceiptsTable.invoiceIds,
      totalAmount: feeReceiptsTable.totalAmount,
      method: feeReceiptsTable.method,
      receivedBy: feeReceiptsTable.receivedBy,
      notes: feeReceiptsTable.notes,
      printCount: feeReceiptsTable.printCount,
      createdAt: feeReceiptsTable.createdAt,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      className: classesTable.name,
    })
    .from(feeReceiptsTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeReceiptsTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(...conds))
    .orderBy(desc(feeReceiptsTable.createdAt));

  const filtered = rows.filter((r) => {
    if (from && r.createdAt.toISOString().slice(0, 10) < from) return false;
    if (to && r.createdAt.toISOString().slice(0, 10) > to) return false;
    return true;
  });

  res.json(filtered.map((r) => ({
    ...r,
    studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/fee-receipts", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId, invoiceIds, totalAmount, method, receivedBy, notes } = req.body;
  if (!studentId || !Array.isArray(invoiceIds) || typeof totalAmount !== "number") {
    res.status(400).json({ error: "studentId, invoiceIds, totalAmount required" });
    return;
  }
  const existing = await db
    .select({ receiptNo: feeReceiptsTable.receiptNo })
    .from(feeReceiptsTable)
    .where(eq(feeReceiptsTable.schoolId, ctx.schoolId!));
  const receiptNo = nextReceiptNo(existing.map((e) => e.receiptNo));
  const [row] = await db.insert(feeReceiptsTable).values({
    schoolId: ctx.schoolId!,
    studentId,
    receiptNo,
    invoiceIds,
    totalAmount,
    method: method ?? "cash",
    receivedBy: receivedBy ?? null,
    notes: notes ?? null,
  }).returning();

  await db.insert(feeAuditLogsTable).values({
    schoolId: ctx.schoolId!,
    action: "create_receipt",
    entityType: "receipt",
    entityId: row.id,
    performedBy: ctx.user?.name ?? "Unknown",
    description: `Receipt ${receiptNo} created for amount PKR ${totalAmount.toLocaleString()}`,
  });

  res.status(201).json({ ...row, createdAt: row.createdAt.toISOString() });
});

router.get("/fee-receipts/:receiptId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [row] = await db
    .select({
      id: feeReceiptsTable.id,
      schoolId: feeReceiptsTable.schoolId,
      studentId: feeReceiptsTable.studentId,
      receiptNo: feeReceiptsTable.receiptNo,
      invoiceIds: feeReceiptsTable.invoiceIds,
      totalAmount: feeReceiptsTable.totalAmount,
      method: feeReceiptsTable.method,
      receivedBy: feeReceiptsTable.receivedBy,
      notes: feeReceiptsTable.notes,
      printCount: feeReceiptsTable.printCount,
      createdAt: feeReceiptsTable.createdAt,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo,
      className: classesTable.name,
    })
    .from(feeReceiptsTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeReceiptsTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(eq(feeReceiptsTable.schoolId, ctx.schoolId!), eq(feeReceiptsTable.id, req.params.receiptId)));
  if (!row) { res.status(404).json({ error: "Receipt not found" }); return; }
  // Increment print count
  await db.update(feeReceiptsTable).set({ printCount: row.printCount + 1 }).where(eq(feeReceiptsTable.id, row.id));
  res.json({ ...row, studentName: `${row.studentFirst ?? ""} ${row.studentLast ?? ""}`.trim(), createdAt: row.createdAt.toISOString() });
});

// ─── Fee Refunds ──────────────────────────────────────────────────────────────

function nextRefundNo(existing: string[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .filter((n) => n.startsWith(`REF/${year}/`))
    .map((n) => parseInt(n.split("/")[2] ?? "0", 10));
  const max = nums.length ? Math.max(...nums) : 0;
  return `REF/${year}/${String(max + 1).padStart(3, "0")}`;
}

router.get("/fee-refunds", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const studentId = req.query.studentId as string | undefined;
  const status = req.query.status as string | undefined;
  const conds = [eq(feeRefundsTable.schoolId, ctx.schoolId!)];
  if (studentId) conds.push(eq(feeRefundsTable.studentId, studentId));
  if (status) conds.push(eq(feeRefundsTable.status, status));

  const rows = await db
    .select({
      id: feeRefundsTable.id, schoolId: feeRefundsTable.schoolId,
      studentId: feeRefundsTable.studentId, invoiceId: feeRefundsTable.invoiceId,
      receiptId: feeRefundsTable.receiptId, refundNo: feeRefundsTable.refundNo,
      amount: feeRefundsTable.amount, reason: feeRefundsTable.reason,
      status: feeRefundsTable.status, approvedBy: feeRefundsTable.approvedBy,
      approvedAt: feeRefundsTable.approvedAt, notes: feeRefundsTable.notes,
      createdAt: feeRefundsTable.createdAt,
      studentFirst: studentsTable.firstName, studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo, className: classesTable.name,
    })
    .from(feeRefundsTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeRefundsTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(...conds))
    .orderBy(desc(feeRefundsTable.createdAt));

  res.json(rows.map((r) => ({
    ...r,
    studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
    approvedAt: r.approvedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/fee-refunds", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId, invoiceId, receiptId, amount, reason, notes } = req.body;
  if (!studentId || typeof amount !== "number") {
    res.status(400).json({ error: "studentId and amount required" }); return;
  }
  const existing = await db.select({ refundNo: feeRefundsTable.refundNo })
    .from(feeRefundsTable).where(eq(feeRefundsTable.schoolId, ctx.schoolId!));
  const refundNo = nextRefundNo(existing.map((e) => e.refundNo));
  const [row] = await db.insert(feeRefundsTable).values({
    schoolId: ctx.schoolId!, studentId, invoiceId: invoiceId ?? null,
    receiptId: receiptId ?? null, refundNo, amount, reason: reason ?? null,
    notes: notes ?? null,
  }).returning();

  await db.insert(feeAuditLogsTable).values({
    schoolId: ctx.schoolId!, action: "create_refund", entityType: "refund",
    entityId: row.id, performedBy: ctx.user?.name ?? "Unknown",
    description: `Refund ${refundNo} requested for PKR ${amount.toLocaleString()}`,
  });

  res.status(201).json({ ...row, approvedAt: null, createdAt: row.createdAt.toISOString() });
});

router.patch("/fee-refunds/:refundId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { status, approvedBy, notes } = req.body;
  if (!status) { res.status(400).json({ error: "status required" }); return; }
  const [row] = await db.update(feeRefundsTable).set({
    status,
    approvedBy: approvedBy ?? null,
    approvedAt: status === "approved" ? new Date() : null,
    notes: notes ?? null,
  })
    .where(and(eq(feeRefundsTable.schoolId, ctx.schoolId!), eq(feeRefundsTable.id, req.params.refundId)))
    .returning();
  if (!row) { res.status(404).json({ error: "Refund not found" }); return; }

  await db.insert(feeAuditLogsTable).values({
    schoolId: ctx.schoolId!, action: `refund_${status}`, entityType: "refund",
    entityId: row.id, performedBy: ctx.user?.name ?? "Unknown",
    description: `Refund ${row.refundNo} ${status}`,
  });

  res.json({ ...row, approvedAt: row.approvedAt?.toISOString() ?? null, createdAt: row.createdAt.toISOString() });
});

// ─── Advance Fee Payments ─────────────────────────────────────────────────────

function nextAdvanceNo(existing: string[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .filter((n) => n.startsWith(`ADV/${year}/`))
    .map((n) => parseInt(n.split("/")[2] ?? "0", 10));
  const max = nums.length ? Math.max(...nums) : 0;
  return `ADV/${year}/${String(max + 1).padStart(4, "0")}`;
}

router.get("/fee-advance-payments", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const studentId = req.query.studentId as string | undefined;
  const status = req.query.status as string | undefined;
  const conds = [eq(feeAdvancePaymentsTable.schoolId, ctx.schoolId!)];
  if (studentId) conds.push(eq(feeAdvancePaymentsTable.studentId, studentId));
  if (status) conds.push(eq(feeAdvancePaymentsTable.status, status));

  const rows = await db
    .select({
      id: feeAdvancePaymentsTable.id, schoolId: feeAdvancePaymentsTable.schoolId,
      studentId: feeAdvancePaymentsTable.studentId,
      referenceNo: feeAdvancePaymentsTable.referenceNo,
      amount: feeAdvancePaymentsTable.amount,
      adjustedAmount: feeAdvancePaymentsTable.adjustedAmount,
      method: feeAdvancePaymentsTable.method,
      description: feeAdvancePaymentsTable.description,
      receivedBy: feeAdvancePaymentsTable.receivedBy,
      status: feeAdvancePaymentsTable.status,
      createdAt: feeAdvancePaymentsTable.createdAt,
      studentFirst: studentsTable.firstName, studentLast: studentsTable.lastName,
      admissionNo: studentsTable.admissionNo, className: classesTable.name,
    })
    .from(feeAdvancePaymentsTable)
    .leftJoin(studentsTable, eq(studentsTable.id, feeAdvancePaymentsTable.studentId))
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(...conds))
    .orderBy(desc(feeAdvancePaymentsTable.createdAt));

  res.json(rows.map((r) => ({
    ...r,
    studentName: `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim(),
    createdAt: r.createdAt.toISOString(),
  })));
});

router.post("/fee-advance-payments", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId, amount, method, description, receivedBy } = req.body;
  if (!studentId || typeof amount !== "number") {
    res.status(400).json({ error: "studentId and amount required" }); return;
  }
  const existing = await db.select({ referenceNo: feeAdvancePaymentsTable.referenceNo })
    .from(feeAdvancePaymentsTable).where(eq(feeAdvancePaymentsTable.schoolId, ctx.schoolId!));
  const referenceNo = nextAdvanceNo(existing.map((e) => e.referenceNo));
  const [row] = await db.insert(feeAdvancePaymentsTable).values({
    schoolId: ctx.schoolId!, studentId, referenceNo, amount, method: method ?? "cash",
    description: description ?? null, receivedBy: receivedBy ?? null,
  }).returning();

  await db.insert(feeAuditLogsTable).values({
    schoolId: ctx.schoolId!, action: "advance_payment", entityType: "advance",
    entityId: row.id, performedBy: ctx.user?.name ?? "Unknown",
    description: `Advance payment ${referenceNo} of PKR ${amount.toLocaleString()} received`,
  });

  res.status(201).json({ ...row, createdAt: row.createdAt.toISOString() });
});

// ─── Fee Audit Logs ───────────────────────────────────────────────────────────

router.get("/fee-audit-logs", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const entityType = req.query.entityType as string | undefined;
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;

  const conds = [eq(feeAuditLogsTable.schoolId, ctx.schoolId!)];
  if (entityType) conds.push(eq(feeAuditLogsTable.entityType, entityType));

  const rows = await db
    .select()
    .from(feeAuditLogsTable)
    .where(and(...conds))
    .orderBy(desc(feeAuditLogsTable.createdAt))
    .limit(500);

  const filtered = rows.filter((r) => {
    if (from && r.createdAt.toISOString().slice(0, 10) < from) return false;
    if (to && r.createdAt.toISOString().slice(0, 10) > to) return false;
    return true;
  });

  res.json(filtered.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

// ─── Seed Demo Data ───────────────────────────────────────────────────────────
router.post("/fees/seed-demo", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  // Guard: if already have 10+ invoices, skip
  const existingInvoices = await db.select({ id: feeInvoicesTable.id }).from(feeInvoicesTable)
    .where(eq(feeInvoicesTable.schoolId, schoolId)).limit(10);
  if (existingInvoices.length >= 10) {
    res.json({ message: "Demo data already present", invoices: existingInvoices.length }); return;
  }

  // Fetch students & classes
  const students = await db.select({
    id: studentsTable.id, name: studentsTable.name, classId: studentsTable.classId, rollNo: studentsTable.rollNo
  }).from(studentsTable).where(eq(studentsTable.schoolId, schoolId)).limit(60);

  if (students.length === 0) {
    res.status(400).json({ error: "Please add students first before seeding fee demo data." }); return;
  }

  const classes = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable).where(eq(classesTable.schoolId, schoolId));

  // ── 1. Seed Fee Heads ──────────────────────────────────────────────────────
  const existingHeads = await db.select().from(feeHeadsTable).where(eq(feeHeadsTable.schoolId, schoolId));
  let heads = existingHeads;
  if (heads.length < 3) {
    const headDefs = [
      { name: "Tuition Fee",        category: "tuition",    feeType: "monthly",  isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Transport Fee",      category: "transport",  feeType: "monthly",  isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Library Fee",        category: "library",    feeType: "monthly",  isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Lab Fee",            category: "lab",        feeType: "monthly",  isRefundable: false, isSecurity: false, taxApplicable: true  },
      { name: "Sports Fee",         category: "sports",     feeType: "monthly",  isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Admission Fee",      category: "admission",  feeType: "one-time", isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Computer Fee",       category: "other",      feeType: "monthly",  isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Security Deposit",   category: "security",   feeType: "one-time", isRefundable: true,  isSecurity: true,  taxApplicable: false },
      { name: "Exam Fee",           category: "exam",       feeType: "annual",   isRefundable: false, isSecurity: false, taxApplicable: false },
      { name: "Development Fund",   category: "other",      feeType: "annual",   isRefundable: false, isSecurity: false, taxApplicable: false },
    ];
    await db.insert(feeHeadsTable).values(headDefs.map((h) => ({ ...h, schoolId, isActive: true })));
    heads = await db.select().from(feeHeadsTable).where(eq(feeHeadsTable.schoolId, schoolId));
  }

  const tuitionHead  = heads.find((h) => h.name === "Tuition Fee")   || heads[0];
  const transportHead = heads.find((h) => h.name === "Transport Fee") || heads[1] || heads[0];
  const libraryHead  = heads.find((h) => h.name === "Library Fee")   || heads[2] || heads[0];
  const labHead      = heads.find((h) => h.name === "Lab Fee")       || heads[3] || heads[0];
  const admissionHead = heads.find((h) => h.name === "Admission Fee") || heads[5] || heads[0];
  const secHead      = heads.find((h) => h.isSecurity)               || heads[7] || heads[0];

  // ── 2. Fee structures per class ────────────────────────────────────────────
  const existingStructures = await db.select({ id: feeStructuresTable.id }).from(feeStructuresTable)
    .where(eq(feeStructuresTable.schoolId, schoolId));

  const classAmounts: Record<string, number> = {};
  if (existingStructures.length === 0 && classes.length > 0) {
    const structRows: typeof feeStructuresTable.$inferInsert[] = [];
    for (const cls of classes) {
      const base = 3000 + Math.floor(Math.random() * 2000);
      classAmounts[cls.id] = base;
      structRows.push(
        { schoolId, name: `${cls.name} - Tuition`, classId: cls.id, feeHeadId: tuitionHead.id, amount: base, dueDate: null },
        { schoolId, name: `${cls.name} - Transport`, classId: cls.id, feeHeadId: transportHead.id, amount: 800, dueDate: null },
        { schoolId, name: `${cls.name} - Library`, classId: cls.id, feeHeadId: libraryHead.id, amount: 300, dueDate: null },
      );
    }
    if (structRows.length > 0) await db.insert(feeStructuresTable).values(structRows);
  }

  // ── 3. Generate invoices for last 6 months ─────────────────────────────────
  const now = new Date();
  const MONTHS: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    MONTHS.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const STATUSES = ["paid", "paid", "paid", "partial", "unpaid", "overdue"] as const;
  const AMOUNTS_BY_HEAD = {
    tuition: [3000, 3500, 4000, 4500, 5000, 5500],
    transport: [800, 800, 1000, 1000, 1200, 1200],
    library: [300, 300, 300, 500, 500, 500],
    lab: [600, 600, 600, 800, 800, 800],
  };

  const invoiceRows: typeof feeInvoicesTable.$inferInsert[] = [];
  const paymentRows: typeof feePaymentsTable.$inferInsert[] = [];
  const receiptRows: typeof feeReceiptsTable.$inferInsert[] = [];
  const concessionRows: typeof feeConcessionsTable.$inferInsert[] = [];
  const advanceRows: typeof feeAdvancePaymentsTable.$inferInsert[] = [];

  const METHODS = ["cash", "bank", "jazzcash", "easypaisa"] as const;
  let receiptCounter = 1001;

  // Build invoice list
  for (const student of students) {
    const classIdx = classes.findIndex((c) => c.id === student.classId);
    const headAmounts = [
      { head: tuitionHead, amounts: AMOUNTS_BY_HEAD.tuition, desc: "Tuition Fee" },
      { head: transportHead, amounts: AMOUNTS_BY_HEAD.transport, desc: "Transport Fee" },
      { head: libraryHead, amounts: AMOUNTS_BY_HEAD.library, desc: "Library Fee" },
    ];

    for (let mi = 0; mi < MONTHS.length; mi++) {
      const month = MONTHS[mi];
      const status = STATUSES[Math.floor(Math.random() * STATUSES.length)];
      const method = METHODS[Math.floor(Math.random() * METHODS.length)];
      const dueDay = new Date(parseInt(month.slice(0, 4)), parseInt(month.slice(5)) - 1, 10);
      const dueDateStr = dueDay.toISOString().slice(0, 10);

      for (const { head, amounts, desc } of headAmounts) {
        const amt = amounts[Math.min(classIdx >= 0 ? classIdx : 0, amounts.length - 1)];
        let amountPaid = 0;
        let fineAmount = 0;
        const isPastDue = dueDay < now;

        if (status === "paid") {
          amountPaid = amt;
        } else if (status === "partial") {
          amountPaid = Math.round(amt * 0.5);
          fineAmount = mi < 3 ? 100 : 0;
        } else if (status === "overdue" && isPastDue) {
          fineAmount = 200;
        }

        const finalStatus = status === "overdue" && !isPastDue ? "unpaid" : status;
        const paidAt = (finalStatus === "paid" || finalStatus === "partial")
          ? new Date(parseInt(month.slice(0, 4)), parseInt(month.slice(5)) - 1, 12 + Math.floor(Math.random() * 15))
          : null;

        invoiceRows.push({
          schoolId, studentId: student.id, feeHeadId: head.id, month,
          description: `${desc} - ${month}`,
          amount: amt, amountPaid, fineAmount, concessionAmount: 0,
          status: finalStatus, dueDate: dueDateStr,
          paidAt: paidAt ?? undefined,
        });
      }
    }
  }

  // Insert invoices in batches
  const BATCH = 100;
  const insertedInvoices: { id: string; studentId: string; amount: number; amountPaid: number; status: string }[] = [];
  for (let i = 0; i < invoiceRows.length; i += BATCH) {
    const batch = invoiceRows.slice(i, i + BATCH);
    const result = await db.insert(feeInvoicesTable).values(batch).returning({
      id: feeInvoicesTable.id,
      studentId: feeInvoicesTable.studentId,
      amount: feeInvoicesTable.amount,
      amountPaid: feeInvoicesTable.amountPaid,
      status: feeInvoicesTable.status,
    });
    insertedInvoices.push(...result);
  }

  // ── 4. Payments & Receipts for paid/partial invoices ──────────────────────
  const paidInvoices = insertedInvoices.filter((inv) => inv.amountPaid > 0);
  // Group by student to create receipts
  const byStudent: Record<string, typeof paidInvoices> = {};
  for (const inv of paidInvoices) {
    if (!byStudent[inv.studentId]) byStudent[inv.studentId] = [];
    byStudent[inv.studentId].push(inv);
  }

  for (const [studentId, invs] of Object.entries(byStudent)) {
    // Create one payment per invoice
    for (const inv of invs) {
      const method = METHODS[Math.floor(Math.random() * METHODS.length)];
      paymentRows.push({
        schoolId, invoiceId: inv.id, studentId,
        amount: inv.amountPaid, method,
        reference: method === "jazzcash" || method === "easypaisa"
          ? `TX${Math.floor(Math.random() * 9000000 + 1000000)}`
          : undefined,
        receivedBy: "Admin", note: null,
      });
    }
    // Create one receipt per student (monthly batch)
    const totalPaid = invs.reduce((s, i) => s + i.amountPaid, 0);
    const method = METHODS[Math.floor(Math.random() * METHODS.length)];
    receiptRows.push({
      schoolId, studentId,
      receiptNo: `RCP-${receiptCounter++}`,
      invoiceIds: invs.map((i) => i.id),
      totalAmount: totalPaid, method,
      receivedBy: "Admin",
      notes: null, printCount: 0,
    });
  }

  if (paymentRows.length > 0) {
    for (let i = 0; i < paymentRows.length; i += BATCH) {
      await db.insert(feePaymentsTable).values(paymentRows.slice(i, i + BATCH));
    }
  }
  if (receiptRows.length > 0) {
    for (let i = 0; i < receiptRows.length; i += BATCH) {
      await db.insert(feeReceiptsTable).values(receiptRows.slice(i, i + BATCH));
    }
  }

  // ── 5. A few concessions ───────────────────────────────────────────────────
  const sampleStudents = students.slice(0, Math.min(5, students.length));
  const concessionInvoices = insertedInvoices
    .filter((i) => i.status === "unpaid" || i.status === "partial")
    .slice(0, 5);
  for (let ci = 0; ci < Math.min(sampleStudents.length, concessionInvoices.length); ci++) {
    const inv = concessionInvoices[ci];
    concessionRows.push({
      schoolId, studentId: sampleStudents[ci].id, invoiceId: inv.id,
      type: ci % 2 === 0 ? "fixed" : "percentage",
      amount: ci % 2 === 0 ? 500 : 10,
      reason: ["Sibling discount", "Need-based scholarship", "Merit concession", "Staff child", "Hardship waiver"][ci] ?? "Discount",
    });
  }
  if (concessionRows.length > 0) await db.insert(feeConcessionsTable).values(concessionRows);

  // ── 6. Advance payments (security deposits) ────────────────────────────────
  for (let ai = 0; ai < Math.min(8, students.length); ai++) {
    advanceRows.push({
      schoolId, studentId: students[ai].id,
      referenceNo: `ADV-${2000 + ai}`,
      amount: 5000,
      adjustedAmount: ai < 3 ? 2000 : 0,
      method: METHODS[ai % METHODS.length],
      description: "Security deposit on admission",
      receivedBy: "Admin",
      status: ai < 3 ? "partial" : "available",
    });
  }
  if (advanceRows.length > 0) await db.insert(feeAdvancePaymentsTable).values(advanceRows);

  // ── 7. Admission fee invoices (one-time) ───────────────────────────────────
  const admissionInvoices: typeof feeInvoicesTable.$inferInsert[] = students.slice(0, Math.min(10, students.length)).map((s) => ({
    schoolId, studentId: s.id, feeHeadId: admissionHead.id,
    month: MONTHS[0],
    description: "Admission Fee (One-time)",
    amount: 2000, amountPaid: 2000, fineAmount: 0, concessionAmount: 0,
    status: "paid",
    dueDate: MONTHS[0] + "-05",
    paidAt: new Date(parseInt(MONTHS[0].slice(0, 4)), parseInt(MONTHS[0].slice(5)) - 1, 6),
  }));
  if (admissionInvoices.length > 0) await db.insert(feeInvoicesTable).values(admissionInvoices);

  // ── 8. Audit log ──────────────────────────────────────────────────────────
  await db.insert(feeAuditLogsTable).values({
    schoolId, action: "seed_demo", entityType: "system", entityId: null,
    performedBy: ctx.userId ?? "system",
    description: `Demo fee data seeded: ${insertedInvoices.length} invoices, ${receiptRows.length} receipts, ${advanceRows.length} advance payments, ${concessionRows.length} concessions`,
    meta: JSON.stringify({ invoiceCount: insertedInvoices.length, months: MONTHS }),
  });

  res.json({
    message: "Fee demo data seeded successfully",
    feeHeads: heads.length,
    invoices: insertedInvoices.length + admissionInvoices.length,
    receipts: receiptRows.length,
    payments: paymentRows.length,
    concessions: concessionRows.length,
    advancePayments: advanceRows.length,
  });
});

export default router;
