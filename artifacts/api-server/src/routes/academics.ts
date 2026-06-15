import { Router, type IRouter } from "express";
import { eq, and, inArray, count, sql } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  classesTable,
  sectionsTable,
  subjectsTable,
  termsTable,
  studentsTable,
  staffTable,
  attendanceTable,
  examsTable,
  gradesTable,
  gradeConfigTable,
  timetableTable,
  timetablePeriodsTable,
  timetableRoomsTable,
} from "@workspace/db";
import {
  ListClassesResponse,
  CreateClassBody,
  UpdateClassParams,
  UpdateClassBody,
  UpdateClassResponse,
  DeleteClassParams,
  ListSubjectsResponse,
  CreateSubjectBody,
  DeleteSubjectParams,
  ListTermsResponse,
  CreateTermBody,
  GetAttendanceRosterResponse,
  SaveAttendanceBody,
  SaveAttendanceResponse,
  ListExamsQueryParams,
  ListExamsResponse,
  CreateExamBody,
  DeleteExamParams,
  GetGradeRosterQueryParams,
  GetGradeRosterResponse,
  SaveGradesBody,
  SaveGradesResponse,
  GetReportCardParams,
  GetReportCardResponse,
  GetTimetableQueryParams,
  GetTimetableResponse,
  CreateTimetableEntryBody,
  DeleteTimetableEntryParams,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireRole,
  requireActiveSchool,
  getCtx,
  gradeLetter,
} from "../lib/auth";

const router: IRouter = Router();

router.use(requireSchool);
router.use(requireActiveSchool);
router.use((req, res, next) => {
  if (req.method === "GET") {
    // Students and parents can read exams and timetable (read-only portal use)
    if (req.path === "/exams" || req.path.startsWith("/exams?") || req.path === "/timetable") {
      return requireRole("school_admin", "teacher", "student", "parent")(req, res, next);
    }
    return requireRole("school_admin", "teacher")(req, res, next);
  }
  if (req.path === "/attendance" || req.path === "/grades") {
    return requireRole("school_admin", "teacher")(req, res, next);
  }
  return requireRole("school_admin")(req, res, next);
});

async function teacherName(schoolId: string, id: string | null): Promise<string | null> {
  if (!id) return null;
  const [s] = await db
    .select()
    .from(staffTable)
    .where(and(eq(staffTable.schoolId, schoolId), eq(staffTable.id, id)));
  return s ? `${s.firstName} ${s.lastName}` : null;
}


async function teacherHandlesClass(
  ctx: ReturnType<typeof getCtx>,
  classId: string,
  subjectId?: string | null,
): Promise<boolean> {
  if (!ctx.staffId) return false;
  const [cls] = await db
    .select()
    .from(classesTable)
    .where(
      and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)),
    );
  if (!cls) return false;
  if (cls.classTeacherId === ctx.staffId) return true;
  const conds = [
    eq(timetableTable.schoolId, ctx.schoolId!),
    eq(timetableTable.classId, classId),
    eq(timetableTable.teacherId, ctx.staffId),
  ];
  if (subjectId) conds.push(eq(timetableTable.subjectId, subjectId));
  const rows = await db
    .select({ id: timetableTable.id })
    .from(timetableTable)
    .where(and(...conds))
    .limit(1);
  return rows.length > 0;
}

type ClassRow = typeof classesTable.$inferSelect;

async function serializeClassRow(schoolId: string, c: ClassRow) {
  const [{ value: studentCount }] = await db
    .select({ value: count() })
    .from(studentsTable)
    .where(eq(studentsTable.classId, c.id));
  const fee = c.fee ?? 0;
  let inchargeName: string | null = null;
  if (c.inchargeId) {
    const [inc] = await db.select().from(staffTable).where(eq(staffTable.id, c.inchargeId));
    if (inc) inchargeName = `${inc.firstName} ${inc.lastName}`;
  }
  return {
    id: c.id,
    schoolId: c.schoolId,
    name: c.name,
    gradeLevel: c.gradeLevel,
    section: c.section,
    classTeacherId: c.classTeacherId,
    classTeacherName: await teacherName(schoolId, c.classTeacherId),
    inchargeId: c.inchargeId ?? null,
    inchargeName,
    academicYear: c.academicYear,
    examMarkingSystem: c.examMarkingSystem ?? null,
    sequence: c.sequence ?? null,
    fee,
    totalFee: fee * studentCount,
    budget: 0,
    studentCount,
  };
}

async function serializeClass(schoolId: string, id: string) {
  const [c] = await db
    .select()
    .from(classesTable)
    .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, id)));
  if (!c) return null;
  return serializeClassRow(schoolId, c);
}

router.get("/classes", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classes = await db
    .select()
    .from(classesTable)
    .where(eq(classesTable.schoolId, ctx.schoolId!))
    .orderBy(classesTable.name);
  const data = await Promise.all(
    classes.map((c) => serializeClassRow(ctx.schoolId!, c)),
  );
  res.json(ListClassesResponse.parse(data));
});

router.post("/classes", async (req, res): Promise<void> => {
  const parsed = CreateClassBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  if (b.classTeacherId) {
    const [teacher] = await db
      .select({ id: staffTable.id })
      .from(staffTable)
      .where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, b.classTeacherId)));
    if (!teacher) {
      res.status(400).json({ error: "classTeacherId does not belong to this school" });
      return;
    }
  }
  const [c] = await db
    .insert(classesTable)
    .values({
      schoolId: ctx.schoolId!,
      name: b.name,
      gradeLevel: b.gradeLevel ?? null,
      section: b.section ?? null,
      classTeacherId: b.classTeacherId ?? null,
      inchargeId: b.inchargeId ?? null,
      academicYear: b.academicYear ?? null,
      fee: b.fee ?? 0,
      examMarkingSystem: b.examMarkingSystem ?? null,
      sequence: b.sequence ?? null,
    })
    .returning();
  res
    .status(201)
    .json(UpdateClassResponse.parse(await serializeClass(ctx.schoolId!, c.id)));
});

router.patch("/classes/:classId", async (req, res): Promise<void> => {
  const params = UpdateClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateClassBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  if (b.classTeacherId) {
    const [teacher] = await db
      .select({ id: staffTable.id })
      .from(staffTable)
      .where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, b.classTeacherId)));
    if (!teacher) {
      res.status(400).json({ error: "classTeacherId does not belong to this school" });
      return;
    }
  }
  const [c] = await db
    .update(classesTable)
    .set({
      name: b.name,
      gradeLevel: b.gradeLevel ?? null,
      section: b.section ?? null,
      classTeacherId: b.classTeacherId ?? null,
      inchargeId: b.inchargeId ?? null,
      academicYear: b.academicYear ?? null,
      fee: b.fee ?? 0,
      examMarkingSystem: b.examMarkingSystem ?? null,
      sequence: b.sequence ?? null,
    })
    .where(
      and(
        eq(classesTable.schoolId, ctx.schoolId!),
        eq(classesTable.id, params.data.classId),
      ),
    )
    .returning();
  if (!c) {
    res.status(404).json({ error: "Class not found" });
    return;
  }
  res.json(UpdateClassResponse.parse(await serializeClass(ctx.schoolId!, c.id)));
});

router.delete("/classes/:classId", async (req, res): Promise<void> => {
  const params = DeleteClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(classesTable)
    .where(
      and(
        eq(classesTable.schoolId, ctx.schoolId!),
        eq(classesTable.id, params.data.classId),
      ),
    );
  res.sendStatus(204);
});

router.get("/subjects", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select({
      id: subjectsTable.id,
      schoolId: subjectsTable.schoolId,
      name: subjectsTable.name,
      code: subjectsTable.code,
      classId: subjectsTable.classId,
      passingPercentage: subjectsTable.passingPercentage,
      className: classesTable.name,
    })
    .from(subjectsTable)
    .leftJoin(classesTable, eq(subjectsTable.classId, classesTable.id))
    .where(eq(subjectsTable.schoolId, ctx.schoolId!))
    .orderBy(subjectsTable.name);
  res.json(ListSubjectsResponse.parse(rows.map(r => ({
    ...r,
    passingPercentage: r.passingPercentage != null ? Number(r.passingPercentage) : null,
  }))));
});

router.post("/subjects", async (req, res): Promise<void> => {
  const parsed = CreateSubjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const [s] = await db
    .insert(subjectsTable)
    .values({
      schoolId: ctx.schoolId!,
      name: parsed.data.name,
      code: parsed.data.code ?? null,
      classId: parsed.data.classId ?? null,
      passingPercentage: parsed.data.passingPercentage != null ? String(parsed.data.passingPercentage) : null,
    })
    .returning();
  res.status(201).json(s);
});

router.delete("/subjects/:subjectId", async (req, res): Promise<void> => {
  const params = DeleteSubjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(subjectsTable)
    .where(
      and(
        eq(subjectsTable.schoolId, ctx.schoolId!),
        eq(subjectsTable.id, params.data.subjectId),
      ),
    );
  res.sendStatus(204);
});

function serializeTerm(t: typeof termsTable.$inferSelect) {
  return {
    ...t,
    startDate: t.startDate ? new Date(t.startDate) : null,
    endDate: t.endDate ? new Date(t.endDate) : null,
    resultDate: t.resultDate ? new Date(t.resultDate) : null,
    passingPercentage: t.passingPercentage != null ? Number(t.passingPercentage) : null,
    finalWeightage: t.finalWeightage != null ? Number(t.finalWeightage) : null,
  };
}

router.get("/terms", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(termsTable)
    .where(eq(termsTable.schoolId, ctx.schoolId!));
  res.json(ListTermsResponse.parse(rows.map(serializeTerm)));
});

router.post("/terms", async (req, res): Promise<void> => {
  const parsed = CreateTermBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [t] = await db
    .insert(termsTable)
    .values({
      schoolId: ctx.schoolId!,
      name: b.name,
      academicYear: b.academicYear ?? null,
      startDate: b.startDate ? b.startDate.toISOString().slice(0, 10) : null,
      endDate: b.endDate ? b.endDate.toISOString().slice(0, 10) : null,
      resultDate: (b as any).resultDate ? new Date((b as any).resultDate).toISOString().slice(0, 10) : null,
      isCurrent: b.isCurrent ?? false,
      classId: (b as any).classId ?? null,
      passingPercentage: (b as any).passingPercentage != null ? String((b as any).passingPercentage) : null,
      finalWeightage: (b as any).finalWeightage != null ? String((b as any).finalWeightage) : null,
      details: (b as any).details ?? null,
    })
    .returning();
  res.status(201).json(serializeTerm(t));
});

router.patch("/terms/:termId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const b = req.body as any;
  const [t] = await db
    .update(termsTable)
    .set({
      ...(b.name !== undefined ? { name: b.name } : {}),
      ...(b.academicYear !== undefined ? { academicYear: b.academicYear } : {}),
      ...(b.startDate !== undefined ? { startDate: b.startDate ? new Date(b.startDate).toISOString().slice(0, 10) : null } : {}),
      ...(b.endDate !== undefined ? { endDate: b.endDate ? new Date(b.endDate).toISOString().slice(0, 10) : null } : {}),
      ...(b.resultDate !== undefined ? { resultDate: b.resultDate ? new Date(b.resultDate).toISOString().slice(0, 10) : null } : {}),
      ...(b.isCurrent !== undefined ? { isCurrent: b.isCurrent } : {}),
      ...(b.classId !== undefined ? { classId: b.classId ?? null } : {}),
      ...(b.passingPercentage !== undefined ? { passingPercentage: b.passingPercentage != null ? String(b.passingPercentage) : null } : {}),
      ...(b.finalWeightage !== undefined ? { finalWeightage: b.finalWeightage != null ? String(b.finalWeightage) : null } : {}),
      ...(b.details !== undefined ? { details: b.details ?? null } : {}),
    })
    .where(and(eq(termsTable.id, req.params.termId), eq(termsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!t) { res.status(404).json({ error: "Term not found" }); return; }
  res.json(serializeTerm(t));
});

router.delete("/terms/:termId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(termsTable)
    .where(and(eq(termsTable.id, req.params.termId), eq(termsTable.schoolId, ctx.schoolId!)));
  res.status(204).send();
});

// ── Student attendance history (month-wise) ──────────────────────────────────
router.get("/attendance/student/:studentId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const year = req.query.year ? String(req.query.year) : String(new Date().getFullYear());
  const rows = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.schoolId, ctx.schoolId!),
        eq(attendanceTable.studentId, studentId),
        // filter by year using SQL string prefix match on date
        ...(year ? [inArray(attendanceTable.studentId, [studentId])] : []),
      ),
    );
  // filter by year in JS (date is stored as "YYYY-MM-DD" string)
  const filtered = year
    ? rows.filter((r) => r.date.startsWith(year))
    : rows;
  filtered.sort((a, b) => b.date.localeCompare(a.date));
  res.json(filtered);
});

router.get("/attendance", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classId = Array.isArray(req.query.classId)
    ? String(req.query.classId[0])
    : (req.query.classId as string | undefined);
  const dateStr = Array.isArray(req.query.date)
    ? String(req.query.date[0])
    : (req.query.date as string | undefined);
  if (!classId || !dateStr) {
    res.status(400).json({ error: "classId and date are required" });
    return;
  }
  const date = dateStr.slice(0, 10);
  const [cls] = await db
    .select()
    .from(classesTable)
    .where(
      and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)),
    );
  if (!cls) {
    res.status(404).json({ error: "Class not found" });
    return;
  }
  if (ctx.role === "teacher" && !(await teacherHandlesClass(ctx, classId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.classId, classId))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);
  const existing = await db
    .select()
    .from(attendanceTable)
    .where(
      and(eq(attendanceTable.classId, classId), eq(attendanceTable.date, date)),
    );
  const byStudent = new Map(existing.map((e) => [e.studentId, e.status]));

  res.json(
    GetAttendanceRosterResponse.parse({
      classId,
      className: cls.name,
      date: new Date(date),
      entries: students.map((s) => ({
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        admissionNo: s.admissionNo,
        status: (byStudent.get(s.id) ?? "unmarked") as
          | "present"
          | "absent"
          | "late"
          | "excused"
          | "unmarked",
      })),
    }),
  );
});

router.post("/attendance", async (req, res): Promise<void> => {
  const parsed = SaveAttendanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const { classId, entries } = parsed.data;
  const date = parsed.data.date.toISOString().slice(0, 10);
  const [cls] = await db
    .select()
    .from(classesTable)
    .where(
      and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)),
    );
  if (!cls) {
    res.status(404).json({ error: "Class not found" });
    return;
  }
  if (ctx.role === "teacher" && !(await teacherHandlesClass(ctx, classId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const classStudents = await db
    .select({ id: studentsTable.id })
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId!),
        eq(studentsTable.classId, classId),
      ),
    );
  const validStudentIds = new Set(classStudents.map((s) => s.id));
  for (const e of entries) {
    if (!validStudentIds.has(e.studentId)) continue;
    await db
      .insert(attendanceTable)
      .values({
        schoolId: ctx.schoolId!,
        classId,
        studentId: e.studentId,
        date,
        status: e.status,
      })
      .onConflictDoUpdate({
        target: [attendanceTable.studentId, attendanceTable.date],
        set: { status: e.status },
      });
  }
  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.classId, classId))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);
  const existing = await db
    .select()
    .from(attendanceTable)
    .where(
      and(eq(attendanceTable.classId, classId), eq(attendanceTable.date, date)),
    );
  const byStudent = new Map(existing.map((e) => [e.studentId, e.status]));
  res.json(
    SaveAttendanceResponse.parse({
      classId,
      className: cls.name,
      date: new Date(date),
      entries: students.map((s) => ({
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        admissionNo: s.admissionNo,
        status: (byStudent.get(s.id) ?? "unmarked") as
          | "present"
          | "absent"
          | "late"
          | "excused"
          | "unmarked",
      })),
    }),
  );
});

async function serializeExam(schoolId: string, id: string) {
  const [e] = await db
    .select()
    .from(examsTable)
    .where(and(eq(examsTable.schoolId, schoolId), eq(examsTable.id, id)));
  if (!e) return null;
  let termName: string | null = null;
  let subjectName: string | null = null;
  let className: string | null = null;
  let multiClassIds: string[] | null = null;
  let multiClassNames: string[] | null = null;
  if (e.termId) {
    const [t] = await db.select().from(termsTable)
      .where(and(eq(termsTable.schoolId, schoolId), eq(termsTable.id, e.termId)));
    termName = t?.name ?? null;
  }
  if (e.subjectId) {
    const [s] = await db.select().from(subjectsTable)
      .where(and(eq(subjectsTable.schoolId, schoolId), eq(subjectsTable.id, e.subjectId)));
    subjectName = s?.name ?? null;
  }
  if (e.classId) {
    const [c] = await db.select().from(classesTable)
      .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, e.classId)));
    className = c?.name ?? null;
  }
  if ((e as any).multiClassIds) {
    try {
      const ids: string[] = JSON.parse((e as any).multiClassIds);
      if (ids.length > 0) {
        multiClassIds = ids;
        const rows = await db.select({ id: classesTable.id, name: classesTable.name })
          .from(classesTable)
          .where(and(eq(classesTable.schoolId, schoolId), inArray(classesTable.id, ids)));
        multiClassNames = ids.map(id => rows.find(r => r.id === id)?.name ?? id);
      }
    } catch {}
  }
  return {
    id: e.id,
    schoolId: e.schoolId,
    name: e.name,
    termId: e.termId ?? null,
    termName,
    subjectId: e.subjectId ?? null,
    subjectName,
    classId: e.classId ?? null,
    className,
    multiClassIds,
    multiClassNames,
    sectionId: e.sectionId ?? null,
    maxMarks: e.maxMarks,
    passingMarks: e.passingMarks ?? null,
    date: e.date ? new Date(e.date) : null,
    category: e.category ?? null,
    examType: e.examType ?? null,
    status: e.status ?? "draft",
    venue: e.venue ?? null,
    duration: e.duration ?? null,
    description: e.description ?? null,
    startDate: e.startDate ? new Date(e.startDate) : null,
    endDate: e.endDate ? new Date(e.endDate) : null,
    resultDate: e.resultDate ? new Date(e.resultDate) : null,
    finalWeightage: e.finalWeightage ?? null,
  };
}

// GET /exams
router.get("/exams", async (req, res): Promise<void> => {
  const q = ListExamsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(examsTable.schoolId, ctx.schoolId!)];
  if (q.data.classId) conds.push(eq(examsTable.classId, q.data.classId));
  if (q.data.sectionId) conds.push(eq(examsTable.sectionId!, q.data.sectionId));
  if (q.data.subjectId) conds.push(eq(examsTable.subjectId!, q.data.subjectId));
  if (q.data.termId) conds.push(eq(examsTable.termId, q.data.termId));
  if (q.data.category) conds.push(eq(examsTable.category, q.data.category));
  if (q.data.examType) conds.push(eq(examsTable.examType!, q.data.examType));
  if (q.data.status) conds.push(eq(examsTable.status, q.data.status));
  const exams = await db.select().from(examsTable).where(and(...conds)).orderBy(examsTable.createdAt);
  const data = await Promise.all(exams.map((e) => serializeExam(ctx.schoolId!, e.id)));
  res.json(ListExamsResponse.parse(data));
});

// POST /exams
router.post("/exams", async (req, res): Promise<void> => {
  const parsed = CreateExamBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data as any;
  const multiIds: string[] | null = Array.isArray(b.multiClassIds) && b.multiClassIds.length > 0 ? b.multiClassIds : null;
  const [e] = await db.insert(examsTable).values({
    schoolId: ctx.schoolId!,
    name: b.name,
    termId: b.termId ?? null,
    subjectId: b.subjectId ?? null,
    classId: multiIds ? null : (b.classId ?? null),
    sectionId: b.sectionId ?? null,
    maxMarks: b.maxMarks,
    passingMarks: b.passingMarks ?? null,
    date: b.date ? (b.date as Date).toISOString().slice(0, 10) : null,
    category: b.category ?? "test",
    examType: b.examType ?? null,
    status: b.status ?? "draft",
    venue: b.venue ?? null,
    duration: b.duration ?? null,
    description: b.description ?? null,
    startDate: b.startDate ? (b.startDate as Date).toISOString().slice(0, 10) : null,
    endDate: b.endDate ? (b.endDate as Date).toISOString().slice(0, 10) : null,
    resultDate: b.resultDate ? (b.resultDate as Date).toISOString().slice(0, 10) : null,
    finalWeightage: b.finalWeightage ?? null,
    multiClassIds: multiIds ? JSON.stringify(multiIds) : null,
  } as any).returning();
  res.status(201).json(ListExamsResponse.element.parse(await serializeExam(ctx.schoolId!, e.id)));
});

// GET /exams/stats — per-exam grade counts, MUST be before /:examId
router.get("/exams/stats", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const exams = await db.select({ id: examsTable.id, classId: examsTable.classId }).from(examsTable).where(eq(examsTable.schoolId, ctx.schoolId!));
  if (!exams.length) { res.json({}); return; }
  const examIds = exams.map(e => e.id);

  // Grade rows for attended/absent counts
  const rows = await db.select().from(gradesTable).where(and(eq(gradesTable.schoolId, ctx.schoolId!), inArray(gradesTable.examId, examIds)));

  // Class student counts (total enrollment per classId)
  const classIds = [...new Set(exams.map(e => e.classId).filter(Boolean))] as string[];
  const studentRows = classIds.length
    ? await db.select({ classId: studentsTable.classId }).from(studentsTable).where(and(eq(studentsTable.schoolId, ctx.schoolId!), inArray(studentsTable.classId, classIds)))
    : [];
  const classCounts: Record<string, number> = {};
  for (const s of studentRows) { if (s.classId) classCounts[s.classId] = (classCounts[s.classId] ?? 0) + 1; }

  const stats: Record<string, { total: number; attended: number; absent: number }> = {};
  for (const e of exams) {
    stats[e.id] = { total: e.classId ? (classCounts[e.classId] ?? 0) : 0, attended: 0, absent: 0 };
  }
  for (const r of rows) {
    if (!stats[r.examId]) stats[r.examId] = { total: 0, attended: 0, absent: 0 };
    if (r.isAbsent) stats[r.examId].absent++; else stats[r.examId].attended++;
  }
  res.json(stats);
});

// GET /exams/analytics — MUST be before /:examId
router.get("/exams/analytics", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const allExams = await db.select().from(examsTable).where(eq(examsTable.schoolId, ctx.schoolId!));
  const today = new Date().toISOString().slice(0, 10);
  // Upcoming: future-dated exams OR open/scheduled exams with no date
  const upcoming = allExams
    .filter(e => (e.date && e.date >= today) || (!e.date && (e.status === "open" || e.status === "scheduled")))
    .sort((a, b) => {
      if (a.date && b.date) return a.date.localeCompare(b.date);
      if (a.date) return -1;
      if (b.date) return 1;
      return 0;
    })
    .slice(0, 5);
  const upcomingIds = new Set(upcoming.map(e => e.id));
  // Recent: exams with a past/today date, excluding anything in upcoming
  const recent = allExams
    .filter(e => !upcomingIds.has(e.id) && (!e.date || e.date <= today))
    .sort((a, b) => {
      const da = a.date ?? a.createdAt?.toISOString().slice(0, 10) ?? "";
      const db2 = b.date ?? b.createdAt?.toISOString().slice(0, 10) ?? "";
      return db2.localeCompare(da);
    })
    .slice(0, 5);
  const [recentSerialized, upcomingSerialized] = await Promise.all([
    Promise.all(recent.map(e => serializeExam(ctx.schoolId!, e.id))),
    Promise.all(upcoming.map(e => serializeExam(ctx.schoolId!, e.id))),
  ]);
  res.json({
    totalExams: allExams.length,
    testCount: allExams.filter(e => !e.termId).length,
    termExamCount: allExams.filter(e => !!e.termId).length,
    completedCount: allExams.filter(e => e.status === "completed" || e.status === "result_declared").length,
    pendingResultCount: allExams.filter(e => e.status === "completed").length,
    avgPassRate: null,
    recentExams: recentSerialized.filter(Boolean),
    upcomingExams: upcomingSerialized.filter(Boolean),
  });
});

// POST /exams/ai-remarks — MUST be before /:examId
router.post("/exams/ai-remarks", async (req, res): Promise<void> => {
  const schema = z.object({
    examId: z.string(),
    examName: z.string(),
    subjectName: z.string().nullish(),
    entries: z.array(z.object({
      studentId: z.string(),
      studentName: z.string(),
      marks: z.number().nullish(),
      maxMarks: z.number(),
      isAbsent: z.boolean().default(false),
    })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { examName, subjectName, entries } = parsed.data;

  const baseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  if (!baseUrl || !apiKey) {
    const remarks = entries.map(e => {
      if (e.isAbsent) return { studentId: e.studentId, remark: `${e.studentName} was absent for this examination.` };
      const pct = e.marks != null ? (e.marks / e.maxMarks) * 100 : null;
      if (pct == null) return { studentId: e.studentId, remark: "No marks recorded." };
      if (pct >= 90) return { studentId: e.studentId, remark: `${e.studentName} has shown excellent performance. Keep up the outstanding work!` };
      if (pct >= 75) return { studentId: e.studentId, remark: `${e.studentName} has performed very well. Continue this good effort.` };
      if (pct >= 60) return { studentId: e.studentId, remark: `${e.studentName} has performed satisfactorily. There is room for improvement.` };
      if (pct >= 40) return { studentId: e.studentId, remark: `${e.studentName} needs to work harder. Please focus on weak areas.` };
      return { studentId: e.studentId, remark: `${e.studentName} requires significant improvement. Please seek extra help.` };
    });
    res.json({ remarks, classSummary: null });
    return;
  }

  const summaries = entries.map(e => {
    if (e.isAbsent) return `${e.studentName}: Absent`;
    const pct = e.marks != null ? Math.round((e.marks / e.maxMarks) * 100) : null;
    return `${e.studentName}: ${e.marks ?? "N/A"}/${e.maxMarks}${pct != null ? ` (${pct}%)` : ""}`;
  }).join("\n");

  try {
    const aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: `You are a school teacher writing brief constructive remarks.\nExam: ${examName}${subjectName ? ` (${subjectName})` : ""}\n\nResults:\n${summaries}\n\nFor each student write a 1-2 sentence constructive remark. Respond with JSON: {"remarks":[{"studentName":"...","remark":"..."}],"classSummary":"..."}` }],
        max_tokens: 800,
        response_format: { type: "json_object" },
      }),
    });
    const aiData = await aiRes.json() as any;
    const content = aiData.choices?.[0]?.message?.content ?? '{"remarks":[],"classSummary":null}';
    const result = JSON.parse(content) as { remarks: Array<{ studentName: string; remark: string }>; classSummary: string | null };
    const nameToId = new Map(entries.map(e => [e.studentName, e.studentId]));
    res.json({
      remarks: (result.remarks ?? []).map(r => ({ studentId: nameToId.get(r.studentName) ?? "", remark: r.remark })),
      classSummary: result.classSummary ?? null,
    });
  } catch {
    res.status(500).json({ error: "AI generation failed" });
  }
});

// PATCH /exams/:examId
router.patch("/exams/:examId", async (req, res): Promise<void> => {
  const { examId } = req.params as { examId: string };
  const parsed = CreateExamBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data as any;
  const upd: Record<string, unknown> = {};
  if (b.name !== undefined) upd.name = b.name;
  if (b.termId !== undefined) upd.termId = b.termId ?? null;
  if (b.subjectId !== undefined) upd.subjectId = b.subjectId ?? null;
  if (b.multiClassIds !== undefined) {
    const multiIds = Array.isArray(b.multiClassIds) && b.multiClassIds.length > 0 ? b.multiClassIds : null;
    (upd as any).multiClassIds = multiIds ? JSON.stringify(multiIds) : null;
    if (multiIds) upd.classId = null; else if (b.classId !== undefined) upd.classId = b.classId ?? null;
  } else if (b.classId !== undefined) upd.classId = b.classId ?? null;
  if (b.sectionId !== undefined) upd.sectionId = b.sectionId ?? null;
  if (b.maxMarks !== undefined) upd.maxMarks = b.maxMarks;
  if (b.passingMarks !== undefined) upd.passingMarks = b.passingMarks ?? null;
  if (b.date !== undefined) upd.date = b.date ? (b.date as Date).toISOString().slice(0, 10) : null;
  if (b.category !== undefined) upd.category = b.category ?? "test";
  if (b.examType !== undefined) upd.examType = b.examType ?? null;
  if (b.status !== undefined) upd.status = b.status ?? "draft";
  if (b.venue !== undefined) upd.venue = b.venue ?? null;
  if (b.duration !== undefined) upd.duration = b.duration ?? null;
  if (b.description !== undefined) upd.description = b.description ?? null;
  if (b.startDate !== undefined) upd.startDate = b.startDate ? (b.startDate as Date).toISOString().slice(0, 10) : null;
  if (b.endDate !== undefined) upd.endDate = b.endDate ? (b.endDate as Date).toISOString().slice(0, 10) : null;
  if (b.resultDate !== undefined) upd.resultDate = b.resultDate ? (b.resultDate as Date).toISOString().slice(0, 10) : null;
  if (b.finalWeightage !== undefined) upd.finalWeightage = b.finalWeightage ?? null;
  const [updated] = await db.update(examsTable).set(upd)
    .where(and(eq(examsTable.schoolId, ctx.schoolId!), eq(examsTable.id, examId))).returning();
  if (!updated) { res.status(404).json({ error: "Exam not found" }); return; }
  res.json(ListExamsResponse.element.parse(await serializeExam(ctx.schoolId!, updated.id)));
});

// GET /exams/class-overview?classId=xxx&examId=yyy(optional)  — full class results matrix
router.get("/exams/class-overview", async (req, res): Promise<void> => {
  const { classId, examId: filterExamId } = req.query as { classId?: string; examId?: string };
  if (!classId) { res.status(400).json({ error: "classId is required" }); return; }
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  // Class info
  const [cls] = await db.select().from(classesTable)
    .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, classId)));
  if (!cls) { res.status(404).json({ error: "Class not found" }); return; }

  // All students in class
  const students = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.classId, classId)))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);

  const studentIds = students.map(s => s.id);

  // Find ALL grades for these students (discovers exams entered via Marks Entry regardless of exam.classId)
  let allGrades = studentIds.length > 0
    ? await db.select().from(gradesTable)
        .where(and(eq(gradesTable.schoolId, schoolId), inArray(gradesTable.studentId, studentIds)))
    : [];

  // Collect all unique examIds from grades + exams directly linked to class
  const directExamRows = await db.select().from(examsTable)
    .where(and(eq(examsTable.schoolId, schoolId), eq(examsTable.classId, classId)))
    .orderBy(examsTable.date);

  const gradeExamIds = [...new Set(allGrades.map(g => g.examId))];
  const directExamIds = directExamRows.map(e => e.id);
  const allExamIds = [...new Set([...directExamIds, ...gradeExamIds])];

  // Fetch all relevant exams
  let examRows = allExamIds.length > 0
    ? await db.select().from(examsTable)
        .where(and(eq(examsTable.schoolId, schoolId), inArray(examsTable.id, allExamIds)))
        .orderBy(examsTable.date)
    : [];

  // Apply optional single-exam filter
  if (filterExamId) {
    examRows = examRows.filter(e => e.id === filterExamId);
    const filteredExamIds = new Set(examRows.map(e => e.id));
    allGrades = allGrades.filter(g => filteredExamIds.has(g.examId));
  }

  const examIds = examRows.map(e => e.id);
  const examById = new Map(examRows.map(e => [e.id, e]));

  // Collect all subject IDs (from exam.subjectId AND from grade.subjectId)
  const allSubjectIds = [...new Set([
    ...examRows.map(e => e.subjectId).filter(Boolean) as string[],
    ...allGrades.map(g => g.subjectId).filter(Boolean) as string[],
  ])];
  const subjectMap = new Map<string, string>();
  if (allSubjectIds.length > 0) {
    const subs = await db.select().from(subjectsTable)
      .where(and(eq(subjectsTable.schoolId, schoolId), inArray(subjectsTable.id, allSubjectIds)));
    subs.forEach(s => subjectMap.set(s.id, s.name));
  }

  // Grade config
  const gradeConfig = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, schoolId))
    .orderBy(gradeConfigTable.minPercent);

  function gradeLetter(pct: number) {
    if (pct >= 90) return "A+"; if (pct >= 80) return "A"; if (pct >= 70) return "B+";
    if (pct >= 60) return "B";  if (pct >= 50) return "C"; if (pct >= 40) return "D"; return "F";
  }
  function getGrade(pct: number | null) {
    if (pct == null) return null;
    if (gradeConfig.length > 0) {
      const band = gradeConfig.find(b => pct >= b.minPercent && pct <= b.maxPercent);
      return band ? band.label : gradeLetter(pct);
    }
    return gradeLetter(pct);
  }

  // Build columns: each unique (examId, subjectId) combo = one column.
  // Key = "examId:subjectId" (subjectId may be empty string if none).
  // Ordering: by exam date, then by subject name alphabetically.
  const columnMap = new Map<string, {
    key: string; examId: string; subjectId: string | null;
    examName: string; subjectName: string | null; maxMarks: number;
  }>();

  // Seed columns from actual grade rows (captures grades saved with subjectId)
  for (const g of allGrades) {
    const key = `${g.examId}:${g.subjectId ?? ''}`;
    if (!columnMap.has(key)) {
      const exam = examById.get(g.examId);
      if (!exam) continue;
      columnMap.set(key, {
        key, examId: g.examId, subjectId: g.subjectId ?? null,
        examName: exam.name,
        subjectName: g.subjectId ? (subjectMap.get(g.subjectId) ?? null) : null,
        maxMarks: exam.maxMarks,
      });
    }
  }
  // Also seed from exams that have no grades yet
  for (const e of examRows) {
    const key = `${e.id}:${e.subjectId ?? ''}`;
    if (!columnMap.has(key)) {
      columnMap.set(key, {
        key, examId: e.id, subjectId: e.subjectId ?? null,
        examName: e.name,
        subjectName: e.subjectId ? (subjectMap.get(e.subjectId) ?? null) : null,
        maxMarks: e.maxMarks,
      });
    }
  }
  const columns = [...columnMap.values()];

  // Grade lookup: colKey → studentId → grade row
  const gradeMap = new Map<string, Map<string, typeof allGrades[number]>>();
  for (const g of allGrades) {
    const key = `${g.examId}:${g.subjectId ?? ''}`;
    if (!gradeMap.has(key)) gradeMap.set(key, new Map());
    gradeMap.get(key)!.set(g.studentId, g);
  }

  const studentRows = students.map(s => {
    const colResults: Record<string, { marks: number | null; percentage: number | null; grade: string | null; isAbsent: boolean; hasEntry: boolean }> = {};
    let totalMarks = 0; let totalMaxMarks = 0; let hasAny = false;

    for (const col of columns) {
      const g = gradeMap.get(col.key)?.get(s.id);
      const hasEntry = g !== undefined;
      const isAbsent = g?.isAbsent ?? false;
      const marks = hasEntry ? (isAbsent ? null : (g!.marks ?? null)) : null;
      const pct = marks != null ? Math.round((marks / col.maxMarks) * 1000) / 10 : null;
      colResults[col.key] = { marks, percentage: pct, grade: getGrade(pct), isAbsent, hasEntry };
      if (hasEntry) {
        totalMaxMarks += col.maxMarks;
        if (marks != null) { totalMarks += marks; hasAny = true; }
      }
    }

    const overallPercent = totalMaxMarks > 0 && hasAny
      ? Math.round(totalMarks / totalMaxMarks * 1000) / 10 : null;

    return {
      studentId: s.id,
      studentName: `${s.firstName} ${s.lastName}`,
      fatherName: (s as any).fatherName ?? null,
      admissionNo: s.admissionNo ?? null,
      rollNo: (s as any).classRollNo ?? null,
      totalMarks: hasAny ? totalMarks : null,
      totalMaxMarks,
      overallPercent,
      overallGrade: getGrade(overallPercent),
      columns: colResults,
      rank: null as number | null,
    };
  });

  // Rank by total marks desc
  const ranked = [...studentRows].filter(r => r.totalMarks != null)
    .sort((a, b) => (b.totalMarks ?? 0) - (a.totalMarks ?? 0));
  let rv = 1;
  for (let i = 0; i < ranked.length; i++) {
    if (i > 0 && ranked[i].totalMarks !== ranked[i - 1].totalMarks) rv = i + 1;
    const sr = studentRows.find(r => r.studentId === ranked[i].studentId);
    if (sr) sr.rank = rv;
  }

  // Teacher performance: avg % per column
  const teacherPerf: Record<string, { avgPct: number | null }> = {};
  for (const col of columns) {
    const pcts = studentRows.map(s => s.columns[col.key]?.percentage).filter((p): p is number => p != null);
    teacherPerf[col.key] = { avgPct: pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length * 10) / 10 : null };
  }

  res.json({ classId, className: cls.name, filterExamId: filterExamId ?? null, columns, students: studentRows, teacherPerf });
});

// DELETE /exams/:examId
router.delete("/exams/:examId", async (req, res): Promise<void> => {
  const params = DeleteExamParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const ctx = getCtx(req);
  await db.delete(gradesTable).where(and(eq(gradesTable.schoolId, ctx.schoolId!), eq(gradesTable.examId, params.data.examId)));
  await db.delete(examsTable).where(and(eq(examsTable.schoolId, ctx.schoolId!), eq(examsTable.id, params.data.examId)));
  res.sendStatus(204);
});

// GET /exams/:examId/results
router.get("/exams/:examId/results", async (req, res): Promise<void> => {
  const { examId } = req.params as { examId: string };
  const ctx = getCtx(req);
  const exam = await serializeExam(ctx.schoolId!, examId);
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }

  const gradeConfig = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);

  const multiIds = (exam as any).multiClassIds as string[] | null;
  const students = exam.classId
    ? await db.select().from(studentsTable).where(eq(studentsTable.classId, exam.classId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
    : multiIds && multiIds.length > 0
      ? await db.select().from(studentsTable).where(inArray(studentsTable.classId, multiIds)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
      : [];
  const gradeRows = await db.select().from(gradesTable).where(eq(gradesTable.examId, exam.id));
  const byStudent = new Map(gradeRows.map(g => [g.studentId, g]));
  const passingMarks = exam.passingMarks ?? exam.maxMarks * 0.4;

  const entries = students.map(s => {
    const g = byStudent.get(s.id);
    const isAbsent = g?.isAbsent ?? false;
    const marks = isAbsent ? null : (g?.marks ?? null);
    const pct = marks != null ? Math.round((marks / exam.maxMarks) * 1000) / 10 : null;
    const isPass = !isAbsent && marks != null && marks >= passingMarks;
    let grade: string | null = null;
    let gpa: number | null = null;
    if (pct != null) {
      if (gradeConfig.length > 0) {
        const band = gradeConfig.find(b => pct >= b.minPercent && pct <= b.maxPercent);
        if (band) { grade = band.label; gpa = band.gpa; }
        else grade = gradeLetter(pct);
      } else {
        grade = gradeLetter(pct);
      }
    }
    return {
      studentId: s.id,
      studentName: `${s.firstName} ${s.lastName}`,
      rollNumber: s.admissionNo ?? null,
      totalMarks: marks,
      maxTotalMarks: exam.maxMarks,
      percentage: pct,
      grade,
      gpa,
      isPass,
      isAbsent,
      teacherRemarks: g?.teacherRemarks ?? null,
      rank: null as number | null,
    };
  });

  const ranked = entries.filter(e => e.percentage != null && !e.isAbsent)
    .sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0));
  let rankVal = 1;
  for (let i = 0; i < ranked.length; i++) {
    if (i > 0 && ranked[i].percentage !== ranked[i - 1].percentage) rankVal = i + 1;
    const entry = entries.find(e => e.studentId === ranked[i].studentId);
    if (entry) entry.rank = rankVal;
  }

  const present = entries.filter(e => !e.isAbsent && e.totalMarks != null);
  const classAvgPercent = present.length > 0
    ? Math.round(present.reduce((s, e) => s + (e.percentage ?? 0), 0) / present.length * 10) / 10
    : null;

  res.json({
    examId: exam.id, examName: exam.name, className: exam.className,
    maxMarks: exam.maxMarks, passingMarks,
    totalStudents: entries.length,
    passedStudents: entries.filter(e => e.isPass).length,
    failedStudents: entries.filter(e => !e.isAbsent && e.totalMarks != null && !e.isPass).length,
    absentStudents: entries.filter(e => e.isAbsent).length,
    classAvgPercent,
    passRate: entries.length > 0
      ? Math.round(entries.filter(e => e.isPass).length / entries.length * 1000) / 10
      : null,
    entries,
  });
});

router.get("/grades", async (req, res): Promise<void> => {
  const q = GetGradeRosterQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const exam = await serializeExam(ctx.schoolId!, q.data.examId);
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  if (ctx.role === "teacher" && (!exam.classId || !(await teacherHandlesClass(ctx, exam.classId, exam.subjectId)))) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  const rosterMultiIds = (exam as any).multiClassIds as string[] | null;
  const students = exam.classId
    ? await db.select().from(studentsTable).where(eq(studentsTable.classId, exam.classId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
    : rosterMultiIds && rosterMultiIds.length > 0
      ? await db.select().from(studentsTable).where(inArray(studentsTable.classId, rosterMultiIds)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
      : [];
  const subjectFilter = q.data.subjectId ?? null;
  const gradeRows = await db.select().from(gradesTable).where(
    subjectFilter
      ? and(eq(gradesTable.examId, exam.id), eq(gradesTable.subjectId!, subjectFilter))
      : and(eq(gradesTable.examId, exam.id), sql`${gradesTable.subjectId} IS NULL`)
  );
  const byStudent = new Map(gradeRows.map(g => [g.studentId, g]));
  // Look up section names from each student's own sectionId
  const studentSectionIds = [...new Set(students.map(s => (s as any).sectionId).filter(Boolean))] as string[];
  const sectionRows = studentSectionIds.length > 0
    ? await db.select({ id: sectionsTable.id, name: sectionsTable.name }).from(sectionsTable)
        .where(and(eq(sectionsTable.schoolId, ctx.schoolId!), inArray(sectionsTable.id, studentSectionIds)))
    : [];
  const sectionMap = new Map(sectionRows.map(r => [r.id, r.name]));
  res.json(GetGradeRosterResponse.parse({
    exam,
    entries: students.map(s => {
      const g = byStudent.get(s.id);
      const m = g?.marks ?? null;
      const isAbsent = g?.isAbsent ?? false;
      const sid = (s as any).sectionId as string | null | undefined;
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        marks: isAbsent ? null : m,
        grade: !isAbsent && m != null ? gradeLetter((m / exam.maxMarks) * 100) : null,
        isAbsent,
        teacherRemarks: g?.teacherRemarks ?? null,
        guardianName: s.guardianName ?? null,
        sectionName: sid ? (sectionMap.get(sid) ?? null) : null,
      };
    }),
  }));
});

router.post("/grades", async (req, res): Promise<void> => {
  const parsed = SaveGradesBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const exam = await serializeExam(ctx.schoolId!, parsed.data.examId);
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  if (ctx.role === "teacher" && (!exam.classId || !(await teacherHandlesClass(ctx, exam.classId, exam.subjectId)))) {
    res.status(403).json({ error: "Forbidden" }); return;
  }
  const examClassStudents = exam.classId
    ? await db.select({ id: studentsTable.id }).from(studentsTable)
        .where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, exam.classId)))
    : [];
  const validIds = new Set(examClassStudents.map(s => s.id));
  const saveSubjectId = parsed.data.subjectId ?? null;
  for (const e of parsed.data.entries) {
    if (!validIds.has(e.studentId)) continue;
    // Delete existing row for this exact (exam, student, subject) combo, then insert fresh
    const deleteWhere = saveSubjectId
      ? and(eq(gradesTable.examId, exam.id), eq(gradesTable.studentId, e.studentId), eq(gradesTable.subjectId!, saveSubjectId))
      : and(eq(gradesTable.examId, exam.id), eq(gradesTable.studentId, e.studentId), sql`${gradesTable.subjectId} IS NULL`);
    await db.delete(gradesTable).where(deleteWhere);
    await db.insert(gradesTable).values({
      schoolId: ctx.schoolId!,
      examId: exam.id,
      studentId: e.studentId,
      subjectId: saveSubjectId,
      marks: e.marks ?? null,
      isAbsent: e.isAbsent ?? false,
      teacherRemarks: e.teacherRemarks ?? null,
    });
  }
  const students = exam.classId
    ? await db.select().from(studentsTable).where(eq(studentsTable.classId, exam.classId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
    : [];
  const gradeRows = await db.select().from(gradesTable).where(
    saveSubjectId
      ? and(eq(gradesTable.examId, exam.id), eq(gradesTable.subjectId!, saveSubjectId))
      : and(eq(gradesTable.examId, exam.id), sql`${gradesTable.subjectId} IS NULL`)
  );
  const byStudent = new Map(gradeRows.map(g => [g.studentId, g]));
  res.json(SaveGradesResponse.parse({
    exam,
    entries: students.map(s => {
      const g = byStudent.get(s.id);
      const m = g?.marks ?? null;
      const isAbsent = g?.isAbsent ?? false;
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        marks: isAbsent ? null : m,
        grade: !isAbsent && m != null ? gradeLetter((m / exam.maxMarks) * 100) : null,
        isAbsent,
        teacherRemarks: g?.teacherRemarks ?? null,
      };
    }),
  }));
});

router.get(
  "/students/:studentId/report-card",
  async (req, res): Promise<void> => {
    const params = GetReportCardParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ctx = getCtx(req);
    const [student] = await db
      .select()
      .from(studentsTable)
      .where(
        and(
          eq(studentsTable.schoolId, ctx.schoolId!),
          eq(studentsTable.id, params.data.studentId),
        ),
      );
    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }
    if (
      ctx.role === "teacher" &&
      (!student.classId || !(await teacherHandlesClass(ctx, student.classId)))
    ) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    let className: string | null = null;
    if (student.classId) {
      const [c] = await db
        .select()
        .from(classesTable)
        .where(eq(classesTable.id, student.classId));
      className = c?.name ?? null;
    }
    const exams = student.classId
      ? await db
          .select()
          .from(examsTable)
          .where(
            and(
              eq(examsTable.schoolId, ctx.schoolId!),
              eq(examsTable.classId, student.classId),
            ),
          )
      : [];
    const examIds = exams.map((e) => e.id);
    const grades = examIds.length
      ? await db
          .select()
          .from(gradesTable)
          .where(
            and(
              eq(gradesTable.studentId, student.id),
              inArray(gradesTable.examId, examIds),
            ),
          )
      : [];
    const gradeByExam = new Map(grades.map((g) => [g.examId, g.marks]));

    const subjectCache = new Map<string, string>();
    const items = [];
    let totalPct = 0;
    let counted = 0;
    let termName: string | null = null;
    for (const e of exams) {
      let subjectName = "General";
      if (e.subjectId) {
        if (!subjectCache.has(e.subjectId)) {
          const [s] = await db
            .select()
            .from(subjectsTable)
            .where(eq(subjectsTable.id, e.subjectId));
          subjectCache.set(e.subjectId, s?.name ?? "General");
        }
        subjectName = subjectCache.get(e.subjectId)!;
      }
      if (e.termId && !termName) {
        const [t] = await db
          .select()
          .from(termsTable)
          .where(eq(termsTable.id, e.termId));
        termName = t?.name ?? null;
      }
      const marks = gradeByExam.get(e.id) ?? null;
      const pct = marks != null ? (marks / e.maxMarks) * 100 : null;
      if (pct != null) {
        totalPct += pct;
        counted += 1;
      }
      items.push({
        subjectName,
        examName: e.name,
        marks,
        maxMarks: e.maxMarks,
        grade: pct != null ? gradeLetter(pct) : null,
      });
    }
    const averagePercent =
      counted > 0 ? Math.round((totalPct / counted) * 10) / 10 : null;
    res.json(
      GetReportCardResponse.parse({
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        className,
        termName,
        items,
        averagePercent,
        overallGrade: averagePercent != null ? gradeLetter(averagePercent) : null,
      }),
    );
  },
);

// ── Grade Config ─────────────────────────────────────────────────────────────

router.get("/grade-config", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const items = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);
  res.json(items.map(i => ({
    id: i.id, label: i.label, minPercent: i.minPercent, maxPercent: i.maxPercent,
    gpa: i.gpa, colorHex: i.colorHex ?? null,
  })));
});

router.put("/grade-config", async (req, res): Promise<void> => {
  const schema = z.object({
    items: z.array(z.object({
      label: z.string().min(1),
      minPercent: z.number().min(0).max(100),
      maxPercent: z.number().min(0).max(100),
      gpa: z.number().min(0).max(4),
      colorHex: z.string().nullish(),
    })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  await db.delete(gradeConfigTable).where(eq(gradeConfigTable.schoolId, ctx.schoolId!));
  if (parsed.data.items.length > 0) {
    await db.insert(gradeConfigTable).values(
      parsed.data.items.map(i => ({
        schoolId: ctx.schoolId!,
        label: i.label,
        minPercent: i.minPercent,
        maxPercent: i.maxPercent,
        gpa: i.gpa,
        colorHex: i.colorHex ?? null,
      }))
    );
  }
  const updated = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);
  res.json(updated.map(i => ({
    id: i.id, label: i.label, minPercent: i.minPercent, maxPercent: i.maxPercent,
    gpa: i.gpa, colorHex: i.colorHex ?? null,
  })));
});

// ── Timetable helpers ────────────────────────────────────────────────────────

async function enrichTimetableRow(
  schoolId: string,
  r: typeof timetableTable.$inferSelect,
) {
  const [c] = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable)
    .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, r.classId)));
  let subjectName: string | null = null;
  if (r.subjectId) {
    const [s] = await db.select({ name: subjectsTable.name }).from(subjectsTable)
      .where(and(eq(subjectsTable.schoolId, schoolId), eq(subjectsTable.id, r.subjectId)));
    subjectName = s?.name ?? null;
  }
  let roomName: string | null = null;
  if (r.roomId) {
    const [rm] = await db.select({ name: timetableRoomsTable.name }).from(timetableRoomsTable)
      .where(and(eq(timetableRoomsTable.schoolId, schoolId), eq(timetableRoomsTable.id, r.roomId)));
    roomName = rm?.name ?? null;
  }
  return {
    id: r.id,
    schoolId: r.schoolId,
    classId: r.classId,
    className: c?.name ?? "",
    subjectId: r.subjectId ?? null,
    subjectName,
    teacherId: r.teacherId ?? null,
    teacherName: await teacherName(schoolId, r.teacherId),
    dayOfWeek: r.dayOfWeek,
    startTime: r.startTime,
    endTime: r.endTime,
    room: r.room ?? null,
    periodId: r.periodId ?? null,
    roomId: r.roomId ?? null,
    roomName,
    subjectColor: r.subjectColor ?? null,
    notes: r.notes ?? null,
    sectionId: r.sectionId ?? null,
  };
}

const TimetableEntryInputSchema = z.object({
  classId: z.string(),
  subjectId: z.string().nullish(),
  teacherId: z.string().nullish(),
  dayOfWeek: z.number().int().min(1).max(7),
  startTime: z.string(),
  endTime: z.string(),
  room: z.string().nullish(),
  periodId: z.string().nullish(),
  roomId: z.string().nullish(),
  subjectColor: z.string().nullish(),
  notes: z.string().nullish(),
  sectionId: z.string().nullish(),
});

// ── GET /timetable ────────────────────────────────────────────────────────────

router.get("/timetable", async (req, res): Promise<void> => {
  const q = GetTimetableQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(timetableTable.schoolId, ctx.schoolId!)];
  if (q.data.classId) conds.push(eq(timetableTable.classId, q.data.classId));
  if (ctx.role === "teacher") {
    if (!ctx.staffId) { res.status(403).json({ error: "Forbidden" }); return; }
    conds.push(eq(timetableTable.teacherId, ctx.staffId));
  } else if (q.data.teacherId) {
    conds.push(eq(timetableTable.teacherId, q.data.teacherId));
  }
  const rows = await db.select().from(timetableTable)
    .where(and(...conds))
    .orderBy(timetableTable.dayOfWeek, timetableTable.startTime);
  const data = await Promise.all(rows.map((r) => enrichTimetableRow(ctx.schoolId!, r)));
  res.json(data);
});

// ── POST /timetable ───────────────────────────────────────────────────────────

router.post("/timetable", async (req, res): Promise<void> => {
  const parsed = TimetableEntryInputSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [cls] = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable).where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, b.classId)));
  if (!cls) { res.status(400).json({ error: "classId does not belong to this school" }); return; }
  const [r] = await db.insert(timetableTable).values({
    schoolId: ctx.schoolId!,
    classId: b.classId,
    subjectId: b.subjectId ?? null,
    teacherId: b.teacherId ?? null,
    dayOfWeek: b.dayOfWeek,
    startTime: b.startTime,
    endTime: b.endTime,
    room: b.room ?? null,
    periodId: b.periodId ?? null,
    roomId: b.roomId ?? null,
    subjectColor: b.subjectColor ?? null,
    notes: b.notes ?? null,
    sectionId: b.sectionId ?? null,
  }).returning();
  res.status(201).json(await enrichTimetableRow(ctx.schoolId!, r));
});

// ── GET /timetable/workload ───────────────────────────────────────────────────

router.get("/timetable/workload", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select().from(timetableTable)
    .where(eq(timetableTable.schoolId, ctx.schoolId!));
  const byTeacher = new Map<string, { classIds: Set<string>; classNames: Map<string, string>; subjectNames: Set<string>; count: number }>();
  for (const r of rows) {
    if (!r.teacherId) continue;
    if (!byTeacher.has(r.teacherId)) {
      byTeacher.set(r.teacherId, { classIds: new Set(), classNames: new Map(), subjectNames: new Set(), count: 0 });
    }
    const entry = byTeacher.get(r.teacherId)!;
    entry.classIds.add(r.classId);
    entry.count += 1;
  }
  const allClasses = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!));
  const classMap = new Map(allClasses.map((c) => [c.id, c.name]));
  const allSubjects = await db.select({ id: subjectsTable.id, name: subjectsTable.name })
    .from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!));
  const subjectMap = new Map(allSubjects.map((s) => [s.id, s.name]));
  for (const r of rows) {
    if (!r.teacherId || !r.subjectId) continue;
    const entry = byTeacher.get(r.teacherId);
    if (!entry) continue;
    const subjectName = subjectMap.get(r.subjectId);
    if (subjectName) entry.subjectNames.add(subjectName);
    const className = classMap.get(r.classId);
    if (className) entry.classNames.set(r.classId, className);
  }
  const result = await Promise.all(
    Array.from(byTeacher.entries()).map(async ([tid, d]) => ({
      teacherId: tid,
      teacherName: (await teacherName(ctx.schoolId!, tid)) ?? tid,
      periodsPerWeek: d.count,
      classNames: Array.from(d.classNames.values()),
      subjectNames: Array.from(d.subjectNames),
    })),
  );
  result.sort((a, b) => b.periodsPerWeek - a.periodsPerWeek);
  res.json(result);
});

// ── GET/POST /timetable/periods ───────────────────────────────────────────────

router.get("/timetable/periods", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const periods = await db.select().from(timetablePeriodsTable)
    .where(eq(timetablePeriodsTable.schoolId, ctx.schoolId!))
    .orderBy(timetablePeriodsTable.sequence, timetablePeriodsTable.startTime);
  res.json(periods);
});

router.post("/timetable/periods", async (req, res): Promise<void> => {
  const schema = z.object({
    name: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    isBreak: z.boolean().optional().default(false),
    sequence: z.number().int().optional().default(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const [r] = await db.insert(timetablePeriodsTable).values({
    schoolId: ctx.schoolId!,
    name: parsed.data.name,
    startTime: parsed.data.startTime,
    endTime: parsed.data.endTime,
    isBreak: parsed.data.isBreak,
    sequence: parsed.data.sequence,
  }).returning();
  res.status(201).json(r);
});

router.put("/timetable/periods/:periodId", async (req, res): Promise<void> => {
  const schema = z.object({
    name: z.string().optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    isBreak: z.boolean().optional(),
    sequence: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const { periodId } = req.params as { periodId: string };
  const [r] = await db.update(timetablePeriodsTable)
    .set(parsed.data)
    .where(and(eq(timetablePeriodsTable.schoolId, ctx.schoolId!), eq(timetablePeriodsTable.id, periodId)))
    .returning();
  if (!r) { res.status(404).json({ error: "Not found" }); return; }
  res.json(r);
});

router.delete("/timetable/periods/:periodId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { periodId } = req.params as { periodId: string };
  await db.delete(timetablePeriodsTable)
    .where(and(eq(timetablePeriodsTable.schoolId, ctx.schoolId!), eq(timetablePeriodsTable.id, periodId)));
  res.sendStatus(204);
});

// ── GET/POST/DELETE /timetable/rooms ─────────────────────────────────────────

router.get("/timetable/rooms", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rooms = await db.select().from(timetableRoomsTable)
    .where(eq(timetableRoomsTable.schoolId, ctx.schoolId!))
    .orderBy(timetableRoomsTable.name);
  res.json(rooms);
});

router.post("/timetable/rooms", async (req, res): Promise<void> => {
  const schema = z.object({
    name: z.string(),
    type: z.string().optional().default("classroom"),
    capacity: z.number().int().nullish(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const [r] = await db.insert(timetableRoomsTable).values({
    schoolId: ctx.schoolId!,
    name: parsed.data.name,
    type: parsed.data.type,
    capacity: parsed.data.capacity ?? null,
  }).returning();
  res.status(201).json(r);
});

router.delete("/timetable/rooms/:roomId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { roomId } = req.params as { roomId: string };
  await db.delete(timetableRoomsTable)
    .where(and(eq(timetableRoomsTable.schoolId, ctx.schoolId!), eq(timetableRoomsTable.id, roomId)));
  res.sendStatus(204);
});

// ── POST /timetable/bulk ──────────────────────────────────────────────────────

router.post("/timetable/bulk", async (req, res): Promise<void> => {
  const schema = z.object({
    classId: z.string(),
    clearExisting: z.boolean().optional().default(false),
    entries: z.array(TimetableEntryInputSchema),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const { classId, clearExisting, entries } = parsed.data;
  let cleared = 0;
  if (clearExisting) {
    const del = await db.delete(timetableTable)
      .where(and(eq(timetableTable.schoolId, ctx.schoolId!), eq(timetableTable.classId, classId)));
    cleared = del.rowCount ?? 0;
  }
  if (entries.length > 0) {
    await db.insert(timetableTable).values(
      entries.map((e) => ({
        schoolId: ctx.schoolId!,
        classId,
        subjectId: e.subjectId ?? null,
        teacherId: e.teacherId ?? null,
        dayOfWeek: e.dayOfWeek,
        startTime: e.startTime,
        endTime: e.endTime,
        room: e.room ?? null,
        periodId: e.periodId ?? null,
        roomId: e.roomId ?? null,
        subjectColor: e.subjectColor ?? null,
        notes: e.notes ?? null,
        sectionId: e.sectionId ?? null,
      })),
    );
  }
  res.json({ created: entries.length, cleared });
});

// ── PUT /timetable/:entryId ───────────────────────────────────────────────────

router.put("/timetable/:entryId", async (req, res): Promise<void> => {
  const parsed = TimetableEntryInputSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const { entryId } = req.params as { entryId: string };
  const update: Record<string, unknown> = {};
  const b = parsed.data;
  if (b.subjectId !== undefined) update.subjectId = b.subjectId ?? null;
  if (b.teacherId !== undefined) update.teacherId = b.teacherId ?? null;
  if (b.dayOfWeek !== undefined) update.dayOfWeek = b.dayOfWeek;
  if (b.startTime !== undefined) update.startTime = b.startTime;
  if (b.endTime !== undefined) update.endTime = b.endTime;
  if (b.room !== undefined) update.room = b.room ?? null;
  if (b.periodId !== undefined) update.periodId = b.periodId ?? null;
  if (b.roomId !== undefined) update.roomId = b.roomId ?? null;
  if (b.subjectColor !== undefined) update.subjectColor = b.subjectColor ?? null;
  if (b.notes !== undefined) update.notes = b.notes ?? null;
  if (b.sectionId !== undefined) update.sectionId = b.sectionId ?? null;
  const [r] = await db.update(timetableTable)
    .set(update)
    .where(and(eq(timetableTable.schoolId, ctx.schoolId!), eq(timetableTable.id, entryId)))
    .returning();
  if (!r) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichTimetableRow(ctx.schoolId!, r));
});

// ── DELETE /timetable/:entryId ────────────────────────────────────────────────

router.delete("/timetable/:entryId", async (req, res): Promise<void> => {
  const params = DeleteTimetableEntryParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const ctx = getCtx(req);
  await db.delete(timetableTable)
    .where(and(eq(timetableTable.schoolId, ctx.schoolId!), eq(timetableTable.id, params.data.entryId)));
  res.sendStatus(204);
});

export default router;
