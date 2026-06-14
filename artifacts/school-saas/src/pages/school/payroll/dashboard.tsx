import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Staff } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Banknote, TrendingUp, Clock, Shield, CreditCard, Users, Sparkles, Loader2 } from "lucide-react";

const apiFetch = (path: string) => fetch(path).then((r) => r.json());

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function monthLabel(m: string) {
  const [y, mo] = m.split("-");
  return `${MONTHS[parseInt(mo) - 1]} ${y.slice(2)}`;
}

const PIE_COLORS = ["#1e3a5f", "#2563eb", "#10b981", "#f59e0b", "#ef4444"];

interface Props { staff: Staff[] }

export default function PayrollDashboard({ staff }: Props) {
  const qc = useQueryClient();
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState("");

  const { data: payroll = [], isLoading: pl } = useQuery({ queryKey: ["payroll-all"], queryFn: () => apiFetch("/api/payroll") });
  const { data: holds = [] } = useQuery({ queryKey: ["security-holds-all"], queryFn: () => apiFetch("/api/security-holds") });
  const { data: loans = [] } = useQuery({ queryKey: ["loans-all"], queryFn: () => apiFetch("/api/loans") });

  const handleSeed = async () => {
    setSeeding(true); setSeedMsg("");
    try {
      const res = await fetch("/api/payroll/seed-demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setSeedMsg(data.error || "Seed failed"); setSeeding(false); return; }
      setSeedMsg(data.message ?? "Done");
      qc.invalidateQueries({ queryKey: ["payroll-all"] });
      qc.invalidateQueries({ queryKey: ["salary-structures"] });
    } catch { setSeedMsg("Seed failed"); }
    finally { setSeeding(false); }
  };

  const currentMonth = new Date().toISOString().slice(0, 7);
  const thisMonth = payroll.filter((r: any) => r.month === currentMonth);
  const totalNet = thisMonth.reduce((s: number, r: any) => s + (r.netSalary ?? 0), 0);
  const paidCount = thisMonth.filter((r: any) => r.status === "paid").length;
  const pendingCount = thisMonth.filter((r: any) => r.status !== "paid").length;
  const holdsBalance = holds.filter((h: any) => h.status === "active").reduce((s: number, h: any) => s + (h.balance ?? 0), 0);
  const activeLoans = loans.filter((l: any) => l.status === "active").reduce((s: number, l: any) => s + (l.remainingBalance ?? 0), 0);

  // Last 6 months trend
  const now = new Date();
  const trendData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthRecs = payroll.filter((r: any) => r.month === m);
    return { month: monthLabel(m), total: monthRecs.reduce((s: number, r: any) => s + (r.netSalary ?? 0), 0), paid: monthRecs.filter((r: any) => r.status === "paid").length };
  });

  // Status breakdown
  const statusPie = [
    { name: "Draft", value: payroll.filter((r: any) => r.status === "draft").length },
    { name: "Reviewed", value: payroll.filter((r: any) => r.status === "reviewed").length },
    { name: "Approved", value: payroll.filter((r: any) => r.status === "approved").length },
    { name: "Paid", value: payroll.filter((r: any) => r.status === "paid").length },
  ].filter((s) => s.value > 0);

  // Department totals (current month)
  const deptMap: Record<string, number> = {};
  for (const r of thisMonth as any[]) {
    const s = staff.find((st) => st.id === r.staffId);
    const dept = (s as any)?.department ?? "Other";
    deptMap[dept] = (deptMap[dept] ?? 0) + (r.netSalary ?? 0);
  }
  const deptData = Object.entries(deptMap).map(([dept, total]) => ({ dept, total })).sort((a, b) => b.total - a.total).slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Seed Banner */}
      {!pl && payroll.length === 0 && (
        <div className="flex items-center justify-between gap-4 rounded-xl bg-indigo-50 border border-indigo-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <Sparkles size={18} className="text-indigo-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-indigo-900">No payroll records yet</p>
              <p className="text-xs text-indigo-600 mt-0.5">Load demo data to populate salary structures and 3 months of payroll records.</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <Button size="sm" onClick={handleSeed} disabled={seeding}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5 whitespace-nowrap">
              {seeding ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {seeding ? "Seeding..." : "Load Demo Data"}
            </Button>
            {seedMsg && <p className="text-[11px] text-gray-500 text-right">{seedMsg}</p>}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: "This Month Payroll", value: `PKR ${totalNet.toLocaleString()}`, icon: <Banknote size={16} />, color: "text-blue-600" },
          { label: "Staff on Payroll", value: thisMonth.length, icon: <Users size={16} />, color: "text-indigo-600" },
          { label: "Paid", value: paidCount, icon: <TrendingUp size={16} />, color: "text-green-600" },
          { label: "Pending", value: pendingCount, icon: <Clock size={16} />, color: "text-amber-600" },
          { label: "Hold Balance", value: `PKR ${holdsBalance.toLocaleString()}`, icon: <Shield size={16} />, color: "text-red-600" },
          { label: "Active Loans", value: `PKR ${activeLoans.toLocaleString()}`, icon: <CreditCard size={16} />, color: "text-purple-600" },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <div className={`flex items-center gap-2 mb-1 ${k.color}`}>{k.icon}<span className="text-xs font-medium">{k.label}</span></div>
              {pl ? <Skeleton className="h-7 w-20" /> : <p className="text-xl font-bold">{k.value}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 6-Month Trend */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold">6-Month Payroll Trend</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={trendData}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                <Tooltip formatter={(v: number) => [`PKR ${v.toLocaleString()}`, "Net Payroll"]} />
                <Bar dataKey="total" fill="#1e3a5f" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Status Pie */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold">Payroll Status</CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            {statusPie.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">No data</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={statusPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={65} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                    {statusPie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Department Breakdown */}
      {deptData.length > 0 && (
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold">Department Payroll ({monthLabel(currentMonth)})</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={deptData} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                <YAxis type="category" dataKey="dept" tick={{ fontSize: 11 }} width={90} />
                <Tooltip formatter={(v: number) => [`PKR ${v.toLocaleString()}`, "Total"]} />
                <Bar dataKey="total" fill="#2563eb" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Security Hold Summary */}
      {holds.length > 0 && (
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold">Active Security Holds</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Employee</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Accumulated</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Released</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Balance</th>
                  <th className="px-4 py-2 text-xs font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {(holds as any[]).filter((h) => h.status === "active").slice(0, 5).map((h: any) => (
                  <tr key={h.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{h.staffName ?? h.staffId.slice(0, 8)}</td>
                    <td className="px-4 py-2 text-right">{(h.totalAccumulated ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-green-600">{(h.totalReleased ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right font-semibold">{(h.balance ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-2">
                      <Badge variant="secondary" className="text-xs">{h.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
