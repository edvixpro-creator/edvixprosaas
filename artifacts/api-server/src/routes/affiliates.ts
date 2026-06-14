import { Router, type IRouter } from "express";
import { eq, desc, and, sql } from "drizzle-orm";
import {
  db,
  affiliatesTable,
  referralClicksTable,
  commissionsTable,
  affiliatePayoutsTable,
  commissionRulesTable,
  affiliateLeadsTable,
} from "@workspace/db";
import { getCtx } from "../lib/auth";

function isPO(req: import("express").Request, res: import("express").Response): boolean {
  const ctx = getCtx(req);
  if (!ctx?.user?.isPlatformOwner) { res.status(403).json({ error: "Forbidden" }); return false; }
  return true;
}

// ── Public router (registered before global requireAuth) ──────────────────────
export const publicAffiliatesRouter: IRouter = Router();
const router: IRouter = Router();

// ── helpers ───────────────────────────────────────────────────────────────────

function genCode(name: string): string {
  const base = name.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "X");
  const rnd  = Math.floor(10000 + Math.random() * 89999);
  return `${base}${rnd}`;
}

function levelFromStats(referrals: number, earnings: number): string {
  if (earnings >= 100000 || referrals >= 100) return "platinum";
  if (earnings >= 50000  || referrals >= 50)  return "gold";
  if (earnings >= 10000  || referrals >= 20)  return "silver";
  return "bronze";
}

// ── Public: track a referral click ───────────────────────────────────────────
publicAffiliatesRouter.post("/affiliate/track-click", async (req, res): Promise<void> => {
  const { referralCode } = req.body;
  if (!referralCode) { res.status(400).json({ error: "referralCode required" }); return; }
  const [aff] = await db.select({ id: affiliatesTable.id }).from(affiliatesTable)
    .where(and(eq(affiliatesTable.referralCode, referralCode), eq(affiliatesTable.status, "approved")));
  if (!aff) { res.status(404).json({ error: "Invalid referral code" }); return; }
  await db.insert(referralClicksTable).values({
    affiliateId: aff.id,
    referralCode,
    ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.ip ?? null,
    userAgent: req.headers["user-agent"] ?? null,
  });
  await db.update(affiliatesTable)
    .set({ totalReferrals: sql`${affiliatesTable.totalReferrals} + 1`, updatedAt: new Date() })
    .where(eq(affiliatesTable.id, aff.id));
  res.json({ ok: true });
});

// ── Public: affiliate self-registration ──────────────────────────────────────
publicAffiliatesRouter.post("/affiliate/register", async (req, res): Promise<void> => {
  const { name, email, phone, cnic, paymentMethod, paymentDetails } = req.body;
  if (!name || !email) { res.status(400).json({ error: "name and email are required" }); return; }
  const existing = await db.select({ id: affiliatesTable.id }).from(affiliatesTable)
    .where(eq(affiliatesTable.email, email.toLowerCase().trim()));
  if (existing.length > 0) { res.status(409).json({ error: "Email already registered as affiliate" }); return; }
  let code = genCode(name);
  for (let i = 0; i < 5; i++) {
    const clash = await db.select({ id: affiliatesTable.id }).from(affiliatesTable)
      .where(eq(affiliatesTable.referralCode, code));
    if (clash.length === 0) break;
    code = genCode(name);
  }
  const [aff] = await db.insert(affiliatesTable).values({
    name: name.trim(), email: email.toLowerCase().trim(),
    phone: phone ?? null, cnic: cnic ?? null,
    referralCode: code,
    paymentMethod: paymentMethod ?? null,
    paymentDetails: paymentDetails ? JSON.stringify(paymentDetails) : null,
    status: "pending",
  }).returning();
  res.json({ id: aff.id, referralCode: aff.referralCode, status: aff.status });
});

// ── Dashboard stats ───────────────────────────────────────────────────────────
router.get("/affiliates/dashboard", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const [affs, comms, pays] = await Promise.all([
    db.select().from(affiliatesTable).orderBy(desc(affiliatesTable.createdAt)),
    db.select().from(commissionsTable).orderBy(desc(commissionsTable.createdAt)),
    db.select().from(affiliatePayoutsTable).orderBy(desc(affiliatePayoutsTable.requestedAt)),
  ]);
  const total      = affs.length;
  const active     = affs.filter((a) => a.status === "approved").length;
  const pending    = affs.filter((a) => a.status === "pending").length;
  const totalEarnings  = comms.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0);
  const pendingComms   = comms.filter((c) => c.status === "pending").reduce((s, c) => s + c.amount, 0);
  const pendingPayouts = pays.filter((p) => p.status === "requested" || p.status === "processing").reduce((s, p) => s + p.amount, 0);
  const paidOut    = pays.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const convRate   = total > 0 ? Math.round((affs.reduce((s, a) => s + a.totalConversions, 0) / Math.max(1, affs.reduce((s, a) => s + a.totalReferrals, 0))) * 100) : 0;

  const topAffs = [...affs]
    .filter((a) => a.status === "approved")
    .sort((a, b) => b.totalEarnings - a.totalEarnings)
    .slice(0, 5)
    .map((a) => ({ id: a.id, name: a.name, level: a.level, referrals: a.totalReferrals, conversions: a.totalConversions, earnings: a.totalEarnings }));

  const recentComms = comms.slice(0, 8).map((c) => {
    const aff = affs.find((a) => a.id === c.affiliateId);
    return { ...c, affiliateName: aff?.name ?? "—" };
  });

  res.json({ total, active, pending, totalEarnings, pendingComms, pendingPayouts, paidOut, convRate, topAffs, recentComms });
});

// ── Reports ───────────────────────────────────────────────────────────────────
router.get("/affiliates/reports", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const [affs, comms, pays, clicks] = await Promise.all([
    db.select().from(affiliatesTable),
    db.select().from(commissionsTable).orderBy(desc(commissionsTable.createdAt)),
    db.select().from(affiliatePayoutsTable),
    db.select().from(referralClicksTable).orderBy(desc(referralClicksTable.createdAt)),
  ]);
  const now = new Date();
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d  = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const m  = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const mLabel = d.toLocaleString("en", { month: "short", year: "2-digit" });
    const earned = comms.filter((c) => c.status === "paid" && c.createdAt.toISOString().startsWith(m)).reduce((s, c) => s + c.amount, 0);
    const newAffs = affs.filter((a) => a.createdAt.toISOString().startsWith(m)).length;
    const clks = clicks.filter((c) => c.createdAt.toISOString().startsWith(m)).length;
    return { month: mLabel, earned: Math.round(earned), newAffiliates: newAffs, clicks: clks };
  });
  const levelDist = [
    { name: "Bronze",   count: affs.filter((a) => a.level === "bronze").length },
    { name: "Silver",   count: affs.filter((a) => a.level === "silver").length },
    { name: "Gold",     count: affs.filter((a) => a.level === "gold").length },
    { name: "Platinum", count: affs.filter((a) => a.level === "platinum").length },
  ];
  const typeBreakdown = ["subscription", "admission", "fee"].map((t) => ({
    type: t,
    count: comms.filter((c) => c.referenceType === t).length,
    total: comms.filter((c) => c.referenceType === t).reduce((s, c) => s + c.amount, 0),
  }));
  const topByConversions = [...affs]
    .filter((a) => a.status === "approved")
    .sort((a, b) => b.totalConversions - a.totalConversions)
    .slice(0, 10)
    .map((a) => ({ name: a.name, level: a.level, conversions: a.totalConversions, earnings: a.totalEarnings }));
  res.json({ monthly, levelDist, typeBreakdown, topByConversions });
});

// ── Affiliates CRUD ───────────────────────────────────────────────────────────
router.get("/affiliates", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const affs = await db.select().from(affiliatesTable).orderBy(desc(affiliatesTable.createdAt));
  res.json(affs);
});

// ── Leads (PO view — all affiliates) — must be BEFORE /:id ──────────────────
router.get("/affiliates/leads", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const [leads, affs] = await Promise.all([
    db.select().from(affiliateLeadsTable).orderBy(desc(affiliateLeadsTable.createdAt)),
    db.select({ id: affiliatesTable.id, name: affiliatesTable.name, referralCode: affiliatesTable.referralCode }).from(affiliatesTable),
  ]);
  const affMap: Record<string, { name: string; referralCode: string }> = {};
  for (const a of affs) affMap[a.id] = { name: a.name, referralCode: a.referralCode };
  res.json(leads.map((l) => ({ ...l, affiliateName: affMap[l.affiliateId]?.name ?? "—", referralCode: affMap[l.affiliateId]?.referralCode ?? "—" })));
});

router.put("/affiliates/leads/:leadId/status", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { status } = req.body;
  if (!status) { res.status(400).json({ error: "status required" }); return; }
  const [updated] = await db.update(affiliateLeadsTable)
    .set({ status, updatedAt: new Date() })
    .where(eq(affiliateLeadsTable.id, req.params.leadId))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(updated);
});

router.get("/affiliates/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const [aff] = await db.select().from(affiliatesTable).where(eq(affiliatesTable.id, req.params.id));
  if (!aff) { res.status(404).json({ error: "Not found" }); return; }
  const [clicks, comms, pays] = await Promise.all([
    db.select().from(referralClicksTable).where(eq(referralClicksTable.affiliateId, aff.id)).orderBy(desc(referralClicksTable.createdAt)),
    db.select().from(commissionsTable).where(eq(commissionsTable.affiliateId, aff.id)).orderBy(desc(commissionsTable.createdAt)),
    db.select().from(affiliatePayoutsTable).where(eq(affiliatePayoutsTable.affiliateId, aff.id)).orderBy(desc(affiliatePayoutsTable.requestedAt)),
  ]);
  res.json({ ...aff, clicks, commissions: comms, payouts: pays });
});

router.post("/affiliates", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { name, email, phone, cnic, paymentMethod, paymentDetails, notes } = req.body;
  if (!name || !email) { res.status(400).json({ error: "name and email required" }); return; }
  let code = genCode(name);
  for (let i = 0; i < 5; i++) {
    const clash = await db.select({ id: affiliatesTable.id }).from(affiliatesTable).where(eq(affiliatesTable.referralCode, code));
    if (clash.length === 0) break;
    code = genCode(name);
  }
  const [aff] = await db.insert(affiliatesTable).values({
    name: name.trim(), email: email.toLowerCase().trim(),
    phone: phone ?? null, cnic: cnic ?? null,
    referralCode: code,
    paymentMethod: paymentMethod ?? null,
    paymentDetails: paymentDetails ?? null,
    status: "approved",
    notes: notes ?? null,
  }).returning();
  res.json(aff);
});

router.put("/affiliates/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { name, email, phone, cnic, paymentMethod, paymentDetails, notes, status } = req.body;
  const [aff] = await db.update(affiliatesTable)
    .set({ name, email, phone, cnic, paymentMethod, paymentDetails, notes, status, updatedAt: new Date() })
    .where(eq(affiliatesTable.id, req.params.id))
    .returning();
  if (!aff) { res.status(404).json({ error: "Not found" }); return; }
  res.json(aff);
});

router.put("/affiliates/:id/status", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { status, notes } = req.body;
  if (!["approved", "rejected", "pending", "suspended"].includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  const [aff] = await db.update(affiliatesTable)
    .set({ status, notes: notes ?? null, updatedAt: new Date() })
    .where(eq(affiliatesTable.id, req.params.id))
    .returning();
  if (!aff) { res.status(404).json({ error: "Not found" }); return; }
  res.json(aff);
});

router.delete("/affiliates/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  await db.delete(affiliatesTable).where(eq(affiliatesTable.id, req.params.id));
  res.json({ ok: true });
});

// ── Commissions ───────────────────────────────────────────────────────────────
router.get("/commissions", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const [comms, affs] = await Promise.all([
    db.select().from(commissionsTable).orderBy(desc(commissionsTable.createdAt)),
    db.select({ id: affiliatesTable.id, name: affiliatesTable.name }).from(affiliatesTable),
  ]);
  const affMap: Record<string, string> = {};
  for (const a of affs) affMap[a.id] = a.name;
  res.json(comms.map((c) => ({ ...c, affiliateName: affMap[c.affiliateId] ?? "—" })));
});

router.post("/commissions", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { affiliateId, referenceType, referenceId, referenceLabel, amount, commissionType, rate, notes } = req.body;
  if (!affiliateId || !referenceType || amount == null) {
    res.status(400).json({ error: "affiliateId, referenceType, amount required" }); return;
  }
  const [comm] = await db.insert(commissionsTable).values({
    affiliateId, referenceType, referenceId: referenceId ?? null,
    referenceLabel: referenceLabel ?? null, amount: Number(amount),
    commissionType: commissionType ?? "fixed", rate: rate ? Number(rate) : null,
    notes: notes ?? null,
  }).returning();
  await recalcAffiliate(affiliateId);
  res.json(comm);
});

router.put("/commissions/:id/status", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { status, notes } = req.body;
  if (!["pending", "approved", "paid"].includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  const [comm] = await db.update(commissionsTable)
    .set({ status, notes: notes ?? undefined })
    .where(eq(commissionsTable.id, req.params.id))
    .returning();
  if (!comm) { res.status(404).json({ error: "Not found" }); return; }
  await recalcAffiliate(comm.affiliateId);
  res.json(comm);
});

// ── Payouts ───────────────────────────────────────────────────────────────────
router.get("/affiliate-payouts", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const [pays, affs] = await Promise.all([
    db.select().from(affiliatePayoutsTable).orderBy(desc(affiliatePayoutsTable.requestedAt)),
    db.select({ id: affiliatesTable.id, name: affiliatesTable.name }).from(affiliatesTable),
  ]);
  const affMap: Record<string, string> = {};
  for (const a of affs) affMap[a.id] = a.name;
  res.json(pays.map((p) => ({ ...p, affiliateName: affMap[p.affiliateId] ?? "—" })));
});

router.post("/affiliate-payouts", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { affiliateId, amount, method, accountDetails, notes } = req.body;
  if (!affiliateId || amount == null) {
    res.status(400).json({ error: "affiliateId and amount required" }); return;
  }
  const [payout] = await db.insert(affiliatePayoutsTable).values({
    affiliateId, amount: Number(amount),
    method: method ?? null, accountDetails: accountDetails ?? null,
    notes: notes ?? null, status: "requested",
  }).returning();
  await recalcAffiliate(affiliateId);
  res.json(payout);
});

router.put("/affiliate-payouts/:id/status", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { status, notes } = req.body;
  if (!["requested", "processing", "paid", "rejected"].includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  const [payout] = await db.update(affiliatePayoutsTable)
    .set({ status, notes: notes ?? undefined, processedAt: ["paid", "rejected"].includes(status) ? new Date() : undefined })
    .where(eq(affiliatePayoutsTable.id, req.params.id))
    .returning();
  if (!payout) { res.status(404).json({ error: "Not found" }); return; }
  await recalcAffiliate(payout.affiliateId);
  res.json(payout);
});

// ── Commission Rules ──────────────────────────────────────────────────────────
router.get("/commission-rules", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const rules = await db.select().from(commissionRulesTable).orderBy(commissionRulesTable.type);
  res.json(rules);
});

router.post("/commission-rules", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { type, commissionType, amount, description } = req.body;
  if (!type || amount == null) { res.status(400).json({ error: "type and amount required" }); return; }
  const [rule] = await db.insert(commissionRulesTable).values({
    type, commissionType: commissionType ?? "fixed", amount: Number(amount),
    description: description ?? null,
  }).returning();
  res.json(rule);
});

router.put("/commission-rules/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { type, commissionType, amount, isActive, description } = req.body;
  const [rule] = await db.update(commissionRulesTable)
    .set({ type, commissionType, amount: amount != null ? Number(amount) : undefined, isActive, description })
    .where(eq(commissionRulesTable.id, req.params.id))
    .returning();
  if (!rule) { res.status(404).json({ error: "Not found" }); return; }
  res.json(rule);
});

router.delete("/commission-rules/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  await db.delete(commissionRulesTable).where(eq(commissionRulesTable.id, req.params.id));
  res.json({ ok: true });
});

// ── Affiliate self-service (own account) ──────────────────────────────────────
async function getAffBySelf(req: import("express").Request, res: import("express").Response): Promise<{ aff: import("@workspace/db").Affiliate | null }> {
  const ctx = getCtx(req);
  const email = ctx?.user?.email;
  if (!email) { res.status(401).json({ error: "Unauthorized" }); return { aff: null }; }
  const [aff] = await db.select().from(affiliatesTable).where(eq(affiliatesTable.email, email));
  if (!aff) { res.status(404).json({ error: "No affiliate account found for this email. Please register or contact support." }); return { aff: null }; }
  if (aff.status !== "approved") { res.status(403).json({ error: "Your affiliate account is not yet approved.", status: aff.status }); return { aff: null }; }
  return { aff };
}

router.get("/affiliate/me", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  res.json(aff);
});

router.put("/affiliate/me", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const { name, phone, cnic, paymentMethod, paymentDetails } = req.body;
  const [updated] = await db.update(affiliatesTable).set({
    name: name ?? aff.name,
    phone: phone !== undefined ? phone : aff.phone,
    cnic: cnic !== undefined ? cnic : aff.cnic,
    paymentMethod: paymentMethod !== undefined ? paymentMethod : aff.paymentMethod,
    paymentDetails: paymentDetails !== undefined ? paymentDetails : aff.paymentDetails,
    updatedAt: new Date(),
  }).where(eq(affiliatesTable.id, aff.id)).returning();
  res.json(updated);
});

router.get("/affiliate/me/dashboard", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const [comms, pays, clicks, leads] = await Promise.all([
    db.select().from(commissionsTable).where(eq(commissionsTable.affiliateId, aff.id)).orderBy(desc(commissionsTable.createdAt)),
    db.select().from(affiliatePayoutsTable).where(eq(affiliatePayoutsTable.affiliateId, aff.id)).orderBy(desc(affiliatePayoutsTable.requestedAt)),
    db.select().from(referralClicksTable).where(eq(referralClicksTable.affiliateId, aff.id)),
    db.select().from(affiliateLeadsTable).where(eq(affiliateLeadsTable.affiliateId, aff.id)),
  ]);
  const now = new Date();
  const monthlyEarnings = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const mLabel = d.toLocaleString("en", { month: "short", year: "2-digit" });
    const amount = comms.filter((c) => c.status === "paid" && c.createdAt.toISOString().startsWith(m)).reduce((s, c) => s + c.amount, 0);
    return { month: mLabel, amount: Math.round(amount) };
  });
  res.json({
    profile: aff,
    totalEarnings: comms.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0),
    pendingCommissions: comms.filter((c) => c.status === "pending").reduce((s, c) => s + c.amount, 0),
    paidCommissions: comms.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0),
    pendingPayouts: pays.filter((p) => ["requested", "processing"].includes(p.status)).reduce((s, p) => s + p.amount, 0),
    totalWithdrawn: pays.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0),
    totalLeads: leads.length,
    convertedLeads: leads.filter((l) => l.status.toLowerCase() === "converted").length,
    linkClicks: clicks.length,
    monthlyEarnings,
    recentCommissions: comms.slice(0, 10),
  });
});

router.get("/affiliate/me/commissions", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const comms = await db.select().from(commissionsTable).where(eq(commissionsTable.affiliateId, aff.id)).orderBy(desc(commissionsTable.createdAt));
  res.json(comms);
});

router.get("/affiliate/me/payouts", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const pays = await db.select().from(affiliatePayoutsTable).where(eq(affiliatePayoutsTable.affiliateId, aff.id)).orderBy(desc(affiliatePayoutsTable.requestedAt));
  res.json(pays);
});

router.post("/affiliate/me/payouts", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const { amount, method, accountDetails, notes } = req.body;
  if (!amount || Number(amount) <= 0) { res.status(400).json({ error: "amount required" }); return; }
  if (Number(amount) > aff.totalEarnings - aff.pendingPayouts) {
    res.status(400).json({ error: "Requested amount exceeds available balance" }); return;
  }
  const [payout] = await db.insert(affiliatePayoutsTable).values({
    affiliateId: aff.id, amount: Number(amount),
    method: method ?? aff.paymentMethod ?? null,
    accountDetails: accountDetails ?? aff.paymentDetails ?? null,
    notes: notes ?? null, status: "requested",
  }).returning();
  await recalcAffiliate(aff.id);
  res.status(201).json(payout);
});

router.get("/affiliate/me/leads", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const leads = await db.select().from(affiliateLeadsTable).where(eq(affiliateLeadsTable.affiliateId, aff.id)).orderBy(desc(affiliateLeadsTable.createdAt));
  res.json(leads);
});

router.post("/affiliate/me/leads", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const { schoolName, contactPerson, phone, email, city, notes, status } = req.body;
  if (!schoolName) { res.status(400).json({ error: "schoolName required" }); return; }
  const [lead] = await db.insert(affiliateLeadsTable).values({
    affiliateId: aff.id, schoolName, contactPerson: contactPerson ?? null,
    phone: phone ?? null, email: email ?? null, city: city ?? null,
    notes: notes ?? null, status: status ?? "New",
  }).returning();
  res.status(201).json(lead);
});

router.put("/affiliate/me/leads/:leadId", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const [existing] = await db.select().from(affiliateLeadsTable)
    .where(and(eq(affiliateLeadsTable.id, req.params.leadId), eq(affiliateLeadsTable.affiliateId, aff.id)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const b = req.body;
  const [updated] = await db.update(affiliateLeadsTable).set({
    schoolName: b.schoolName ?? existing.schoolName,
    contactPerson: b.contactPerson !== undefined ? b.contactPerson : existing.contactPerson,
    phone: b.phone !== undefined ? b.phone : existing.phone,
    email: b.email !== undefined ? b.email : existing.email,
    city: b.city !== undefined ? b.city : existing.city,
    notes: b.notes !== undefined ? b.notes : existing.notes,
    status: b.status ?? existing.status,
    updatedAt: new Date(),
  }).where(eq(affiliateLeadsTable.id, req.params.leadId)).returning();
  res.json(updated);
});

router.delete("/affiliate/me/leads/:leadId", async (req, res): Promise<void> => {
  const { aff } = await getAffBySelf(req, res);
  if (!aff) return;
  const [existing] = await db.select().from(affiliateLeadsTable)
    .where(and(eq(affiliateLeadsTable.id, req.params.leadId), eq(affiliateLeadsTable.affiliateId, aff.id)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  await db.delete(affiliateLeadsTable).where(eq(affiliateLeadsTable.id, req.params.leadId));
  res.status(204).send();
});

// ── Recalc helper ─────────────────────────────────────────────────────────────
async function recalcAffiliate(affiliateId: string): Promise<void> {
  const [comms, pays] = await Promise.all([
    db.select().from(commissionsTable).where(eq(commissionsTable.affiliateId, affiliateId)),
    db.select().from(affiliatePayoutsTable).where(eq(affiliatePayoutsTable.affiliateId, affiliateId)),
  ]);
  const totalEarnings  = comms.filter((c) => c.status === "paid").reduce((s, c) => s + c.amount, 0);
  const pendingPayouts = pays.filter((p) => ["requested", "processing"].includes(p.status)).reduce((s, p) => s + p.amount, 0);
  const totalConversions = comms.length;
  const level = levelFromStats(
    (await db.select({ r: affiliatesTable.totalReferrals }).from(affiliatesTable).where(eq(affiliatesTable.id, affiliateId)))[0]?.r ?? 0,
    totalEarnings,
  );
  await db.update(affiliatesTable)
    .set({ totalEarnings, pendingPayouts, totalConversions, level, updatedAt: new Date() })
    .where(eq(affiliatesTable.id, affiliateId));
}

export default router;
