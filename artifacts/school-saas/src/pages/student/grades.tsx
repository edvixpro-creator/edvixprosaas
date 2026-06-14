import { useMemo } from "react";
import { useGetStudentGrades, getGetStudentGradesQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { GraduationCap, TrendingUp } from "lucide-react";
import { RingProgress, StatCard, EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useRemarkConfigs, getRemarkForPct, RemarkIconBadge } from "@/components/remark-badge";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

const GRADE_COLORS: Record<string, string> = {
  "A+": "#16a34a", A: "#22c55e", "A-": "#4ade80",
  "B+": "#2563eb", B: "#3b82f6", "B-": "#60a5fa",
  "C+": "#d97706", C: "#f59e0b", "C-": "#fbbf24",
  D: "#ea580c", F: "#dc2626",
};

function gradeColor(grade: string | null, pct: number | null): string {
  if (grade && GRADE_COLORS[grade]) return GRADE_COLORS[grade];
  if (pct == null) return "#9ca3af";
  if (pct >= 80) return "#22c55e";
  if (pct >= 60) return "#f59e0b";
  return "#ef4444";
}

export default function StudentGradesPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: grades, isLoading } = useGetStudentGrades({
    query: { queryKey: getGetStudentGradesQueryKey() },
  });
  const remarkConfigs = useRemarkConfigs();
  if (!isEnabled("student", "grades")) return <ModuleDisabledPage />;

  const subjects = useMemo(() => {
    if (!grades) return [];
    const map = new Map<string, typeof grades>();
    for (const g of grades) {
      const key = g.subjectName ?? "General";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(g);
    }
    return Array.from(map.entries()).map(([name, items]) => {
      const withMarks = items.filter(i => i.marks != null);
      const avg = withMarks.length > 0
        ? Math.round(withMarks.reduce((s, i) => s + (i.marks! / i.maxMarks) * 100, 0) / withMarks.length)
        : null;
      return { name, items, avg };
    });
  }, [grades]);

  const overallAvg = useMemo(() => {
    if (!grades) return null;
    const withMarks = grades.filter(g => g.marks != null);
    if (!withMarks.length) return null;
    return Math.round(withMarks.reduce((s, g) => s + (g.marks! / g.maxMarks) * 100, 0) / withMarks.length * 10) / 10;
  }, [grades]);

  const myRemark = getRemarkForPct(overallAvg, remarkConfigs);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          My Grades
          {myRemark && (
            <RemarkIconBadge icon={myRemark.icon} grade={myRemark.grade} comment={myRemark.remarksComment} size={20} />
          )}
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">Exam results and subject performance</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1,2,3].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
          </div>
        </div>
      ) : grades && grades.length > 0 ? (
        <>
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              title="Overall Average"
              value={overallAvg != null ? `${overallAvg}%` : "—"}
              sub={overallAvg != null ? (overallAvg >= 80 ? "Good standing" : overallAvg >= 60 ? "Passing" : "Needs improvement") : "No grades yet"}
              icon={<TrendingUp size={20} />}
              accent="#1e3a5f"
            />
            <StatCard
              title="Subjects"
              value={subjects.length}
              sub="With recorded grades"
              icon={<GraduationCap size={20} />}
              accent="#7c3aed"
            />
            <StatCard
              title="Total Exams"
              value={grades.length}
              sub="Completed assessments"
              icon={<GraduationCap size={20} />}
              accent="#0f766e"
            />
          </div>

          {/* Subject cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map(({ name, items, avg }) => (
              <div key={name} className="bg-white rounded-2xl border shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-foreground">{name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{items.length} exam{items.length !== 1 ? "s" : ""}</p>
                  </div>
                  <RingProgress
                    value={avg ?? 0}
                    max={100}
                    size={52}
                    stroke={5}
                    color={gradeColor(null, avg)}
                    label={avg != null ? `${avg}%` : "—"}
                  />
                </div>
                <div className="space-y-1.5">
                  {items.map((g, i) => {
                    const pct = g.marks != null ? Math.round((g.marks / g.maxMarks) * 100) : null;
                    return (
                      <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b last:border-0">
                        <span className="text-muted-foreground truncate flex-1 mr-2">{g.examName}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          {g.marks != null ? (
                            <span className="font-semibold text-foreground">{g.marks}/{g.maxMarks}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                          {g.grade && (
                            <span
                              className="font-bold px-1.5 py-0.5 rounded text-white text-[10px]"
                              style={{ background: gradeColor(g.grade, pct) }}
                            >
                              {g.grade}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          title="No grades recorded"
          sub="Your exam results will appear here once they are entered by your teachers."
          icon={<GraduationCap size={40} />}
        />
      )}
    </div>
  );
}
