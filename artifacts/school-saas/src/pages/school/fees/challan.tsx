import { useState, useMemo } from "react";
import {
  useListFeeInvoices,
  useListClasses,
  useListFeeHeads,
  useListStudents,
  useListSchools,
  useRecordFeePayment,
  getListFeeInvoicesQueryKey,
} from "@workspace/api-client-react";
import type { FeeInvoice } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Search, Printer } from "lucide-react";
import ChallanPrint from "@/components/ChallanPrint";
import {
  type ChallanSubject,
  type SchoolInfo,
  loadChallanSettings,
} from "@/lib/challan-utils";
import type { Student, ClassRoom } from "@workspace/api-client-react";

const THIS_YEAR = new Date().getFullYear();
const MONTH_OPTIONS = [
  ...[THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].flatMap((y) =>
    Array.from({ length: 12 }, (_, i) => ({
      value: `${y}-${String(i + 1).padStart(2, "0")}`,
      label: `${new Date(y, i, 1).toLocaleString("default", { month: "long" })} ${y}`,
    })),
  ),
];

const STATUS_COLORS: Record<string, string> = {
  paid: "bg-green-100 text-green-800",
  partial: "bg-yellow-100 text-yellow-800",
  unpaid: "bg-red-100 text-red-800",
  overdue: "bg-red-200 text-red-900",
};

const METHODS = [
  { value: "cash",         label: "Cash",               icon: "💵" },
  { value: "bank",         label: "Bank Transfer",      icon: "🏦" },
  { value: "jazzcash",     label: "JazzCash",           icon: "📱" },
  { value: "easypaisa",    label: "Easypaisa",          icon: "📲" },
  { value: "credit_card",  label: "Credit/Debit Card",  icon: "💳" },
  { value: "cheque",       label: "Cheque",             icon: "📝" },
  { value: "online",       label: "Online Gateway",     icon: "🌐" },
];

function buildFeeBillNo(admissionNo: string, issuanceMonth: string) {
  const parts = issuanceMonth.split(" ");
  const mon = parts[0]?.slice(0, 3).toUpperCase() ?? "XXX";
  const yr = parts[1]?.slice(-2) ?? "25";
  return `FB-${yr}${mon}-${(admissionNo || "XXX").replace(/[^0-9A-Z]/gi, "")}`;
}

function buildSubject(
  studentId: string,
  allStudents: Student[],
  invoicesForStudent: FeeInvoice[],
  classes: ClassRoom[],
): ChallanSubject | null {
  const student = allStudents.find((s) => s.id === studentId);
  if (!student || invoicesForStudent.length === 0) return null;
  const className = classes.find((c) => c.id === student.classId)?.name ?? "—";
  const now = new Date();
  const issuanceMonth = now.toLocaleString("default", { month: "long" }) + " " + now.getFullYear();
  const feeBillNo = buildFeeBillNo(student.admissionNo ?? "000", issuanceMonth);
  const dueDate = invoicesForStudent.reduce((earliest, inv) => {
    if (!inv.dueDate) return earliest;
    return !earliest || inv.dueDate < earliest ? inv.dueDate : earliest;
  }, "");
  return {
    studentName: `${student.firstName} ${student.lastName}`,
    admissionNo: student.admissionNo ?? "—",
    className,
    guardianName: student.guardianName ?? undefined,
    rows: invoicesForStudent.map((inv) => ({
      feeHeadName: inv.feeHeadName ?? inv.description,
      billingMonth: inv.month
        ? new Date(inv.month + "-01").toLocaleString("default", { month: "short", year: "numeric" })
        : issuanceMonth,
      amount: inv.amount,
      fineAmount: inv.fineAmount ?? 0,
      concessionAmount: inv.concessionAmount ?? 0,
    })),
    arrears: 0,
    issueDate: now.toISOString().slice(0, 10),
    dueDate: dueDate || new Date(now.getTime() + 20 * 86400000).toISOString().slice(0, 10),
    feeBillNo,
    issuanceMonth,
  };
}

export default function ChallanPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: invoices = [], isLoading } = useListFeeInvoices(
    {},
    { query: { queryKey: getListFeeInvoicesQueryKey() } },
  );
  const { data: classes = [] } = useListClasses({ query: { queryKey: ["classes"] } });
  const { data: heads = [] } = useListFeeHeads({ query: { queryKey: ["fee-heads"] } });
  const { data: students = [] } = useListStudents({});
  const { data: schools = [] } = useListSchools();

  const school = schools[0] ?? { name: "School", address: "", phone: "", email: "", logoUrl: "" };
  const settings = loadChallanSettings();

  // ── Filters ──────────────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterHead, setFilterHead] = useState("");
  const [filterMonth, setFilterMonth] = useState("");

  // ── Payment Sheet ─────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<FeeInvoice | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payRef, setPayRef] = useState("");
  const [paying, setPaying] = useState(false);
  const recordPayment = useRecordFeePayment();

  // ── Bulk Print ────────────────────────────────────────────────────────────
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [challanOpen, setChallanOpen] = useState(false);
  const [bulkPrintOpen, setBulkPrintOpen] = useState(false);
  const [bulkClass, setBulkClass] = useState("_all");
  const [bulkStatus, setBulkStatus] = useState("unpaid");
  const [familyWise, setFamilyWise] = useState(false);

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      if (filterStatus && inv.status !== filterStatus) return false;
      if (filterHead && inv.feeHeadId !== filterHead) return false;
      if (filterMonth && inv.month !== filterMonth) return false;
      if (filterClass && inv.className !== classes.find((c) => c.id === filterClass)?.name) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !inv.studentName?.toLowerCase().includes(q) &&
          !inv.admissionNo?.toLowerCase().includes(q) &&
          !inv.description.toLowerCase().includes(q)
        ) return false;
      }
      return true;
    });
  }, [invoices, filterStatus, filterHead, filterMonth, filterClass, search, classes]);

  // Bulk print: build subjects from filtered / configured options
  const bulkChallanSubjects = useMemo<ChallanSubject[]>(() => {
    const targetInvoices = invoices.filter((inv) => {
      if (bulkStatus && bulkStatus !== "_all" && inv.status !== bulkStatus) return false;
      if (bulkClass && bulkClass !== "_all") {
        const cls = classes.find((c) => c.id === bulkClass);
        if (cls && inv.className !== cls.name) return false;
      }
      return true;
    });

    if (familyWise) {
      // Group students by guardianName (family), combine all siblings' rows into one challan
      const byFamily = new Map<string, { studentNames: string[]; invs: FeeInvoice[]; firstStudentId: string }>();
      for (const inv of targetInvoices) {
        if (!inv.studentId) continue;
        const student = students.find((s) => s.id === inv.studentId);
        const key = student?.guardianName || student?.id || inv.studentId;
        if (!byFamily.has(key)) byFamily.set(key, { studentNames: [], invs: [], firstStudentId: inv.studentId });
        const entry = byFamily.get(key)!;
        if (!entry.studentNames.includes(student?.firstName ?? "")) {
          entry.studentNames.push(`${student?.firstName ?? ""} ${student?.lastName ?? ""}`.trim());
        }
        entry.invs.push(inv);
      }
      const result: ChallanSubject[] = [];
      for (const [familyKey, { studentNames, invs, firstStudentId }] of byFamily) {
        const subj = buildSubject(firstStudentId, students, invs, classes);
        if (!subj) continue;
        // Override student name to show all siblings
        result.push({
          ...subj,
          studentName: studentNames.length > 1 ? studentNames.join(" & ") : studentNames[0] ?? subj.studentName,
        });
      }
      return result;
    }

    const byStudent = new Map<string, FeeInvoice[]>();
    for (const inv of targetInvoices) {
      if (!inv.studentId) continue;
      if (!byStudent.has(inv.studentId)) byStudent.set(inv.studentId, []);
      byStudent.get(inv.studentId)!.push(inv);
    }
    const result: ChallanSubject[] = [];
    for (const [studentId, invs] of byStudent) {
      const subj = buildSubject(studentId, students, invs, classes);
      if (subj) result.push(subj);
    }
    return result;
  }, [invoices, bulkClass, bulkStatus, familyWise, students, classes]);

  // Selected rows challan subjects
  const selectedChallanSubjects = useMemo<ChallanSubject[]>(() => {
    if (selectedRows.size === 0) return [];
    const byStudent = new Map<string, FeeInvoice[]>();
    for (const invId of selectedRows) {
      const inv = invoices.find((i) => i.id === invId);
      if (!inv?.studentId) continue;
      if (!byStudent.has(inv.studentId)) byStudent.set(inv.studentId, []);
      byStudent.get(inv.studentId)!.push(inv);
    }
    const result: ChallanSubject[] = [];
    for (const [studentId, invs] of byStudent) {
      const subj = buildSubject(studentId, students, invs, classes);
      if (subj) result.push(subj);
    }
    return result;
  }, [selectedRows, invoices, students, classes]);

  async function handleCollect() {
    if (!selected) return;
    const amount = parseFloat(payAmt);
    if (!amount || amount <= 0) {
      toast({ title: "Enter valid amount", variant: "destructive" });
      return;
    }
    setPaying(true);
    try {
      await recordPayment.mutateAsync({
        invoiceId: selected.id,
        data: { amount, method: payMethod, reference: payRef || null } as any,
      });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Payment recorded" });
      setSelected(null);
      setPayAmt(""); setPayRef("");
    } catch {
      toast({ title: "Failed", variant: "destructive" });
    } finally {
      setPaying(false);
    }
  }

  const totals = useMemo(() => ({
    totalInvoiced: filtered.reduce((s, i) => s + i.amount, 0),
    totalCollected: filtered.reduce((s, i) => s + i.amountPaid, 0),
    totalOutstanding: filtered.reduce((s, i) => s + i.netDue, 0),
  }), [filtered]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((i) => selectedRows.has(i.id));

  function toggleAll(checked: boolean) {
    setSelectedRows(checked ? new Set(filtered.map((i) => i.id)) : new Set());
  }

  function toggleRow(id: string, checked: boolean) {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      checked ? next.add(id) : next.delete(id);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fee Challans</h1>
          <p className="text-muted-foreground mt-1">View, collect, and print fee challans.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selectedRows.size > 0 && (
            <Button
              variant="outline"
              className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
              onClick={() => setChallanOpen(true)}
            >
              <Printer className="w-4 h-4 mr-1.5" />
              Print Selected ({selectedRows.size})
            </Button>
          )}
          <Button
            variant="outline"
            className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
            onClick={() => setBulkPrintOpen(true)}
          >
            <Printer className="w-4 h-4 mr-1.5" />
            Bulk Print
          </Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total Invoiced", value: totals.totalInvoiced, color: "text-foreground" },
          { label: "Collected", value: totals.totalCollected, color: "text-green-600" },
          { label: "Outstanding", value: totals.totalOutstanding, color: "text-red-600" },
        ].map((s) => (
          <div key={s.label} className="border rounded-lg p-4 bg-card">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>
              Rs {s.value.toLocaleString("en-PK", { minimumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-muted-foreground">{filtered.length} invoices</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Student name or admission no..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus || "_all"} onValueChange={(v) => setFilterStatus(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Status</SelectItem>
            {["unpaid", "partial", "paid", "overdue"].map((s) => (
              <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterClass || "_all"} onValueChange={(v) => setFilterClass(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Class" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterHead || "_all"} onValueChange={(v) => setFilterHead(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Fee Head" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Heads</SelectItem>
            {heads.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterMonth || "_all"} onValueChange={(v) => setFilterMonth(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Month" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Months</SelectItem>
            {MONTH_OPTIONS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {(filterStatus || filterClass || filterHead || filterMonth || search) && (
          <Button variant="ghost" size="sm" onClick={() => { setFilterStatus(""); setFilterClass(""); setFilterHead(""); setFilterMonth(""); setSearch(""); }}>
            Clear
          </Button>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allFilteredSelected}
                    onCheckedChange={(v) => toggleAll(!!v)}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Head</TableHead>
                <TableHead>Month</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Fine</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((inv) => (
                <TableRow
                  key={inv.id}
                  className={`cursor-pointer hover:bg-muted/30 ${selectedRows.has(inv.id) ? "bg-indigo-50" : ""}`}
                  onClick={() => { setSelected(inv); setPayAmt(inv.netDue.toFixed(2)); setPayMethod("cash"); setPayRef(""); }}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedRows.has(inv.id)}
                      onCheckedChange={(v) => toggleRow(inv.id, !!v)}
                      aria-label="Select row"
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <div>{inv.studentName}</div>
                    {inv.admissionNo && <div className="text-xs text-muted-foreground">#{inv.admissionNo}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{inv.description}</TableCell>
                  <TableCell className="text-sm">{inv.className ?? "—"}</TableCell>
                  <TableCell className="text-sm">{inv.feeHeadName ?? "—"}</TableCell>
                  <TableCell className="text-sm">{inv.month ?? "—"}</TableCell>
                  <TableCell>Rs {inv.amount.toLocaleString("en-PK")}</TableCell>
                  <TableCell>{inv.fineAmount > 0 ? <span className="text-red-600">+{inv.fineAmount.toLocaleString("en-PK")}</span> : "—"}</TableCell>
                  <TableCell>{inv.concessionAmount > 0 ? <span className="text-green-600">-{inv.concessionAmount.toLocaleString("en-PK")}</span> : "—"}</TableCell>
                  <TableCell>Rs {inv.amountPaid.toLocaleString("en-PK")}</TableCell>
                  <TableCell className="font-semibold">Rs {inv.netDue.toLocaleString("en-PK")}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[inv.status] ?? ""}`}>
                      {inv.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">{inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}</TableCell>
                  <TableCell>
                    {inv.status !== "paid" && (
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelected(inv); setPayAmt(inv.netDue.toFixed(2)); setPayMethod("cash"); setPayRef(""); }}>
                        Collect
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={14} className="text-center py-8 text-muted-foreground">No invoices found</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Payment Sheet */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent>
          <SheetHeader><SheetTitle>Collect Payment</SheetTitle></SheetHeader>
          {selected && (
            <div className="space-y-4 mt-4">
              <div className="bg-muted rounded-lg p-4 space-y-1 text-sm">
                <p><span className="text-muted-foreground">Student:</span> <span className="font-medium">{selected.studentName}</span></p>
                <p><span className="text-muted-foreground">Invoice:</span> {selected.description}</p>
                {selected.month && <p><span className="text-muted-foreground">Month:</span> {selected.month}</p>}
                <p><span className="text-muted-foreground">Total:</span> Rs {(selected.amount + selected.fineAmount - selected.concessionAmount).toLocaleString("en-PK")}</p>
                <p><span className="text-muted-foreground">Paid:</span> Rs {selected.amountPaid.toLocaleString("en-PK")}</p>
                <p className="font-semibold"><span className="text-muted-foreground font-normal">Due:</span> Rs {selected.netDue.toLocaleString("en-PK")}</p>
              </div>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Amount</Label>
                  <Input type="number" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Payment Method</Label>
                  <Select value={payMethod} onValueChange={setPayMethod}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.icon} {m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Reference</Label>
                  <Input placeholder="Cheque / Transaction no." value={payRef} onChange={(e) => setPayRef(e.target.value)} />
                </div>
                <Button className="w-full" onClick={handleCollect} disabled={paying}>
                  {paying ? "Recording…" : "Record Payment"}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Selected rows print */}
      {selectedChallanSubjects.length > 0 && (
        <ChallanPrint
          open={challanOpen}
          onOpenChange={setChallanOpen}
          subjects={selectedChallanSubjects}
          school={school}
          settings={settings}
        />
      )}

      {/* Bulk Print Dialog */}
      <Dialog open={bulkPrintOpen} onOpenChange={setBulkPrintOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Bulk Challan Print</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select value={bulkClass} onValueChange={setBulkClass}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">All Classes</SelectItem>
                  {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Invoice Status</Label>
              <Select value={bulkStatus} onValueChange={setBulkStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unpaid">Unpaid Only</SelectItem>
                  <SelectItem value="partial">Partial Only</SelectItem>
                  <SelectItem value="_all">All Statuses</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3 bg-green-50 border-green-200">
              <div>
                <p className="text-sm font-medium text-green-800">Family Wise Challan</p>
                <p className="text-xs text-green-600 mt-0.5">Group siblings under one combined challan per guardian</p>
              </div>
              <Checkbox
                checked={familyWise}
                onCheckedChange={(v) => setFamilyWise(Boolean(v))}
                className="border-green-400 data-[state=checked]:bg-green-600"
              />
            </div>
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 text-sm">
              <span className="font-semibold text-indigo-700">{bulkChallanSubjects.length}</span>
              <span className="text-indigo-600">
                {familyWise ? " family challan" : " student challan"}{bulkChallanSubjects.length !== 1 ? "s" : ""} will be generated.
              </span>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setBulkPrintOpen(false)}>Cancel</Button>
              <Button
                disabled={bulkChallanSubjects.length === 0}
                onClick={() => {
                  setBulkPrintOpen(false);
                  setTimeout(() => setChallanOpen(true), 100);
                }}
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Open Print Preview
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk print preview (shares challanOpen with selected if subjects ready) */}
      {bulkChallanSubjects.length > 0 && !bulkPrintOpen && challanOpen && selectedRows.size === 0 && (
        <ChallanPrint
          open={challanOpen}
          onOpenChange={setChallanOpen}
          subjects={bulkChallanSubjects}
          school={school}
          settings={settings}
        />
      )}
    </div>
  );
}
