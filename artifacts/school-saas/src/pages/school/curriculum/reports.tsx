import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart2, TrendingUp, CheckCircle2, FileText, BookOpen, Users } from "lucide-react";

interface Analytics {
  totalMaps: number; totalChapters: number; totalTopics: number;
  completedTopics: number; overallCompletion: number;
  totalLessonPlans: number;
  lessonPlansByStatus: Record<string, number>;
  mapsByStatus: Record<string, number>;
  subjectCompletion: { subjectId: string; subjectName: string; totalTopics: number; completedTopics: number; percentage: number }[];
}

const LP_STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-200", submitted: "bg-blue-400", approved: "bg-green-500", rejected: "bg-red-400",
};

export default function CurriculumReportsPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/curriculum/analytics")
      .then(r => r.json()).then(setAnalytics).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>;
  if (!analytics) return <div className="p-6 text-gray-400">Failed to load analytics</div>;

  const a = analytics;
  const lpTotal = Object.values(a.lessonPlansByStatus).reduce((s, n) => s + n, 0);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Curriculum Reports</h2>
        <p className="text-sm text-gray-500">Completion analytics and curriculum insights</p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Curricula", value: a.totalMaps, icon: BookOpen, bg: "bg-indigo-50", ic: "bg-indigo-600" },
          { label: "Total Topics", value: a.totalTopics, icon: BarChart2, bg: "bg-amber-50", ic: "bg-amber-600" },
          { label: "Topics Completed", value: a.completedTopics, icon: CheckCircle2, bg: "bg-emerald-50", ic: "bg-emerald-600" },
          { label: "Lesson Plans", value: a.totalLessonPlans, icon: FileText, bg: "bg-purple-50", ic: "bg-purple-600" },
        ].map(({ label, value, icon: Icon, bg, ic }) => (
          <Card key={label} className={`border-0 shadow-sm ${bg}`}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg ${ic} flex items-center justify-center`}>
                <Icon size={16} className="text-white" />
              </div>
              <div>
                <p className="text-xs text-gray-600">{label}</p>
                <p className="text-xl font-bold text-gray-900">{value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Overall Completion */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Overall Syllabus Completion</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Progress value={a.overallCompletion} className="h-4" />
            </div>
            <span className="text-2xl font-bold text-indigo-700">{a.overallCompletion}%</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">{a.completedTopics} of {a.totalTopics} topics completed across all classes</p>
        </CardContent>
      </Card>

      {/* Subject-wise completion */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Subject-wise Completion</CardTitle></CardHeader>
        <CardContent>
          {a.subjectCompletion.length === 0 && <p className="text-xs text-gray-400 text-center py-6">No data available yet</p>}
          <div className="space-y-4">
            {a.subjectCompletion.map(s => (
              <div key={s.subjectId}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-700">{s.subjectName}</span>
                    <Badge className={`text-[10px] ${s.percentage >= 80 ? "bg-green-100 text-green-700" : s.percentage >= 50 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-600"}`}>
                      {s.percentage >= 80 ? "On Track" : s.percentage >= 50 ? "In Progress" : "Behind"}
                    </Badge>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-gray-900">{s.percentage}%</span>
                    <span className="text-xs text-gray-400 ml-1">({s.completedTopics}/{s.totalTopics})</span>
                  </div>
                </div>
                <Progress value={s.percentage} className="h-2.5" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Lesson Plans Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Lesson Plan Status</CardTitle></CardHeader>
          <CardContent>
            {lpTotal === 0 && <p className="text-xs text-gray-400 text-center py-6">No lesson plans yet</p>}
            <div className="space-y-3">
              {Object.entries(a.lessonPlansByStatus).map(([status, count]) => (
                <div key={status} className="flex items-center gap-3">
                  <span className="text-xs text-gray-600 capitalize w-20">{status}</span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${LP_STATUS_COLORS[status] || "bg-gray-400"}`}
                      style={{ width: lpTotal > 0 ? `${Math.round((count / lpTotal) * 100)}%` : "0%" }}
                    />
                  </div>
                  <span className="text-xs font-bold text-gray-700 w-8 text-right">{count}</span>
                  <span className="text-[10px] text-gray-400 w-8">{lpTotal > 0 ? Math.round((count / lpTotal) * 100) : 0}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Curriculum Map Status</CardTitle></CardHeader>
          <CardContent>
            {a.totalMaps === 0 && <p className="text-xs text-gray-400 text-center py-6">No curriculum maps yet</p>}
            <div className="space-y-4">
              {Object.entries(a.mapsByStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${status === "active" ? "bg-green-500" : status === "draft" ? "bg-gray-400" : "bg-red-400"}`} />
                    <span className="text-sm text-gray-700 capitalize">{status}</span>
                  </div>
                  <span className="text-lg font-bold text-gray-900">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Insights */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Key Insights</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {a.overallCompletion < 50 && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 rounded-lg text-xs text-amber-700">
                <TrendingUp size={14} className="mt-0.5 shrink-0" />
                <span>Overall completion is below 50%. Consider reviewing curriculum pacing and teacher support.</span>
              </div>
            )}
            {(a.lessonPlansByStatus.submitted || 0) > 0 && (
              <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-lg text-xs text-blue-700">
                <FileText size={14} className="mt-0.5 shrink-0" />
                <span>{a.lessonPlansByStatus.submitted} lesson plan(s) are awaiting approval. Review them soon.</span>
              </div>
            )}
            {a.subjectCompletion.some(s => s.percentage < 30) && (
              <div className="flex items-start gap-2 p-3 bg-red-50 rounded-lg text-xs text-red-700">
                <BookOpen size={14} className="mt-0.5 shrink-0" />
                <span>
                  {a.subjectCompletion.filter(s => s.percentage < 30).map(s => s.subjectName).join(", ")} {a.subjectCompletion.filter(s => s.percentage < 30).length > 1 ? "are" : "is"} significantly behind schedule.
                </span>
              </div>
            )}
            {a.overallCompletion >= 80 && (
              <div className="flex items-start gap-2 p-3 bg-green-50 rounded-lg text-xs text-green-700">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                <span>Excellent progress! Curriculum is {a.overallCompletion}% complete. Keep it up!</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
