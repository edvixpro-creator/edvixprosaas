import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Sparkles, Target } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) =>
  "PKR " + Math.abs(n).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const currentYear = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  return m >= 4 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
};

const YEARS = Array.from({ length: 5 }, (_, i) => {
  const y = new Date().getFullYear() - 2 + i;
  return `${y}-${y + 1}`;
});

const EMPTY = { budgetYear: currentYear(), accountId: "", budgetAmount: "", period: "annual", notes: "" };

export default function BudgetPage() {
  const { toast } = useToast();
  const [budgets, setBudgets] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [plData, setPlData] = useState<any>(null);
  const [year, setYear] = useState(currentYear());
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const f = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => { load(); loadAccounts(); loadPL(); }, [year]);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/budgets?year=${encodeURIComponent(year)}`);
      setBudgets(await res.json());
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function loadAccounts() {
    try { const res = await fetch("/api/accounts"); setAccounts(await res.json()); } catch {}
  }

  async function loadPL() {
    try {
      const [y1] = year.split("-");
      const from = `${y1}-04-01`;
      const to = `${Number(y1) + 1}-03-31`;
      const res = await fetch(`/api/accounting/profit-loss?from=${from}&to=${to}`);
      if (res.ok) setPlData(await res.json());
    } catch {}
  }

  function openNew() { setEditing(null); setForm({ ...EMPTY, budgetYear: year }); setShowModal(true); }
  function openEdit(b: any) {
    setEditing(b);
    setForm({ budgetYear: b.budgetYear, accountId: b.accountId, budgetAmount: String(b.budgetAmount), period: b.period, notes: b.notes || "" });
    setShowModal(true);
  }

  async function save() {
    if (!form.accountId || !form.budgetAmount) {
      toast({ title: "Account and budget amount are required", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/budgets/${editing.id}` : "/api/budgets";
      const res = await fetch(url, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, budgetAmount: Number(form.budgetAmount) || 0 }) });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error || "Failed", variant: "destructive" }); return; }
      toast({ title: editing ? "Budget updated" : "Budget line added" }); setShowModal(false); await load();
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function del() {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/budgets/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Deleted" }); await load();
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
    finally { setDeleteTarget(null); }
  }

  async function getAIAnalysis() {
    setLoadingAI(true); setAiAnalysis("");
    await new Promise((r) => setTimeout(r, 1200));
    const total = budgets.reduce((s, b) => s + b.budgetAmount, 0);
    const actualExpense = plData?.totalExpense || 0;
    const utilization = total > 0 ? ((actualExpense / total) * 100).toFixed(1) : "0";
    const analysis = total === 0
      ? "No budget has been set for this fiscal year. Set budgets for each expense account to enable variance analysis and track spending against targets."
      : `Budget Analysis for ${year}: Total budget is ${fmt(total)}, with ${fmt(actualExpense)} spent (${utilization}% utilization). ${Number(utilization) > 90 ? "Warning: Budget utilization is high. Review remaining expense categories." : Number(utilization) > 70 ? "Budget utilization is moderate and within healthy range." : "Budget is well under control with significant headroom remaining."} ${budgets.length} expense lines are being tracked.`;
    setAiAnalysis(analysis);
    setLoadingAI(false);
  }

  const totalBudget  = budgets.reduce((s, b) => s + b.budgetAmount, 0);
  const totalActual  = plData?.totalExpense || 0;
  const totalVariance = totalBudget - totalActual;

  const expenseAccounts = accounts.filter((a) => a.type === "EXPENSE" || a.type === "INCOME");

  function getActual(accountId: string) {
    if (!plData) return 0;
    const all = [...(plData.expenseAccounts || []), ...(plData.incomeAccounts || [])];
    return all.find((a: any) => a.id === accountId)?.balance || 0;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f] flex items-center gap-2"><Target size={20} />Budget Management</h2>
          <p className="text-sm text-muted-foreground">Set and monitor budgets by account</p>
        </div>
        <div className="flex gap-2">
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="h-8 w-32 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>{YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
          </Select>
          <Button size="sm" onClick={openNew} className="bg-[#1e3a5f] hover:bg-[#16304f]">
            <Plus size={13} className="mr-1" />Add Budget Line
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Total Budget</p><p className="text-xl font-bold text-[#1e3a5f]">{fmt(totalBudget)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Actual Spend</p><p className="text-xl font-bold text-red-600">{fmt(totalActual)}</p></CardContent></Card>
        <Card className={totalVariance >= 0 ? "border-green-200" : "border-red-200"}>
          <CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Variance</p>
            <p className={`text-xl font-bold ${totalVariance >= 0 ? "text-green-600" : "text-red-600"}`}>{totalVariance >= 0 ? "+" : "-"}{fmt(totalVariance)}</p>
          </CardContent>
        </Card>
      </div>

      {/* AI Analysis */}
      <Card className="border-purple-200 bg-purple-50">
        <CardContent className="p-4 flex items-start gap-3">
          <Sparkles size={16} className="text-purple-600 mt-0.5 shrink-0" />
          {aiAnalysis ? (
            <div className="flex-1">
              <p className="text-sm text-purple-800">{aiAnalysis}</p>
              <Button size="sm" variant="ghost" className="text-purple-600 p-0 h-auto mt-1 text-xs" onClick={() => setAiAnalysis("")}>Dismiss</Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" className="text-purple-700 p-0 h-auto" onClick={getAIAnalysis} disabled={loadingAI}>
              <Sparkles size={13} className="mr-1" />{loadingAI ? "Analyzing…" : "AI Budget Analysis"}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm text-[#1e3a5f]">Budget vs Actual — {year}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : budgets.length === 0 ? (
            <div className="p-10 text-center">
              <Target size={32} className="mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground mb-3">No budget lines set for {year}.</p>
              <Button size="sm" onClick={openNew}>Set First Budget</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {["Account","Type","Budget (PKR)","Actual (PKR)","Variance","Utilization","Period",""].map((h) => (
                    <TableHead key={h} className="bg-[#1e3a5f] text-white text-xs">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {budgets.map((b) => {
                  const actual   = getActual(b.accountId);
                  const variance = b.budgetAmount - actual;
                  const pct      = b.budgetAmount > 0 ? (actual / b.budgetAmount) * 100 : 0;
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="text-sm">{b.account ? `${b.account.code} – ${b.account.name}` : b.accountId}</TableCell>
                      <TableCell><Badge className="text-[10px] bg-orange-100 text-orange-700">{b.account?.type || "—"}</Badge></TableCell>
                      <TableCell className="font-semibold text-right">{fmt(b.budgetAmount)}</TableCell>
                      <TableCell className={`text-right font-semibold ${actual > 0 ? "text-red-600" : "text-muted-foreground"}`}>{actual > 0 ? fmt(actual) : "—"}</TableCell>
                      <TableCell className={`text-right font-semibold ${variance >= 0 ? "text-green-600" : "text-red-600"}`}>{variance >= 0 ? "+" : ""}{fmt(variance)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-200 rounded-full h-1.5">
                            <div className={`h-1.5 rounded-full ${pct > 90 ? "bg-red-500" : pct > 70 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                          <span className="text-xs">{pct.toFixed(0)}%</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs capitalize">{b.period}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(b)}><Pencil size={12} /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(b)}><Trash2 size={12} /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="bg-gray-50 font-bold">
                  <TableCell className="text-sm" colSpan={2}>Total</TableCell>
                  <TableCell className="text-right font-bold text-[#1e3a5f]">{fmt(totalBudget)}</TableCell>
                  <TableCell className={`text-right font-bold ${totalActual > 0 ? "text-red-600" : ""}`}>{totalActual > 0 ? fmt(totalActual) : "—"}</TableCell>
                  <TableCell className={`text-right font-bold ${totalVariance >= 0 ? "text-green-600" : "text-red-600"}`}>{totalVariance >= 0 ? "+" : ""}{fmt(totalVariance)}</TableCell>
                  <TableCell colSpan={3}></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Budget Line" : "Add Budget Line"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Fiscal Year *</Label>
              <Select value={form.budgetYear} onValueChange={(v) => f("budgetYear", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Account *</Label>
              <Select value={form.accountId || "none"} onValueChange={(v) => f("accountId", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select account…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Select —</SelectItem>
                  {expenseAccounts.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{a.code} – {a.name} ({a.type})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Budget Amount (PKR) *</Label><Input type="number" min="0" value={form.budgetAmount} onChange={(e) => f("budgetAmount", e.target.value)} /></div>
              <div className="space-y-1">
                <Label>Period</Label>
                <Select value={form.period} onValueChange={(v) => f("period", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["annual","q1","q2","q3","q4","monthly"].map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1"><Label>Notes</Label><Input placeholder="Optional notes…" value={form.notes} onChange={(e) => f("notes", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-[#1e3a5f] hover:bg-[#16304f]">{saving ? "Saving…" : editing ? "Update" : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Budget Line?</AlertDialogTitle>
            <AlertDialogDescription>Remove this budget entry?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={del} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
