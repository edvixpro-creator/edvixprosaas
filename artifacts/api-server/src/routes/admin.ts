import { Router, type IRouter } from "express";
import { eq, and, desc, sql, count, gte } from "drizzle-orm";
import {
  db,
  schoolsTable,
  plansTable,
  membershipsTable,
  subscriptionInvoicesTable,
  billingBanksTable,
  studentsTable,
  staffTable,
  guardiansTable,
} from "@workspace/db";
import {
  GetAdminSummaryResponse,
  ListSchoolsResponse,
  CreateSchoolBody,
  GetSchoolParams,
  GetSchoolResponse,
  UpdateSchoolParams,
  UpdateSchoolBody,
  UpdateSchoolResponse,
  ListPlansResponse,
  CreatePlanBody,
  UpdatePlanParams,
  UpdatePlanBody,
  UpdatePlanResponse,
  DeletePlanParams,
  ListSubscriptionInvoicesQueryParams,
  ListSubscriptionInvoicesResponse,
  GenerateSubscriptionInvoiceParams,
  MarkSubscriptionInvoicePaidParams,
  MarkSubscriptionInvoicePaidResponse,
  UpdateSubscriptionInvoiceParams,
  DeleteSubscriptionInvoiceParams,
} from "@workspace/api-zod";
import { requirePlatformOwner, slugify } from "../lib/auth";
import { serializeSchool } from "../lib/serialize";

const router: IRouter = Router();

router.get("/admin/summary", requirePlatformOwner, async (_req, res): Promise<void> => {
  const schools = await db.select().from(schoolsTable);
  const totalSchools = schools.length;
  const activeSubscriptions = schools.filter((s) => s.subscriptionStatus === "active").length;
  const trialSchools = schools.filter((s) => s.subscriptionStatus === "trial").length;
  const suspendedSchools = schools.filter((s) => s.subscriptionStatus === "suspended").length;
  const monthlyRevenue = schools.filter((s) => s.subscriptionStatus === "active").reduce((sum, s) => sum + s.monthlyPrice, 0);

  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const currentYearStart = new Date(now.getFullYear(), 0, 1);

  const [{ currentMonthRevenue }] = await db
    .select({ currentMonthRevenue: sql<number>`coalesce(sum(${subscriptionInvoicesTable.amount}), 0)::float` })
    .from(subscriptionInvoicesTable)
    .where(and(eq(subscriptionInvoicesTable.status, "paid"), gte(subscriptionInvoicesTable.paidAt, currentMonthStart)));

  const [{ currentYearRevenue }] = await db
    .select({ currentYearRevenue: sql<number>`coalesce(sum(${subscriptionInvoicesTable.amount}), 0)::float` })
    .from(subscriptionInvoicesTable)
    .where(and(eq(subscriptionInvoicesTable.status, "paid"), gte(subscriptionInvoicesTable.paidAt, currentYearStart)));

  const unpaid = await db.select().from(subscriptionInvoicesTable).where(eq(subscriptionInvoicesTable.status, "unpaid"));
  const unpaidInvoices = unpaid.length;
  const unpaidAmount = unpaid.reduce((sum, i) => sum + i.amount, 0);

  const recent = [...schools].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5);
  const recentSchools = await Promise.all(recent.map(serializeSchool));

  const revRows = await db
    .select({
      month: sql<string>`to_char(${subscriptionInvoicesTable.paidAt}, 'YYYY-MM')`,
      amount: sql<number>`coalesce(sum(${subscriptionInvoicesTable.amount}), 0)::float`,
    })
    .from(subscriptionInvoicesTable)
    .where(eq(subscriptionInvoicesTable.status, "paid"))
    .groupBy(sql`to_char(${subscriptionInvoicesTable.paidAt}, 'YYYY-MM')`)
    .orderBy(sql`to_char(${subscriptionInvoicesTable.paidAt}, 'YYYY-MM')`);

  const plans = await db.select().from(plansTable).orderBy(plansTable.monthlyPrice);
  const totalPlans = plans.length;
  const activePlans = plans.filter((p) => p.active).length;

  const [{ totalMemberships }] = await db.select({ totalMemberships: sql<number>`count(*)::int` }).from(membershipsTable);
  const [{ totalAdmins }] = await db.select({ totalAdmins: sql<number>`count(*)::int` }).from(membershipsTable).where(eq(membershipsTable.role, "school_admin"));
  const [{ totalTeachers }] = await db.select({ totalTeachers: sql<number>`count(*)::int` }).from(membershipsTable).where(eq(membershipsTable.role, "teacher"));
  const [{ totalStudents }] = await db.select({ totalStudents: sql<number>`count(*)::int` }).from(studentsTable);
  const [{ totalStaff }] = await db.select({ totalStaff: sql<number>`count(*)::int` }).from(staffTable);
  const [{ totalGuardians }] = await db.select({ totalGuardians: sql<number>`count(*)::int` }).from(guardiansTable);

  const recentInvoicesRows = await db
    .select({
      id: subscriptionInvoicesTable.id,
      schoolId: subscriptionInvoicesTable.schoolId,
      schoolName: schoolsTable.name,
      periodStart: subscriptionInvoicesTable.periodStart,
      periodEnd: subscriptionInvoicesTable.periodEnd,
      amount: subscriptionInvoicesTable.amount,
      status: subscriptionInvoicesTable.status,
      method: subscriptionInvoicesTable.method,
      paidAt: subscriptionInvoicesTable.paidAt,
      createdAt: subscriptionInvoicesTable.createdAt,
    })
    .from(subscriptionInvoicesTable)
    .leftJoin(schoolsTable, eq(schoolsTable.id, subscriptionInvoicesTable.schoolId))
    .orderBy(desc(subscriptionInvoicesTable.createdAt))
    .limit(5);

  const statuses = ["trial", "active", "past_due", "suspended"];
  const schoolsByStatus = statuses.map((st) => ({
    status: st,
    count: schools.filter((s) => s.subscriptionStatus === st).length,
  }));

  res.json(
    GetAdminSummaryResponse.parse({
      totalSchools,
      activeSubscriptions,
      trialSchools,
      suspendedSchools,
      monthlyRevenue,
      currentMonthRevenue,
      currentYearRevenue,
      unpaidInvoices,
      unpaidAmount,
      totalPlans,
      activePlans,
      totalMemberships,
      totalAdmins,
      totalTeachers,
      totalStudents,
      totalStaff,
      totalGuardians,
      recentSchools,
      recentInvoices: recentInvoicesRows.map((r) => ({
        ...r,
        schoolName: r.schoolName ?? "",
        periodStart: new Date(r.periodStart),
        periodEnd: new Date(r.periodEnd),
      })),
      revenueByMonth: revRows.filter((r) => r.month).map((r) => ({ month: r.month, amount: Number(r.amount) })),
      schoolsByStatus,
      plans,
    }),
  );
});

router.get("/schools", requirePlatformOwner, async (_req, res): Promise<void> => {
  const schools = await db
    .select()
    .from(schoolsTable)
    .orderBy(desc(schoolsTable.createdAt));
  const data = await Promise.all(schools.map(serializeSchool));
  res.json(ListSchoolsResponse.parse(data));
});

router.post("/schools", requirePlatformOwner, async (req, res): Promise<void> => {
  const parsed = CreateSchoolBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const b = parsed.data;
  let monthlyPrice = 0;
  let maxStudents = 500;
  let maxStaff = 100;
  if (b.planId) {
    const [plan] = await db
      .select()
      .from(plansTable)
      .where(eq(plansTable.id, b.planId));
    if (plan) {
      monthlyPrice = plan.monthlyPrice;
      maxStudents = plan.maxStudents;
      maxStaff = plan.maxStaff;
    }
  }
  let slug = slugify(b.name);
  const existing = await db
    .select({ slug: schoolsTable.slug })
    .from(schoolsTable)
    .where(eq(schoolsTable.slug, slug));
  if (existing.length > 0) slug = `${slug}-${Date.now().toString(36)}`;

  const [school] = await db
    .insert(schoolsTable)
    .values({
      name: b.name,
      slug,
      address: b.address ?? null,
      phone: b.phone ?? null,
      email: b.email ?? null,
      adminEmail: b.adminEmail.toLowerCase(),
      planId: b.planId ?? null,
      selfPayEnabled: b.selfPayEnabled ?? false,
      monthlyPrice,
      maxStudents,
      maxStaff,
      subscriptionStatus: b.subscriptionStatus ?? (b.planId ? "active" : "trial"),
    })
    .returning();

  await db.insert(membershipsTable).values({
    schoolId: school.id,
    email: b.adminEmail.toLowerCase(),
    role: "school_admin",
    status: "active",
  });

  res.status(201).json(GetSchoolResponse.parse(await serializeSchool(school)));
});

router.get("/schools/:schoolId", requirePlatformOwner, async (req, res): Promise<void> => {
  const params = GetSchoolParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.id, params.data.schoolId));
  if (!school) {
    res.status(404).json({ error: "School not found" });
    return;
  }
  res.json(GetSchoolResponse.parse(await serializeSchool(school)));
});

router.patch("/schools/:schoolId", requirePlatformOwner, async (req, res): Promise<void> => {
  const params = UpdateSchoolParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateSchoolBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const b = parsed.data;
  const set: Record<string, unknown> = {};
  if (b.name != null) set.name = b.name;
  if (b.address !== undefined) set.address = b.address;
  if (b.phone !== undefined) set.phone = b.phone;
  if (b.email !== undefined) set.email = b.email;
  if (b.logoUrl !== undefined) set.logoUrl = b.logoUrl;
  if (b.subscriptionStatus != null)
    set.subscriptionStatus = b.subscriptionStatus;
  if (b.selfPayEnabled != null) set.selfPayEnabled = b.selfPayEnabled;
  if (b.planId !== undefined) {
    set.planId = b.planId;
    if (b.planId) {
      const [plan] = await db
        .select()
        .from(plansTable)
        .where(eq(plansTable.id, b.planId));
      if (plan) {
        set.monthlyPrice = plan.monthlyPrice;
        set.maxStudents = plan.maxStudents;
        set.maxStaff = plan.maxStaff;
      }
    }
  }

  const [school] = await db
    .update(schoolsTable)
    .set(set)
    .where(eq(schoolsTable.id, params.data.schoolId))
    .returning();
  if (!school) {
    res.status(404).json({ error: "School not found" });
    return;
  }
  res.json(UpdateSchoolResponse.parse(await serializeSchool(school)));
});

router.delete("/schools/:schoolId", requirePlatformOwner, async (req, res): Promise<void> => {
  const params = GetSchoolParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { schoolId } = params.data;
  const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, schoolId));
  if (!school) {
    res.status(404).json({ error: "School not found" });
    return;
  }
  await db.delete(membershipsTable).where(eq(membershipsTable.schoolId, schoolId));
  await db.delete(schoolsTable).where(eq(schoolsTable.id, schoolId));
  res.sendStatus(204);
});

router.get("/plans", requirePlatformOwner, async (_req, res): Promise<void> => {
  const plans = await db
    .select()
    .from(plansTable)
    .orderBy(plansTable.monthlyPrice);
  res.json(ListPlansResponse.parse(plans));
});

router.post("/plans", requirePlatformOwner, async (req, res): Promise<void> => {
  const parsed = CreatePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const b = parsed.data;
  const [plan] = await db
    .insert(plansTable)
    .values({
      name: b.name,
      monthlyPrice: b.monthlyPrice,
      maxStudents: b.maxStudents,
      maxStaff: b.maxStaff,
      features: b.features ?? [],
      active: b.active ?? true,
    })
    .returning();
  res.status(201).json(UpdatePlanResponse.parse(plan));
});

router.patch("/plans/:planId", requirePlatformOwner, async (req, res): Promise<void> => {
  const params = UpdatePlanParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdatePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const b = parsed.data;
  const [plan] = await db
    .update(plansTable)
    .set({
      name: b.name,
      monthlyPrice: b.monthlyPrice,
      maxStudents: b.maxStudents,
      maxStaff: b.maxStaff,
      features: b.features ?? [],
      active: b.active ?? true,
    })
    .where(eq(plansTable.id, params.data.planId))
    .returning();
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }
  res.json(UpdatePlanResponse.parse(plan));
});

router.delete("/plans/:planId", requirePlatformOwner, async (req, res): Promise<void> => {
  const params = DeletePlanParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(plansTable).where(eq(plansTable.id, params.data.planId));
  res.sendStatus(204);
});

function generateInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(Math.random() * 90000) + 10000;
  return `INV-${year}-${rand}`;
}

async function serializeInvoice(invId: string) {
  const [row] = await db
    .select({
      id: subscriptionInvoicesTable.id,
      invoiceNumber: subscriptionInvoicesTable.invoiceNumber,
      schoolId: subscriptionInvoicesTable.schoolId,
      schoolName: schoolsTable.name,
      periodStart: subscriptionInvoicesTable.periodStart,
      periodEnd: subscriptionInvoicesTable.periodEnd,
      dueDate: subscriptionInvoicesTable.dueDate,
      amount: subscriptionInvoicesTable.amount,
      status: subscriptionInvoicesTable.status,
      method: subscriptionInvoicesTable.method,
      paidAt: subscriptionInvoicesTable.paidAt,
      createdAt: subscriptionInvoicesTable.createdAt,
    })
    .from(subscriptionInvoicesTable)
    .leftJoin(
      schoolsTable,
      eq(schoolsTable.id, subscriptionInvoicesTable.schoolId),
    )
    .where(eq(subscriptionInvoicesTable.id, invId));
  return row;
}

router.get("/subscription-invoices", requirePlatformOwner, async (req, res): Promise<void> => {
  const q = ListSubscriptionInvoicesQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: q.error.message });
    return;
  }
  const conds = [];
  if (q.data.schoolId)
    conds.push(eq(subscriptionInvoicesTable.schoolId, q.data.schoolId));
  if (q.data.status)
    conds.push(eq(subscriptionInvoicesTable.status, q.data.status));

  const rows = await db
    .select({
      id: subscriptionInvoicesTable.id,
      invoiceNumber: subscriptionInvoicesTable.invoiceNumber,
      schoolId: subscriptionInvoicesTable.schoolId,
      schoolName: schoolsTable.name,
      periodStart: subscriptionInvoicesTable.periodStart,
      periodEnd: subscriptionInvoicesTable.periodEnd,
      dueDate: subscriptionInvoicesTable.dueDate,
      amount: subscriptionInvoicesTable.amount,
      status: subscriptionInvoicesTable.status,
      method: subscriptionInvoicesTable.method,
      paidAt: subscriptionInvoicesTable.paidAt,
      createdAt: subscriptionInvoicesTable.createdAt,
    })
    .from(subscriptionInvoicesTable)
    .leftJoin(
      schoolsTable,
      eq(schoolsTable.id, subscriptionInvoicesTable.schoolId),
    )
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(subscriptionInvoicesTable.createdAt));

  res.json(
    ListSubscriptionInvoicesResponse.parse(
      rows.map((r) => ({
        ...r,
        schoolName: r.schoolName ?? "",
        periodStart: new Date(r.periodStart),
        periodEnd: new Date(r.periodEnd),
      })),
    ),
  );
});

router.post(
  "/schools/:schoolId/subscription-invoices",
  requirePlatformOwner,
  async (req, res): Promise<void> => {
    const params = GenerateSubscriptionInvoiceParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [school] = await db
      .select()
      .from(schoolsTable)
      .where(eq(schoolsTable.id, params.data.schoolId));
    if (!school) {
      res.status(404).json({ error: "School not found" });
      return;
    }
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const body = req.body as { dueDate?: string; method?: string } | undefined;
    const dueDateStr = body?.dueDate
      ? new Date(body.dueDate).toISOString().slice(0, 10)
      : new Date(now.getFullYear(), now.getMonth(), 10).toISOString().slice(0, 10);
    const [inv] = await db
      .insert(subscriptionInvoicesTable)
      .values({
        invoiceNumber: generateInvoiceNumber(),
        schoolId: school.id,
        periodStart: periodStart.toISOString().slice(0, 10),
        periodEnd: periodEnd.toISOString().slice(0, 10),
        dueDate: dueDateStr,
        method: body?.method ?? null,
        amount: school.monthlyPrice,
        status: "unpaid",
      })
      .returning();
    // Transition school to past_due so operational routes are blocked until paid
    if (school.subscriptionStatus !== "suspended") {
      await db
        .update(schoolsTable)
        .set({ subscriptionStatus: "past_due" })
        .where(eq(schoolsTable.id, school.id));
    }
    const row = await serializeInvoice(inv.id);
    res.status(201).json(
      MarkSubscriptionInvoicePaidResponse.parse({
        ...row,
        schoolName: row?.schoolName ?? "",
        periodStart: new Date(row!.periodStart),
        periodEnd: new Date(row!.periodEnd),
      }),
    );
  },
);

router.patch(
  "/subscription-invoices/:invoiceId",
  requirePlatformOwner,
  async (req, res): Promise<void> => {
    const params = UpdateSubscriptionInvoiceParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const body = req.body as {
      amount?: number | null;
      dueDate?: string | null;
      status?: string | null;
      method?: string | null;
      periodStart?: string | null;
      periodEnd?: string | null;
    };
    // Build update payload — date columns use mode:"string" so keep as "YYYY-MM-DD"
    const updates: Partial<typeof subscriptionInvoicesTable.$inferInsert> = {};
    if (body.amount != null) updates.amount = Number(body.amount);
    if ("dueDate" in body) updates.dueDate = body.dueDate ?? null;
    if (body.status != null) updates.status = body.status as string;
    if ("method" in body) updates.method = body.method ?? null;
    if (body.periodStart != null) updates.periodStart = String(body.periodStart);
    if (body.periodEnd != null) updates.periodEnd = String(body.periodEnd);
    if (body.status === "paid") updates.paidAt = new Date();
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" }); return;
    }
    const [inv] = await db
      .update(subscriptionInvoicesTable)
      .set(updates)
      .where(eq(subscriptionInvoicesTable.id, params.data.invoiceId))
      .returning();
    if (!inv) { res.status(404).json({ error: "Invoice not found" }); return; }
    const school = await db.select().from(schoolsTable).where(eq(schoolsTable.id, inv.schoolId)).limit(1);
    res.json({
      ...inv,
      schoolName: school[0]?.name ?? "",
      periodStart: new Date(inv.periodStart),
      periodEnd: new Date(inv.periodEnd),
    });
  },
);

router.delete(
  "/subscription-invoices/:invoiceId",
  requirePlatformOwner,
  async (req, res): Promise<void> => {
    const params = DeleteSubscriptionInvoiceParams.safeParse(req.params);
    if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
    const deleted = await db
      .delete(subscriptionInvoicesTable)
      .where(eq(subscriptionInvoicesTable.id, params.data.invoiceId))
      .returning();
    if (!deleted.length) { res.status(404).json({ error: "Invoice not found" }); return; }
    res.status(204).send();
  },
);

router.post(
  "/subscription-invoices/:invoiceId/mark-paid",
  requirePlatformOwner,
  async (req, res): Promise<void> => {
    const params = MarkSubscriptionInvoicePaidParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const payMethod = (req.body as { method?: string })?.method ?? "manual";
    const [inv] = await db
      .update(subscriptionInvoicesTable)
      .set({ status: "paid", method: payMethod, paidAt: new Date() })
      .where(eq(subscriptionInvoicesTable.id, params.data.invoiceId))
      .returning();
    if (!inv) {
      res.status(404).json({ error: "Invoice not found" });
      return;
    }
    const now = new Date();
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    await db
      .update(schoolsTable)
      .set({
        subscriptionStatus: "active",
        currentPeriodEnd: periodEnd.toISOString().slice(0, 10),
      })
      .where(eq(schoolsTable.id, inv.schoolId));

    const row = await serializeInvoice(inv.id);
    res.json(
      MarkSubscriptionInvoicePaidResponse.parse({
        ...row,
        schoolName: row?.schoolName ?? "",
        periodStart: new Date(row!.periodStart),
        periodEnd: new Date(row!.periodEnd),
      }),
    );
  },
);

// ── Billing Banks ──────────────────────────────────────────────────────────
router.get("/billing-banks", requirePlatformOwner, async (_req, res): Promise<void> => {
  const banks = await db.select().from(billingBanksTable).orderBy(billingBanksTable.createdAt);
  res.json(banks);
});

router.post("/billing-banks", requirePlatformOwner, async (req, res): Promise<void> => {
  const body = req.body as {
    name: string;
    logoUrl?: string | null;
    accountTitle?: string | null;
    accountNumber?: string | null;
    iban?: string | null;
    branchCode?: string | null;
    swiftCode?: string | null;
    isActive?: boolean;
  };
  if (!body.name?.trim()) { res.status(400).json({ error: "Bank name is required" }); return; }
  const [bank] = await db.insert(billingBanksTable).values({
    name: body.name.trim(),
    logoUrl: body.logoUrl ?? null,
    accountTitle: body.accountTitle ?? null,
    accountNumber: body.accountNumber ?? null,
    iban: body.iban ?? null,
    branchCode: body.branchCode ?? null,
    swiftCode: body.swiftCode ?? null,
    isActive: body.isActive ?? true,
  }).returning();
  res.status(201).json(bank);
});

router.patch("/billing-banks/:bankId", requirePlatformOwner, async (req, res): Promise<void> => {
  const { bankId } = req.params;
  const body = req.body as Partial<{
    name: string; logoUrl: string | null; accountTitle: string | null;
    accountNumber: string | null; iban: string | null; branchCode: string | null;
    swiftCode: string | null; isActive: boolean;
  }>;
  const updates: Partial<typeof billingBanksTable.$inferInsert> = {};
  if (body.name != null) updates.name = body.name;
  if ("logoUrl" in body) updates.logoUrl = body.logoUrl ?? null;
  if ("accountTitle" in body) updates.accountTitle = body.accountTitle ?? null;
  if ("accountNumber" in body) updates.accountNumber = body.accountNumber ?? null;
  if ("iban" in body) updates.iban = body.iban ?? null;
  if ("branchCode" in body) updates.branchCode = body.branchCode ?? null;
  if ("swiftCode" in body) updates.swiftCode = body.swiftCode ?? null;
  if (body.isActive != null) updates.isActive = body.isActive;
  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }
  const [bank] = await db.update(billingBanksTable).set(updates).where(eq(billingBanksTable.id, bankId)).returning();
  if (!bank) { res.status(404).json({ error: "Bank not found" }); return; }
  res.json(bank);
});

router.delete("/billing-banks/:bankId", requirePlatformOwner, async (req, res): Promise<void> => {
  const { bankId } = req.params;
  const deleted = await db.delete(billingBanksTable).where(eq(billingBanksTable.id, bankId)).returning();
  if (!deleted.length) { res.status(404).json({ error: "Bank not found" }); return; }
  res.status(204).send();
});

export default router;
