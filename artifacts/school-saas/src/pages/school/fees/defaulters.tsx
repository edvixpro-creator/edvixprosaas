import { useState } from "react";
import { RemarkBadge } from "@/components/remark-badge";
import {
  useListDefaulters,
  useListClasses,
  useListFeeStructures,
  useApplyLateFines,
  getListFeeInvoicesQueryKey,
  getListFeeStructuresQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Zap, TrendingDown } from "lucide-react";

const AGE_OPTIONS = [
  { value: "0", label: "All Overdue" },
  { value: "30", label: "30+ days" },
  { value: "60", label: "60+ days" },
  { value: "90", label: "90+ days" },
];

function daysColor(days: number) {
  if (days >= 90) return "bg-red-200 text-red-900";
  if (days >= 60) return "bg-red-100 text-red-800";
  if (days >= 30) return "bg-orange-100 text-orange-800";
  return "bg-yellow-100 text-yellow-800";
}

export default function DefaultersPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [filterClass, setFilterClass] = useState("");
  const [minDays, setMinDays] = useState("0");
  const [fineDialogOpen, setFineDialogOpen] = useState(false);
  const [fineStructureId, setFineStructureId] = useState("");
  const [applyingFines, setApplyingFines] = useState(false);

  const { data: defaulters = [], isLoading } = useListDefaulters(
    { classId: filterClass || undefined, minDays: minDays !== "0" ? minDays : undefined },
    { query: { queryKey: ["defaulters", filterClass, minDays] } },
  );
  const { data: classes = [] } = useListClasses({ query: { queryKey: ["classes"] } });
  const { data: structures = [] } = useListFeeStructures({ query: { queryKey: getListFeeStructuresQueryKey() } });

  const applyLateFines = useApplyLateFines();

  async function handleApplyFines() {
    if (!fineStructureId) { toast({ title: "Select a structure", variant: "destructive" }); return; }
    setApplyingFines(true);
    try {
      const res = await applyLateFines.mutateAsync({ structureId: fineStructureId });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      qc.invalidateQueries({ queryKey: ["defaulters"] });
      toast({ title: `Late fines applied to ${(res as any).updated ?? 0} invoice(s)` });
      setFineDialogOpen(false);
      setFineStructureId("");
    } catch (err: any) {
      toast({ title: err?.response?.data?.error ?? "Failed to apply fines", variant: "destructive" });
    } finally {
      setApplyingFines(false);
    }
  }

  const totalOutstanding = defaulters.reduce((s, d) => s + d.outstanding, 0);
  const totalFines = defaulters.reduce((s, d) => s + d.fineAmount, 0);

  const fineStructures = structures.filter((s) => s.lateFineType);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Defaulters</h1>
          <p className="text-muted-foreground mt-1">Students with overdue fee payments.</p>
        </div>
        <Button variant="outline" onClick={() => setFineDialogOpen(true)} disabled={fineStructures.length === 0}>
          <Zap className="w-4 h-4 mr-2" /> Apply Late Fines
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="border rounded-lg p-4 bg-card">
          <p className="text-xs text-muted-foreground">Total Defaulters</p>
          <p className="text-2xl font-bold text-red-600">{defaulters.length}</p>
        </div>
        <div className="border rounded-lg p-4 bg-card">
          <p className="text-xs text-muted-foreground">Total Outstanding</p>
          <p className="text-2xl font-bold text-red-600">${totalOutstanding.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="border rounded-lg p-4 bg-card">
          <p className="text-xs text-muted-foreground">Total Fines Accrued</p>
          <p className="text-2xl font-bold text-orange-600">${totalFines.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={minDays} onValueChange={setMinDays}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            {AGE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : defaulters.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground flex flex-col items-center gap-2">
            <TrendingDown className="w-10 h-10 text-green-500" />
            <p className="font-medium">No defaulters found!</p>
            <p className="text-sm">All students are up to date with their fees.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Total Invoiced</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Outstanding</TableHead>
                <TableHead>Fine</TableHead>
                <TableHead>Invoices</TableHead>
                <TableHead>Days Overdue</TableHead>
                <TableHead>Oldest Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {defaulters.map((d) => (
                <TableRow key={d.studentId}>
                  <TableCell>
                    <div className="font-medium flex items-center gap-1.5">
                      {d.studentName}
                      <RemarkBadge studentId={d.studentId} />
                    </div>
                    {d.admissionNo && <div className="text-xs text-muted-foreground">#{d.admissionNo}</div>}
                  </TableCell>
                  <TableCell>{d.className ?? "—"}</TableCell>
                  <TableCell>${d.totalDue.toFixed(2)}</TableCell>
                  <TableCell>${d.totalPaid.toFixed(2)}</TableCell>
                  <TableCell className="font-bold text-red-600">${d.outstanding.toFixed(2)}</TableCell>
                  <TableCell>{d.fineAmount > 0 ? <span className="text-orange-600">${d.fineAmount.toFixed(2)}</span> : "—"}</TableCell>
                  <TableCell>{d.invoiceCount}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${daysColor(d.daysOverdue)}`}>
                      {d.daysOverdue}d
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">
                    {d.oldestDueDate ? new Date(d.oldestDueDate).toLocaleDateString() : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Apply Fines Dialog */}
      <Dialog open={fineDialogOpen} onOpenChange={setFineDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Apply Late Fines</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Select a structure that has late fine settings configured.</p>
          <Select value={fineStructureId} onValueChange={setFineStructureId}>
            <SelectTrigger><SelectValue placeholder="Select structure" /></SelectTrigger>
            <SelectContent>
              {fineStructures.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} — {s.lateFineType === "percent" ? `${s.lateFineAmount}%` : `$${s.lateFineAmount}`} after {s.lateFineAfterDays ?? 0} days
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-sm text-amber-800 flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>This will update fineAmount on all unpaid invoices past the grace period for the selected structure.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFineDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleApplyFines} disabled={applyingFines}>
              <Zap className="w-4 h-4 mr-2" />
              {applyingFines ? "Applying…" : "Apply Fines"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
