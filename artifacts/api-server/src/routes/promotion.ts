import { Router, type IRouter } from "express";
import { eq, and, inArray, sql, desc } from "drizzle-orm";
import {
  db,
  studentsTable,
  classesTable,
  studentPromotionsTable,
  studentPromotionItemsTable,
  studentHistoryTable,
} from "@workspace/db";
import { getCtx, requireSchool } from "../lib/auth";

const router: IRouter = Router();
router.use(requireSchool);

// ── GET /promotion/classes – classes for the active school ───────────────────
router.get("/promotion/classes", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classes = await db
    .select()
    .from(classesTable)
    .where(eq(classesTable.schoolId, ctx.schoolId))
    .orderBy(classesTable.sequence, classesTable.name);

  // Attach student counts
  const counts = await db
    .select({
      classId: studentsTable.classId,
      cnt: sql<number>`count(*)::int`,
    })
    .from(studentsTable)
    .where(and(eq(studentsTable.schoolId, ctx.schoolId), eq(studentsTable.status, "active")))
    .groupBy(studentsTable.classId);

  const countMap = Object.fromEntries(counts.map((c) => [c.classId, c.cnt]));
  res.json(classes.map((c) => ({ ...c, studentCount: countMap[c.id] ?? 0 })));
});

// ── GET /promotion/students?classId=&search= ────────────────────────────────
router.get("/promotion/students", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { classId, search } = req.query as Record<string, string>;

  const conditions = [
    eq(studentsTable.schoolId, ctx.schoolId),
    eq(studentsTable.status, "active"),
  ];
  if (classId) conditions.push(eq(studentsTable.classId, classId));

  let students = await db
    .select()
    .from(studentsTable)
    .where(and(...conditions))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.firstName, studentsTable.lastName);

  if (search) {
    const q = search.toLowerCase();
    students = students.filter(
      (s) =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q),
    );
  }
  res.json(students);
});

// ── GET /promotion/history ───────────────────────────────────────────────────
router.get("/promotion/history", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const promotions = await db
    .select()
    .from(studentPromotionsTable)
    .where(eq(studentPromotionsTable.schoolId, ctx.schoolId))
    .orderBy(desc(studentPromotionsTable.createdAt));

  // Attach class names
  const classIds = [...new Set([
    ...promotions.map((p) => p.fromClassId),
    ...promotions.map((p) => p.toClassId),
  ])];
  const classes = classIds.length
    ? await db.select().from(classesTable).where(inArray(classesTable.id, classIds))
    : [];
  const classMap = Object.fromEntries(classes.map((c) => [c.id, c]));

  res.json(
    promotions.map((p) => ({
      ...p,
      fromClass: classMap[p.fromClassId] ?? null,
      toClass: classMap[p.toClassId] ?? null,
    })),
  );
});

// ── GET /promotion/history/:id/items ────────────────────────────────────────
router.get("/promotion/history/:id/items", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const items = await db
    .select()
    .from(studentPromotionItemsTable)
    .where(
      and(
        eq(studentPromotionItemsTable.promotionId, req.params.id),
        eq(studentPromotionItemsTable.schoolId, ctx.schoolId),
      ),
    );

  // Attach student info
  const studentIds = [...new Set(items.map((i) => i.studentId))];
  const students = studentIds.length
    ? await db.select().from(studentsTable).where(inArray(studentsTable.id, studentIds))
    : [];
  const stuMap = Object.fromEntries(students.map((s) => [s.id, s]));

  res.json(items.map((i) => ({ ...i, student: stuMap[i.studentId] ?? null })));
});

// ── GET /promotion/stats ─────────────────────────────────────────────────────
router.get("/promotion/stats", async (req, res): Promise<void> => {
  const ctx = getCtx(req);

  const [totalActive] = await db
    .select({ cnt: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(and(eq(studentsTable.schoolId, ctx.schoolId), eq(studentsTable.status, "active")));

  const [batchCount] = await db
    .select({ cnt: sql<number>`count(*)::int` })
    .from(studentPromotionsTable)
    .where(eq(studentPromotionsTable.schoolId, ctx.schoolId));

  const totals = await db
    .select({
      totalPromoted: sql<number>`sum(promoted_count)::int`,
      totalFailed: sql<number>`sum(failed_count)::int`,
    })
    .from(studentPromotionsTable)
    .where(eq(studentPromotionsTable.schoolId, ctx.schoolId));

  res.json({
    totalActive: totalActive.cnt,
    batchCount: batchCount.cnt,
    totalPromoted: totals[0]?.totalPromoted ?? 0,
    totalFailed: totals[0]?.totalFailed ?? 0,
  });
});

// ── POST /promotion/execute ──────────────────────────────────────────────────
router.post("/promotion/execute", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { fromAcademicYear, toAcademicYear, fromClassId, toClassId, notes, students } = req.body as {
    fromAcademicYear: string;
    toAcademicYear: string;
    fromClassId: string;
    toClassId: string;
    notes?: string;
    students: Array<{
      studentId: string;
      promotionStatus: string;
      rollNo?: string;
      remarks?: string;
    }>;
  };

  if (!fromClassId || !toClassId || !students?.length) {
    res.status(400).json({ error: "fromClassId, toClassId and students are required" });
    return;
  }

  const promotedStudents = students.filter((s) => s.promotionStatus === "promoted");
  const failedStudents   = students.filter((s) => s.promotionStatus !== "promoted");

  // Create batch record
  const [batch] = await db
    .insert(studentPromotionsTable)
    .values({
      schoolId: ctx.schoolId,
      fromAcademicYear: fromAcademicYear ?? "",
      toAcademicYear: toAcademicYear ?? "",
      fromClassId,
      toClassId,
      notes: notes ?? null,
      promotedBy: ctx.user?.email ?? null,
      totalStudents: students.length,
      promotedCount: promotedStudents.length,
      failedCount: failedStudents.length,
    })
    .returning();

  // Insert items
  if (students.length) {
    await db.insert(studentPromotionItemsTable).values(
      students.map((s) => ({
        promotionId: batch.id,
        schoolId: ctx.schoolId,
        studentId: s.studentId,
        fromClassId,
        toClassId: ["promoted", "conditional"].includes(s.promotionStatus) ? toClassId : null,
        promotionStatus: s.promotionStatus,
        rollNo: s.rollNo ?? null,
        remarks: s.remarks ?? null,
      })),
    );
  }

  // Update classId for promoted/conditional students
  if (promotedStudents.length) {
    const ids = promotedStudents.map((s) => s.studentId);
    await db
      .update(studentsTable)
      .set({ classId: toClassId })
      .where(and(eq(studentsTable.schoolId, ctx.schoolId), inArray(studentsTable.id, ids)));
  }

  // Update status for left/transfer-out/withdrawn students
  const leftIds = students.filter((s) => ["left_school", "transfer_out"].includes(s.promotionStatus)).map((s) => s.studentId);
  if (leftIds.length) {
    await db
      .update(studentsTable)
      .set({ status: "withdrawn", withdrawnAt: new Date() })
      .where(and(eq(studentsTable.schoolId, ctx.schoolId), inArray(studentsTable.id, leftIds)));
  }

  // Write history
  if (students.length) {
    await db.insert(studentHistoryTable).values(
      students.map((s) => ({
        schoolId: ctx.schoolId,
        studentId: s.studentId,
        category: "academic",
        description: `Promotion: ${s.promotionStatus} — batch ${batch.id.slice(0, 8)}`,
      })),
    );
  }

  res.status(201).json({ batch, promoted: promotedStudents.length, failed: failedStudents.length });
});

export default router;
