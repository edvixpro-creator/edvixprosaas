import {
  useGetStudentSummary,
  getGetStudentSummaryQueryKey,
  useListExams,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckSquare, TrendingUp, Receipt, Calendar, BookOpen, CalendarDays, Timer, AlertTriangle } from "lucide-react";
import { StatCard, RingProgress, SectionHeader, EmptyState, Countdown } from "@/components/portal";
import { Link } from "wouter";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

function attendanceColor(rate: number) {
  if (rate >= 90) return "#22c55e";
  if (rate >= 75) return "#f59e0b";
  return "#ef4444";
}

function gradeColor(pct: number) {
  if (pct >= 80) return "#22c55e";
  if (pct >= 60) return "#f59e0b";
  return "#ef4444";
}

export default function StudentDashboard() {
  const { isEnabled } = useModuleVisibility();
  const { data: summary, isLoading } = useGetStudentSummary({
    query: { queryKey: getGetStudentSummaryQueryKey() },
  });
  const { data: exams } = useListExams(
    {},
    { query: { queryKey: getListExamsQueryKey() } },
  );

  if (isLoading || !summary) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toTimeString().slice(0, 5);
  const todayCount = summary.todayTimetable?.length ?? 0;

  const nextClass = summary.todayTimetable?.find((e: any) => e.startTime > nowTime) ?? null;

  const upcomingExams = exams
    ?.filter((e) => e.date && e.date >= today && e.status !== "draft")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      {/* Fee due alert banner */}
      {summary.feesDue > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-red-200 bg-red-50">
          <AlertTriangle size={18} className="text-red-600 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-800">
              Outstanding Fee: PKR {summary.feesDue.toLocaleString()}
            </p>
            <p className="text-xs text-red-600 mt-0.5">Please clear your dues to avoid any disruption to your studies.</p>
          </div>
          <Link href="/my-fees">
            <button type="button" className="shrink-0 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg transition-colors">
              Pay now
            </button>
          </Link>
        </div>
      )}

      {/* Hero banner */}
      <div
        className="rounded-2xl px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4"
        style={{ background: "linear-gradient(135deg, #1e3a5f 0%, #2d5f8a 100%)" }}
      >
        <div className="flex-1 min-w-0">
          <p className="text-white/70 text-sm font-medium">Good {getGreeting()}</p>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">{summary.studentName}</h1>
          <p className="text-white/60 text-sm mt-1">
            {summary.className ?? "Class not assigned"} &nbsp;·&nbsp;{" "}
            {todayCount > 0 ? `${todayCount} class${todayCount !== 1 ? "es" : ""} today` : "No classes today"}
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <RingProgress
            value={summary.attendanceRate}
            max={100}
            size={72}
            color={attendanceColor(summary.attendanceRate)}
            label={`${summary.attendanceRate}%`}
            sub="Attend."
          />
          <RingProgress
            value={summary.averagePercent ?? 0}
            max={100}
            size={72}
            color="rgba(255,255,255,0.8)"
            label={summary.averagePercent != null ? `${summary.averagePercent}%` : "—"}
            sub="Average"
          />
          {nextClass && (
            <Countdown
              targetTime={(nextClass as any).startTime}
              label={`Next: ${(nextClass as any).subjectName ?? "Class"}`}
            />
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isEnabled("student", "attendance") && (
          <StatCard
            title="Attendance"
            value={`${summary.attendanceRate}%`}
            sub={summary.attendanceRate >= 90 ? "Excellent" : summary.attendanceRate >= 75 ? "Needs attention" : "Critical"}
            icon={<CheckSquare size={20} />}
            accent={attendanceColor(summary.attendanceRate)}
            trend={summary.attendanceRate < 75 ? { label: "Below required threshold", up: false } : undefined}
          />
        )}
        {isEnabled("student", "grades") && (
          <StatCard
            title="Average Grade"
            value={summary.averagePercent != null ? `${summary.averagePercent}%` : "—"}
            sub="Across all exams"
            icon={<TrendingUp size={20} />}
            accent={summary.averagePercent != null ? gradeColor(summary.averagePercent) : "#7c3aed"}
          />
        )}
        {isEnabled("student", "fees") && (
          <StatCard
            title="Fees Due"
            value={`PKR ${summary.feesDue.toLocaleString()}`}
            sub={summary.feesDue > 0 ? "Outstanding balance" : "All clear"}
            icon={<Receipt size={20} />}
            accent={summary.feesDue > 0 ? "#dc2626" : "#16a34a"}
          />
        )}
        {isEnabled("student", "timetable") && (
          <StatCard
            title="Classes Today"
            value={todayCount}
            sub={
              nextClass
                ? `Next at ${(nextClass as any).startTime}`
                : todayCount > 0 ? "All done for today!" : "No schedule"
            }
            icon={<Calendar size={20} />}
            accent="#1e3a5f"
          />
        )}
      </div>

      {/* Today's schedule + Upcoming exams side by side */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's schedule */}
        {isEnabled("student", "timetable") && <div className="bg-white rounded-2xl border shadow-sm p-5">
          <SectionHeader
            title="Today's Schedule"
            sub={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            action={
              <Link href="/my-timetable">
                <span className="text-xs text-[#1e3a5f] hover:underline cursor-pointer font-medium">Full timetable →</span>
              </Link>
            }
          />
          {todayCount > 0 ? (
            <div className="space-y-2">
              {summary.todayTimetable!.map((e: any, i: number) => {
                const isPast = e.endTime <= nowTime;
                const isNow = e.startTime <= nowTime && e.endTime > nowTime;
                return (
                  <div
                    key={e.id ?? i}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                      isNow ? "border-[#1e3a5f] bg-[#1e3a5f]/5" :
                      isPast ? "border-gray-100 bg-gray-50 opacity-60" :
                      "border-gray-100 bg-gray-50"
                    }`}
                  >
                    <div className="text-center min-w-[52px]">
                      <p className={`text-xs font-bold ${isNow ? "text-[#1e3a5f]" : "text-muted-foreground"}`}>{e.startTime}</p>
                      <p className="text-[10px] text-muted-foreground">{e.endTime}</p>
                    </div>
                    <div className="w-px h-8 bg-gray-200 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{e.subjectName ?? "Lesson"}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {e.teacherName ?? "Teacher"}{e.room ? ` · Room ${e.room}` : ""}
                      </p>
                    </div>
                    {isNow && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#1e3a5f] text-white font-medium shrink-0 flex items-center gap-1">
                        <Timer size={10} /> Now
                      </span>
                    )}
                    {isPast && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-200 text-gray-500 font-medium shrink-0">
                        Done
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="No classes today" sub="Enjoy your free day!" />
          )}
        </div>}

        {/* Upcoming exams widget */}
        {isEnabled("student", "grades") && <div className="bg-white rounded-2xl border shadow-sm p-5">
          <SectionHeader
            title="Upcoming Exams"
            sub="Scheduled assessments"
            action={<CalendarDays size={16} className="text-muted-foreground" />}
          />
          {upcomingExams.length > 0 ? (
            <div className="space-y-2">
              {upcomingExams.map((exam: any) => {
                const examDate = exam.date ? new Date(exam.date) : null;
                const daysAway = examDate
                  ? Math.ceil((examDate.getTime() - new Date().getTime()) / 86400000)
                  : null;
                return (
                  <div key={exam.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100">
                    <div
                      className="shrink-0 w-10 h-10 rounded-lg flex flex-col items-center justify-center text-white"
                      style={{ background: daysAway != null && daysAway <= 3 ? "#dc2626" : "#1e3a5f" }}
                    >
                      {examDate ? (
                        <>
                          <p className="text-[10px] font-medium leading-none">
                            {examDate.toLocaleString("default", { month: "short" })}
                          </p>
                          <p className="text-sm font-bold leading-tight">{examDate.getDate()}</p>
                        </>
                      ) : <BookOpen size={14} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{exam.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {exam.maxMarks ? `${exam.maxMarks} marks` : ""}
                        {exam.category ? ` · ${exam.category}` : ""}
                      </p>
                    </div>
                    {daysAway !== null && (
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        daysAway <= 3 ? "bg-red-100 text-red-700" :
                        daysAway <= 7 ? "bg-amber-100 text-amber-700" :
                        "bg-blue-100 text-blue-700"
                      }`}>
                        {daysAway === 1 ? "Tomorrow" : `${daysAway}d`}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="No upcoming exams" sub="No assessments scheduled soon." />
          )}
        </div>}
      </div>

      {/* Recent grades */}
      {isEnabled("student", "grades") && summary.recentGrades && summary.recentGrades.length > 0 && (
        <div className="bg-white rounded-2xl border shadow-sm p-5">
          <SectionHeader
            title="Recent Results"
            action={
              <Link href="/my-grades">
                <span className="text-xs text-[#1e3a5f] hover:underline cursor-pointer font-medium">All grades →</span>
              </Link>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {summary.recentGrades.slice(0, 4).map((g: any, i: number) => {
              const pct = g.marks != null ? Math.round((g.marks / g.maxMarks) * 100) : null;
              return (
                <div key={i} className="rounded-xl border bg-gray-50 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <p className="font-semibold text-xs text-foreground truncate">{g.subjectName}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{g.examName}</p>
                    </div>
                    {g.grade && (
                      <span className="text-[10px] font-bold bg-[#1e3a5f]/10 text-[#1e3a5f] px-1.5 py-0.5 rounded shrink-0">
                        {g.grade}
                      </span>
                    )}
                  </div>
                  <div className="text-center">
                    <RingProgress
                      value={pct ?? 0}
                      max={100}
                      size={48}
                      stroke={5}
                      color={pct != null ? (pct >= 80 ? "#22c55e" : pct >= 60 ? "#f59e0b" : "#ef4444") : "#e5e7eb"}
                      label={g.marks != null ? String(g.marks) : "—"}
                    />
                    <p className="text-[10px] text-muted-foreground mt-0.5">/ {g.maxMarks}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
