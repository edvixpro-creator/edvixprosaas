import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, DollarSign, TrendingUp, CreditCard, Clock, CheckCircle,
  Award, ArrowRight, RefreshCw, UserPlus, Share2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + Math.round(n).toLocaleString("en-PK");

const LEVEL_COLORS: Record<string, string> = {
  bronze: "bg-amber-100 text-amber-700",
  silver: "bg-gray-100 text-gray-600",
  gold: "bg-yellow-100 text-yellow-700",
  platinum: "bg-purple-100 text-purple-700",
};

function StatCard({ icon: Icon, label, value, sub, color = "text-[#1e3a5f]", bg = "bg-blue-50" }: any) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`${bg} p-2.5 rounded-lg`}><Icon size={20} className={color} /></div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={`text-xl font-bold ${color}`}>{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function OverviewTab({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { toast } = useToast();
  const [data, setData]       = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/affiliates/dashboard", { cache: "no-store" });
      setData(await r.json());
    } catch { toast({ title: "Failed to load dashboard", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="space-y-4 mt-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );

  return (
    <div className="space-y-6 mt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#1e3a5f]">Affiliate Program Overview</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} className="mr-1" />Refresh</Button>
          <Button size="sm" className="bg-[#1e3a5f] text-white" onClick={() => onNavigate("affiliates")}>
            <UserPlus size={13} className="mr-1" /> Add Affiliate
          </Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Users}       label="Total Affiliates"   value={data?.total ?? 0}                sub="All registered"        color="text-[#1e3a5f]"  bg="bg-blue-50" />
        <StatCard icon={CheckCircle} label="Active Affiliates"  value={data?.active ?? 0}               sub="Approved & earning"    color="text-green-600"  bg="bg-green-50" />
        <StatCard icon={Clock}       label="Pending Approval"   value={data?.pending ?? 0}              sub="Awaiting review"       color="text-amber-600"  bg="bg-amber-50" />
        <StatCard icon={TrendingUp}  label="Conversion Rate"    value={`${data?.convRate ?? 0}%`}       sub="Clicks → Conversions"  color="text-purple-600" bg="bg-purple-50" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={DollarSign}  label="Total Earnings Paid" value={fmt(data?.totalEarnings ?? 0)}  sub="To affiliates"         color="text-emerald-600" bg="bg-emerald-50" />
        <StatCard icon={Clock}       label="Pending Commissions" value={fmt(data?.pendingComms ?? 0)}   sub="Awaiting approval"     color="text-orange-600"  bg="bg-orange-50" />
        <StatCard icon={CreditCard}  label="Pending Payouts"     value={fmt(data?.pendingPayouts ?? 0)} sub="Payout requests"       color="text-red-600"     bg="bg-red-50" />
        <StatCard icon={Award}       label="Total Paid Out"      value={fmt(data?.paidOut ?? 0)}        sub="Processed payments"    color="text-blue-600"    bg="bg-blue-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top affiliates */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Award size={14} className="text-yellow-500" /> Top Performers</span>
              <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => onNavigate("affiliates")}>
                View all <ArrowRight size={12} className="ml-1" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 space-y-2">
            {(data?.topAffs ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No affiliates yet</p>
            ) : (data?.topAffs ?? []).map((a: any, i: number) => (
              <div key={a.id} className="flex items-center gap-2 p-2 rounded-lg border bg-yellow-50/20">
                <span className="text-sm font-bold text-yellow-600 w-5 text-center">{i+1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{a.name}</p>
                  <p className="text-[11px] text-muted-foreground">{a.referrals} referrals · {a.conversions} conversions</p>
                </div>
                <div className="text-right shrink-0">
                  <Badge className={`${LEVEL_COLORS[a.level] ?? "bg-gray-100"} border-0 text-[10px] capitalize`}>{a.level}</Badge>
                  <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">{fmt(a.earnings)}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent commissions */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center justify-between">
              <span className="flex items-center gap-1.5"><DollarSign size={14} /> Recent Commissions</span>
              <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => onNavigate("commissions")}>
                View all <ArrowRight size={12} className="ml-1" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 space-y-1.5">
            {(data?.recentComms ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No commissions yet</p>
            ) : (data?.recentComms ?? []).map((c: any) => (
              <div key={c.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{c.affiliateName}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">{c.referenceType} · {c.referenceLabel ?? c.referenceId ?? "—"}</p>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <p className="text-xs font-semibold text-emerald-700">+{fmt(c.amount)}</p>
                  <Badge variant="outline" className={`text-[10px] capitalize ${c.status === "paid" ? "text-green-700 border-green-200" : c.status === "approved" ? "text-blue-700 border-blue-200" : "text-amber-700 border-amber-200"}`}>
                    {c.status}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Approve Pending",  sub: `${data?.pending ?? 0} waiting`,    tab: "affiliates",  color: "border-amber-200 bg-amber-50", icon: Clock },
          { label: "Review Payouts",   sub: `${data?.pendingPayouts > 0 ? fmt(data.pendingPayouts) : "None"} pending`, tab: "payouts", color: "border-red-200 bg-red-50", icon: CreditCard },
          { label: "Add Commission",   sub: "Manual entry",                      tab: "commissions", color: "border-green-200 bg-green-50", icon: DollarSign },
          { label: "View Reports",     sub: "Analytics & trends",               tab: "reports",     color: "border-purple-200 bg-purple-50", icon: TrendingUp },
        ].map(({ label, sub, tab, color, icon: Icon }) => (
          <Card key={label} className={`cursor-pointer hover:shadow-md transition-shadow border ${color}`} onClick={() => onNavigate(tab)}>
            <CardContent className="p-4 flex items-center gap-3">
              <Icon size={18} className="text-gray-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold">{label}</p>
                <p className="text-[11px] text-muted-foreground">{sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Referral link share box */}
      <Card className="border-blue-200 bg-blue-50/30">
        <CardContent className="p-4 flex items-start gap-3">
          <Share2 size={18} className="text-blue-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-[#1e3a5f]">Referral Link Format</p>
            <p className="text-xs text-muted-foreground mt-1">
              Share this format with affiliates — replace <code className="bg-blue-100 px-1 rounded">CODE</code> with their referral code:
            </p>
            <code className="block mt-2 text-xs bg-white border border-blue-200 rounded p-2 text-blue-800 font-mono">
              {window.location.origin}/affiliate-register?ref=CODE
            </code>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
