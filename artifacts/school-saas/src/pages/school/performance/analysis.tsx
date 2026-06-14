import { useQuery } from "@tanstack/react-query";
import { BarChart2, TrendingUp, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

interface Analytics {
  totalTests: number; avgScore: number; totalStudentsTested: number;
  testAverages: { testId: string; name: string; avg: number | null; count: number; maxMarks: number }[];
  distribution: { label: string; count: number }[];
}

const PIE_COLORS = ["#1e3a5f", "#2a5298", "#3b82f6", "#93c5fd", "#dbeafe"];

export default function AnalysisPage() {
  const { data, isLoading } = useQuery<Analytics>({
    queryKey: ["performance-analytics"],
    queryFn: () => fetch("/api/performance-analytics").then(r => r.json()),
  });

  const barData = (data?.testAverages ?? [])
    .filter(t => t.avg != null)
    .map(t => ({ name: t.name.length > 15 ? t.name.slice(0, 14) + "…" : t.name, avg: t.avg, maxMarks: t.maxMarks, pct: t.avg != null ? Math.round((t.avg / t.maxMarks) * 100) : 0 }));

  const pieData = (data?.distribution ?? []).filter(d => d.count > 0);
  const totalDistrib = pieData.reduce((s, d) => s + d.count, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Performance Analysis</h2>
        <p className="text-sm text-muted-foreground">Visual insights across all tests and students</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { label: "Total Tests", value: data?.totalTests ?? "—", icon: BarChart2, color: "bg-blue-50 text-blue-600" },
          { label: "Overall Avg Score", value: data?.avgScore != null ? `${data.avgScore}` : "—", icon: TrendingUp, color: "bg-green-50 text-green-600" },
          { label: "Students Tested", value: data?.totalStudentsTested ?? "—", icon: Users, color: "bg-purple-50 text-purple-600" },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="border-0 shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${color}`}><Icon size={18} /></div>
              <div>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Average Score by Test</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-48 bg-gray-100 rounded-lg animate-pulse" />
            ) : barData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No test results yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip
                    formatter={(value: any, name: string) => [`${value}`, "Avg Marks"]}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Bar dataKey="avg" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Score Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-48 bg-gray-100 rounded-lg animate-pulse" />
            ) : pieData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-muted-foreground">No results to analyze</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} dataKey="count" nameKey="label" cx="50%" cy="50%" outerRadius={80} label={({ label, percent }) => `${label}: ${Math.round(percent * 100)}%`} labelLine={false}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => [`${v} students`, ""]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-700">Per-Test Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{[...Array(4)].map((_, i) => <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />)}</div>
          ) : (data?.testAverages ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No tests with results yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 px-3 text-xs font-semibold text-gray-600">Test Name</th>
                    <th className="text-center py-2 px-3 text-xs font-semibold text-gray-600">Max Marks</th>
                    <th className="text-center py-2 px-3 text-xs font-semibold text-gray-600">Students</th>
                    <th className="text-center py-2 px-3 text-xs font-semibold text-gray-600">Avg Score</th>
                    <th className="text-center py-2 px-3 text-xs font-semibold text-gray-600">Avg %</th>
                    <th className="text-left py-2 px-3 text-xs font-semibold text-gray-600">Bar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {(data?.testAverages ?? []).map(t => {
                    const pct = t.avg != null ? Math.round((t.avg / t.maxMarks) * 100) : null;
                    return (
                      <tr key={t.testId} className="hover:bg-gray-50">
                        <td className="py-2 px-3 font-medium text-gray-800">{t.name}</td>
                        <td className="py-2 px-3 text-center text-gray-600">{t.maxMarks}</td>
                        <td className="py-2 px-3 text-center text-gray-600">{t.count}</td>
                        <td className="py-2 px-3 text-center font-semibold text-[#1e3a5f]">{t.avg ?? "—"}</td>
                        <td className="py-2 px-3 text-center">{pct != null ? `${pct}%` : "—"}</td>
                        <td className="py-2 px-3">
                          <div className="w-full bg-gray-100 rounded-full h-2">
                            <div className="h-2 bg-[#1e3a5f] rounded-full" style={{ width: `${pct ?? 0}%` }} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
