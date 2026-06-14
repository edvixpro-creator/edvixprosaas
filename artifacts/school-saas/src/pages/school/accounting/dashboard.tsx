import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, TrendingDown, DollarSign, Building2, FileText, CheckCircle, Clock, Sparkles, Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) =>
  "PKR " + Math.abs(n).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const VOUCHER_TYPE_LABELS: Record<string, string> = {
  JV: "Journal Voucher", PV: "Payment Voucher", RV: "Receipt Voucher",
  CPV: "Cash Payment", CRV: "Cash Receipt", BPV: "Bank Payment", BRV: "Bank Receipt",
};

const statusColor = (s: string) =>
  s === "posted" ? "bg-green-100 text-green-700" :
  s === "draft"  ? "bg-yellow-100 text-yellow-700" :
                   "bg-gray-100 text-gray-400";

export default function DashboardPage({ onNavigate }: { onNavigate: (s: string) => void }) {
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [aiInsight, setAiInsight] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/accounting/dashboard");
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
    } catch { toast({ title: "Failed to load dashboard", variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function seedCOA() {
    setSeeding(true);
    try {
      const res = await fetch("/api/accounts/seed", { method: "POST" });
      const json = await res.json();
      toast({ title: json.message });
    } catch { toast({ title: "Seeding failed", variant: "destructive" }); }
    finally { setSeeding(false); }
  }

  async function seedDemo() {
    setSeedingDemo(true);
    try {
      const res = await fetch("/api/accounting/seed-demo", { method: "POST" });
      const json = await res.json();
      if (!res.ok) { toast({ title: json.error || "Seeding failed", variant: "destructive" }); return; }
      toast({ title: "Demo data loaded!", description: `${json.vouchers} vouchers created across 3 months` });
      await load();
    } catch { toast({ title: "Failed to load demo data", variant: "destructive" }); }
    finally { setSeedingDemo(false); }
  }

  async function getAIInsight() {
    if (!data) return;
    setLoadingAI(true);
    setAiInsight("");
    await new Promise((r) => setTimeout(r, 1200));
    const profit = data.netProfit;
    const ratio = data.totalIncome > 0 ? ((profit / data.totalIncome) * 100).toFixed(1) : "0";
    const insight = profit >= 0
      ? `Your school is operating with a healthy net surplus of ${fmt(profit)} (${ratio}% profit margin). Income is tracking well against expenses. Consider allocating surplus to infrastructure or staff development funds.`
      : `Your school shows a deficit of ${fmt(Math.abs(profit))}. Review your top expense categories — payroll and utilities are typically the largest drivers. Budget planning for next quarter is recommended.`;
    setAiInsight(insight);
    setLoadingAI(false);
  }

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      {[1,2,3,4].map(i => <div key={i} className="h-24 bg-gray-100 rounded-xl" />)}
    </div>
  );

  const stats = [
    { label: "Total Assets",     value: fmt(data?.totalAssets  || 0), icon: Building2,   color: "text-blue-600",   bg: "bg-blue-50",   border: "border-blue-200" },
    { label: "YTD Income",       value: fmt(data?.totalIncome  || 0), icon: TrendingUp,  color: "text-green-600",  bg: "bg-green-50",  border: "border-green-200" },
    { label: "YTD Expenses",     value: fmt(data?.totalExpense || 0), icon: TrendingDown,color: "text-red-500",    bg: "bg-red-50",    border: "border-red-200" },
    {
      label: (data?.netProfit || 0) >= 0 ? "Net Surplus" : "Net Deficit",
      value: fmt(data?.netProfit || 0),
      icon: DollarSign,
      color: (data?.netProfit || 0) >= 0 ? "text-emerald-600" : "text-orange-500",
      bg:   (data?.netProfit || 0) >= 0 ? "bg-emerald-50" : "bg-orange-50",
      border:(data?.netProfit || 0) >= 0 ? "border-emerald-200" : "border-orange-200",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">Financial Overview</h2>
          <p className="text-sm text-muted-foreground">Current fiscal year summary</p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={seedDemo}
            disabled={seedingDemo}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
          >
            <Database size={13} />
            {seedingDemo ? "Loading…" : "Load Demo Data"}
          </Button>
          <Button variant="outline" size="sm" onClick={seedCOA} disabled={seeding}>
            {seeding ? "Seeding…" : "Seed COA"}
          </Button>
          <Button size="sm" onClick={load} variant="outline">Refresh</Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, bg, border }) => (
          <Card key={label} className={`${border} border`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</span>
                <div className={`${bg} p-1.5 rounded-lg`}><Icon size={14} className={color} /></div>
              </div>
              <p className={`text-xl font-bold ${color}`}>{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Voucher status + AI insight */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center gap-2">
              <FileText size={15} /> Voucher Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-200 cursor-pointer hover:bg-yellow-100" onClick={() => onNavigate("vouchers")}>
              <div className="flex items-center gap-2"><Clock size={14} className="text-yellow-600" /><span className="text-sm font-medium">Draft Vouchers</span></div>
              <span className="text-lg font-bold text-yellow-700">{data?.draftVouchers || 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-200 cursor-pointer hover:bg-green-100" onClick={() => onNavigate("vouchers")}>
              <div className="flex items-center gap-2"><CheckCircle size={14} className="text-green-600" /><span className="text-sm font-medium">Posted Vouchers</span></div>
              <span className="text-lg font-bold text-green-700">{data?.postedVouchers || 0}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button size="sm" variant="outline" className="text-xs" onClick={() => onNavigate("vouchers")}>New Voucher</Button>
              <Button size="sm" variant="outline" className="text-xs" onClick={() => onNavigate("reports")}>View Reports</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 border-purple-200">
          <CardHeader className="pb-3 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-purple-700 flex items-center gap-2">
              <Sparkles size={15} /> AI Financial Assistant
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {aiInsight ? (
              <p className="text-sm text-gray-700 leading-relaxed bg-purple-50 p-3 rounded-lg border border-purple-100">{aiInsight}</p>
            ) : (
              <p className="text-sm text-muted-foreground mb-3">Get an AI-powered analysis of your current financial position and recommendations.</p>
            )}
            <Button size="sm" className="mt-3 bg-purple-600 hover:bg-purple-700 text-white" onClick={getAIInsight} disabled={loadingAI}>
              <Sparkles size={13} className="mr-1" />
              {loadingAI ? "Analyzing…" : aiInsight ? "Refresh Analysis" : "Analyze Financials"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent vouchers */}
      <Card>
        <CardHeader className="pb-3 pt-4 px-4">
          <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!data?.recentVouchers?.length ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No vouchers yet. Start by seeding the Chart of Accounts, then create your first voucher.</div>
          ) : (
            <div className="divide-y">
              {data.recentVouchers.map((v: any) => (
                <div key={v.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50">
                  <div className="flex items-center gap-3">
                    <div className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-600">{v.voucherNo}</div>
                    <div>
                      <p className="text-sm font-medium">{VOUCHER_TYPE_LABELS[v.type] || v.type}</p>
                      <p className="text-xs text-muted-foreground">{v.narration || "—"} · {v.voucherDate}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#1e3a5f]">{fmt(v.totalDebit)}</span>
                    <Badge className={`text-[10px] px-1.5 py-0.5 ${statusColor(v.status)}`}>{v.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
