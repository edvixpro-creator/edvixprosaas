import { Router, type IRouter } from "express";
import { eq, and, desc, asc } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  staffAssessmentCyclesTable,
  staffAssessmentCriteriaTable,
  staffAssessmentsTable,
  staffAssessmentScoresTable,
  staffCertSettingsTable,
  staffTable,
} from "@workspace/db";
import { requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();

// ─── Cycles ───────────────────────────────────────────────────────────────────

router.get("/staff-assessment/cycles", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const rows = await db.select().from(staffAssessmentCyclesTable)
    .where(eq(staffAssessmentCyclesTable.schoolId, schoolId!))
    .orderBy(desc(staffAssessmentCyclesTable.createdAt));
  res.json(rows);
});

router.post("/staff-assessment/cycles", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    name:        z.string().min(1),
    type:        z.string().default("annual"),
    startDate:   z.string(),
    endDate:     z.string(),
    description: z.string().optional(),
    status:      z.string().default("draft"),
  }).parse(req.body);
  const [row] = await db.insert(staffAssessmentCyclesTable)
    .values({ schoolId: schoolId!, ...body })
    .returning();
  res.json(row);
});

router.put("/staff-assessment/cycles/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    name:        z.string().min(1).optional(),
    type:        z.string().optional(),
    startDate:   z.string().optional(),
    endDate:     z.string().optional(),
    description: z.string().optional(),
    status:      z.string().optional(),
  }).parse(req.body);
  const [row] = await db.update(staffAssessmentCyclesTable)
    .set({ ...body, updatedAt: new Date() })
    .where(and(eq(staffAssessmentCyclesTable.id, req.params.id), eq(staffAssessmentCyclesTable.schoolId, schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/staff-assessment/cycles/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  await db.delete(staffAssessmentCyclesTable)
    .where(and(eq(staffAssessmentCyclesTable.id, req.params.id), eq(staffAssessmentCyclesTable.schoolId, schoolId!)));
  res.json({ ok: true });
});

// ─── Criteria ─────────────────────────────────────────────────────────────────

router.get("/staff-assessment/cycles/:cycleId/criteria", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const rows = await db.select().from(staffAssessmentCriteriaTable)
    .where(and(
      eq(staffAssessmentCriteriaTable.cycleId, req.params.cycleId),
      eq(staffAssessmentCriteriaTable.schoolId, schoolId!),
    ))
    .orderBy(asc(staffAssessmentCriteriaTable.createdAt));
  res.json(rows);
});

router.post("/staff-assessment/cycles/:cycleId/criteria", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    name:        z.string().min(1),
    category:    z.string().default("general"),
    weightage:   z.number().int().min(1).default(10),
    maxScore:    z.number().int().min(1).default(10),
    description: z.string().optional(),
  }).parse(req.body);
  const [row] = await db.insert(staffAssessmentCriteriaTable)
    .values({ schoolId: schoolId!, cycleId: req.params.cycleId, ...body })
    .returning();
  res.json(row);
});

router.put("/staff-assessment/criteria/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    name:        z.string().min(1).optional(),
    category:    z.string().optional(),
    weightage:   z.number().int().min(1).optional(),
    maxScore:    z.number().int().min(1).optional(),
    description: z.string().optional(),
  }).parse(req.body);
  const [row] = await db.update(staffAssessmentCriteriaTable)
    .set(body)
    .where(and(eq(staffAssessmentCriteriaTable.id, req.params.id), eq(staffAssessmentCriteriaTable.schoolId, schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/staff-assessment/criteria/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  await db.delete(staffAssessmentCriteriaTable)
    .where(and(eq(staffAssessmentCriteriaTable.id, req.params.id), eq(staffAssessmentCriteriaTable.schoolId, schoolId!)));
  res.json({ ok: true });
});

// ─── Assessments ──────────────────────────────────────────────────────────────

router.get("/staff-assessment/assessments", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const rows = await db.select().from(staffAssessmentsTable)
    .where(eq(staffAssessmentsTable.schoolId, schoolId!))
    .orderBy(desc(staffAssessmentsTable.createdAt));
  res.json(rows);
});

router.post("/staff-assessment/assessments", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    cycleId:      z.string().uuid(),
    staffId:      z.string().uuid(),
    assessorType: z.string().default("principal"),
    notes:        z.string().optional(),
  }).parse(req.body);
  const [row] = await db.insert(staffAssessmentsTable)
    .values({ schoolId: schoolId!, ...body, status: "pending" })
    .returning();
  res.json(row);
});

router.get("/staff-assessment/assessments/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const [assessment] = await db.select().from(staffAssessmentsTable)
    .where(and(eq(staffAssessmentsTable.id, req.params.id), eq(staffAssessmentsTable.schoolId, schoolId!)));
  if (!assessment) { res.status(404).json({ error: "Not found" }); return; }
  const scores = await db.select().from(staffAssessmentScoresTable)
    .where(eq(staffAssessmentScoresTable.assessmentId, req.params.id));
  const criteria = await db.select().from(staffAssessmentCriteriaTable)
    .where(eq(staffAssessmentCriteriaTable.cycleId, assessment.cycleId));
  res.json({ ...assessment, scores, criteria });
});

router.put("/staff-assessment/assessments/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    status:   z.string().optional(),
    notes:    z.string().optional(),
    aiRemarks: z.string().optional(),
  }).parse(req.body);
  const [row] = await db.update(staffAssessmentsTable)
    .set({ ...body, updatedAt: new Date() })
    .where(and(eq(staffAssessmentsTable.id, req.params.id), eq(staffAssessmentsTable.schoolId, schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/staff-assessment/assessments/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  await db.delete(staffAssessmentScoresTable).where(eq(staffAssessmentScoresTable.assessmentId, req.params.id));
  await db.delete(staffAssessmentsTable)
    .where(and(eq(staffAssessmentsTable.id, req.params.id), eq(staffAssessmentsTable.schoolId, schoolId!)));
  res.json({ ok: true });
});

// ─── Scores (bulk save) ────────────────────────────────────────────────────────

router.post("/staff-assessment/assessments/:id/scores", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const [assessment] = await db.select().from(staffAssessmentsTable)
    .where(and(eq(staffAssessmentsTable.id, req.params.id), eq(staffAssessmentsTable.schoolId, schoolId!)));
  if (!assessment) { res.status(404).json({ error: "Not found" }); return; }

  const body = z.object({
    scores: z.array(z.object({ criterionId: z.string().uuid(), score: z.number().min(0), remarks: z.string().optional() })),
  }).parse(req.body);

  await db.delete(staffAssessmentScoresTable).where(eq(staffAssessmentScoresTable.assessmentId, req.params.id));
  if (body.scores.length > 0) {
    await db.insert(staffAssessmentScoresTable).values(
      body.scores.map(s => ({ assessmentId: req.params.id, criterionId: s.criterionId, score: s.score, remarks: s.remarks ?? null }))
    );
  }

  const criteria = await db.select().from(staffAssessmentCriteriaTable)
    .where(eq(staffAssessmentCriteriaTable.cycleId, assessment.cycleId));

  let weightedSum = 0, totalWeight = 0, totalMaxScore = 0, totalScore = 0;
  for (const c of criteria) {
    const scoreEntry = body.scores.find(s => s.criterionId === c.id);
    const score = scoreEntry?.score ?? 0;
    weightedSum  += (score / c.maxScore) * c.weightage;
    totalWeight  += c.weightage;
    totalMaxScore += c.maxScore;
    totalScore   += score;
  }
  const overallPercent = totalWeight > 0 ? (weightedSum / totalWeight) * 100 : 0;
  const overallScore   = totalScore;
  const grade = overallPercent >= 90 ? "A+" : overallPercent >= 80 ? "A" : overallPercent >= 70 ? "B+" : overallPercent >= 60 ? "B" : overallPercent >= 50 ? "C" : "D";

  const [updated] = await db.update(staffAssessmentsTable)
    .set({ overallScore, overallPercent, overallGrade: grade, status: "completed", updatedAt: new Date() })
    .where(eq(staffAssessmentsTable.id, req.params.id))
    .returning();
  res.json(updated);
});

// ─── AI Remarks ────────────────────────────────────────────────────────────────

router.post("/staff-assessment/assessments/:id/ai-remarks", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const [assessment] = await db.select().from(staffAssessmentsTable)
    .where(and(eq(staffAssessmentsTable.id, req.params.id), eq(staffAssessmentsTable.schoolId, schoolId!)));
  if (!assessment) { res.status(404).json({ error: "Not found" }); return; }

  const scores = await db.select().from(staffAssessmentScoresTable)
    .where(eq(staffAssessmentScoresTable.assessmentId, req.params.id));
  const criteria = await db.select().from(staffAssessmentCriteriaTable)
    .where(eq(staffAssessmentCriteriaTable.cycleId, assessment.cycleId));
  const [staffMember] = await db.select({ firstName: staffTable.firstName, lastName: staffTable.lastName, designation: staffTable.designation })
    .from(staffTable).where(eq(staffTable.id, assessment.staffId));

  const name = staffMember ? `${staffMember.firstName} ${staffMember.lastName}` : "Staff Member";
  const pct  = assessment.overallPercent?.toFixed(1) ?? "0";
  const grade = assessment.overallGrade ?? "N/A";

  const strengths: string[] = [];
  const improvements: string[] = [];
  for (const c of criteria) {
    const s = scores.find(sc => sc.criterionId === c.id);
    const pctScore = s ? (s.score / c.maxScore) * 100 : 0;
    if (pctScore >= 80) strengths.push(c.name);
    else if (pctScore < 60) improvements.push(c.name);
  }

  const gradeText = grade === "A+" ? "outstanding" : grade === "A" ? "excellent" : grade === "B+" ? "very good" : grade === "B" ? "good" : grade === "C" ? "satisfactory" : "needs improvement";

  const remarks = [
    `${name} has demonstrated ${gradeText} performance in this assessment cycle with an overall score of ${pct}% (Grade: ${grade}).`,
    strengths.length > 0
      ? `Notable strengths include: ${strengths.join(", ")}.`
      : "",
    improvements.length > 0
      ? `Areas identified for professional development: ${improvements.join(", ")}.`
      : "All evaluation criteria were met at an acceptable standard.",
    pct >= "75"
      ? `${name} has shown consistent commitment and is recommended for continued recognition.`
      : `A structured improvement plan is recommended to support ${name}'s professional growth.`,
    grade === "A+" || grade === "A"
      ? `Based on this performance, ${name} may be considered for promotion or salary increment review.`
      : "",
  ].filter(Boolean).join(" ");

  await db.update(staffAssessmentsTable)
    .set({ aiRemarks: remarks, updatedAt: new Date() })
    .where(eq(staffAssessmentsTable.id, req.params.id));

  res.json({ remarks });
});

// ─── Certificate Settings ─────────────────────────────────────────────────────

router.get("/staff-assessment/cert-settings", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const [row] = await db.select().from(staffCertSettingsTable).where(eq(staffCertSettingsTable.schoolId, schoolId!));
  if (!row) {
    res.json({ certTitle: "Certificate of Excellence", certBody: "This is to proudly certify that", signerName: "", signerDesignation: "Principal", backgroundImageBase64: null });
    return;
  }
  res.json(row);
});

router.put("/staff-assessment/cert-settings", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const body = z.object({
    certTitle:             z.string().min(1),
    certBody:              z.string(),
    signerName:            z.string(),
    signerDesignation:     z.string(),
    backgroundImageBase64: z.string().nullable().optional(),
  }).parse(req.body);

  const [existing] = await db.select({ id: staffCertSettingsTable.id }).from(staffCertSettingsTable).where(eq(staffCertSettingsTable.schoolId, schoolId!));
  if (existing) {
    const [row] = await db.update(staffCertSettingsTable)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(staffCertSettingsTable.schoolId, schoolId!))
      .returning();
    res.json(row);
  } else {
    const [row] = await db.insert(staffCertSettingsTable)
      .values({ schoolId: schoolId!, ...body })
      .returning();
    res.json(row);
  }
});

// ─── Analytics ────────────────────────────────────────────────────────────────

router.get("/staff-assessment/analytics", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const assessments = await db.select().from(staffAssessmentsTable)
    .where(eq(staffAssessmentsTable.schoolId, schoolId!));
  const cycles = await db.select().from(staffAssessmentCyclesTable)
    .where(eq(staffAssessmentCyclesTable.schoolId, schoolId!));

  const total      = assessments.length;
  const completed  = assessments.filter(a => a.status === "completed").length;
  const pending    = assessments.filter(a => a.status === "pending").length;
  const scores     = assessments.filter(a => a.overallPercent != null).map(a => a.overallPercent!);
  const avgScore   = scores.length > 0 ? scores.reduce((s, v) => s + v, 0) / scores.length : 0;
  const topScore   = scores.length > 0 ? Math.max(...scores) : 0;

  const gradeDistribution = ["A+","A","B+","B","C","D"].map(g => ({
    grade: g,
    count: assessments.filter(a => a.overallGrade === g).length,
  }));

  res.json({ total, completed, pending, avgScore, topScore, gradeDistribution, cycleCount: cycles.length });
});

export default router;
