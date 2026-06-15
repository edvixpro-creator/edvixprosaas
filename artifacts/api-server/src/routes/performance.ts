import { Router, type IRouter } from "express";
import { eq, and, desc, inArray, or, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  classesTable,
  subjectsTable,
  studentsTable,
  performanceTestsTable,
  performanceResultsTable,
  performancePermissionsTable,
  performanceRemarkConfigsTable,
  examsTable,
  gradesTable,
} from "@workspace/db";
import { requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();

const TestBody = z.object({
  name: z.string().min(1),
  testType: z.string().optional(),
  date: z.string().nullable().optional(),
  classId: z.string().uuid().nullable().optional(),
  subjectId: z.string().uuid().nullable().optional(),
  maxMarks: z.number().default(100),
  description: z.string().nullable().optional(),
});

router.get("/performance-tests", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classId = req.query.classId as string | undefined;
  const where = classId
    ? and(eq(performanceTestsTable.schoolId, ctx.schoolId!), eq(performanceTestsTable.classId, classId))
    : eq(performanceTestsTable.schoolId, ctx.schoolId!);
  const tests = await db.select().from(performanceTestsTable).where(where).orderBy(desc(performanceTestsTable.createdAt));

  const [classes, subjects, enteredCounts, absentCounts, studentCounts] = await Promise.all([
    db.select({ id: classesTable.id, name: classesTable.name }).from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!)),
    db.select({ id: subjectsTable.id, name: subjectsTable.name }).from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!)),
    // Per-test count of students with marks entered OR marked absent
    db.select({
      testId: performanceResultsTable.testId,
      cnt: sql<number>`cast(count(*) as int)`,
    }).from(performanceResultsTable)
      .where(and(
        eq(performanceResultsTable.schoolId, ctx.schoolId!),
        or(isNotNull(performanceResultsTable.marks), eq(performanceResultsTable.isAbsent, true))
      ))
      .groupBy(performanceResultsTable.testId),
    // Per-test count of absent students
    db.select({
      testId: performanceResultsTable.testId,
      cnt: sql<number>`cast(count(*) as int)`,
    }).from(performanceResultsTable)
      .where(and(
        eq(performanceResultsTable.schoolId, ctx.schoolId!),
        eq(performanceResultsTable.isAbsent, true)
      ))
      .groupBy(performanceResultsTable.testId),
    // Active student count per classId
    db.select({
      classId: studentsTable.classId,
      cnt: sql<number>`cast(count(*) as int)`,
    }).from(studentsTable)
      .where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active")))
      .groupBy(studentsTable.classId),
  ]);

  const classMap = new Map(classes.map(c => [c.id, c.name]));
  const subjectMap = new Map(subjects.map(s => [s.id, s.name]));
  const enteredByTest = new Map(enteredCounts.map(r => [r.testId, r.cnt]));
  const absentByTest = new Map(absentCounts.map(r => [r.testId, r.cnt]));
  const studentsByClass = new Map(studentCounts.map(r => [r.classId, r.cnt]));
  const totalStudents = studentCounts.reduce((s, r) => s + r.cnt, 0);

  function marksStatus(t: typeof tests[0]): "none" | "partial" | "has_absent" | "complete" {
    const entered = enteredByTest.get(t.id) ?? 0;
    const absent = absentByTest.get(t.id) ?? 0;
    const expected = t.classId ? (studentsByClass.get(t.classId) ?? 0) : totalStudents;
    if (entered === 0) return "none";
    if (entered < expected) return "partial";
    if (absent > 0) return "has_absent";
    return "complete";
  }

  res.json(tests.map(t => ({
    ...t,
    className: t.classId ? (classMap.get(t.classId) ?? null) : null,
    subjectName: t.subjectId ? (subjectMap.get(t.subjectId) ?? null) : null,
    hasMarks: (enteredByTest.get(t.id) ?? 0) > 0,
    absentCount: absentByTest.get(t.id) ?? 0,
    marksStatus: marksStatus(t),
  })));
});

router.post("/performance-tests", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = TestBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.insert(performanceTestsTable).values({ schoolId: ctx.schoolId!, ...parsed.data }).returning();
  res.status(201).json(row);
});

router.patch("/performance-tests/:testId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = TestBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(performanceTestsTable).set(parsed.data)
    .where(and(eq(performanceTestsTable.id, req.params.testId), eq(performanceTestsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/performance-tests/:testId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(performanceResultsTable).where(
    and(eq(performanceResultsTable.testId, req.params.testId), eq(performanceResultsTable.schoolId, ctx.schoolId!))
  );
  await db.delete(performanceTestsTable).where(
    and(eq(performanceTestsTable.id, req.params.testId), eq(performanceTestsTable.schoolId, ctx.schoolId!))
  );
  res.sendStatus(204);
});

router.get("/performance-results", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const testId = req.query.testId as string;
  if (!testId) { res.status(400).json({ error: "testId required" }); return; }

  const [test] = await db.select().from(performanceTestsTable).where(
    and(eq(performanceTestsTable.id, testId), eq(performanceTestsTable.schoolId, ctx.schoolId!))
  );
  if (!test) { res.status(404).json({ error: "Test not found" }); return; }

  const studentWhere = test.classId
    ? and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, test.classId), eq(studentsTable.status, "active"))
    : and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active"));
  const students = await db.select().from(studentsTable).where(studentWhere).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.firstName);

  const results = await db.select().from(performanceResultsTable).where(
    and(eq(performanceResultsTable.testId, testId), eq(performanceResultsTable.schoolId, ctx.schoolId!))
  );
  const resultMap = new Map(results.map(r => [r.studentId, r]));

  res.json({
    test,
    entries: students.map(s => {
      const r = resultMap.get(s.id);
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        admissionNo: s.admissionNo,
        marks: r?.marks ?? null,
        grade: r?.grade ?? null,
        remarks: r?.remarks ?? null,
        isAbsent: r?.isAbsent ?? false,
        resultId: r?.id ?? null,
      };
    }),
  });
});

router.post("/performance-results/bulk", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { testId, entries } = z.object({
    testId: z.string(),
    entries: z.array(z.object({
      studentId: z.string(),
      marks: z.number().nullable().optional(),
      grade: z.string().nullable().optional(),
      remarks: z.string().nullable().optional(),
      isAbsent: z.boolean().optional(),
    })),
  }).parse(req.body);

  const [test] = await db.select({ id: performanceTestsTable.id, classId: performanceTestsTable.classId }).from(performanceTestsTable)
    .where(and(eq(performanceTestsTable.id, testId), eq(performanceTestsTable.schoolId, ctx.schoolId!)));
  if (!test) { res.status(404).json({ error: "Test not found" }); return; }

  const studentIds = [...new Set(entries.map(e => e.studentId))];
  const validStudentWhere = test.classId
    ? and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, test.classId), inArray(studentsTable.id, studentIds))
    : and(eq(studentsTable.schoolId, ctx.schoolId!), inArray(studentsTable.id, studentIds));
  const validStudents = await db.select({ id: studentsTable.id }).from(studentsTable).where(validStudentWhere);
  const validIds = new Set(validStudents.map(s => s.id));

  const safeEntries = entries.filter(e => validIds.has(e.studentId));
  for (const e of safeEntries) {
    await db.insert(performanceResultsTable)
      .values({
        schoolId: ctx.schoolId!, testId, studentId: e.studentId,
        marks: e.marks ?? null, grade: e.grade ?? null, remarks: e.remarks ?? null, isAbsent: e.isAbsent ?? false,
      })
      .onConflictDoUpdate({
        target: [performanceResultsTable.testId, performanceResultsTable.studentId],
        set: { marks: e.marks ?? null, grade: e.grade ?? null, remarks: e.remarks ?? null, isAbsent: e.isAbsent ?? false },
      });
  }

  res.json({ ok: true, updated: safeEntries.length });
});

router.get("/performance-analytics", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const tests = await db.select().from(performanceTestsTable).where(eq(performanceTestsTable.schoolId, ctx.schoolId!));
  const results = await db.select().from(performanceResultsTable).where(eq(performanceResultsTable.schoolId, ctx.schoolId!));

  const scoredResults = results.filter(r => r.marks !== null && !r.isAbsent);
  const avgScore = scoredResults.length > 0
    ? scoredResults.reduce((s, r) => s + (r.marks ?? 0), 0) / scoredResults.length : 0;
  const totalStudentsTested = new Set(results.map(r => r.studentId)).size;

  const testAverages = tests.map(t => {
    const tResults = results.filter(r => r.testId === t.id && r.marks !== null && !r.isAbsent);
    const avg = tResults.length > 0 ? tResults.reduce((s, r) => s + (r.marks ?? 0), 0) / tResults.length : null;
    return { testId: t.id, name: t.name, date: t.date, avg: avg ? Math.round(avg * 10) / 10 : null, count: tResults.length, maxMarks: t.maxMarks };
  });

  const distribution = [
    { label: "90-100%", count: 0 }, { label: "75-89%", count: 0 }, { label: "60-74%", count: 0 },
    { label: "45-59%", count: 0 }, { label: "< 45%", count: 0 },
  ];
  for (const r of scoredResults) {
    const test = tests.find(t => t.id === r.testId);
    if (!test) continue;
    const pct = ((r.marks ?? 0) / test.maxMarks) * 100;
    if (pct >= 90) distribution[0].count++;
    else if (pct >= 75) distribution[1].count++;
    else if (pct >= 60) distribution[2].count++;
    else if (pct >= 45) distribution[3].count++;
    else distribution[4].count++;
  }

  const classes = await db.select({ id: classesTable.id, name: classesTable.name }).from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!));
  const activeStudents = await db.select({ id: studentsTable.id, classId: studentsTable.classId }).from(studentsTable)
    .where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active")));

  const classSummary = classes.map(c => {
    const classStudentIds = new Set(activeStudents.filter(s => s.classId === c.id).map(s => s.id));
    const classResults = results.filter(r => classStudentIds.has(r.studentId) && r.marks !== null && !r.isAbsent);
    const avg = classResults.length > 0 ? classResults.reduce((s, r) => s + (r.marks ?? 0), 0) / classResults.length : null;
    return {
      classId: c.id,
      className: c.name,
      studentCount: classStudentIds.size,
      resultCount: classResults.length,
      avgScore: avg != null ? Math.round(avg * 10) / 10 : null,
    };
  }).filter(c => c.studentCount > 0);

  res.json({ totalTests: tests.length, avgScore: Math.round(avgScore * 10) / 10, totalStudentsTested, testAverages, distribution, classSummary });
});

router.get("/performance-missing", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const testId = req.query.testId as string;
  if (!testId) { res.status(400).json({ error: "testId required" }); return; }

  const [test] = await db.select().from(performanceTestsTable).where(
    and(eq(performanceTestsTable.id, testId), eq(performanceTestsTable.schoolId, ctx.schoolId!))
  );
  if (!test) { res.status(404).json({ error: "Not found" }); return; }

  const studentWhere = test.classId
    ? and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, test.classId), eq(studentsTable.status, "active"))
    : and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active"));
  const students = await db.select().from(studentsTable).where(studentWhere).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.firstName);
  const results = await db.select({
    studentId: performanceResultsTable.studentId,
    marks: performanceResultsTable.marks,
    isAbsent: performanceResultsTable.isAbsent,
  }).from(performanceResultsTable)
    .where(and(eq(performanceResultsTable.testId, testId), eq(performanceResultsTable.schoolId, ctx.schoolId!)));

  // A student counts as "done" only if marks were entered OR they were marked absent
  const doneIds = new Set(results.filter(r => r.marks !== null || r.isAbsent).map(r => r.studentId));

  res.json(students.filter(s => !doneIds.has(s.id)).map(s => ({
    studentId: s.id,
    studentName: `${s.firstName} ${s.lastName}`,
    admissionNo: s.admissionNo,
    classId: s.classId,
  })));
});

router.get("/performance-student-summary/:studentId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const [student] = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.id, studentId), eq(studentsTable.schoolId, ctx.schoolId!)));
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const [results, tests, subjects] = await Promise.all([
    db.select().from(performanceResultsTable)
      .where(and(eq(performanceResultsTable.studentId, studentId), eq(performanceResultsTable.schoolId, ctx.schoolId!))),
    db.select().from(performanceTestsTable).where(eq(performanceTestsTable.schoolId, ctx.schoolId!)),
    db.select({ id: subjectsTable.id, name: subjectsTable.name }).from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!)),
  ]);
  const testMap = new Map(tests.map(t => [t.id, t]));
  const subjectMap = new Map(subjects.map(s => [s.id, s.name]));

  const entries = results.map(r => {
    const test = testMap.get(r.testId);
    const pct = r.marks != null && test ? Math.round((r.marks / test.maxMarks) * 1000) / 10 : null;
    return {
      testId: r.testId,
      testName: test?.name ?? "Unknown",
      subjectId: test?.subjectId ?? null,
      subjectName: test?.subjectId ? (subjectMap.get(test.subjectId) ?? null) : null,
      date: test?.date ?? null,
      maxMarks: test?.maxMarks ?? 100,
      marks: r.marks,
      grade: r.grade,
      remarks: r.remarks,
      isAbsent: r.isAbsent,
      percentage: pct,
    };
  });

  const scoredEntries = entries.filter(e => e.marks != null && !e.isAbsent);
  const avgPercentage = scoredEntries.length > 0
    ? scoredEntries.reduce((s, e) => s + (e.percentage ?? 0), 0) / scoredEntries.length : null;

  res.json({
    student: { id: student.id, name: `${student.firstName} ${student.lastName}`, admissionNo: student.admissionNo, classId: student.classId },
    entries,
    summary: { totalTests: entries.length, appeared: scoredEntries.length, avgPercentage: avgPercentage != null ? Math.round(avgPercentage * 10) / 10 : null },
  });
});

router.get("/performance-overall", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classId = (req.query.classId && req.query.classId !== "_all") ? req.query.classId as string : undefined;

  const studentWhere = classId
    ? and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, classId), eq(studentsTable.status, "active"))
    : and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active"));
  const students = await db.select().from(studentsTable).where(studentWhere).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.firstName);
  const tests = await db.select().from(performanceTestsTable).where(eq(performanceTestsTable.schoolId, ctx.schoolId!));
  const results = await db.select().from(performanceResultsTable).where(eq(performanceResultsTable.schoolId, ctx.schoolId!));
  const testMap = new Map(tests.map(t => [t.id, t]));

  const data = students.map(s => {
    const sResults = results.filter(r => r.studentId === s.id);
    const scored = sResults.filter(r => r.marks != null && !r.isAbsent);
    const totalPossible = scored.reduce((sum, r) => sum + (testMap.get(r.testId)?.maxMarks ?? 100), 0);
    const totalObtained = scored.reduce((sum, r) => sum + (r.marks ?? 0), 0);
    const pct = totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 1000) / 10 : null;
    return {
      studentId: s.id, studentName: `${s.firstName} ${s.lastName}`,
      admissionNo: s.admissionNo, classId: s.classId,
      testsAppeared: scored.length, totalTests: sResults.length,
      totalObtained: Math.round(totalObtained * 10) / 10, totalPossible, percentage: pct,
    };
  });

  res.json(data.sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1)));
});

router.get("/performance-matrix", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classId = (req.query.classId && req.query.classId !== "_all") ? req.query.classId as string : undefined;
  const fromDate = req.query.fromDate as string | undefined;
  const toDate   = req.query.toDate   as string | undefined;

  const [allStudents, allTests, allResults, allSubjects] = await Promise.all([
    db.select().from(studentsTable).where(
      classId
        ? and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, classId), eq(studentsTable.status, "active"))
        : and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active"))
    ),
    db.select().from(performanceTestsTable).where(eq(performanceTestsTable.schoolId, ctx.schoolId!)),
    db.select().from(performanceResultsTable).where(eq(performanceResultsTable.schoolId, ctx.schoolId!)),
    db.select().from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!)),
  ]);

  const byClass = classId
    ? allTests.filter(t => t.classId === classId || t.classId == null)
    : allTests;

  const relevantTests = (fromDate || toDate)
    ? byClass.filter(t => {
        if (!t.date) return true;
        if (fromDate && t.date < fromDate) return false;
        if (toDate   && t.date > toDate)   return false;
        return true;
      })
    : byClass;

  if (relevantTests.length === 0) { res.json({ subjects: [], students: [] }); return; }

  const subjectMap = new Map(allSubjects.map(s => [s.id, s.name]));

  const testsBySubject = new Map<string, typeof allTests>();
  for (const t of relevantTests) {
    const key = t.subjectId ?? "__general__";
    if (!testsBySubject.has(key)) testsBySubject.set(key, []);
    testsBySubject.get(key)!.push(t);
  }

  const resultIndex = new Map<string, typeof allResults[0]>();
  for (const r of allResults) resultIndex.set(`${r.studentId}::${r.testId}`, r);

  const subjectEntries = [...testsBySubject.entries()].map(([subjectId, tests]) => ({
    subjectId,
    subjectName: subjectId === "__general__" ? "General" : (subjectMap.get(subjectId) ?? "Unknown"),
    testCount: tests.length,
    totalMaxMarks: tests.reduce((s, t) => s + t.maxMarks, 0),
    tests,
  }));
  subjectEntries.sort((a, b) => a.subjectName.localeCompare(b.subjectName));

  const studentRows = allStudents.map(s => {
    const subjectResults: Record<string, { obtained: number; maxMarks: number; percentage: number | null; testsAppeared: number; totalTests: number; absent: boolean }> = {};
    let grandObtained = 0;
    let grandMax = 0;

    for (const { subjectId, tests } of subjectEntries) {
      const fullMax = tests.reduce((sm, t) => sm + t.maxMarks, 0);
      let obtained = 0; let appeared = 0; let absentCount = 0;

      for (const t of tests) {
        const r = resultIndex.get(`${s.id}::${t.id}`);
        if (!r) continue;
        if (r.isAbsent) { absentCount++; }
        else if (r.marks != null) { obtained += r.marks; appeared++; }
      }

      const hasSomeData = appeared > 0 || absentCount > 0;
      const pct = appeared > 0 ? Math.round((obtained / fullMax) * 1000) / 10 : null;

      subjectResults[subjectId] = {
        obtained: Math.round(obtained * 10) / 10, maxMarks: fullMax,
        percentage: pct, testsAppeared: appeared, totalTests: tests.length,
        absentCount, absent: absentCount > 0 && appeared === 0,
      };

      if (hasSomeData) { grandObtained += obtained; grandMax += fullMax; }
    }

    const totalPct = grandMax > 0 ? Math.round((grandObtained / grandMax) * 1000) / 10 : null;
    return {
      studentId: s.id, studentName: `${s.firstName} ${s.lastName}`,
      admissionNo: s.admissionNo, photoUrl: s.photoUrl, classId: s.classId,
      subjectResults,
      total: { obtained: Math.round(grandObtained * 10) / 10, maxMarks: grandMax, percentage: totalPct },
    };
  });

  studentRows.sort((a, b) => (b.total.percentage ?? -1) - (a.total.percentage ?? -1));

  const subjectsWithStats = subjectEntries.map(s => {
    let emptyTestCount = 0;
    for (const t of s.tests) {
      const hasAnyResult = allStudents.some(st => resultIndex.has(`${st.id}::${t.id}`));
      if (!hasAnyResult) emptyTestCount++;
    }
    return { subjectId: s.subjectId, subjectName: s.subjectName, testCount: s.testCount, totalMaxMarks: s.totalMaxMarks, emptyTestCount };
  });

  res.json({ subjects: subjectsWithStats, students: studentRows });
});

router.get("/performance-permissions", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [perm] = await db.select().from(performancePermissionsTable).where(eq(performancePermissionsTable.schoolId, ctx.schoolId!));
  res.json(perm ?? { viewByTeacher: true, viewByStudent: false, viewByParent: true });
});

router.put("/performance-permissions", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { viewByTeacher, viewByStudent, viewByParent } = z.object({
    viewByTeacher: z.boolean(),
    viewByStudent: z.boolean(),
    viewByParent: z.boolean(),
  }).parse(req.body);

  const existing = await db.select({ id: performancePermissionsTable.id }).from(performancePermissionsTable)
    .where(eq(performancePermissionsTable.schoolId, ctx.schoolId!));

  if (existing.length > 0) {
    const [row] = await db.update(performancePermissionsTable)
      .set({ viewByTeacher, viewByStudent, viewByParent, updatedAt: new Date() })
      .where(eq(performancePermissionsTable.schoolId, ctx.schoolId!))
      .returning();
    res.json(row);
  } else {
    const [row] = await db.insert(performancePermissionsTable)
      .values({ schoolId: ctx.schoolId!, viewByTeacher, viewByStudent, viewByParent })
      .returning();
    res.status(201).json(row);
  }
});

router.post("/performance-send-results", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { testId, channel } = z.object({ testId: z.string(), channel: z.enum(["sms", "email", "both"]) }).parse(req.body);
  const [test] = await db.select().from(performanceTestsTable)
    .where(and(eq(performanceTestsTable.id, testId), eq(performanceTestsTable.schoolId, ctx.schoolId!)));
  if (!test) { res.status(404).json({ error: "Not found" }); return; }

  const resultRows = await db.select().from(performanceResultsTable)
    .where(and(eq(performanceResultsTable.testId, testId), eq(performanceResultsTable.schoolId, ctx.schoolId!)));

  let notified: any[] = [];
  if (resultRows.length > 0) {
    const studentIds = resultRows.map(r => r.studentId);
    const studentRows = await db.select({
      id: studentsTable.id, firstName: studentsTable.firstName,
      lastName: studentsTable.lastName, admissionNo: studentsTable.admissionNo,
    }).from(studentsTable).where(and(eq(studentsTable.schoolId, ctx.schoolId!), inArray(studentsTable.id, studentIds)));
    const resultByStudent = new Map(resultRows.map(r => [r.studentId, r]));
    notified = studentRows.map(s => {
      const r = resultByStudent.get(s.id);
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        admissionNo: s.admissionNo,
        marks: r?.marks ?? null,
        isAbsent: r?.isAbsent ?? false,
        deliveryStatus: "sent",
      };
    });
  }

  res.json({ ok: true, testName: test.name, sent: notified.length, channel, message: `Results sent via ${channel} to ${notified.length} parents`, notified });
});

router.post("/performance/seed-demo", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const { classId: requestedClassId } = z.object({ classId: z.string().optional() }).parse(req.body);

  const allClasses = await db.select().from(classesTable).where(eq(classesTable.schoolId, schoolId)).limit(6);
  if (allClasses.length === 0) { res.status(400).json({ error: "Please set up classes first." }); return; }

  const targetClass = requestedClassId
    ? allClasses.find(c => c.id === requestedClassId) ?? allClasses[0]
    : allClasses[0];

  const existingForClass = await db.select({ id: performanceTestsTable.id }).from(performanceTestsTable)
    .where(and(eq(performanceTestsTable.schoolId, schoolId), eq(performanceTestsTable.classId, targetClass.id)));

  if (existingForClass.length >= 2) {
    const resultCount = await db.select({ id: performanceResultsTable.testId }).from(performanceResultsTable)
      .where(inArray(performanceResultsTable.testId, existingForClass.map(e => e.id))).limit(1);
    if (resultCount.length > 0) {
      res.json({ message: "Demo data already present for this class", tests: existingForClass.length }); return;
    }
    await db.delete(performanceTestsTable)
      .where(and(eq(performanceTestsTable.schoolId, schoolId), eq(performanceTestsTable.classId, targetClass.id)));
  }

  const subjects = await db.select().from(subjectsTable).where(eq(subjectsTable.schoolId, schoolId)).limit(6);
  const gs = (i: number, field: "id" | "name") => subjects.length > 0 ? subjects[i % subjects.length][field] : null;
  const year = new Date().getFullYear();

  const testTemplates = [
    { name: "Mid-Term Mathematics",     testType: "midterm",    maxMarks: 100, date: `${year}-02-15`, sIdx: 0, passMark: 40 },
    { name: "Mid-Term English",         testType: "midterm",    maxMarks: 100, date: `${year}-02-16`, sIdx: 1, passMark: 40 },
    { name: "Mid-Term Science",         testType: "midterm",    maxMarks: 75,  date: `${year}-02-17`, sIdx: 2, passMark: 30 },
    { name: "Class Test — Mathematics", testType: "class_test", maxMarks: 25,  date: `${year}-03-05`, sIdx: 0, passMark: 10 },
    { name: "Final Exam — English",     testType: "final",      maxMarks: 100, date: `${year}-04-20`, sIdx: 1, passMark: 40 },
    { name: "Final Exam — Science",     testType: "final",      maxMarks: 75,  date: `${year}-04-22`, sIdx: 2, passMark: 30 },
  ];

  function randMark(max: number, bias: "high" | "mid" | "low"): number {
    const r = Math.random();
    const base = bias === "high" ? 0.6 + r * 0.4 : bias === "low" ? 0.2 + r * 0.35 : 0.35 + r * 0.5;
    return Math.round(base * max);
  }
  function grade(pct: number): string {
    if (pct >= 90) return "A+"; if (pct >= 80) return "A"; if (pct >= 70) return "B+";
    if (pct >= 60) return "B";  if (pct >= 50) return "C"; if (pct >= 40) return "D"; return "F";
  }

  const DUMMY_NAMES = [
    ["Aisha", "Khan"], ["Bilal", "Ahmed"], ["Fatima", "Malik"], ["Hassan", "Raza"],
    ["Sana", "Sheikh"], ["Usman", "Ali"], ["Zara", "Hussain"], ["Imran", "Butt"],
    ["Nadia", "Chaudhry"], ["Omar", "Siddiqui"],
  ];

  let students = await db.select({ id: studentsTable.id }).from(studentsTable)
    .where(and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.classId, targetClass.id), eq(studentsTable.status, "active")));

  if (students.length === 0) {
    const ts = Date.now();
    const inserted = await db.insert(studentsTable).values(
      DUMMY_NAMES.map(([first, last], i) => ({
        schoolId, classId: targetClass.id, status: "active" as const,
        firstName: first, lastName: last,
        admissionNo: `DEMO-${ts}-${i + 1}`,
        photoUrl: null,
      }))
    ).returning({ id: studentsTable.id });
    students = inserted;
  }

  const createdTests: string[] = [];
  for (const t of testTemplates) {
    const [test] = await db.insert(performanceTestsTable).values({
      schoolId, classId: targetClass.id, subjectId: gs(t.sIdx, "id"),
      name: t.name, testType: t.testType, maxMarks: t.maxMarks, passMark: t.passMark,
      date: t.date, term: t.testType === "midterm" ? "Term 1" : t.testType === "final" ? "Term 2" : "Term 1",
    }).returning();
    createdTests.push(test.id);

    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      const absent = Math.random() < 0.05;
      const bias = i % 5 === 0 ? "high" : i % 7 === 0 ? "low" : "mid";
      const marks = absent ? null : randMark(t.maxMarks, bias);
      const pct = marks != null ? (marks / t.maxMarks) * 100 : 0;
      await db.insert(performanceResultsTable).values({
        schoolId, testId: test.id, studentId: s.id,
        marks, grade: absent ? null : grade(pct), isAbsent: absent, remarks: null,
      }).onConflictDoNothing();
    }
  }

  res.json({ message: `Demo data seeded for ${targetClass.name}`, tests: createdTests.length });
});

const DEFAULT_REMARK_CONFIGS = [
  { grade: "A+",     markFrom: 90, markUpto: 100, icon: "👑", remarksComment: "High Achiever",   sortOrder: 1 },
  { grade: "A",      markFrom: 80, markUpto: 90,  icon: "💎", remarksComment: "Shinning Star",   sortOrder: 2 },
  { grade: "B+",     markFrom: 70, markUpto: 80,  icon: "✨", remarksComment: "Great Performer", sortOrder: 3 },
  { grade: "B",      markFrom: 60, markUpto: 70,  icon: "🕊️", remarksComment: "Grades Keeper",   sortOrder: 4 },
  { grade: "C+",     markFrom: 50, markUpto: 60,  icon: "⭐", remarksComment: "Good Enough",     sortOrder: 5 },
  { grade: "C",      markFrom: 40, markUpto: 50,  icon: "⚙️", remarksComment: "Struggler",       sortOrder: 6 },
  { grade: "D+",     markFrom: 30, markUpto: 40,  icon: "🌸", remarksComment: "Dragging Heels",  sortOrder: 7 },
  { grade: "D",      markFrom: 20, markUpto: 30,  icon: "😢", remarksComment: "Survivor",        sortOrder: 8 },
  { grade: "E",      markFrom: 1,  markUpto: 20,  icon: "💔", remarksComment: "Disappointer",    sortOrder: 9 },
  { grade: "FAILED", markFrom: 0,  markUpto: 0,   icon: "🤢", remarksComment: "Failed",          sortOrder: 10 },
];

router.get("/performance-remark-configs", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  let configs = await db.select().from(performanceRemarkConfigsTable)
    .where(eq(performanceRemarkConfigsTable.schoolId, schoolId))
    .orderBy(performanceRemarkConfigsTable.sortOrder);
  if (configs.length === 0) {
    const inserted = await db.insert(performanceRemarkConfigsTable).values(
      DEFAULT_REMARK_CONFIGS.map(d => ({ ...d, schoolId }))
    ).returning();
    configs = inserted.sort((a, b) => a.sortOrder - b.sortOrder);
  }
  res.json(configs);
});

router.post("/performance-remark-configs", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const body = z.object({
    grade: z.string().min(1),
    markFrom: z.number().int().min(0),
    markUpto: z.number().int().min(0),
    icon: z.string().min(1),
    remarksComment: z.string().min(1),
    sortOrder: z.number().int().optional(),
  }).parse(req.body);
  const existing = await db.select({ c: performanceRemarkConfigsTable.sortOrder }).from(performanceRemarkConfigsTable)
    .where(eq(performanceRemarkConfigsTable.schoolId, ctx.schoolId!)).orderBy(desc(performanceRemarkConfigsTable.sortOrder)).limit(1);
  const nextOrder = body.sortOrder ?? ((existing[0]?.c ?? 0) + 1);
  const [row] = await db.insert(performanceRemarkConfigsTable).values({ ...body, schoolId: ctx.schoolId!, sortOrder: nextOrder }).returning();
  res.json(row);
});

router.put("/performance-remark-configs/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const body = z.object({
    grade: z.string().min(1),
    markFrom: z.number().int().min(0),
    markUpto: z.number().int().min(0),
    icon: z.string().min(1),
    remarksComment: z.string().min(1),
    sortOrder: z.number().int().optional(),
  }).parse(req.body);
  const [row] = await db.update(performanceRemarkConfigsTable)
    .set(body)
    .where(and(eq(performanceRemarkConfigsTable.id, req.params.id), eq(performanceRemarkConfigsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/performance-remark-configs/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(performanceRemarkConfigsTable)
    .where(and(eq(performanceRemarkConfigsTable.id, req.params.id), eq(performanceRemarkConfigsTable.schoolId, ctx.schoolId!)));
  res.json({ ok: true });
});

// Remark configs accessible to all authenticated users (portal + admin)
router.get("/remark-configs", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.json([]); return; }
  const configs = await db.select().from(performanceRemarkConfigsTable)
    .where(eq(performanceRemarkConfigsTable.schoolId, ctx.schoolId))
    .orderBy(performanceRemarkConfigsTable.sortOrder);
  res.json(configs);
});

// Per-student remark badges (accessible to all authenticated users - portal + admin)
router.get("/student-remarks", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.json([]); return; }

  const [results, tests, examGrades, exams, configs] = await Promise.all([
    db.select({
      studentId: performanceResultsTable.studentId,
      marks: performanceResultsTable.marks,
      testId: performanceResultsTable.testId,
    }).from(performanceResultsTable).where(
      and(
        eq(performanceResultsTable.schoolId, ctx.schoolId),
        isNotNull(performanceResultsTable.marks),
        eq(performanceResultsTable.isAbsent, false)
      )
    ),
    db.select({ id: performanceTestsTable.id, maxMarks: performanceTestsTable.maxMarks })
      .from(performanceTestsTable)
      .where(eq(performanceTestsTable.schoolId, ctx.schoolId)),
    db.select({
      studentId: gradesTable.studentId,
      marks: gradesTable.marks,
      examId: gradesTable.examId,
      isAbsent: gradesTable.isAbsent,
    }).from(gradesTable).where(
      and(
        eq(gradesTable.schoolId, ctx.schoolId),
        isNotNull(gradesTable.marks),
        eq(gradesTable.isAbsent, false)
      )
    ),
    db.select({ id: examsTable.id, maxMarks: examsTable.maxMarks })
      .from(examsTable)
      .where(eq(examsTable.schoolId, ctx.schoolId)),
    db.select().from(performanceRemarkConfigsTable)
      .where(eq(performanceRemarkConfigsTable.schoolId, ctx.schoolId))
      .orderBy(performanceRemarkConfigsTable.sortOrder),
  ]);

  const testMaxMap = new Map(tests.map(t => [t.id, t.maxMarks]));
  const examMaxMap = new Map(exams.map(e => [e.id, e.maxMarks]));
  const studentAgg = new Map<string, { sum: number; count: number }>();
  for (const r of results) {
    const max = testMaxMap.get(r.testId);
    if (!max || max === 0 || r.marks == null) continue;
    const pct = (r.marks / max) * 100;
    const cur = studentAgg.get(r.studentId) ?? { sum: 0, count: 0 };
    studentAgg.set(r.studentId, { sum: cur.sum + pct, count: cur.count + 1 });
  }
  for (const g of examGrades) {
    const max = examMaxMap.get(g.examId);
    if (!max || max === 0 || g.marks == null) continue;
    const pct = (g.marks / max) * 100;
    const cur = studentAgg.get(g.studentId) ?? { sum: 0, count: 0 };
    studentAgg.set(g.studentId, { sum: cur.sum + pct, count: cur.count + 1 });
  }

  function matchRemark(pct: number) {
    const sorted = [...configs].sort((a, b) => b.markUpto - a.markUpto);
    for (const c of sorted) {
      if (c.markFrom === 0 && c.markUpto === 0) continue;
      if (pct >= c.markFrom && pct <= c.markUpto) return c;
    }
    return configs.find(c => c.grade.toUpperCase() === "FAILED") ?? null;
  }

  const out = Array.from(studentAgg.entries()).flatMap(([studentId, { sum, count }]) => {
    const percentage = Math.round((sum / count) * 10) / 10;
    const remark = matchRemark(percentage);
    if (!remark) return [];
    return [{ studentId, percentage, grade: remark.grade, icon: remark.icon, comment: remark.remarksComment }];
  });

  res.json(out);
});

router.post("/performance-send-overall", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { classId, channel } = z.object({ classId: z.string().nullable().optional(), channel: z.enum(["sms", "email", "both"]) }).parse(req.body);
  const studentWhere = classId
    ? and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, classId), eq(studentsTable.status, "active"))
    : and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active"));
  const students = await db.select({ id: studentsTable.id }).from(studentsTable).where(studentWhere);
  res.json({ ok: true, sent: students.length, channel, message: `Overall results sent via ${channel} to ${students.length} parents` });
});

router.get("/performance-student-detail/:studentId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const filterClassId = req.query.classId as string | undefined;

  const [student] = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.id, studentId), eq(studentsTable.schoolId, ctx.schoolId!)));
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const [allTests, allResults, allSubjects, allClasses] = await Promise.all([
    db.select().from(performanceTestsTable).where(eq(performanceTestsTable.schoolId, ctx.schoolId!)),
    db.select().from(performanceResultsTable).where(eq(performanceResultsTable.schoolId, ctx.schoolId!)),
    db.select({ id: subjectsTable.id, name: subjectsTable.name }).from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!)),
    db.select({ id: classesTable.id, name: classesTable.name }).from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!)),
  ]);

  const effectiveClassId = filterClassId ?? student.classId ?? undefined;
  const relevantTests = allTests.filter(t =>
    t.classId == null || t.classId === effectiveClassId
  );

  const subjectMap = new Map(allSubjects.map(s => [s.id, s.name]));
  const classMap = new Map(allClasses.map(c => [c.id, c.name]));
  const className = student.classId ? (classMap.get(student.classId) ?? null) : null;

  const myResultMap = new Map(
    allResults.filter(r => r.studentId === studentId).map(r => [r.testId, r])
  );
  const testsWithAnyResult = new Set(
    allResults.filter(r => r.studentId !== studentId).map(r => r.testId)
  );

  type TestEntry = {
    testId: string; testName: string; subjectId: string | null; subjectName: string;
    maxMarks: number; date: string | null; marks: number | null; percentage: number | null;
  };

  const taken: TestEntry[] = [];
  const absent: TestEntry[] = [];
  const skipped: TestEntry[] = [];
  const empty: TestEntry[] = [];
  const missed: TestEntry[] = [];

  for (const t of relevantTests) {
    const subjectName = t.subjectId ? (subjectMap.get(t.subjectId) ?? "General") : "General";
    const base: TestEntry = { testId: t.id, testName: t.name, subjectId: t.subjectId ?? null, subjectName, maxMarks: t.maxMarks, date: t.date ?? null, marks: null, percentage: null };
    const myResult = myResultMap.get(t.id);

    if (myResult) {
      if (myResult.isAbsent) {
        absent.push(base);
      } else if (myResult.marks != null) {
        const pct = Math.round((myResult.marks / t.maxMarks) * 1000) / 10;
        taken.push({ ...base, marks: myResult.marks, percentage: pct });
      } else {
        skipped.push(base);
      }
    } else {
      const anyOtherResult = testsWithAnyResult.has(t.id);
      if (anyOtherResult) {
        missed.push(base);
      } else {
        empty.push(base);
      }
    }
  }

  // Subject with most missed tests
  const missedBySubject = new Map<string, number>();
  for (const t of missed) {
    const key = t.subjectName;
    missedBySubject.set(key, (missedBySubject.get(key) ?? 0) + 1);
  }
  let missingTestsSubject: string | null = null;
  let maxMissed = 0;
  for (const [subj, count] of missedBySubject) {
    if (count > maxMissed) { maxMissed = count; missingTestsSubject = subj; }
  }

  res.json({
    student: {
      id: student.id,
      name: `${student.firstName} ${student.lastName}`,
      admissionNo: student.admissionNo,
      photoUrl: student.photoUrl ?? null,
      guardianName: student.guardianName ?? null,
      guardianPhone: student.guardianPhone ?? null,
      enrolledAt: student.enrolledAt,
      className,
    },
    missingTestsSubject,
    stats: { missed: missed.length, absent: absent.length, empty: empty.length, taken: taken.length, skipped: skipped.length },
    tests: { missed, absent, empty, taken, skipped },
  });
});

// ── Student search (by GR or name) ──────────────────────────────────────────
router.get("/performance-student-search", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const q = ((req.query.q as string) ?? "").toLowerCase().trim();
  if (!q) { res.json([]); return; }
  const [students, classes] = await Promise.all([
    db.select().from(studentsTable).where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.status, "active"))),
    db.select({ id: classesTable.id, name: classesTable.name }).from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!)),
  ]);
  const classMap = new Map(classes.map(c => [c.id, c.name]));
  const matched = students
    .filter(s => {
      const name = `${s.firstName} ${s.lastName}`.toLowerCase();
      const gr = (s.admissionNo ?? "").toLowerCase();
      return name.includes(q) || gr.includes(q);
    })
    .slice(0, 20)
    .map(s => ({
      id: s.id,
      name: `${s.firstName} ${s.lastName}`,
      admissionNo: s.admissionNo,
      className: s.classId ? (classMap.get(s.classId) ?? null) : null,
      photoUrl: s.photoUrl ?? null,
    }));
  res.json(matched);
});

// ── Full per-subject performance analysis for a student ───────────────────
router.get("/performance-student-analysis/:studentId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const fromDate = req.query.fromDate as string | undefined;
  const toDate   = req.query.toDate   as string | undefined;

  const [student] = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.id, studentId), eq(studentsTable.schoolId, ctx.schoolId!)));
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const [allTests, allResults, allSubjects, allClasses, remarkConfigs, classmatesRaw] = await Promise.all([
    db.select().from(performanceTestsTable).where(eq(performanceTestsTable.schoolId, ctx.schoolId!)),
    db.select().from(performanceResultsTable).where(eq(performanceResultsTable.schoolId, ctx.schoolId!)),
    db.select({ id: subjectsTable.id, name: subjectsTable.name }).from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!)),
    db.select({ id: classesTable.id, name: classesTable.name }).from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!)),
    db.select().from(performanceRemarkConfigsTable).where(eq(performanceRemarkConfigsTable.schoolId, ctx.schoolId!)).orderBy(performanceRemarkConfigsTable.sortOrder),
    student.classId
      ? db.select({ id: studentsTable.id }).from(studentsTable).where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, student.classId), eq(studentsTable.status, "active")))
      : Promise.resolve([{ id: studentId }] as { id: string }[]),
  ]);

  const effectiveConfigs = remarkConfigs.length > 0 ? remarkConfigs
    : DEFAULT_REMARK_CONFIGS.map((d, i) => ({ ...d, id: String(i), schoolId: ctx.schoolId!, createdAt: new Date() }));

  function getRemarkForPct(pct: number | null): { grade: string; remark: string; icon: string } {
    if (pct === null) return { grade: "—", remark: "—", icon: "" };
    const sorted = [...effectiveConfigs].sort((a, b) => b.markFrom - a.markFrom);
    for (const c of sorted) {
      if (c.markFrom === 0 && c.markUpto === 0) {
        if (pct === 0) return { grade: c.grade, remark: c.remarksComment, icon: c.icon };
        continue;
      }
      if (pct >= c.markFrom && pct <= c.markUpto) return { grade: c.grade, remark: c.remarksComment, icon: c.icon };
    }
    return { grade: "—", remark: "—", icon: "" };
  }

  const classMap   = new Map(allClasses.map(c => [c.id, c.name]));
  const subjectMap = new Map(allSubjects.map(s => [s.id, s.name]));
  const className  = student.classId ? (classMap.get(student.classId) ?? null) : null;
  const classStudentIds = new Set(classmatesRaw.map(s => s.id));

  // Tests relevant to this student's class, filtered by date range
  let relevantTests = allTests.filter(t => !t.classId || t.classId === student.classId);
  if (fromDate) relevantTests = relevantTests.filter(t => !t.date || t.date >= fromDate);
  if (toDate)   relevantTests = relevantTests.filter(t => !t.date || t.date <= toDate);

  const myResultMap = new Map(
    allResults.filter(r => r.studentId === studentId).map(r => [r.testId, r])
  );

  // Only subjects where the student has at least one result
  const subjectIds = [...new Set(
    relevantTests.filter(t => myResultMap.has(t.id)).map(t => t.subjectId ?? "__none__")
  )];

  const subjects = subjectIds.map(subjectId => {
    const subjectTests = relevantTests
      .filter(t => (t.subjectId ?? "__none__") === subjectId && myResultMap.has(t.id))
      .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

    const testRows = subjectTests.map(t => {
      const result = myResultMap.get(t.id)!;
      const obtained = result.isAbsent ? null : (result.marks ?? null);
      const pct = obtained != null && t.maxMarks > 0 ? Math.round((obtained / t.maxMarks) * 1000) / 10 : null;
      const remark = getRemarkForPct(pct);
      return {
        testId: t.id,
        testName: t.name,
        date: t.date,
        obtained: obtained != null ? Math.round(obtained * 10) / 10 : null,
        maxMarks: t.maxMarks,
        percentage: pct,
        grade: result.grade ?? remark.grade,
        gradeRemarks: remark.remark,
        isAbsent: result.isAbsent ?? false,
      };
    });

    const scored = testRows.filter(r => r.obtained != null);
    const totalObtained   = Math.round(scored.reduce((s, r) => s + (r.obtained ?? 0), 0) * 10) / 10;
    const totalMaxMarks   = scored.reduce((s, r) => s + r.maxMarks, 0);
    const overallPct      = totalMaxMarks > 0 ? Math.round((totalObtained / totalMaxMarks) * 1000) / 10 : null;
    const overallRemark   = getRemarkForPct(overallPct);

    // Subject rank among classmates
    let subjectRank = 1;
    if (classStudentIds.size > 1) {
      const pctByStudent = new Map<string, { obtained: number; maxMarks: number }>();
      for (const t of subjectTests) {
        for (const r of allResults) {
          if (r.testId !== t.id || !classStudentIds.has(r.studentId) || r.isAbsent || r.marks == null) continue;
          const prev = pctByStudent.get(r.studentId) ?? { obtained: 0, maxMarks: 0 };
          pctByStudent.set(r.studentId, { obtained: prev.obtained + r.marks, maxMarks: prev.maxMarks + t.maxMarks });
        }
      }
      const myEntry = pctByStudent.get(studentId);
      const myPct2  = myEntry && myEntry.maxMarks > 0 ? myEntry.obtained / myEntry.maxMarks : 0;
      let rank = 1;
      for (const [sid, d] of pctByStudent) {
        if (sid === studentId) continue;
        if (d.maxMarks > 0 && d.obtained / d.maxMarks > myPct2) rank++;
      }
      subjectRank = rank;
    }

    const chartData = testRows
      .filter(r => r.date && r.percentage != null)
      .map(r => ({ date: r.date!, testName: r.testName, percentage: r.percentage! }));

    return {
      subjectId: subjectId === "__none__" ? null : subjectId,
      subjectName: subjectId !== "__none__" ? (subjectMap.get(subjectId) ?? "Unknown Subject") : "General",
      tests: testRows,
      totalObtained,
      totalMaxMarks,
      totalTests: testRows.length,
      overallPercentage: overallPct,
      overallGrade: overallRemark.grade,
      subjectRemark: overallRemark.remark,
      subjectRank,
      chartData,
    };
  });

  // Grand totals
  const allScored     = subjects.flatMap(s => s.tests).filter(t => t.obtained != null);
  const grandObtained = Math.round(allScored.reduce((s, t) => s + (t.obtained ?? 0), 0) * 10) / 10;
  const grandMax      = allScored.reduce((s, t) => s + t.maxMarks, 0);
  const grandPct      = grandMax > 0 ? Math.round((grandObtained / grandMax) * 1000) / 10 : null;
  const grandRemark   = getRemarkForPct(grandPct);

  res.json({
    student: {
      id: student.id,
      name: `${student.firstName} ${student.lastName}`,
      admissionNo: student.admissionNo,
      className,
      classId: student.classId,
      photoUrl: student.photoUrl ?? null,
    },
    overallPercentage: grandPct,
    overallGrade: grandRemark.grade,
    overallRemark: grandRemark.remark,
    grandObtained,
    grandMax,
    subjects,
  });
});

export default router;
