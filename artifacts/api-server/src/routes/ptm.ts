import { Router, type IRouter } from "express";
import { eq, and, desc, inArray } from "drizzle-orm";
import {
  db,
  ptmSessionsTable,
  ptmSlotsTable,
  ptmMeetingsTable,
  ptmAttendeesTable,
  staffTable,
  studentsTable,
} from "@workspace/db";
import { requireSchool, requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();
router.use(requireSchool);
router.use(requireRole("school_admin", "teacher"));

const toMins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// ── Stats / Dashboard ──────────────────────────────────────────────────────────
router.get("/ptm/stats", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const today = new Date().toISOString().slice(0, 10);
    const [sessions, meetings, slots] = await Promise.all([
      db.select().from(ptmSessionsTable).where(eq(ptmSessionsTable.schoolId, schoolId!)),
      db.select().from(ptmMeetingsTable).where(eq(ptmMeetingsTable.schoolId, schoolId!)),
      db.select().from(ptmSlotsTable).where(eq(ptmSlotsTable.schoolId, schoolId!)),
    ]);
    const sessionIds = sessions.filter(s => s.date === today).map(s => s.id);
    const todayMeetings = meetings.filter(m => sessionIds.includes(m.sessionId));
    const upcoming = sessions.filter(s => s.date > today && s.status !== "cancelled");
    const followUps = meetings.filter(m => m.followUpRequired && m.status !== "completed");
    res.json({
      totalSessions: sessions.length,
      activeSessions: sessions.filter(s => s.status === "scheduled" || s.status === "in_progress").length,
      upcomingSessions: upcoming.length,
      todayMeetings: todayMeetings.length,
      totalMeetings: meetings.length,
      completedMeetings: meetings.filter(m => m.status === "completed").length,
      confirmedParents: meetings.filter(m => m.status === "confirmed" || m.status === "completed").length,
      absentParents: meetings.filter(m => m.parentAttended === "no").length,
      followUpCases: followUps.length,
      individualPTMs: sessions.filter(s => s.ptmType.startsWith("individual")).length,
      classPTMs: sessions.filter(s => s.ptmType.startsWith("class")).length,
      attendanceRate: meetings.filter(m => m.status === "completed").length > 0
        ? Math.round((meetings.filter(m => m.parentAttended === "yes").length / Math.max(meetings.filter(m => m.status === "completed").length, 1)) * 100)
        : 0,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Sessions ──────────────────────────────────────────────────────────────────
router.get("/ptm/sessions", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const sessions = await db.select().from(ptmSessionsTable).where(eq(ptmSessionsTable.schoolId, schoolId!)).orderBy(desc(ptmSessionsTable.date));
    const [slots, meetings] = await Promise.all([
      db.select().from(ptmSlotsTable).where(eq(ptmSlotsTable.schoolId, schoolId!)),
      db.select().from(ptmMeetingsTable).where(eq(ptmMeetingsTable.schoolId, schoolId!)),
    ]);
    res.json(sessions.map(s => ({
      ...s,
      slotCount: slots.filter(sl => sl.sessionId === s.id).length,
      meetingCount: meetings.filter(m => m.sessionId === s.id).length,
      completedCount: meetings.filter(m => m.sessionId === s.id && m.status === "completed").length,
    })));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/ptm/sessions", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { title, ptmType, date, venue, onlineLink, description, classId, slotDuration = 15 } = req.body;
    if (!title || !date) return res.status(400).json({ error: "title and date required" });
    const [row] = await db.insert(ptmSessionsTable).values({ schoolId: schoolId!, title, ptmType: ptmType ?? "individual_single", date, venue, onlineLink, description, classId, slotDuration }).returning();
    res.json(row);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/ptm/sessions/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { title, ptmType, date, venue, onlineLink, description, status, classId, slotDuration } = req.body;
    const [row] = await db.update(ptmSessionsTable).set({
      ...(title && { title }), ...(ptmType && { ptmType }), ...(date && { date }),
      ...(venue !== undefined && { venue }), ...(onlineLink !== undefined && { onlineLink }),
      ...(description !== undefined && { description }), ...(status && { status }),
      ...(classId !== undefined && { classId }), ...(slotDuration && { slotDuration }),
    }).where(and(eq(ptmSessionsTable.id, req.params.id), eq(ptmSessionsTable.schoolId, schoolId!))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/ptm/sessions/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const meetings = await db.select({ id: ptmMeetingsTable.id }).from(ptmMeetingsTable).where(and(eq(ptmMeetingsTable.sessionId, req.params.id), eq(ptmMeetingsTable.schoolId, schoolId!)));
    if (meetings.length) await db.delete(ptmAttendeesTable).where(inArray(ptmAttendeesTable.meetingId, meetings.map(m => m.id)));
    await db.delete(ptmMeetingsTable).where(and(eq(ptmMeetingsTable.sessionId, req.params.id), eq(ptmMeetingsTable.schoolId, schoolId!)));
    await db.delete(ptmSlotsTable).where(and(eq(ptmSlotsTable.sessionId, req.params.id), eq(ptmSlotsTable.schoolId, schoolId!)));
    await db.delete(ptmSessionsTable).where(and(eq(ptmSessionsTable.id, req.params.id), eq(ptmSessionsTable.schoolId, schoolId!)));
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Slots ─────────────────────────────────────────────────────────────────────
router.get("/ptm/sessions/:sessionId/slots", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const slots = await db.select().from(ptmSlotsTable).where(and(eq(ptmSlotsTable.sessionId, req.params.sessionId), eq(ptmSlotsTable.schoolId, schoolId!))).orderBy(ptmSlotsTable.startTime);
    const staffIds = [...new Set(slots.map(s => s.staffId))];
    let staffMap: Record<string, any> = {};
    if (staffIds.length) {
      const rows = await db.select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName, department: staffTable.department, designation: staffTable.designation }).from(staffTable).where(eq(staffTable.schoolId, schoolId!));
      for (const s of rows) staffMap[s.id] = s;
    }
    const bookedSlots = await db.select({ slotId: ptmMeetingsTable.slotId }).from(ptmMeetingsTable).where(and(eq(ptmMeetingsTable.sessionId, req.params.sessionId), eq(ptmMeetingsTable.schoolId, schoolId!)));
    const bookedSet = new Set(bookedSlots.map(b => b.slotId).filter(Boolean));
    res.json(slots.map(sl => ({ ...sl, staff: staffMap[sl.staffId] ?? null, isBooked: bookedSet.has(sl.id) })));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/ptm/sessions/:sessionId/slots/bulk", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { staffId, startTime, endTime, duration = 15 } = req.body;
    if (!staffId || !startTime || !endTime) return res.status(400).json({ error: "staffId, startTime, endTime required" });
    const rows = [];
    for (let cur = toMins(startTime); cur + duration <= toMins(endTime); cur += duration) {
      rows.push({ sessionId: req.params.sessionId, schoolId: schoolId!, staffId, startTime: toTime(cur), endTime: toTime(cur + duration) });
    }
    if (!rows.length) return res.status(400).json({ error: "No slots could be generated" });
    const inserted = await db.insert(ptmSlotsTable).values(rows).returning();
    res.json(inserted);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/ptm/slots/:slotId", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    await db.delete(ptmSlotsTable).where(and(eq(ptmSlotsTable.id, req.params.slotId), eq(ptmSlotsTable.schoolId, schoolId!)));
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Meetings ──────────────────────────────────────────────────────────────────
router.get("/ptm/meetings", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { sessionId, status, followUp } = req.query as Record<string, string>;
    let meetings = await db.select().from(ptmMeetingsTable).where(eq(ptmMeetingsTable.schoolId, schoolId!)).orderBy(desc(ptmMeetingsTable.createdAt));
    if (sessionId) meetings = meetings.filter(m => m.sessionId === sessionId);
    if (status)    meetings = meetings.filter(m => m.status === status);
    if (followUp === "1") meetings = meetings.filter(m => m.followUpRequired);

    const studentIds = [...new Set(meetings.map(m => m.studentId).filter(Boolean))] as string[];
    const staffIds   = [...new Set(meetings.map(m => m.staffId).filter(Boolean))] as string[];
    const meetingIds = meetings.map(m => m.id);

    let studMap: Record<string, any> = {};
    let staffMap: Record<string, any> = {};
    let attendeesMap: Record<string, any[]> = {};

    if (studentIds.length) {
      const rows = await db.select({ id: studentsTable.id, firstName: studentsTable.firstName, lastName: studentsTable.lastName, admissionNo: studentsTable.admissionNo }).from(studentsTable).where(eq(studentsTable.schoolId, schoolId!));
      for (const r of rows) studMap[r.id] = r;
    }
    if (staffIds.length) {
      const rows = await db.select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName, department: staffTable.department, designation: staffTable.designation }).from(staffTable).where(eq(staffTable.schoolId, schoolId!));
      for (const r of rows) staffMap[r.id] = r;
    }
    if (meetingIds.length) {
      const rows = await db.select().from(ptmAttendeesTable).where(inArray(ptmAttendeesTable.meetingId, meetingIds));
      for (const r of rows) { if (!attendeesMap[r.meetingId]) attendeesMap[r.meetingId] = []; attendeesMap[r.meetingId].push(r); }
    }

    res.json(meetings.map(m => ({
      ...m,
      student:   m.studentId ? studMap[m.studentId]   ?? null : null,
      teacher:   m.staffId   ? staffMap[m.staffId]    ?? null : null,
      attendees: attendeesMap[m.id] ?? [],
    })));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/ptm/meetings", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { sessionId, slotId, studentId, staffId, scheduledTime, attendees } = req.body;
    if (!sessionId) return res.status(400).json({ error: "sessionId required" });
    const [meeting] = await db.insert(ptmMeetingsTable).values({ sessionId, slotId, schoolId: schoolId!, studentId, staffId, scheduledTime }).returning();
    if (slotId) await db.update(ptmSlotsTable).set({ status: "booked" }).where(eq(ptmSlotsTable.id, slotId));
    if (attendees?.length) {
      await db.insert(ptmAttendeesTable).values(attendees.map((a: any) => ({ meetingId: meeting.id, schoolId: schoolId!, name: a.name, email: a.email, phone: a.phone, relationship: a.relationship ?? "guardian" })));
    }
    res.json(meeting);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/ptm/meetings/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const fields = req.body;
    const allowed = ["status","parentAttended","teacherAttended","scheduledTime","meetingNotes","discussionPoints","teacherFeedback","parentFeedback","actionItems","improvementPlan","followUpRequired","followUpDate","followUpNotes"];
    const update: Record<string, any> = {};
    for (const key of allowed) { if (fields[key] !== undefined) update[key] = fields[key]; }
    const [row] = await db.update(ptmMeetingsTable).set(update).where(and(eq(ptmMeetingsTable.id, req.params.id), eq(ptmMeetingsTable.schoolId, schoolId!))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/ptm/meetings/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    await db.delete(ptmAttendeesTable).where(eq(ptmAttendeesTable.meetingId, req.params.id));
    await db.delete(ptmMeetingsTable).where(and(eq(ptmMeetingsTable.id, req.params.id), eq(ptmMeetingsTable.schoolId, schoolId!)));
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Attendees ─────────────────────────────────────────────────────────────────
router.post("/ptm/meetings/:meetingId/attendees", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { name, email, phone, relationship } = req.body;
    if (!name) return res.status(400).json({ error: "name required" });
    const [row] = await db.insert(ptmAttendeesTable).values({ meetingId: req.params.meetingId, schoolId: schoolId!, name, email, phone, relationship: relationship ?? "guardian" }).returning();
    res.json(row);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/ptm/attendees/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { attended, name, email, phone, relationship } = req.body;
    const [row] = await db.update(ptmAttendeesTable).set({ ...(attended !== undefined && { attended }), ...(name && { name }), ...(email !== undefined && { email }), ...(phone !== undefined && { phone }), ...(relationship && { relationship }) }).where(and(eq(ptmAttendeesTable.id, req.params.id), eq(ptmAttendeesTable.schoolId, schoolId!))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/ptm/attendees/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    await db.delete(ptmAttendeesTable).where(and(eq(ptmAttendeesTable.id, req.params.id), eq(ptmAttendeesTable.schoolId, schoolId!)));
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── AI Assistant ──────────────────────────────────────────────────────────────
router.post("/ptm/ai/generate", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { type, meetingId, studentName, teacherName, subject, language = "english" } = req.body;
    if (!type) return res.status(400).json({ error: "type required" });
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: "AI not configured" });

    let studentInfo = "";
    if (meetingId) {
      const [meeting] = await db.select().from(ptmMeetingsTable).where(and(eq(ptmMeetingsTable.id, meetingId), eq(ptmMeetingsTable.schoolId, schoolId!)));
      if (meeting) {
        const stud = meeting.studentId ? (await db.select({ firstName: studentsTable.firstName, lastName: studentsTable.lastName }).from(studentsTable).where(eq(studentsTable.id, meeting.studentId)))[0] : null;
        const teacher = meeting.staffId ? (await db.select({ firstName: staffTable.firstName, lastName: staffTable.lastName, department: staffTable.department, designation: staffTable.designation }).from(staffTable).where(eq(staffTable.id, meeting.staffId)))[0] : null;
        studentInfo = stud ? `Student: ${stud.firstName} ${stud.lastName}` : "";
        if (teacher) studentInfo += `, Teacher: ${teacher.firstName} ${teacher.lastName}${teacher.designation ? ` (${teacher.designation})` : teacher.department ? ` (${teacher.department})` : ""}`;
        if (meeting.meetingNotes) studentInfo += `\nExisting Notes: ${meeting.meetingNotes}`;
      }
    }
    const nameInfo = [studentName && `Student: ${studentName}`, teacherName && `Teacher: ${teacherName}`, subject && `Subject: ${subject}`].filter(Boolean).join(", ");
    const context = studentInfo || nameInfo;
    const langNote = language === "urdu" ? " Write the response in Urdu language." : "";

    const prompts: Record<string, string> = {
      agenda:      `Generate a professional Parent-Teacher Meeting agenda. ${context}. Include 5-7 agenda items covering: academic performance, behavior, attendance, assignments, parent feedback, and next steps.${langNote}`,
      summary:     `Generate a brief student performance summary for a PTM meeting. ${context}. Cover academic progress, strengths, areas for improvement, and recent achievements in 3-4 paragraphs.${langNote}`,
      remarks:     `Generate professional teacher remarks for a PTM report. ${context}. Include comments on the student's academic performance, classroom behavior, participation, and areas needing attention. Write in a constructive and positive tone.${langNote}`,
      feedback:    `Generate a parent feedback template for a PTM meeting. ${context}. Include sections for parent observations about home study habits, concerns, suggestions, and commitments for student improvement.${langNote}`,
      improvement: `Generate a detailed improvement plan for a student. ${context}. Include specific action items for the student, teacher, and parents, with weekly goals and measurable targets for the next month.${langNote}`,
    };

    const prompt = prompts[type] ?? prompts.agenda;
    const apiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });
    const data = await apiRes.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    if (meetingId && text) {
      const field = type === "agenda" ? { aiAgenda: text } : type === "remarks" ? { aiRemarks: text } : {};
      if (Object.keys(field).length) await db.update(ptmMeetingsTable).set(field).where(eq(ptmMeetingsTable.id, meetingId));
    }
    res.json({ text });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Reports ───────────────────────────────────────────────────────────────────
router.get("/ptm/reports", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { type = "summary" } = req.query as { type?: string };
    const [sessions, meetings, attendees] = await Promise.all([
      db.select().from(ptmSessionsTable).where(eq(ptmSessionsTable.schoolId, schoolId!)),
      db.select().from(ptmMeetingsTable).where(eq(ptmMeetingsTable.schoolId, schoolId!)),
      db.select().from(ptmAttendeesTable).where(eq(ptmAttendeesTable.schoolId, schoolId!)),
    ]);

    if (type === "teacher-wise") {
      const staffRows = await db.select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName, department: staffTable.department, designation: staffTable.designation }).from(staffTable).where(eq(staffTable.schoolId, schoolId!));
      const map: Record<string, any> = {};
      for (const m of meetings) {
        if (!m.staffId) continue;
        if (!map[m.staffId]) { const s = staffRows.find(r => r.id === m.staffId); map[m.staffId] = { teacherName: s ? `${s.firstName} ${s.lastName}` : "Unknown", department: s?.designation ?? s?.department ?? "", total: 0, completed: 0, parentPresent: 0, followUps: 0 }; }
        map[m.staffId].total++;
        if (m.status === "completed") map[m.staffId].completed++;
        if (m.parentAttended === "yes") map[m.staffId].parentPresent++;
        if (m.followUpRequired) map[m.staffId].followUps++;
      }
      return res.json(Object.values(map).sort((a: any, b: any) => b.total - a.total));
    }

    if (type === "class-wise") {
      const bySess: Record<string, any> = {};
      for (const s of sessions) {
        const sm = meetings.filter(m => m.sessionId === s.id);
        bySess[s.id] = { sessionTitle: s.title, ptmType: s.ptmType, date: s.date, total: sm.length, completed: sm.filter(m => m.status === "completed").length, parentPresent: sm.filter(m => m.parentAttended === "yes").length, followUps: sm.filter(m => m.followUpRequired).length };
      }
      return res.json(Object.values(bySess));
    }

    // summary
    res.json({
      sessions: sessions.length, meetings: meetings.length,
      completed: meetings.filter(m => m.status === "completed").length,
      parentPresent: meetings.filter(m => m.parentAttended === "yes").length,
      parentAbsent: meetings.filter(m => m.parentAttended === "no").length,
      followUps: meetings.filter(m => m.followUpRequired).length,
      withNotes: meetings.filter(m => m.meetingNotes).length,
      withActionItems: meetings.filter(m => m.actionItems).length,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ── Seed Demo Data ────────────────────────────────────────────────────────────
router.post("/ptm/seed-demo", requireRole("school_admin"), async (req, res): Promise<void> => {
  try {
    const { schoolId } = getCtx(req);

    const existing = await db.select({ id: ptmSessionsTable.id }).from(ptmSessionsTable)
      .where(eq(ptmSessionsTable.schoolId, schoolId!));
    if (existing.length >= 3) {
      res.json({ message: "Demo data already present", sessions: existing.length }); return;
    }

    const [allStudents, allStaff] = await Promise.all([
      db.select({ id: studentsTable.id, firstName: studentsTable.firstName, lastName: studentsTable.lastName })
        .from(studentsTable).where(eq(studentsTable.schoolId, schoolId!)).limit(15),
      db.select({ id: staffTable.id, firstName: staffTable.firstName, lastName: staffTable.lastName })
        .from(staffTable).where(eq(staffTable.schoolId, schoolId!)).limit(5),
    ]);

    if (allStudents.length === 0 || allStaff.length === 0) {
      res.status(400).json({ error: "Please seed students and staff first (run the main seed script)." }); return;
    }

    const gs = (i: number) => allStaff[i % allStaff.length];
    const gst = (i: number) => allStudents[i % allStudents.length];
    const today = new Date();
    const dOff = (d: number) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10);

    // ── Sessions ──────────────────────────────────────────────────────────────
    const sessionDefs = [
      { title: "Q2 Annual PTM",               ptmType: "class_full",                date: dOff(-118), venue: "Main Hall",        status: "completed",   slotDuration: 20 },
      { title: "Exam Result Review",           ptmType: "class_exam_result",         date: dOff(-52),  venue: "Conference Room", status: "completed",   slotDuration: 15 },
      { title: "Mid-Year Progress Meetings",   ptmType: "individual_single",         date: dOff(0),    venue: "Staff Room",      status: "in_progress", slotDuration: 15 },
      { title: "Parent-Teacher Conference",    ptmType: "class_full",                date: dOff(14),   venue: "Main Hall",       status: "scheduled",   slotDuration: 20 },
      { title: "Term End Counseling Sessions", ptmType: "individual_counseling",     date: dOff(29),   venue: "Counseling Room", status: "scheduled",   slotDuration: 30 },
    ];

    const createdSessions: any[] = [];
    for (const s of sessionDefs) {
      const [row] = await db.insert(ptmSessionsTable).values({ schoolId: schoolId!, ...s }).returning();
      createdSessions.push(row);
    }

    // ── Slots for each session ─────────────────────────────────────────────
    const slotBlocks = [
      { start: "08:00", end: "11:00" },
      { start: "11:30", end: "13:30" },
    ];

    const createdSlots: any[] = [];
    for (const session of createdSessions) {
      for (let si = 0; si < Math.min(allStaff.length, 3); si++) {
        const teacher = allStaff[si];
        const block = slotBlocks[si % slotBlocks.length];
        let cur = toMins(block.start);
        const end = toMins(block.end);
        while (cur + session.slotDuration <= end) {
          const [slot] = await db.insert(ptmSlotsTable).values({
            sessionId: session.id, schoolId: schoolId!,
            staffId: teacher.id, startTime: toTime(cur), endTime: toTime(cur + session.slotDuration),
          }).returning();
          createdSlots.push({ ...slot, sessionId: session.id });
          cur += session.slotDuration;
        }
      }
    }

    // ── Meetings & Attendees ───────────────────────────────────────────────
    const parentNames = [
      ["Ahmed", "Raza"],   ["Fatima", "Malik"],  ["Usman", "Ali"],
      ["Sadia", "Khan"],   ["Bilal", "Siddiqui"],["Nadia", "Hussain"],
      ["Tariq", "Mehmood"],["Ayesha", "Chaudhry"],["Imran", "Sheikh"],
      ["Zainab", "Butt"],  ["Salman", "Iqbal"],  ["Hina", "Nawaz"],
    ];

    const meetingTemplates = [
      // Completed sessions (0 & 1)
      { sessIdx: 0, studIdx: 0,  staffIdx: 0, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Student shows excellent progress in Mathematics. Consistent effort noted.", actionItems: "Continue advanced practice problems. Join math olympiad team.", followUpRequired: false },
      { sessIdx: 0, studIdx: 1,  staffIdx: 0, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Attendance has been irregular. Parent agreed to ensure punctuality.", actionItems: "Monitor attendance weekly. Schedule follow-up in 2 weeks.", followUpRequired: false },
      { sessIdx: 0, studIdx: 2,  staffIdx: 1, status: "completed",   parentAttended: "no",  teacherAttended: "yes", notes: "Parent did not attend. Message sent home regarding academic concerns.", actionItems: "Re-schedule meeting. Provide written report to parents.", followUpRequired: true, followUpDate: dOff(7) },
      { sessIdx: 0, studIdx: 3,  staffIdx: 1, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Discussed reading comprehension difficulties. Home reading plan agreed.", actionItems: "30 min daily reading. Weekly vocabulary quiz.", followUpRequired: false },
      { sessIdx: 0, studIdx: 4,  staffIdx: 2, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Outstanding creative writing skills. Recommended for school magazine.", actionItems: "Submit article for school magazine. Participate in writing competition.", followUpRequired: false },
      { sessIdx: 0, studIdx: 5,  staffIdx: 2, status: "no_show",     parentAttended: "no",  teacherAttended: "yes", notes: "Student and parent did not attend scheduled slot.", actionItems: "Reschedule meeting. Send reminder letter.", followUpRequired: true, followUpDate: dOff(5) },
      { sessIdx: 1, studIdx: 6,  staffIdx: 0, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Exam results discussed. Strong performance in Sciences. Weak in English grammar.", actionItems: "English grammar workbook. Seek help from teacher twice a week.", followUpRequired: false },
      { sessIdx: 1, studIdx: 7,  staffIdx: 1, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Significant improvement from last term. Parent praised teacher support.", actionItems: "Maintain current study schedule. Aim for A grade in final exams.", followUpRequired: false },
      { sessIdx: 1, studIdx: 8,  staffIdx: 2, status: "completed",   parentAttended: "yes", teacherAttended: "yes", notes: "Behavioral issues in class discussed. Parent committed to counseling sessions.", actionItems: "Weekly counseling. Behavior contract signed.", followUpRequired: true, followUpDate: dOff(14) },
      // Today's session (2)
      { sessIdx: 2, studIdx: 9,  staffIdx: 0, status: "in_progress", parentAttended: "yes", teacherAttended: "yes", notes: "", actionItems: "", followUpRequired: false },
      { sessIdx: 2, studIdx: 10, staffIdx: 1, status: "confirmed",   parentAttended: null,  teacherAttended: "yes", notes: "", actionItems: "", followUpRequired: false },
      { sessIdx: 2, studIdx: 11, staffIdx: 2, status: "scheduled",   parentAttended: null,  teacherAttended: null,  notes: "", actionItems: "", followUpRequired: false },
      // Upcoming sessions (3 & 4) — just confirmed bookings
      { sessIdx: 3, studIdx: 0,  staffIdx: 0, status: "confirmed",   parentAttended: null,  teacherAttended: null,  notes: "", actionItems: "", followUpRequired: false },
      { sessIdx: 3, studIdx: 1,  staffIdx: 1, status: "confirmed",   parentAttended: null,  teacherAttended: null,  notes: "", actionItems: "", followUpRequired: false },
      { sessIdx: 4, studIdx: 2,  staffIdx: 2, status: "scheduled",   parentAttended: null,  teacherAttended: null,  notes: "", actionItems: "", followUpRequired: false },
    ];

    for (let i = 0; i < meetingTemplates.length; i++) {
      const t = meetingTemplates[i];
      const session = createdSessions[t.sessIdx];
      const student = gst(t.studIdx);
      const teacher = gs(t.staffIdx);
      const slotsForSession = createdSlots.filter(sl => sl.sessionId === session.id && sl.staffId === teacher.id);
      const slot = slotsForSession[i % Math.max(slotsForSession.length, 1)] ?? null;

      const [meeting] = await db.insert(ptmMeetingsTable).values({
        sessionId: session.id, slotId: slot?.id ?? null, schoolId: schoolId!,
        studentId: student.id, staffId: teacher.id,
        scheduledTime: slot ? `${session.date}T${slot.startTime}:00` : null,
        status: t.status,
        parentAttended: (t.parentAttended as any) ?? null,
        teacherAttended: (t.teacherAttended as any) ?? null,
        meetingNotes: t.notes || null,
        actionItems: t.actionItems || null,
        followUpRequired: t.followUpRequired,
        followUpDate: (t as any).followUpDate ?? null,
      }).returning();

      if (slot) {
        await db.update(ptmSlotsTable).set({ status: "booked" }).where(eq(ptmSlotsTable.id, slot.id));
      }

      const parent = parentNames[i % parentNames.length];
      await db.insert(ptmAttendeesTable).values({
        meetingId: meeting.id, schoolId: schoolId!,
        name: `${parent[0]} ${parent[1]}`,
        email: `${parent[0].toLowerCase()}.${parent[1].toLowerCase()}@email.com`,
        phone: `0300-${String(3000000 + i * 111111).slice(0, 7)}`,
        relationship: i % 3 === 0 ? "father" : i % 3 === 1 ? "mother" : "guardian",
        attended: t.parentAttended === "yes" ? true : t.parentAttended === "no" ? false : null,
      });
    }

    res.json({
      ok: true,
      sessions: createdSessions.length,
      slots: createdSlots.length,
      meetings: meetingTemplates.length,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
