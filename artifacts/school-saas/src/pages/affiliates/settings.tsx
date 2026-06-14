import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Edit2, Settings2, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const TYPE_LABELS: Record<string, string> = {
  subscription: "Subscription Purchase",
  admission:    "Student Admission",
  fee:          "Fee Payment",
};

const EMPTY_FORM = { type: "subscription", commissionType: "fixed", amount: "500", description: "" };

export default function SettingsTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const [rules, setRules]     = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm]       = useState({ ...EMPTY_FORM });
  const [saving, setSaving]   = useState(false);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/commission-rules", { cache: "no-store" });
      if (!r.ok) { toast({ title: "Failed to load rules", variant: "destructive" }); return; }
      const data = await r.json();
      setRules(Array.isArray(data) ? data : []);
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function save() {
    if (!form.type || !form.amount) { toast({ title: "Type and amount required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      if (editing) {
        await fetch(`/api/commission-rules/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, amount: Number(form.amount) }) });
        toast({ title: "Rule updated" });
      } else {
        await fetch("/api/commission-rules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, amount: Number(form.amount) }) });
        toast({ title: "Rule created" });
      }
      setShowAdd(false); setEditing(null); setForm({ ...EMPTY_FORM }); await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function toggleActive(rule: any) {
    await fetch(`/api/commission-rules/${rule.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !rule.isActive }) });
    await load();
  }

  async function del(id: string) {
    if (!confirm("Delete this commission rule?")) return;
    await fetch(`/api/commission-rules/${id}`, { method: "DELETE" });
    toast({ title: "Rule deleted" });
    await load();
  }

  function openEdit(rule: any) {
    setEditing(rule);
    setForm({ type: rule.type, commissionType: rule.commissionType, amount: String(rule.amount), description: rule.description ?? "" });
    setShowAdd(true);
  }

  async function seedDefaults() {
    const defaults = [
      { type: "subscription", commissionType: "fixed",      amount: 1000, description: "Fixed commission per new school subscription" },
      { type: "admission",    commissionType: "fixed",      amount: 500,  description: "Fixed commission per student admission" },
      { type: "fee",          commissionType: "percentage", amount: 5,    description: "5% commission on fee payment" },
    ];
    for (const r of defaults) {
      await fetch("/api/commission-rules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) }).catch(() => {});
    }
    toast({ title: "Default rules seeded!" });
    await load();
  }

  return (
    <div className="space-y-6 mt-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#1e3a5f]">Commission Rules</h2>
          <p className="text-sm text-muted-foreground">Define how affiliates earn on each conversion type</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} /></Button>
          {rules.length === 0 && (
            <Button size="sm" variant="outline" className="text-teal-700 border-teal-200" onClick={seedDefaults}>
              <Settings2 size={13} className="mr-1" /> Seed Defaults
            </Button>
          )}
          <Button size="sm" className="bg-[#1e3a5f] text-white" onClick={() => { setEditing(null); setForm({ ...EMPTY_FORM }); setShowAdd(true); }}>
            <Plus size={13} className="mr-1" /> Add Rule
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : rules.length === 0 ? (
        <Card className="border-dashed border-2">
          <CardContent className="py-12 text-center">
            <Settings2 size={28} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm font-medium text-gray-500">No commission rules yet</p>
            <p className="text-xs text-muted-foreground mt-1">Click "Seed Defaults" to add standard rules, or add custom ones manually.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rules.map(rule => (
            <Card key={rule.id} className={`${!rule.isActive ? "opacity-60" : ""}`}>
              <CardContent className="p-4 flex items-center gap-4">
                <Switch checked={rule.isActive} onCheckedChange={() => toggleActive(rule)} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{TYPE_LABELS[rule.type] ?? rule.type}</p>
                    <Badge variant="outline" className="text-[10px] capitalize">{rule.commissionType}</Badge>
                    {!rule.isActive && <Badge variant="outline" className="text-[10px] text-gray-500">Inactive</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{rule.description ?? "—"}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-base font-bold text-[#1e3a5f]">
                    {rule.commissionType === "percentage" ? `${rule.amount}%` : `PKR ${rule.amount.toLocaleString()}`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">per {rule.type}</p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => openEdit(rule)}><Edit2 size={12} /></Button>
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-red-500 border-red-200" onClick={() => del(rule.id)}><Trash2 size={12} /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Level thresholds info */}
      <Card className="border-blue-100 bg-blue-50/40">
        <CardHeader className="pb-0 pt-4 px-4"><CardTitle className="text-sm font-semibold text-[#1e3a5f]">Affiliate Level Thresholds</CardTitle></CardHeader>
        <CardContent className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { level: "Bronze",   req: "0–19 referrals or < PKR 10,000",    color: "bg-amber-100 text-amber-700" },
            { level: "Silver",   req: "20–49 referrals or PKR 10,000+",     color: "bg-gray-100 text-gray-600" },
            { level: "Gold",     req: "50–99 referrals or PKR 50,000+",     color: "bg-yellow-100 text-yellow-700" },
            { level: "Platinum", req: "100+ referrals or PKR 100,000+",     color: "bg-purple-100 text-purple-700" },
          ].map(({ level, req, color }) => (
            <div key={level} className={`rounded-lg p-3 ${color}`}>
              <p className="text-xs font-bold">{level}</p>
              <p className="text-[11px] mt-0.5">{req}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Minimum payout info */}
      <Card className="border-green-100 bg-green-50/30">
        <CardContent className="p-4 flex items-center gap-3">
          <Settings2 size={18} className="text-green-600" />
          <div>
            <p className="text-sm font-semibold text-[#1e3a5f]">Minimum Payout Threshold</p>
            <p className="text-xs text-muted-foreground">PKR 2,000 minimum balance required before an affiliate can request a payout. Adjust this in your affiliate agreement.</p>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showAdd} onOpenChange={open => { setShowAdd(open); if (!open) setEditing(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Rule" : "Add Commission Rule"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Event Type *</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="subscription">Subscription Purchase</SelectItem>
                  <SelectItem value="admission">Student Admission</SelectItem>
                  <SelectItem value="fee">Fee Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Commission Type</Label>
                <Select value={form.commissionType} onValueChange={v => setForm(f => ({ ...f, commissionType: v }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed Amount</SelectItem>
                    <SelectItem value="percentage">Percentage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{form.commissionType === "percentage" ? "Rate (%)" : "Amount (PKR)"} *</Label>
                <Input type="number" className="h-8 text-sm" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Input className="h-8 text-sm" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAdd(false); setEditing(null); }}>Cancel</Button>
            <Button className="bg-[#1e3a5f] text-white" onClick={save} disabled={saving}>{saving ? "Saving…" : editing ? "Update" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
