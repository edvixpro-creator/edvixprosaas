import type { Request, Response, NextFunction } from "express";
import { eq, and, isNull, sql } from "drizzle-orm";
import { clerkClient, getAuth } from "@clerk/express";
import {
  db,
  usersTable,
  membershipsTable,
  schoolsTable,
  staffTable,
  studentsTable,
  guardiansTable,
  type User,
} from "@workspace/db";

export interface AppCtx {
  user: User;
  role: string;
  schoolId: string | null;
  membershipId: string | null;
  staffId: string | null;
  studentId: string | null;
  guardianId: string | null;
}

export interface AuthedRequest extends Request {
  ctx: AppCtx;
}

export function getCtx(req: Request): AppCtx {
  return (req as AuthedRequest).ctx;
}

async function provisionUser(clerkUserId: string): Promise<User | null> {
  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId));
  if (existing[0]) return existing[0];

  let email = "";
  let firstName: string | null = null;
  let lastName: string | null = null;
  try {
    const cu = await clerkClient.users.getUser(clerkUserId);
    const primary =
      cu.emailAddresses.find((e) => e.id === cu.primaryEmailAddressId) ??
      cu.emailAddresses[0];
    email = primary?.emailAddress?.toLowerCase() ?? "";
    firstName = cu.firstName;
    lastName = cu.lastName;
  } catch {
    return null;
  }
  if (!email) return null;

  const byEmail = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email));
  if (byEmail[0]) {
    const [updated] = await db
      .update(usersTable)
      .set({ clerkUserId, firstName, lastName })
      .where(eq(usersTable.id, byEmail[0].id))
      .returning();
    await linkMemberships(updated.id, email);
    return updated;
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable);
  const isFirst = Number(count) === 0;

  const [created] = await db
    .insert(usersTable)
    .values({
      clerkUserId,
      email,
      firstName,
      lastName,
      isPlatformOwner: isFirst,
    })
    .returning();

  await linkMemberships(created.id, email);
  return created;
}

async function linkMemberships(userId: string, email: string): Promise<void> {
  await db
    .update(membershipsTable)
    .set({ userId })
    .where(
      and(
        eq(membershipsTable.email, email),
        isNull(membershipsTable.userId),
      ),
    );
}

export async function resolveCtx(user: User): Promise<AppCtx> {
  const base: AppCtx = {
    user,
    role: "none",
    schoolId: null,
    membershipId: null,
    staffId: null,
    studentId: null,
    guardianId: null,
  };

  if (user.isPlatformOwner) {
    if (!user.activeSchoolId) {
      return { ...base, role: "platform_owner" };
    }
    const role = user.viewAsRole ?? "school_admin";
    const ctx: AppCtx = {
      ...base,
      role,
      schoolId: user.activeSchoolId,
    };
    if (user.viewAsMembershipId) {
      const [m] = await db
        .select()
        .from(membershipsTable)
        .where(eq(membershipsTable.id, user.viewAsMembershipId));
      if (m && m.schoolId === user.activeSchoolId) {
        ctx.membershipId = m.id;
        ctx.staffId = m.linkedStaffId;
        ctx.studentId = m.linkedStudentId;
        ctx.guardianId = m.linkedGuardianId;
      }
    }
    await fillPortalEntity(ctx);
    return ctx;
  }

  const memberships = await db
    .select()
    .from(membershipsTable)
    .where(
      and(
        eq(membershipsTable.userId, user.id),
        eq(membershipsTable.status, "active"),
      ),
    );
  if (memberships.length === 0) return base;

  const active =
    memberships.find((m) => m.schoolId === user.activeSchoolId) ??
    memberships[0];

  const ctx: AppCtx = {
    ...base,
    role: active.role,
    schoolId: active.schoolId,
    membershipId: active.id,
    staffId: active.linkedStaffId,
    studentId: active.linkedStudentId,
    guardianId: active.linkedGuardianId,
  };
  await fillPortalEntity(ctx);
  return ctx;
}

async function fillPortalEntity(ctx: AppCtx): Promise<void> {
  if (!ctx.schoolId) return;
  // The convenience fallback below assigns an arbitrary entity in the school
  // when a linked id is missing. This is only safe for platform owners, who
  // already have full access to every record in their school (used to preview
  // portals via "view as"). Real teacher/student/parent users must rely on
  // their own linked entity id; otherwise role-specific endpoints fail
  // explicitly rather than impersonating another user's records.
  if (!ctx.user.isPlatformOwner) return;
  if (ctx.role === "teacher" && !ctx.staffId) {
    const [s] = await db
      .select()
      .from(staffTable)
      .where(
        and(
          eq(staffTable.schoolId, ctx.schoolId),
          eq(staffTable.role, "teacher"),
        ),
      )
      .limit(1);
    if (s) ctx.staffId = s.id;
  }
  if (ctx.role === "student" && !ctx.studentId) {
    const [s] = await db
      .select()
      .from(studentsTable)
      .where(eq(studentsTable.schoolId, ctx.schoolId))
      .limit(1);
    if (s) ctx.studentId = s.id;
  }
  if (ctx.role === "parent" && !ctx.guardianId) {
    const [g] = await db
      .select()
      .from(guardiansTable)
      .where(eq(guardiansTable.schoolId, ctx.schoolId))
      .limit(1);
    if (g) ctx.guardianId = g.id;
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const auth = getAuth(req);
  const clerkUserId = auth?.userId;
  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const user = await provisionUser(clerkUserId);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  (req as AuthedRequest).ctx = await resolveCtx(user);
  next();
}

export function requirePlatformOwner(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const ctx = getCtx(req);
  if (!ctx.user.isPlatformOwner) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

export function requireSchool(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const ctx = getCtx(req);
  if (!ctx.schoolId) {
    res.status(403).json({ error: "No active school context" });
    return;
  }
  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ctx = getCtx(req);
    if (!ctx.schoolId) {
      res.status(403).json({ error: "No active school context" });
      return;
    }
    if (!roles.includes(ctx.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}

export async function assertSchoolActive(
  schoolId: string,
): Promise<{ ok: boolean; status: string | null }> {
  const [school] = await db
    .select({ subscriptionStatus: schoolsTable.subscriptionStatus })
    .from(schoolsTable)
    .where(eq(schoolsTable.id, schoolId));
  if (!school) return { ok: false, status: null };
  const blocked = school.subscriptionStatus === "suspended" || school.subscriptionStatus === "past_due";
  return { ok: !blocked, status: school.subscriptionStatus };
}

export function requireActiveSchool(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const ctx = getCtx(req);
  if (!ctx.schoolId) {
    next();
    return;
  }
  assertSchoolActive(ctx.schoolId)
    .then(({ ok, status }) => {
      if (!ok) {
        const isPastDue = status === "past_due";
        res.status(402).json({
          error: isPastDue
            ? "This school has an outstanding subscription invoice. Please settle the payment to restore access."
            : "This school's subscription is suspended. Please settle the subscription to restore access.",
          code: isPastDue ? "school_past_due" : "school_suspended",
        });
        return;
      }
      next();
    })
    .catch(next);
}

export function gradeLetter(percent: number | null): string | null {
  if (percent == null) return null;
  if (percent >= 90) return "A";
  if (percent >= 80) return "B";
  if (percent >= 70) return "C";
  if (percent >= 60) return "D";
  return "F";
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40) || "school"
  );
}
