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
  Users, UserPlus, UserMinus, UserCheck, UserX, Cake,
  TrendingUp, TrendingDown, Bot, Zap, Activity,
  BookOpen, Award, FileText, ClipboardList, BarChart2,
  RefreshCw, AlertTriangle, DollarSign, School, Bus,
  Home, ShieldAlert, CheckCircle2, XCircle, ChevronRight,
  GraduationCap, Search, CreditCard, PieChart as PieIcon,
} from "lucide-react";

const PIE_COLORS  = ["#1e3a5f", "#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
const BAR_COLOR   = "#1e3a5f";
const LINE_COLOR  = "#2563eb";
const LINE_COLOR2 = "#10b981";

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

export default function StudentDashboardPage() {
  const [, navigate] = useLocation();

  const { data: d, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["student-dashboard"],
    queryFn: () => apiFetch("/api/student-dashboard"),
    staleTime: 0,
  });

  if (isLoading) return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">Student Dashboard</h2>
          <p className="text-sm text-muted-foreground">Loading student data…</p>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
      </div>
    </div>
  );

  const att = d?.todayAttendance ?? {};
  const attTotal = (att.present ?? 0) + (att.absent ?? 0) + (att.late ?? 0) + (att.leave ?? 0);
  const attPct = attTotal > 0 ? Math.round((att.present / attTotal) * 100) : 0;
  const perf = d?.performance ?? {};

  return (
    <div className="space-y-2 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f]">Student Dashboard</h2>
          <p className="text-sm text-muted-foreground">
            Live student overview — {new Date().toLocaleDateString("en-PK", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={13} className={`mr-1 ${isFetching ? "animate-spin" : ""}`} />
          {isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {/* ── Section 1: KPI Cards ──────────────────────────────────────────────── */}
      <SectionTitle>Student Overview</SectionTitle>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard icon={Users}      label="Total Students"    value={d?.totalActive ?? 0}       sub="Active enrolments"     color="text-[#1e3a5f]"   bg="bg-blue-50" />
        <StatCard icon={UserPlus}   label="New Admissions"    value={d?.newAdmissions ?? 0}     sub="This month"            color="text-green-600"   bg="bg-green-50" />
        <StatCard icon={UserMinus}  label="Ex-Students"       value={d?.totalOld ?? 0}          sub="All time"              color="text-orange-600"  bg="bg-orange-50" />
        <StatCard icon={UserCheck}  label="Present Today"     value={att.present ?? 0}          sub={`${attPct}% rate`}     color="text-emerald-600" bg="bg-emerald-50" />
        <StatCard icon={UserX}      label="Absent Today"      value={att.absent ?? 0}           sub={`of ${attTotal} marked`} color="text-red-600"   bg="bg-red-50" />
        <StatCard icon={AlertTriangle} label="Not Marked"     value={att.notMarked ?? 0}        sub="Attendance pending"    color="text-amber-600"   bg="bg-amber-50" />
      </div>

      {/* ── Section 2: Attendance Summary ────────────────────────────────────── */}
      <SectionTitle>Today's Attendance</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Donut */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Attendance Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            {attTotal === 0 ? (
              <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">No attendance marked yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={[
                    { name: "Present", value: att.present ?? 0 },
                    { name: "Absent",  value: att.absent  ?? 0 },
                    { name: "Late",    value: att.late    ?? 0 },
                    { name: "Leave",   value: att.leave   ?? 0 },
                  ]} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={2}>
                    {["#10b981","#ef4444","#f59e0b","#8b5cf6"].map((c, i) => <Cell key={i} fill={c} />)}
                  </Pie>
                  <Tooltip />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Absent list */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Absent Students Today</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3 pt-2 space-y-1.5">
            {(d?.absentList ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No absent records</p>
            ) : (d?.absentList ?? []).map((s: any) => (
              <div key={s.id} className="flex items-center justify-between py-1 border-b last:border-0">
                <div>
                  <p className="text-xs font-medium">{s.name}</p>
                  <p className="text-[11px] text-muted-foreground">{s.className}</p>
                </div>
                <Badge variant="destructive" className="text-[10px] h-4">Absent</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Attendance stats */}
        <div className="space-y-3">
          {[
            { label: "Present",   value: att.present ?? 0, color: "text-emerald-600", bg: "bg-emerald-50", icon: CheckCircle2 },
            { label: "Absent",    value: att.absent  ?? 0, color: "text-red-600",     bg: "bg-red-50",     icon: XCircle },
            { label: "Late",      value: att.late    ?? 0, color: "text-amber-600",   bg: "bg-amber-50",   icon: AlertTriangle },
            { label: "On Leave",  value: att.leave   ?? 0, color: "text-purple-600",  bg: "bg-purple-50",  icon: BookOpen },
          ].map(({ label, value, color, bg, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`${bg} p-1.5 rounded`}><Icon size={14} className={color} /></div>
                  <span className="text-xs font-medium">{label}</span>
                </div>
                <span className={`text-lg font-bold ${color}`}>{value}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* ── Section 3: Demographics ───────────────────────────────────────────── */}
      <SectionTitle>Student Demographics</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gender Pie */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Gender Distribution</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            {(d?.genderDistribution ?? []).every((x: any) => x.count === 0) ? (
              <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">No data</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={d?.genderDistribution ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={75} paddingAngle={3}>
                    {(d?.genderDistribution ?? []).map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Class-wise bar */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Class-wise Student Count</CardTitle>
          </CardHeader>
          <CardContent className="p-2 pt-3">
            {(d?.classWiseData ?? []).length === 0 ? (
              <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">No class data</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={(d?.classWiseData ?? []).slice(0, 12)} margin={{ left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-35} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill={BAR_COLOR} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 4: Upcoming Birthdays ─────────────────────────────────────── */}
      <SectionTitle>Upcoming Birthdays (Next 30 Days)</SectionTitle>
      <Card>
        <CardContent className="p-4">
          {(d?.upcomingBirthdays ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No upcoming birthdays in the next 30 days</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
              {(d?.upcomingBirthdays ?? []).map((s: any) => (
                <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg border bg-pink-50/40">
                  <div className="bg-pink-100 p-1.5 rounded-full"><Cake size={14} className="text-pink-500" /></div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{s.name}</p>
                    <p className="text-[11px] text-muted-foreground">{s.className}</p>
                  </div>
                  <Badge className="ml-auto shrink-0 text-[10px] bg-pink-100 text-pink-700 border-0">
                    {s.daysLeft === 0 ? "Today!" : `${s.daysLeft}d`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Section 5: Academic Performance ──────────────────────────────────── */}
      <SectionTitle>Academic Performance</SectionTitle>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard icon={BarChart2}   label="Overall Avg Score"  value={`${perf.overallAvgPct ?? 0}%`}    sub="Across all exams"        color="text-[#1e3a5f]"   bg="bg-blue-50" />
        <StatCard icon={CheckCircle2} label="Passing Students"  value={perf.passing ?? 0}                sub="≥50% average"            color="text-green-600"   bg="bg-green-50" />
        <StatCard icon={XCircle}     label="Needs Attention"    value={perf.failing ?? 0}               sub="Below 50% average"       color="text-red-600"     bg="bg-red-50" />
        <StatCard icon={GraduationCap} label="Graded Students"  value={perf.totalGraded ?? 0}           sub="With exam records"       color="text-purple-600"  bg="bg-purple-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top performers */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center gap-1.5">
              <Award size={14} className="text-yellow-500" /> Top Performers
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 space-y-2">
            {(d?.topPerformers ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No exam data yet</p>
            ) : (d?.topPerformers ?? []).map((s: any, i: number) => (
              <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg border bg-yellow-50/30">
                <span className="text-sm font-bold text-yellow-600 w-5 text-center">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{s.name}</p>
                  <p className="text-[11px] text-muted-foreground">{s.className}</p>
                </div>
                <Badge className="bg-yellow-100 text-yellow-800 border-0 text-[10px]">{s.avgPct}%</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Low performers */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-red-500" /> Low Performance Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 space-y-2">
            {(d?.lowPerformers ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No low performers — great work!</p>
            ) : (d?.lowPerformers ?? []).map((s: any) => (
              <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg border bg-red-50/30">
                <AlertTriangle size={13} className="text-red-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{s.name}</p>
                  <p className="text-[11px] text-muted-foreground">{s.className}</p>
                </div>
                <Badge variant="destructive" className="text-[10px]">{s.avgPct}%</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 6: Fee Risk ───────────────────────────────────────────────── */}
      <SectionTitle>Fee Risk Analysis</SectionTitle>
      <div className="grid grid-cols-2 md:grid-cols-2 gap-3 mb-4">
        <StatCard icon={DollarSign} label="Fee Defaulters"     value={d?.feeRisk?.defaulters ?? 0}              sub="Outstanding balance"       color="text-red-600"    bg="bg-red-50" />
        <StatCard icon={CreditCard} label="Total Outstanding"  value={fmtPKR(d?.feeRisk?.totalOutstanding ?? 0)} sub="Unpaid + partial invoices"  color="text-orange-600" bg="bg-orange-50" />
      </div>
      <Card>
        <CardHeader className="pb-0 pt-4 px-4">
          <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Top Fee Defaulters</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-2 space-y-1.5">
          {(d?.topDefaulters ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No outstanding fees — all clear!</p>
          ) : (d?.topDefaulters ?? []).map((s: any) => (
            <div key={s.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
              <div>
                <p className="text-xs font-medium">{s.name}</p>
                <p className="text-[11px] text-muted-foreground">{s.className}</p>
              </div>
              <Badge variant="outline" className="text-red-600 border-red-200 text-[10px]">{fmtPKR(s.outstanding)}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ── Section 7: Operational Widgets ───────────────────────────────────── */}
      <SectionTitle>Operational Status</SectionTitle>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { icon: FileText,     label: "Transfer Requests",   value: d?.transferRequests  ?? 0, color: "text-blue-600",   bg: "bg-blue-50",   sub: "TC pending" },
          { icon: ShieldAlert,  label: "Disciplinary Cases",  value: d?.disciplinaryCases ?? 0, color: "text-red-600",    bg: "bg-red-50",    sub: "Open cases" },
          { icon: ClipboardList,label: "Docs Pending",        value: d?.documentsPending  ?? 0, color: "text-amber-600",  bg: "bg-amber-50",  sub: "To be collected" },
          { icon: Bus,          label: "Transport Students",  value: d?.transportStudents ?? 0, color: "text-teal-600",   bg: "bg-teal-50",   sub: "Using school bus" },
          { icon: Home,         label: "Hostel Students",     value: d?.hostelStudents    ?? 0, color: "text-purple-600", bg: "bg-purple-50", sub: "In-residence" },
        ].map(({ icon: Icon, label, value, color, bg, sub }) => (
          <Card key={label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`${bg} p-2.5 rounded-lg`}><Icon size={18} className={color} /></div>
              <div>
                <p className="text-[11px] text-muted-foreground leading-tight">{label}</p>
                <p className={`text-xl font-bold ${color}`}>{value}</p>
                <p className="text-[10px] text-muted-foreground">{sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Medical & Emergency Alert */}
      {(d?.medicalAlerts?.noEmergencyContact ?? 0) > 0 && (
        <div className="flex items-start gap-3 p-3 rounded-lg border border-orange-200 bg-orange-50 mt-2">
          <AlertTriangle size={16} className="text-orange-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-orange-800">Medical & Emergency Alert</p>
            <p className="text-xs text-orange-700 mt-0.5">
              {d.medicalAlerts.noEmergencyContact} student(s) have no guardian/emergency contact on record.
              Update their profiles to ensure emergency reachability.
            </p>
          </div>
          <Button variant="outline" size="sm" className="ml-auto shrink-0 text-orange-700 border-orange-300"
            onClick={() => navigate("/students/active")}>
            View
          </Button>
        </div>
      )}

      {/* ── Section 8: Enrollment Growth Chart ───────────────────────────────── */}
      <SectionTitle>Enrollment Growth (Last 6 Months)</SectionTitle>
      <Card>
        <CardContent className="p-4">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={d?.enrollmentTrend ?? []} margin={{ left: -20, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="enrolled"  stroke={LINE_COLOR}  strokeWidth={2} dot={{ r: 3 }} name="Enrolled" />
              <Line type="monotone" dataKey="withdrawn" stroke="#ef4444"     strokeWidth={2} dot={{ r: 3 }} name="Withdrawn" strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* ── Section 9: Class Strength Comparison ─────────────────────────────── */}
      <SectionTitle>Class Strength Comparison</SectionTitle>
      <Card>
        <CardContent className="p-4">
          {(d?.classWiseData ?? []).length === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">No class data available</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={d?.classWiseData ?? []} margin={{ left: -20, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-40} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill={LINE_COLOR2} radius={[4, 4, 0, 0]} name="Students" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* ── Section 10: Quick Actions + Recent Activities ─────────────────────── */}
      <SectionTitle>Quick Actions & Recent Activity</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Quick actions */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center gap-1.5">
              <Zap size={14} className="text-yellow-500" /> Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 grid grid-cols-2 gap-2">
            {[
              { label: "Add Student",       icon: UserPlus,      path: "/students/active",       bg: "bg-blue-600" },
              { label: "Mark Attendance",   icon: CheckCircle2,  path: "/attendance/student",    bg: "bg-emerald-600" },
              { label: "Collect Fee",       icon: CreditCard,    path: "/fees/generate",         bg: "bg-indigo-600" },
              { label: "Admission Register",icon: BookOpen,      path: "/students/admissions",   bg: "bg-teal-600" },
              { label: "Student Reports",   icon: FileText,      path: "/students/reports",      bg: "bg-purple-600" },
              { label: "Exam Results",      icon: GraduationCap, path: "/exams",                 bg: "bg-orange-500" },
              { label: "Fee Defaulters",    icon: AlertTriangle, path: "/fees/defaulters",       bg: "bg-red-600" },
              { label: "Student Cards",     icon: ClipboardList, path: "/students/cards",        bg: "bg-pink-600" },
            ].map(({ label, icon: Icon, path, bg }) => (
              <Button key={label} variant="outline"
                className={`h-auto py-2.5 flex items-center gap-2 text-xs justify-start hover:${bg} hover:text-white transition-colors`}
                onClick={() => navigate(path)}>
                <Icon size={14} /> {label}
              </Button>
            ))}
          </CardContent>
        </Card>

        {/* Recent activities */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center gap-1.5">
              <Activity size={14} /> Recent Activities
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 space-y-2">
            {(d?.recentActivities ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>
            ) : (d?.recentActivities ?? []).map((a: any, i: number) => (
              <div key={i} className="flex items-center gap-2 py-1.5 border-b last:border-0">
                <div className={`p-1.5 rounded-full ${a.type === "enrolled" ? "bg-green-100" : "bg-orange-100"}`}>
                  {a.type === "enrolled"
                    ? <UserPlus  size={12} className="text-green-600" />
                    : <UserMinus size={12} className="text-orange-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{a.name}</p>
                  <p className="text-[11px] text-muted-foreground">{a.className}</p>
                </div>
                <div className="text-right shrink-0">
                  <Badge variant="outline" className={`text-[10px] ${a.type === "enrolled" ? "text-green-700 border-green-200" : "text-orange-700 border-orange-200"}`}>
                    {a.type === "enrolled" ? "Enrolled" : "Withdrawn"}
                  </Badge>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{a.date}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 11: AI Insights ───────────────────────────────────────────── */}
      <SectionTitle>AI Student Insights</SectionTitle>
      <Card className="border-blue-200 bg-blue-50/30">
        <CardHeader className="pb-0 pt-4 px-4">
          <CardTitle className="text-sm font-semibold text-[#1e3a5f] flex items-center gap-2">
            <Bot size={15} className="text-blue-600" /> AI Analysis — Attendance · Performance · Fee Risk
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-2 space-y-2">
          {(d?.aiInsights ?? ["✅ All indicators healthy."]).map((insight: string, i: number) => (
            <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-white border text-xs text-gray-700 leading-relaxed">
              <ChevronRight size={12} className="text-blue-400 mt-0.5 shrink-0" />
              {insight}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ── Section 12: Admission Inquiry Placeholder ─────────────────────────── */}
      <SectionTitle>Admission Inquiries</SectionTitle>
      <Card className="border-dashed border-2 border-gray-200">
        <CardContent className="p-6 text-center">
          <Search size={28} className="mx-auto mb-2 text-gray-300" />
          <p className="text-sm font-medium text-gray-500">Admission Inquiry Tracking</p>
          <p className="text-xs text-muted-foreground mt-1">
            Inquiry management module coming soon. Track prospective students, inquiry sources, follow-ups, and conversion rates.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate("/students/admissions")}>
            View Admission Register <ChevronRight size={12} className="ml-1" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
