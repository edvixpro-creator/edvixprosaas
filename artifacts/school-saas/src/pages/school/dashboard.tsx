import { useGetSchoolSummary, getGetSchoolSummaryQueryKey, useGetSchoolSubscription, getGetSchoolSubscriptionQueryKey } from "@workspace/api-client-react";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { motion } from "framer-motion";
import { useMemo, useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useTheme, DASHBOARD_THEMES } from "@/contexts/theme-context";
import {
  Users, GraduationCap, School, Receipt, Megaphone,
  TrendingUp, TrendingDown, UserCheck, UserX, UserMinus,
  DollarSign, Calendar, Wallet, CreditCard, AlertTriangle,
  ChevronRight, BookOpen, Bus, Building2, Briefcase,
  BarChart3, Activity, Clock, FileText,
  Percent, Shield, ArrowUpRight, ArrowDownRight,
  Banknote, Landmark, CheckCircle2, XCircle, Timer, ShieldOff,
  CalendarClock, MapPin, ChevronRightCircle
} from "lucide-react";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, AreaChart, Area
} from "recharts";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

const COLORS = ["#1e3a5f", "#3b82f6", "#06b6d4", "#8b5cf6", "#f59e0b", "#ef4444", "#10b981", "#ec4899"];

function useCountUp(to: number, delay = 0, duration = 1.4) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    setVal(0);
    let raf: number;
    const t = setTimeout(() => {
      let start: number | null = null;
      const tick = (ts: number) => {
        if (!start) start = ts;
        const p = Math.min((ts - start) / (duration * 1000), 1);
        const eased = 1 - Math.pow(1 - p, 4);
        setVal(Math.round(eased * to));
        if (p < 1) raf = requestAnimationFrame(tick);
        else setVal(to);
      };
      raf = requestAnimationFrame(tick);
    }, delay * 1000);
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [to, delay, duration]);
  return val;
}

function AnimatedNumber({ value, delay = 0 }: { value: number; delay?: number }) {
  const displayed = useCountUp(value, delay);
  return <span className="tabular-nums">{displayed.toLocaleString()}</span>;
}

function StickerCard({
  title, value, subtitle, icon: Icon, cardPalette, delay = 0, trend, trendUp,
}: {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: React.ElementType;
  color?: string;
  gradient?: string;
  cardPalette?: { from: string; to: string };
  delay?: number;
  trend?: string;
  trendUp?: boolean;
}) {
  const accent = cardPalette?.from ?? "#5C6BC0";
  const isPKR = typeof value === "string" && value.startsWith("PKR ");
  const pkrNum = isPKR ? Number((value as string).slice(4).replace(/,/g, "")) : 0;
  const pkrDisplayed = useCountUp(pkrNum, delay);

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay, type: "spring", stiffness: 100, damping: 16 }}
      whileHover={{ y: -5, transition: { duration: 0.18, ease: "easeOut" } }}
      className="h-full cursor-default"
    >
      <div
        className="relative bg-white rounded-2xl h-full overflow-hidden flex flex-col"
        style={{
          borderLeft: `5px solid ${accent}`,
          boxShadow: "0 2px 16px rgba(0,0,0,0.07), 0 0 0 1px rgba(0,0,0,0.04)",
        }}
      >
        {/* Subtle top-right tint */}
        <div
          className="absolute top-0 right-0 w-32 h-32 pointer-events-none"
          style={{ background: `radial-gradient(circle at top right, ${accent}16 0%, transparent 65%)` }}
        />

        <div className="relative z-10 p-5 flex flex-col flex-1">
          <div className="flex items-center gap-4">
            {/* Animated icon badge */}
            <motion.div
              className="flex-shrink-0 rounded-2xl flex items-center justify-center"
              style={{ width: 56, height: 56, background: `${accent}16`, boxShadow: `0 4px 14px ${accent}28` }}
              animate={{ scale: [1, 1.07, 1] }}
              transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay }}
            >
              <Icon size={26} style={{ color: accent }} />
            </motion.div>

            <div className="flex-1 min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-gray-400 leading-none mb-1">
                {title}
              </p>
              <div className="text-[1.7rem] font-black text-gray-800 leading-none tabular-nums">
                {typeof value === "number" ? (
                  <AnimatedNumber value={value} delay={delay} />
                ) : isPKR ? (
                  <>
                    <span className="text-[11px] font-semibold mr-0.5 align-super text-gray-400">PKR</span>
                    <span>{pkrDisplayed.toLocaleString()}</span>
                  </>
                ) : value}
              </div>
              {subtitle && (
                <p className="mt-1 text-[11px] text-gray-400 font-medium truncate">{subtitle}</p>
              )}
            </div>
          </div>

          {trend && (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: delay + 0.35 }}
              className="mt-3 flex items-center gap-1 text-[11px] font-semibold"
              style={{ color: trendUp ? "#059669" : "#dc2626" }}
            >
              {trendUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {trend}
            </motion.div>
          )}
        </div>

        {/* Bottom shimmer bar */}
        <motion.div
          className="absolute bottom-0 left-0 right-0 h-[3px]"
          style={{ background: `linear-gradient(90deg, ${accent}, ${accent}30)` }}
          animate={{ scaleX: [0.4, 1, 0.4], opacity: [0.4, 0.9, 0.4] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay }}
        />
      </div>
    </motion.div>
  );
}

function SectionCard({ title, icon: Icon, children, delay = 0, className = "" }: {
  title: string; icon: React.ElementType; children: React.ReactNode; delay?: number; className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay, type: "spring" }}
      className={className}
    >
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="p-4 border-b flex items-center gap-2.5 bg-gray-50/60">
          <div className="p-1.5 rounded-lg bg-[#1e3a5f]/10">
            <Icon size={16} className="text-[#1e3a5f]" />
          </div>
          <h3 className="font-semibold text-sm text-[#1e3a5f]">{title}</h3>
        </div>
        <div className="p-4">
          {children}
        </div>
      </div>
    </motion.div>
  );
}

function MiniBar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-20 text-muted-foreground text-xs shrink-0">{label}</span>
      <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, delay: 0.5, ease: "easeOut" }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
      <span className="w-10 text-right font-medium text-xs">{value}</span>
    </div>
  );
}

export default function SchoolAdminDashboard() {
  const { isEnabled } = useModuleVisibility();
  const { data: summary, isLoading } = useGetSchoolSummary({ query: { queryKey: getGetSchoolSummaryQueryKey() } });
  const { data: sub } = useGetSchoolSubscription({ query: { queryKey: getGetSchoolSubscriptionQueryKey(), retry: false } });
  const { dashboardThemeId } = useTheme();
  const palette = (DASHBOARD_THEMES.find(t => t.id === dashboardThemeId) ?? DASHBOARD_THEMES[0]).cards;
  const [, setLocation] = useLocation();

  const subStatus = sub?.school?.subscriptionStatus;
  const isSuspended = subStatus === "past_due" || subStatus === "suspended";
  const [warningDismissed, setWarningDismissed] = useState(false);

  // ── Syllabus completion widget ──────────────────────────────────────────────
  const [syllabusData, setSyllabusData] = useState<any>(null);
  useEffect(() => {
    fetch(`${BASE}/api/curriculum/analytics`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => setSyllabusData(d))
      .catch(() => {});
  }, []);

  // ── Upcoming PTMs widget ────────────────────────────────────────────────────
  const [upcomingPtms, setUpcomingPtms] = useState<any[]>([]);
  useEffect(() => {
    fetch(`${BASE}/api/ptm/sessions?status=upcoming`, { credentials: "include" })
      .then(r => r.ok ? r.json() : { sessions: [] })
      .then(d => setUpcomingPtms((d.sessions ?? []).slice(0, 5)))
      .catch(() => {});
  }, []);

  const defaultersChartData = useMemo(() =>
    summary?.defaultersByMonth?.map((d) => ({ month: d.month, defaulters: d.defaulters, outstanding: d.outstanding })) ?? [],
    [summary?.defaultersByMonth]
  );

  const feePieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Received", value: summary.feesReceived ?? 0, color: "#10b981" },
      { name: "Outstanding", value: summary.feesOutstanding ?? 0, color: "#ef4444" },
      { name: "Bad Debts", value: summary.badDebts ?? 0, color: "#f59e0b" },
    ].filter(d => d.value > 0);
  }, [summary]);

  const payrollPieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Paid", value: summary.salaryPaid ?? 0, color: "#10b981" },
      { name: "Payable", value: summary.salaryPayable ?? 0, color: "#ef4444" },
    ];
  }, [summary]);

  const ATTEND_CATS = [
    { key: "Present",  color: "#10b981" },
    { key: "Absent",   color: "#ef4444" },
    { key: "Late",     color: "#f59e0b" },
    { key: "Half Day", color: "#f97316" },
    { key: "Leave",    color: "#38bdf8" },
    { key: "Holiday",  color: "#a855f7" },
  ];

  const studentAttendData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Present",  value: summary.studentPresent  ?? 0, color: "#10b981" },
      { name: "Absent",   value: summary.studentAbsent   ?? 0, color: "#ef4444" },
      { name: "Late",     value: summary.studentLate     ?? 0, color: "#f59e0b" },
      { name: "Half Day", value: summary.studentHalfday  ?? 0, color: "#f97316" },
      { name: "Leave",    value: summary.studentLeave    ?? 0, color: "#38bdf8" },
      { name: "Holiday",  value: summary.studentHoliday  ?? 0, color: "#a855f7" },
    ].filter(d => d.value > 0);
  }, [summary]);

  const staffAttendData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Present",  value: summary.staffPresent  ?? 0, color: "#10b981" },
      { name: "Absent",   value: summary.staffAbsent   ?? 0, color: "#ef4444" },
      { name: "Late",     value: summary.staffLate     ?? 0, color: "#f59e0b" },
      { name: "Half Day", value: summary.staffHalfday  ?? 0, color: "#f97316" },
      { name: "Leave",    value: summary.staffLeave    ?? 0, color: "#38bdf8" },
      { name: "Holiday",  value: summary.staffHoliday  ?? 0, color: "#a855f7" },
    ].filter(d => d.value > 0);
  }, [summary]);

  if (isLoading || !summary) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-xl bg-[#1e3a5f]/10">
            <Activity size={22} className="text-[#1e3a5f]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1e3a5f]">School Dashboard</h1>
            <p className="text-sm text-muted-foreground">Loading your school overview...</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(16)].map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center gap-3"
      >
        <div className="p-2.5 rounded-xl bg-[#1e3a5f]/10">
          <Activity size={22} className="text-[#1e3a5f]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f]">School Dashboard</h1>
          <p className="text-sm text-muted-foreground">Welcome back! Here is your school overview.</p>
        </div>
      </motion.div>

      {/* Section 1: Student & Staff Statistics */}
      {isEnabled("admin", "summary_stats") && <div>
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="flex items-center gap-2 mb-3"
        >
          <Users size={16} className="text-[#1e3a5f]" />
          <h2 className="text-sm font-bold text-[#1e3a5f] uppercase tracking-wider">Student & Staff Statistics</h2>
        </motion.div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StickerCard
            title="Active Students" value={summary.activeStudents ?? 0}
            subtitle={`Total ${summary.totalStudents ?? 0} students`}
            icon={School} cardPalette={palette[0]} delay={0}
          />
          <StickerCard
            title="Active Staff" value={summary.activeStaff ?? 0}
            subtitle="Teaching & non-teaching"
            icon={GraduationCap} cardPalette={palette[1]} delay={0.05}
          />
          <StickerCard
            title="Families" value={summary.families ?? 0}
            subtitle="Registered guardians"
            icon={Users} cardPalette={palette[2]} delay={0.1}
          />
          <StickerCard
            title="Transporters" value={0}
            subtitle="Transport management"
            icon={Bus} cardPalette={palette[3]} delay={0.15}
          />
        </div>
      </div>}

      {/* Section 2: Daily Statistics */}
      {isEnabled("admin", "summary_stats") && <div>
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="flex items-center gap-2 mb-3"
        >
          <Calendar size={16} className="text-[#1e3a5f]" />
          <h2 className="text-sm font-bold text-[#1e3a5f] uppercase tracking-wider">Daily Statistics</h2>
        </motion.div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StickerCard
            title="Today Fee Collection" value={`PKR ${(summary.todayFeeCollection ?? 0).toLocaleString()}`}
            subtitle="Collected today"
            icon={DollarSign} cardPalette={palette[4]} delay={0.2}
          />
          <StickerCard
            title="Today Expenses" value={`PKR ${(summary.todayExpenses ?? 0).toLocaleString()}`}
            subtitle="Spent today"
            icon={Wallet} cardPalette={palette[5]} delay={0.25}
          />
          <StickerCard
            title="New Admissions" value={summary.newAdmissionsToday ?? 0}
            subtitle="Enrolled today"
            icon={UserCheck} cardPalette={palette[6]} delay={0.3}
            trend={(summary.newAdmissionsToday ?? 0) > 0 ? "New today" : "No new today"} trendUp={(summary.newAdmissionsToday ?? 0) > 0}
          />
          <StickerCard
            title="Withdraw" value={summary.withdrawalsToday ?? 0}
            subtitle="Left today"
            icon={UserX} cardPalette={palette[7]} delay={0.35}
            trend={(summary.withdrawalsToday ?? 0) > 0 ? "Attention" : "None today"} trendUp={(summary.withdrawalsToday ?? 0) === 0}
          />
        </div>
      </div>}

      {/* Section 3: Fee Statistics */}
      {isEnabled("admin", "fee_summary") && <div>
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="flex items-center gap-2 mb-3"
        >
          <Receipt size={16} className="text-[#1e3a5f]" />
          <h2 className="text-sm font-bold text-[#1e3a5f] uppercase tracking-wider">Fee Statistics</h2>
        </motion.div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StickerCard
            title="Total Amount" value={`PKR ${(summary.totalFeesAmount ?? 0).toLocaleString()}`}
            subtitle="All time total fees"
            icon={CreditCard} cardPalette={palette[8]} delay={0.4}
          />
          <StickerCard
            title="Bad Debts" value={`PKR ${(summary.badDebts ?? 0).toLocaleString()}`}
            subtitle="Unrecoverable amount"
            icon={AlertTriangle} cardPalette={palette[9]} delay={0.45}
            trend={(summary.badDebts ?? 0) > 0 ? "Write-off needed" : "Clean"} trendUp={(summary.badDebts ?? 0) === 0}
          />
          <StickerCard
            title="Received" value={`PKR ${(summary.feesReceived ?? 0).toLocaleString()}`}
            subtitle={`${Math.round(((summary.feesReceived ?? 0) / Math.max(summary.totalFeesAmount ?? 0, 1)) * 100)}% of total`}
            icon={Banknote} cardPalette={palette[10]} delay={0.5}
          />
          <StickerCard
            title="Defaulters" value={summary.defaultersCount ?? 0}
            subtitle="Unpaid invoices"
            icon={XCircle} cardPalette={palette[11]} delay={0.55}
            trend={(summary.defaultersCount ?? 0) > 0 ? "Follow-up needed" : "All paid"} trendUp={(summary.defaultersCount ?? 0) === 0}
          />
        </div>
      </div>}

      {/* Charts Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Section 4: Defaulters Month-wise */}
        {isEnabled("admin", "fee_summary") && <SectionCard title="Defaulters Summary (Month-wise)" icon={BarChart3} delay={0.3} className="lg:col-span-2">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defaultersChartData} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                  cursor={{ fill: "rgba(30,58,95,0.05)" }}
                  formatter={(value: number, name: string) => [name === "outstanding" ? `PKR ${(value ?? 0).toLocaleString()}` : value, name === "outstanding" ? "Outstanding" : "Defaulters"]}
                />
                <Bar dataKey="defaulters" fill="#1e3a5f" radius={[6, 6, 0, 0]} barSize={28} name="Defaulters" />
                <Bar dataKey="outstanding" fill="#ef4444" radius={[6, 6, 0, 0]} barSize={28} name="Outstanding" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>}

        {/* Section 3: Fee Pie Chart */}
        {isEnabled("admin", "fee_summary") && <SectionCard title="Fee Breakdown" icon={PieChart} delay={0.4}>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={feePieData}
                  cx="50%" cy="50%"
                  innerRadius={45} outerRadius={70}
                  paddingAngle={4} dataKey="value" stroke="none"
                >
                  {feePieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}
                  formatter={(value: number) => [`PKR ${(value ?? 0).toLocaleString()}`, ""]}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>}

        {/* Section 5: Payroll */}
        <SectionCard title="Payroll Overview" icon={Briefcase} delay={0.5}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 rounded-xl p-3 text-center">
                <div className="text-xl font-bold text-[#1e3a5f]">{summary.salarySlips ?? 0}</div>
                <div className="text-xs text-muted-foreground">Salary Slips</div>
              </div>
              <div className="bg-emerald-50 rounded-xl p-3 text-center">
                <div className="text-xl font-bold text-emerald-700">{summary.paidSlips ?? 0}</div>
                <div className="text-xs text-muted-foreground">Paid</div>
              </div>
            </div>
            <div className="space-y-2">
              <MiniBar value={summary.totalSalary ?? 0} max={Math.max(summary.totalSalary ?? 0, 1)} color="bg-blue-500" label="Total Salary" />
              <MiniBar value={summary.salaryPaid ?? 0} max={Math.max(summary.totalSalary ?? 0, 1)} color="bg-emerald-500" label="Paid" />
              <MiniBar value={summary.salaryPayable ?? 0} max={Math.max(summary.totalSalary ?? 0, 1)} color="bg-rose-500" label="Payable" />
            </div>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={payrollPieData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} paddingAngle={4} dataKey="value" stroke="none">
                    {payrollPieData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`PKR ${(value ?? 0).toLocaleString()}`, ""]} />
                  <Legend verticalAlign="bottom" height={30} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </SectionCard>

        {/* Section 6: Student Attendance */}
        {isEnabled("admin", "attendance_ring") && <SectionCard title="Student Attendance" icon={UserCheck} delay={0.6}>
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-1">
              <div>
                <div className="text-3xl font-bold text-[#1e3a5f]">{summary.studentAttendanceRate ?? 0}%</div>
                <div className="text-xs text-muted-foreground">Today's Rate (Present + Late)</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-semibold text-gray-700">{(summary.studentPresent ?? 0) + (summary.studentAbsent ?? 0) + (summary.studentLate ?? 0) + (summary.studentHalfday ?? 0) + (summary.studentLeave ?? 0) + (summary.studentHoliday ?? 0)}</div>
                <div className="text-xs text-muted-foreground">Marked</div>
              </div>
            </div>
            {(() => {
              const total = Math.max((summary.studentPresent ?? 0) + (summary.studentAbsent ?? 0) + (summary.studentLate ?? 0) + (summary.studentHalfday ?? 0) + (summary.studentLeave ?? 0) + (summary.studentHoliday ?? 0), 1);
              return (
                <div className="space-y-1.5">
                  <MiniBar value={summary.studentPresent ?? 0}  max={total} color="bg-emerald-500" label="Present" />
                  <MiniBar value={summary.studentAbsent  ?? 0}  max={total} color="bg-rose-500"    label="Absent" />
                  <MiniBar value={summary.studentLate    ?? 0}  max={total} color="bg-amber-400"   label="Late" />
                  <MiniBar value={summary.studentHalfday ?? 0}  max={total} color="bg-orange-400"  label="Half Day" />
                  <MiniBar value={summary.studentLeave   ?? 0}  max={total} color="bg-sky-400"     label="Leave" />
                  <MiniBar value={summary.studentHoliday ?? 0}  max={total} color="bg-purple-400"  label="Holiday" />
                </div>
              );
            })()}
            {studentAttendData.length > 0 ? (
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={studentAttendData} cx="50%" cy="50%" innerRadius={28} outerRadius={48} paddingAngle={3} dataKey="value" stroke="none">
                      {studentAttendData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [value, name]} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={8} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-20 flex items-center justify-center text-xs text-muted-foreground">
                No attendance marked today
              </div>
            )}
          </div>
        </SectionCard>}

        {isEnabled("admin", "attendance_ring") && <SectionCard title="Staff Attendance" icon={Building2} delay={0.7}>
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-1">
              <div>
                <div className="text-3xl font-bold text-[#1e3a5f]">{summary.staffAttendanceRate ?? 0}%</div>
                <div className="text-xs text-muted-foreground">Today's Rate (Present + Late)</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-semibold text-gray-700">{(summary.staffPresent ?? 0) + (summary.staffAbsent ?? 0) + (summary.staffLate ?? 0) + (summary.staffHalfday ?? 0) + (summary.staffLeave ?? 0) + (summary.staffHoliday ?? 0)}</div>
                <div className="text-xs text-muted-foreground">Marked</div>
              </div>
            </div>
            {(() => {
              const total = Math.max((summary.staffPresent ?? 0) + (summary.staffAbsent ?? 0) + (summary.staffLate ?? 0) + (summary.staffHalfday ?? 0) + (summary.staffLeave ?? 0) + (summary.staffHoliday ?? 0), 1);
              return (
                <div className="space-y-1.5">
                  <MiniBar value={summary.staffPresent  ?? 0} max={total} color="bg-emerald-500" label="Present" />
                  <MiniBar value={summary.staffAbsent   ?? 0} max={total} color="bg-rose-500"    label="Absent" />
                  <MiniBar value={summary.staffLate     ?? 0} max={total} color="bg-amber-400"   label="Late" />
                  <MiniBar value={summary.staffHalfday  ?? 0} max={total} color="bg-orange-400"  label="Half Day" />
                  <MiniBar value={summary.staffLeave    ?? 0} max={total} color="bg-sky-400"     label="Leave" />
                  <MiniBar value={summary.staffHoliday  ?? 0} max={total} color="bg-purple-400"  label="Holiday" />
                </div>
              );
            })()}
            {staffAttendData.length > 0 ? (
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={staffAttendData} cx="50%" cy="50%" innerRadius={28} outerRadius={48} paddingAngle={3} dataKey="value" stroke="none">
                      {staffAttendData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [value, name]} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={8} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-20 flex items-center justify-center text-xs text-muted-foreground">
                No attendance marked today
              </div>
            )}
          </div>
        </SectionCard>}
      </div>

      {/* ── Syllabus Completion & Upcoming PTMs ── */}
      {isEnabled("admin", "exam_timeline") && <div className="grid gap-4 md:grid-cols-2">

        {/* Syllabus Completion Tracker */}
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.75, type: "spring" }}>
          <div className="bg-white rounded-2xl border shadow-sm overflow-hidden h-full">
            <div className="p-4 border-b flex items-center justify-between bg-gray-50/60">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-violet-100">
                  <BookOpen size={16} className="text-violet-600" />
                </div>
                <h3 className="font-semibold text-sm text-[#1e3a5f]">Syllabus Completion</h3>
              </div>
              <button onClick={() => setLocation("/school/curriculum")} className="text-xs text-violet-600 hover:underline flex items-center gap-1">View All <ChevronRight size={12} /></button>
            </div>
            <div className="p-4">
              {!syllabusData ? (
                <div className="flex flex-col items-center justify-center py-8 gap-2">
                  <Skeleton className="w-28 h-28 rounded-full" />
                  <Skeleton className="h-3 w-32 mt-2" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Radial progress ring */}
                  <div className="flex items-center gap-5">
                    <div className="relative shrink-0 w-24 h-24">
                      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                        <circle cx="50" cy="50" r="38" fill="none" stroke="#f3f4f6" strokeWidth="10" />
                        <motion.circle
                          cx="50" cy="50" r="38" fill="none"
                          stroke={syllabusData.overallCompletion >= 75 ? "#10b981" : syllabusData.overallCompletion >= 40 ? "#f59e0b" : "#8b5cf6"}
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 38}`}
                          initial={{ strokeDashoffset: 2 * Math.PI * 38 }}
                          animate={{ strokeDashoffset: 2 * Math.PI * 38 * (1 - syllabusData.overallCompletion / 100) }}
                          transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-bold text-[#1e3a5f]">{syllabusData.overallCompletion}%</span>
                        <span className="text-[10px] text-muted-foreground leading-none">Overall</span>
                      </div>
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-2 text-center">
                      <div className="bg-violet-50 rounded-xl p-2">
                        <div className="text-lg font-bold text-violet-700">{syllabusData.totalMaps}</div>
                        <div className="text-[10px] text-muted-foreground">Maps</div>
                      </div>
                      <div className="bg-blue-50 rounded-xl p-2">
                        <div className="text-lg font-bold text-blue-700">{syllabusData.totalChapters}</div>
                        <div className="text-[10px] text-muted-foreground">Chapters</div>
                      </div>
                      <div className="bg-emerald-50 rounded-xl p-2">
                        <div className="text-lg font-bold text-emerald-700">{syllabusData.completedTopics}</div>
                        <div className="text-[10px] text-muted-foreground">Done</div>
                      </div>
                      <div className="bg-slate-50 rounded-xl p-2">
                        <div className="text-lg font-bold text-slate-600">{syllabusData.totalTopics}</div>
                        <div className="text-[10px] text-muted-foreground">Total Topics</div>
                      </div>
                    </div>
                  </div>

                  {/* Per-subject bars */}
                  {syllabusData.subjectCompletion?.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">By Subject</p>
                      {syllabusData.subjectCompletion.slice(0, 5).map((s: any) => (
                        <div key={s.subjectId} className="space-y-0.5">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-600 font-medium truncate max-w-[70%]">{s.subjectName}</span>
                            <span className="text-slate-500 shrink-0">{s.completedTopics}/{s.totalTopics} topics</span>
                          </div>
                          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${s.percentage}%` }}
                              transition={{ duration: 0.9, ease: "easeOut", delay: 0.5 }}
                              className={`h-full rounded-full ${s.percentage >= 75 ? "bg-emerald-500" : s.percentage >= 40 ? "bg-amber-400" : "bg-violet-500"}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-center text-muted-foreground py-2">No subject data yet — add curriculum maps to track progress.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Upcoming PTMs */}
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.85, type: "spring" }}>
          <div className="bg-white rounded-2xl border shadow-sm overflow-hidden h-full">
            <div className="p-4 border-b flex items-center justify-between bg-gray-50/60">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-indigo-100">
                  <CalendarClock size={16} className="text-indigo-600" />
                </div>
                <h3 className="font-semibold text-sm text-[#1e3a5f]">Upcoming PTMs</h3>
              </div>
              <button onClick={() => setLocation("/school/ptm")} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">View All <ChevronRight size={12} /></button>
            </div>
            <div className="p-4">
              {upcomingPtms.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center">
                    <CalendarClock size={22} className="text-indigo-300" />
                  </div>
                  <p className="text-sm text-muted-foreground">No upcoming PTM sessions</p>
                  <button onClick={() => setLocation("/school/ptm")} className="text-xs text-indigo-500 hover:underline">Schedule a session →</button>
                </div>
              ) : (
                <div className="space-y-2">
                  {upcomingPtms.map((s: any, i: number) => {
                    const dateObj = s.scheduledDate ? new Date(s.scheduledDate) : null;
                    const isToday = dateObj ? dateObj.toDateString() === new Date().toDateString() : false;
                    const isTomorrow = dateObj ? dateObj.toDateString() === new Date(Date.now() + 86400000).toDateString() : false;
                    const dayLabel = isToday ? "Today" : isTomorrow ? "Tomorrow" : dateObj ? dateObj.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "—";
                    const typeColor: Record<string, string> = { annual: "bg-violet-100 text-violet-700", mid_term: "bg-blue-100 text-blue-700", class_specific: "bg-sky-100 text-sky-700", emergency: "bg-rose-100 text-rose-700" };
                    const statusColor: Record<string, string> = { upcoming: "bg-emerald-100 text-emerald-700", scheduled: "bg-blue-100 text-blue-700", completed: "bg-slate-100 text-slate-600", cancelled: "bg-red-100 text-red-600" };
                    return (
                      <motion.div
                        key={s.id}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.35, delay: i * 0.07 }}
                        className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100"
                      >
                        <div className={`shrink-0 w-10 h-10 rounded-xl flex flex-col items-center justify-center text-center ${isToday ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-600"}`}>
                          {dateObj ? (
                            <>
                              <span className="text-[10px] font-semibold leading-none uppercase">{dateObj.toLocaleDateString(undefined, { month: "short" })}</span>
                              <span className="text-base font-bold leading-tight">{dateObj.getDate()}</span>
                            </>
                          ) : <CalendarClock size={16} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-700 truncate">{s.title}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${isToday ? "bg-rose-100 text-rose-600 font-bold" : "bg-slate-100 text-slate-500"}`}>{dayLabel}</span>
                            {s.startTime && <span className="text-[10px] text-slate-400">{s.startTime.slice(0, 5)}{s.endTime ? `–${s.endTime.slice(0, 5)}` : ""}</span>}
                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${typeColor[s.ptmType] ?? "bg-slate-100 text-slate-500"}`}>{(s.ptmType ?? "").replace(/_/g, " ")}</span>
                          </div>
                          {s.venue && <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1"><MapPin size={9} />{s.venue}</p>}
                        </div>
                        <span className={`shrink-0 text-[10px] font-semibold px-2 py-1 rounded-full ${statusColor[s.status] ?? "bg-slate-100 text-slate-500"}`}>{s.status}</span>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.div>

      </div>}

      {/* Announcements */}
      <SectionCard title="Recent Announcements" icon={Megaphone} delay={0.8}>
        <div className="space-y-1">
          {summary.recentAnnouncements?.map((ann, i) => (
            <motion.div
              key={ann.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="flex items-start gap-3 py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                <Megaphone size={14} className="text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{ann.title}</p>
                <p className="text-xs text-muted-foreground">
                  {ann.authorName ?? "Admin"} {new Date(ann.createdAt).toLocaleDateString()}
                </p>
              </div>
              <ChevronRight size={14} className="text-muted-foreground shrink-0 mt-1" />
            </motion.div>
          ))}
          {(!summary.recentAnnouncements || summary.recentAnnouncements.length === 0) && (
            <p className="text-sm text-muted-foreground text-center py-4">No recent announcements</p>
          )}
        </div>
      </SectionCard>
    </div>

      {/* ── Suspended Account Warning Popup ── */}
      <Dialog open={isSuspended && !warningDismissed} onOpenChange={() => {}}>
        <DialogContent className="max-w-md p-0 overflow-hidden" onPointerDownOutside={e => e.preventDefault()} onEscapeKeyDown={e => e.preventDefault()}>
          {/* Red header band */}
          <div className="bg-gradient-to-r from-red-600 to-red-500 px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-white/20">
                <ShieldOff size={22} className="text-white" />
              </div>
              <div>
                <h2 className="font-bold text-lg leading-tight">Account Suspended</h2>
                <p className="text-red-200 text-xs mt-0.5">Your subscription payment is overdue</p>
              </div>
            </div>
          </div>

          <div className="px-6 py-5 space-y-4">
            <p className="text-sm text-gray-700 leading-relaxed">
              Your school account has been suspended because an outstanding invoice was not paid by its due date.
              <br /><br />
              Platform features are <strong>read-only</strong> until payment is confirmed. Please pay the outstanding invoice to restore full access.
            </p>

            {/* Due info */}
            {sub?.invoices?.filter(i => i.status === "unpaid").length ? (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <p className="text-xs font-semibold text-red-700 mb-1 uppercase tracking-wider">Outstanding Invoice</p>
                <p className="text-sm text-red-800 font-medium">
                  PKR {(sub.invoices.find(i => i.status === "unpaid")?.amount ?? 0).toLocaleString()}
                  {sub.invoices.find(i => i.status === "unpaid")?.dueDate && (
                    <span className="text-red-500 text-xs ml-2 font-normal">
                      — was due {new Date(sub.invoices.find(i => i.status === "unpaid")!.dueDate!).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  )}
                </p>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 pt-1">
              <Button
                className="w-full bg-red-600 hover:bg-red-700 text-white gap-2"
                onClick={() => { setWarningDismissed(true); setLocation("/school/subscription"); }}
              >
                <Receipt size={14} /> View Invoice &amp; Pay
              </Button>
              <Button
                variant="ghost"
                className="w-full text-gray-500 hover:text-gray-700 text-sm"
                onClick={() => setWarningDismissed(true)}
              >
                Dismiss — I'll handle it later
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
