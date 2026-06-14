import { useState, useMemo } from "react";
import {
  useListStudents,
  useListFeeInvoices,
  useListFeeConcessions,
  useListClasses,
  useListFeeAdvancePayments,
  useListSchools,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  User, Search, DollarSign, AlertCircle, CheckCircle2, Clock, TrendingDown, Tag, Printer,
} from "lucide-react";
import ChallanPrint from "@/components/ChallanPrint";
import { RemarkBadge } from "@/components/remark-badge";
import {
  type ChallanSubject,
  type SchoolInfo,
  loadChallanSettings,
} from "@/lib/challan-utils";
import type { FeeInvoice } from "@workspace/api-client-react";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-green-100 text-green-700",
  partial: "bg-yellow-100 text-yellow-700",
  unpaid: "bg-red-100 text-red-700",
  overdue: "bg-red-200 text-red-800",
};

function buildFeeBillNo(admissionNo: string, issuanceMonth: string) {
  const parts = issuanceMonth.split(" ");
  const mon = parts[0]?.slice(0, 3).toUpperCase() ?? "XXX";
  const yr = parts[1]?.slice(-2) ?? "25";
  return `FB-${yr}${mon}-${(admissionNo || "XXX").replace(/[^0-9A-Z]/gi, "")}`;
}

function buildSubject(
  student: { id: string; firstName: string; lastName: string; admissionNo?: string | null; classId?: string | null; guardianName?: string | null },
  invoices: FeeInvoice[],
  className: string,
): ChallanSubject {
  const now = new Date();
  const issuanceMonth = now.toLocaleString("default", { month: "long" }) + " " + now.getFullYear();
  const feeBillNo = buildFeeBillNo(student.admissionNo ?? "000", issuanceMonth);
  const dueDate = invoices.reduce((earliest, inv) => {
    if (!inv.dueDate) return earliest;
    return !earliest || inv.dueDate < earliest ? inv.dueDate : earliest;
  }, "");
  const rows = invoices.map((inv) => ({
    feeHeadName: inv.feeHeadName ?? inv.description,
    billingMonth: inv.month
      ? new Date(inv.month + "-01").toLocaleString("default", { month: "short", year: "numeric" })
      : issuanceMonth,
    amount: inv.amount,
    fineAmount: inv.fineAmount ?? 0,
    concessionAmount: inv.concessionAmount ?? 0,
  }));
  return {
    studentName: `${student.firstName} ${student.lastName}`,
    admissionNo: student.admissionNo ?? "—",
    className,
    guardianName: student.guardianName ?? undefined,
    rows,
    arrears: 0,
    issueDate: now.toISOString().slice(0, 10),
    dueDate: dueDate || new Date(now.getTime() + 20 * 86400000).toISOString().slice(0, 10),
    feeBillNo,
    issuanceMonth,
  };
}

export default function StudentFeeProfilesPage() {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [challanInvoiceFilter, setChallanInvoiceFilter] = useState<"unpaid" | "all">("unpaid");
  const [challanOpen, setChallanOpen] = useState(false);

  const { data: students = [], isLoading: loadingStudents } = useListStudents({});
  const { data: classes = [] } = useListClasses();
  const { data: allInvoices = [], isLoading: loadingInvoices } = useListFeeInvoices({});
  const { data: allConcessions = [] } = useListFeeConcessions({});
  const { data: allAdvances = [] } = useListFeeAdvancePayments({});
  const { data: schools = [] } = useListSchools();

  const school = schools[0] ?? { name: "School", address: "", phone: "", email: "", logoUrl: "" };
  const settings = loadChallanSettings();

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchSearch =
        `${s.firstName} ${s.lastName} ${s.admissionNo}`.toLowerCase().includes(search.toLowerCase());
      const matchClass = classFilter === "all" || s.classId === classFilter;
      if (!matchSearch || !matchClass) return false;
      if (statusFilter === "all") return true;
      const inv = allInvoices.filter((i) => i.studentId === s.id);
      const outstanding = inv.reduce((sum, i) => sum + (i.amount - i.amountPaid), 0);
      if (statusFilter === "clear") return outstanding <= 0;
      if (statusFilter === "outstanding") return outstanding > 0;
      return true;
    });
  }, [students, search, classFilter, statusFilter, allInvoices]);

  const getStudentSummary = (studentId: string) => {
    const invoices = allInvoices.filter((i) => i.studentId === studentId);
    const concessions = allConcessions.filter((c) => c.studentId === studentId);
    const advances = allAdvances.filter((a) => a.studentId === studentId);
    const total = invoices.reduce((s, i) => s + i.amount, 0);
    const paid = invoices.reduce((s, i) => s + i.amountPaid, 0);
    const outstanding = total - paid;
    const fines = invoices.reduce((s, i) => s + (i.fineAmount || 0), 0);
    const concessionTotal = concessions.reduce((s, c) => s + c.amount, 0);
    const advanceAvailable = advances
      .filter((a) => a.status === "available")
      .reduce((s, a) => s + (a.amount - a.adjustedAmount), 0);
    const rate = total > 0 ? Math.round((paid / total) * 100) : 0;
    return { invoices, concessions, advances, total, paid, outstanding, fines, concessionTotal, advanceAvailable, rate };
  };

  const selectedStudent = selected ? students.find((s) => s.id === selected) : null;
  const summary = selected ? getStudentSummary(selected) : null;
  const cls = (classId?: string | null) => classes.find((c) => c.id === classId)?.name || "—";

  // Build challan subject for the selected student
  const challanSubject = useMemo(() => {
    if (!selectedStudent || !summary) return null;
    const invoicesToPrint = challanInvoiceFilter === "unpaid"
      ? summary.invoices.filter((i) => i.status !== "paid")
      : summary.invoices;
    if (invoicesToPrint.length === 0) return null;
    return buildSubject(selectedStudent, invoicesToPrint, cls(selectedStudent.classId));
  }, [selectedStudent, summary, challanInvoiceFilter, classes]);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Student Fee Profiles</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          View complete fee history and print challans for each student.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search by name or admission no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Students</SelectItem>
            <SelectItem value="clear">Fee Clear</SelectItem>
            <SelectItem value="outstanding">Outstanding</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student List */}
        <div className="lg:col-span-1 space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {loadingStudents ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-gray-400">
                <User className="w-6 h-6 mx-auto mb-2" />
                No students found
              </CardContent>
            </Card>
          ) : (
            filtered.map((s) => {
              const sum = getStudentSummary(s.id);
              const isSelected = selected === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelected(isSelected ? null : s.id)}
                  className={`cursor-pointer rounded-lg border p-3 transition-all ${
                    isSelected
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:border-blue-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700">
                        {s.firstName[0]}{s.lastName[0]}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 flex items-center gap-1">
                          {s.firstName} {s.lastName}
                          <RemarkBadge studentId={s.id} size={14} />
                        </p>
                        <p className="text-xs text-gray-500">{s.admissionNo} • {cls(s.classId)}</p>
                      </div>
                    </div>
                    {sum.outstanding > 0 ? (
                      <Badge className="bg-red-100 text-red-700 text-xs">{fmt(sum.outstanding)}</Badge>
                    ) : (
                      <Badge className="bg-green-100 text-green-700 text-xs">Clear</Badge>
                    )}
                  </div>
                  <div className="mt-2">
                    <Progress value={sum.rate} className="h-1" />
                    <p className="text-xs text-gray-400 mt-0.5">{sum.rate}% paid</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Profile Detail */}
        <div className="lg:col-span-2">
          {!selectedStudent || !summary ? (
            <Card className="h-full flex items-center justify-center min-h-[300px]">
              <CardContent className="text-center text-gray-400">
                <User className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p className="font-medium">Select a student</p>
                <p className="text-sm mt-1">Click any student on the left to view their fee profile</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Student Header */}
              <Card>
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-start justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold">
                        {selectedStudent.firstName[0]}{selectedStudent.lastName[0]}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                          {selectedStudent.firstName} {selectedStudent.lastName}
                          <RemarkBadge studentId={selectedStudent.id} size={18} />
                        </h3>
                        <p className="text-sm text-gray-500">
                          {selectedStudent.admissionNo} • {cls(selectedStudent.classId)}
                          {selectedStudent.guardianName && ` • Guardian: ${selectedStudent.guardianName}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={summary.outstanding > 0 ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}>
                        {summary.outstanding > 0 ? "Outstanding" : "Fee Clear"}
                      </Badge>
                      {/* Challan Invoice Filter */}
                      <Select value={challanInvoiceFilter} onValueChange={(v) => setChallanInvoiceFilter(v as "unpaid" | "all")}>
                        <SelectTrigger className="h-8 text-xs w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unpaid">Unpaid Only</SelectItem>
                          <SelectItem value="all">All Invoices</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                        disabled={!challanSubject}
                        onClick={() => setChallanOpen(true)}
                      >
                        <Printer className="w-4 h-4 mr-1.5" />
                        Print Challan
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* KPI */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total Invoiced", value: fmt(summary.total), icon: DollarSign, color: "text-blue-600" },
                  { label: "Paid", value: fmt(summary.paid), icon: CheckCircle2, color: "text-green-600" },
                  { label: "Outstanding", value: fmt(summary.outstanding), icon: AlertCircle, color: "text-red-600" },
                  { label: "Advance Available", value: fmt(summary.advanceAvailable), icon: Clock, color: "text-purple-600" },
                ].map((kpi) => (
                  <Card key={kpi.label}>
                    <CardContent className="pt-4 pb-3">
                      <div className="flex items-center gap-2 mb-1">
                        <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
                        <p className="text-xs text-gray-500">{kpi.label}</p>
                      </div>
                      <p className="font-bold text-sm">{kpi.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Extra Info */}
              {(summary.fines > 0 || summary.concessionTotal > 0) && (
                <div className="flex gap-3">
                  {summary.fines > 0 && (
                    <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-4 py-2">
                      <AlertCircle className="w-4 h-4 text-orange-600" />
                      <span className="text-sm text-orange-700">Late fines: <strong>{fmt(summary.fines)}</strong></span>
                    </div>
                  )}
                  {summary.concessionTotal > 0 && (
                    <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-4 py-2">
                      <Tag className="w-4 h-4 text-green-600" />
                      <span className="text-sm text-green-700">Concessions: <strong>{fmt(summary.concessionTotal)}</strong></span>
                    </div>
                  )}
                </div>
              )}

              {/* Invoice Table */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">Fee Invoices ({summary.invoices.length})</CardTitle>
                    {!challanSubject && (
                      <p className="text-xs text-muted-foreground">No {challanInvoiceFilter === "unpaid" ? "unpaid " : ""}invoices to print</p>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {summary.invoices.length === 0 ? (
                    <p className="text-center text-gray-400 py-8 text-sm">No invoices found</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Description</TableHead>
                          <TableHead>Month</TableHead>
                          <TableHead>Due Date</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Paid</TableHead>
                          <TableHead>Fine</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {summary.invoices.map((inv) => (
                          <TableRow key={inv.id}>
                            <TableCell className="font-medium text-sm">{inv.description}</TableCell>
                            <TableCell className="text-sm text-gray-500">{inv.month || "—"}</TableCell>
                            <TableCell className="text-sm text-gray-500">{inv.dueDate || "—"}</TableCell>
                            <TableCell className="font-semibold">{fmt(inv.amount)}</TableCell>
                            <TableCell className="text-green-700">{fmt(inv.amountPaid)}</TableCell>
                            <TableCell className="text-orange-600">{inv.fineAmount ? fmt(inv.fineAmount) : "—"}</TableCell>
                            <TableCell>
                              <Badge className={`text-xs ${STATUS_STYLE[inv.status] || "bg-gray-100 text-gray-700"}`}>
                                {inv.status}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Challan Print Dialog */}
      {challanSubject && (
        <ChallanPrint
          open={challanOpen}
          onOpenChange={setChallanOpen}
          subjects={[challanSubject]}
          school={school}
          settings={settings}
        />
      )}
    </div>
  );
}
