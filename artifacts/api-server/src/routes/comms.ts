import { Router, type IRouter } from "express";
import { eq, and, desc, inArray, or, isNull, lte } from "drizzle-orm";
import {
  db,
  announcementsTable,
  announcementReadsTable,
  classesTable,
  studentsTable,
  guardianStudentsTable,
  guardiansTable,
  staffTable,
  notificationLogsTable,
  messageThreadsTable,
  threadParticipantsTable,
  messagesTable,
  membershipsTable,
  usersTable,
  campusSettingsTable,
} from "@workspace/db";
import type { AppCtx } from "../lib/auth";
import {
  ListAnnouncementsResponse,
  CreateAnnouncementBody,
  DeleteAnnouncementParams,
  ListNotificationLogsParams,
  ListNotificationLogsResponse,
  ListMessageThreadsResponse,
  CreateMessageThreadBody,
  GetMessageThreadParams,
  GetMessageThreadResponse,
  SendMessageParams,
  SendMessageBody,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireRole,
  requireActiveSchool,
  getCtx,
} from "../lib/auth";
import { resolveRecipients, dispatchAnnouncementNotifications } from "../lib/announcements";

const router: IRouter = Router();

async function isThreadParticipant(
  threadId: string,
  membershipId: string | null,
): Promise<boolean> {
  if (!membershipId) return false;
  const [part] = await db
    .select({ id: threadParticipantsTable.id })
    .from(threadParticipantsTable)
    .where(
      and(
        eq(threadParticipantsTable.threadId, threadId),
        eq(threadParticipantsTable.membershipId, membershipId),
      ),
    );
  return !!part;
}

router.use(requireSchool);
router.use(requireActiveSchool);
router.use((req, res, next) => {
  if (req.path.startsWith("/announcements/") && req.method === "DELETE") {
    return requireRole("school_admin")(req, res, next);
  }
  if (req.path === "/announcements" && req.method === "POST") {
    return requireRole("school_admin", "teacher")(req, res, next);
  }
  if (req.path.match(/^\/announcements\/[^/]+\/notification-logs$/) && req.method === "GET") {
    return requireRole("school_admin")(req, res, next);
  }
  next();
});

async function visibleClassIds(ctx: AppCtx): Promise<Set<string>> {
  const ids = new Set<string>();
  if (ctx.role === "teacher" && ctx.staffId) {
    const rows = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(
        and(
          eq(classesTable.schoolId, ctx.schoolId!),
          eq(classesTable.classTeacherId, ctx.staffId),
        ),
      );
    for (const r of rows) ids.add(r.id);
  } else if (ctx.role === "student" && ctx.studentId) {
    const [s] = await db
      .select({ classId: studentsTable.classId })
      .from(studentsTable)
      .where(eq(studentsTable.id, ctx.studentId));
    if (s?.classId) ids.add(s.classId);
  } else if (ctx.role === "parent" && ctx.guardianId) {
    const rows = await db
      .select({ classId: studentsTable.classId })
      .from(guardianStudentsTable)
      .innerJoin(
        studentsTable,
        eq(studentsTable.id, guardianStudentsTable.studentId),
      )
      .where(eq(guardianStudentsTable.guardianId, ctx.guardianId));
    for (const r of rows) if (r.classId) ids.add(r.classId);
  }
  return ids;
}

function audienceVisibleToRole(audience: string, role: string): boolean {
  if (audience === "all") return true;
  if (role === "teacher") return audience === "teachers";
  if (role === "student") return audience === "students";
  if (role === "parent") return audience === "parents";
  return false;
}

router.get("/announcements", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const isAdmin = ctx.role === "school_admin";
  const now = new Date();

  const baseWhere = isAdmin
    ? eq(announcementsTable.schoolId, ctx.schoolId!)
    : and(
        eq(announcementsTable.schoolId, ctx.schoolId!),
        or(isNull(announcementsTable.publishAt), lte(announcementsTable.publishAt, now)),
      );

  const rows = await db
    .select({
      id: announcementsTable.id,
      schoolId: announcementsTable.schoolId,
      title: announcementsTable.title,
      body: announcementsTable.body,
      audience: announcementsTable.audience,
      classId: announcementsTable.classId,
      className: classesTable.name,
      authorName: announcementsTable.authorName,
      createdAt: announcementsTable.createdAt,
      publishAt: announcementsTable.publishAt,
    })
    .from(announcementsTable)
    .leftJoin(classesTable, eq(classesTable.id, announcementsTable.classId))
    .where(baseWhere)
    .orderBy(desc(announcementsTable.createdAt));

  const classIds = isAdmin ? null : await visibleClassIds(ctx);
  const visible = rows.filter((r) => {
    if (isAdmin) return true;
    if (r.audience === "class") {
      return !!r.classId && classIds!.has(r.classId);
    }
    return audienceVisibleToRole(r.audience, ctx.role);
  });

  res.json(
    ListAnnouncementsResponse.parse(
      visible.map((r) => ({
        ...r,
        audience: r.audience as
          | "all"
          | "teachers"
          | "students"
          | "parents"
          | "class",
      })),
    ),
  );
});

router.post("/announcements", async (req, res): Promise<void> => {
  const parsed = CreateAnnouncementBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;

  // Invariant: class audience always requires a classId
  if (b.audience === "class" && !b.classId) {
    res.status(400).json({ error: "classId is required when audience is 'class'" });
    return;
  }

  if (ctx.role === "teacher") {
    if (b.audience === "all" || b.audience === "parents") {
      res.status(403).json({ error: "Teachers may only post announcements to class, teachers, or students" });
      return;
    }
    if (b.audience === "class") {
      // classId is guaranteed non-null here (invariant enforced above)
      const teacherClassIds = await visibleClassIds(ctx);
      if (!teacherClassIds.has(b.classId!)) {
        res.status(403).json({ error: "Teachers may only post class announcements for their own classes" });
        return;
      }
    }
  }

  if (b.classId) {
    const [cls] = await db
      .select({ id: classesTable.id, name: classesTable.name })
      .from(classesTable)
      .where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, b.classId)));
    if (!cls) {
      res.status(400).json({ error: "classId does not belong to this school" });
      return;
    }
  }

  const authorName =
    `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() ||
    ctx.user.email;

  const publishAt = b.publishAt ? new Date(b.publishAt) : null;
  const isScheduled = publishAt !== null && publishAt > new Date();

  const [a] = await db
    .insert(announcementsTable)
    .values({
      schoolId: ctx.schoolId!,
      title: b.title,
      body: b.body,
      audience: b.audience,
      classId: b.classId ?? null,
      authorName,
      publishAt,
      sendSms: b.sendSms ?? false,
      sendEmail: b.sendEmail ?? false,
      dispatchedAt: isScheduled ? null : new Date(),
    })
    .returning();
  let className: string | null = null;
  if (a.classId) {
    const [c] = await db
      .select()
      .from(classesTable)
      .where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, a.classId)));
    className = c?.name ?? null;
  }

  if (!isScheduled && (b.sendSms || b.sendEmail)) {
    await dispatchAnnouncementNotifications(
      a.id,
      ctx.schoolId!,
      b.sendSms ?? false,
      b.sendEmail ?? false,
      b.audience,
      b.classId ?? null,
    );
  }

  res.status(201).json(
    ListAnnouncementsResponse.element.parse({
      ...a,
      className,
      audience: a.audience as
        | "all"
        | "teachers"
        | "students"
        | "parents"
        | "class",
    }),
  );
});

// GET /announcements/read-stats — admin-only; returns readCount + totalCount per announcement
router.get("/announcements/read-stats", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (ctx.role !== "school_admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const schoolId = ctx.schoolId!;

  const announcements = await db
    .select({ id: announcementsTable.id, audience: announcementsTable.audience, classId: announcementsTable.classId })
    .from(announcementsTable)
    .where(eq(announcementsTable.schoolId, schoolId));

  const announcementIds = announcements.map((a) => a.id);
  if (announcementIds.length === 0) {
    res.json({ stats: {} });
    return;
  }

  // Read counts grouped by announcement
  const reads = await db
    .select({ announcementId: announcementReadsTable.announcementId })
    .from(announcementReadsTable)
    .where(inArray(announcementReadsTable.announcementId, announcementIds));
  const readCounts: Record<string, number> = {};
  for (const r of reads) {
    readCounts[r.announcementId] = (readCounts[r.announcementId] ?? 0) + 1;
  }

  // Pre-compute audience totals from memberships
  const activeMembers = await db
    .select({ role: membershipsTable.role })
    .from(membershipsTable)
    .where(
      and(
        eq(membershipsTable.schoolId, schoolId),
        eq(membershipsTable.status, "active"),
        inArray(membershipsTable.role, ["teacher", "student", "parent"]),
      ),
    );
  const roleCounts: Record<string, number> = {};
  for (const m of activeMembers) roleCounts[m.role] = (roleCounts[m.role] ?? 0) + 1;
  const allCount = activeMembers.length;
  const teacherCount = roleCounts["teacher"] ?? 0;
  const studentCount = roleCounts["student"] ?? 0;
  const parentCount = roleCounts["parent"] ?? 0;

  // Recipient counts for class-targeted announcements:
  // mirrors the same targeting logic as GET /announcements/:id/reads
  // (students in class + linked parents + class teacher)
  const uniqueClassIds = [
    ...new Set(
      announcements
        .filter((a) => a.audience === "class" && a.classId)
        .map((a) => a.classId!),
    ),
  ];
  // classTotalCounts[classId] = number of unique target recipients
  const classTotalCounts: Record<string, number> = {};
  if (uniqueClassIds.length > 0) {
    const baseCond = and(eq(membershipsTable.schoolId, schoolId), eq(membershipsTable.status, "active"));

    // Active students in each class → student memberships
    const classStudents = await db
      .select({ id: studentsTable.id, classId: studentsTable.classId })
      .from(studentsTable)
      .where(and(eq(studentsTable.schoolId, schoolId), inArray(studentsTable.classId, uniqueClassIds), eq(studentsTable.status, "active")));

    const allStudentIds = classStudents.map((s) => s.id);
    const studentMbrCounts: Record<string, number> = {};
    if (allStudentIds.length > 0) {
      const stuMbrs = await db
        .select({ linkedStudentId: membershipsTable.linkedStudentId })
        .from(membershipsTable)
        .where(and(baseCond, eq(membershipsTable.role, "student"), inArray(membershipsTable.linkedStudentId, allStudentIds)));
      for (const s of classStudents) {
        if (!studentMbrCounts[s.classId!]) studentMbrCounts[s.classId!] = 0;
      }
      for (const m of stuMbrs) {
        const student = classStudents.find((s) => s.id === m.linkedStudentId);
        if (student?.classId) studentMbrCounts[student.classId] = (studentMbrCounts[student.classId] ?? 0) + 1;
      }
    }

    // Guardians of class students → parent memberships
    const parentMbrCounts: Record<string, number> = {};
    if (allStudentIds.length > 0) {
      const guardianLinks = await db
        .select({ guardianId: guardianStudentsTable.guardianId, studentId: guardianStudentsTable.studentId })
        .from(guardianStudentsTable)
        .where(and(eq(guardianStudentsTable.schoolId, schoolId), inArray(guardianStudentsTable.studentId, allStudentIds)));
      const guardianIds = [...new Set(guardianLinks.map((g) => g.guardianId))];
      if (guardianIds.length > 0) {
        const parMbrs = await db
          .select({ linkedGuardianId: membershipsTable.linkedGuardianId })
          .from(membershipsTable)
          .where(and(baseCond, eq(membershipsTable.role, "parent"), inArray(membershipsTable.linkedGuardianId, guardianIds)));
        // Map each parent membership back to its classId(s)
        for (const pm of parMbrs) {
          const gid = pm.linkedGuardianId;
          // All classIds that have a student linked to this guardian
          const classIdsForGuardian = new Set(
            guardianLinks.filter((gl) => gl.guardianId === gid).map((gl) => {
              const st = classStudents.find((s) => s.id === gl.studentId);
              return st?.classId;
            }).filter(Boolean) as string[],
          );
          for (const cid of classIdsForGuardian) {
            parentMbrCounts[cid] = (parentMbrCounts[cid] ?? 0) + 1;
          }
        }
      }
    }

    // Class teacher memberships
    const teacherMbrCounts: Record<string, number> = {};
    const classes = await db
      .select({ id: classesTable.id, classTeacherId: classesTable.classTeacherId })
      .from(classesTable)
      .where(inArray(classesTable.id, uniqueClassIds));
    const teacherStaffIds = classes.filter((c) => c.classTeacherId).map((c) => c.classTeacherId!);
    if (teacherStaffIds.length > 0) {
      const tchMbrs = await db
        .select({ linkedStaffId: membershipsTable.linkedStaffId })
        .from(membershipsTable)
        .where(and(baseCond, eq(membershipsTable.role, "teacher"), inArray(membershipsTable.linkedStaffId, teacherStaffIds)));
      for (const tm of tchMbrs) {
        const cls = classes.find((c) => c.classTeacherId === tm.linkedStaffId);
        if (cls) teacherMbrCounts[cls.id] = (teacherMbrCounts[cls.id] ?? 0) + 1;
      }
    }

    for (const cid of uniqueClassIds) {
      classTotalCounts[cid] = (studentMbrCounts[cid] ?? 0) + (parentMbrCounts[cid] ?? 0) + (teacherMbrCounts[cid] ?? 0);
    }
  }

  const stats: Record<string, { readCount: number; totalCount: number }> = {};
  for (const ann of announcements) {
    let totalCount = 0;
    if (ann.audience === "all") totalCount = allCount;
    else if (ann.audience === "teachers") totalCount = teacherCount;
    else if (ann.audience === "students") totalCount = studentCount;
    else if (ann.audience === "parents") totalCount = parentCount;
    else if (ann.audience === "class" && ann.classId) totalCount = classTotalCounts[ann.classId] ?? 0;
    stats[ann.id] = { readCount: readCounts[ann.id] ?? 0, totalCount };
  }

  res.json({ stats });
});

// GET /announcements/:announcementId/reads — admin-only; returns reader/non-reader breakdown
router.get("/announcements/:announcementId/reads", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (ctx.role !== "school_admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const announcementId = req.params.announcementId;
  const schoolId = ctx.schoolId!;

  const [ann] = await db
    .select()
    .from(announcementsTable)
    .where(and(eq(announcementsTable.id, announcementId), eq(announcementsTable.schoolId, schoolId)));
  if (!ann) {
    res.status(404).json({ error: "Announcement not found" });
    return;
  }

  // All reads for this announcement
  const reads = await db
    .select()
    .from(announcementReadsTable)
    .where(eq(announcementReadsTable.announcementId, announcementId));

  const readerUserIdSet = new Set(reads.map((r) => r.userId));

  // Target memberships based on audience
  type MemberRow = { id: string; userId: string | null; email: string; role: string };
  let targetMemberships: MemberRow[] = [];

  const baseCond = and(eq(membershipsTable.schoolId, schoolId), eq(membershipsTable.status, "active"));

  if (ann.audience === "all") {
    targetMemberships = await db
      .select({ id: membershipsTable.id, userId: membershipsTable.userId, email: membershipsTable.email, role: membershipsTable.role })
      .from(membershipsTable)
      .where(and(baseCond, inArray(membershipsTable.role, ["teacher", "student", "parent"])));
  } else if (ann.audience === "teachers" || ann.audience === "students" || ann.audience === "parents") {
    const roleMap: Record<string, string> = { teachers: "teacher", students: "student", parents: "parent" };
    targetMemberships = await db
      .select({ id: membershipsTable.id, userId: membershipsTable.userId, email: membershipsTable.email, role: membershipsTable.role })
      .from(membershipsTable)
      .where(and(baseCond, eq(membershipsTable.role, roleMap[ann.audience])));
  } else if (ann.audience === "class" && ann.classId) {
    const classStudents = await db
      .select({ id: studentsTable.id })
      .from(studentsTable)
      .where(and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.classId, ann.classId), eq(studentsTable.status, "active")));
    const studentIds = classStudents.map((s) => s.id);

    const stuMbrs = studentIds.length
      ? await db.select({ id: membershipsTable.id, userId: membershipsTable.userId, email: membershipsTable.email, role: membershipsTable.role })
          .from(membershipsTable)
          .where(and(baseCond, eq(membershipsTable.role, "student"), inArray(membershipsTable.linkedStudentId, studentIds)))
      : [];

    const guardianLinks = studentIds.length
      ? await db.select({ guardianId: guardianStudentsTable.guardianId })
          .from(guardianStudentsTable)
          .where(and(eq(guardianStudentsTable.schoolId, schoolId), inArray(guardianStudentsTable.studentId, studentIds)))
      : [];
    const guardianIds = [...new Set(guardianLinks.map((g) => g.guardianId))];

    const parMbrs = guardianIds.length
      ? await db.select({ id: membershipsTable.id, userId: membershipsTable.userId, email: membershipsTable.email, role: membershipsTable.role })
          .from(membershipsTable)
          .where(and(baseCond, eq(membershipsTable.role, "parent"), inArray(membershipsTable.linkedGuardianId, guardianIds)))
      : [];

    const [cls] = await db.select({ classTeacherId: classesTable.classTeacherId }).from(classesTable).where(eq(classesTable.id, ann.classId));
    const tchMbrs = cls?.classTeacherId
      ? await db.select({ id: membershipsTable.id, userId: membershipsTable.userId, email: membershipsTable.email, role: membershipsTable.role })
          .from(membershipsTable)
          .where(and(baseCond, eq(membershipsTable.role, "teacher"), eq(membershipsTable.linkedStaffId, cls.classTeacherId)))
      : [];

    targetMemberships = [...stuMbrs, ...parMbrs, ...tchMbrs];
  }

  // Fetch user info for readers
  const readerIds = [...readerUserIdSet];
  const readerUsers =
    readerIds.length > 0
      ? await db
          .select({ id: usersTable.id, firstName: usersTable.firstName, lastName: usersTable.lastName, email: usersTable.email })
          .from(usersTable)
          .where(inArray(usersTable.id, readerIds as string[]))
      : [];

  // Build user map
  const userMap = new Map(readerUsers.map((u) => [u.id, u]));

  // Build membership userId set (UUID strings)
  const memberUserIdSet = new Set(targetMemberships.filter((m) => m.userId).map((m) => m.userId as string));

  // Readers: matched against membership list
  const readers = reads.map((r) => {
    const user = userMap.get(r.userId);
    const membership = targetMemberships.find((m) => m.userId === r.userId);
    const name = user
      ? (`${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email)
      : r.userId;
    return {
      name,
      email: user?.email ?? membership?.email ?? "",
      role: membership?.role ?? "unknown",
      readAt: r.readAt.toISOString(),
    };
  });

  // Non-readers: target memberships whose userId is not in readerUserIdSet
  const nonReaders = targetMemberships
    .filter((m) => !m.userId || !readerUserIdSet.has(m.userId))
    .map((m) => ({ name: m.email, email: m.email, role: m.role }));

  res.json({
    readCount: reads.length,
    totalCount: targetMemberships.length,
    readers,
    nonReaders,
  });
});

router.delete("/announcements/:announcementId", async (req, res): Promise<void> => {
  const params = DeleteAnnouncementParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(announcementsTable)
    .where(
      and(
        eq(announcementsTable.schoolId, ctx.schoolId!),
        eq(announcementsTable.id, params.data.announcementId),
      ),
    );
  res.sendStatus(204);
});

router.get("/announcements/:announcementId/notification-logs", async (req, res): Promise<void> => {
  const params = ListNotificationLogsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  const logs = await db
    .select()
    .from(notificationLogsTable)
    .where(
      and(
        eq(notificationLogsTable.schoolId, ctx.schoolId!),
        eq(notificationLogsTable.announcementId, params.data.announcementId),
      ),
    )
    .orderBy(notificationLogsTable.createdAt);

  res.json(
    ListNotificationLogsResponse.parse(
      logs.map((l) => ({
        id: l.id,
        announcementId: l.announcementId,
        channel: l.channel as "sms" | "email",
        recipientName: l.recipientName,
        recipientContact: l.recipientContact,
        recipientRole: l.recipientRole,
        status: l.status as "simulated" | "sent" | "failed",
        createdAt: l.createdAt,
      })),
    ),
  );
});

router.get("/message-threads", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const myParts = ctx.membershipId
    ? await db
        .select({ threadId: threadParticipantsTable.threadId })
        .from(threadParticipantsTable)
        .where(eq(threadParticipantsTable.membershipId, ctx.membershipId))
    : [];
  const threadIds = myParts.map((p) => p.threadId);

  const threads = threadIds.length
    ? await db
        .select()
        .from(messageThreadsTable)
        .where(
          and(
            eq(messageThreadsTable.schoolId, ctx.schoolId!),
            inArray(messageThreadsTable.id, threadIds),
          ),
        )
        .orderBy(desc(messageThreadsTable.lastMessageAt))
    : [];

  const data = await Promise.all(
    threads.map(async (t) => {
      const parts = await db
        .select()
        .from(threadParticipantsTable)
        .where(eq(threadParticipantsTable.threadId, t.id));
      const [last] = await db
        .select()
        .from(messagesTable)
        .where(eq(messagesTable.threadId, t.id))
        .orderBy(desc(messagesTable.createdAt))
        .limit(1);
      return {
        id: t.id,
        schoolId: t.schoolId,
        subject: t.subject,
        participantNames: parts.map((p) => p.name),
        lastSnippet: last?.body.slice(0, 120) ?? null,
        lastMessageAt: t.lastMessageAt ?? null,
      };
    }),
  );
  res.json(ListMessageThreadsResponse.parse(data));
});

router.post("/message-threads", async (req, res): Promise<void> => {
  const parsed = CreateMessageThreadBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const myName =
    `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() ||
    ctx.user.email;
  const now = new Date();
  const [thread] = await db
    .insert(messageThreadsTable)
    .values({
      schoolId: ctx.schoolId!,
      subject: parsed.data.subject,
      lastMessageAt: now,
    })
    .returning();

  if (ctx.membershipId) {
    await db.insert(threadParticipantsTable).values({
      threadId: thread.id,
      membershipId: ctx.membershipId,
      name: myName,
    });
  }
  const recipientIds = parsed.data.recipientMembershipIds ?? [];
  if (recipientIds.length) {
    const recipients = await db
      .select()
      .from(membershipsTable)
      .where(
        and(
          inArray(membershipsTable.id, recipientIds),
          eq(membershipsTable.schoolId, ctx.schoolId!),
        ),
      );
    for (const r of recipients) {
      await db.insert(threadParticipantsTable).values({
        threadId: thread.id,
        membershipId: r.id,
        name: r.email,
      });
    }
  }

  await db.insert(messagesTable).values({
    threadId: thread.id,
    senderMembershipId: ctx.membershipId,
    senderName: myName,
    body: parsed.data.body,
  });

  const parts = await db
    .select()
    .from(threadParticipantsTable)
    .where(eq(threadParticipantsTable.threadId, thread.id));
  res.status(201).json(
    ListMessageThreadsResponse.element.parse({
      id: thread.id,
      schoolId: thread.schoolId,
      subject: thread.subject,
      participantNames: parts.map((p) => p.name),
      lastSnippet: parsed.data.body.slice(0, 120),
      lastMessageAt: now,
    }),
  );
});

router.get("/message-threads/:threadId", async (req, res): Promise<void> => {
  const params = GetMessageThreadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  const [thread] = await db
    .select()
    .from(messageThreadsTable)
    .where(
      and(
        eq(messageThreadsTable.schoolId, ctx.schoolId!),
        eq(messageThreadsTable.id, params.data.threadId),
      ),
    );
  if (!thread) {
    res.status(404).json({ error: "Thread not found" });
    return;
  }
  if (!(await isThreadParticipant(thread.id, ctx.membershipId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parts = await db
    .select()
    .from(threadParticipantsTable)
    .where(eq(threadParticipantsTable.threadId, thread.id));
  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.threadId, thread.id))
    .orderBy(messagesTable.createdAt);
  res.json(
    GetMessageThreadResponse.parse({
      id: thread.id,
      subject: thread.subject,
      participantNames: parts.map((p) => p.name),
      messages: msgs.map((m) => ({
        id: m.id,
        threadId: m.threadId,
        senderName: m.senderName,
        body: m.body,
        mine: m.senderMembershipId === ctx.membershipId,
        createdAt: m.createdAt,
      })),
    }),
  );
});

router.post(
  "/message-threads/:threadId/messages",
  async (req, res): Promise<void> => {
    const params = SendMessageParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = SendMessageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const ctx = getCtx(req);
    const [thread] = await db
      .select()
      .from(messageThreadsTable)
      .where(
        and(
          eq(messageThreadsTable.schoolId, ctx.schoolId!),
          eq(messageThreadsTable.id, params.data.threadId),
        ),
      );
    if (!thread) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    if (!(await isThreadParticipant(thread.id, ctx.membershipId))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const myName =
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() ||
      ctx.user.email;
    const now = new Date();
    await db.insert(messagesTable).values({
      threadId: thread.id,
      senderMembershipId: ctx.membershipId,
      senderName: myName,
      body: parsed.data.body,
    });
    await db
      .update(messageThreadsTable)
      .set({ lastMessageAt: now })
      .where(eq(messageThreadsTable.id, thread.id));

    const parts = await db
      .select()
      .from(threadParticipantsTable)
      .where(eq(threadParticipantsTable.threadId, thread.id));
    const msgs = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.threadId, thread.id))
      .orderBy(messagesTable.createdAt);
    res.status(201).json(
      GetMessageThreadResponse.parse({
        id: thread.id,
        subject: thread.subject,
        participantNames: parts.map((p) => p.name),
        messages: msgs.map((m) => ({
          id: m.id,
          threadId: m.threadId,
          senderName: m.senderName,
          body: m.body,
          mine: m.senderMembershipId === ctx.membershipId,
          createdAt: m.createdAt,
        })),
      }),
    );
  },
);

export default router;
