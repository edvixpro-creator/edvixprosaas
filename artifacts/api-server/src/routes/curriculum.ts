import { Router, type IRouter } from "express";
import { eq, and, desc, asc, sql, inArray, gte, lte } from "drizzle-orm";
import {
  db,
  curriculumMapsTable,
  curriculumChaptersTable,
  curriculumTopicsTable,
  lessonPlansTable,
  curriculumResourcesTable,
  topicProgressTable,
  academicSessionsTable,
  sessionVacationsTable,
  staffTable,
  classesTable,
  subjectsTable,
  termsTable,
  curriculumSubjectTeachersTable,
} from "@workspace/db";
import { requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();

// ─────────────────────────────────────────────────────────────────────────────
// CURRICULUM ANALYTICS  (must be before /:id routes)
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/analytics", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const sid = ctx.schoolId!;

  const [maps, chapters, topics, lessonPlans, progress] = await Promise.all([
    db.select().from(curriculumMapsTable).where(eq(curriculumMapsTable.schoolId, sid)),
    db.select().from(curriculumChaptersTable).where(eq(curriculumChaptersTable.schoolId, sid)),
    db.select().from(curriculumTopicsTable).where(eq(curriculumTopicsTable.schoolId, sid)),
    db.select().from(lessonPlansTable).where(eq(lessonPlansTable.schoolId, sid)),
    db.select().from(topicProgressTable).where(eq(topicProgressTable.schoolId, sid)),
  ]);

  const totalTopics = topics.length;
  const completedTopics = progress.length;
  const overallCompletion = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const lpByStatus = lessonPlans.reduce((acc: Record<string, number>, lp) => {
    acc[lp.status] = (acc[lp.status] || 0) + 1;
    return acc;
  }, {});

  const mapsByStatus = maps.reduce((acc: Record<string, number>, m) => {
    acc[m.status] = (acc[m.status] || 0) + 1;
    return acc;
  }, {});

  // Per-subject completion
  const subjectIds = [...new Set(maps.map(m => m.subjectId))];
  const subjectList = subjectIds.length > 0
    ? await db.select().from(subjectsTable).where(inArray(subjectsTable.id, subjectIds))
    : [];

  const subjectCompletion = subjectList.map(sub => {
    const subMaps = maps.filter(m => m.subjectId === sub.id);
    const subTopicIds = topics.filter(t => subMaps.some(m => m.id === t.curriculumId)).map(t => t.id);
    const subCompleted = progress.filter(p => subTopicIds.includes(p.topicId)).length;
    return {
      subjectId: sub.id,
      subjectName: sub.name,
      totalTopics: subTopicIds.length,
      completedTopics: subCompleted,
      percentage: subTopicIds.length > 0 ? Math.round((subCompleted / subTopicIds.length) * 100) : 0,
    };
  });

  res.json({
    totalMaps: maps.length,
    totalChapters: chapters.length,
    totalTopics,
    completedTopics,
    overallCompletion,
    totalLessonPlans: lessonPlans.length,
    lessonPlansByStatus: lpByStatus,
    mapsByStatus,
    subjectCompletion,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// CURRICULUM SUBJECTS  (must be before /:id routes)
// ─────────────────────────────────────────────────────────────────────────────

// GET /curriculum/subjects — list subjects with assigned teachers
router.get("/curriculum/subjects", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const sid = schoolId!;

  const [subjects, assignments, staffAll, allClasses] = await Promise.all([
    db.select().from(subjectsTable).where(eq(subjectsTable.schoolId, sid)),
    db.select().from(curriculumSubjectTeachersTable).where(eq(curriculumSubjectTeachersTable.schoolId, sid)),
    db.select().from(staffTable).where(eq(staffTable.schoolId, sid)),
    db.select().from(classesTable).where(eq(classesTable.schoolId, sid)),
  ]);

  const classMap = new Map(allClasses.map(c => [c.id, c.name]));

  const result = subjects.map(sub => ({
    ...sub,
    passingPercentage: sub.passingPercentage != null ? Number(sub.passingPercentage) : null,
    className: sub.classId ? (classMap.get(sub.classId) ?? null) : null,
    teachers: assignments
      .filter(a => a.subjectId === sub.id)
      .map(a => {
        const staff = staffAll.find(s => s.id === a.staffId);
        return {
          assignmentId: a.id,
          staffId: a.staffId,
          classId: a.classId,
          role: a.role,
          name: staff ? `${staff.firstName} ${staff.lastName}`.trim() : "Unknown",
          designation: staff?.designation ?? "",
        };
      }),
  }));

  res.json(result);
});

// POST /curriculum/subjects — create new subject
router.post("/curriculum/subjects", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const { name, code, classId, passingPercentage } = req.body as { name: string; code?: string; classId?: string; passingPercentage?: number };
  if (!name?.trim()) { res.status(400).json({ error: "Name is required" }); return; }

  const [subject] = await db.insert(subjectsTable).values({
    schoolId: schoolId!,
    name: name.trim(),
    code: code?.trim() || null,
    classId: classId || null,
    passingPercentage: passingPercentage != null ? String(passingPercentage) : null,
  }).returning();
  res.status(201).json(subject);
});

// PUT /curriculum/subjects/:subjectId — update subject
router.put("/curriculum/subjects/:subjectId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const { subjectId } = req.params;
  const { name, code, classId, passingPercentage } = req.body as { name?: string; code?: string; classId?: string | null; passingPercentage?: number | null };

  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name.trim();
  if (code !== undefined) updates.code = code?.trim() || null;
  if (classId !== undefined) updates.classId = classId || null;
  if (passingPercentage !== undefined) updates.passingPercentage = passingPercentage != null ? String(passingPercentage) : null;

  const [updated] = await db.update(subjectsTable)
    .set(updates)
    .where(and(eq(subjectsTable.id, subjectId), eq(subjectsTable.schoolId, schoolId!)))
    .returning();

  if (!updated) { res.status(404).json({ error: "Subject not found" }); return; }
  res.json(updated);
});

// DELETE /curriculum/subjects/:subjectId — delete subject
router.delete("/curriculum/subjects/:subjectId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const { subjectId } = req.params;

  // Remove teacher assignments first
  await db.delete(curriculumSubjectTeachersTable)
    .where(and(
      eq(curriculumSubjectTeachersTable.subjectId, subjectId),
      eq(curriculumSubjectTeachersTable.schoolId, schoolId!),
    ));

  await db.delete(subjectsTable)
    .where(and(eq(subjectsTable.id, subjectId), eq(subjectsTable.schoolId, schoolId!)));

  res.status(204).end();
});

// POST /curriculum/subjects/:subjectId/teachers — assign teacher to subject
router.post("/curriculum/subjects/:subjectId/teachers", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const { subjectId } = req.params;
  const { staffId, role, classId } = req.body as { staffId: string; role?: string; classId?: string };

  if (!staffId) { res.status(400).json({ error: "staffId is required" }); return; }

  const [existing] = await db.select()
    .from(curriculumSubjectTeachersTable)
    .where(and(
      eq(curriculumSubjectTeachersTable.schoolId, schoolId!),
      eq(curriculumSubjectTeachersTable.subjectId, subjectId),
      eq(curriculumSubjectTeachersTable.staffId, staffId),
    ))
    .limit(1);

  if (existing) {
    const [updated] = await db.update(curriculumSubjectTeachersTable)
      .set({ role: role ?? "subject_teacher", classId: classId ?? null })
      .where(eq(curriculumSubjectTeachersTable.id, existing.id))
      .returning();
    res.json(updated);
    return;
  }

  const [assignment] = await db.insert(curriculumSubjectTeachersTable).values({
    schoolId: schoolId!,
    subjectId,
    staffId,
    classId: classId ?? null,
    role: role ?? "subject_teacher",
  }).returning();

  res.status(201).json(assignment);
});

// DELETE /curriculum/subjects/:subjectId/teachers/:assignmentId — remove assignment
router.delete("/curriculum/subjects/:subjectId/teachers/:assignmentId", requireRole("school_admin"), async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  const { assignmentId } = req.params;

  await db.delete(curriculumSubjectTeachersTable)
    .where(and(
      eq(curriculumSubjectTeachersTable.id, assignmentId),
      eq(curriculumSubjectTeachersTable.schoolId, schoolId!),
    ));

  res.status(204).end();
});

// POST /curriculum/ai — AI curriculum assistant (must be before /:id)
router.post("/curriculum/ai", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const sid = ctx.schoolId!;
  const { message, context: userContext, history } = req.body as {
    message: string;
    context?: { subjectName?: string; className?: string; chapter?: string };
    history?: { role: string; content: string }[];
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { res.status(503).json({ error: "AI service not configured" }); return; }

  const systemPrompt = `You are an expert curriculum planning assistant for EdvixPro School ERP.
You help school administrators and teachers plan comprehensive, educationally-sound curricula.
${userContext?.subjectName ? `Subject: ${userContext.subjectName}` : ""}
${userContext?.className ? `Class: ${userContext.className}` : ""}
${userContext?.chapter ? `Chapter: ${userContext.chapter}` : ""}

You can:
- Suggest chapter and topic breakdowns for any subject
- Create learning outcomes aligned to Bloom's taxonomy
- Suggest lesson plan structures and activities
- Recommend teaching resources and assessment strategies
- Provide bilingual content (English and Urdu) suggestions
- Help track curriculum completion and identify gaps
- Suggest differentiated learning strategies

Respond in clear, structured English. When asked for Urdu content, provide it in Urdu script.
Keep responses practical and suitable for a Pakistani school context.`;

  // Build Gemini contents array (no system role — prepend as first user turn)
  const historySlice = (history || []).slice(-8);
  const contents: { role: string; parts: { text: string }[] }[] = [
    { role: "user", parts: [{ text: systemPrompt + "\n\nUser: " + (historySlice.length === 0 ? message : historySlice[0]?.content ?? message) }] },
    { role: "model", parts: [{ text: "Understood. I'm ready to assist with curriculum planning." }] },
    ...historySlice.slice(1).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  // If no history, simplify to just the combined first message
  const finalContents = historySlice.length === 0
    ? [{ role: "user", parts: [{ text: systemPrompt + "\n\n" + message }] }]
    : contents;

  const aiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: finalContents, generationConfig: { maxOutputTokens: 1200 } }),
    }
  );
  if (!aiRes.ok) {
    const errText = await aiRes.text();
    console.error("Gemini error:", errText);
    res.status(502).json({ error: "AI request failed", detail: errText });
    return;
  }
  const data = await aiRes.json() as { candidates: { content: { parts: { text: string }[] } }[] };
  const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "";
  res.json({ reply });
});

// ─────────────────────────────────────────────────────────────────────────────
// CURRICULUM MAPS
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/maps", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { classId, subjectId, termId, academicYear, status } = req.query as Record<string, string>;
  const conds: ReturnType<typeof eq>[] = [eq(curriculumMapsTable.schoolId, ctx.schoolId!)];
  if (classId)      conds.push(eq(curriculumMapsTable.classId, classId));
  if (subjectId)    conds.push(eq(curriculumMapsTable.subjectId, subjectId));
  if (termId)       conds.push(eq(curriculumMapsTable.termId, termId));
  if (academicYear) conds.push(eq(curriculumMapsTable.academicYear, academicYear));
  if (status)       conds.push(eq(curriculumMapsTable.status, status));

  const maps = await db.select().from(curriculumMapsTable)
    .where(and(...conds as any))
    .orderBy(asc(curriculumMapsTable.createdAt));

  // Enrich with class/subject/term names
  const classIds   = [...new Set(maps.map(m => m.classId))];
  const subjectIds = [...new Set(maps.map(m => m.subjectId))];
  const termIds    = [...new Set(maps.filter(m => m.termId).map(m => m.termId!))];

  const [classes, subjects, terms] = await Promise.all([
    classIds.length   ? db.select().from(classesTable).where(inArray(classesTable.id, classIds)) : [],
    subjectIds.length ? db.select().from(subjectsTable).where(inArray(subjectsTable.id, subjectIds)) : [],
    termIds.length    ? db.select().from(termsTable).where(inArray(termsTable.id, termIds)) : [],
  ]);

  const classMap   = Object.fromEntries(classes.map(c => [c.id, c.name]));
  const subjectMap = Object.fromEntries(subjects.map(s => [s.id, s.name]));
  const termMap    = Object.fromEntries(terms.map(t => [t.id, t.name]));

  res.json(maps.map(m => ({
    ...m,
    className:   classMap[m.classId]   || null,
    subjectName: subjectMap[m.subjectId] || null,
    termName:    m.termId ? termMap[m.termId] || null : null,
  })));
});

router.post("/curriculum/maps", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { subjectId, classId, termId, academicYear, title, titleUrdu, description, language, totalPeriods } = req.body;
  const [map] = await db.insert(curriculumMapsTable).values({
    schoolId: ctx.schoolId!,
    subjectId, classId,
    termId: termId || null,
    academicYear,
    title,
    titleUrdu: titleUrdu || null,
    description: description || null,
    language: language || "english",
    totalPeriods: Number(totalPeriods) || 0,
    createdBy: ctx.userId || null,
  }).returning();
  res.json(map);
});

router.get("/curriculum/maps/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [map] = await db.select().from(curriculumMapsTable)
    .where(and(eq(curriculumMapsTable.id, req.params.id), eq(curriculumMapsTable.schoolId, ctx.schoolId!)));
  if (!map) { res.status(404).json({ error: "Not found" }); return; }
  res.json(map);
});

router.put("/curriculum/maps/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, titleUrdu, description, language, totalPeriods, status, termId } = req.body;
  const [map] = await db.update(curriculumMapsTable)
    .set({
      ...(title !== undefined && { title }),
      ...(titleUrdu !== undefined && { titleUrdu }),
      ...(description !== undefined && { description }),
      ...(language !== undefined && { language }),
      ...(totalPeriods !== undefined && { totalPeriods: Number(totalPeriods) }),
      ...(status !== undefined && { status }),
      ...(termId !== undefined && { termId: termId || null }),
      updatedAt: new Date(),
    })
    .where(and(eq(curriculumMapsTable.id, req.params.id), eq(curriculumMapsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!map) { res.status(404).json({ error: "Not found" }); return; }
  res.json(map);
});

router.delete("/curriculum/maps/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(curriculumMapsTable)
    .where(and(eq(curriculumMapsTable.id, req.params.id), eq(curriculumMapsTable.schoolId, ctx.schoolId!)));
  res.json({ success: true });
});

router.post("/curriculum/maps/:id/approve", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [map] = await db.update(curriculumMapsTable)
    .set({ status: "active", approvedBy: ctx.userId || null, approvedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(curriculumMapsTable.id, req.params.id), eq(curriculumMapsTable.schoolId, ctx.schoolId!)))
    .returning();
  res.json(map);
});

// ─────────────────────────────────────────────────────────────────────────────
// CHAPTERS
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/maps/:id/chapters", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const chapters = await db.select().from(curriculumChaptersTable)
    .where(and(
      eq(curriculumChaptersTable.curriculumId, req.params.id),
      eq(curriculumChaptersTable.schoolId, ctx.schoolId!),
    ))
    .orderBy(asc(curriculumChaptersTable.sequence));
  res.json(chapters);
});

router.post("/curriculum/maps/:id/chapters", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, titleUrdu, description, sequence, estimatedPeriods } = req.body;
  const [ch] = await db.insert(curriculumChaptersTable).values({
    schoolId: ctx.schoolId!,
    curriculumId: req.params.id,
    title, titleUrdu: titleUrdu || null,
    description: description || null,
    sequence: Number(sequence) || 1,
    estimatedPeriods: Number(estimatedPeriods) || 0,
  }).returning();
  res.json(ch);
});

router.put("/curriculum/chapters/:chapterId", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, titleUrdu, description, sequence, estimatedPeriods, status } = req.body;
  const [ch] = await db.update(curriculumChaptersTable)
    .set({
      ...(title !== undefined && { title }),
      ...(titleUrdu !== undefined && { titleUrdu }),
      ...(description !== undefined && { description }),
      ...(sequence !== undefined && { sequence: Number(sequence) }),
      ...(estimatedPeriods !== undefined && { estimatedPeriods: Number(estimatedPeriods) }),
      ...(status !== undefined && { status }),
      updatedAt: new Date(),
    })
    .where(and(eq(curriculumChaptersTable.id, req.params.chapterId), eq(curriculumChaptersTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!ch) { res.status(404).json({ error: "Not found" }); return; }
  res.json(ch);
});

router.delete("/curriculum/chapters/:chapterId", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(curriculumChaptersTable)
    .where(and(eq(curriculumChaptersTable.id, req.params.chapterId), eq(curriculumChaptersTable.schoolId, ctx.schoolId!)));
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// TOPICS
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/chapters/:chapterId/topics", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const topics = await db.select().from(curriculumTopicsTable)
    .where(and(
      eq(curriculumTopicsTable.chapterId, req.params.chapterId),
      eq(curriculumTopicsTable.schoolId, ctx.schoolId!),
    ))
    .orderBy(asc(curriculumTopicsTable.sequence));

  // Attach progress for each topic per class
  const topicIds = topics.map(t => t.id);
  const progress = topicIds.length > 0
    ? await db.select().from(topicProgressTable).where(inArray(topicProgressTable.topicId, topicIds))
    : [];

  const progressByTopic: Record<string, typeof progress> = {};
  for (const p of progress) {
    if (!progressByTopic[p.topicId]) progressByTopic[p.topicId] = [];
    progressByTopic[p.topicId].push(p);
  }

  res.json(topics.map(t => ({ ...t, progress: progressByTopic[t.id] || [] })));
});

router.post("/curriculum/chapters/:chapterId/topics", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { curriculumId, title, titleUrdu, description, type, sequence, estimatedPeriods,
    learningOutcomes, learningOutcomesUrdu, resources, assessmentType } = req.body;
  const [topic] = await db.insert(curriculumTopicsTable).values({
    schoolId: ctx.schoolId!,
    curriculumId,
    chapterId: req.params.chapterId,
    title, titleUrdu: titleUrdu || null,
    description: description || null,
    type: type || "theory",
    sequence: Number(sequence) || 1,
    estimatedPeriods: Number(estimatedPeriods) || 1,
    learningOutcomes: learningOutcomes ? JSON.stringify(learningOutcomes) : null,
    learningOutcomesUrdu: learningOutcomesUrdu ? JSON.stringify(learningOutcomesUrdu) : null,
    resources: resources ? JSON.stringify(resources) : null,
    assessmentType: assessmentType || null,
  }).returning();
  res.json(topic);
});

router.put("/curriculum/topics/:topicId", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, titleUrdu, description, type, sequence, estimatedPeriods,
    learningOutcomes, learningOutcomesUrdu, resources, assessmentType, status } = req.body;
  const [topic] = await db.update(curriculumTopicsTable)
    .set({
      ...(title !== undefined && { title }),
      ...(titleUrdu !== undefined && { titleUrdu }),
      ...(description !== undefined && { description }),
      ...(type !== undefined && { type }),
      ...(sequence !== undefined && { sequence: Number(sequence) }),
      ...(estimatedPeriods !== undefined && { estimatedPeriods: Number(estimatedPeriods) }),
      ...(learningOutcomes !== undefined && { learningOutcomes: JSON.stringify(learningOutcomes) }),
      ...(learningOutcomesUrdu !== undefined && { learningOutcomesUrdu: JSON.stringify(learningOutcomesUrdu) }),
      ...(resources !== undefined && { resources: JSON.stringify(resources) }),
      ...(assessmentType !== undefined && { assessmentType }),
      ...(status !== undefined && { status }),
      updatedAt: new Date(),
    })
    .where(and(eq(curriculumTopicsTable.id, req.params.topicId), eq(curriculumTopicsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!topic) { res.status(404).json({ error: "Not found" }); return; }
  res.json(topic);
});

router.delete("/curriculum/topics/:topicId", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(curriculumTopicsTable)
    .where(and(eq(curriculumTopicsTable.id, req.params.topicId), eq(curriculumTopicsTable.schoolId, ctx.schoolId!)));
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// LESSON PLANS
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/lesson-plans", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { classId, subjectId, teacherId, status, date } = req.query as Record<string, string>;
  const conds: ReturnType<typeof eq>[] = [eq(lessonPlansTable.schoolId, ctx.schoolId!)];
  if (classId)   conds.push(eq(lessonPlansTable.classId, classId));
  if (subjectId) conds.push(eq(lessonPlansTable.subjectId, subjectId));
  if (teacherId) conds.push(eq(lessonPlansTable.teacherId, teacherId));
  if (status)    conds.push(eq(lessonPlansTable.status, status));
  if (date)      conds.push(eq(lessonPlansTable.date, date));

  const plans = await db.select().from(lessonPlansTable)
    .where(and(...conds as any))
    .orderBy(desc(lessonPlansTable.date));

  const classIds   = [...new Set(plans.map(p => p.classId))];
  const subjectIds = [...new Set(plans.map(p => p.subjectId))];
  const teacherIds = [...new Set(plans.map(p => p.teacherId))];

  const topicIds   = [...new Set(plans.map(p => p.topicId).filter(Boolean))] as string[];

  const [classes, subjects, teachers, topicRows] = await Promise.all([
    classIds.length   ? db.select().from(classesTable).where(inArray(classesTable.id, classIds)) : [],
    subjectIds.length ? db.select().from(subjectsTable).where(inArray(subjectsTable.id, subjectIds)) : [],
    teacherIds.length ? db.select().from(staffTable).where(inArray(staffTable.id, teacherIds)) : [],
    topicIds.length   ? db.select().from(curriculumTopicsTable).where(inArray(curriculumTopicsTable.id, topicIds)) : [],
  ]);

  const chapterIds = [...new Set((topicRows as typeof topicRows).map(t => t.chapterId).filter(Boolean))] as string[];
  const chapterRows = chapterIds.length
    ? await db.select().from(curriculumChaptersTable).where(inArray(curriculumChaptersTable.id, chapterIds))
    : [];

  const classMap   = Object.fromEntries(classes.map(c => [c.id, c.name]));
  const subjectMap = Object.fromEntries(subjects.map(s => [s.id, s.name]));
  const teacherMap = Object.fromEntries(teachers.map(t => [t.id, `${t.firstName} ${t.lastName}`]));
  const topicMap   = Object.fromEntries((topicRows as typeof topicRows).map(t => [t.id, t]));
  const chapterMap = Object.fromEntries(chapterRows.map(c => [c.id, c]));

  res.json(plans.map(p => {
    const topic   = p.topicId ? topicMap[p.topicId] : null;
    const chapter = topic     ? chapterMap[topic.chapterId] : null;
    return {
      ...p,
      className:       classMap[p.classId]     || null,
      subjectName:     subjectMap[p.subjectId] || null,
      teacherName:     teacherMap[p.teacherId] || null,
      topicName:       topic?.title            || null,
      chapterId:       topic?.chapterId        || null,
      chapterName:     chapter?.title          || null,
      chapterSequence: chapter?.sequence       || null,
    };
  }));
});

router.post("/curriculum/lesson-plans", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const {
    curriculumId, topicId, classId, subjectId, teacherId,
    title, date, startTime, endTime, duration,
    objectives, objectivesUrdu, previousKnowledge,
    activities, materials, assessment, homework,
    differentiationNotes, notes, language,
  } = req.body;
  const [plan] = await db.insert(lessonPlansTable).values({
    schoolId: ctx.schoolId!,
    curriculumId: curriculumId || null,
    topicId: topicId || null,
    classId, subjectId,
    teacherId: teacherId || ctx.userId!,
    title, date,
    startTime: startTime || null,
    endTime: endTime || null,
    duration: duration ? Number(duration) : null,
    objectives: objectives || null,
    objectivesUrdu: objectivesUrdu || null,
    previousKnowledge: previousKnowledge || null,
    activities: activities ? JSON.stringify(activities) : null,
    materials: materials ? JSON.stringify(materials) : null,
    assessment: assessment || null,
    homework: homework || null,
    differentiationNotes: differentiationNotes || null,
    notes: notes || null,
    language: language || "english",
  }).returning();
  res.json(plan);
});

router.get("/curriculum/lesson-plans/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [plan] = await db.select().from(lessonPlansTable)
    .where(and(eq(lessonPlansTable.id, req.params.id), eq(lessonPlansTable.schoolId, ctx.schoolId!)));
  if (!plan) { res.status(404).json({ error: "Not found" }); return; }
  res.json(plan);
});

router.put("/curriculum/lesson-plans/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const allowed = [
    "title","date","startTime","endTime","duration","objectives","objectivesUrdu",
    "previousKnowledge","activities","materials","assessment","homework",
    "differentiationNotes","notes","language","classId","subjectId","topicId","curriculumId",
  ] as const;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = ["activities","materials"].includes(key)
        ? (req.body[key] ? JSON.stringify(req.body[key]) : null)
        : req.body[key];
    }
  }
  const [plan] = await db.update(lessonPlansTable)
    .set(updates as any)
    .where(and(eq(lessonPlansTable.id, req.params.id), eq(lessonPlansTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!plan) { res.status(404).json({ error: "Not found" }); return; }
  res.json(plan);
});

router.delete("/curriculum/lesson-plans/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(lessonPlansTable)
    .where(and(eq(lessonPlansTable.id, req.params.id), eq(lessonPlansTable.schoolId, ctx.schoolId!)));
  res.json({ success: true });
});

router.post("/curriculum/lesson-plans/:id/submit", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [plan] = await db.update(lessonPlansTable)
    .set({ status: "submitted", submittedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(lessonPlansTable.id, req.params.id), eq(lessonPlansTable.schoolId, ctx.schoolId!)))
    .returning();
  res.json(plan);
});

router.post("/curriculum/lesson-plans/:id/approve", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { reviewerNotes } = req.body;
  const [plan] = await db.update(lessonPlansTable)
    .set({
      status: "approved",
      approvedBy: ctx.userId || null,
      approvedAt: new Date(),
      reviewerNotes: reviewerNotes || null,
      updatedAt: new Date(),
    })
    .where(and(eq(lessonPlansTable.id, req.params.id), eq(lessonPlansTable.schoolId, ctx.schoolId!)))
    .returning();
  res.json(plan);
});

router.post("/curriculum/lesson-plans/:id/reject", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { reviewerNotes } = req.body;
  const [plan] = await db.update(lessonPlansTable)
    .set({
      status: "rejected",
      rejectedBy: ctx.userId || null,
      rejectedAt: new Date(),
      reviewerNotes: reviewerNotes || null,
      updatedAt: new Date(),
    })
    .where(and(eq(lessonPlansTable.id, req.params.id), eq(lessonPlansTable.schoolId, ctx.schoolId!)))
    .returning();
  res.json(plan);
});

// ─────────────────────────────────────────────────────────────────────────────
// RESOURCES
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/resources", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { curriculumId, topicId, lessonPlanId, type, language } = req.query as Record<string, string>;
  const conds: ReturnType<typeof eq>[] = [eq(curriculumResourcesTable.schoolId, ctx.schoolId!)];
  if (curriculumId) conds.push(eq(curriculumResourcesTable.curriculumId, curriculumId));
  if (topicId)      conds.push(eq(curriculumResourcesTable.topicId, topicId));
  if (lessonPlanId) conds.push(eq(curriculumResourcesTable.lessonPlanId, lessonPlanId));
  if (type)         conds.push(eq(curriculumResourcesTable.type, type));
  if (language)     conds.push(eq(curriculumResourcesTable.language, language));

  const resources = await db.select().from(curriculumResourcesTable)
    .where(and(...conds as any))
    .orderBy(desc(curriculumResourcesTable.createdAt));
  res.json(resources);
});

router.post("/curriculum/resources", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const {
    curriculumId, topicId, lessonPlanId,
    title, titleUrdu, type, url, description,
    language, tags, isSharedWithStudents, isSharedWithParents,
  } = req.body;
  const [resource] = await db.insert(curriculumResourcesTable).values({
    schoolId: ctx.schoolId!,
    curriculumId: curriculumId || null,
    topicId: topicId || null,
    lessonPlanId: lessonPlanId || null,
    title, titleUrdu: titleUrdu || null,
    type: type || "link",
    url: url || null,
    description: description || null,
    language: language || "english",
    tags: tags || null,
    isSharedWithStudents: Boolean(isSharedWithStudents),
    isSharedWithParents: Boolean(isSharedWithParents),
    createdBy: ctx.userId || null,
  }).returning();
  res.json(resource);
});

router.put("/curriculum/resources/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, titleUrdu, type, url, description, language, tags, isSharedWithStudents, isSharedWithParents } = req.body;
  const [resource] = await db.update(curriculumResourcesTable)
    .set({
      ...(title !== undefined && { title }),
      ...(titleUrdu !== undefined && { titleUrdu }),
      ...(type !== undefined && { type }),
      ...(url !== undefined && { url }),
      ...(description !== undefined && { description }),
      ...(language !== undefined && { language }),
      ...(tags !== undefined && { tags }),
      ...(isSharedWithStudents !== undefined && { isSharedWithStudents: Boolean(isSharedWithStudents) }),
      ...(isSharedWithParents !== undefined && { isSharedWithParents: Boolean(isSharedWithParents) }),
      updatedAt: new Date(),
    })
    .where(and(eq(curriculumResourcesTable.id, req.params.id), eq(curriculumResourcesTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!resource) { res.status(404).json({ error: "Not found" }); return; }
  res.json(resource);
});

router.delete("/curriculum/resources/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(curriculumResourcesTable)
    .where(and(eq(curriculumResourcesTable.id, req.params.id), eq(curriculumResourcesTable.schoolId, ctx.schoolId!)));
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// TOPIC PROGRESS (Syllabus Tracking)
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/progress", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { classId, curriculumId } = req.query as Record<string, string>;
  const conds: ReturnType<typeof eq>[] = [eq(topicProgressTable.schoolId, ctx.schoolId!)];
  if (classId) conds.push(eq(topicProgressTable.classId, classId));

  const progress = await db.select().from(topicProgressTable)
    .where(and(...conds as any))
    .orderBy(desc(topicProgressTable.completedDate));

  if (curriculumId) {
    const topics = await db.select({ id: curriculumTopicsTable.id })
      .from(curriculumTopicsTable)
      .where(and(
        eq(curriculumTopicsTable.curriculumId, curriculumId),
        eq(curriculumTopicsTable.schoolId, ctx.schoolId!),
      ));
    const topicIds = new Set(topics.map(t => t.id));
    res.json(progress.filter(p => topicIds.has(p.topicId)));
    return;
  }
  res.json(progress);
});

router.post("/curriculum/progress", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { topicId, classId, teacherId, completedDate, periodsUsed, remarks, studentPerformanceNotes } = req.body;

  const [existing] = await db.select().from(topicProgressTable)
    .where(and(
      eq(topicProgressTable.topicId, topicId),
      eq(topicProgressTable.classId, classId),
    ));

  if (existing) {
    const [updated] = await db.update(topicProgressTable)
      .set({
        teacherId: teacherId || ctx.userId || null,
        completedDate: completedDate || null,
        periodsUsed: Number(periodsUsed) || 1,
        remarks: remarks || null,
        studentPerformanceNotes: studentPerformanceNotes || null,
        updatedAt: new Date(),
      })
      .where(eq(topicProgressTable.id, existing.id))
      .returning();
    res.json(updated);
    return;
  }

  const [progress] = await db.insert(topicProgressTable).values({
    schoolId: ctx.schoolId!,
    topicId, classId,
    teacherId: teacherId || ctx.userId || null,
    completedDate: completedDate || null,
    periodsUsed: Number(periodsUsed) || 1,
    remarks: remarks || null,
    studentPerformanceNotes: studentPerformanceNotes || null,
  }).returning();
  res.json(progress);
});

router.delete("/curriculum/progress/:id", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(topicProgressTable)
    .where(and(eq(topicProgressTable.id, req.params.id), eq(topicProgressTable.schoolId, ctx.schoolId!)));
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// PORTAL ACCESS (Student/Parent view — read-only)
// ─────────────────────────────────────────────────────────────────────────────
router.get("/curriculum/portal", requireRole("school_admin", "teacher", "student", "parent"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { classId, subjectId } = req.query as Record<string, string>;
  const conds: ReturnType<typeof eq>[] = [
    eq(curriculumMapsTable.schoolId, ctx.schoolId!),
    eq(curriculumMapsTable.status, "active"),
  ];
  if (classId)   conds.push(eq(curriculumMapsTable.classId, classId));
  if (subjectId) conds.push(eq(curriculumMapsTable.subjectId, subjectId));

  const maps = await db.select().from(curriculumMapsTable).where(and(...conds as any));
  const mapIds = maps.map(m => m.id);

  const [chapters, topics] = mapIds.length ? await Promise.all([
    db.select().from(curriculumChaptersTable)
      .where(inArray(curriculumChaptersTable.curriculumId, mapIds))
      .orderBy(asc(curriculumChaptersTable.sequence)),
    db.select().from(curriculumTopicsTable)
      .where(inArray(curriculumTopicsTable.curriculumId, mapIds))
      .orderBy(asc(curriculumTopicsTable.sequence)),
  ]) : [[], []];

  // Only return topics shared with students/parents
  const resources = await db.select().from(curriculumResourcesTable)
    .where(and(
      eq(curriculumResourcesTable.schoolId, ctx.schoolId!),
      eq(curriculumResourcesTable.isSharedWithStudents, true),
    ));

  res.json({ maps, chapters, topics, resources });
});

// GET /curriculum/attendance-days?startDate=&endDate=
// Returns count of distinct dates where any attendance was recorded in the range
router.get("/curriculum/attendance-days", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { startDate, endDate } = req.query as Record<string, string>;
  if (!startDate || !endDate) { res.status(400).json({ error: "startDate and endDate required" }); return; }
  const rows = await db
    .selectDistinct({ date: attendanceTable.date })
    .from(attendanceTable)
    .where(and(
      eq(attendanceTable.schoolId, ctx.schoolId!),
      gte(attendanceTable.date, startDate),
      lte(attendanceTable.date, endDate),
    ));
  res.json({ days: rows.length });
});

// ─────────────────────────────────────────────────────────────────────────────
// ACADEMIC SESSIONS
// ─────────────────────────────────────────────────────────────────────────────

router.get("/curriculum/sessions", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select().from(academicSessionsTable)
    .where(eq(academicSessionsTable.schoolId, ctx.schoolId!))
    .orderBy(desc(academicSessionsTable.createdAt));
  res.json(rows);
});

router.post("/curriculum/sessions", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { academicYear, title, sessionStart, sessionEnd, workingDaysPerWeek, notes } = req.body;
  if (!academicYear || !sessionStart || !sessionEnd) { res.status(400).json({ error: "academicYear, sessionStart, sessionEnd required" }); return; }
  const [row] = await db.insert(academicSessionsTable).values({
    schoolId: ctx.schoolId!, academicYear, title: title || "Academic Session",
    sessionStart, sessionEnd, workingDaysPerWeek: workingDaysPerWeek || 5,
    isActive: true, notes: notes || null, updatedAt: new Date(),
  }).returning();
  res.status(201).json(row);
});

router.patch("/curriculum/sessions/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { academicYear, title, sessionStart, sessionEnd, workingDaysPerWeek, isActive, notes } = req.body;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (academicYear !== undefined)      set.academicYear      = academicYear;
  if (title !== undefined)             set.title             = title;
  if (sessionStart !== undefined)      set.sessionStart      = sessionStart;
  if (sessionEnd !== undefined)        set.sessionEnd        = sessionEnd;
  if (workingDaysPerWeek !== undefined) set.workingDaysPerWeek = workingDaysPerWeek;
  if (isActive !== undefined)          set.isActive          = isActive;
  if (notes !== undefined)             set.notes             = notes;
  const [row] = await db.update(academicSessionsTable).set(set as never)
    .where(and(eq(academicSessionsTable.id, String(req.params.id)), eq(academicSessionsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/curriculum/sessions/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(sessionVacationsTable)
    .where(and(eq(sessionVacationsTable.sessionId, String(req.params.id)), eq(sessionVacationsTable.schoolId, ctx.schoolId!)));
  await db.delete(academicSessionsTable)
    .where(and(eq(academicSessionsTable.id, String(req.params.id)), eq(academicSessionsTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ─────────────────────────────────────────────────────────────────────────────
// SESSION VACATIONS
// ─────────────────────────────────────────────────────────────────────────────

router.get("/curriculum/sessions/:sessionId/vacations", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select().from(sessionVacationsTable)
    .where(and(
      eq(sessionVacationsTable.schoolId, ctx.schoolId!),
      eq(sessionVacationsTable.sessionId, String(req.params.sessionId)),
    ))
    .orderBy(asc(sessionVacationsTable.startDate));
  res.json(rows);
});

router.post("/curriculum/sessions/:sessionId/vacations", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, startDate, endDate } = req.body;
  if (!title || !startDate || !endDate) { res.status(400).json({ error: "title, startDate, endDate required" }); return; }
  const [session] = await db.select({ id: academicSessionsTable.id }).from(academicSessionsTable)
    .where(and(eq(academicSessionsTable.id, String(req.params.sessionId)), eq(academicSessionsTable.schoolId, ctx.schoolId!)));
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }
  const [row] = await db.insert(sessionVacationsTable).values({
    schoolId: ctx.schoolId!, sessionId: session.id, title, startDate, endDate, updatedAt: new Date(),
  }).returning();
  res.status(201).json(row);
});

router.patch("/curriculum/vacations/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { title, startDate, endDate } = req.body;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (title !== undefined)     set.title     = title;
  if (startDate !== undefined) set.startDate = startDate;
  if (endDate !== undefined)   set.endDate   = endDate;
  const [row] = await db.update(sessionVacationsTable).set(set as never)
    .where(and(eq(sessionVacationsTable.id, String(req.params.id)), eq(sessionVacationsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/curriculum/vacations/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(sessionVacationsTable)
    .where(and(eq(sessionVacationsTable.id, String(req.params.id)), eq(sessionVacationsTable.schoolId, ctx.schoolId!)));
  res.sendStatus(204);
});

// ── Curriculum Seed Demo Data ─────────────────────────────────────────────────
router.post("/curriculum/seed-demo", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  const existing = await db.select({ id: curriculumMapsTable.id }).from(curriculumMapsTable)
    .where(eq(curriculumMapsTable.schoolId, schoolId));
  if (existing.length >= 3) {
    res.json({ message: "Demo data already present", maps: existing.length }); return;
  }

  const [classes, subjects, allStaff] = await Promise.all([
    db.select().from(classesTable).where(eq(classesTable.schoolId, schoolId)).limit(6),
    db.select().from(subjectsTable).where(eq(subjectsTable.schoolId, schoolId)).limit(8),
    db.select().from(staffTable).where(eq(staffTable.schoolId, schoolId)).limit(5),
  ]);

  if (classes.length === 0 || subjects.length === 0) {
    res.status(400).json({ error: "Please set up classes and subjects first." }); return;
  }

  const gc = (i: number) => classes[i % classes.length];
  const gs = (i: number) => subjects[i % subjects.length];
  const year = new Date().getFullYear().toString();

  const mapTemplates = [
    { title: "Mathematics — Annual Curriculum Plan", titleUrdu: "ریاضی — سالانہ نصابی منصوبہ", sIdx: 0, cIdx: 0, status: "active", total: 120, done: 72, lang: "english" },
    { title: "Science — Annual Curriculum Plan",     titleUrdu: null,                              sIdx: 1, cIdx: 0, status: "active", total: 100, done: 45, lang: "english" },
    { title: "English Language — Annual Plan",       titleUrdu: null,                              sIdx: 2, cIdx: 1, status: "active", total: 110, done: 88, lang: "english" },
    { title: "اردو — سالانہ نصابی منصوبہ",           titleUrdu: "اردو — سالانہ نصابی منصوبہ",    sIdx: 3, cIdx: 1, status: "draft",  total: 90,  done: 0,  lang: "urdu"    },
    { title: "Social Studies — Annual Plan",         titleUrdu: null,                              sIdx: 4, cIdx: 2, status: "active", total: 80,  done: 32, lang: "english" },
  ];

  const chapterData: [string, string[], boolean][] = [
    ["Introduction & Fundamentals",    ["Core Concepts & Definitions", "Historical Background", "Basic Principles"],              true],
    ["Core Theory & Concepts",         ["Main Theorem", "Proofs & Derivations", "Application Exercises"],                          false],
    ["Practical Applications",         ["Worked Examples", "Real-world Connections", "Chapter Assessment"],                        false],
  ];

  const createdMaps: { map: { id: string }, cls: { id: string }, sub: { id: string } }[] = [];
  for (const m of mapTemplates) {
    const cls = gc(m.cIdx); const sub = gs(m.sIdx);
    const [map] = await db.insert(curriculumMapsTable).values({
      schoolId, subjectId: sub.id, classId: cls.id,
      academicYear: year, title: m.title, titleUrdu: m.titleUrdu,
      totalPeriods: m.total, completedPeriods: m.done, status: m.status, language: m.lang,
    }).returning();
    createdMaps.push({ map, cls, sub });
  }

  const teacher = allStaff[0] ?? null;

  for (const { map, cls } of createdMaps) {
    for (let ci = 0; ci < chapterData.length; ci++) {
      const [chTitle, topicTitles, isComplete] = chapterData[ci];
      const [chapter] = await db.insert(curriculumChaptersTable).values({
        schoolId, curriculumId: map.id, title: chTitle, sequence: ci + 1,
        estimatedPeriods: 12, completedPeriods: isComplete ? 12 : ci === 1 ? 6 : 0,
        status: isComplete ? "completed" : ci === 1 ? "in_progress" : "pending",
      }).returning();

      for (let ti = 0; ti < topicTitles.length; ti++) {
        const isTopicDone = isComplete;
        const [topic] = await db.insert(curriculumTopicsTable).values({
          schoolId, curriculumId: map.id, chapterId: chapter.id,
          title: topicTitles[ti], sequence: ti + 1, estimatedPeriods: 4,
          type: ti === topicTitles.length - 1 ? "assessment" : ti % 2 === 0 ? "theory" : "practical",
          learningOutcomes: JSON.stringify(["Students can define and explain the concept", "Students can apply the concept to solve problems"]),
          assessmentType: ti === topicTitles.length - 1 ? "quiz" : "none",
          status: isTopicDone ? "completed" : "pending",
        }).returning();

        if (isTopicDone && teacher) {
          try {
            await db.insert(topicProgressTable).values({
              schoolId, topicId: topic.id, classId: cls.id, teacherId: teacher.id,
              completedDate: new Date(Date.now() - ci * 7 * 86400000).toISOString().slice(0, 10),
              periodsUsed: 4, remarks: "Completed as per schedule",
            });
          } catch { /* ignore unique constraint */ }
        }
      }
    }
  }

  // Lesson plans
  if (teacher && createdMaps.length > 0) {
    const lpTemplates = [
      { title: "Introduction to Algebra",          status: "approved",   dOff: -14, mapIdx: 0 },
      { title: "Quadratic Equations — Lecture 1",  status: "approved",   dOff: -10, mapIdx: 0 },
      { title: "Photosynthesis & Plant Biology",   status: "submitted",  dOff: -5,  mapIdx: 1 },
      { title: "Essay Writing Techniques",         status: "submitted",  dOff: -3,  mapIdx: 2 },
      { title: "The Water Cycle",                  status: "draft",      dOff:  0,  mapIdx: 1 },
      { title: "Fractions & Decimals",             status: "draft",      dOff:  2,  mapIdx: 0 },
    ];
    for (const lp of lpTemplates) {
      const me = createdMaps[Math.min(lp.mapIdx, createdMaps.length - 1)];
      const d = new Date(Date.now() + lp.dOff * 86400000).toISOString().slice(0, 10);
      await db.insert(lessonPlansTable).values({
        schoolId, teacherId: teacher.id, classId: me.cls.id, subjectId: me.sub.id, curriculumId: me.map.id,
        title: lp.title, date: d, duration: 50, language: "english",
        objectives: "Students will understand, apply, and evaluate the concepts covered in this lesson.",
        previousKnowledge: "Basic understanding from previous lesson.",
        activities: JSON.stringify([
          { phase: "Warm-up",   activity: "Review previous lesson concepts", duration: 5,  method: "Q&A" },
          { phase: "Main",      activity: "Explain new concept with examples on board", duration: 25, method: "Direct Instruction" },
          { phase: "Practice",  activity: "Guided worksheet / problem solving", duration: 15, method: "Collaborative" },
          { phase: "Wrap-up",   activity: "Summary, reflection, and homework", duration: 5,  method: "Discussion" },
        ]),
        materials: JSON.stringify(["Textbook", "Whiteboard & Markers", "Worksheets", "Projector"]),
        assessment: "Exit ticket / quiz questions at end of lesson.",
        homework: "Complete exercises 1–10 from textbook chapter.",
        status: lp.status,
        submittedAt: lp.status !== "draft" ? new Date(Date.now() + (lp.dOff + 1) * 86400000) : null,
        approvedAt: lp.status === "approved" ? new Date(Date.now() + (lp.dOff + 2) * 86400000) : null,
      });
    }
  }

  // Resources
  const resourceTemplates = [
    { title: "Mathematics Textbook Grade 5–7",      type: "document", url: "https://example.com/math-textbook.pdf",      tags: "math,textbook",      shared: true,  mapIdx: 0 },
    { title: "Khan Academy — Algebra & Geometry",   type: "link",     url: "https://www.khanacademy.org/math/algebra",   tags: "math,algebra,online", shared: true,  mapIdx: 0 },
    { title: "Science Lab Manual — Grade 6",        type: "document", url: "https://example.com/science-lab.pdf",        tags: "science,lab",         shared: true,  mapIdx: 1 },
    { title: "Crash Course Science Videos",         type: "video",    url: "https://www.youtube.com/c/crashcourse",      tags: "science,video",       shared: true,  mapIdx: 1 },
    { title: "English Grammar & Composition Guide", type: "document", url: "https://example.com/english-guide.pdf",      tags: "english,grammar",     shared: true,  mapIdx: 2 },
    { title: "Urdu Qaida & Khwandagi Resources",    type: "link",     url: "https://example.com/urdu-resources",        tags: "urdu,reading",        shared: false, mapIdx: 3 },
  ];
  for (const r of resourceTemplates) {
    const me = createdMaps[Math.min(r.mapIdx, createdMaps.length - 1)];
    await db.insert(curriculumResourcesTable).values({
      schoolId, curriculumId: me.map.id,
      title: r.title, type: r.type, url: r.url, tags: r.tags,
      isSharedWithStudents: r.shared, isSharedWithParents: r.shared,
      createdBy: teacher?.id ?? null,
    });
  }

  res.json({ message: "Curriculum demo data seeded", maps: createdMaps.length });
});

export default router;
