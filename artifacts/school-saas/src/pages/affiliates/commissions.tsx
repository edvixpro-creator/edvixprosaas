import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Search, CheckCircle, DollarSign, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + Math.round(n).toLocaleString("en-PK");

const STATUS_COLORS: Record<string, string> = {
  pending:  "bg-amber-100 text-amber-700",
  approved: "bg-blue-100 text-blue-700",
  paid:     "bg-green-100 text-green-700",
};

const EMPTY_FORM = { affiliateId: "", referenceType: "subscription", referenceLabel: "", amount: "", commissionType: "fixed", rate: "", notes: "" };

export default function CommissionsTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const [comms, setComms]     = useState<any[]>([]);
  const [affs, setAffs]       = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusF, setStatusF] = useState("all");
  const [typeF, setTypeF]     = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm]       = useState({ ...EMPTY_FORM });
  const [saving, setSaving]   = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [cr, ar] = await Promise.all([
        fetch("/api/commissions", { cache: "no-store" }),
        fetch("/api/affiliates",  { cache: "no-store" }),
      ]);
      const cd = await cr.json(); setComms(Array.isArray(cd) ? cd : []);
      const ad = await ar.json(); setAffs(Array.isArray(ad) ? ad : []);
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function updateStatus(id: string, status: string) {
    try {
      await fetch(`/api/commissions/${id}/status`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      toast({ title: `Commission ${status}` });
      await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
  }

  async function saveNew() {
    if (!form.affiliateId || !form.amount) { toast({ title: "Affiliate and amount required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/commissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, amount: Number(form.amount), rate: form.rate ? Number(form.rate) : undefined }) });
      if (!r.ok) { const e = await r.json(); toast({ title: e.error || "Failed", variant: "destructive" }); return; }
      toast({ title: "Commission added" });
      setShowAdd(false); setForm({ ...EMPTY_FORM }); await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  const filtered = comms.filter(c =>
    (statusF === "all" || c.status === statusF) &&
    (typeF   === "all" || c.referenceType === typeF) &&
    (c.affiliateName?.toLowerCase().includes(search.toLowerCase()) || c.referenceLabel?.toLowerCase().includes(search.toLowerCase()) || "")
  );

  const totals = { pending: comms.filter(c => c.status === "pending").reduce((s,c) => s+c.amount,0), approved: comms.filter(c => c.status === "approved").reduce((s,c) => s+c.amount,0), paid: comms.filter(c => c.status === "paid").reduce((s,c) => s+c.amount,0) };

  return (
    <div className="space-y-4 mt-4">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Pending",  value: fmt(totals.pending),  color: "text-amber-600", bg: "bg-amber-50" },
          { label: "Approved", value: fmt(totals.approved), color: "text-blue-600",  bg: "bg-blue-50" },
          { label: "Paid",     value: fmt(totals.paid),     color: "text-green-600", bg: "bg-green-50" },
        ].map(({ label, value, color, bg }) => (
          <Card key={label}><CardContent className={`p-4 ${bg}`}>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`text-lg font-bold ${color}`}>{value}</p>
          </CardContent></Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 justify-between">
        <div className="flex gap-2 flex-1 min-w-0">
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8 h-8 text-xs" placeholder="Search affiliate or reference…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={statusF} onValueChange={setStatusF}>
            <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeF} onValueChange={setTypeF}>
            <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="subscription">Subscription</SelectItem>
              <SelectItem value="admission">Admission</SelectItem>
              <SelectItem value="fee">Fee</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} /></Button>
          <Button size="sm" className="bg-[#1e3a5f] text-white" onClick={() => setShowAdd(true)}>
            <Plus size={13} className="mr-1" /> Add Commission
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No commissions found</CardContent></Card>
      ) : (
        <div className="space-y-1.5">
          {filtered.map(c => (
            <Card key={c.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-3 flex items-center gap-3">
                <div className={`p-2 rounded-lg ${c.status === "paid" ? "bg-green-50" : c.status === "approved" ? "bg-blue-50" : "bg-amber-50"}`}>
                  <DollarSign size={14} className={c.status === "paid" ? "text-green-600" : c.status === "approved" ? "text-blue-600" : "text-amber-600"} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate">{c.affiliateName}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">{c.referenceType} · {c.referenceLabel ?? c.referenceId ?? "Manual entry"}</p>
                  <p className="text-[10px] text-muted-foreground">{new Date(c.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-emerald-700">+{fmt(c.amount)}</p>
                  <Badge className={`${STATUS_COLORS[c.status]} border-0 text-[10px] capitalize`}>{c.status}</Badge>
                </div>
                <div className="flex gap-1">
                  {c.status === "pending" && (
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-blue-700 border-blue-200" onClick={() => updateStatus(c.id, "approved")}>
                      <CheckCircle size={11} className="mr-1" />Approve
                    </Button>
                  )}
                  {c.status === "approved" && (
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-green-700 border-green-200" onClick={() => updateStatus(c.id, "paid")}>
                      Mark Paid
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Commission</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Affiliate *</Label>
              <Select value={form.affiliateId} onValueChange={v => setForm(f => ({ ...f, affiliateId: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select affiliate…" /></SelectTrigger>
                <SelectContent>{affs.filter(a => a.status === "approved").map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Type</Label>
              <Select value={form.referenceType} onValueChange={v => setForm(f => ({ ...f, referenceType: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="subscription">Subscription</SelectItem>
                  <SelectItem value="admission">Admission</SelectItem>
                  <SelectItem value="fee">Fee</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Reference Label</Label>
              <Input className="h-8 text-sm" placeholder="School name / student name…" value={form.referenceLabel} onChange={e => setForm(f => ({ ...f, referenceLabel: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Commission Type</Label>
                <Select value={form.commissionType} onValueChange={v => setForm(f => ({ ...f, commissionType: v }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed</SelectItem>
                    <SelectItem value="percentage">Percentage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Amount (PKR) *</Label>
                <Input type="number" className="h-8 text-sm" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input className="h-8 text-sm" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button className="bg-[#1e3a5f] text-white" onClick={saveNew} disabled={saving}>{saving ? "Saving…" : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
