import { useState, useMemo } from "react";
import {
  useGetFeeOutstandingReport,
  useListClasses,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AlertTriangle, Search, Download, TrendingDown } from "lucide-react";

export default function OutstandingPage() {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [minDays, setMinDays] = useState("0");

  const { data: classes = [] } = useListClasses({ query: { queryKey: ["classes"] } });

  const { data: report = [], isLoading, refetch } = useGetFeeOutstandingReport(
    {
      classId: classFilter === "all" ? undefined : classFilter,
      minDays: minDays ? parseInt(minDays, 10) : undefined,
    },
    { query: { queryKey: ["outstanding", classFilter, minDays] } }
  );

  const filtered = useMemo(() => {
    if (!search) return report;
    const q = search.toLowerCase();
    return report.filter(r =>
      r.studentName.toLowerCase().includes(q) ||
      (r.admissionNo ?? "").toLowerCase().includes(q) ||
      (r.className ?? "").toLowerCase().includes(q)
    );
  }, [report, search]);

  const totalOutstanding = useMemo(() => filtered.reduce((s, r) => s + r.outstanding, 0), [filtered]);

  function handleExportCsv() {
    const header = "Student,Admission No,Class,Total Due,Total Paid,Outstanding,Days Overdue,Invoices";
    const rows = filtered.map(r =>
      `"${r.studentName}","${r.admissionNo ?? ""}","${r.className ?? ""}",${r.totalDue},${r.totalPaid},${r.outstanding},${r.daysOverdue},${r.invoiceCount}`
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `outstanding-fees-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const urgentCount = filtered.filter(r => r.daysOverdue > 30).length;
  const criticalCount = filtered.filter(r => r.daysOverdue > 60).length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-red-100"><TrendingDown size={20} className="text-red-700" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Outstanding Fees</h1>
            <p className="text-xs text-gray-500">View all unpaid fee balances by student</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCsv}><Download size={14} className="mr-1" />CSV</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="text-xs text-red-700 font-medium uppercase tracking-wide">Total Outstanding</div>
          <div className="text-xl font-bold text-red-800 mt-1">PKR {totalOutstanding.toLocaleString()}</div>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <div className="text-xs text-gray-600 font-medium uppercase tracking-wide">Students</div>
          <div className="text-xl font-bold text-gray-800 mt-1">{filtered.length}</div>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
          <div className="text-xs text-orange-700 font-medium uppercase tracking-wide">&gt;30 Days</div>
          <div className="text-xl font-bold text-orange-800 mt-1">{urgentCount}</div>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="text-xs text-red-700 font-medium uppercase tracking-wide">&gt;60 Days</div>
          <div className="text-xl font-bold text-red-800 mt-1">{criticalCount}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <Input placeholder="Search student, class…" className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={minDays} onValueChange={setMinDays}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="0">All Overdue</SelectItem>
            <SelectItem value="7">7+ days</SelectItem>
            <SelectItem value="30">30+ days</SelectItem>
            <SelectItem value="60">60+ days</SelectItem>
            <SelectItem value="90">90+ days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-xl overflow-hidden bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#1e3a5f]/5">
              <TableHead className="font-semibold">#</TableHead>
              <TableHead className="font-semibold">Student</TableHead>
              <TableHead className="font-semibold">Class</TableHead>
              <TableHead className="font-semibold">Phone</TableHead>
              <TableHead className="font-semibold text-right">Total Due</TableHead>
              <TableHead className="font-semibold text-right">Paid</TableHead>
              <TableHead className="font-semibold text-right">Outstanding</TableHead>
              <TableHead className="font-semibold text-center">Invoices</TableHead>
              <TableHead className="font-semibold text-center">Days Overdue</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 7 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={9}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center text-gray-400 py-12">
                <div className="flex flex-col items-center gap-2">
                  <AlertTriangle size={32} className="text-gray-300" />
                  <span>No outstanding fees found</span>
                </div>
              </TableCell></TableRow>
            ) : filtered.map((r, idx) => {
              const isUrgent = r.daysOverdue > 60;
              const isWarning = r.daysOverdue > 30;
              return (
                <TableRow key={r.studentId} className={`hover:bg-gray-50 ${isUrgent ? "bg-red-50/40" : isWarning ? "bg-orange-50/30" : ""}`}>
                  <TableCell className="text-gray-400 text-sm">{idx + 1}</TableCell>
                  <TableCell>
                    <div className="font-medium">{r.studentName}</div>
                    {r.admissionNo && <div className="text-xs text-gray-400">{r.admissionNo}</div>}
                  </TableCell>
                  <TableCell>{r.className || "—"}</TableCell>
                  <TableCell className="text-gray-500 text-sm">{r.phone || "—"}</TableCell>
                  <TableCell className="text-right text-gray-600">PKR {r.totalDue.toLocaleString()}</TableCell>
                  <TableCell className="text-right text-green-600">PKR {r.totalPaid.toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <span className={`font-bold ${isUrgent ? "text-red-700" : isWarning ? "text-orange-600" : "text-gray-800"}`}>
                      PKR {r.outstanding.toLocaleString()}
                    </span>
                  </TableCell>
                  <TableCell className="text-center text-gray-500">{r.invoiceCount}</TableCell>
                  <TableCell className="text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                      isUrgent ? "bg-red-100 text-red-800" :
                      isWarning ? "bg-orange-100 text-orange-800" :
                      "bg-gray-100 text-gray-700"
                    }`}>
                      {isUrgent && <AlertTriangle size={10} />}
                      {r.daysOverdue}d
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {filtered.length > 0 && (
        <div className="text-right text-sm text-gray-500">
          Showing {filtered.length} student{filtered.length !== 1 ? "s" : ""} •
          <span className="font-semibold text-red-700 ml-1">PKR {totalOutstanding.toLocaleString()}</span> total outstanding
        </div>
      )}
    </div>
  );
}
