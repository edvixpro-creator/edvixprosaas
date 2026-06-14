import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, UserPlus, UserMinus, Clock, CalendarCheck, CalendarX,
  Cake, Award, AlertTriangle, DollarSign, Briefcase, TrendingUp,
  TrendingDown, Bot, Zap, Activity, Shield, UserCheck, Search,
  FileText, ClipboardList, BarChart2, ChevronRight, RefreshCw,
  Building2, BadgeCheck, Layers, HeartHandshake,
} from "lucide-react";

const PIE_COLORS = ["#1e3a5f", "#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
const BAR_COLOR  = "#1e3a5f";

const apiFetch = (path: string) => fetch(path, { cache: "no-store" }).then((r) => r.json());
const fmtPKR   = (n: number) => "PKR " + Math.round(n).toLocaleString("en-PK");

function StatCard({ icon: Icon, label, value, sub, color = "text-[#1e3a5f]", bg = "bg-blue-50" }: {
  icon: any; label: string; value: string | number; sub?: string; color?: string; bg?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`${bg} p-2.5 rounded-lg`}>
          <Icon size={20} className={color} />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={`text-xl font-bold ${color}`}>{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-bold text-[#1e3a5f] uppercase tracking-wide mb-3 mt-6 border-b pb-1">{children}</h3>;
}

export default function HRDashboardPage() {
  const [, navigate] = useLocation();
  const { data: d, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["hr-dashboard"],
    queryFn: () => apiFetch("/api/hr-dashboard"),
    staleTime: 0,
  });

  if (isLoading) return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-[#1e3a5f]">HR Dashboard</h2><p className="text-sm text-muted-foreground">Loading workforce data…</p></div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
    </div>
  );

  const att     = d?.todayAttendance ?? {};
  const total   = d?.totalActive ?? 0;
  const attTotal = (att.present ?? 0) + (att.absent ?? 0) + (att.late ?? 0) + (att.halfday ?? 0) + (att.leave ?? 0);

  return (
    <div className="space-y-2 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">HR Dashboard</h2>
          <p className="text-sm text-muted-foreground">Live workforce overview — {new Date().toLocaleDateString("en-PK", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={13} className={`mr-1 ${isFetching ? "animate-spin" : ""}`} /> {isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {/* ── Section 1: KPI Cards ─────────────────────────────────────────────── */}
      <SectionTitle>Workforce Overview</SectionTitle>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard icon={Users}       label="Total Employees"    value={d?.totalActive ?? 0}          sub="Active staff"          color="text-[#1e3a5f]" bg="bg-blue-50" />
        <StatCard icon={UserPlus}    label="New Joinings"       value={d?.newJoiningsThisMonth ?? 0}  sub="This month"            color="text-green-600" bg="bg-green-50" />
        <StatCard icon={UserMinus}   label="Total Exits"        value={d?.totalOld ?? 0}              sub="All time"              color="text-orange-600" bg="bg-orange-50" />
        <StatCard icon={UserCheck}   label="Present Today"      value={att.present ?? 0}              sub={`of ${attTotal} marked`} color="text-emerald-600" bg="bg-emerald-50" />
        <StatCard icon={CalendarX}   label="Absent Today"       value={att.absent ?? 0}               sub="Marked absent"         color="text-red-600" bg="bg-red-50" />
        <StatCard icon={Clock}       label="Late Today"         value={att.late ?? 0}                 sub="Late arrivals"         color="text-amber-600" bg="bg-amber-50" />
      </div>

      {/* ── Section 2: Attendance Summary ───────────────────────────────────── */}
      <SectionTitle>Today's Attendance Summary</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Donut */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f]">Attendance Breakdown</CardTitle></CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={[
                  { name: "Present",  value: att.present  ?? 0 },
                  { name: "Absent",   value: att.absent   ?? 0 },
                  { name: "Late",     value: att.late     ?? 0 },
                  { name: "Half Day", value: att.halfday  ?? 0 },
                  { name: "Leave",    value: att.leave    ?? 0 },
                  { name: "Unmarked", value: att.notMarked ?? 0 },
                ].filter((x) => x.value > 0)} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={2} dataKey="value">
                  {PIE_COLORS.map((c, i) => <Cell key={i} fill={c} />)}
                </Pie>
                <Legend iconSize={10} wrapperStyle={{ fontSize: "11px" }} />
                <Tooltip formatter={(v) => [`${v} staff`, ""]} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Absent list */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-red-600">Absent Employees Today</CardTitle></CardHeader>
          <CardContent className="p-3 space-y-1.5">
            {(d?.absentList ?? []).length === 0
              ? <p className="text-xs text-muted-foreground py-4 text-center">No absences marked today.</p>
              : (d?.absentList ?? []).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                  <span className="font-medium">{s.name}</span>
                  <Badge variant="outline" className="text-[10px] text-red-600 border-red-200">{s.department}</Badge>
                </div>
              ))
            }
          </CardContent>
        </Card>

        {/* Late list */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-amber-600">Late Arrival Summary</CardTitle></CardHeader>
          <CardContent className="p-3 space-y-1.5">
            {(d?.lateList ?? []).length === 0
              ? <p className="text-xs text-muted-foreground py-4 text-center">No late arrivals today.</p>
              : (d?.lateList ?? []).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                  <span className="font-medium">{s.name}</span>
                  <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-200">{s.department}</Badge>
                </div>
              ))
            }
          </CardContent>
        </Card>
      </div>

      {/* ── Section 3: Alerts ───────────────────────────────────────────────── */}
      <SectionTitle>Upcoming Alerts</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Birthdays */}
        <Card className="border-pink-200">
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-pink-600 flex items-center gap-1.5"><Cake size={14} /> Upcoming Birthdays (30 days)</CardTitle></CardHeader>
          <CardContent className="p-3 space-y-1.5">
            {(d?.upcomingBirthdays ?? []).length === 0
              ? <p className="text-xs text-muted-foreground py-4 text-center">No birthdays in the next 30 days.</p>
              : (d?.upcomingBirthdays ?? []).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                  <div>
                    <span className="font-medium">{s.name}</span>
                    <span className="text-muted-foreground ml-1">— {s.department}</span>
                  </div>
                  <Badge className="text-[10px] bg-pink-100 text-pink-700 border-0">
                    {s.daysLeft === 0 ? "🎂 Today!" : `${s.daysLeft}d`}
                  </Badge>
                </div>
              ))
            }
          </CardContent>
        </Card>

        {/* Work Anniversaries */}
        <Card className="border-purple-200">
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-purple-600 flex items-center gap-1.5"><Award size={14} /> Work Anniversaries</CardTitle></CardHeader>
          <CardContent className="p-3 space-y-1.5">
            {(d?.workAnniversaries ?? []).length === 0
              ? <p className="text-xs text-muted-foreground py-4 text-center">No anniversaries in the next 30 days.</p>
              : (d?.workAnniversaries ?? []).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                  <div>
                    <span className="font-medium">{s.name}</span>
                    <span className="text-muted-foreground ml-1">— {s.years} yr{s.years !== 1 ? "s" : ""}</span>
                  </div>
                  <Badge className="text-[10px] bg-purple-100 text-purple-700 border-0">
                    {s.daysLeft === 0 ? "🏆 Today!" : `${s.daysLeft}d`}
                  </Badge>
                </div>
              ))
            }
          </CardContent>
        </Card>

        {/* Probation / Contract staff */}
        <Card className="border-orange-200">
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-orange-600 flex items-center gap-1.5"><AlertTriangle size={14} /> Probation / Contract Staff</CardTitle></CardHeader>
          <CardContent className="p-3 space-y-1.5">
            {(d?.probationList ?? []).length === 0
              ? <p className="text-xs text-muted-foreground py-4 text-center">No contract/probation staff.</p>
              : (d?.probationList ?? []).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                  <span className="font-medium">{s.name}</span>
                  <Badge variant="outline" className="text-[10px] text-orange-600 border-orange-200">{s.employmentType}</Badge>
                </div>
              ))
            }
          </CardContent>
        </Card>
      </div>

      {/* ── Section 4: Workforce Analytics ──────────────────────────────────── */}
      <SectionTitle>Workforce Analytics</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Department count */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><Layers size={14} /> Department-wise Employee Count</CardTitle></CardHeader>
          <CardContent className="p-2">
            {(d?.departmentBreakdown ?? []).length === 0
              ? <p className="text-xs text-muted-foreground p-4 text-center">No department data available.</p>
              : <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={d?.departmentBreakdown ?? []} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v) => [`${v} staff`, "Count"]} />
                    <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
            }
          </CardContent>
        </Card>

        {/* Gender distribution */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><Users size={14} /> Employee Gender Distribution</CardTitle></CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={d?.genderDistribution ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                  {(d?.genderDistribution ?? []).map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => [`${v} staff`, ""]} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Designation */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><BadgeCheck size={14} /> Designation-wise Staff Count</CardTitle></CardHeader>
          <CardContent className="p-2">
            {(d?.designationBreakdown ?? []).length === 0
              ? <p className="text-xs text-muted-foreground p-4 text-center">No designation data available.</p>
              : <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={d?.designationBreakdown ?? []} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v) => [`${v} staff`, "Count"]} />
                    <Bar dataKey="count" fill="#2563eb" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
            }
          </CardContent>
        </Card>

        {/* Employment type */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><Briefcase size={14} /> Employment Type Breakdown</CardTitle></CardHeader>
          <CardContent className="p-2">
            {(d?.employmentTypeBreakdown ?? []).length === 0
              ? <p className="text-xs text-muted-foreground p-4 text-center">No employment type data.</p>
              : <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={d?.employmentTypeBreakdown ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                      {(d?.employmentTypeBreakdown ?? []).map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v} staff`, ""]} />
                  </PieChart>
                </ResponsiveContainer>
            }
          </CardContent>
        </Card>
      </div>

      {/* ── Section 5: Recruitment + Payroll + Holds ─────────────────────────── */}
      <SectionTitle>HR Operations Status</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recruitment */}
        <Card className="border-blue-200">
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-blue-700 flex items-center gap-1.5"><Search size={14} /> Recruitment Status</CardTitle></CardHeader>
          <CardContent className="p-4 space-y-2">
            {[
              { label: "Open Vacancies",      value: d?.recruitment?.openJobs        ?? 0, color: "text-blue-600"   },
              { label: "Total Positions",      value: d?.recruitment?.totalVacancies  ?? 0, color: "text-[#1e3a5f]" },
              { label: "Pending Applications", value: d?.recruitment?.pendingApps     ?? 0, color: "text-amber-600"  },
              { label: "Shortlisted",          value: d?.recruitment?.shortlisted     ?? 0, color: "text-purple-600" },
              { label: "Interviews Scheduled", value: d?.recruitment?.scheduledInterviews ?? 0, color: "text-teal-600"   },
              { label: "Hired",                value: d?.recruitment?.hired           ?? 0, color: "text-green-600"  },
            ].map(({ label, value, color }) => (
              <div key={label} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground text-xs">{label}</span>
                <span className={`font-bold ${color}`}>{value}</span>
              </div>
            ))}
            <Button size="sm" variant="outline" className="w-full mt-2 text-xs" onClick={() => navigate("/staff/recruitment/jobs")}>
              View Recruitment <ChevronRight size={12} className="ml-1" />
            </Button>
          </CardContent>
        </Card>

        {/* Payroll status */}
        <Card className="border-green-200">
          <CardHeader className="pb-1 pt-3 px-4">
            <CardTitle className="text-sm text-green-700 flex items-center gap-1.5"><DollarSign size={14} /> Payroll Processing Status</CardTitle>
            <p className="text-xs text-muted-foreground">{d?.payrollStatus?.month ?? "—"}</p>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {[
              { label: "Draft",    value: d?.payrollStatus?.draft    ?? 0, color: "text-gray-600"   },
              { label: "Reviewed", value: d?.payrollStatus?.reviewed ?? 0, color: "text-blue-600"   },
              { label: "Approved", value: d?.payrollStatus?.approved ?? 0, color: "text-amber-600"  },
              { label: "Paid",     value: d?.payrollStatus?.paid     ?? 0, color: "text-green-600"  },
              { label: "Total",    value: d?.payrollStatus?.total    ?? 0, color: "text-[#1e3a5f]"  },
            ].map(({ label, value, color }) => (
              <div key={label} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground text-xs">{label}</span>
                <span className={`font-bold ${color}`}>{value}</span>
              </div>
            ))}
            <Button size="sm" variant="outline" className="w-full mt-2 text-xs" onClick={() => navigate("/payroll")}>
              View Payroll <ChevronRight size={12} className="ml-1" />
            </Button>
          </CardContent>
        </Card>

        {/* Salary holds + loans */}
        <Card className="border-red-200">
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-red-600 flex items-center gap-1.5"><Shield size={14} /> Salary Hold Summary</CardTitle></CardHeader>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground text-xs">Active Holds</span>
              <span className="font-bold text-red-600">{d?.salaryHolds?.count ?? 0} employees</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground text-xs">Total Hold Balance</span>
              <span className="font-bold text-red-600">{fmtPKR(d?.salaryHolds?.totalBalance ?? 0)}</span>
            </div>
            <div className="border-t pt-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground text-xs">Active Loans</span>
                <span className="font-bold text-orange-600">{d?.loans?.count ?? 0} employees</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-1">
                <span className="text-muted-foreground text-xs">Total Loan Balance</span>
                <span className="font-bold text-orange-600">{fmtPKR(d?.loans?.totalBalance ?? 0)}</span>
              </div>
            </div>
            <Button size="sm" variant="outline" className="w-full mt-2 text-xs" onClick={() => navigate("/payroll/security-holds")}>
              View Holds <ChevronRight size={12} className="ml-1" />
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ── Section 6: Trends ───────────────────────────────────────────────── */}
      <SectionTitle>Staff Trends</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Staff strength trend */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><TrendingUp size={14} /> Staff Strength Trend (6 Months)</CardTitle></CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={d?.staffTrend ?? []} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => [`${v} staff`, "Active"]} />
                <Line type="monotone" dataKey="count" stroke={BAR_COLOR} strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* New joinings trend */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><UserPlus size={14} /> New Joinings (Last 3 Months)</CardTitle></CardHeader>
          <CardContent className="p-2">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={d?.joiningsTrend ?? []} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip formatter={(v) => [`${v} staff`, "Joinings"]} />
                <Bar dataKey="count" fill="#10b981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Section 7: Turnover + Leave balance ─────────────────────────────── */}
      <SectionTitle>Retention & Leave</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Turnover */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><TrendingDown size={14} /> Staff Turnover Rate</CardTitle></CardHeader>
          <CardContent className="p-4 space-y-3">
            <div className="text-center">
              <p className="text-4xl font-black text-[#1e3a5f]">{d?.turnoverRate ?? 0}%</p>
              <p className="text-xs text-muted-foreground mt-1">Historical turnover (exits / total)</p>
            </div>
            <div className="flex justify-between text-xs mt-2">
              <div className="text-center"><p className="font-bold text-emerald-600">{d?.totalActive ?? 0}</p><p className="text-muted-foreground">Active</p></div>
              <div className="text-center"><p className="font-bold text-red-500">{d?.totalOld ?? 0}</p><p className="text-muted-foreground">Exited</p></div>
              <div className="text-center">
                <p className={`font-bold ${(d?.turnoverRate ?? 0) <= 15 ? "text-green-600" : "text-red-500"}`}>
                  {(d?.turnoverRate ?? 0) <= 15 ? "Healthy" : "High"}
                </p>
                <p className="text-muted-foreground">Status</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Employees on leave today */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-teal-600 flex items-center gap-1.5"><CalendarCheck size={14} /> Employees on Leave Today</CardTitle></CardHeader>
          <CardContent className="p-4">
            <div className="text-center mb-3">
              <p className="text-4xl font-black text-teal-600">{att.leave ?? 0}</p>
              <p className="text-xs text-muted-foreground">On approved leave</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-center">
              <div className="bg-teal-50 rounded p-2"><p className="font-bold text-teal-600">{att.halfday ?? 0}</p><p className="text-muted-foreground">Half Day</p></div>
              <div className="bg-gray-50 rounded p-2"><p className="font-bold text-gray-600">{att.notMarked ?? 0}</p><p className="text-muted-foreground">Not Marked</p></div>
            </div>
          </CardContent>
        </Card>

        {/* Pending approvals placeholder */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><ClipboardList size={14} /> Pending Approvals</CardTitle></CardHeader>
          <CardContent className="p-4 space-y-2">
            {[
              { label: "Leave Requests",           value: d?.recruitment?.pendingApps ?? 0, nav: "/attendance/leave/staff", color: "text-teal-600" },
              { label: "Job Applications",          value: d?.recruitment?.pendingApps ?? 0, nav: "/staff/recruitment/applications", color: "text-blue-600" },
              { label: "Interviews to Schedule",   value: d?.recruitment?.openJobs    ?? 0, nav: "/staff/recruitment/interviews",    color: "text-purple-600" },
              { label: "Payroll to Approve",        value: (d?.payrollStatus?.reviewed ?? 0) + (d?.payrollStatus?.draft ?? 0), nav: "/payroll/processing", color: "text-amber-600" },
            ].map(({ label, value, nav, color }) => (
              <div key={label} className="flex items-center justify-between text-xs cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5" onClick={() => navigate(nav)}>
                <span className="text-muted-foreground">{label}</span>
                <Badge className={`text-[10px] ${value > 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"} border-0`}>{value}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 8: Quick Actions + Recent Activity ───────────────────────── */}
      <SectionTitle>Quick Actions & Activity</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Quick Actions */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><Zap size={14} /> Quick Actions</CardTitle></CardHeader>
          <CardContent className="p-4 grid grid-cols-2 gap-2">
            {[
              { label: "Add Employee",       icon: UserPlus,      path: "/staff/active",                    color: "bg-blue-50 text-blue-700 hover:bg-blue-100"     },
              { label: "Mark Attendance",    icon: CalendarCheck, path: "/attendance/staff",               color: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
              { label: "Process Payroll",    icon: DollarSign,    path: "/payroll/processing",             color: "bg-green-50 text-green-700 hover:bg-green-100"   },
              { label: "Manage Leave",       icon: CalendarX,     path: "/attendance/leave/staff",         color: "bg-teal-50 text-teal-700 hover:bg-teal-100"     },
              { label: "Post Job",           icon: Briefcase,     path: "/staff/recruitment/jobs",         color: "bg-purple-50 text-purple-700 hover:bg-purple-100" },
              { label: "View Applications",  icon: FileText,      path: "/staff/recruitment/applications", color: "bg-indigo-50 text-indigo-700 hover:bg-indigo-100" },
              { label: "Security Holds",     icon: Shield,        path: "/payroll/security-holds",         color: "bg-red-50 text-red-700 hover:bg-red-100"        },
              { label: "Staff Reports",      icon: BarChart2,     path: "/staff/active",                   color: "bg-orange-50 text-orange-700 hover:bg-orange-100" },
            ].map(({ label, icon: Icon, path, color }) => (
              <button key={label} onClick={() => navigate(path)}
                className={`flex items-center gap-2 p-2.5 rounded-lg text-xs font-medium transition-colors ${color}`}>
                <Icon size={14} />{label}
              </button>
            ))}
          </CardContent>
        </Card>

        {/* Recent Activities */}
        <Card>
          <CardHeader className="pb-1 pt-3 px-4"><CardTitle className="text-sm text-[#1e3a5f] flex items-center gap-1.5"><Activity size={14} /> Recent HR Activities</CardTitle></CardHeader>
          <CardContent className="p-3 space-y-2">
            {(d?.recentActivities ?? []).length === 0
              ? <p className="text-xs text-muted-foreground py-4 text-center">No recent activities.</p>
              : (d?.recentActivities ?? []).map((a: any, i: number) => (
                <div key={i} className="flex items-center gap-2.5 text-xs py-1.5 border-b last:border-0">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${a.type === "joined" ? "bg-green-100" : "bg-red-100"}`}>
                    {a.type === "joined" ? <UserPlus size={10} className="text-green-600" /> : <UserMinus size={10} className="text-red-600" />}
                  </div>
                  <div className="flex-1">
                    <span className="font-medium">{a.name}</span>
                    <span className="text-muted-foreground"> {a.type === "joined" ? "joined" : "exited"} — {a.department}</span>
                  </div>
                  <span className="text-muted-foreground text-[10px] shrink-0">{a.date}</span>
                </div>
              ))
            }
          </CardContent>
        </Card>
      </div>

      {/* ── Section 9: AI HR Insights ─────────────────────────────────────────── */}
      <SectionTitle>AI HR Insights & Recommendations</SectionTitle>
      <Card className="border-purple-200 bg-purple-50">
        <CardHeader className="pb-1 pt-3 px-4">
          <CardTitle className="text-sm text-purple-700 flex items-center gap-1.5"><Bot size={14} /> AI HR Analysis</CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-2">
          {(d?.aiInsights ?? ["Loading AI insights…"]).map((insight: string, i: number) => (
            <div key={i} className="flex items-start gap-2 text-sm text-purple-800 bg-white rounded-lg p-2.5 border border-purple-100">
              <span className="shrink-0 mt-0.5">💡</span>
              <p>{insight}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ── Section 10: HR Announcements placeholder ─────────────────────────── */}
      <SectionTitle>HR Announcements</SectionTitle>
      <Card className="border-dashed">
        <CardContent className="p-6 text-center">
          <HeartHandshake size={28} className="mx-auto text-muted-foreground mb-2" />
          <p className="text-sm font-medium text-muted-foreground">No HR announcements at this time.</p>
          <p className="text-xs text-muted-foreground mt-1">HR notices and policy updates will appear here when published.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate("/announcements")}>
            View All Announcements
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
