import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Share2, CheckCircle2, Copy, Users, DollarSign, TrendingUp, Award } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const EMPTY = { name: "", email: "", phone: "", cnic: "", paymentMethod: "bank", paymentDetails: "" };

export default function AffiliateRegisterPage() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const search = useSearch();
  const refCode = new URLSearchParams(search).get("ref") ?? "";

  const [form, setForm]       = useState({ ...EMPTY });
  const [saving, setSaving]   = useState(false);
  const [result, setResult]   = useState<{ referralCode: string; status: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email) { toast({ title: "Name and email required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/affiliate/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await r.json();
      if (!r.ok) { toast({ title: json.error || "Registration failed", variant: "destructive" }); return; }
      setResult(json);
    } catch { toast({ title: "Registration failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  if (result) return (
    <div className="min-h-screen bg-gradient-to-br from-[#1e3a5f] to-[#2563eb] flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-8 text-center">
          <CheckCircle2 size={48} className="mx-auto text-green-500 mb-4" />
          <h2 className="text-2xl font-bold text-[#1e3a5f] mb-2">Registration Submitted!</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Your affiliate application is <strong>pending review</strong>. You'll be notified once approved.
          </p>
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <p className="text-xs text-muted-foreground mb-1">Your Referral Code</p>
            <div className="flex items-center justify-center gap-2">
              <code className="text-2xl font-mono font-bold text-[#1e3a5f]">{result.referralCode}</code>
              <button onClick={() => { navigator.clipboard.writeText(result.referralCode); toast({ title: "Copied!" }); }}>
                <Copy size={16} className="text-muted-foreground hover:text-[#1e3a5f]" />
              </button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Share this code with schools or students. You'll earn commissions on every successful conversion.
          </p>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1e3a5f] to-[#2563eb] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: benefits */}
        <div className="text-white space-y-6 py-4 hidden lg:block">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl"><Share2 size={24} /></div>
            <div>
              <h1 className="text-2xl font-bold">Join our Affiliate Program</h1>
              <p className="text-blue-200 text-sm">Earn commissions by referring schools and students</p>
            </div>
          </div>
          <div className="space-y-4">
            {[
              { icon: DollarSign, title: "Earn Real Money",     desc: "PKR 500–1,000 per successful referral. No limits." },
              { icon: TrendingUp, title: "Track Performance",  desc: "Real-time dashboard showing clicks, conversions, earnings." },
              { icon: Award,      title: "Level Up",           desc: "Bronze → Silver → Gold → Platinum. Better rewards as you grow." },
              { icon: Users,      title: "Multiple Channels",  desc: "Refer schools, students, or fee payments. All count." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="bg-white/20 p-2 rounded-lg shrink-0"><Icon size={16} /></div>
                <div>
                  <p className="font-semibold text-sm">{title}</p>
                  <p className="text-blue-200 text-xs">{desc}</p>
                </div>
              </div>
            ))}
          </div>
          {refCode && (
            <div className="bg-white/10 rounded-xl p-4">
              <p className="text-xs text-blue-200">You were referred by:</p>
              <code className="text-lg font-mono font-bold">{refCode}</code>
            </div>
          )}
        </div>

        {/* Right: form */}
        <Card>
          <CardHeader className="pb-0 pt-6 px-6">
            <div className="flex items-center gap-2 mb-1 lg:hidden">
              <Share2 size={20} className="text-[#1e3a5f]" />
              <span className="font-bold text-[#1e3a5f]">Affiliate Registration</span>
            </div>
            <CardTitle className="text-lg hidden lg:block">Affiliate Registration</CardTitle>
            <p className="text-xs text-muted-foreground">Fill in your details to join the program</p>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1">
                <Label className="text-xs">Full Name *</Label>
                <Input className="h-9" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your full name" required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email Address *</Label>
                <Input type="email" className="h-9" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Phone</Label>
                  <Input className="h-9" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="03XX-XXXXXXX" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">CNIC (optional)</Label>
                  <Input className="h-9" value={form.cnic} onChange={e => setForm(f => ({ ...f, cnic: e.target.value }))} placeholder="XXXXX-XXXXXXX-X" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment Method</Label>
                <Select value={form.paymentMethod} onValueChange={v => setForm(f => ({ ...f, paymentMethod: v }))}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                    <SelectItem value="easypaisa">Easypaisa</SelectItem>
                    <SelectItem value="jazzcash">JazzCash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Account / Phone Number for Payout</Label>
                <Input className="h-9" value={form.paymentDetails} onChange={e => setForm(f => ({ ...f, paymentDetails: e.target.value }))} placeholder="Account no / 03XX-XXXXXXX" />
              </div>

              <Button type="submit" className="w-full bg-[#1e3a5f] text-white mt-2 h-10" disabled={saving}>
                {saving ? "Submitting…" : "Submit Application"}
              </Button>
              <p className="text-[11px] text-muted-foreground text-center">
                Your application will be reviewed by our team. You'll be notified via email upon approval.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
