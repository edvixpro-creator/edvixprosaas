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
import { Plus, Pencil, Trash2, Search, Sprout } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const TYPES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"] as const;
const TYPE_COLOR: Record<string, string> = {
  ASSET: "bg-blue-100 text-blue-700", LIABILITY: "bg-red-100 text-red-700",
  EQUITY: "bg-purple-100 text-purple-700", INCOME: "bg-green-100 text-green-700",
  EXPENSE: "bg-orange-100 text-orange-700",
};

const EMPTY = { code: "", name: "", type: "ASSET", subType: "", openingBalance: "0", normalBalance: "debit" };

export default function CoaPage() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const f = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/accounts");
      setAccounts(await res.json());
    } catch { toast({ title: "Failed to load accounts", variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function seedDefaults() {
    setSeeding(true);
    try {
      const res = await fetch("/api/accounts/seed", { method: "POST" });
      const j = await res.json();
      toast({ title: j.message });
      await load();
    } catch { toast({ title: "Seeding failed", variant: "destructive" }); }
    finally { setSeeding(false); }
  }

  function openNew() { setEditing(null); setForm({ ...EMPTY }); setShowModal(true); }
  function openEdit(a: any) {
    setEditing(a);
    setForm({ code: a.code, name: a.name, type: a.type, subType: a.subType || "", openingBalance: String(a.openingBalance), normalBalance: a.normalBalance });
    setShowModal(true);
  }

  async function save() {
    if (!form.code || !form.name || !form.type) {
      toast({ title: "Code, name and type are required", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      const url = editing ? `/api/accounts/${editing.id}` : "/api/accounts";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, openingBalance: Number(form.openingBalance) || 0 }) });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error || "Failed", variant: "destructive" }); return; }
      toast({ title: editing ? "Account updated" : "Account created" });
      setShowModal(false); await load();
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function del() {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/accounts/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) { const j = await res.json(); toast({ title: j.error, variant: "destructive" }); return; }
      toast({ title: "Account deleted" }); await load();
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
    finally { setDeleteTarget(null); }
  }

  const visible = accounts.filter((a) => {
    if (typeFilter !== "ALL" && a.type !== typeFilter) return false;
    if (search && !`${a.code} ${a.name} ${a.subType || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">Chart of Accounts</h2>
          <p className="text-sm text-muted-foreground">{accounts.length} accounts · Double-entry ledger</p>
        </div>
        <div className="flex gap-2">
          {accounts.length === 0 && (
            <Button variant="outline" size="sm" onClick={seedDefaults} disabled={seeding}>
              <Sprout size={13} className="mr-1" />{seeding ? "Seeding…" : "Seed Defaults (50 accounts)"}
            </Button>
          )}
          <Button size="sm" onClick={openNew} className="bg-[#1e3a5f] hover:bg-[#16304f]">
            <Plus size={13} className="mr-1" />New Account
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-2.5 top-2.5 text-muted-foreground" />
          <Input placeholder="Search code, name…" className="pl-8 h-8 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {["ALL", ...TYPES].map((t) => (
          <Button key={t} variant={typeFilter === t ? "default" : "outline"} size="sm"
            className={typeFilter === t ? "bg-[#1e3a5f]" : ""} onClick={() => setTypeFilter(t)}>
            {t}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading accounts…</div>
          ) : visible.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground text-sm">No accounts found. {accounts.length === 0 && "Click 'Seed Defaults' to load 50 standard school accounts."}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {["Code","Account Name","Type","Sub-Type","Normal Bal.","Opening Bal.","Status",""].map((h) => (
                    <TableHead key={h} className="bg-[#1e3a5f] text-white text-xs">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-xs font-semibold text-[#1e3a5f]">{a.code}</TableCell>
                    <TableCell className="font-medium text-sm">{a.name}</TableCell>
                    <TableCell><Badge className={`text-[10px] px-1.5 ${TYPE_COLOR[a.type] || "bg-gray-100"}`}>{a.type}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.subType || "—"}</TableCell>
                    <TableCell className="text-xs capitalize">{a.normalBalance}</TableCell>
                    <TableCell className="text-xs text-right">{a.openingBalance > 0 ? `PKR ${a.openingBalance.toLocaleString()}` : "—"}</TableCell>
                    <TableCell><Badge variant={a.isActive ? "default" : "secondary"} className={`text-[10px] ${a.isActive ? "bg-green-100 text-green-700" : "bg-gray-100"}`}>{a.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(a)}><Pencil size={12} /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(a)}><Trash2 size={12} /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Account" : "New Account"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Account Code *</Label><Input placeholder="e.g. 1110" value={form.code} onChange={(e) => f("code", e.target.value)} /></div>
              <div className="space-y-1">
                <Label>Type *</Label>
                <Select value={form.type} onValueChange={(v) => { f("type", v); f("normalBalance", ["ASSET","EXPENSE"].includes(v) ? "debit" : "credit"); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1"><Label>Account Name *</Label><Input placeholder="e.g. Cash on Hand" value={form.name} onChange={(e) => f("name", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Sub-Type</Label><Input placeholder="e.g. Cash, Bank" value={form.subType} onChange={(e) => f("subType", e.target.value)} /></div>
              <div className="space-y-1">
                <Label>Normal Balance</Label>
                <Select value={form.normalBalance} onValueChange={(v) => f("normalBalance", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="debit">Debit</SelectItem><SelectItem value="credit">Credit</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1"><Label>Opening Balance (PKR)</Label><Input type="number" min="0" value={form.openingBalance} onChange={(e) => f("openingBalance", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-[#1e3a5f] hover:bg-[#16304f]">{saving ? "Saving…" : editing ? "Update" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Account?</AlertDialogTitle>
            <AlertDialogDescription>Delete <strong>{deleteTarget?.name}</strong> ({deleteTarget?.code})? Accounts with transactions cannot be deleted.</AlertDialogDescription>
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
