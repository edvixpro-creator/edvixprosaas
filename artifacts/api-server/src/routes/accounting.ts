import { Router, type IRouter } from "express";
import { eq, and, gte, lte, inArray, asc, desc } from "drizzle-orm";
import {
  db,
  coaTable,
  vouchersTable,
  voucherLinesTable,
  bankAccountsTable,
  budgetsTable,
} from "@workspace/db";
import { requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();

// ── Helpers ──────────────────────────────────────────────────────────────────

async function nextVoucherNo(schoolId: string, type: string): Promise<string> {
  const existing = await db
    .select({ id: vouchersTable.id })
    .from(vouchersTable)
    .where(and(eq(vouchersTable.schoolId, schoolId), eq(vouchersTable.type, type)));
  return `${type}-${String(existing.length + 1).padStart(4, "0")}`;
}

interface AcctBalance {
  id: string; code: string; name: string; type: string;
  subType: string | null; parentId: string | null;
  normalBalance: string; openingBalance: number;
  periodDebit: number; periodCredit: number; balance: number;
}

async function computeBalances(
  schoolId: string, fromDate?: string, toDate?: string,
): Promise<AcctBalance[]> {
  const accounts = await db.select().from(coaTable)
    .where(eq(coaTable.schoolId, schoolId))
    .orderBy(asc(coaTable.code));

  const conds: ReturnType<typeof eq>[] = [
    eq(vouchersTable.schoolId, schoolId),
    eq(vouchersTable.status, "posted"),
  ] as any;
  if (fromDate) (conds as any[]).push(gte(vouchersTable.voucherDate, fromDate));
  if (toDate) (conds as any[]).push(lte(vouchersTable.voucherDate, toDate));

  const vouchers = await db.select({ id: vouchersTable.id }).from(vouchersTable)
    .where(and(...(conds as any[])));

  const byAcct = new Map<string, { debit: number; credit: number }>();
  if (vouchers.length > 0) {
    const ids = vouchers.map((v) => v.id);
    const lines = await db.select().from(voucherLinesTable)
      .where(inArray(voucherLinesTable.voucherId, ids));
    for (const l of lines) {
      const c = byAcct.get(l.accountId) || { debit: 0, credit: 0 };
      byAcct.set(l.accountId, { debit: c.debit + l.debit, credit: c.credit + l.credit });
    }
  }

  return accounts.map((a) => {
    const m = byAcct.get(a.id) || { debit: 0, credit: 0 };
    const net = m.debit - m.credit;
    const balance = a.normalBalance === "debit"
      ? a.openingBalance + net
      : a.openingBalance - net;
    return { ...a, periodDebit: m.debit, periodCredit: m.credit, balance };
  });
}

// ── Chart of Accounts ────────────────────────────────────────────────────────

router.post("/accounts/seed", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const existing = await db.select({ id: coaTable.id }).from(coaTable)
    .where(eq(coaTable.schoolId, ctx.schoolId!));
  if (existing.length > 0) {
    res.json({ message: "COA already seeded", count: existing.length }); return;
  }
  const rows = DEFAULT_COA.map((a) => ({ ...a, schoolId: ctx.schoolId!, isSystem: true, parentId: null }));
  await db.insert(coaTable).values(rows);
  res.json({ message: "COA seeded", count: rows.length });
});

router.get("/accounts", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const accounts = await db.select().from(coaTable)
    .where(eq(coaTable.schoolId, ctx.schoolId!))
    .orderBy(asc(coaTable.code));
  res.json(accounts);
});

router.post("/accounts", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { code, name, type, subType, parentId, openingBalance, normalBalance } = req.body;
  const [a] = await db.insert(coaTable).values({
    schoolId: ctx.schoolId!, code, name, type,
    subType: subType || null, parentId: parentId || null,
    openingBalance: Number(openingBalance) || 0,
    normalBalance: normalBalance || (["ASSET","EXPENSE"].includes(type) ? "debit" : "credit"),
  }).returning();
  res.json(a);
});

router.patch("/accounts/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { code, name, type, subType, parentId, openingBalance, normalBalance, isActive } = req.body;
  const [a] = await db.update(coaTable)
    .set({ code, name, type, subType: subType || null, parentId: parentId || null,
           openingBalance: Number(openingBalance) || 0,
           normalBalance: normalBalance || (["ASSET","EXPENSE"].includes(type) ? "debit" : "credit"),
           isActive: isActive !== undefined ? isActive : true })
    .where(and(eq(coaTable.id, req.params.id), eq(coaTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!a) { res.status(404).json({ error: "Not found" }); return; }
  res.json(a);
});

router.delete("/accounts/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const lines = await db.select({ id: voucherLinesTable.id }).from(voucherLinesTable)
    .where(and(eq(voucherLinesTable.accountId, req.params.id), eq(voucherLinesTable.schoolId, ctx.schoolId!)));
  if (lines.length > 0) {
    res.status(400).json({ error: "Cannot delete: account has transactions" }); return;
  }
  await db.delete(coaTable)
    .where(and(eq(coaTable.id, req.params.id), eq(coaTable.schoolId, ctx.schoolId!)));
  res.json({ ok: true });
});

// ── Bank Accounts ─────────────────────────────────────────────────────────────

router.get("/bank-accounts", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const banks = await db.select().from(bankAccountsTable)
    .where(eq(bankAccountsTable.schoolId, ctx.schoolId!))
    .orderBy(asc(bankAccountsTable.accountName));
  res.json(banks);
});

router.post("/bank-accounts", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { accountName, bankName, accountNumber, branchCode, coaAccountId, openingBalance } = req.body;
  const [b] = await db.insert(bankAccountsTable).values({
    schoolId: ctx.schoolId!, accountName, bankName, accountNumber,
    branchCode: branchCode || null, coaAccountId: coaAccountId || null,
    openingBalance: Number(openingBalance) || 0,
  }).returning();
  res.json(b);
});

router.patch("/bank-accounts/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { accountName, bankName, accountNumber, branchCode, coaAccountId, openingBalance, isActive } = req.body;
  const [b] = await db.update(bankAccountsTable)
    .set({ accountName, bankName, accountNumber, branchCode: branchCode || null,
           coaAccountId: coaAccountId || null, openingBalance: Number(openingBalance) || 0,
           isActive: isActive !== undefined ? isActive : true })
    .where(and(eq(bankAccountsTable.id, req.params.id), eq(bankAccountsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!b) { res.status(404).json({ error: "Not found" }); return; }
  res.json(b);
});

router.delete("/bank-accounts/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(bankAccountsTable)
    .where(and(eq(bankAccountsTable.id, req.params.id), eq(bankAccountsTable.schoolId, ctx.schoolId!)));
  res.json({ ok: true });
});

// ── Vouchers ─────────────────────────────────────────────────────────────────

router.get("/vouchers", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { type, status, from, to } = req.query as Record<string, string>;
  const conds: any[] = [eq(vouchersTable.schoolId, ctx.schoolId!)];
  if (type && type !== "ALL") conds.push(eq(vouchersTable.type, type));
  if (status && status !== "ALL") conds.push(eq(vouchersTable.status, status));
  if (from) conds.push(gte(vouchersTable.voucherDate, from));
  if (to) conds.push(lte(vouchersTable.voucherDate, to));
  const vouchers = await db.select().from(vouchersTable)
    .where(and(...conds))
    .orderBy(desc(vouchersTable.voucherDate), desc(vouchersTable.createdAt));
  res.json(vouchers);
});

router.get("/vouchers/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [v] = await db.select().from(vouchersTable)
    .where(and(eq(vouchersTable.id, req.params.id), eq(vouchersTable.schoolId, ctx.schoolId!)));
  if (!v) { res.status(404).json({ error: "Not found" }); return; }
  const lines = await db.select().from(voucherLinesTable)
    .where(eq(voucherLinesTable.voucherId, v.id))
    .orderBy(asc(voucherLinesTable.sortOrder));
  const accountIds = [...new Set(lines.map((l) => l.accountId))];
  const accounts = accountIds.length > 0
    ? await db.select({ id: coaTable.id, code: coaTable.code, name: coaTable.name })
        .from(coaTable).where(inArray(coaTable.id, accountIds))
    : [];
  const aMap = new Map(accounts.map((a) => [a.id, a]));
  res.json({ ...v, lines: lines.map((l) => ({ ...l, account: aMap.get(l.accountId) })) });
});

router.post("/vouchers", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { voucherDate, type, narration, reference, lines } = req.body;
  if (!lines || lines.length < 2) {
    res.status(400).json({ error: "Voucher must have at least 2 lines" }); return;
  }
  const totalDebit = lines.reduce((s: number, l: any) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s: number, l: any) => s + (Number(l.credit) || 0), 0);
  const voucherNo = await nextVoucherNo(ctx.schoolId!, type);
  const [voucher] = await db.insert(vouchersTable).values({
    schoolId: ctx.schoolId!, voucherNo, voucherDate, type,
    narration: narration || null, reference: reference || null,
    totalDebit, totalCredit, status: "draft",
  }).returning();
  await db.insert(voucherLinesTable).values(
    lines.map((l: any, i: number) => ({
      voucherId: voucher.id, schoolId: ctx.schoolId!,
      accountId: l.accountId, debit: Number(l.debit) || 0,
      credit: Number(l.credit) || 0, narration: l.narration || null, sortOrder: i,
    }))
  );
  res.json(voucher);
});

router.patch("/vouchers/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [ex] = await db.select({ status: vouchersTable.status }).from(vouchersTable)
    .where(and(eq(vouchersTable.id, req.params.id), eq(vouchersTable.schoolId, ctx.schoolId!)));
  if (!ex) { res.status(404).json({ error: "Not found" }); return; }
  if (ex.status !== "draft") { res.status(400).json({ error: "Only draft vouchers can be edited" }); return; }
  const { voucherDate, narration, reference, lines } = req.body;
  const totalDebit = lines.reduce((s: number, l: any) => s + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s: number, l: any) => s + (Number(l.credit) || 0), 0);
  await db.update(vouchersTable)
    .set({ voucherDate, narration: narration || null, reference: reference || null,
           totalDebit, totalCredit, updatedAt: new Date() })
    .where(eq(vouchersTable.id, req.params.id));
  await db.delete(voucherLinesTable).where(eq(voucherLinesTable.voucherId, req.params.id));
  await db.insert(voucherLinesTable).values(
    lines.map((l: any, i: number) => ({
      voucherId: req.params.id, schoolId: ctx.schoolId!,
      accountId: l.accountId, debit: Number(l.debit) || 0,
      credit: Number(l.credit) || 0, narration: l.narration || null, sortOrder: i,
    }))
  );
  const [updated] = await db.select().from(vouchersTable).where(eq(vouchersTable.id, req.params.id));
  res.json(updated);
});

router.post("/vouchers/:id/post", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [v] = await db.select().from(vouchersTable)
    .where(and(eq(vouchersTable.id, req.params.id), eq(vouchersTable.schoolId, ctx.schoolId!)));
  if (!v) { res.status(404).json({ error: "Not found" }); return; }
  if (v.status !== "draft") { res.status(400).json({ error: "Only draft vouchers can be posted" }); return; }
  if (Math.abs(v.totalDebit - v.totalCredit) > 0.01) {
    res.status(400).json({ error: `Voucher doesn't balance: Dr ${v.totalDebit.toFixed(2)} ≠ Cr ${v.totalCredit.toFixed(2)}` }); return;
  }
  const [updated] = await db.update(vouchersTable)
    .set({ status: "posted", postedAt: new Date(), updatedAt: new Date() })
    .where(eq(vouchersTable.id, req.params.id)).returning();
  res.json(updated);
});

router.post("/vouchers/:id/void", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [v] = await db.select({ status: vouchersTable.status }).from(vouchersTable)
    .where(and(eq(vouchersTable.id, req.params.id), eq(vouchersTable.schoolId, ctx.schoolId!)));
  if (!v) { res.status(404).json({ error: "Not found" }); return; }
  if (v.status !== "posted") { res.status(400).json({ error: "Only posted vouchers can be voided" }); return; }
  const [updated] = await db.update(vouchersTable)
    .set({ status: "void", updatedAt: new Date() })
    .where(eq(vouchersTable.id, req.params.id)).returning();
  res.json(updated);
});

router.delete("/vouchers/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [v] = await db.select({ status: vouchersTable.status }).from(vouchersTable)
    .where(and(eq(vouchersTable.id, req.params.id), eq(vouchersTable.schoolId, ctx.schoolId!)));
  if (!v) { res.status(404).json({ error: "Not found" }); return; }
  if (v.status !== "draft") { res.status(400).json({ error: "Only draft vouchers can be deleted" }); return; }
  await db.delete(voucherLinesTable).where(eq(voucherLinesTable.voucherId, req.params.id));
  await db.delete(vouchersTable)
    .where(and(eq(vouchersTable.id, req.params.id), eq(vouchersTable.schoolId, ctx.schoolId!)));
  res.json({ ok: true });
});

// ── Reports ───────────────────────────────────────────────────────────────────

router.get("/accounting/dashboard", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const year = new Date().getFullYear();
  const balances = await computeBalances(ctx.schoolId!, `${year}-01-01`, `${year}-12-31`);
  const totalAssets  = balances.filter((a) => a.type === "ASSET").reduce((s, a) => s + Math.max(0, a.balance), 0);
  const totalIncome  = balances.filter((a) => a.type === "INCOME").reduce((s, a) => s + Math.max(0, a.balance), 0);
  const totalExpense = balances.filter((a) => a.type === "EXPENSE").reduce((s, a) => s + Math.max(0, a.balance), 0);
  const allVouchers  = await db.select({ id: vouchersTable.id, status: vouchersTable.status })
    .from(vouchersTable).where(eq(vouchersTable.schoolId, ctx.schoolId!));
  const recent = await db.select().from(vouchersTable)
    .where(eq(vouchersTable.schoolId, ctx.schoolId!))
    .orderBy(desc(vouchersTable.createdAt)).limit(8);
  res.json({
    totalAssets, totalIncome, totalExpense,
    netProfit: totalIncome - totalExpense,
    draftVouchers:  allVouchers.filter((v) => v.status === "draft").length,
    postedVouchers: allVouchers.filter((v) => v.status === "posted").length,
    recentVouchers: recent,
  });
});

router.get("/accounting/trial-balance", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { from, to } = req.query as Record<string, string>;
  const balances = await computeBalances(ctx.schoolId!, from, to);
  const active = balances.filter((a) => a.periodDebit > 0 || a.periodCredit > 0 || a.openingBalance !== 0);
  const totalDebit  = active.reduce((s, a) => s + a.periodDebit, 0);
  const totalCredit = active.reduce((s, a) => s + a.periodCredit, 0);
  res.json({ accounts: active, totalDebit, totalCredit, from, to });
});

router.get("/accounting/general-ledger", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { accountId, from, to } = req.query as Record<string, string>;
  if (!accountId) { res.status(400).json({ error: "accountId required" }); return; }
  const [account] = await db.select().from(coaTable)
    .where(and(eq(coaTable.id, accountId), eq(coaTable.schoolId, ctx.schoolId!)));
  if (!account) { res.status(404).json({ error: "Account not found" }); return; }
  const conds: any[] = [eq(vouchersTable.schoolId, ctx.schoolId!), eq(vouchersTable.status, "posted")];
  if (from) conds.push(gte(vouchersTable.voucherDate, from));
  if (to) conds.push(lte(vouchersTable.voucherDate, to));
  const vouchers = await db.select({
    id: vouchersTable.id, voucherNo: vouchersTable.voucherNo,
    voucherDate: vouchersTable.voucherDate, narration: vouchersTable.narration, type: vouchersTable.type,
  }).from(vouchersTable).where(and(...conds));
  const vIds = vouchers.map((v) => v.id);
  const lines = vIds.length > 0
    ? await db.select().from(voucherLinesTable)
        .where(and(inArray(voucherLinesTable.voucherId, vIds), eq(voucherLinesTable.accountId, accountId)))
    : [];
  const vMap = new Map(vouchers.map((v) => [v.id, v]));
  let running = account.openingBalance;
  const entries = lines
    .map((l) => {
      const v = vMap.get(l.voucherId)!;
      const mov = account.normalBalance === "debit" ? l.debit - l.credit : l.credit - l.debit;
      running += mov;
      return { ...l, voucherNo: v.voucherNo, voucherDate: v.voucherDate, voucherNarration: v.narration, voucherType: v.type, runningBalance: running };
    })
    .sort((a, b) => a.voucherDate.localeCompare(b.voucherDate));
  // re-compute running balance in sorted order
  running = account.openingBalance;
  for (const e of entries) {
    const mov = account.normalBalance === "debit" ? e.debit - e.credit : e.credit - e.debit;
    running += mov;
    e.runningBalance = running;
  }
  res.json({ account, openingBalance: account.openingBalance, entries, closingBalance: running, from, to });
});

router.get("/accounting/profit-loss", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { from, to } = req.query as Record<string, string>;
  const balances = await computeBalances(ctx.schoolId!, from, to);
  const incomeAccounts  = balances.filter((a) => a.type === "INCOME");
  const expenseAccounts = balances.filter((a) => a.type === "EXPENSE");
  const totalIncome  = incomeAccounts.reduce((s, a) => s + Math.max(0, a.balance), 0);
  const totalExpense = expenseAccounts.reduce((s, a) => s + Math.max(0, a.balance), 0);
  res.json({ incomeAccounts, expenseAccounts, totalIncome, totalExpense, netProfit: totalIncome - totalExpense, from, to });
});

router.get("/accounting/balance-sheet", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { asOf } = req.query as Record<string, string>;
  const balances = await computeBalances(ctx.schoolId!, undefined, asOf);
  const ytdProfit = balances.filter((a) => a.type === "INCOME").reduce((s, a) => s + Math.max(0, a.balance), 0)
                 - balances.filter((a) => a.type === "EXPENSE").reduce((s, a) => s + Math.max(0, a.balance), 0);
  const assetAccounts     = balances.filter((a) => a.type === "ASSET"     && (a.balance !== 0 || a.openingBalance !== 0));
  const liabilityAccounts = balances.filter((a) => a.type === "LIABILITY" && (a.balance !== 0 || a.openingBalance !== 0));
  const equityAccounts    = balances.filter((a) => a.type === "EQUITY"    && (a.balance !== 0 || a.openingBalance !== 0));
  res.json({
    assetAccounts, liabilityAccounts, equityAccounts,
    totalAssets:      assetAccounts.reduce((s, a) => s + a.balance, 0),
    totalLiabilities: liabilityAccounts.reduce((s, a) => s + a.balance, 0),
    totalEquity:      equityAccounts.reduce((s, a) => s + a.balance, 0) + ytdProfit,
    ytdProfit, asOf,
  });
});

router.get("/accounting/cash-flow", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { from, to } = req.query as Record<string, string>;
  const allAccounts = await db.select().from(coaTable).where(eq(coaTable.schoolId, ctx.schoolId!));
  const cashIds = allAccounts.filter((a) => a.subType === "Cash" || a.subType === "Bank").map((a) => a.id);
  if (cashIds.length === 0) {
    res.json({ openingBalance: 0, closingBalance: 0, totalInflows: 0, totalOutflows: 0, netCashFlow: 0, entries: [], from, to }); return;
  }
  const conds: any[] = [eq(vouchersTable.schoolId, ctx.schoolId!), eq(vouchersTable.status, "posted")];
  if (from) conds.push(gte(vouchersTable.voucherDate, from));
  if (to) conds.push(lte(vouchersTable.voucherDate, to));
  const vouchers = await db.select({
    id: vouchersTable.id, voucherNo: vouchersTable.voucherNo,
    voucherDate: vouchersTable.voucherDate, narration: vouchersTable.narration, type: vouchersTable.type,
  }).from(vouchersTable).where(and(...conds));
  const vIds = vouchers.map((v) => v.id);
  const lines = vIds.length > 0
    ? await db.select().from(voucherLinesTable)
        .where(and(inArray(voucherLinesTable.voucherId, vIds), inArray(voucherLinesTable.accountId, cashIds)))
    : [];
  const vMap = new Map(vouchers.map((v) => [v.id, v]));
  const openingBalance = allAccounts.filter((a) => cashIds.includes(a.id)).reduce((s, a) => s + a.openingBalance, 0);
  let totalInflows = 0; let totalOutflows = 0;
  const entries: any[] = [];
  for (const l of lines) {
    const v = vMap.get(l.voucherId);
    if (!v) continue;
    if (l.debit > 0) { totalInflows += l.debit; entries.push({ ...l, direction: "inflow", amount: l.debit, ...v }); }
    if (l.credit > 0) { totalOutflows += l.credit; entries.push({ ...l, direction: "outflow", amount: l.credit, ...v }); }
  }
  entries.sort((a, b) => a.voucherDate.localeCompare(b.voucherDate));
  res.json({ openingBalance, closingBalance: openingBalance + totalInflows - totalOutflows, totalInflows, totalOutflows, netCashFlow: totalInflows - totalOutflows, entries, from, to });
});

// ── Budget ────────────────────────────────────────────────────────────────────

router.get("/budgets", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { year } = req.query as Record<string, string>;
  const conds: any[] = [eq(budgetsTable.schoolId, ctx.schoolId!)];
  if (year) conds.push(eq(budgetsTable.budgetYear, year));
  const budgets = await db.select().from(budgetsTable).where(and(...conds)).orderBy(asc(budgetsTable.budgetYear));
  const accountIds = [...new Set(budgets.map((b) => b.accountId))];
  const accounts = accountIds.length > 0
    ? await db.select({ id: coaTable.id, code: coaTable.code, name: coaTable.name, type: coaTable.type })
        .from(coaTable).where(inArray(coaTable.id, accountIds))
    : [];
  const aMap = new Map(accounts.map((a) => [a.id, a]));
  res.json(budgets.map((b) => ({ ...b, account: aMap.get(b.accountId) })));
});

router.post("/budgets", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { budgetYear, accountId, budgetAmount, period, notes } = req.body;
  const [b] = await db.insert(budgetsTable).values({
    schoolId: ctx.schoolId!, budgetYear, accountId,
    budgetAmount: Number(budgetAmount) || 0, period: period || "annual", notes: notes || null,
  }).returning();
  res.json(b);
});

router.patch("/budgets/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { budgetAmount, notes } = req.body;
  const [b] = await db.update(budgetsTable)
    .set({ budgetAmount: Number(budgetAmount) || 0, notes: notes || null })
    .where(and(eq(budgetsTable.id, req.params.id), eq(budgetsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!b) { res.status(404).json({ error: "Not found" }); return; }
  res.json(b);
});

router.delete("/budgets/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(budgetsTable)
    .where(and(eq(budgetsTable.id, req.params.id), eq(budgetsTable.schoolId, ctx.schoolId!)));
  res.json({ ok: true });
});

// ── Default COA seed data ─────────────────────────────────────────────────────

const DEFAULT_COA = [
  // ASSETS
  { code: "1110", name: "Cash on Hand",             type: "ASSET",     subType: "Cash",             normalBalance: "debit",  openingBalance: 0 },
  { code: "1120", name: "Bank Account – Main",       type: "ASSET",     subType: "Bank",             normalBalance: "debit",  openingBalance: 0 },
  { code: "1130", name: "Petty Cash",                type: "ASSET",     subType: "Cash",             normalBalance: "debit",  openingBalance: 0 },
  { code: "1140", name: "Fee Receivables",           type: "ASSET",     subType: "Receivable",       normalBalance: "debit",  openingBalance: 0 },
  { code: "1150", name: "Other Receivables",         type: "ASSET",     subType: "Receivable",       normalBalance: "debit",  openingBalance: 0 },
  { code: "1210", name: "Furniture & Fixtures",      type: "ASSET",     subType: "Fixed Asset",      normalBalance: "debit",  openingBalance: 0 },
  { code: "1220", name: "Computer Equipment",        type: "ASSET",     subType: "Fixed Asset",      normalBalance: "debit",  openingBalance: 0 },
  { code: "1230", name: "Vehicles",                  type: "ASSET",     subType: "Fixed Asset",      normalBalance: "debit",  openingBalance: 0 },
  { code: "1240", name: "Building & Infrastructure", type: "ASSET",     subType: "Fixed Asset",      normalBalance: "debit",  openingBalance: 0 },
  // LIABILITIES
  { code: "2110", name: "Accounts Payable",          type: "LIABILITY", subType: "Payable",          normalBalance: "credit", openingBalance: 0 },
  { code: "2120", name: "Salary Payable",            type: "LIABILITY", subType: "Payable",          normalBalance: "credit", openingBalance: 0 },
  { code: "2130", name: "Security Deposits Payable", type: "LIABILITY", subType: "Payable",          normalBalance: "credit", openingBalance: 0 },
  { code: "2140", name: "Fees Received in Advance",  type: "LIABILITY", subType: "Deferred Income",  normalBalance: "credit", openingBalance: 0 },
  { code: "2150", name: "Withholding Tax Payable",   type: "LIABILITY", subType: "Tax Payable",      normalBalance: "credit", openingBalance: 0 },
  { code: "2210", name: "Bank Loans",                type: "LIABILITY", subType: "Loan",             normalBalance: "credit", openingBalance: 0 },
  // EQUITY
  { code: "3100", name: "Capital / Owner's Equity",  type: "EQUITY",    subType: "Capital",          normalBalance: "credit", openingBalance: 0 },
  { code: "3200", name: "Retained Earnings",         type: "EQUITY",    subType: "Retained Earnings",normalBalance: "credit", openingBalance: 0 },
  // INCOME
  { code: "4100", name: "Tuition Fee Income",        type: "INCOME",    subType: "Fee Income",       normalBalance: "credit", openingBalance: 0 },
  { code: "4110", name: "Admission Fee Income",      type: "INCOME",    subType: "Fee Income",       normalBalance: "credit", openingBalance: 0 },
  { code: "4120", name: "Registration Fee Income",   type: "INCOME",    subType: "Fee Income",       normalBalance: "credit", openingBalance: 0 },
  { code: "4130", name: "Examination Fee Income",    type: "INCOME",    subType: "Fee Income",       normalBalance: "credit", openingBalance: 0 },
  { code: "4140", name: "Transport Fee Income",      type: "INCOME",    subType: "Fee Income",       normalBalance: "credit", openingBalance: 0 },
  { code: "4150", name: "Library Fee Income",        type: "INCOME",    subType: "Fee Income",       normalBalance: "credit", openingBalance: 0 },
  { code: "4200", name: "Donation Income",           type: "INCOME",    subType: "Other Income",     normalBalance: "credit", openingBalance: 0 },
  { code: "4300", name: "Grant Income",              type: "INCOME",    subType: "Other Income",     normalBalance: "credit", openingBalance: 0 },
  { code: "4400", name: "Miscellaneous Income",      type: "INCOME",    subType: "Other Income",     normalBalance: "credit", openingBalance: 0 },
  // EXPENSES
  { code: "5110", name: "Basic Salary",              type: "EXPENSE",   subType: "Payroll",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5120", name: "Allowances",                type: "EXPENSE",   subType: "Payroll",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5130", name: "Bonus & Increments",        type: "EXPENSE",   subType: "Payroll",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5140", name: "Staff Benefits",            type: "EXPENSE",   subType: "Payroll",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5210", name: "Electricity",               type: "EXPENSE",   subType: "Utility",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5220", name: "Water & Sewerage",          type: "EXPENSE",   subType: "Utility",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5230", name: "Internet & Telephone",      type: "EXPENSE",   subType: "Utility",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5240", name: "Fuel & Gas",                type: "EXPENSE",   subType: "Utility",          normalBalance: "debit",  openingBalance: 0 },
  { code: "5310", name: "Stationery & Supplies",     type: "EXPENSE",   subType: "Admin",            normalBalance: "debit",  openingBalance: 0 },
  { code: "5320", name: "Printing & Publishing",     type: "EXPENSE",   subType: "Admin",            normalBalance: "debit",  openingBalance: 0 },
  { code: "5330", name: "Postage & Courier",         type: "EXPENSE",   subType: "Admin",            normalBalance: "debit",  openingBalance: 0 },
  { code: "5410", name: "Rent",                      type: "EXPENSE",   subType: "Facility",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5420", name: "Building Maintenance",      type: "EXPENSE",   subType: "Facility",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5430", name: "Cleaning & Sanitation",     type: "EXPENSE",   subType: "Facility",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5510", name: "Books & Library Materials", type: "EXPENSE",   subType: "Academic",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5520", name: "Lab & Science Supplies",    type: "EXPENSE",   subType: "Academic",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5530", name: "Sports & Co-curricular",    type: "EXPENSE",   subType: "Academic",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5540", name: "Examination Expenses",      type: "EXPENSE",   subType: "Academic",         normalBalance: "debit",  openingBalance: 0 },
  { code: "5610", name: "Vehicle Maintenance",       type: "EXPENSE",   subType: "Transport",        normalBalance: "debit",  openingBalance: 0 },
  { code: "5620", name: "Transport Fuel",            type: "EXPENSE",   subType: "Transport",        normalBalance: "debit",  openingBalance: 0 },
  { code: "5710", name: "Bank Charges",              type: "EXPENSE",   subType: "Financial",        normalBalance: "debit",  openingBalance: 0 },
  { code: "5720", name: "Interest Expense",          type: "EXPENSE",   subType: "Financial",        normalBalance: "debit",  openingBalance: 0 },
  { code: "5730", name: "Depreciation",              type: "EXPENSE",   subType: "Financial",        normalBalance: "debit",  openingBalance: 0 },
  { code: "5800", name: "Miscellaneous Expenses",    type: "EXPENSE",   subType: "Other",            normalBalance: "debit",  openingBalance: 0 },
];

// ── Demo Data Seed ────────────────────────────────────────────────────────────

router.post("/accounting/seed-demo", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  // 1. Seed COA if empty
  const existingAccts = await db.select({ id: coaTable.id, code: coaTable.code, type: coaTable.type, subType: coaTable.subType })
    .from(coaTable).where(eq(coaTable.schoolId, schoolId));
  let accts = existingAccts;
  if (accts.length === 0) {
    const rows = DEFAULT_COA.map((a) => ({ ...a, schoolId, isSystem: true, parentId: null }));
    await db.insert(coaTable).values(rows);
    accts = await db.select({ id: coaTable.id, code: coaTable.code, type: coaTable.type, subType: coaTable.subType })
      .from(coaTable).where(eq(coaTable.schoolId, schoolId));
  }

  const byCode = new Map(accts.map((a) => [a.code, a.id]));
  const byType = (t: string) => accts.filter((a) => a.type === t).map((a) => a.id);

  // 2. Seed bank accounts if empty
  const existingBanks = await db.select({ id: bankAccountsTable.id }).from(bankAccountsTable)
    .where(eq(bankAccountsTable.schoolId, schoolId));
  let bankCoaId = byCode.get("1120") || null;
  let cashCoaId = byCode.get("1110") || null;
  if (existingBanks.length === 0) {
    await db.insert(bankAccountsTable).values([
      { schoolId, accountName: "HBL Current Account", bankName: "Habib Bank Limited", accountNumber: "01230123456789", branchCode: "0123", coaAccountId: bankCoaId, openingBalance: 500000 },
      { schoolId, accountName: "MCB Savings Account", bankName: "MCB Bank", accountNumber: "09870987654321", branchCode: "0987", coaAccountId: cashCoaId, openingBalance: 200000 },
    ]);
  }

  // 3. Seed budgets if empty
  const existingBudgets = await db.select({ id: budgetsTable.id }).from(budgetsTable)
    .where(eq(budgetsTable.schoolId, schoolId));
  if (existingBudgets.length === 0) {
    const fiscalYear = new Date().getFullYear().toString();
    const expenseAccts = accts.filter((a) => a.type === "EXPENSE");
    const incomeAccts  = accts.filter((a) => a.type === "INCOME");
    const budgetRows = [
      ...incomeAccts.map((a) => ({ schoolId, accountId: a.id, budgetYear: fiscalYear, budgetAmount: 1500000, notes: "Annual income budget" })),
      ...expenseAccts.map((a) => ({ schoolId, accountId: a.id, budgetYear: fiscalYear, budgetAmount: 800000, notes: "Annual expense budget" })),
    ];
    if (budgetRows.length > 0) await db.insert(budgetsTable).values(budgetRows);
  }

  // 4. Seed vouchers — skip if already have 5+
  const existingVouchers = await db.select({ id: vouchersTable.id }).from(vouchersTable)
    .where(eq(vouchersTable.schoolId, schoolId));
  if (existingVouchers.length >= 5) {
    res.json({ message: "Demo data already present", vouchers: existingVouchers.length }); return;
  }

  // Helper: get first account id matching type/subType/code prefix
  const acct = (code: string) => byCode.get(code) || byType("ASSET")[0];
  const cashId  = byCode.get("1110") || byType("ASSET")[0];
  const bankId  = byCode.get("1120") || byType("ASSET")[0];
  const tuitionId  = byCode.get("4100") || byType("INCOME")[0];
  const admissionId = byCode.get("4110") || byType("INCOME")[0];
  const examFeeId  = byCode.get("4130") || byType("INCOME")[0];
  const transportId = byCode.get("4140") || byType("INCOME")[0];
  const miscIncId  = byCode.get("4400") || byType("INCOME")[0];
  const salaryId   = byCode.get("5110") || byType("EXPENSE")[0];
  const allowanceId = byCode.get("5120") || byType("EXPENSE")[0];
  const elecId     = byCode.get("5210") || byType("EXPENSE")[0];
  const waterId    = byCode.get("5220") || byType("EXPENSE")[0];
  const internetId = byCode.get("5230") || byType("EXPENSE")[0];
  const fuelId     = byCode.get("5240") || byType("EXPENSE")[0];
  const stationId  = byCode.get("5310") || byType("EXPENSE")[0];
  const printId    = byCode.get("5320") || byType("EXPENSE")[0];
  const rentId     = byCode.get("5410") || byType("EXPENSE")[0];
  const maintenId  = byCode.get("5420") || byType("EXPENSE")[0];
  const booksId    = byCode.get("5510") || byType("EXPENSE")[0];
  const labId      = byCode.get("5520") || byType("EXPENSE")[0];
  const sportsId   = byCode.get("5530") || byType("EXPENSE")[0];
  const examExpId  = byCode.get("5540") || byType("EXPENSE")[0];
  const bankFeeId  = byCode.get("5710") || byType("EXPENSE")[0];
  const miscExpId  = byCode.get("5800") || byType("EXPENSE")[0];
  const vehicleId  = byCode.get("5610") || byType("EXPENSE")[0];
  const transpFuelId = byCode.get("5620") || byType("EXPENSE")[0];

  // Date helpers — spread across last 3 months
  const d = (monthsAgo: number, day: number) => {
    const dt = new Date();
    dt.setDate(day);
    dt.setMonth(dt.getMonth() - monthsAgo);
    return dt.toISOString().slice(0, 10);
  };

  interface VoucherDef {
    date: string; type: string; narration: string; reference?: string;
    lines: { accountId: string; debit: number; credit: number; narration?: string }[];
  }

  const voucherDefs: VoucherDef[] = [
    // ── Month 3 ago ──────────────────────────────────────────────────────────
    { date: d(3, 3), type: "BRV", narration: "Monthly tuition fee collection – Section A & B", reference: "TF-MAR-001",
      lines: [{ accountId: bankId, debit: 485000, credit: 0 }, { accountId: tuitionId, debit: 0, credit: 485000 }] },
    { date: d(3, 5), type: "CRV", narration: "Admission fee collection – New enrollments", reference: "ADM-001",
      lines: [{ accountId: cashId, debit: 75000, credit: 0 }, { accountId: admissionId, debit: 0, credit: 75000 }] },
    { date: d(3, 7), type: "BPV", narration: "Staff salary disbursement – Basic pay", reference: "SAL-MAR-01",
      lines: [{ accountId: salaryId, debit: 280000, credit: 0 }, { accountId: bankId, debit: 0, credit: 280000 }] },
    { date: d(3, 8), type: "BPV", narration: "Staff allowances – House rent & conveyance", reference: "SAL-MAR-02",
      lines: [{ accountId: allowanceId, debit: 95000, credit: 0 }, { accountId: bankId, debit: 0, credit: 95000 }] },
    { date: d(3, 10), type: "CPV", narration: "IESCO electricity bill – March", reference: "ELEC-MAR",
      lines: [{ accountId: elecId, debit: 42000, credit: 0 }, { accountId: cashId, debit: 0, credit: 42000 }] },
    { date: d(3, 12), type: "CPV", narration: "PTCL internet & telephone bill", reference: "PTCL-MAR",
      lines: [{ accountId: internetId, debit: 8500, credit: 0 }, { accountId: cashId, debit: 0, credit: 8500 }] },
    { date: d(3, 15), type: "CRV", narration: "Transport fee – 45 students", reference: "TRANS-MAR",
      lines: [{ accountId: cashId, debit: 67500, credit: 0 }, { accountId: transportId, debit: 0, credit: 67500 }] },
    { date: d(3, 18), type: "CPV", narration: "Stationery purchase – office supplies", reference: "STAT-MAR",
      lines: [{ accountId: stationId, debit: 12400, credit: 0 }, { accountId: cashId, debit: 0, credit: 12400 }] },
    { date: d(3, 20), type: "CPV", narration: "Vehicle fuel & maintenance", reference: "VEH-MAR",
      lines: [{ accountId: vehicleId, debit: 18000, credit: 0 }, { accountId: cashId, debit: 0, credit: 18000 }] },
    { date: d(3, 22), type: "BPV", narration: "Building rent – monthly payment", reference: "RENT-MAR",
      lines: [{ accountId: rentId, debit: 150000, credit: 0 }, { accountId: bankId, debit: 0, credit: 150000 }] },
    { date: d(3, 25), type: "CRV", narration: "Exam fee collection – Mid-term", reference: "EXAM-MAR",
      lines: [{ accountId: cashId, debit: 38500, credit: 0 }, { accountId: examFeeId, debit: 0, credit: 38500 }] },
    { date: d(3, 28), type: "CPV", narration: "Sports & co-curricular activities", reference: "SPORT-MAR",
      lines: [{ accountId: sportsId, debit: 22000, credit: 0 }, { accountId: cashId, debit: 0, credit: 22000 }] },

    // ── Month 2 ago ──────────────────────────────────────────────────────────
    { date: d(2, 2), type: "BRV", narration: "Monthly tuition fee collection – All sections", reference: "TF-APR-001",
      lines: [{ accountId: bankId, debit: 510000, credit: 0 }, { accountId: tuitionId, debit: 0, credit: 510000 }] },
    { date: d(2, 5), type: "CRV", narration: "Library fee & lab charges", reference: "LAB-APR",
      lines: [{ accountId: cashId, debit: 28000, credit: 0 }, { accountId: miscIncId, debit: 0, credit: 28000 }] },
    { date: d(2, 7), type: "BPV", narration: "Staff salary disbursement – Basic pay", reference: "SAL-APR-01",
      lines: [{ accountId: salaryId, debit: 280000, credit: 0 }, { accountId: bankId, debit: 0, credit: 280000 }] },
    { date: d(2, 8), type: "BPV", narration: "Staff allowances – April", reference: "SAL-APR-02",
      lines: [{ accountId: allowanceId, debit: 95000, credit: 0 }, { accountId: bankId, debit: 0, credit: 95000 }] },
    { date: d(2, 11), type: "CPV", narration: "IESCO electricity bill – April", reference: "ELEC-APR",
      lines: [{ accountId: elecId, debit: 38500, credit: 0 }, { accountId: cashId, debit: 0, credit: 38500 }] },
    { date: d(2, 13), type: "CPV", narration: "Water & sewerage WASA charges", reference: "WASA-APR",
      lines: [{ accountId: waterId, debit: 5200, credit: 0 }, { accountId: cashId, debit: 0, credit: 5200 }] },
    { date: d(2, 14), type: "BRV", narration: "Donation received – Alumni association", reference: "DON-APR",
      lines: [{ accountId: bankId, debit: 100000, credit: 0 }, { accountId: byCode.get("4200") || miscIncId, debit: 0, credit: 100000 }] },
    { date: d(2, 16), type: "CPV", narration: "Printing & publishing – prospectus", reference: "PRINT-APR",
      lines: [{ accountId: printId, debit: 35000, credit: 0 }, { accountId: cashId, debit: 0, credit: 35000 }] },
    { date: d(2, 20), type: "BPV", narration: "Building rent – April", reference: "RENT-APR",
      lines: [{ accountId: rentId, debit: 150000, credit: 0 }, { accountId: bankId, debit: 0, credit: 150000 }] },
    { date: d(2, 22), type: "CPV", narration: "Lab & science supplies – chemistry", reference: "LAB-APR",
      lines: [{ accountId: labId, debit: 28000, credit: 0 }, { accountId: cashId, debit: 0, credit: 28000 }] },
    { date: d(2, 24), type: "CRV", narration: "Miscellaneous income – canteen commission", reference: "MISC-APR",
      lines: [{ accountId: cashId, debit: 15000, credit: 0 }, { accountId: miscIncId, debit: 0, credit: 15000 }] },
    { date: d(2, 26), type: "CPV", narration: "Building maintenance – painting", reference: "MAINT-APR",
      lines: [{ accountId: maintenId, debit: 45000, credit: 0 }, { accountId: cashId, debit: 0, credit: 45000 }] },
    { date: d(2, 28), type: "BPV", narration: "Bank charges – HBL quarterly fee", reference: "BANK-APR",
      lines: [{ accountId: bankFeeId, debit: 3500, credit: 0 }, { accountId: bankId, debit: 0, credit: 3500 }] },

    // ── Month 1 ago ──────────────────────────────────────────────────────────
    { date: d(1, 1), type: "BRV", narration: "Monthly tuition fee collection – All sections", reference: "TF-MAY-001",
      lines: [{ accountId: bankId, debit: 498000, credit: 0 }, { accountId: tuitionId, debit: 0, credit: 498000 }] },
    { date: d(1, 4), type: "CRV", narration: "Transport fee – May", reference: "TRANS-MAY",
      lines: [{ accountId: cashId, debit: 67500, credit: 0 }, { accountId: transportId, debit: 0, credit: 67500 }] },
    { date: d(1, 6), type: "BPV", narration: "Staff salary – Basic pay May", reference: "SAL-MAY-01",
      lines: [{ accountId: salaryId, debit: 295000, credit: 0 }, { accountId: bankId, debit: 0, credit: 295000 }] },
    { date: d(1, 7), type: "BPV", narration: "Staff allowances – May", reference: "SAL-MAY-02",
      lines: [{ accountId: allowanceId, debit: 98000, credit: 0 }, { accountId: bankId, debit: 0, credit: 98000 }] },
    { date: d(1, 9), type: "CPV", narration: "IESCO electricity bill – May", reference: "ELEC-MAY",
      lines: [{ accountId: elecId, debit: 55000, credit: 0 }, { accountId: cashId, debit: 0, credit: 55000 }] },
    { date: d(1, 11), type: "CPV", narration: "Fuel & gas – school van fleet", reference: "FUEL-MAY",
      lines: [{ accountId: transpFuelId, debit: 24000, credit: 0 }, { accountId: cashId, debit: 0, credit: 24000 }] },
    { date: d(1, 13), type: "CRV", narration: "Exam registration fee – Annual exams", reference: "EXAM-MAY",
      lines: [{ accountId: cashId, debit: 52000, credit: 0 }, { accountId: examFeeId, debit: 0, credit: 52000 }] },
    { date: d(1, 15), type: "CPV", narration: "Examination expenses – printing & stationery", reference: "EXAM-EXP-MAY",
      lines: [{ accountId: examExpId, debit: 18500, credit: 0 }, { accountId: cashId, debit: 0, credit: 18500 }] },
    { date: d(1, 18), type: "BPV", narration: "Building rent – May", reference: "RENT-MAY",
      lines: [{ accountId: rentId, debit: 150000, credit: 0 }, { accountId: bankId, debit: 0, credit: 150000 }] },
    { date: d(1, 20), type: "CPV", narration: "Books & library materials – new arrivals", reference: "LIB-MAY",
      lines: [{ accountId: booksId, debit: 32000, credit: 0 }, { accountId: cashId, debit: 0, credit: 32000 }] },
    { date: d(1, 22), type: "CPV", narration: "Stationery & supplies – monthly restock", reference: "STAT-MAY",
      lines: [{ accountId: stationId, debit: 14200, credit: 0 }, { accountId: cashId, debit: 0, credit: 14200 }] },
    { date: d(1, 24), type: "BRV", narration: "Government grant – education fund", reference: "GRANT-MAY",
      lines: [{ accountId: bankId, debit: 250000, credit: 0 }, { accountId: byCode.get("4300") || miscIncId, debit: 0, credit: 250000 }] },
    { date: d(1, 26), type: "CPV", narration: "Internet & PTCL bill – May", reference: "PTCL-MAY",
      lines: [{ accountId: internetId, debit: 8500, credit: 0 }, { accountId: cashId, debit: 0, credit: 8500 }] },
    { date: d(1, 27), type: "JV", narration: "Depreciation provision – computers & furniture Q2", reference: "DEP-Q2",
      lines: [
        { accountId: byCode.get("5730") || miscExpId, debit: 15000, credit: 0, narration: "Depreciation expense" },
        { accountId: byCode.get("1220") || accts[0].id, debit: 0, credit: 15000, narration: "Accumulated depreciation" },
      ]},
    { date: d(1, 28), type: "CPV", narration: "Miscellaneous expenses – petty cash", reference: "MISC-MAY",
      lines: [{ accountId: miscExpId, debit: 8700, credit: 0 }, { accountId: cashId, debit: 0, credit: 8700 }] },
  ];

  let created = 0;
  for (const def of voucherDefs) {
    const totalDebit = def.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = def.lines.reduce((s, l) => s + l.credit, 0);
    const existing2 = await db.select({ id: vouchersTable.id }).from(vouchersTable)
      .where(and(eq(vouchersTable.schoolId, schoolId), eq(vouchersTable.type, def.type)));
    const voucherNo = `${def.type}-${String(existing2.length + 1).padStart(4, "0")}`;
    const [v] = await db.insert(vouchersTable).values({
      schoolId, voucherNo, voucherDate: def.date, type: def.type,
      narration: def.narration, reference: def.reference || null,
      totalDebit, totalCredit, status: "posted", postedAt: new Date(),
    }).returning();
    await db.insert(voucherLinesTable).values(
      def.lines.map((l, i) => ({
        voucherId: v.id, schoolId, accountId: l.accountId,
        debit: l.debit, credit: l.credit,
        narration: l.narration || def.narration, sortOrder: i,
      }))
    );
    created++;
  }

  res.json({ message: "Demo data seeded successfully", vouchers: created, accounts: accts.length });
});

// ── Quick Entry (Single-Entry style) ─────────────────────────────────────────
// User picks Income/Expense + amount + description; system auto-selects accounts

router.post("/accounting/quick-entry", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { entryType, amount, description, accountId, entryDate, method } = req.body;
  if (!entryType || !amount || !description) {
    res.status(400).json({ error: "entryType, amount and description are required" }); return;
  }
  const amt = Number(amount);
  if (isNaN(amt) || amt <= 0) { res.status(400).json({ error: "Amount must be a positive number" }); return; }

  // Find cash/bank account to debit/credit
  let cashAccountId = accountId || null;
  if (!cashAccountId) {
    const [cashAcct] = await db.select({ id: coaTable.id }).from(coaTable)
      .where(and(eq(coaTable.schoolId, ctx.schoolId!), eq(coaTable.subType, "Cash"), eq(coaTable.isActive, true)))
      .orderBy(asc(coaTable.code));
    if (cashAcct) cashAccountId = cashAcct.id;
  }

  // Find income/expense account
  let targetAccountId: string | null = null;
  if (entryType === "income") {
    const [incAcct] = await db.select({ id: coaTable.id }).from(coaTable)
      .where(and(eq(coaTable.schoolId, ctx.schoolId!), eq(coaTable.type, "INCOME"), eq(coaTable.isActive, true)))
      .orderBy(asc(coaTable.code));
    if (incAcct) targetAccountId = incAcct.id;
  } else {
    const [expAcct] = await db.select({ id: coaTable.id }).from(coaTable)
      .where(and(eq(coaTable.schoolId, ctx.schoolId!), eq(coaTable.type, "EXPENSE"), eq(coaTable.isActive, true)))
      .orderBy(asc(coaTable.code));
    if (expAcct) targetAccountId = expAcct.id;
  }

  if (!cashAccountId || !targetAccountId) {
    res.status(400).json({ error: "Chart of Accounts not set up. Please seed your COA first." }); return;
  }

  const voucherType = entryType === "income"
    ? (method === "bank" ? "BRV" : "CRV")
    : (method === "bank" ? "BPV" : "CPV");
  const voucherNo = await nextVoucherNo(ctx.schoolId!, voucherType);
  const today = entryDate || new Date().toISOString().slice(0, 10);

  // Income: Dr Cash, Cr Income. Expense: Dr Expense, Cr Cash.
  const lines = entryType === "income"
    ? [
        { accountId: cashAccountId,   debit: amt, credit: 0, narration: description, sortOrder: 0 },
        { accountId: targetAccountId, debit: 0, credit: amt, narration: description, sortOrder: 1 },
      ]
    : [
        { accountId: targetAccountId, debit: amt, credit: 0, narration: description, sortOrder: 0 },
        { accountId: cashAccountId,   debit: 0, credit: amt, narration: description, sortOrder: 1 },
      ];

  const [voucher] = await db.insert(vouchersTable).values({
    schoolId: ctx.schoolId!, voucherNo, voucherDate: today, type: voucherType,
    narration: description, reference: null,
    totalDebit: amt, totalCredit: amt, status: "posted",
    postedAt: new Date(),
  }).returning();

  await db.insert(voucherLinesTable).values(
    lines.map((l) => ({ voucherId: voucher.id, schoolId: ctx.schoolId!, ...l }))
  );

  res.json({ ...voucher, lines });
});

// ── Auto-sync helper (called from other modules) ──────────────────────────────
// Creates a posted voucher automatically; silently skips if COA not set up yet.

export async function autoPostEntry(opts: {
  schoolId: string;
  entryType: "income" | "expense";
  amount: number;
  description: string;
  voucherType: string;
  entryDate: string;
}): Promise<void> {
  try {
    const { schoolId, entryType, amount, description, voucherType, entryDate } = opts;

    const [cashAcct] = await db.select({ id: coaTable.id }).from(coaTable)
      .where(and(eq(coaTable.schoolId, schoolId), eq(coaTable.subType, "Cash"), eq(coaTable.isActive, true)))
      .orderBy(asc(coaTable.code));
    if (!cashAcct) return;

    let targetAccountId: string | null = null;
    if (entryType === "income") {
      const [a] = await db.select({ id: coaTable.id }).from(coaTable)
        .where(and(eq(coaTable.schoolId, schoolId), eq(coaTable.type, "INCOME"), eq(coaTable.isActive, true)))
        .orderBy(asc(coaTable.code));
      if (a) targetAccountId = a.id;
    } else {
      const [a] = await db.select({ id: coaTable.id }).from(coaTable)
        .where(and(eq(coaTable.schoolId, schoolId), eq(coaTable.type, "EXPENSE"), eq(coaTable.isActive, true)))
        .orderBy(asc(coaTable.code));
      if (a) targetAccountId = a.id;
    }
    if (!targetAccountId) return;

    const existing = await db.select({ id: vouchersTable.id }).from(vouchersTable)
      .where(and(eq(vouchersTable.schoolId, schoolId), eq(vouchersTable.type, voucherType)));
    const voucherNo = `${voucherType}-${String(existing.length + 1).padStart(4, "0")}`;

    const lines = entryType === "income"
      ? [
          { accountId: cashAcct.id,    debit: amount, credit: 0,      narration: description, sortOrder: 0 },
          { accountId: targetAccountId, debit: 0,      credit: amount, narration: description, sortOrder: 1 },
        ]
      : [
          { accountId: targetAccountId, debit: amount, credit: 0,      narration: description, sortOrder: 0 },
          { accountId: cashAcct.id,    debit: 0,      credit: amount, narration: description, sortOrder: 1 },
        ];

    const [voucher] = await db.insert(vouchersTable).values({
      schoolId, voucherNo, voucherDate: entryDate, type: voucherType,
      narration: description, reference: null,
      totalDebit: amount, totalCredit: amount, status: "posted", postedAt: new Date(),
    }).returning();

    await db.insert(voucherLinesTable).values(
      lines.map((l) => ({ voucherId: voucher.id, schoolId, ...l }))
    );
  } catch {
    // Silent — never break the calling module if accounting is not set up
  }
}

export default router;
