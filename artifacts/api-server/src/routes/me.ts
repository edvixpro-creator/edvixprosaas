import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import {
  db,
  usersTable,
  membershipsTable,
  schoolsTable,
  type User,
} from "@workspace/db";
import { GetMeResponse, SetContextBody } from "@workspace/api-zod";
import { requireAuth, getCtx, resolveCtx, type AppCtx } from "../lib/auth";

const router: IRouter = Router();

export async function buildMe(user: User, ctx: AppCtx) {
  const rows = await db
    .select({
      id: membershipsTable.id,
      schoolId: membershipsTable.schoolId,
      schoolName: schoolsTable.name,
      role: membershipsTable.role,
      status: membershipsTable.status,
    })
    .from(membershipsTable)
    .leftJoin(schoolsTable, eq(schoolsTable.id, membershipsTable.schoolId))
    .where(eq(membershipsTable.userId, user.id));

  let activeSchoolName: string | null = null;
  let activeSchoolAddress: string | null = null;
  let activeSchoolPhone: string | null = null;
  let activeSchoolLogoUrl: string | null = null;
  if (ctx.schoolId) {
    const [s] = await db
      .select({
        name: schoolsTable.name,
        address: schoolsTable.address,
        phone: schoolsTable.phone,
        logoUrl: schoolsTable.logoUrl,
      })
      .from(schoolsTable)
      .where(eq(schoolsTable.id, ctx.schoolId));
    activeSchoolName = s?.name ?? null;
    activeSchoolAddress = s?.address ?? null;
    activeSchoolPhone = s?.phone ?? null;
    activeSchoolLogoUrl = s?.logoUrl ?? null;
  }

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? undefined,
    lastName: user.lastName ?? undefined,
    isPlatformOwner: user.isPlatformOwner,
    memberships: rows.map((r) => ({
      id: r.id,
      schoolId: r.schoolId,
      schoolName: r.schoolName ?? "",
      role: r.role as
        | "platform_owner"
        | "school_admin"
        | "teacher"
        | "student"
        | "parent",
      status: r.status,
    })),
    activeSchoolId: ctx.schoolId,
    activeSchoolName,
    activeSchoolAddress,
    activeSchoolPhone,
    activeSchoolLogoUrl,
    activeRole: ctx.role === "none" ? null : ctx.role,
  };
}

router.get("/me", requireAuth, async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  res.json(GetMeResponse.parse(await buildMe(ctx.user, ctx)));
});

router.post("/me/context", requireAuth, async (req, res): Promise<void> => {
  const parsed = SetContextBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const { activeSchoolId, viewAsRole, viewAsMemberId } = parsed.data;

  if (ctx.user.isPlatformOwner) {
    await db
      .update(usersTable)
      .set({
        activeSchoolId: activeSchoolId ?? null,
        viewAsRole: viewAsRole ?? null,
        viewAsMembershipId: viewAsMemberId ?? null,
      })
      .where(eq(usersTable.id, ctx.user.id));
  } else {
    if (activeSchoolId) {
      const [m] = await db
        .select()
        .from(membershipsTable)
        .where(
          and(
            eq(membershipsTable.userId, ctx.user.id),
            eq(membershipsTable.schoolId, activeSchoolId),
          ),
        );
      if (!m) {
        res.status(403).json({ error: "Not a member of that school" });
        return;
      }
    }
    await db
      .update(usersTable)
      .set({ activeSchoolId: activeSchoolId ?? null })
      .where(eq(usersTable.id, ctx.user.id));
  }

  const [fresh] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, ctx.user.id));
  const newCtx = await resolveCtx(fresh);
  res.json(GetMeResponse.parse(await buildMe(fresh, newCtx)));
});

export default router;
