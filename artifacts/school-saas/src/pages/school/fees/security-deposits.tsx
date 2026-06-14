import { useState, useMemo } from "react";
import {
  useListFeeAdvancePayments,
  useCreateFeeAdvancePayment,
  useListStudents,
  useListClasses,
  getListFeeAdvancePaymentsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Shield, Plus, Search, RefreshCw, PiggyBank, TrendingDown, CheckCircle2 } from "lucide-react";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

const METHODS = [
  { value: "cash",        label: "💵 Cash" },
  { value: "bank",        label: "🏦 Bank Transfer" },
  { value: "jazzcash",    label: "📱 JazzCash" },
  { value: "easypaisa",   label: "📲 Easypaisa" },
  { value: "cheque",      label: "📝 Cheque" },
  { value: "credit_card", label: "💳 Credit/Debit Card" },
];

const BLANK_FORM = {
  studentId: "",
  amount: "",
  method: "cash",
  description: "",
  receivedBy: "",
};

export default function SecurityDepositsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: deposits = [], isLoading } = useListFeeAdvancePayments({});
  const { data: students = [] } = useListStudents({});
  const { data: classes = [] } = useListClasses();
  const createDeposit = useCreateFeeAdvancePayment();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("_all");
  const [statusFilter, setStatusFilter] = useState("_all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK_FORM);
  const [saving, setSaving] = useState(false);

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const classMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);

  const enriched = useMemo(() =>
    deposits.map((d) => {
      const student = studentMap[d.studentId ?? ""];
      const cls = student ? classMap[student.classId ?? ""] : null;
      return {
        ...d,
        studentName: student ? `${student.firstName} ${student.lastName}` : "—",
        admissionNo: student?.admissionNo ?? "—",
        className: cls?.name ?? "—",
        balance: d.amount - d.adjustedAmount,
      };
    }),
    [deposits, studentMap, classMap]
  );

  const filtered = useMemo(() => {
    let list = enriched;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((d) =>
        d.studentName.toLowerCase().includes(q) ||
        d.admissionNo.toLowerCase().includes(q)
      );
    }
    if (classFilter !== "_all") {
      list = list.filter((d) => {
        const student = studentMap[d.studentId ?? ""];
        return student?.classId === classFilter;
      });
    }
    if (statusFilter !== "_all") list = list.filter((d) => d.status === statusFilter);
    return list;
  }, [enriched, search, classFilter, statusFilter, studentMap]);

  const stats = useMemo(() => ({
    totalCollected: deposits.reduce((s, d) => s + d.amount, 0),
    totalAdjusted: deposits.reduce((s, d) => s + d.adjustedAmount, 0),
    totalBalance: deposits.reduce((s, d) => s + (d.amount - d.adjustedAmount), 0),
    available: deposits.filter((d) => d.status === "available").length,
    adjusted: deposits.filter((d) => d.status === "adjusted").length,
  }), [deposits]);

  function setF(k: keyof typeof BLANK_FORM, v: string) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  async function handleSave() {
    if (!form.studentId || !form.amount) {
      toast({ title: "Student and amount are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await createDeposit.mutateAsync({
        data: {
          studentId: form.studentId,
          amount: parseFloat(form.amount),
          method: form.method,
          description: form.description || "Security Deposit",
          receivedBy: form.receivedBy || null,
        } as any,
      });
      qc.invalidateQueries({ queryKey: getListFeeAdvancePaymentsQueryKey() });
      toast({ title: "Security deposit recorded" });
      setOpen(false);
      setForm(BLANK_FORM);
    } catch {
      toast({ title: "Failed to record", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  const STATUS_BADGE: Record<string, string> = {
    available: "bg-emerald-100 text-emerald-700 border-emerald-200",
    adjusted: "bg-violet-100 text-violet-700 border-violet-200",
    refunded: "bg-blue-100 text-blue-700 border-blue-200",
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-600" /> Security Deposits
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Collect, track, and manage refundable security deposits
          </p>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-1.5 bg-amber-600 hover:bg-amber-700">
          <Plus className="h-4 w-4" /> New Deposit
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Collected",  value: fmt(stats.totalCollected), color: "bg-amber-50 border-amber-200 text-amber-800", icon: PiggyBank },
          { label: "Total Adjusted",   value: fmt(stats.totalAdjusted),  color: "bg-violet-50 border-violet-200 text-violet-800", icon: RefreshCw },
          { label: "Net Balance",      value: fmt(stats.totalBalance),   color: "bg-emerald-50 border-emerald-200 text-emerald-800", icon: Shield },
          { label: "Available",        value: String(stats.available),   color: "bg-blue-50 border-blue-200 text-blue-800", icon: CheckCircle2 },
          { label: "Adjusted",         value: String(stats.adjusted),    color: "bg-gray-50 border-gray-200 text-gray-800", icon: TrendingDown },
        ].map((s) => (
          <Card key={s.label} className={`border ${s.color} shadow-none`}>
            <CardContent className="p-3 flex items-center gap-2">
              <s.icon className="h-8 w-8 opacity-60 shrink-0" />
              <div>
                <p className="text-xs font-medium opacity-70">{s.label}</p>
                <p className="text-lg font-bold">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="border shadow-sm">
        <CardContent className="p-3 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
            <Input
              placeholder="Search by name or admission no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Classes</SelectItem>
              {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-32 h-8 text-sm"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Status</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="adjusted">Adjusted</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Shield className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">
              {deposits.length === 0 ? "No security deposits recorded yet." : "No deposits match the filters."}
            </p>
            {deposits.length === 0 && (
              <Button onClick={() => setOpen(true)} size="sm" className="mt-3 gap-1">
                <Plus className="h-3.5 w-3.5" /> Record First Deposit
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="text-xs font-semibold">Student</TableHead>
                <TableHead className="text-xs font-semibold">Class</TableHead>
                <TableHead className="text-xs font-semibold">Ref No.</TableHead>
                <TableHead className="text-xs font-semibold">Amount</TableHead>
                <TableHead className="text-xs font-semibold">Adjusted</TableHead>
                <TableHead className="text-xs font-semibold">Balance</TableHead>
                <TableHead className="text-xs font-semibold">Method</TableHead>
                <TableHead className="text-xs font-semibold">Description</TableHead>
                <TableHead className="text-xs font-semibold">Date</TableHead>
                <TableHead className="text-xs font-semibold">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => (
                <TableRow key={d.id} className="hover:bg-gray-50/70">
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{d.studentName}</p>
                      <p className="text-xs text-gray-400">#{d.admissionNo}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">{d.className}</TableCell>
                  <TableCell className="text-xs font-mono text-gray-600">{d.referenceNo}</TableCell>
                  <TableCell className="font-semibold text-sm">{fmt(d.amount)}</TableCell>
                  <TableCell className="text-sm text-violet-700">{d.adjustedAmount > 0 ? fmt(d.adjustedAmount) : "—"}</TableCell>
                  <TableCell>
                    <span className={`text-sm font-bold ${d.balance > 0 ? "text-emerald-700" : "text-gray-500"}`}>
                      {fmt(d.balance)}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm capitalize text-gray-600">{d.method}</TableCell>
                  <TableCell className="text-sm text-gray-600 max-w-[150px] truncate">{d.description ?? "—"}</TableCell>
                  <TableCell className="text-xs text-gray-500">
                    {new Date(d.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs capitalize ${STATUS_BADGE[d.status] ?? "bg-gray-100 text-gray-700"}`}
                    >
                      {d.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Add Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-600" /> Record Security Deposit
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>Student <span className="text-red-500">*</span></Label>
              <Select value={form.studentId} onValueChange={(v) => setF("studentId", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select student..." />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                      {s.admissionNo ? ` — #${s.admissionNo}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount (Rs) <span className="text-red-500">*</span></Label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(e) => setF("amount", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={form.method} onValueChange={(v) => setF("method", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METHODS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                placeholder="e.g. Refundable security deposit"
                value={form.description}
                onChange={(e) => setF("description", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Received By</Label>
              <Input
                placeholder="Staff name"
                value={form.receivedBy}
                onChange={(e) => setF("receivedBy", e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-amber-600 hover:bg-amber-700">
              {saving ? "Saving..." : "Record Deposit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
