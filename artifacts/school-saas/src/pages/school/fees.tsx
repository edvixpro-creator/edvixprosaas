import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListFeeInvoices,
  useListDefaulters,
  useGetFeeCollectionReport,
  useListFeeHeads,
  useListFeeReceipts,
  useListFeeAdvancePayments,
  getGetFeeCollectionReportQueryKey,
  getListFeeInvoicesQueryKey,
  getListDefaultersQueryKey,
  getListFeeHeadsQueryKey,
  getListFeeAdvancePaymentsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Settings, TrendingUp, TrendingDown, CircleDollarSign,
  Receipt, RotateCcw, Wallet, Sparkles, ClipboardList, AlertTriangle,
  Tag, BarChart2, Bot, MessageSquare, Bell, BookOpen, User, Zap,
  CreditCard, Shield, FileText, Activity, Hash, Users, PiggyBank,
  ChevronRight, Building2, Package, Banknote, Award, Calendar, Loader2, Database,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

const TODAY = new Date().toISOString().slice(0, 10);
const MONTH_START = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  .toISOString()
  .slice(0, 10);

const MODULES = [
  {
    group: "Setup & Configuration",
    color: "border-blue-200",
    items: [
      { title: "Fee Heads",           href: "/fees/fee-heads",        icon: Package,        color: "bg-blue-50 text-blue-700 border border-blue-200" },
      { title: "Fee Structures",      href: "/fees/structures",       icon: Settings,       color: "bg-slate-50 text-slate-700 border border-slate-200" },
      { title: "Student Fee Plans",   href: "/fees/plans",            icon: BookOpen,       color: "bg-indigo-50 text-indigo-700 border border-indigo-200" },
      { title: "Fee Generation",      href: "/fees/generate",         icon: Zap,            color: "bg-yellow-50 text-yellow-700 border border-yellow-200" },
    ],
  },
  {
    group: "Collection",
    color: "border-emerald-200",
    items: [
      { title: "Challan Management",  href: "/fees/challan",          icon: FileText,       color: "bg-orange-50 text-orange-700 border border-orange-200" },
      { title: "Receipt Management",  href: "/fees/receipts",         icon: Receipt,        color: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
      { title: "Advance Collection",  href: "/fees/advance",          icon: Wallet,         color: "bg-purple-50 text-purple-700 border border-purple-200" },
      { title: "Online Payments",     href: "/fees/online-payments",  icon: CreditCard,     color: "bg-cyan-50 text-cyan-700 border border-cyan-200" },
    ],
  },
  {
    group: "Management",
    color: "border-amber-200",
    items: [
      { title: "Family-wise Fees",    href: "/fees/family",           icon: Users,          color: "bg-indigo-50 text-indigo-700 border border-indigo-200" },
      { title: "Security Deposits",   href: "/fees/security-deposits",icon: PiggyBank,      color: "bg-amber-50 text-amber-700 border border-amber-200" },
      { title: "Concessions",         href: "/fees/concessions",      icon: Tag,            color: "bg-pink-50 text-pink-700 border border-pink-200" },
      { title: "Fine Management",     href: "/fees/fines",            icon: AlertTriangle,  color: "bg-rose-50 text-rose-700 border border-rose-200" },
      { title: "Defaulters",          href: "/fees/defaulters",       icon: Shield,         color: "bg-red-50 text-red-700 border border-red-200" },
      { title: "Refunds",             href: "/fees/refunds",          icon: RotateCcw,      color: "bg-orange-50 text-orange-600 border border-orange-200" },
    ],
  },
  {
    group: "Reports",
    color: "border-violet-200",
    items: [
      { title: "Collection Reports",  href: "/fees/collection-reports", icon: BarChart2,    color: "bg-blue-50 text-blue-700 border border-blue-200" },
      { title: "Outstanding Reports", href: "/fees/outstanding",       icon: TrendingDown,   color: "bg-red-50 text-red-700 border border-red-200" },
      { title: "Student Fee Profiles",href: "/fees/student-profiles",  icon: User,           color: "bg-indigo-50 text-indigo-700 border border-indigo-200" },
      { title: "Audit Logs",          href: "/fees/audit",             icon: ClipboardList,  color: "bg-slate-50 text-slate-700 border border-slate-200" },
    ],
  },
  {
    group: "Notifications & AI",
    color: "border-rose-200",
    items: [
      { title: "Notifications",       href: "/fees/notifications",    icon: Bell,           color: "bg-sky-50 text-sky-700 border border-sky-200" },
      { title: "AI Fee Reminders",    href: "/fees/ai-reminders",     icon: Sparkles,       color: "bg-violet-50 text-violet-700 border border-violet-200" },
      { title: "AI Defaulter Follow-up", href: "/fees/ai-followup",  icon: Bot,            color: "bg-rose-50 text-rose-700 border border-rose-200" },
      { title: "Challan Settings",    href: "/fees/challan-settings", icon: Settings,       color: "bg-gray-50 text-gray-700 border border-gray-200" },
    ],
  },
];

const PIE_COLORS = ["#10b981", "#f59e0b", "#ef4444", "#6366f1"];

export default function FeesPage() {
  const qc = useQueryClient();
  const [seeding, setSeeding] = useState(false);

  async function handleSeedDemo() {
    setSeeding(true);
    try {
      const res = await fetch("/api/fees/seed-demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to seed");
      toast({ title: "Demo data seeded!", description: data.message ?? `${data.invoices ?? 0} invoices created.` });
      await Promise.all([
        qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() }),
        qc.invalidateQueries({ queryKey: getListDefaultersQueryKey() }),
        qc.invalidateQueries({ queryKey: getListFeeHeadsQueryKey() }),
        qc.invalidateQueries({ queryKey: getListFeeAdvancePaymentsQueryKey() }),
        qc.invalidateQueries({ queryKey: getGetFeeCollectionReportQueryKey({ from: MONTH_START, to: TODAY }) }),
      ]);
    } catch (err: any) {
      toast({ title: "Seed failed", description: err.message, variant: "destructive" });
    } finally {
      setSeeding(false);
    }
  }

  const { data: invoices = [], isLoading: loadingInvoices } = useListFeeInvoices({});
  const { data: defaulters = [] } = useListDefaulters({});
  const { data: report } = useGetFeeCollectionReport(
    { from: MONTH_START, to: TODAY },
    { query: { queryKey: getGetFeeCollectionReportQueryKey({ from: MONTH_START, to: TODAY }) } }
  );
  const { data: feeHeads = [] } = useListFeeHeads({});
  const { data: advance = [] } = useListFeeAdvancePayments({});

  const stats = useMemo(() => {
    let totalAmount = 0, totalPaid = 0, todayCollection = 0, fineTotal = 0, concessionTotal = 0;
    let paidCount = 0, unpaidCount = 0, partialCount = 0, overdueCount = 0;

    for (const inv of invoices) {
      const net = (inv.amount ?? 0) + (inv.fineAmount ?? 0) - (inv.concessionAmount ?? 0);
      totalAmount += net;
      totalPaid += inv.amountPaid ?? 0;
      fineTotal += inv.fineAmount ?? 0;
      concessionTotal += inv.concessionAmount ?? 0;
      if (inv.status === "paid") paidCount++;
      else if (inv.status === "partial") partialCount++;
      else if (inv.status === "overdue") overdueCount++;
      else unpaidCount++;
    }

    const todayReceipts = (report as any)?.byMethod ?? [];
    todayCollection = todayReceipts.reduce((s: number, m: any) => s + (m.total ?? 0), 0);

    const advanceBalance = advance.filter((a) => a.status === "available")
      .reduce((s, a) => s + (a.amount - a.adjustedAmount), 0);

    return {
      totalReceivable: totalAmount,
      totalCollected: totalPaid,
      pendingDues: totalAmount - totalPaid,
      overdueAmount: invoices
        .filter((i) => i.status === "overdue")
        .reduce((s, i) => s + ((i.amount ?? 0) - (i.amountPaid ?? 0)), 0),
      todayCollection,
      securityDeposits: advanceBalance,
      concessionTotal,
      fineTotal,
      defaultersCount: defaulters.length,
      collectionRate: totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : 0,
      paidCount, partialCount, unpaidCount, overdueCount,
    };
  }, [invoices, report, advance, defaulters]);

  const monthlyData = useMemo(() => {
    const map: Record<string, { month: string; collected: number; pending: number }> = {};
    for (const inv of invoices) {
      const key = inv.month ?? inv.createdAt?.toString().slice(0, 7) ?? "?";
      if (!map[key]) map[key] = { month: key, collected: 0, pending: 0 };
      map[key].collected += inv.amountPaid ?? 0;
      map[key].pending += Math.max(0, (inv.amount ?? 0) - (inv.amountPaid ?? 0));
    }
    return Object.values(map)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [invoices]);

  const pieData = useMemo(() => [
    { name: "Paid", value: stats.paidCount },
    { name: "Partial", value: stats.partialCount },
    { name: "Unpaid", value: stats.unpaidCount },
    { name: "Overdue", value: stats.overdueCount },
  ].filter((d) => d.value > 0), [stats]);

  const recentInvoices = useMemo(
    () => [...invoices].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8),
    [invoices]
  );

  const activeHeads = feeHeads.filter((h) => h.isActive).length;
  const securityHeads = feeHeads.filter((h) => h.isSecurity).length;

  const KPI_CARDS = [
    { label: "Total Receivable",  value: fmt(stats.totalReceivable),  icon: CircleDollarSign, color: "bg-blue-500",    light: "bg-blue-50 text-blue-700",   change: null },
    { label: "Total Collected",   value: fmt(stats.totalCollected),   icon: TrendingUp,        color: "bg-emerald-500", light: "bg-emerald-50 text-emerald-700", change: `${stats.collectionRate}%` },
    { label: "Today's Collection",value: fmt(stats.todayCollection),  icon: Banknote,          color: "bg-violet-500",  light: "bg-violet-50 text-violet-700",  change: null },
    { label: "Pending Dues",      value: fmt(stats.pendingDues),      icon: AlertTriangle,     color: "bg-amber-500",   light: "bg-amber-50 text-amber-700",    change: null },
    { label: "Overdue Amount",    value: fmt(stats.overdueAmount),    icon: TrendingDown,      color: "bg-red-500",     light: "bg-red-50 text-red-700",        change: `${stats.overdueCount} invoices` },
    { label: "Advance Balance",   value: fmt(stats.securityDeposits), icon: PiggyBank,         color: "bg-cyan-500",    light: "bg-cyan-50 text-cyan-700",      change: null },
    { label: "Concessions Given", value: fmt(stats.concessionTotal),  icon: Award,             color: "bg-pink-500",    light: "bg-pink-50 text-pink-700",      change: null },
    { label: "Defaulters",        value: String(stats.defaultersCount), icon: Users,           color: "bg-orange-500",  light: "bg-orange-50 text-orange-700",  change: "students" },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fee Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Complete fee collection, challan management & financial reporting
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline" size="sm"
            className="gap-1 text-violet-700 border-violet-200 hover:bg-violet-50"
            onClick={handleSeedDemo}
            disabled={seeding}
          >
            {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
            {seeding ? "Seeding…" : "Load Demo Data"}
          </Button>
          <Link href="/fees/challan">
            <Button variant="outline" size="sm" className="gap-1">
              <FileText className="h-4 w-4" /> Challans
            </Button>
          </Link>
          <Link href="/fees/receipts">
            <Button className="gap-1 bg-emerald-600 hover:bg-emerald-700" size="sm">
              <Receipt className="h-4 w-4" /> Collect Fee
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      {loadingInvoices ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {KPI_CARDS.map((k) => (
            <Card key={k.label} className="border shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-500 font-medium truncate">{k.label}</p>
                    <p className="text-lg font-bold text-gray-900 mt-0.5 truncate">{k.value}</p>
                    {k.change && (
                      <p className={`text-xs mt-1 font-medium px-1.5 py-0.5 rounded-full inline-block ${k.light}`}>
                        {k.change}
                      </p>
                    )}
                  </div>
                  <div className={`p-2 rounded-lg ${k.color} ml-2 shrink-0`}>
                    <k.icon className="h-4 w-4 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Collection Trend */}
        <Card className="lg:col-span-2 border shadow-sm">
          <CardHeader className="pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-500" /> Monthly Collection Trend
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={monthlyData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Bar dataKey="collected" fill="#10b981" name="Collected" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="pending" fill="#f59e0b" name="Pending" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Invoice Status Pie */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Hash className="h-4 w-4 text-violet-500" /> Invoice Status
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            {pieData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No invoices yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={2}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Summary Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border shadow-sm">
          <CardHeader className="pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Package className="h-4 w-4 text-blue-500" /> Fee Heads Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Active Fee Heads</span>
              <span className="font-semibold text-gray-900">{activeHeads}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Security Heads</span>
              <span className="font-semibold text-gray-900">{securityHeads}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Refundable Heads</span>
              <span className="font-semibold text-gray-900">{feeHeads.filter((h) => h.isRefundable).length}</span>
            </div>
            <Link href="/fees/fee-heads">
              <Button variant="outline" size="sm" className="w-full mt-2 text-xs gap-1">
                Manage Fee Heads <ChevronRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border shadow-sm">
          <CardHeader className="pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-500" /> Top Defaulters
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {defaulters.length === 0 ? (
              <p className="text-sm text-gray-400 py-2">No defaulters 🎉</p>
            ) : (
              <div className="space-y-1.5">
                {defaulters.slice(0, 4).map((d: any) => (
                  <div key={d.studentId} className="flex justify-between items-center text-xs">
                    <span className="text-gray-700 truncate max-w-[120px]">{d.studentName}</span>
                    <Badge variant="destructive" className="text-xs px-1.5 py-0">
                      {fmt(d.totalDue - d.totalPaid)}
                    </Badge>
                  </div>
                ))}
                {defaulters.length > 4 && (
                  <Link href="/fees/defaulters">
                    <p className="text-xs text-blue-600 mt-1 hover:underline">+{defaulters.length - 4} more</p>
                  </Link>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border shadow-sm">
          <CardHeader className="pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-violet-500" /> Collection Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-2">
            <div>
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Collection Rate</span>
                <span className="font-semibold text-gray-900">{stats.collectionRate}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div
                  className="bg-emerald-500 h-2 rounded-full transition-all"
                  style={{ width: `${stats.collectionRate}%` }}
                />
              </div>
            </div>
            <div className="flex justify-between text-sm mt-2">
              <span className="text-gray-500">Fines Collected</span>
              <span className="font-semibold text-amber-700">{fmt(stats.fineTotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Total Concessions</span>
              <span className="font-semibold text-pink-700">{fmt(stats.concessionTotal)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Module Navigation */}
      {MODULES.map((section) => (
        <div key={section.group}>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
            {section.group}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {section.items.map((mod) => (
              <Link key={mod.href} href={mod.href}>
                <div className={`flex items-center gap-3 p-3.5 rounded-xl cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 ${mod.color}`}>
                  <div className="p-2 bg-white/70 rounded-lg">
                    <mod.icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium leading-tight">{mod.title}</span>
                  <ChevronRight className="h-3.5 w-3.5 ml-auto opacity-60" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}

      {/* Recent Invoices */}
      <Card className="border shadow-sm">
        <CardHeader className="px-4 pt-4 pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <Receipt className="h-4 w-4 text-emerald-500" /> Recent Invoices
          </CardTitle>
          <Link href="/fees/challan">
            <Button variant="ghost" size="sm" className="text-xs gap-1 text-blue-600">
              View All <ChevronRight className="h-3 w-3" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {loadingInvoices ? (
            <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : recentInvoices.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">No invoices yet. Generate fee invoices to get started.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 font-medium text-gray-500">Student</th>
                    <th className="text-left py-2 font-medium text-gray-500">Class</th>
                    <th className="text-left py-2 font-medium text-gray-500">Month</th>
                    <th className="text-right py-2 font-medium text-gray-500">Amount</th>
                    <th className="text-right py-2 font-medium text-gray-500">Paid</th>
                    <th className="text-right py-2 font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentInvoices.map((inv: any) => (
                    <tr key={inv.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="py-2 text-gray-800 font-medium">{inv.studentName ?? "—"}</td>
                      <td className="py-2 text-gray-600">{inv.className ?? "—"}</td>
                      <td className="py-2 text-gray-600">{inv.month ?? "—"}</td>
                      <td className="py-2 text-right text-gray-800">{fmt(inv.amount ?? 0)}</td>
                      <td className="py-2 text-right text-emerald-700">{fmt(inv.amountPaid ?? 0)}</td>
                      <td className="py-2 text-right">
                        <Badge className={
                          inv.status === "paid" ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                          inv.status === "partial" ? "bg-yellow-100 text-yellow-700 border-yellow-200" :
                          inv.status === "overdue" ? "bg-red-200 text-red-800 border-red-300" :
                          "bg-red-100 text-red-700 border-red-200"
                        } variant="outline">{inv.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
