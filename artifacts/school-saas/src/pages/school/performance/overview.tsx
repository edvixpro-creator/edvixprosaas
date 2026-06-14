import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, BarChart2, Users, FileText, TrendingUp, ChevronRight, Sprout } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface Props { onNavigate: (section: string) => void; }

interface Analytics {
  totalTests: number;
  avgScore: number;
  totalStudentsTested: number;
  testAverages: { testId: string; name: string; date: string | null; avg: number | null; count: number; maxMarks: number }[];
  distribution: { label: string; count: number }[];
  classSummary: { classId: string; className: string; studentCount: number; resultCount: number; avgScore: number | null }[];
}

export default function OverviewPage({ onNavigate }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [seeding, setSeeding] = useState(false);

  async function seedDemo() {
    setSeeding(true);
    try {
      const r = await fetch("/api/performance/seed-demo", { method: "POST" });
      const d = await r.json();
      if (!r.ok) { toast({ title: "Error", description: d.error, variant: "destructive" }); return; }
      toast({ title: "Demo data seeded!", description: d.message });
      qc.invalidateQueries({ queryKey: ["performance-analytics"] });
      qc.invalidateQueries({ queryKey: ["performance-tests"] });
    } finally { setSeeding(false); }
  }

  const { data, isLoading } = useQuery<Analytics>({
    queryKey: ["performance-analytics"],
    queryFn: () => fetch("/api/performance-analytics").then(r => r.json()),
  });

  const isEmpty = !isLoading && (data?.totalTests ?? 0) === 0;

  const stats = [
    { label: "Total Tests Created", value: data?.totalTests ?? 0, icon: FileText, color: "bg-blue-50 text-blue-600" },
    { label: "Avg Score (all tests)", value: data ? `${data.avgScore}` : "—", icon: TrendingUp, color: "bg-green-50 text-green-600" },
    { label: "Students Tested", value: data?.totalStudentsTested ?? 0, icon: Users, color: "bg-purple-50 text-purple-600" },
    { label: "Tests with Results", value: data?.testAverages.filter(t => t.count > 0).length ?? 0, icon: BarChart2, color: "bg-amber-50 text-amber-600" },
  ];

  const recentTests = (data?.testAverages ?? []).slice(0, 6);

  const shortcuts = [
    { id: "marks", label: "Enter Marks", icon: FileText, desc: "Add/update student marks for a test" },
    { id: "analysis", label: "View Analysis", icon: BarChart2, desc: "Charts and score distribution" },
    { id: "missing", label: "Missing Tests", icon: Activity, desc: "Students with no marks recorded" },
    { id: "send-results", label: "Send Results", icon: TrendingUp, desc: "Notify parents via SMS/email" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Performance Overview</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Summary of all performance tests and results</p>
        </div>
        {isEmpty && (
          <Button variant="outline" size="sm" onClick={seedDemo} disabled={seeding} className="shrink-0">
            <Sprout size={13} className="mr-1.5" />
            {seeding ? "Seeding…" : "Seed Demo Data"}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="border-0 shadow-sm">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${color}`}>
                  <Icon size={18} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{value}</p>
                  <p className="text-xs text-muted-foreground leading-tight">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-gray-700">Score Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />)}</div>
            ) : (
              <div className="space-y-2">
                {(data?.distribution ?? []).map(({ label, count }) => {
                  const total = (data?.distribution ?? []).reduce((s, d) => s + d.count, 0);
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={label} className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-16 shrink-0">{label}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                        <div className="h-4 bg-[#1e3a5f] rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs font-medium text-gray-700 w-8 text-right">{count}</span>
                    </div>
                  );
                })}
                {!data?.distribution?.some(d => d.count > 0) && (
                  <p className="text-sm text-muted-foreground text-center py-4">No results recorded yet</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-gray-700">Recent Tests</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}</div>
            ) : recentTests.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No tests created yet</p>
            ) : (
              <div className="space-y-2">
                {recentTests.map(t => (
                  <div key={t.testId} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div>
                      <p className="text-sm font-medium text-gray-800">{t.name}</p>
                      <p className="text-xs text-muted-foreground">{t.date ?? "No date"} · Max: {t.maxMarks}</p>
                    </div>
                    <div className="text-right">
                      {t.avg != null ? (
                        <p className="text-sm font-bold text-[#1e3a5f]">{t.avg}</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">No results</p>
                      )}
                      <p className="text-[10px] text-muted-foreground">{t.count} results</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {((data?.classSummary ?? []).length > 0) && (
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Class-wise Performance Breakdown</h3>
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-600">Class</th>
                    <th className="text-center px-4 py-2.5 text-xs font-semibold text-gray-600">Students</th>
                    <th className="text-center px-4 py-2.5 text-xs font-semibold text-gray-600">Results Entered</th>
                    <th className="text-center px-4 py-2.5 text-xs font-semibold text-gray-600">Avg Score</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-600">Coverage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {(data?.classSummary ?? []).map(c => {
                    const coverage = c.studentCount > 0 ? Math.round((c.resultCount / c.studentCount) * 100) : 0;
                    return (
                      <tr key={c.classId} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5 font-medium text-gray-800">{c.className}</td>
                        <td className="px-4 py-2.5 text-center text-gray-600">{c.studentCount}</td>
                        <td className="px-4 py-2.5 text-center text-gray-600">{c.resultCount}</td>
                        <td className="px-4 py-2.5 text-center font-bold text-[#1e3a5f]">{c.avgScore ?? "—"}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-gray-100 rounded-full h-2">
                              <div className="h-2 bg-[#1e3a5f] rounded-full" style={{ width: `${Math.min(coverage, 100)}%` }} />
                            </div>
                            <span className="text-xs text-gray-500 w-8 text-right">{coverage}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {shortcuts.map(({ id, label, icon: Icon, desc }) => (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              className="p-4 bg-white border border-gray-200 rounded-xl hover:border-[#1e3a5f]/40 hover:shadow-sm transition-all text-left group"
            >
              <div className="flex items-center justify-between mb-2">
                <Icon size={16} className="text-[#1e3a5f]" />
                <ChevronRight size={13} className="text-gray-300 group-hover:text-[#1e3a5f] transition-colors" />
              </div>
              <p className="text-sm font-semibold text-gray-800">{label}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
