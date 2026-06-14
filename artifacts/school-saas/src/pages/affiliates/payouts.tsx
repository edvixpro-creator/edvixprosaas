import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, CreditCard, CheckCircle, XCircle, Clock, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + Math.round(n).toLocaleString("en-PK");
const STATUS_COLORS: Record<string, string> = {
  requested:  "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  paid:       "bg-green-100 text-green-700",
  rejected:   "bg-red-100 text-red-700",
};
const EMPTY_FORM = { affiliateId: "", amount: "", method: "bank", accountDetails: "", notes: "" };

export default function PayoutsTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const [pays, setPays]       = useState<any[]>([]);
  const [affs, setAffs]       = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusF, setStatusF] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm]       = useState({ ...EMPTY_FORM });
  const [saving, setSaving]   = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [pr, ar] = await Promise.all([
        fetch("/api/affiliate-payouts", { cache: "no-store" }),
        fetch("/api/affiliates",        { cache: "no-store" }),
      ]);
      const pd = await pr.json(); setPays(Array.isArray(pd) ? pd : []);
      const ad = await ar.json(); setAffs(Array.isArray(ad) ? ad : []);
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function updateStatus(id: string, status: string) {
    try {
      await fetch(`/api/affiliate-payouts/${id}/status`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      toast({ title: `Payout ${status}` });
      await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
  }

  async function saveNew() {
    if (!form.affiliateId || !form.amount) { toast({ title: "Affiliate and amount required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/affiliate-payouts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, amount: Number(form.amount) }) });
      if (!r.ok) { const e = await r.json(); toast({ title: e.error || "Failed", variant: "destructive" }); return; }
      toast({ title: "Payout request created" });
      setShowAdd(false); setForm({ ...EMPTY_FORM }); await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  const filtered = pays.filter(p => statusF === "all" || p.status === statusF);
  const totals = { requested: pays.filter(p => p.status === "requested").reduce((s,p)=>s+p.amount,0), paid: pays.filter(p => p.status === "paid").reduce((s,p)=>s+p.amount,0) };

  return (
    <div className="space-y-4 mt-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Pending Requests", value: fmt(totals.requested), color: "text-amber-600", bg: "bg-amber-50", icon: Clock },
          { label: "Total Paid Out",   value: fmt(totals.paid),      color: "text-green-600", bg: "bg-green-50", icon: CheckCircle },
          { label: "All Requests",     value: pays.length,           color: "text-[#1e3a5f]", bg: "bg-blue-50",  icon: CreditCard },
        ].map(({ label, value, color, bg, icon: Icon }) => (
          <Card key={label}><CardContent className={`p-4 ${bg} flex items-center gap-3`}>
            <Icon size={18} className={color} />
            <div><p className="text-xs text-muted-foreground">{label}</p><p className={`text-lg font-bold ${color}`}>{value}</p></div>
          </CardContent></Card>
        ))}
      </div>

      <div className="flex gap-2 justify-between">
        <Select value={statusF} onValueChange={setStatusF}>
          <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="requested">Requested</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} /></Button>
          <Button size="sm" className="bg-[#1e3a5f] text-white" onClick={() => setShowAdd(true)}>
            <Plus size={13} className="mr-1" /> New Payout
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No payout requests</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(p => (
            <Card key={p.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-3 flex items-center gap-3">
                <div className={`p-2 rounded-lg ${p.status === "paid" ? "bg-green-50" : p.status === "rejected" ? "bg-red-50" : p.status === "processing" ? "bg-blue-50" : "bg-amber-50"}`}>
                  <CreditCard size={14} className={p.status === "paid" ? "text-green-600" : p.status === "rejected" ? "text-red-600" : p.status === "processing" ? "text-blue-600" : "text-amber-600"} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate">{p.affiliateName}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">{p.method ?? "—"} · {p.accountDetails ?? "—"}</p>
                  <p className="text-[10px] text-muted-foreground">{new Date(p.requestedAt).toLocaleDateString()}{p.processedAt ? ` → ${new Date(p.processedAt).toLocaleDateString()}` : ""}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold">{fmt(p.amount)}</p>
                  <Badge className={`${STATUS_COLORS[p.status]} border-0 text-[10px] capitalize`}>{p.status}</Badge>
                </div>
                <div className="flex gap-1">
                  {p.status === "requested" && <>
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-blue-700 border-blue-200" onClick={() => updateStatus(p.id, "processing")}>
                      <Clock size={11} className="mr-1" />Process
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-red-600 border-red-200" onClick={() => updateStatus(p.id, "rejected")}>
                      <XCircle size={11} className="mr-1" />Reject
                    </Button>
                  </>}
                  {p.status === "processing" && (
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-green-700 border-green-200" onClick={() => updateStatus(p.id, "paid")}>
                      <CheckCircle size={11} className="mr-1" />Mark Paid
                    </Button>
                  )}
                  {p.notes && <span className="text-[10px] text-muted-foreground italic ml-1">{p.notes}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create Payout Request</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Affiliate *</Label>
              <Select value={form.affiliateId} onValueChange={v => setForm(f => ({ ...f, affiliateId: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select affiliate…" /></SelectTrigger>
                <SelectContent>{affs.filter(a => a.status === "approved").map(a => <SelectItem key={a.id} value={a.id}>{a.name} — {fmt(a.totalEarnings - a.pendingPayouts)} available</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount (PKR) *</Label>
              <Input type="number" className="h-8 text-sm" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Payment Method</Label>
              <Select value={form.method} onValueChange={v => setForm(f => ({ ...f, method: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">Bank Transfer</SelectItem>
                  <SelectItem value="easypaisa">Easypaisa</SelectItem>
                  <SelectItem value="jazzcash">JazzCash</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Account Details</Label>
              <Input className="h-8 text-sm" placeholder="Account / phone number" value={form.accountDetails} onChange={e => setForm(f => ({ ...f, accountDetails: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input className="h-8 text-sm" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button className="bg-[#1e3a5f] text-white" onClick={saveNew} disabled={saving}>{saving ? "Saving…" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
