import {
  useGetTeacherSummary,
  getGetTeacherSummaryQueryKey,
  useListExams,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  School, Users, Calendar, BookOpen, Megaphone, ClipboardCheck,
  AlertTriangle, TrendingUp, FileText, DollarSign, UserSearch,
  CalendarDays, MessageSquare, Award, FlaskConical, BarChart2,
  ChevronRight, Clock, Banknote, WalletCards, PenLine, Layers,
} from "lucide-react";
import { RingProgress, SectionHeader, EmptyState } from "@/components/portal";
import { Link } from "wouter";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function todayLabel() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });
}

interface ModuleCardProps {
  title: string;
  desc: string;
  icon: React.ReactNode;
  href: string;
  color: string;
  badge?: string | number;
  badgeVariant?: "red" | "amber" | "green" | "blue";
}
function ModuleCard({ title, desc, icon, href, color, badge, badgeVariant = "blue" }: ModuleCardProps) {
  const badgeColors: Record<string, string> = {
    red: "bg-red-100 text-red-700",
    amber: "bg-amber-100 text-amber-700",
    green: "bg-emerald-100 text-emerald-700",
    blue: "bg-violet-100 text-violet-700",
  };
  return (
    <Link href={href}>
      <div className="group bg-white rounded-2xl border border-slate-100 shadow-sm p-5 hover:shadow-md hover:border-violet-200 transition-all cursor-pointer h-full flex flex-col">
        <div className="flex items-start justify-between mb-4">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ background: color }}
          >
            {icon}
          </div>
          {badge !== undefined && (
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badgeColors[badgeVariant]}`}>
              {badge}
            </span>
          )}
        </div>
        <p className="font-semibold text-slate-800 text-sm mb-1">{title}</p>
        <p className="text-xs text-slate-400 flex-1 leading-relaxed">{desc}</p>
        <div className="mt-3 flex items-center gap-1 text-xs font-medium text-violet-600 group-hover:gap-2 transition-all">
          Open <ChevronRight size={12} />
        </div>
      </div>
    </Link>
  );
}

interface StatPillProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}
function StatPill({ label, value, icon, color }: StatPillProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm px-5 py-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ background: color }}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-slate-800 leading-none">{value}</p>
        <p className="text-xs text-slate-400 mt-0.5 truncate">{label}</p>
      </div>
    </div>
  );
}

export default function TeacherDashboard() {
  const { isEnabled } = useModuleVisibility();
  const { data: summary, isLoading } = useGetTeacherSummary({
    query: { queryKey: getGetTeacherSummaryQueryKey() },
  });
  const { data: exams } = useListExams(
    {},
    { query: { queryKey: getListExamsQueryKey() } },
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const s = summary ?? {
    teacherName: "Teacher",
    classCount: 0,
    studentCount: 0,
    todayTimetable: [] as any[],
    classes: [] as any[],
  };

  const todayCount = s.todayTimetable?.length ?? 0;
  const today = new Date().toISOString().slice(0, 10);

  const pendingGrading = exams?.filter(
    (e) => (e.status === "published" || e.status === "scheduled") &&
      (!e.date || e.date <= today),
  ).length ?? 0;

  const upcomingExams = exams
    ?.filter((e) => e.date && e.date > today && e.status !== "draft")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 5) ?? [];

  return (
    <div className="space-y-6">

      {/* ── Hero Banner ────────────────────────────────── */}
      <div
        className="rounded-2xl px-6 py-6 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #4f1fbd 0%, #7c3aed 50%, #6d28d9 100%)" }}
      >
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: "radial-gradient(circle at 80% 20%, white 0%, transparent 50%), radial-gradient(circle at 20% 80%, white 0%, transparent 40%)",
        }} />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-violet-200 text-sm font-medium">{getGreeting()} 👋</p>
            <h1 className="text-2xl font-bold tracking-tight mt-0.5">{s.teacherName}</h1>
            <p className="text-violet-200 text-sm mt-1">{todayLabel()}</p>
            <p className="text-violet-100/80 text-xs mt-2">
              {todayCount > 0
                ? `${todayCount} class${todayCount !== 1 ? "es" : ""} scheduled today`
                : "No classes scheduled for today"}
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <div className="bg-white/10 backdrop-blur rounded-xl px-4 py-3 text-center border border-white/20 min-w-[72px]">
              <p className="text-2xl font-bold">{s.classCount}</p>
              <p className="text-[11px] text-violet-200 mt-0.5">Classes</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl px-4 py-3 text-center border border-white/20 min-w-[72px]">
              <p className="text-2xl font-bold">{s.studentCount}</p>
              <p className="text-[11px] text-violet-200 mt-0.5">Students</p>
            </div>
            {pendingGrading > 0 && (
              <div className="bg-amber-400/20 backdrop-blur rounded-xl px-4 py-3 text-center border border-amber-300/40 min-w-[72px]">
                <AlertTriangle size={14} className="text-amber-300 mx-auto mb-0.5" />
                <p className="text-2xl font-bold text-amber-200">{pendingGrading}</p>
                <p className="text-[11px] text-amber-300 mt-0.5">Pending</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Stat Pills ─────────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isEnabled("teacher", "classes") && (
          <StatPill label="My Classes" value={s.classCount} icon={<School size={18} />} color="#7c3aed" />
        )}
        {isEnabled("teacher", "classes") && (
          <StatPill label="Total Students" value={s.studentCount} icon={<Users size={18} />} color="#0e7490" />
        )}
        {isEnabled("teacher", "timetable") && (
          <StatPill label="Today's Classes" value={todayCount} icon={<Clock size={18} />} color="#059669" />
        )}
        {isEnabled("teacher", "grades") && (
          <StatPill
            label="Pending Grading"
            value={pendingGrading}
            icon={<ClipboardCheck size={18} />}
            color={pendingGrading > 0 ? "#b45309" : "#16a34a"}
          />
        )}
      </div>

      {/* ── Today's Schedule ───────────────────────────── */}
      {isEnabled("teacher", "timetable") && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <SectionHeader
            title="Today's Schedule"
            sub={todayLabel()}
            action={
              <Link href="/teacher/timetable">
                <span className="text-xs text-violet-600 hover:underline cursor-pointer font-medium">Full timetable →</span>
              </Link>
            }
          />
          {todayCount > 0 ? (
            <div className="space-y-2 mt-1">
              {s.todayTimetable.map((e: any, i: number) => (
                <div key={e.id ?? i} className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-100 group hover:border-violet-200 hover:bg-violet-50/30 transition-all">
                  <div className="text-center min-w-[54px] shrink-0">
                    <p className="text-xs font-bold text-violet-700">{e.startTime}</p>
                    <p className="text-[10px] text-slate-400">{e.endTime}</p>
                  </div>
                  <div className="w-px h-8 bg-violet-200 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-800 truncate">{e.subjectName ?? "Lesson"}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {e.className ?? "Class"}{e.room ? ` · Room ${e.room}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {isEnabled("teacher", "attendance") && (
                      <Link href={`/teacher/attendance?classId=${e.classId ?? ""}`}>
                        <span className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium hover:bg-emerald-100 cursor-pointer whitespace-nowrap">
                          Attendance
                        </span>
                      </Link>
                    )}
                    <span className="text-xs px-2 py-1 rounded-full bg-violet-100 text-violet-700 font-bold whitespace-nowrap">
                      P{i + 1}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No classes today" sub="Free day — check your full timetable for the week." />
          )}
        </div>
      )}

      {/* ── Module Cards Grid ──────────────────────────── */}
      {(() => {
        const cards = [
          isEnabled("teacher", "classes") && {
            title: "My Classes",
            desc: `${s.classCount} class${s.classCount !== 1 ? "es" : ""} assigned · ${s.studentCount} students total`,
            icon: <School size={20} />,
            href: "/teacher/classes",
            color: "#7c3aed",
            badge: s.classCount,
            badgeVariant: "blue" as const,
          },
          isEnabled("teacher", "attendance") && {
            title: "Mark Attendance",
            desc: "Take daily roll call for your classes. Quick and simple.",
            icon: <ClipboardCheck size={20} />,
            href: "/teacher/attendance",
            color: "#059669",
          },
          isEnabled("teacher", "grades") && {
            title: "Grade Entry",
            desc: "Enter and manage student exam grades and results.",
            icon: <BookOpen size={20} />,
            href: "/teacher/grades",
            color: "#0e7490",
            badge: pendingGrading > 0 ? `${pendingGrading} pending` : "Up to date",
            badgeVariant: pendingGrading > 0 ? "amber" as const : "green" as const,
          },
          isEnabled("teacher", "curriculum") && {
            title: "Curriculum",
            desc: "Manage lesson plans, syllabi and curriculum resources.",
            icon: <Layers size={20} />,
            href: "/curriculum",
            color: "#7c3aed",
          },
          isEnabled("teacher", "performance_tests") && {
            title: "Performance Tests",
            desc: "View, create and manage class performance test records.",
            icon: <FlaskConical size={20} />,
            href: "/teacher/grades",
            color: "#be185d",
          },
          isEnabled("teacher", "add_test") && {
            title: "Add Test",
            desc: "Create a new performance test or quiz for your classes.",
            icon: <PenLine size={20} />,
            href: "/teacher/grades",
            color: "#7c3aed",
          },
          isEnabled("teacher", "date_sheet") && {
            title: "Date Sheet",
            desc: `${upcomingExams.length} upcoming exam${upcomingExams.length !== 1 ? "s" : ""} — view schedule`,
            icon: <CalendarDays size={20} />,
            href: "/date-sheet",
            color: "#b45309",
            badge: upcomingExams.length || undefined,
            badgeVariant: "amber" as const,
          },
          isEnabled("teacher", "exam_results") && {
            title: "Exam Results",
            desc: "View and enter final exam results for your assigned classes.",
            icon: <Award size={20} />,
            href: "/teacher/grades",
            color: "#1d4ed8",
          },
          isEnabled("teacher", "fee_view") && {
            title: "Fee View",
            desc: "Check student fee payment status across your classes.",
            icon: <WalletCards size={20} />,
            href: "/school/fees",
            color: "#0f766e",
          },
          isEnabled("teacher", "payroll_view") && {
            title: "Payroll View",
            desc: "View your salary slips and payroll history.",
            icon: <Banknote size={20} />,
            href: "/payroll",
            color: "#15803d",
          },
          isEnabled("teacher", "student_profiles") && {
            title: "Student Profiles",
            desc: "Browse profiles of students in your assigned classes.",
            icon: <UserSearch size={20} />,
            href: "/school/students",
            color: "#6d28d9",
          },
          isEnabled("teacher", "leave_requests") && {
            title: "Leave Requests",
            desc: "Submit leave applications and track approval status.",
            icon: <FileText size={20} />,
            href: "/school/staff",
            color: "#b91c1c",
          },
          isEnabled("teacher", "ptm") && {
            title: "PTM Schedule",
            desc: "View parent-teacher meeting slots and your appointments.",
            icon: <Users size={20} />,
            href: "/ptm",
            color: "#0369a1",
          },
        ].filter(Boolean) as ModuleCardProps[];

        if (cards.length === 0) return null;
        return (
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 px-0.5">My Modules</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cards.map((card) => (
                <ModuleCard key={card.title} {...card} />
              ))}
            </div>
          </div>
        );
      })()}

      {/* ── My Classes list ────────────────────────────── */}
      {isEnabled("teacher", "classes") && s.classes && s.classes.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <SectionHeader
            title="My Classes"
            sub="Classes currently assigned to you"
            action={
              <Link href="/teacher/classes">
                <span className="text-xs text-violet-600 hover:underline cursor-pointer font-medium">View all →</span>
              </Link>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-2">
            {s.classes.slice(0, 6).map((c: any) => (
              <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-violet-200 hover:bg-violet-50/20 transition-all">
                <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                  <School size={16} className="text-violet-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-slate-800 truncate">{c.name}</p>
                  <p className="text-xs text-slate-400">Grade {c.gradeLevel}{c.section ? ` · Sec ${c.section}` : ""}</p>
                </div>
                <span className="text-[11px] bg-violet-100 text-violet-700 font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                  {c.studentCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Upcoming Exams ─────────────────────────────── */}
      {isEnabled("teacher", "grades") && upcomingExams.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <SectionHeader
            title="Upcoming Assessments"
            sub="Published exams scheduled ahead"
            action={
              <Link href="/exams">
                <span className="text-xs text-violet-600 hover:underline cursor-pointer font-medium">All exams →</span>
              </Link>
            }
          />
          <div className="space-y-2 mt-2">
            {upcomingExams.map((exam: any) => {
              const daysAway = exam.date
                ? Math.ceil((new Date(exam.date).getTime() - new Date().getTime()) / 86400000)
                : null;
              const examDate = exam.date ? new Date(exam.date) : null;
              return (
                <div key={exam.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div
                    className="shrink-0 w-11 h-11 rounded-xl flex flex-col items-center justify-center text-white"
                    style={{ background: daysAway != null && daysAway <= 3 ? "#dc2626" : "#4f1fbd" }}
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
                      "bg-blue-100 text-blue-700"
                    }`}>
                      {daysAway === 0 ? "Today" : daysAway === 1 ? "Tomorrow" : `${daysAway}d`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Quick Actions ──────────────────────────────── */}
      {(() => {
        const actions = [
          { label: "Mark Attendance", href: "/teacher/attendance", icon: <ClipboardCheck size={18} />, color: "#059669", mod: "attendance" },
          { label: "Enter Grades", href: "/teacher/grades", icon: <BookOpen size={18} />, color: "#7c3aed", mod: "grades" },
          { label: "My Timetable", href: "/teacher/timetable", icon: <Calendar size={18} />, color: "#0e7490", mod: "timetable" },
          { label: "Curriculum", href: "/curriculum", icon: <Layers size={18} />, color: "#6d28d9", mod: "curriculum" },
          { label: "Date Sheet", href: "/date-sheet", icon: <CalendarDays size={18} />, color: "#b45309", mod: "date_sheet" },
          { label: "Performance", href: "/teacher/grades", icon: <BarChart2 size={18} />, color: "#be185d", mod: "performance_tests" },
          { label: "Add Test", href: "/teacher/grades", icon: <PenLine size={18} />, color: "#4f1fbd", mod: "add_test" },
          { label: "Announcements", href: "/announcements", icon: <Megaphone size={18} />, color: "#b45309", mod: "announcements" },
          { label: "Messages", href: "/messages", icon: <MessageSquare size={18} />, color: "#0369a1", mod: "messages" },
        ].filter(a => isEnabled("teacher", a.mod));

        if (actions.length === 0) return null;
        return (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <SectionHeader title="Quick Actions" sub="Jump to any section instantly" />
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 mt-2">
              {actions.map((a) => (
                <Link key={a.href + a.label} href={a.href}>
                  <div className="flex flex-col items-center gap-2 p-3 rounded-xl border border-slate-100 bg-slate-50 hover:bg-violet-50 hover:border-violet-200 cursor-pointer transition-all text-center group">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white group-hover:scale-110 transition-transform"
                      style={{ background: a.color }}
                    >
                      {a.icon}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-600 leading-tight">{a.label}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

      {/* ── Messages strip ─────────────────────────────── */}
      {isEnabled("teacher", "messages") && (
        <Link href="/messages">
          <div className="rounded-2xl px-5 py-4 flex items-center justify-between gap-4 border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 hover:border-blue-300 transition-all cursor-pointer group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                <MessageSquare size={18} className="text-white" />
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">Messages</p>
                <p className="text-xs text-slate-500">Internal messaging — stay connected with colleagues</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-blue-400 group-hover:translate-x-1 transition-transform shrink-0" />
          </div>
        </Link>
      )}

      {/* ── Announcements strip ────────────────────────── */}
      {isEnabled("teacher", "announcements") && (
        <Link href="/announcements">
          <div className="rounded-2xl px-5 py-4 flex items-center justify-between gap-4 border border-violet-100 bg-gradient-to-r from-violet-50 to-purple-50 hover:border-violet-300 transition-all cursor-pointer group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center shrink-0">
                <Megaphone size={18} className="text-white" />
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">School Announcements</p>
                <p className="text-xs text-slate-500">Stay updated with school news and notices</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-violet-400 group-hover:translate-x-1 transition-transform shrink-0" />
          </div>
        </Link>
      )}
    </div>
  );
}
