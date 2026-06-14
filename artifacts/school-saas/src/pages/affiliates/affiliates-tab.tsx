import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { UserPlus, Search, CheckCircle, XCircle, Copy, ExternalLink, Trash2, Eye, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + Math.round(n).toLocaleString("en-PK");

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  suspended: "bg-gray-100 text-gray-500",
};
const LEVEL_COLORS: Record<string, string> = {
  bronze: "bg-amber-100 text-amber-700",
  silver: "bg-gray-100 text-gray-600",
  gold: "bg-yellow-100 text-yellow-700",
  platinum: "bg-purple-100 text-purple-700",
};

const EMPTY_FORM = { name: "", email: "", phone: "", cnic: "", paymentMethod: "bank", paymentDetails: "", notes: "" };

export default function AffiliatesTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const [affs, setAffs]       = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusF, setStatusF] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm]       = useState({ ...EMPTY_FORM });
  const [saving, setSaving]   = useState(false);
  const [detail, setDetail]   = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/affiliates", { cache: "no-store" });
      if (!r.ok) { toast({ title: "Failed to load affiliates", variant: "destructive" }); return; }
      const data = await r.json();
      setAffs(Array.isArray(data) ? data : []);
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function openDetail(id: string) {
    setDetailLoading(true);
    setDetail({ id });
    try {
      const r = await fetch(`/api/affiliates/${id}`, { cache: "no-store" });
      setDetail(await r.json());
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setDetailLoading(false); }
  }

  async function setStatus(id: string, status: string) {
    try {
      await fetch(`/api/affiliates/${id}/status`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      toast({ title: `Affiliate ${status}` });
      await load();
      if (detail?.id === id) await openDetail(id);
    } catch { toast({ title: "Failed", variant: "destructive" }); }
  }

  async function saveNew() {
    if (!form.name || !form.email) { toast({ title: "Name and email required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/affiliates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!r.ok) { const e = await r.json(); toast({ title: e.error || "Failed", variant: "destructive" }); return; }
      toast({ title: "Affiliate added" });
      setShowAdd(false); setForm({ ...EMPTY_FORM }); await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function deleteAff(id: string) {
    if (!confirm("Delete this affiliate? This cannot be undone.")) return;
    await fetch(`/api/affiliates/${id}`, { method: "DELETE" });
    toast({ title: "Deleted" });
    setDetail(null); await load();
  }

  const filtered = affs.filter(a =>
    (statusF === "all" || a.status === statusF) &&
    (a.name.toLowerCase().includes(search.toLowerCase()) || a.email.toLowerCase().includes(search.toLowerCase()) || a.referralCode.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-4 mt-4">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex gap-2 flex-1 min-w-0">
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8 h-8 text-xs" placeholder="Search name, email, code…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={statusF} onValueChange={setStatusF}>
            <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} /></Button>
          <Button size="sm" className="bg-[#1e3a5f] text-white" onClick={() => setShowAdd(true)}>
            <UserPlus size={13} className="mr-1" /> Add Affiliate
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No affiliates found</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(a => (
            <Card key={a.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold truncate">{a.name}</p>
                    <Badge className={`${STATUS_COLORS[a.status]} border-0 text-[10px] capitalize`}>{a.status}</Badge>
                    <Badge className={`${LEVEL_COLORS[a.level]} border-0 text-[10px] capitalize`}>{a.level}</Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <p className="text-[11px] text-muted-foreground truncate">{a.email}</p>
                    <code className="text-[11px] bg-gray-100 px-1.5 rounded font-mono flex items-center gap-1">
                      {a.referralCode}
                      <Copy size={10} className="cursor-pointer hover:text-blue-600" onClick={() => { navigator.clipboard.writeText(a.referralCode); toast({ title: "Copied!" }); }} />
                    </code>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {a.totalReferrals} referrals · {a.totalConversions} conversions · {fmt(a.totalEarnings)} earned
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  {a.status === "pending" && <>
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-green-700 border-green-200 hover:bg-green-50" onClick={() => setStatus(a.id, "approved")}>
                      <CheckCircle size={12} className="mr-1" />Approve
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-red-600 border-red-200 hover:bg-red-50" onClick={() => setStatus(a.id, "rejected")}>
                      <XCircle size={12} className="mr-1" />Reject
                    </Button>
                  </>}
                  {a.status === "approved" && (
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-amber-600 border-amber-200" onClick={() => setStatus(a.id, "suspended")}>Suspend</Button>
                  )}
                  {a.status === "suspended" && (
                    <Button size="sm" variant="outline" className="h-7 text-[11px] text-green-700 border-green-200" onClick={() => setStatus(a.id, "approved")}>Reinstate</Button>
                  )}
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => openDetail(a.id)}><Eye size={12} /></Button>
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-red-500 border-red-200" onClick={() => deleteAff(a.id)}><Trash2 size={12} /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Affiliate</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {[
              { key: "name",    label: "Full Name *",    type: "text" },
              { key: "email",   label: "Email *",        type: "email" },
              { key: "phone",   label: "Phone",          type: "text" },
              { key: "cnic",    label: "CNIC (optional)",type: "text" },
            ].map(({ key, label, type }) => (
              <div key={key} className="space-y-1">
                <Label className="text-xs">{label}</Label>
                <Input type={type} className="h-8 text-sm" value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
              </div>
            ))}
            <div className="space-y-1">
              <Label className="text-xs">Payment Method</Label>
              <Select value={form.paymentMethod} onValueChange={v => setForm(f => ({ ...f, paymentMethod: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">Bank Transfer</SelectItem>
                  <SelectItem value="easypaisa">Easypaisa</SelectItem>
                  <SelectItem value="jazzcash">JazzCash</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Account / Payment Details</Label>
              <Input className="h-8 text-sm" placeholder="Account no / phone number" value={form.paymentDetails} onChange={e => setForm(f => ({ ...f, paymentDetails: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input className="h-8 text-sm" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button className="bg-[#1e3a5f] text-white" onClick={saveNew} disabled={saving}>{saving ? "Saving…" : "Add Affiliate"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={() => setDetail(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Affiliate Detail</DialogTitle></DialogHeader>
          {detailLoading ? <Skeleton className="h-40" /> : detail && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground text-xs">Name</span><p className="font-medium">{detail.name}</p></div>
                <div><span className="text-muted-foreground text-xs">Email</span><p className="font-medium">{detail.email}</p></div>
                <div><span className="text-muted-foreground text-xs">Phone</span><p>{detail.phone ?? "—"}</p></div>
                <div><span className="text-muted-foreground text-xs">CNIC</span><p>{detail.cnic ?? "—"}</p></div>
                <div><span className="text-muted-foreground text-xs">Referral Code</span>
                  <code className="bg-gray-100 px-2 py-0.5 rounded text-xs font-mono flex items-center gap-1 w-fit">
                    {detail.referralCode}
                    <Copy size={10} className="cursor-pointer" onClick={() => { navigator.clipboard.writeText(detail.referralCode); toast({ title: "Copied!" }); }} />
                  </code>
                </div>
                <div><span className="text-muted-foreground text-xs">Level</span>
                  <Badge className={`${LEVEL_COLORS[detail.level]} border-0 text-[10px] capitalize mt-0.5`}>{detail.level}</Badge>
                </div>
                <div><span className="text-muted-foreground text-xs">Payment Method</span><p className="capitalize">{detail.paymentMethod ?? "—"}</p></div>
                <div><span className="text-muted-foreground text-xs">Payment Details</span><p>{detail.paymentDetails ?? "—"}</p></div>
                <div><span className="text-muted-foreground text-xs">Total Referrals</span><p className="font-semibold">{detail.totalReferrals}</p></div>
                <div><span className="text-muted-foreground text-xs">Conversions</span><p className="font-semibold">{detail.totalConversions}</p></div>
                <div><span className="text-muted-foreground text-xs">Total Earned</span><p className="font-semibold text-emerald-700">{fmt(detail.totalEarnings ?? 0)}</p></div>
                <div><span className="text-muted-foreground text-xs">Pending Payouts</span><p className="font-semibold text-orange-600">{fmt(detail.pendingPayouts ?? 0)}</p></div>
              </div>
              {detail.notes && <p className="text-xs text-muted-foreground border rounded p-2">{detail.notes}</p>}
              <div>
                <p className="text-xs font-semibold mb-1">Recent Clicks ({(detail.clicks ?? []).length})</p>
                {(detail.clicks ?? []).slice(0, 5).map((c: any) => (
                  <p key={c.id} className="text-[11px] text-muted-foreground">{new Date(c.createdAt).toLocaleString()} — {c.ipAddress ?? "unknown IP"}</p>
                ))}
              </div>
              <div>
                <p className="text-xs font-semibold mb-1">Commissions ({(detail.commissions ?? []).length})</p>
                {(detail.commissions ?? []).slice(0, 5).map((c: any) => (
                  <div key={c.id} className="flex justify-between text-[11px] border-b py-1">
                    <span className="capitalize">{c.referenceType} · {c.referenceLabel ?? "—"}</span>
                    <span className="font-semibold text-emerald-700">+{fmt(c.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
