import { useState } from "react";
import {
  useGetFeeCollectionReport,
  useGetClassWiseFeeReport,
  useGetHeadWiseFeeReport,
  getGetFeeCollectionReportQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import {
  BarChart2, PieChart as PieIcon, TrendingUp, Download, Calendar,
  DollarSign, CheckCircle2, AlertCircle, ArrowUpRight,
} from "lucide-react";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

const THIS_YEAR = new Date().getFullYear();
const THIS_MONTH = new Date().getMonth();
const DEFAULT_FROM = new Date(THIS_YEAR, THIS_MONTH - 2, 1).toISOString().slice(0, 10);
const DEFAULT_TO = new Date().toISOString().slice(0, 10);

export default function CollectionReportsPage() {
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(DEFAULT_TO);
  const [month, setMonth] = useState(`${THIS_YEAR}-${String(THIS_MONTH + 1).padStart(2, "0")}`);

  const { data: report, isLoading: loadingReport } = useGetFeeCollectionReport(
    { from, to },
    { query: { queryKey: [...getGetFeeCollectionReportQueryKey({ from, to })] } }
  );
  const { data: classWise = [], isLoading: loadingClass } = useGetClassWiseFeeReport({ month });
  const { data: headWise = [], isLoading: loadingHead } = useGetHeadWiseFeeReport({ month });

  const collectionRate = report
    ? Math.round((report.totalCollected / Math.max(report.totalInvoiced, 1)) * 100)
    : 0;

  const exportCSV = () => {
    if (!classWise.length) return;
    const rows = [
      ["Class", "Students", "Invoiced", "Collected", "Outstanding", "Defaulters"],
      ...classWise.map((r) => [r.className, r.studentCount, r.totalInvoiced, r.totalCollected, r.totalOutstanding, r.defaulterCount]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `collection-report-${month}.csv`;
    a.click();
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Collection Reports</h1>
          <p className="text-sm text-gray-500 mt-0.5">Comprehensive fee collection analytics and reports</p>
        </div>
        <Button onClick={exportCSV} variant="outline" size="sm" className="gap-2 self-start sm:self-auto">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Date Range */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row items-end gap-4">
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">From Date</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full" />
            </div>
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">To Date</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full" />
            </div>
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs">Month (for class/head breakdown)</Label>
              <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Strip */}
      {loadingReport ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Invoiced", value: fmt(report?.totalInvoiced || 0), icon: DollarSign, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Total Collected", value: fmt(report?.totalCollected || 0), icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50" },
            { label: "Outstanding", value: fmt(report?.totalOutstanding || 0), icon: AlertCircle, color: "text-red-600", bg: "bg-red-50" },
            { label: "Collection Rate", value: `${collectionRate}%`, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
          ].map((kpi) => (
            <Card key={kpi.label}>
              <CardContent className="pt-4 pb-3">
                <div className={`w-9 h-9 rounded-lg ${kpi.bg} flex items-center justify-center mb-3`}>
                  <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
                </div>
                <p className="text-xs text-gray-500 font-medium">{kpi.label}</p>
                <p className="text-xl font-bold mt-0.5">{kpi.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview"><BarChart2 className="w-4 h-4 mr-1.5" />Overview</TabsTrigger>
          <TabsTrigger value="classwise"><TrendingUp className="w-4 h-4 mr-1.5" />Class-wise</TabsTrigger>
          <TabsTrigger value="headwise"><PieIcon className="w-4 h-4 mr-1.5" />Head-wise</TabsTrigger>
        </TabsList>

        {/* Overview Charts */}
        <TabsContent value="overview" className="mt-4 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Daily Collection */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Daily Collections</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingReport ? (
                  <Skeleton className="h-52 w-full" />
                ) : (report?.dailyTotals?.length || 0) === 0 ? (
                  <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
                    No data for selected range
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={report!.dailyTotals} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
                      <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                      <Tooltip formatter={(v: number) => [`Rs ${v.toLocaleString()}`, "Collected"]} labelStyle={{ fontSize: 12 }} />
                      <Bar dataKey="amount" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* By Method Pie */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Collection by Payment Method</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingReport ? (
                  <Skeleton className="h-52 w-full" />
                ) : (report?.byMethod?.length || 0) === 0 ? (
                  <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
                    No data for selected range
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    <ResponsiveContainer width="60%" height={200}>
                      <PieChart>
                        <Pie data={report!.byMethod} dataKey="amount" nameKey="method" cx="50%" cy="50%" outerRadius={80} label={false}>
                          {report!.byMethod.map((_, idx) => (
                            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => `Rs ${v.toLocaleString()}`} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex-1 space-y-2">
                      {report!.byMethod.map((m, idx) => (
                        <div key={m.method} className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: COLORS[idx % COLORS.length] }} />
                          <span className="text-xs text-gray-600 capitalize flex-1">{m.method}</span>
                          <span className="text-xs font-semibold">{m.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Class-wise */}
        <TabsContent value="classwise" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {loadingClass ? (
                <div className="p-6 space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : classWise.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-sm">No data for selected month</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Students</TableHead>
                      <TableHead>Total Invoiced</TableHead>
                      <TableHead>Collected</TableHead>
                      <TableHead>Outstanding</TableHead>
                      <TableHead>Collection %</TableHead>
                      <TableHead>Defaulters</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {classWise.map((row) => {
                      const rate = row.totalInvoiced > 0 ? Math.round((row.totalCollected / row.totalInvoiced) * 100) : 0;
                      return (
                        <TableRow key={row.classId}>
                          <TableCell className="font-semibold">{row.className}</TableCell>
                          <TableCell>{row.studentCount}</TableCell>
                          <TableCell className="font-medium">{fmt(row.totalInvoiced)}</TableCell>
                          <TableCell className="text-green-700 font-medium">{fmt(row.totalCollected)}</TableCell>
                          <TableCell className="text-red-600 font-medium">{fmt(row.totalOutstanding)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={rate} className="h-1.5 w-16" />
                              <span className="text-xs font-semibold">{rate}%</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {row.defaulterCount > 0 ? (
                              <Badge className="bg-red-100 text-red-700 text-xs">{row.defaulterCount}</Badge>
                            ) : (
                              <Badge className="bg-green-100 text-green-700 text-xs">0</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Head-wise */}
        <TabsContent value="headwise" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {loadingHead ? (
                <div className="p-6 space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : headWise.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-sm">No data for selected month</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fee Head</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Invoices</TableHead>
                      <TableHead>Total Invoiced</TableHead>
                      <TableHead>Collected</TableHead>
                      <TableHead>Outstanding</TableHead>
                      <TableHead>Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {headWise.map((row, idx) => {
                      const rate = row.totalInvoiced > 0 ? Math.round((row.totalCollected / row.totalInvoiced) * 100) : 0;
                      return (
                        <TableRow key={idx}>
                          <TableCell className="font-semibold">{row.headName}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs capitalize">{row.category}</Badge>
                          </TableCell>
                          <TableCell>{row.invoiceCount}</TableCell>
                          <TableCell>{fmt(row.totalInvoiced)}</TableCell>
                          <TableCell className="text-green-700">{fmt(row.totalCollected)}</TableCell>
                          <TableCell className="text-red-600">{fmt(row.totalOutstanding)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={rate} className="h-1.5 w-16" />
                              <span className="text-xs font-semibold">{rate}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
