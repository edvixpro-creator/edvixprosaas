import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users, TrendingUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListStudents } from "@workspace/api-client-react";

interface Entry {
  testId: string; testName: string; subjectName: string | null; date: string | null; maxMarks: number;
  marks: number | null; grade: string | null; remarks: string | null; isAbsent: boolean; percentage: number | null;
}
interface Summary { totalTests: number; appeared: number; avgPercentage: number | null; }
interface StudentData {
  student: { id: string; name: string; admissionNo: string | null; classId: string | null };
  entries: Entry[];
  summary: Summary;
}
interface RemarkConfig {
  id: string; grade: string; markFrom: number; markUpto: number;
  icon: string; remarksComment: string; sortOrder: number;
}

function getRemarkForPct(pct: number | null, configs: RemarkConfig[]): RemarkConfig | null {
  if (pct == null || configs.length === 0) return null;
  const sorted = [...configs].sort((a, b) => b.markUpto - a.markUpto);
  for (const c of sorted) {
    if (c.markFrom === 0 && c.markUpto === 0) continue;
    if (pct >= c.markFrom && pct <= c.markUpto) return c;
  }
  return configs.find(c => c.grade.toUpperCase() === "FAILED") ?? null;
}

function gradeFromPct(pct: number | null) {
  if (pct == null) return "—";
  if (pct >= 90) return "A+"; if (pct >= 80) return "A"; if (pct >= 70) return "B";
  if (pct >= 60) return "C"; if (pct >= 45) return "D"; return "F";
}

function badgeColor(g: string) {
  if (g === "A+" || g === "A") return "bg-green-100 text-green-700";
  if (g === "B") return "bg-blue-100 text-blue-700";
  if (g === "C") return "bg-yellow-100 text-yellow-700";
  if (g === "D") return "bg-orange-100 text-orange-700";
  if (g === "F") return "bg-red-100 text-red-700";
  return "bg-gray-100 text-gray-500";
}

export default function StudentSummaryPage() {
  const [studentId, setStudentId] = useState("");
  const { data: students = [] } = useListStudents();

  const { data, isLoading } = useQuery<StudentData>({
    queryKey: ["performance-student-summary", studentId],
    queryFn: () => fetch(`/api/performance-student-summary/${studentId}`).then(r => r.json()),
    enabled: !!studentId,
  });

  const { data: remarkConfigs = [] } = useQuery<RemarkConfig[]>({
    queryKey: ["performance-remark-configs"],
    queryFn: () => fetch("/api/performance-remark-configs").then(r => r.json()),
    staleTime: Infinity,
  });

  const overallGrade = gradeFromPct(data?.summary.avgPercentage ?? null);
  const overallRemark = getRemarkForPct(data?.summary.avgPercentage ?? null, remarkConfigs);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Students Performance Summary</h2>
        <p className="text-sm text-muted-foreground">View all test results for a specific student</p>
      </div>

      <div className="w-72">
        <Select value={studentId} onValueChange={setStudentId}>
          <SelectTrigger className="h-9 text-sm">
            <SelectValue placeholder="Select a student…" />
          </SelectTrigger>
          <SelectContent>
            {(students as any[]).map(s => (
              <SelectItem key={s.id} value={s.id} className="text-sm">
                {s.firstName} {s.lastName} {s.admissionNo ? `(${s.admissionNo})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!studentId ? (
        <div className="text-center py-16 bg-white border border-dashed rounded-xl text-muted-foreground text-sm">
          <Users size={32} className="mx-auto text-gray-300 mb-2" />
          Select a student to see their performance summary
        </div>
      ) : isLoading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Total Tests", value: data.summary.totalTests, color: "bg-blue-50 text-blue-700" },
              { label: "Appeared", value: data.summary.appeared, color: "bg-purple-50 text-purple-700" },
              { label: "Avg %", value: data.summary.avgPercentage != null ? `${data.summary.avgPercentage}%` : "—", color: "bg-green-50 text-green-700" },
            ].map(({ label, value, color }) => (
              <div key={label} className={`rounded-xl p-4 ${color}`}>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs mt-0.5 opacity-80">{label}</p>
              </div>
            ))}
          </div>

          {data.summary.avgPercentage != null && (
            <div className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-xl">
              <TrendingUp size={18} className="text-[#1e3a5f]" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-gray-800">{data.student.name}</p>
                  {overallRemark && (
                    <span
                      title={`${overallRemark.grade} · ${overallRemark.remarksComment}`}
                      className="text-base leading-none"
                    >
                      {overallRemark.icon}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Overall Grade:{" "}
                  <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${badgeColor(overallGrade)}`}>{overallGrade}</span>
                  {overallRemark && (
                    <span className="ml-2 text-gray-500 italic">{overallRemark.remarksComment}</span>
                  )}
                </p>
              </div>
              <div className="flex-shrink-0 w-32">
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="h-2 bg-[#1e3a5f] rounded-full" style={{ width: `${data.summary.avgPercentage ?? 0}%` }} />
                </div>
                <p className="text-xs text-muted-foreground mt-1 text-right">{data.summary.avgPercentage}%</p>
              </div>
            </div>
          )}

          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
              <p className="text-sm font-semibold text-gray-700">All Test Results</p>
            </div>
            {data.entries.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8">No test results recorded for this student</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-100">
                    <tr>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Test Name</th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Subject</th>
                      <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Date</th>
                      <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Marks</th>
                      <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">%</th>
                      <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600">Grade</th>
                      <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {data.entries.map(e => {
                      const g = e.grade ?? gradeFromPct(e.percentage);
                      const remark = getRemarkForPct(e.percentage, remarkConfigs);
                      return (
                        <tr key={e.testId} className="hover:bg-gray-50">
                          <td className="px-4 py-2.5 font-medium text-gray-800">{e.testName}</td>
                          <td className="px-4 py-2.5 text-xs text-gray-500">{e.subjectName ?? "—"}</td>
                          <td className="px-4 py-2.5 text-center text-xs text-gray-500">{e.date ?? "—"}</td>
                          <td className="px-4 py-2.5 text-center font-semibold text-[#1e3a5f]">
                            {e.isAbsent ? <span className="text-xs px-1.5 py-0.5 bg-red-100 text-red-600 rounded-full">Absent</span> : e.marks != null ? `${e.marks}/${e.maxMarks}` : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-center">{e.percentage != null && !e.isAbsent ? `${e.percentage}%` : "—"}</td>
                          <td className="px-4 py-2.5 text-center">
                            {!e.isAbsent && g !== "—" && <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${badgeColor(g)}`}>{g}</span>}
                          </td>
                          <td className="px-4 py-2.5">
                            {e.isAbsent ? (
                              <span className="text-xs text-gray-400">—</span>
                            ) : remark ? (
                              <span className="flex items-center gap-1.5">
                                <span className="text-base leading-none" title={`${remark.grade} · ${remark.remarksComment}`}>{remark.icon}</span>
                                <span className="text-xs text-gray-600 truncate max-w-32">{remark.remarksComment}</span>
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">{e.remarks ?? "—"}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
