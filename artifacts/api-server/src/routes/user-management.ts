import { Router, type IRouter } from "express";
import { eq, and, desc, asc } from "drizzle-orm";
import {
  db,
  membershipsTable,
  usersTable,
  studentsTable,
  customRolesTable,
  rolePermissionsTable,
  activityLogsTable,
  parentStudentLinksTable,
} from "@workspace/db";
import { requireSchool, requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();

router.use(requireSchool);
router.use(requireRole("school_admin"));

// ── Helpers ───────────────────────────────────────────────────────────────────

function getIp(req: any): string {
  return (
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    "unknown"
  );
}

async function logActivity(
  schoolId: string,
  userId: string | null,
  userName: string | null,
  userEmail: string | null,
  action: string,
  module: string,
  details: string,
  ipAddress: string,
) {
  try {
    await db.insert(activityLogsTable).values({
      schoolId,
      userId,
      userName,
      userEmail,
      action,
      module,
      details,
      ipAddress,
    });
  } catch (_) {}
}

// ── Users (memberships) ───────────────────────────────────────────────────────

router.get("/user-management/users", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const memberships = await db
      .select()
      .from(membershipsTable)
      .where(eq(membershipsTable.schoolId, schoolId))
      .orderBy(desc(membershipsTable.createdAt));

    const userIds = memberships
      .map((m) => m.userId)
      .filter(Boolean) as string[];

    let usersMap: Record<string, any> = {};
    if (userIds.length > 0) {
      const users = await db
        .select()
        .from(usersTable)
        .where(
          userIds.length === 1
            ? eq(usersTable.id, userIds[0])
            : (usersTable.id as any).in
              ? (usersTable.id as any).in(userIds)
              : eq(usersTable.id, userIds[0]),
        );
      for (const u of users) {
        usersMap[u.id] = u;
      }
    }

    const result = memberships.map((m) => {
      const u = m.userId ? usersMap[m.userId] : null;
      return {
        id: m.id,
        email: m.email,
        role: m.role,
        status: m.status,
        linkedStudentId: m.linkedStudentId,
        linkedStaffId: m.linkedStaffId,
        linkedGuardianId: m.linkedGuardianId,
        createdAt: m.createdAt,
        firstName: u?.firstName ?? null,
        lastName: u?.lastName ?? null,
        clerkUserId: u?.clerkUserId ?? null,
      };
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/user-management/users/:membershipId", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;
    const { membershipId } = req.params;
    const { role, status } = req.body;

    const updates: any = {};
    if (role) updates.role = role;
    if (status) updates.status = status;

    const [updated] = await db
      .update(membershipsTable)
      .set(updates)
      .where(
        and(
          eq(membershipsTable.id, membershipId),
          eq(membershipsTable.schoolId, schoolId),
        ),
      )
      .returning();

    if (!updated) return res.status(404).json({ error: "Not found" });

    await logActivity(
      schoolId,
      ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      `Updated user membership (${role ?? status ?? "edited"})`,
      "User Management",
      `Membership ${membershipId} updated`,
      getIp(req),
    );

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/user-management/users/:membershipId", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;
    const { membershipId } = req.params;

    await db
      .delete(membershipsTable)
      .where(
        and(
          eq(membershipsTable.id, membershipId),
          eq(membershipsTable.schoolId, schoolId),
        ),
      );

    await logActivity(
      schoolId,
      ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      "Removed user from school",
      "User Management",
      `Membership ${membershipId} deleted`,
      getIp(req),
    );

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Custom Roles ──────────────────────────────────────────────────────────────

router.get("/user-management/roles", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const roles = await db
      .select()
      .from(customRolesTable)
      .where(eq(customRolesTable.schoolId, ctx.schoolId!))
      .orderBy(asc(customRolesTable.name));
    res.json(roles);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/user-management/roles", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { name, description, color } = req.body;
    if (!name) return res.status(400).json({ error: "name required" });

    const [role] = await db
      .insert(customRolesTable)
      .values({ schoolId: ctx.schoolId!, name, description, color: color || "#6366f1" })
      .returning();

    await logActivity(
      ctx.schoolId!,
      ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      `Created role: ${name}`,
      "Role Management",
      `Role ${role.id} created`,
      getIp(req),
    );

    res.json(role);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/user-management/roles/:roleId", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { roleId } = req.params;
    const { name, description, color } = req.body;

    const [updated] = await db
      .update(customRolesTable)
      .set({ name, description, color })
      .where(
        and(
          eq(customRolesTable.id, roleId),
          eq(customRolesTable.schoolId, ctx.schoolId!),
        ),
      )
      .returning();

    if (!updated) return res.status(404).json({ error: "Not found" });

    await logActivity(
      ctx.schoolId!,
      ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      `Updated role: ${name}`,
      "Role Management",
      `Role ${roleId} updated`,
      getIp(req),
    );

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/user-management/roles/:roleId", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { roleId } = req.params;

    await db
      .delete(rolePermissionsTable)
      .where(eq(rolePermissionsTable.roleId, roleId));
    await db
      .delete(customRolesTable)
      .where(
        and(
          eq(customRolesTable.id, roleId),
          eq(customRolesTable.schoolId, ctx.schoolId!),
        ),
      );

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Role Permissions ──────────────────────────────────────────────────────────

router.get("/user-management/roles/:roleId/permissions", async (req, res) => {
  try {
    const { roleId } = req.params;
    const perms = await db
      .select()
      .from(rolePermissionsTable)
      .where(eq(rolePermissionsTable.roleId, roleId));
    res.json(perms);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/user-management/roles/:roleId/permissions", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { roleId } = req.params;
    const { permissions } = req.body as {
      permissions: Array<{
        module: string;
        canView: boolean;
        canCreate: boolean;
        canEdit: boolean;
        canDelete: boolean;
      }>;
    };

    await db
      .delete(rolePermissionsTable)
      .where(eq(rolePermissionsTable.roleId, roleId));

    if (permissions && permissions.length > 0) {
      await db.insert(rolePermissionsTable).values(
        permissions.map((p) => ({
          roleId,
          schoolId: ctx.schoolId!,
          module: p.module,
          canView: p.canView,
          canCreate: p.canCreate,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
        })),
      );
    }

    await logActivity(
      ctx.schoolId!,
      ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      "Updated role permissions",
      "Permission Management",
      `Role ${roleId} permissions updated`,
      getIp(req),
    );

    const result = await db
      .select()
      .from(rolePermissionsTable)
      .where(eq(rolePermissionsTable.roleId, roleId));
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Activity Logs ─────────────────────────────────────────────────────────────

router.get("/user-management/activity-logs", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { limit = "100", module: mod } = req.query as any;

    const conds: any[] = [eq(activityLogsTable.schoolId, ctx.schoolId!)];
    if (mod) conds.push(eq(activityLogsTable.module, mod));

    const logs = await db
      .select()
      .from(activityLogsTable)
      .where(conds.length === 1 ? conds[0] : and(...conds))
      .orderBy(desc(activityLogsTable.createdAt))
      .limit(parseInt(limit));

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/user-management/activity-logs", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { action, module: mod, details } = req.body;
    if (!action) return res.status(400).json({ error: "action required" });

    await logActivity(
      ctx.schoolId!,
      ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      action,
      mod || "General",
      details || "",
      getIp(req),
    );

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Parent-Student Links ──────────────────────────────────────────────────────

router.get("/user-management/parent-links", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const parentMemberships = await db
      .select()
      .from(membershipsTable)
      .where(and(eq(membershipsTable.schoolId, schoolId), eq(membershipsTable.role, "parent")))
      .orderBy(desc(membershipsTable.createdAt));

    const membershipIds = parentMemberships.map((m) => m.id);

    // Fetch all student links for these parents
    let linksMap: Record<string, any[]> = {};
    if (membershipIds.length > 0) {
      const allLinks = await db
        .select({
          membershipId: parentStudentLinksTable.membershipId,
          studentId: parentStudentLinksTable.studentId,
          relationship: parentStudentLinksTable.relationship,
          linkId: parentStudentLinksTable.id,
          firstName: studentsTable.firstName,
          lastName: studentsTable.lastName,
          admissionNo: studentsTable.admissionNo,
        })
        .from(parentStudentLinksTable)
        .leftJoin(studentsTable, eq(studentsTable.id, parentStudentLinksTable.studentId))
        .where(eq(parentStudentLinksTable.schoolId, schoolId));

      for (const l of allLinks) {
        if (!linksMap[l.membershipId]) linksMap[l.membershipId] = [];
        linksMap[l.membershipId].push({
          linkId: l.linkId,
          studentId: l.studentId,
          relationship: l.relationship,
          firstName: l.firstName,
          lastName: l.lastName,
          admissionNo: l.admissionNo,
        });
      }
    }

    const result = parentMemberships.map((m) => ({
      id: m.id,
      email: m.email,
      status: m.status,
      linkedStudents: linksMap[m.id] ?? [],
      createdAt: m.createdAt,
    }));

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Add a student link for a parent
router.post("/user-management/parent-links/:membershipId/students", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { membershipId } = req.params;
    const { studentId, relationship = "guardian" } = req.body;
    if (!studentId) return res.status(400).json({ error: "studentId required" });

    const [link] = await db
      .insert(parentStudentLinksTable)
      .values({ schoolId: ctx.schoolId!, membershipId, studentId, relationship })
      .onConflictDoNothing()
      .returning();

    await logActivity(
      ctx.schoolId!, ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      "Linked parent to student", "Parent-Student Linking",
      `Parent ${membershipId} linked to student ${studentId}`, getIp(req),
    );

    res.json(link ?? { ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Remove a student link for a parent
router.delete("/user-management/parent-links/:membershipId/students/:studentId", async (req, res) => {
  try {
    const ctx = getCtx(req);
    const { membershipId, studentId } = req.params;

    await db
      .delete(parentStudentLinksTable)
      .where(
        and(
          eq(parentStudentLinksTable.membershipId, membershipId),
          eq(parentStudentLinksTable.studentId, studentId),
          eq(parentStudentLinksTable.schoolId, ctx.schoolId!),
        ),
      );

    await logActivity(
      ctx.schoolId!, ctx.user.id,
      `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() || ctx.user.email,
      ctx.user.email,
      "Unlinked parent from student", "Parent-Student Linking",
      `Parent ${membershipId} unlinked from student ${studentId}`, getIp(req),
    );

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── AI Assistant ──────────────────────────────────────────────────────────────

router.post("/user-management/ai-assist", async (req, res) => {
  try {
    const { messages } = req.body as { messages: Array<{ role: string; content: string }> };
    if (!messages?.length) return res.status(400).json({ error: "messages required" });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(503).json({ error: "AI not configured" });

    const systemPrompt = `You are an expert EdvixPro School ERP assistant specializing in User Management. You help school administrators manage users, roles, permissions, security, parent-student links, and activity monitoring. Answer in a helpful, concise way. If the user writes in Urdu, respond in Urdu. If in English, respond in English.`;

    const geminiMessages = [
      { role: "user", parts: [{ text: systemPrompt + "\n\nUser message: " + messages[messages.length - 1].content }] },
    ];

    if (messages.length > 1) {
      const history = messages.slice(0, -1).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));
      geminiMessages.unshift(...history);
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: geminiMessages }),
      },
    );

    if (!response.ok) {
      const txt = await response.text();
      return res.status(500).json({ error: txt });
    }

    const data: any = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "Sorry, I could not generate a response.";

    res.json({ reply: text });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
