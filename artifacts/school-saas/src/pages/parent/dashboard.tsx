import {
  useGetParentSummary,
  getGetParentSummaryQueryKey,
  useListFeeInvoices,
  getListFeeInvoicesQueryKey,
  useListExams,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Users, AlertCircle, CheckCircle, ArrowRight,
  CalendarDays, GraduationCap, Megaphone, AlertTriangle,
  ChevronRight, MessageSquare, BarChart2, Clock, Receipt,
  TrendingUp, CreditCard,
} from "lucide-react";
import { RingProgress, SectionHeader, EmptyState } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function gradeLetter(pct: number) {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= 50) return "D";
  return "F";
}

function attendanceColor(rate: number) {
  if (rate >= 90) return "#22c55e";
  if (rate >= 75) return "#f59e0b";
  return "#ef4444";
}

function gradeColor(pct: number) {
  if (pct >= 80) return "#6d28d9";
  if (pct >= 60) return "#f59e0b";
  return "#ef4444";
}

function todayLabel() {
  return new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export default function ParentDashboard() {
  const { isEnabled } = useModuleVisibility();
  const { data: summary, isLoading } = useGetParentSummary({
    query: { queryKey: getGetParentSummaryQueryKey() },
  });
  const { data: invoices } = useListFeeInvoices(
    {},
    { query: { queryKey: getListFeeInvoicesQueryKey() } },
  );
  const { data: exams } = useListExams(
    {},
    { query: { queryKey: getListExamsQueryKey() } },
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-2xl" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {[1,2].map(i => <Skeleton key={i} className="h-52 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const s = summary ?? { parentName: "Parent", children: [] as any[] };
  const children: any[] = s.children ?? [];
  const totalDue = children.reduce((acc: number, c: any) => acc + (c.feesDue ?? 0), 0);
  const today = new Date().toISOString().slice(0, 10);

  const upcomingExams = exams
    ?.filter((e) => e.date && e.date >= today && e.status !== "draft")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 6) ?? [];

  const unpaidInvoices = invoices?.filter((i) => i.status !== "paid") ?? [];
  const totalPaid = invoices?.reduce((acc, i) => acc + i.amountPaid, 0) ?? 0;

  return (
    <div className="space-y-6">

      {/* ── Fee Alert ──────────────────────────────────── */}
      {totalDue > 0 && isEnabled("parent", "fee_payments") && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 to-rose-50">
          <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={16} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-800">
              PKR {totalDue.toLocaleString()} outstanding — {unpaidInvoices.length} unpaid invoice{unpaidInvoices.length !== 1 ? "s" : ""}
            </p>
            <p className="text-xs text-red-500 mt-0.5">Please settle fees to avoid academic disruption.</p>
          </div>
          <Link href="/fee-payments">
            <button type="button" className="shrink-0 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
              Pay Now
            </button>
          </Link>
        </div>
      )}

      {/* ── Hero Banner ────────────────────────────────── */}
      <div
        className="rounded-2xl px-6 py-6 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #065f46 0%, #0f766e 50%, #0d9488 100%)" }}
      >
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: "radial-gradient(circle at 80% 20%, white 0%, transparent 50%), radial-gradient(circle at 20% 80%, white 0%, transparent 40%)",
        }} />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-emerald-200 text-sm font-medium">{getGreeting()} 👋</p>
            <h1 className="text-2xl font-bold tracking-tight mt-0.5">{s.parentName}</h1>
            <p className="text-emerald-200 text-sm mt-1">{todayLabel()}</p>
            <p className="text-emerald-100/80 text-xs mt-2">
              {children.length
                ? `Monitoring ${children.length} child${children.length !== 1 ? "ren" : ""}`
                : "No children linked yet"}
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <div className="bg-white/10 backdrop-blur rounded-xl px-4 py-3 text-center border border-white/20 min-w-[72px]">
              <p className="text-2xl font-bold">{children.length}</p>
              <p className="text-[11px] text-emerald-200 mt-0.5">Children</p>
            </div>
            {totalDue > 0 && (
              <div className="bg-red-500/20 backdrop-blur rounded-xl px-4 py-3 text-center border border-red-300/30 min-w-[80px]">
                <AlertCircle size={13} className="text-red-300 mx-auto mb-0.5" />
                <p className="text-sm font-bold text-red-200 leading-tight">PKR</p>
                <p className="text-sm font-bold text-white leading-tight">{(totalDue / 1000).toFixed(0)}k</p>
                <p className="text-[10px] text-red-300 mt-0.5">Due</p>
              </div>
            )}
            {totalDue === 0 && (
              <div className="bg-white/10 backdrop-blur rounded-xl px-4 py-3 text-center border border-emerald-300/30 min-w-[72px]">
                <CheckCircle size={13} className="text-emerald-300 mx-auto mb-0.5" />
                <p className="text-sm font-bold text-white">Fees</p>
                <p className="text-[10px] text-emerald-200 mt-0.5">All Clear</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Children Cards ─────────────────────────────── */}
      {isEnabled("parent", "children") && (
        <>
          {children.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {children.map((child: any) => (
                <div key={child.studentId} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden group hover:shadow-md hover:border-emerald-200 transition-all">
                  {/* Card header */}
                  <div
                    className="px-5 pt-5 pb-4"
                    style={{ background: "linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)" }}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-600 flex items-center justify-center shrink-0 text-white font-bold text-lg">
                        {child.name?.charAt(0)?.toUpperCase() ?? "?"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-800 truncate">{child.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{child.className ?? "Class not assigned"}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {child.attendanceRate >= 90 ? (
                            <span className="flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full font-medium">
                              <CheckCircle size={9} /> Good attendance
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] text-red-700 bg-red-100 px-2 py-0.5 rounded-full font-medium">
                              <AlertCircle size={9} /> Low attendance
                            </span>
                          )}
                          {child.feesDue > 0 && (
                            <span className="flex items-center gap-1 text-[10px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-medium">
                              <AlertCircle size={9} /> Fee due
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Metrics row */}
                  <div className="px-5 py-4 border-y border-slate-100 flex items-center justify-around">
                    {isEnabled("parent", "attendance_view") && (
                      <div className="flex flex-col items-center gap-1">
                        <RingProgress
                          value={child.attendanceRate}
                          max={100}
                          size={60}
                          color={attendanceColor(child.attendanceRate)}
                          label={`${child.attendanceRate}%`}
                          sub="Attend."
                        />
                      </div>
                    )}
                    {isEnabled("parent", "performance_view") && (
                      <div className="flex flex-col items-center gap-1">
                        <RingProgress
                          value={child.averagePercent ?? 0}
                          max={100}
                          size={60}
                          color={gradeColor(child.averagePercent ?? 0)}
                          label={child.averagePercent != null ? `${child.averagePercent}%` : "—"}
                          sub="Grade"
                        />
                      </div>
                    )}
                    {isEnabled("parent", "fee_payments") && (
                      <div className="text-center">
                        <p className={`text-base font-bold ${child.feesDue > 0 ? "text-red-600" : "text-emerald-600"}`}>
                          {child.feesDue > 0 ? `PKR ${child.feesDue.toLocaleString()}` : "✓ Clear"}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Fees</p>
                        {child.averagePercent != null && (
                          <p className="text-[10px] font-bold text-purple-600 mt-1">
                            {gradeLetter(child.averagePercent)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Grade progress bar */}
                  {isEnabled("parent", "performance_view") && child.averagePercent != null && (
                    <div className="px-5 pt-3 pb-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] text-slate-500">Academic score</span>
                        <span className="text-[11px] font-bold" style={{ color: gradeColor(child.averagePercent) }}>
                          {child.averagePercent}% · {gradeLetter(child.averagePercent)}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full transition-all"
                          style={{
                            width: `${Math.min(child.averagePercent, 100)}%`,
                            background: gradeColor(child.averagePercent),
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="px-5 py-3">
                    <Link href={`/children/${child.studentId}`}>
                      <button type="button" className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200 rounded-xl py-2 hover:bg-emerald-50 transition-colors">
                        View Full Profile <ArrowRight size={12} />
                      </button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No children linked"
              sub="Contact school administration to link your children to your account."
              icon={<Users size={40} />}
            />
          )}
        </>
      )}

      {/* ── Two-column info row ────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">

        {/* Upcoming Exams / Date Sheet */}
        {(isEnabled("parent", "date_sheet") || isEnabled("parent", "children")) && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <SectionHeader
              title="Upcoming Exams"
              sub="Scheduled assessments for your children"
              action={<CalendarDays size={15} className="text-slate-400" />}
            />
            {upcomingExams.length > 0 ? (
              <div className="space-y-2 mt-2">
                {upcomingExams.map((exam: any) => {
                  const examDate = exam.date ? new Date(exam.date) : null;
                  const daysAway = examDate
                    ? Math.ceil((examDate.getTime() - new Date().getTime()) / 86400000)
                    : null;
                  return (
                    <div key={exam.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div
                        className="shrink-0 w-11 h-11 rounded-xl flex flex-col items-center justify-center text-white"
                        style={{ background: daysAway != null && daysAway <= 3 ? "#dc2626" : "#065f46" }}
                      >
                        {examDate ? (
                          <>
                            <p className="text-[9px] font-semibold leading-none opacity-80">
                              {examDate.toLocaleString("default", { month: "short" }).toUpperCase()}
                            </p>
                            <p className="text-base font-bold leading-tight">{examDate.getDate()}</p>
                          </>
                        ) : <CalendarDays size={14} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-slate-800 truncate">{exam.name}</p>
                        <p className="text-xs text-slate-400">
                          {exam.maxMarks ? `${exam.maxMarks} marks` : ""}
                          {exam.category ? ` · ${exam.category}` : ""}
                        </p>
                      </div>
                      {daysAway !== null && (
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                          daysAway <= 3 ? "bg-red-100 text-red-700" :
                          daysAway <= 7 ? "bg-amber-100 text-amber-700" :
                          "bg-emerald-100 text-emerald-700"
                        }`}>
                          {daysAway === 0 ? "Today" : daysAway === 1 ? "Tomorrow" : `${daysAway}d`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="No upcoming exams" sub="No assessments scheduled in the near future." />
            )}
          </div>
        )}

        {/* Fee Summary */}
        {isEnabled("parent", "fee_payments") && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <SectionHeader
              title="Fee Summary"
              sub="Payment status overview"
              action={
                <Link href="/fee-payments">
                  <span className="text-xs text-emerald-600 hover:underline cursor-pointer font-medium">Pay fees →</span>
                </Link>
              }
            />
            <div className="grid grid-cols-2 gap-3 mt-2 mb-4">
              <div className="rounded-2xl bg-gradient-to-br from-red-50 to-rose-50 border border-red-100 p-4 text-center">
                <p className="text-[10px] text-red-500 font-semibold uppercase tracking-wide">Outstanding</p>
                <p className="text-xl font-bold text-red-700 mt-1">PKR {totalDue.toLocaleString()}</p>
                <p className="text-[11px] text-red-400 mt-0.5">{unpaidInvoices.length} pending</p>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-100 p-4 text-center">
                <p className="text-[10px] text-emerald-600 font-semibold uppercase tracking-wide">Paid</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">PKR {totalPaid.toLocaleString()}</p>
                <p className="text-[11px] text-emerald-400 mt-0.5">
                  {invoices?.filter(i => i.status === "paid").length ?? 0} invoices
                </p>
              </div>
            </div>
            {unpaidInvoices.length === 0 ? (
              <div className="flex items-center gap-2 py-2 text-emerald-600">
                <CheckCircle size={16} />
                <p className="text-sm font-medium">All fees are paid — great job!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {unpaidInvoices.slice(0, 3).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-700 truncate">{inv.description}</p>
                      <p className="text-[11px] text-slate-400">
                        Due: {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-red-600 shrink-0">
                      PKR {(inv.amount - inv.amountPaid).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Academic Standing ──────────────────────────── */}
      {isEnabled("parent", "performance_view") && children.filter((c: any) => c.averagePercent != null).length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <SectionHeader
            title="Academic Standing"
            sub="Current average grade per child"
            action={<GraduationCap size={15} className="text-slate-400" />}
          />
          <div className="space-y-4 mt-3">
            {children.filter((c: any) => c.averagePercent != null).map((child: any, i: number) => (
              <div key={i} className="flex items-center gap-4">
                <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center shrink-0 font-bold text-purple-700 text-sm">
                  {child.name?.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-sm font-semibold text-slate-800 truncate">{child.name}</p>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <span className="text-xs text-slate-400">{child.className}</span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                        style={{
                          color: gradeColor(child.averagePercent),
                          background: gradeColor(child.averagePercent) + "18",
                        }}>
                        {child.averagePercent}% · {gradeLetter(child.averagePercent)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all"
                      style={{
                        width: `${Math.min(child.averagePercent, 100)}%`,
                        background: gradeColor(child.averagePercent),
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Attendance View per child ──────────────────── */}
      {isEnabled("parent", "attendance_view") && children.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <SectionHeader
            title="Attendance Overview"
            sub="Monthly attendance rate per child"
            action={<TrendingUp size={15} className="text-slate-400" />}
          />
          <div className="space-y-4 mt-3">
            {children.map((child: any, i: number) => {
              const rate = child.attendanceRate ?? 0;
              const color = attendanceColor(rate);
              return (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-white text-sm"
                    style={{ background: color }}>
                    {child.name?.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-sm font-semibold text-slate-800 truncate">{child.name}</p>
                      <span className="text-xs font-bold shrink-0 ml-2" style={{ color }}>
                        {rate}% {rate >= 90 ? "✓" : rate >= 75 ? "⚠" : "✗"}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div className="h-2 rounded-full transition-all" style={{ width: `${Math.min(rate, 100)}%`, background: color }} />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {rate >= 90 ? "Excellent — Keep it up!" : rate >= 75 ? "Acceptable — room to improve" : "Needs attention — contact school"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Bottom action strips ───────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {isEnabled("parent", "timetable") && (
          <Link href="/children">
            <div className="rounded-2xl px-4 py-4 flex items-center gap-3 border border-slate-100 bg-white shadow-sm hover:border-emerald-200 hover:shadow-md transition-all cursor-pointer group">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
                <Clock size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-slate-800">Timetable</p>
                <p className="text-xs text-slate-400">View child's weekly schedule</p>
              </div>
              <ChevronRight size={14} className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </div>
          </Link>
        )}
        {isEnabled("parent", "ptm") && (
          <Link href="/ptm">
            <div className="rounded-2xl px-4 py-4 flex items-center gap-3 border border-slate-100 bg-white shadow-sm hover:border-emerald-200 hover:shadow-md transition-all cursor-pointer group">
              <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
                <Users size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-slate-800">PTM</p>
                <p className="text-xs text-slate-400">Parent-teacher meeting schedule</p>
              </div>
              <ChevronRight size={14} className="text-slate-300 group-hover:text-teal-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </div>
          </Link>
        )}
        {isEnabled("parent", "messages") && (
          <Link href="/messages">
            <div className="rounded-2xl px-4 py-4 flex items-center gap-3 border border-slate-100 bg-white shadow-sm hover:border-blue-200 hover:shadow-md transition-all cursor-pointer group">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                <MessageSquare size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-slate-800">Messages</p>
                <p className="text-xs text-slate-400">Chat with teachers and staff</p>
              </div>
              <ChevronRight size={14} className="text-slate-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </div>
          </Link>
        )}
      </div>

      {/* ── Announcements ──────────────────────────────── */}
      {isEnabled("parent", "announcements") && (
        <Link href="/announcements">
          <div className="rounded-2xl px-5 py-4 flex items-center justify-between gap-4 border border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50 hover:border-emerald-300 transition-all cursor-pointer group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
                <Megaphone size={18} className="text-white" />
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">School Announcements</p>
                <p className="text-xs text-slate-500">Stay updated with school news and notices</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-emerald-400 group-hover:translate-x-1 transition-transform shrink-0" />
          </div>
        </Link>
      )}
    </div>
  );
}
