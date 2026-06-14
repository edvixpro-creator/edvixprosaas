import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, CheckCircle2, XCircle, Eye, Printer, Zap, BookOpen, TrendingUp, TrendingDown, ArrowRightLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + n.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const VOUCHER_TYPES = [
  { key: "JV",  label: "Journal Voucher"     },
  { key: "PV",  label: "Payment Voucher"     },
  { key: "RV",  label: "Receipt Voucher"     },
  { key: "CPV", label: "Cash Payment"        },
  { key: "CRV", label: "Cash Receipt"        },
  { key: "BPV", label: "Bank Payment"        },
  { key: "BRV", label: "Bank Receipt"        },
];

const statusColor = (s: string) =>
  s === "posted" ? "bg-green-100 text-green-700" :
  s === "draft"  ? "bg-yellow-100 text-yellow-700" :
                   "bg-gray-100 text-gray-400";

interface Line { accountId: string; debit: string; credit: string; narration: string; }
const blankLine = (): Line => ({ accountId: "", debit: "", credit: "", narration: "" });
const EMPTY_FORM = { voucherDate: new Date().toISOString().slice(0, 10), type: "JV", narration: "", reference: "" };

const QUICK_INCOME_TYPES = [
  { value: "tuition",     label: "Tuition Fee Received" },
  { value: "admission",   label: "Admission Fee Received" },
  { value: "exam",        label: "Exam Fee Received" },
  { value: "transport",   label: "Transport Fee Received" },
  { value: "donation",    label: "Donation Received" },
  { value: "grant",       label: "Grant / Aid Received" },
  { value: "other",       label: "Other Income" },
];

const QUICK_EXPENSE_TYPES = [
  { value: "salary",      label: "Staff Salary Paid" },
  { value: "electricity", label: "Electricity Bill" },
  { value: "water",       label: "Water / Sewerage Bill" },
  { value: "internet",    label: "Internet / Telephone" },
  { value: "stationery",  label: "Stationery & Supplies" },
  { value: "rent",        label: "Rent Payment" },
  { value: "maintenance", label: "Maintenance & Repair" },
  { value: "fuel",        label: "Fuel & Transport" },
  { value: "other",       label: "Other Expense" },
];

const QUICK_METHODS = [
  { value: "cash",   label: "Cash" },
  { value: "bank",   label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
];

const EMPTY_QUICK = {
  entryType: "income" as "income" | "expense",
  incomeCategory: "tuition",
  expenseCategory: "salary",
  amount: "",
  description: "",
  method: "cash",
  entryDate: new Date().toISOString().slice(0, 10),
};

export default function VouchersPage() {
  const { toast } = useToast();
  const [mode, setMode] = useState<"quick" | "double">("quick");

  // ── Double-entry state ────────────────────────────────────────────────────
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [voidTarget, setVoidTarget] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [lines, setLines] = useState<Line[]>([blankLine(), blankLine()]);

  // ── Quick-entry state ─────────────────────────────────────────────────────
  const [qForm, setQForm] = useState({ ...EMPTY_QUICK });
  const [qSaving, setQSaving] = useState(false);
  const [recentEntries, setRecentEntries] = useState<any[]>([]);

  useEffect(() => { loadAccounts(); }, []);
  useEffect(() => { if (mode === "double") load(); }, [typeFilter, statusFilter, fromDate, toDate, mode]);
  useEffect(() => { if (mode === "quick") loadRecent(); }, [mode]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      if (statusFilter !== "ALL") p.set("status", statusFilter);
      if (fromDate) p.set("from", fromDate);
      if (toDate) p.set("to", toDate);
      const res = await fetch(`/api/vouchers?${p}`);
      setVouchers(await res.json());
    } catch { toast({ title: "Failed to load vouchers", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [typeFilter, statusFilter, fromDate, toDate]);

  async function loadAccounts() {
    try { const res = await fetch("/api/accounts"); setAccounts(await res.json()); } catch {}
  }

  async function loadRecent() {
    try {
      const res = await fetch("/api/vouchers?status=posted");
      const all = await res.json();
      setRecentEntries(all.slice(0, 10));
    } catch {}
  }

  // ── Quick Entry submit ────────────────────────────────────────────────────
  async function submitQuickEntry() {
    if (!qForm.amount || !qForm.description) {
      toast({ title: "Amount and description are required", variant: "destructive" }); return;
    }
    const amt = parseFloat(qForm.amount);
    if (isNaN(amt) || amt <= 0) {
      toast({ title: "Enter a valid positive amount", variant: "destructive" }); return;
    }
    setQSaving(true);
    try {
      const category = qForm.entryType === "income" ? qForm.incomeCategory : qForm.expenseCategory;
      const res = await fetch("/api/accounting/quick-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType: qForm.entryType,
          amount: amt,
          description: qForm.description,
          method: qForm.method,
          entryDate: qForm.entryDate,
          category,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        toast({ title: j.error || "Failed to create entry", variant: "destructive" }); return;
      }
      const created = await res.json();
      toast({ title: `Entry posted: ${created.voucherNo}`, description: `${fmt(amt)} ${qForm.entryType} recorded successfully` });
      setQForm({ ...EMPTY_QUICK });
      loadRecent();
    } catch { toast({ title: "Failed to save entry", variant: "destructive" }); }
    finally { setQSaving(false); }
  }

  // ── Double-entry helpers ──────────────────────────────────────────────────
  function openNew() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setLines([blankLine(), blankLine()]);
    setShowModal(true);
  }

  async function openEdit(v: any) {
    setEditing(v);
    setForm({ voucherDate: v.voucherDate, type: v.type, narration: v.narration || "", reference: v.reference || "" });
    try {
      const res = await fetch(`/api/vouchers/${v.id}`);
      const data = await res.json();
      setLines(data.lines.map((l: any) => ({ accountId: l.accountId, debit: l.debit > 0 ? String(l.debit) : "", credit: l.credit > 0 ? String(l.credit) : "", narration: l.narration || "" })));
    } catch { setLines([blankLine(), blankLine()]); }
    setShowModal(true);
  }

  async function viewDetail(id: string) {
    try { const res = await fetch(`/api/vouchers/${id}`); setDetail(await res.json()); } catch {}
  }

  function updateLine(i: number, k: keyof Line, v: string) {
    setLines((ls) => ls.map((l, j) => j === i ? { ...l, [k]: v } : l));
  }

  function addLine() { setLines((ls) => [...ls, blankLine()]); }
  function removeLine(i: number) { if (lines.length > 2) setLines((ls) => ls.filter((_, j) => j !== i)); }

  const totalDebit  = lines.reduce((s, l) => s + (parseFloat(l.debit) || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + (parseFloat(l.credit) || 0), 0);
  const balanced    = Math.abs(totalDebit - totalCredit) < 0.01;

  async function save(andPost = false) {
    const validLines = lines.filter((l) => l.accountId && (parseFloat(l.debit) > 0 || parseFloat(l.credit) > 0));
    if (validLines.length < 2) { toast({ title: "At least 2 lines with account and amount required", variant: "destructive" }); return; }
    if (andPost && !balanced) { toast({ title: "Voucher must balance before posting", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = { ...form, lines: validLines.map((l) => ({ accountId: l.accountId, debit: parseFloat(l.debit) || 0, credit: parseFloat(l.credit) || 0, narration: l.narration || null })) };
      const url = editing ? `/api/vouchers/${editing.id}` : "/api/vouchers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error || "Failed", variant: "destructive" }); return; }
      const saved = await res.json();
      if (andPost) {
        const postRes = await fetch(`/api/vouchers/${saved.id}/post`, { method: "POST" });
        if (!postRes.ok) { const j = await postRes.json(); toast({ title: j.error, variant: "destructive" }); await load(); setShowModal(false); return; }
        toast({ title: "Voucher posted successfully" });
      } else {
        toast({ title: editing ? "Voucher updated" : "Draft saved" });
      }
      setShowModal(false); await load();
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function postVoucher(v: any) {
    setPosting(true);
    try {
      const res = await fetch(`/api/vouchers/${v.id}/post`, { method: "POST" });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error, variant: "destructive" }); return; }
      toast({ title: `${v.voucherNo} posted` }); await load();
    } catch { toast({ title: "Post failed", variant: "destructive" }); }
    finally { setPosting(false); }
  }

  async function voidVoucher() {
    if (!voidTarget) return;
    try {
      const res = await fetch(`/api/vouchers/${voidTarget.id}/void`, { method: "POST" });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error, variant: "destructive" }); return; }
      toast({ title: `${voidTarget.voucherNo} voided` }); await load();
    } catch { toast({ title: "Void failed", variant: "destructive" }); }
    finally { setVoidTarget(null); }
  }

  async function del() {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/vouchers/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Draft deleted" }); await load();
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
    finally { setDeleteTarget(null); }
  }

  function printVoucher(v: any) {
    const lns = v.lines || [];
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>${v.voucherNo}</title>
      <style>body{font-family:Arial,sans-serif;padding:30px;max-width:720px;margin:auto;font-size:13px}
      h2{color:#1e3a5f;margin-bottom:4px}h4{color:#555;margin:0 0 16px}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{border:1px solid #ccc;padding:7px 10px}th{background:#1e3a5f;color:white;text-align:left}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
      .field{background:#f5f7fa;padding:8px 12px;border-radius:6px}
      .field span{display:block;font-size:11px;color:#888;margin-bottom:2px}
      .total{background:#f0f4ff;font-weight:bold}.footer{margin-top:40px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;text-align:center}
      .footer div{border-top:1px solid #999;padding-top:8px;font-size:12px;color:#666}</style></head><body>
      <h2>${VOUCHER_TYPES.find(t => t.key === v.type)?.label || v.type}</h2>
      <h4>EdvixPro School ERP</h4>
      <div class="grid">
        <div class="field"><span>Voucher No.</span><strong>${v.voucherNo}</strong></div>
        <div class="field"><span>Date</span><strong>${v.voucherDate}</strong></div>
        <div class="field"><span>Reference</span>${v.reference || "—"}</div>
        <div class="field"><span>Status</span>${v.status.toUpperCase()}</div>
      </div>
      ${v.narration ? `<div class="field"><span>Narration</span>${v.narration}</div>` : ""}
      <table><tr><th>Account</th><th>Description</th><th style="text-align:right">Debit (PKR)</th><th style="text-align:right">Credit (PKR)</th></tr>
      ${lns.map((l: any) => `<tr><td>${l.account ? `${l.account.code} – ${l.account.name}` : l.accountId}</td><td>${l.narration || ""}</td>
        <td style="text-align:right">${l.debit > 0 ? l.debit.toLocaleString() : ""}</td>
        <td style="text-align:right">${l.credit > 0 ? l.credit.toLocaleString() : ""}</td></tr>`).join("")}
      <tr class="total"><td colspan="2">TOTAL</td>
        <td style="text-align:right">${v.totalDebit?.toLocaleString()}</td>
        <td style="text-align:right">${v.totalCredit?.toLocaleString()}</td></tr></table>
      <div class="footer"><div>Prepared by</div><div>Reviewed by</div><div>Authorized by</div></div>
      </body></html>`);
    w.document.close(); w.print();
  }

  const VTYPES_LABELS = VOUCHER_TYPES.map(t => t.key);

  return (
    <div className="space-y-4">
      {/* Header + mode toggle */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">Vouchers & Entries</h2>
          <p className="text-sm text-muted-foreground">Record income, expenses &amp; journal entries</p>
        </div>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          <Button
            size="sm"
            variant={mode === "quick" ? "default" : "ghost"}
            className={`h-8 text-xs gap-1 ${mode === "quick" ? "bg-[#1e3a5f] text-white" : ""}`}
            onClick={() => setMode("quick")}
          >
            <Zap size={12} />Quick Entry
          </Button>
          <Button
            size="sm"
            variant={mode === "double" ? "default" : "ghost"}
            className={`h-8 text-xs gap-1 ${mode === "double" ? "bg-[#1e3a5f] text-white" : ""}`}
            onClick={() => { setMode("double"); load(); }}
          >
            <BookOpen size={12} />Double Entry
          </Button>
        </div>
      </div>

      {/* ── QUICK ENTRY MODE ─────────────────────────────────────────────── */}
      {mode === "quick" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Entry form */}
          <Card className="lg:col-span-2 border-[#1e3a5f]/20">
            <CardContent className="p-5 space-y-4">
              <h3 className="font-semibold text-[#1e3a5f] text-sm">New Entry</h3>

              {/* Income / Expense toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => setQForm((f) => ({ ...f, entryType: "income" }))}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 text-sm font-medium transition-all ${
                    qForm.entryType === "income"
                      ? "border-green-500 bg-green-50 text-green-700"
                      : "border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  <TrendingUp size={15} />Income Received
                </button>
                <button
                  onClick={() => setQForm((f) => ({ ...f, entryType: "expense" }))}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border-2 text-sm font-medium transition-all ${
                    qForm.entryType === "expense"
                      ? "border-red-500 bg-red-50 text-red-700"
                      : "border-gray-200 text-gray-500 hover:border-gray-300"
                  }`}
                >
                  <TrendingDown size={15} />Expense Paid
                </button>
              </div>

              {/* Category */}
              <div className="space-y-1">
                <Label className="text-xs">Category</Label>
                {qForm.entryType === "income" ? (
                  <Select value={qForm.incomeCategory} onValueChange={(v) => setQForm((f) => ({ ...f, incomeCategory: v }))}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {QUICK_INCOME_TYPES.map((t) => <SelectItem key={t.value} value={t.value} className="text-sm">{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select value={qForm.expenseCategory} onValueChange={(v) => setQForm((f) => ({ ...f, expenseCategory: v }))}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {QUICK_EXPENSE_TYPES.map((t) => <SelectItem key={t.value} value={t.value} className="text-sm">{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Amount */}
              <div className="space-y-1">
                <Label className="text-xs">Amount (PKR) *</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">PKR</span>
                  <Input
                    type="number" min="0" placeholder="0"
                    className="h-9 pl-12 text-sm font-semibold"
                    value={qForm.amount}
                    onChange={(e) => setQForm((f) => ({ ...f, amount: e.target.value }))}
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <Label className="text-xs">Description *</Label>
                <Textarea
                  placeholder={qForm.entryType === "income" ? "e.g. Monthly tuition fee collection – Jan 2025" : "e.g. Electricity bill payment – IESCO"}
                  className="text-sm h-20 resize-none"
                  value={qForm.description}
                  onChange={(e) => setQForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              {/* Method + Date */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Payment Method</Label>
                  <Select value={qForm.method} onValueChange={(v) => setQForm((f) => ({ ...f, method: v }))}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {QUICK_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Date</Label>
                  <Input type="date" className="h-8 text-sm" value={qForm.entryDate} onChange={(e) => setQForm((f) => ({ ...f, entryDate: e.target.value }))} />
                </div>
              </div>

              {/* Info box */}
              <div className={`text-xs rounded-lg p-3 flex items-start gap-2 ${qForm.entryType === "income" ? "bg-green-50 text-green-700 border border-green-100" : "bg-red-50 text-red-700 border border-red-100"}`}>
                <ArrowRightLeft size={12} className="mt-0.5 shrink-0" />
                <span>
                  {qForm.entryType === "income"
                    ? "System will automatically Dr Cash/Bank and Cr Income account"
                    : "System will automatically Dr Expense and Cr Cash/Bank account"}
                  {" "}and post a {qForm.method === "bank" ? (qForm.entryType === "income" ? "BRV" : "BPV") : (qForm.entryType === "income" ? "CRV" : "CPV")} voucher.
                </span>
              </div>

              <Button
                className={`w-full h-10 font-semibold ${qForm.entryType === "income" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
                onClick={submitQuickEntry}
                disabled={qSaving}
              >
                {qSaving ? "Posting…" : qForm.entryType === "income" ? "Post Income Entry" : "Post Expense Entry"}
              </Button>

              <Button variant="link" className="w-full text-xs text-muted-foreground h-6" onClick={() => { setMode("double"); load(); }}>
                Need more control? Switch to Double Entry →
              </Button>
            </CardContent>
          </Card>

          {/* Recent entries */}
          <Card className="lg:col-span-3">
            <CardContent className="p-0">
              <div className="px-4 py-3 border-b bg-gray-50/60 flex items-center justify-between">
                <h3 className="font-semibold text-[#1e3a5f] text-sm">Recent Posted Entries</h3>
                <Badge variant="outline" className="text-xs">{recentEntries.length} latest</Badge>
              </div>
              {recentEntries.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">No entries yet — use the form to post your first entry.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      {["Voucher No","Date","Type","Description","Amount","Actions"].map((h) => (
                        <TableHead key={h} className="bg-[#1e3a5f] text-white text-xs">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentEntries.map((v) => (
                      <TableRow key={v.id} className="hover:bg-gray-50">
                        <TableCell className="font-mono text-xs font-semibold text-[#1e3a5f]">{v.voucherNo}</TableCell>
                        <TableCell className="text-xs">{v.voucherDate}</TableCell>
                        <TableCell>
                          <Badge className={`text-[10px] ${
                            ["CRV","BRV","RV"].includes(v.type) ? "bg-green-100 text-green-700" :
                            ["CPV","BPV","PV"].includes(v.type) ? "bg-red-100 text-red-700" :
                            "bg-blue-100 text-blue-700"
                          }`}>{v.type}</Badge>
                        </TableCell>
                        <TableCell className="text-xs max-w-40 truncate text-muted-foreground">{v.narration || "—"}</TableCell>
                        <TableCell className="text-xs font-semibold text-right">{fmt(v.totalDebit)}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="View" onClick={() => viewDetail(v.id)}><Eye size={12} /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Print" onClick={() => { viewDetail(v.id).then(() => setTimeout(() => printVoucher(v), 300)); }}><Printer size={12} /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── DOUBLE ENTRY MODE ────────────────────────────────────────────── */}
      {mode === "double" && (
        <>
          <div className="flex items-center justify-between">
            <div className="flex gap-1 flex-wrap">
              {["ALL", ...VTYPES_LABELS].map((t) => (
                <Button key={t} size="sm" variant={typeFilter === t ? "default" : "outline"}
                  className={`text-xs h-7 ${typeFilter === t ? "bg-[#1e3a5f]" : ""}`}
                  onClick={() => setTypeFilter(t)}>
                  {t === "ALL" ? "All" : t}
                </Button>
              ))}
            </div>
            <Button size="sm" onClick={openNew} className="bg-[#1e3a5f] hover:bg-[#16304f]">
              <Plus size={13} className="mr-1" />New Voucher
            </Button>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["ALL","draft","posted","void"].map((s) => <SelectItem key={s} value={s}>{s === "ALL" ? "All Status" : s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input type="date" className="h-8 text-sm w-36" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <Input type="date" className="h-8 text-sm w-36" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <Button size="sm" variant="outline" onClick={() => { setFromDate(""); setToDate(""); }}>Clear</Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
              ) : vouchers.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">No vouchers found. <Button size="sm" variant="link" className="p-0" onClick={openNew}>Create one →</Button></div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      {["Voucher No","Date","Type","Narration","Reference","Amount","Status","Actions"].map((h) => (
                        <TableHead key={h} className="bg-[#1e3a5f] text-white text-xs">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vouchers.map((v) => (
                      <TableRow key={v.id} className="hover:bg-gray-50">
                        <TableCell className="font-mono text-xs font-semibold text-[#1e3a5f]">{v.voucherNo}</TableCell>
                        <TableCell className="text-xs">{v.voucherDate}</TableCell>
                        <TableCell><Badge className="text-[10px] bg-blue-100 text-blue-700">{v.type}</Badge></TableCell>
                        <TableCell className="text-xs max-w-40 truncate">{v.narration || <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{v.reference || "—"}</TableCell>
                        <TableCell className="text-xs font-semibold text-right">{fmt(v.totalDebit)}</TableCell>
                        <TableCell><Badge className={`text-[10px] ${statusColor(v.status)}`}>{v.status}</Badge></TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="View" onClick={() => viewDetail(v.id)}><Eye size={12} /></Button>
                            {v.status === "draft" && <>
                              <Button variant="ghost" size="icon" className="h-7 w-7" title="Edit" onClick={() => openEdit(v)}><Pencil size={12} /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" title="Post" disabled={posting} onClick={() => postVoucher(v)}><CheckCircle2 size={12} /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" title="Delete" onClick={() => setDeleteTarget(v)}><Trash2 size={12} /></Button>
                            </>}
                            {v.status === "posted" && <>
                              <Button variant="ghost" size="icon" className="h-7 w-7" title="Print" onClick={() => { viewDetail(v.id).then(() => {}); setTimeout(() => printVoucher(v), 300); }}><Printer size={12} /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-orange-500" title="Void" onClick={() => setVoidTarget(v)}><XCircle size={12} /></Button>
                            </>}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* ── Create / Edit modal ──────────────────────────────────────────── */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? `Edit ${editing.voucherNo}` : "New Voucher"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Voucher Type *</Label>
                <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{VOUCHER_TYPES.map((t) => <SelectItem key={t.key} value={t.key}>{t.key} – {t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Date *</Label>
                <Input type="date" value={form.voucherDate} onChange={(e) => setForm((p) => ({ ...p, voucherDate: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Reference</Label>
                <Input placeholder="e.g. Invoice #12" value={form.reference} onChange={(e) => setForm((p) => ({ ...p, reference: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Narration</Label>
                <Input placeholder="Brief description…" value={form.narration} onChange={(e) => setForm((p) => ({ ...p, narration: e.target.value }))} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-sm font-semibold">Voucher Lines</Label>
                <Button size="sm" variant="outline" onClick={addLine} className="h-7 text-xs"><Plus size={11} className="mr-1" />Add Line</Button>
              </div>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="bg-gray-100 text-xs w-8">#</TableHead>
                      <TableHead className="bg-gray-100 text-xs">Account</TableHead>
                      <TableHead className="bg-gray-100 text-xs">Description</TableHead>
                      <TableHead className="bg-gray-100 text-xs text-right w-32">Debit (PKR)</TableHead>
                      <TableHead className="bg-gray-100 text-xs text-right w-32">Credit (PKR)</TableHead>
                      <TableHead className="bg-gray-100 w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((l, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                        <TableCell className="py-1">
                          <Select value={l.accountId || "none"} onValueChange={(v) => updateLine(i, "accountId", v === "none" ? "" : v)}>
                            <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Select account…" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">— Select —</SelectItem>
                              {["ASSET","LIABILITY","EQUITY","INCOME","EXPENSE"].map((type) => {
                                const grp = accounts.filter((a) => a.type === type);
                                if (!grp.length) return null;
                                return [
                                  <SelectItem key={`h-${type}`} value={`h-${type}`} disabled className="text-xs font-semibold text-muted-foreground">── {type} ──</SelectItem>,
                                  ...grp.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{a.code} – {a.name}</SelectItem>)
                                ];
                              })}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="py-1"><Input placeholder="Optional" className="h-7 text-xs" value={l.narration} onChange={(e) => updateLine(i, "narration", e.target.value)} /></TableCell>
                        <TableCell className="py-1"><Input type="number" min="0" placeholder="0" className="h-7 text-xs text-right" value={l.debit} onChange={(e) => { updateLine(i, "debit", e.target.value); if (e.target.value) updateLine(i, "credit", ""); }} /></TableCell>
                        <TableCell className="py-1"><Input type="number" min="0" placeholder="0" className="h-7 text-xs text-right" value={l.credit} onChange={(e) => { updateLine(i, "credit", e.target.value); if (e.target.value) updateLine(i, "debit", ""); }} /></TableCell>
                        <TableCell className="py-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeLine(i)} disabled={lines.length <= 2}><Trash2 size={11} /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-gray-50 font-bold">
                      <TableCell colSpan={3} className="text-xs text-right pr-4">Total</TableCell>
                      <TableCell className="text-xs text-right font-mono">{fmt(totalDebit)}</TableCell>
                      <TableCell className="text-xs text-right font-mono">{fmt(totalCredit)}</TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              <div className={`mt-2 flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${balanced ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-600 border border-red-200"}`}>
                {balanced
                  ? <><CheckCircle2 size={14} /> Balanced — debit equals credit</>
                  : <><XCircle size={14} /> Difference: {fmt(Math.abs(totalDebit - totalCredit))} — voucher must balance to post</>
                }
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="outline" onClick={() => save(false)} disabled={saving}>{saving ? "Saving…" : "Save as Draft"}</Button>
            <Button onClick={() => save(true)} disabled={saving || !balanced} className="bg-green-600 hover:bg-green-700">
              <CheckCircle2 size={13} className="mr-1" />{saving ? "Posting…" : "Save & Post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Voucher Detail */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{VOUCHER_TYPES.find(t => t.key === detail?.type)?.label} — {detail?.voucherNo}</span>
              {detail?.status === "posted" && <Button size="sm" variant="outline" onClick={() => printVoucher(detail)}><Printer size={13} className="mr-1" />Print</Button>}
            </DialogTitle>
          </DialogHeader>
          {detail?.lines && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Date: </span><strong>{detail.voucherDate}</strong></div>
                <div><span className="text-muted-foreground">Status: </span><Badge className={`text-[10px] ${statusColor(detail.status)}`}>{detail.status}</Badge></div>
                {detail.reference && <div><span className="text-muted-foreground">Ref: </span>{detail.reference}</div>}
                {detail.narration && <div className="col-span-2"><span className="text-muted-foreground">Narration: </span>{detail.narration}</div>}
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs">Account</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs">Description</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Debit</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Credit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.lines.map((l: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs">{l.account ? `${l.account.code} – ${l.account.name}` : l.accountId}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.narration || "—"}</TableCell>
                      <TableCell className="text-xs text-right">{l.debit > 0 ? fmt(l.debit) : "—"}</TableCell>
                      <TableCell className="text-xs text-right">{l.credit > 0 ? fmt(l.credit) : "—"}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-gray-50 font-bold">
                    <TableCell colSpan={2} className="text-xs">Total</TableCell>
                    <TableCell className="text-xs text-right">{fmt(detail.totalDebit)}</TableCell>
                    <TableCell className="text-xs text-right">{fmt(detail.totalCredit)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Draft?</AlertDialogTitle>
            <AlertDialogDescription>Delete voucher <strong>{deleteTarget?.voucherNo}</strong>? This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={del} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!voidTarget} onOpenChange={(o) => !o && setVoidTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Void Posted Voucher?</AlertDialogTitle>
            <AlertDialogDescription>Void <strong>{voidTarget?.voucherNo}</strong>? This will mark it as void and reverse its effect on reports.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={voidVoucher} className="bg-orange-600 text-white">Void Voucher</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
