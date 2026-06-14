import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, CartesianGrid,
} from "recharts";
import { RefreshCw, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + Math.round(n).toLocaleString("en-PK");
const PIE_COLORS = ["#d97706", "#6b7280", "#eab308", "#8b5cf6"];
const TYPE_COLORS: Record<string, string> = { subscription: "#2563eb", admission: "#10b981", fee: "#f59e0b" };

export default function ReportsTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const [data, setData]       = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/affiliates/reports", { cache: "no-store" });
      setData(await r.json());
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="space-y-4 mt-4">
      {[1,2,3,4].map(i => <Skeleton key={i} className="h-48 rounded-xl" />)}
    </div>
  );

  return (
    <div className="space-y-6 mt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#1e3a5f] flex items-center gap-2">
          <TrendingUp size={16} /> Affiliate Analytics
        </h2>
        <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} className="mr-1" />Refresh</Button>
      </div>

      {/* Monthly earnings + activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Monthly Earnings (PKR)</CardTitle>
          </CardHeader>
          <CardContent className="p-3">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data?.monthly ?? []} margin={{ left: -15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => [fmt(v), "Earnings"]} />
                <Bar dataKey="earned" fill="#1e3a5f" radius={[3, 3, 0, 0]} name="Paid Earnings" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Monthly Activity</CardTitle>
          </CardHeader>
          <CardContent className="p-3">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data?.monthly ?? []} margin={{ left: -15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="newAffiliates" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} name="New Affiliates" />
                <Line type="monotone" dataKey="clicks" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="Referral Clicks" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Level distribution */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Affiliate Level Distribution</CardTitle>
          </CardHeader>
          <CardContent className="p-3">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={data?.levelDist ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={75} paddingAngle={3}>
                  {(data?.levelDist ?? []).map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Commission type breakdown */}
        <Card>
          <CardHeader className="pb-0 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Commission by Type</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {(data?.typeBreakdown ?? []).map((t: any) => (
              <div key={t.type} className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ background: TYPE_COLORS[t.type] ?? "#888" }} />
                <div className="flex-1">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="capitalize font-medium">{t.type}</span>
                    <span className="text-muted-foreground">{t.count} · {fmt(t.total)}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ background: TYPE_COLORS[t.type] ?? "#888", width: `${Math.min(100, (t.total / Math.max(1, (data?.typeBreakdown ?? []).reduce((s: number, x: any) => s + x.total, 0))) * 100)}%` }} />
                  </div>
                </div>
              </div>
            ))}
            {(data?.typeBreakdown ?? []).every((t: any) => t.count === 0) && (
              <p className="text-sm text-muted-foreground text-center py-6">No commission data yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top by conversions */}
      <Card>
        <CardHeader className="pb-0 pt-4 px-4">
          <CardTitle className="text-sm font-semibold text-[#1e3a5f]">Top Affiliates by Conversions</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {(data?.topByConversions ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No conversion data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data?.topByConversions ?? []} layout="vertical" margin={{ left: 10, right: 40 }}>
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={100} />
                <Tooltip />
                <Bar dataKey="conversions" fill="#2563eb" radius={[0, 3, 3, 0]} name="Conversions" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
