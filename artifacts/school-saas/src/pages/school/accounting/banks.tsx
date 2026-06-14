import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Landmark } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + n.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const EMPTY = { accountName: "", bankName: "", accountNumber: "", branchCode: "", openingBalance: "0", coaAccountId: "" };

export default function BanksPage() {
  const { toast } = useToast();
  const [banks, setBanks] = useState<any[]>([]);
  const [coa, setCoa] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const f = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => { load(); loadCoa(); }, []);

  async function load() {
    setLoading(true);
    try { const res = await fetch("/api/bank-accounts"); setBanks(await res.json()); }
    catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function loadCoa() {
    try {
      const res = await fetch("/api/accounts");
      const all = await res.json();
      setCoa(all.filter((a: any) => a.subType === "Bank" || a.subType === "Cash"));
    } catch {}
  }

  function openNew() { setEditing(null); setForm({ ...EMPTY }); setShowModal(true); }
  function openEdit(b: any) {
    setEditing(b);
    setForm({ accountName: b.accountName, bankName: b.bankName, accountNumber: b.accountNumber, branchCode: b.branchCode || "", openingBalance: String(b.openingBalance), coaAccountId: b.coaAccountId || "" });
    setShowModal(true);
  }

  async function save() {
    if (!form.accountName || !form.bankName || !form.accountNumber) {
      toast({ title: "Account name, bank name, and account number are required", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/bank-accounts/${editing.id}` : "/api/bank-accounts";
      const res = await fetch(url, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, openingBalance: Number(form.openingBalance) || 0, coaAccountId: form.coaAccountId || null }) });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error || "Failed", variant: "destructive" }); return; }
      toast({ title: editing ? "Account updated" : "Account added" }); setShowModal(false); await load();
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function del() {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/bank-accounts/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Deleted" }); await load();
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
    finally { setDeleteTarget(null); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">Bank & Cash Accounts</h2>
          <p className="text-sm text-muted-foreground">Manage your bank accounts and cash funds</p>
        </div>
        <Button size="sm" onClick={openNew} className="bg-[#1e3a5f] hover:bg-[#16304f]">
          <Plus size={13} className="mr-1" />Add Account
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="border-blue-200">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Opening Balance</p>
            <p className="text-xl font-bold text-blue-600">{fmt(banks.reduce((s, b) => s + b.openingBalance, 0))}</p>
          </CardContent>
        </Card>
        <Card className="border-green-200">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Active Accounts</p>
            <p className="text-xl font-bold text-green-600">{banks.filter((b) => b.isActive).length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : banks.length === 0 ? (
            <div className="p-12 text-center">
              <Landmark size={32} className="mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No bank accounts configured.</p>
              <Button size="sm" className="mt-3" onClick={openNew}>Add First Account</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {["Account Name","Bank","Account No.","Branch","Linked COA","Opening Bal.","Status",""].map((h) => (
                    <TableHead key={h} className="bg-[#1e3a5f] text-white text-xs">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {banks.map((b) => {
                  const linked = coa.find((a) => a.id === b.coaAccountId);
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{b.accountName}</TableCell>
                      <TableCell className="text-sm">{b.bankName}</TableCell>
                      <TableCell className="font-mono text-xs">{b.accountNumber}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{b.branchCode || "—"}</TableCell>
                      <TableCell className="text-xs">{linked ? `${linked.code} – ${linked.name}` : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="font-semibold text-[#1e3a5f]">{fmt(b.openingBalance)}</TableCell>
                      <TableCell><Badge className={`text-[10px] ${b.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>{b.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(b)}><Pencil size={12} /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(b)}><Trash2 size={12} /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Bank Account" : "Add Bank Account"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Account Name *</Label><Input placeholder="e.g. HBL Current Account" value={form.accountName} onChange={(e) => f("accountName", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Bank Name *</Label><Input placeholder="e.g. HBL" value={form.bankName} onChange={(e) => f("bankName", e.target.value)} /></div>
              <div className="space-y-1"><Label>Account Number *</Label><Input placeholder="PK36HABB…" value={form.accountNumber} onChange={(e) => f("accountNumber", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Branch Code</Label><Input placeholder="Optional" value={form.branchCode} onChange={(e) => f("branchCode", e.target.value)} /></div>
              <div className="space-y-1"><Label>Opening Balance</Label><Input type="number" min="0" value={form.openingBalance} onChange={(e) => f("openingBalance", e.target.value)} /></div>
            </div>
            {coa.length > 0 && (
              <div className="space-y-1">
                <Label>Linked COA Account</Label>
                <Select value={form.coaAccountId || "none"} onValueChange={(v) => f("coaAccountId", v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Select COA account" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {coa.map((a) => <SelectItem key={a.id} value={a.id}>{a.code} – {a.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-[#1e3a5f] hover:bg-[#16304f]">{saving ? "Saving…" : editing ? "Update" : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Account?</AlertDialogTitle>
            <AlertDialogDescription>Remove <strong>{deleteTarget?.accountName}</strong>?</AlertDialogDescription>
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
