import { useGetAdminSummary, getGetAdminSummaryQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useMemo } from "react";
import { useLocation } from "wouter";
import {
  School, Building2, AlertCircle, Users,
  GraduationCap, UserCheck, Receipt, BookOpen, BarChart3,
  Activity, TrendingUp, TrendingDown,
  Shield, Wallet,
  ChartPie,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

function AnimatedNumber({ value, prefix = "", suffix = "" }: { value: number; prefix?: string; suffix?: string }) {
  return (
    <motion.span
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="tabular-nums"
    >
      {prefix}{value}{suffix}
    </motion.span>
  );
}

function StickerCard({
  title, value, subtitle, icon: Icon, color, gradient, delay = 0,
  trend, trendUp,
}: {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: React.ElementType;
  color: string;
  gradient: string;
  delay?: number;
  trend?: string;
  trendUp?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 30 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.5, delay, type: "spring", stiffness: 120 }}
      whileHover={{ scale: 1.03, y: -4, transition: { duration: 0.2 } }}
      className="h-full"
    >
      <div className={`relative overflow-hidden rounded-2xl border-0 shadow-lg ${gradient} text-white p-5 h-full flex flex-col`}>
        <div className="absolute top-2 right-2 opacity-15">
          <Icon size={56} strokeWidth={1.2} />
        </div>
        <div className="relative z-10 flex-1 flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <div className={`p-1.5 rounded-lg bg-white/20 backdrop-blur-sm`}>
              <Icon size={14} />
            </div>
            <span className="text-xs font-medium opacity-90 uppercase tracking-wider">{title}</span>
          </div>
          <div className="text-3xl font-bold tracking-tight mt-auto">
            {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
          </div>
          {subtitle && (
            <div className="mt-1 text-xs opacity-80">{subtitle}</div>
          )}
          {trend && (
            <div className={`mt-2 flex items-center gap-1 text-xs font-semibold ${trendUp ? "text-emerald-300" : "text-rose-300"}`}>
              {trendUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {trend}
            </div>
          )}
        </div>
        <div className={`absolute bottom-0 left-0 h-1 w-full ${color}`} />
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
          <div className="p-1.5 rounded-lg bg-[#4f46e5]/10">
            <Icon size={16} className="text-[#4f46e5]" />
          </div>
          <h3 className="font-semibold text-sm text-[#4f46e5]">{title}</h3>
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

export default function PlatformDashboard() {
  const { data: summary, isLoading } = useGetAdminSummary({ query: { queryKey: getGetAdminSummaryQueryKey() } });
  const [, navigate] = useLocation();

  const schoolStatusData = useMemo(() => {
    if (!summary) return [];
    return (summary.schoolsByStatus ?? [])
      .filter((s) => s.count > 0)
      .map((s) => ({ name: s.status, value: s.count, color: s.status === "active" ? "#10b981" : s.status === "trial" ? "#f59e0b" : s.status === "suspended" ? "#ef4444" : "#6366f1" }));
  }, [summary]);

  const peopleData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Students", value: summary.totalStudents ?? 0, color: "#3b82f6" },
      { name: "Staff", value: summary.totalStaff ?? 0, color: "#8b5cf6" },
      { name: "Guardians", value: summary.totalGuardians ?? 0, color: "#f59e0b" },
      { name: "Admins", value: summary.totalAdmins ?? 0, color: "#10b981" },
      { name: "Teachers", value: summary.totalTeachers ?? 0, color: "#ec4899" },
    ].filter((d) => d.value > 0);
  }, [summary]);

  const planPieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Active", value: summary.activePlans ?? 0, color: "#10b981" },
      { name: "Inactive", value: (summary.totalPlans ?? 0) - (summary.activePlans ?? 0), color: "#94a3b8" },
    ].filter((d) => d.value > 0);
  }, [summary]);

  if (isLoading || !summary) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-xl bg-[#4f46e5]/10">
            <Activity size={22} className="text-[#4f46e5]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#4f46e5]">Platform Dashboard</h1>
            <p className="text-sm text-muted-foreground">Loading platform overview...</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(12)].map((_, i) => (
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

  const s = summary;
  const totalPeople = (s.totalStudents ?? 0) + (s.totalStaff ?? 0) + (s.totalGuardians ?? 0);
  const maxPeople = Math.max(totalPeople, 1);
  const maxSchools = Math.max(s.totalSchools ?? 1, 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-xl bg-[#4f46e5]/10">
          <Activity size={22} className="text-[#4f46e5]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#4f46e5]">Platform Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview of all schools, subscriptions, and people</p>
        </div>
      </div>

      {/* ── Sticker Cards ───────────────────────────── */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StickerCard
          title="Total Schools" value={s.totalSchools}
          subtitle={`${s.trialSchools ?? 0} on trial, ${s.suspendedSchools ?? 0} suspended`}
          icon={School} color="bg-[#4f46e5]" gradient="bg-gradient-to-br from-[#4f46e5] to-[#6366f1]"
          delay={0}
        />
        <StickerCard
          title="Active Subscriptions" value={s.activeSubscriptions ?? 0}
          subtitle={`${s.totalSchools ?? 0} total schools`}
          icon={Shield} color="bg-emerald-500" gradient="bg-gradient-to-br from-emerald-500 to-emerald-600"
          delay={0.1}
        />
        <StickerCard
          title="Monthly Revenue" value={`PKR ${(s.currentMonthRevenue ?? 0).toLocaleString()}`}
          subtitle="Collected this month"
          icon={Wallet} color="bg-violet-500" gradient="bg-gradient-to-br from-violet-500 to-violet-600"
          delay={0.2}
        />
        <StickerCard
          title="Unpaid Amount" value={`PKR ${(s.unpaidAmount ?? 0).toLocaleString()}`}
          subtitle={`${s.unpaidInvoices ?? 0} invoices pending`}
          icon={AlertCircle} color="bg-rose-500" gradient="bg-gradient-to-br from-rose-500 to-rose-600"
          delay={0.3}
        />
        <StickerCard
          title="Total Plans" value={s.totalPlans ?? 0}
          subtitle={`${s.activePlans ?? 0} active plans`}
          icon={BookOpen} color="bg-cyan-500" gradient="bg-gradient-to-br from-cyan-500 to-cyan-600"
          delay={0.4}
        />
        <StickerCard
          title="Total People" value={totalPeople}
          subtitle={`${s.totalStudents ?? 0} students, ${s.totalStaff ?? 0} staff`}
          icon={Users} color="bg-amber-500" gradient="bg-gradient-to-br from-amber-500 to-amber-600"
          delay={0.5}
        />
        <StickerCard
          title="Total Memberships" value={s.totalMemberships ?? 0}
          subtitle={`${s.totalAdmins ?? 0} admins, ${s.totalTeachers ?? 0} teachers`}
          icon={UserCheck} color="bg-indigo-500" gradient="bg-gradient-to-br from-indigo-500 to-indigo-600"
          delay={0.6}
        />
        <StickerCard
          title="Total Guardians" value={s.totalGuardians ?? 0}
          subtitle="Family members"
          icon={GraduationCap} color="bg-pink-500" gradient="bg-gradient-to-br from-pink-500 to-pink-600"
          delay={0.7}
        />
      </div>

      {/* ── Row: Schools status + Revenue + Plans ── */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Schools by Status */}
        <SectionCard title="Schools by Status" icon={ChartPie} delay={0.2}>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={schoolStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  paddingAngle={4}
                  dataKey="value"
                  nameKey="name"
                >
                  {schoolStatusData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-3">
            <MiniBar value={s.activeSubscriptions ?? 0} max={maxSchools} color="bg-emerald-500" label="Active" />
            <MiniBar value={s.trialSchools ?? 0} max={maxSchools} color="bg-amber-500" label="Trial" />
            <MiniBar value={s.suspendedSchools ?? 0} max={maxSchools} color="bg-rose-500" label="Suspended" />
          </div>
        </SectionCard>

        {/* Revenue */}
        <SectionCard title="Revenue Over Time" icon={BarChart3} delay={0.3} className="lg:col-span-2">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.revenueByMonth ?? []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => v.toLocaleString()} />
                <Tooltip contentStyle={{ borderRadius: "8px" }} />
                <Bar dataKey="amount" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* ── Row: Plans + People + Recent Invoices ── */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Plans */}
        <SectionCard title="Subscription Plans" icon={ChartPie} delay={0.4}>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={planPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={65}
                  paddingAngle={4}
                  dataKey="value"
                  nameKey="name"
                >
                  {planPieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-3">
            <MiniBar value={s.activePlans ?? 0} max={Math.max(s.totalPlans ?? 1, 1)} color="bg-emerald-500" label="Active" />
            <MiniBar value={(s.totalPlans ?? 0) - (s.activePlans ?? 0)} max={Math.max(s.totalPlans ?? 1, 1)} color="bg-slate-400" label="Inactive" />
          </div>
          <div className="mt-3 border rounded-md overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="text-xs">Plan</TableHead>
                  <TableHead className="text-xs">Price</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(s.plans ?? []).slice(0, 5).map((plan) => (
                  <TableRow key={plan.id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate("/plans")}>
                    <TableCell className="text-sm font-medium">{plan.name}</TableCell>
                    <TableCell className="text-sm"><span className="text-[9px] text-muted-foreground align-super mr-0.5">PKR</span>{(plan.monthlyPrice ?? 0).toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={plan.active ? "default" : "secondary"} className="text-xs">
                        {plan.active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {(s.plans ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-4">No plans</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </SectionCard>

        {/* People */}
        <SectionCard title="People Breakdown" icon={ChartPie} delay={0.5}>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={peopleData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={65}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                >
                  {peopleData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-3">
            <MiniBar value={s.totalStudents ?? 0} max={maxPeople} color="bg-blue-500" label="Students" />
            <MiniBar value={s.totalStaff ?? 0} max={maxPeople} color="bg-violet-500" label="Staff" />
            <MiniBar value={s.totalGuardians ?? 0} max={maxPeople} color="bg-amber-500" label="Guardians" />
            <MiniBar value={s.totalAdmins ?? 0} max={maxPeople} color="bg-emerald-500" label="Admins" />
            <MiniBar value={s.totalTeachers ?? 0} max={maxPeople} color="bg-pink-500" label="Teachers" />
          </div>
        </SectionCard>

        {/* Recent Invoices */}
        <SectionCard title="Recent Invoices" icon={Receipt} delay={0.6}>
          <div className="border rounded-md overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="text-xs">School</TableHead>
                  <TableHead className="text-xs">Amount</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(s.recentInvoices ?? []).map((inv) => (
                  <TableRow key={inv.id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate("/billing")}>
                    <TableCell className="text-sm font-medium truncate max-w-[120px]">{inv.schoolName ?? "—"}</TableCell>
                    <TableCell className="text-sm"><span className="text-[9px] text-muted-foreground align-super mr-0.5">PKR</span>{(inv.amount ?? 0).toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge
                        variant={inv.status === "paid" ? "default" : inv.status === "unpaid" ? "destructive" : "secondary"}
                        className="text-xs"
                      >
                        {inv.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {(s.recentInvoices ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-4">No recent invoices</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>

      {/* ── Recent Schools ─────────────────────────── */}
      <SectionCard title="Recent Schools" icon={Building2} delay={0.7}>
        <div className="border rounded-md overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="text-xs">Name</TableHead>
                <TableHead className="text-xs">Status</TableHead>
                <TableHead className="text-xs">Monthly Price</TableHead>
                <TableHead className="text-xs">Students</TableHead>
                <TableHead className="text-xs">Staff</TableHead>
                <TableHead className="text-xs">Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(s.recentSchools ?? []).map((school) => (
                <TableRow key={school.id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate("/schools")}>
                  <TableCell className="text-sm font-medium">{school.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={school.subscriptionStatus === "active" ? "default" : school.subscriptionStatus === "trial" ? "secondary" : "destructive"}
                      className="text-xs capitalize"
                    >
                      {school.subscriptionStatus}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm"><span className="text-[9px] text-muted-foreground align-super mr-0.5">PKR</span>{(school.monthlyPrice ?? 0).toLocaleString()}</TableCell>
                  <TableCell className="text-sm">{school.studentCount ?? 0}</TableCell>
                  <TableCell className="text-sm">{school.staffCount ?? 0}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(school.createdAt).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
              {(s.recentSchools ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-4">No schools yet</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
