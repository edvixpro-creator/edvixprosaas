import { useState, useMemo } from "react";
import { Link } from "wouter";
import {
  useListFeeInvoices,
  useListStudents,
  useListClasses,
  getListFeeInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Search, DollarSign, XCircle, CheckCircle2, Filter, Banknote,
} from "lucide-react";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-green-100 text-green-700",
  partial: "bg-yellow-100 text-yellow-700",
  unpaid: "bg-red-100 text-red-700",
};

export default function FineManagementPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [waiveDialog, setWaiveDialog] = useState<{ invoiceId: string; studentName: string; fine: number } | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const { data: invoices = [], isLoading } = useListFeeInvoices({});
  const { data: students = [] } = useListStudents({});
  const { data: classes = [] } = useListClasses();

  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const classMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);

  // Invoices that have fines OR are overdue
  const fineInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const hasFine = (inv.fineAmount || 0) > 0;
      const isOverdue = inv.status !== "paid" && inv.dueDate && new Date(inv.dueDate) < new Date();
      return hasFine || isOverdue;
    });
  }, [invoices]);

  const filtered = useMemo(() => {
    return fineInvoices.filter((inv) => {
      const student = studentMap[inv.studentId];
      const matchSearch = !search || `${student?.firstName} ${student?.lastName} ${student?.admissionNo}`.toLowerCase().includes(search.toLowerCase());
      const matchClass = classFilter === "all" || student?.classId === classFilter;
      const matchStatus = statusFilter === "all" || inv.status === statusFilter;
      return matchSearch && matchClass && matchStatus;
    });
  }, [fineInvoices, search, classFilter, statusFilter, studentMap]);

  const totalFines = fineInvoices.reduce((s, i) => s + (i.fineAmount || 0), 0);
  const collectedFines = fineInvoices.filter((i) => i.status === "paid").reduce((s, i) => s + (i.fineAmount || 0), 0);
  const pendingFines = totalFines - collectedFines;

  const daysDue = (dueDate?: string | null) => {
    if (!dueDate) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(dueDate).getTime()) / 86400000));
  };

  const handleWaive = async () => {
    if (!waiveDialog) return;
    setProcessing(true);
    try {
      const resp = await fetch(`/api/fee-invoices/${waiveDialog.invoiceId}/waive-fine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: waiveReason || undefined }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error ?? "Failed to waive fine");
      }
      await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Fine waived", description: `Fine of ${fmt(waiveDialog.fine)} waived for ${waiveDialog.studentName}` });
      setWaiveDialog(null);
      setWaiveReason("");
    } catch (e: any) {
      toast({ title: e.message ?? "Failed", variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fine Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Track, apply, and waive late payment fines
          </p>
        </div>
        <Link href="/fees/structures">
          <Button variant="outline" size="sm">
            <AlertTriangle className="w-4 h-4 mr-2" />
            Configure Fine Rules
          </Button>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <Banknote className="w-4 h-4 text-orange-500" />
              <p className="text-xs text-gray-500 font-medium">Total Fines Levied</p>
            </div>
            <p className="text-2xl font-bold text-orange-600">{fmt(totalFines)}</p>
            <p className="text-xs text-gray-400 mt-0.5">{fineInvoices.length} invoices</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <p className="text-xs text-gray-500 font-medium">Fines Collected</p>
            </div>
            <p className="text-2xl font-bold text-green-600">{fmt(collectedFines)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <p className="text-xs text-gray-500 font-medium">Fines Pending</p>
            </div>
            <p className="text-2xl font-bold text-red-600">{fmt(pendingFines)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search student..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All Classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="unpaid">Unpaid</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p>No overdue fines found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Days Overdue</TableHead>
                  <TableHead>Invoice Amt</TableHead>
                  <TableHead>Fine Amt</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((inv) => {
                  const student = studentMap[inv.studentId];
                  const cls = student?.classId ? classMap[student.classId] : null;
                  const days = daysDue(inv.dueDate);
                  const fine = inv.fineAmount || 0;
                  return (
                    <TableRow key={inv.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">
                            {student ? `${student.firstName} ${student.lastName}` : "—"}
                          </p>
                          <p className="text-xs text-gray-500">{student?.admissionNo}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{cls?.name || "—"}</TableCell>
                      <TableCell className="text-sm max-w-[160px] truncate">{inv.description}</TableCell>
                      <TableCell className="text-sm text-gray-600">{inv.dueDate || "—"}</TableCell>
                      <TableCell>
                        {days > 0 ? (
                          <Badge className={
                            days >= 60 ? "bg-red-100 text-red-700" :
                            days >= 30 ? "bg-orange-100 text-orange-700" :
                            "bg-yellow-100 text-yellow-700"
                          }>
                            {days}d
                          </Badge>
                        ) : (
                          <span className="text-gray-400 text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">{fmt(inv.amount)}</TableCell>
                      <TableCell className="font-semibold text-orange-600">
                        {fine > 0 ? fmt(fine) : <span className="text-gray-400">—</span>}
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-xs ${STATUS_STYLE[inv.status] || "bg-gray-100 text-gray-700"}`}>
                          {inv.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {fine > 0 && inv.status !== "paid" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs text-orange-600 border-orange-200 hover:bg-orange-50"
                            onClick={() =>
                              setWaiveDialog({
                                invoiceId: inv.id,
                                studentName: student ? `${student.firstName} ${student.lastName}` : "Student",
                                fine,
                              })
                            }
                          >
                            <XCircle className="w-3 h-3 mr-1" />
                            Waive
                          </Button>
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

      {/* Waive Dialog */}
      <Dialog open={!!waiveDialog} onOpenChange={() => setWaiveDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Waive Fine</DialogTitle>
          </DialogHeader>
          {waiveDialog && (
            <div className="space-y-4">
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <p className="text-sm text-orange-700">
                  You are about to waive a fine of <strong>{fmt(waiveDialog.fine)}</strong> for{" "}
                  <strong>{waiveDialog.studentName}</strong>.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Reason for waiving (optional)</Label>
                <Input
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                  placeholder="e.g. Medical emergency, Management decision..."
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaiveDialog(null)}>Cancel</Button>
            <Button
              onClick={handleWaive}
              disabled={processing}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {processing ? "Waiving…" : "Confirm Waive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
