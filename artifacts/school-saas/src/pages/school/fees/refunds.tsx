import { useState, useMemo } from "react";
import {
  useListFeeRefunds,
  useCreateFeeRefund,
  useUpdateFeeRefund,
  useListStudents,
  getListFeeRefundsQueryKey,
} from "@workspace/api-client-react";
import type { FeeRefund } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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
import { Plus, Search, RotateCcw, CheckCircle2, XCircle, Clock } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  paid: "bg-blue-100 text-blue-800",
};
const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock size={12} />,
  approved: <CheckCircle2 size={12} />,
  rejected: <XCircle size={12} />,
  paid: <CheckCircle2 size={12} />,
};

export default function RefundsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState<FeeRefund | null>(null);

  const { data: refunds = [], isLoading } = useListFeeRefunds(
    { status: statusFilter === "all" ? undefined : statusFilter },
    { query: { queryKey: [...getListFeeRefundsQueryKey(), statusFilter] } }
  );
  const { data: students = [] } = useListStudents(
    {}, { query: { queryKey: ["students-active"] } }
  );

  const { mutateAsync: createRefund } = useCreateFeeRefund();
  const { mutateAsync: updateRefund } = useUpdateFeeRefund();

  const [form, setForm] = useState({ studentId: "", amount: "", reason: "", notes: "" });
  const [studentSearch, setStudentSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [approveNote, setApproveNote] = useState("");

  const filteredStudents = useMemo(() =>
    studentSearch.length > 1
      ? students.filter(s => `${s.firstName} ${s.lastName} ${s.admissionNo ?? ""}`.toLowerCase().includes(studentSearch.toLowerCase())).slice(0, 8)
      : [],
    [students, studentSearch]
  );

  const filtered = useMemo(() => {
    if (!search) return refunds;
    const q = search.toLowerCase();
    return refunds.filter(r =>
      r.refundNo.toLowerCase().includes(q) ||
      (r.studentName ?? "").toLowerCase().includes(q) ||
      (r.admissionNo ?? "").toLowerCase().includes(q)
    );
  }, [refunds, search]);

  async function handleSave() {
    if (!form.studentId || !form.amount) {
      toast({ title: "Student and amount are required", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      await createRefund({ data: {
        studentId: form.studentId,
        amount: parseFloat(form.amount),
        reason: form.reason || undefined,
        notes: form.notes || undefined,
      }});
      await qc.invalidateQueries({ queryKey: getListFeeRefundsQueryKey() });
      toast({ title: "Refund request created" });
      setOpen(false);
      setForm({ studentId: "", amount: "", reason: "", notes: "" });
      setStudentSearch("");
    } catch {
      toast({ title: "Failed to create refund", variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function handleApprove(status: "approved" | "rejected") {
    if (!approveOpen) return;
    setSaving(true);
    try {
      await updateRefund({ refundId: approveOpen.id, data: { status, notes: approveNote || undefined } });
      await qc.invalidateQueries({ queryKey: getListFeeRefundsQueryKey() });
      toast({ title: `Refund ${status}` });
      setApproveOpen(null);
      setApproveNote("");
    } catch {
      toast({ title: "Failed to update refund", variant: "destructive" });
    } finally { setSaving(false); }
  }

  const totals = useMemo(() => ({
    pending: refunds.filter(r => r.status === "pending").reduce((s, r) => s + r.amount, 0),
    approved: refunds.filter(r => r.status === "approved").reduce((s, r) => s + r.amount, 0),
  }), [refunds]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-orange-100"><RotateCcw size={20} className="text-orange-700" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Fee Refunds</h1>
            <p className="text-xs text-gray-500">Manage refund requests and approvals</p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white">
          <Plus size={15} className="mr-1" />New Request
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <div className="text-xs text-yellow-700 font-medium uppercase tracking-wide">Pending</div>
          <div className="text-xl font-bold text-yellow-800 mt-1">PKR {totals.pending.toLocaleString()}</div>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="text-xs text-green-700 font-medium uppercase tracking-wide">Approved</div>
          <div className="text-xl font-bold text-green-800 mt-1">PKR {totals.approved.toLocaleString()}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <Input placeholder="Search refund no, student…" className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-xl overflow-hidden bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#1e3a5f]/5">
              <TableHead className="font-semibold">Refund No.</TableHead>
              <TableHead className="font-semibold">Student</TableHead>
              <TableHead className="font-semibold">Class</TableHead>
              <TableHead className="font-semibold">Reason</TableHead>
              <TableHead className="font-semibold text-right">Amount</TableHead>
              <TableHead className="font-semibold">Status</TableHead>
              <TableHead className="font-semibold">Date</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={8}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center text-gray-400 py-10">No refunds found</TableCell></TableRow>
            ) : filtered.map(r => (
              <TableRow key={r.id} className="hover:bg-gray-50">
                <TableCell className="font-mono font-semibold text-orange-700">{r.refundNo}</TableCell>
                <TableCell>{r.studentName || "—"}<div className="text-xs text-gray-400">{r.admissionNo}</div></TableCell>
                <TableCell>{r.className || "—"}</TableCell>
                <TableCell className="text-sm text-gray-600 max-w-[180px] truncate">{r.reason || "—"}</TableCell>
                <TableCell className="text-right font-semibold">PKR {r.amount.toLocaleString()}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[r.status] ?? ""}`}>
                    {STATUS_ICONS[r.status]}{r.status}
                  </span>
                </TableCell>
                <TableCell className="text-gray-500 text-sm">{new Date(r.createdAt).toLocaleDateString("en-GB")}</TableCell>
                <TableCell>
                  {r.status === "pending" && (
                    <Button size="sm" variant="ghost" className="text-xs" onClick={() => setApproveOpen(r)}>Review</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Refund Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Student *</Label>
              <Input placeholder="Search student…" value={studentSearch}
                onChange={e => { setStudentSearch(e.target.value); setForm(f => ({ ...f, studentId: "" })); }} />
              {filteredStudents.length > 0 && !form.studentId && (
                <div className="border rounded-lg mt-1 bg-white shadow-sm divide-y max-h-48 overflow-y-auto">
                  {filteredStudents.map(s => (
                    <button key={s.id} className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm" onClick={() => {
                      setForm(f => ({ ...f, studentId: s.id }));
                      setStudentSearch(`${s.firstName} ${s.lastName}`);
                    }}>
                      <span className="font-medium">{s.firstName} {s.lastName}</span>
                      <span className="text-gray-400 ml-2 text-xs">{s.admissionNo}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Label>Amount (PKR) *</Label>
              <Input type="number" placeholder="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
            <div>
              <Label>Reason</Label>
              <Input placeholder="Reason for refund" value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea placeholder="Additional notes…" rows={2} value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} onClick={handleSave} className="bg-orange-600 hover:bg-orange-700 text-white">
              {saving ? "Saving…" : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!approveOpen} onOpenChange={() => setApproveOpen(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Review Refund</DialogTitle></DialogHeader>
          {approveOpen && (
            <div className="space-y-3">
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <div><span className="font-medium">Ref:</span> {approveOpen.refundNo}</div>
                <div><span className="font-medium">Student:</span> {approveOpen.studentName}</div>
                <div><span className="font-medium">Amount:</span> PKR {approveOpen.amount.toLocaleString()}</div>
                {approveOpen.reason && <div><span className="font-medium">Reason:</span> {approveOpen.reason}</div>}
              </div>
              <div>
                <Label>Decision Note</Label>
                <Textarea rows={2} placeholder="Optional note…" value={approveNote}
                  onChange={e => setApproveNote(e.target.value)} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="destructive" disabled={saving} onClick={() => handleApprove("rejected")}>
              <XCircle size={14} className="mr-1" />Reject
            </Button>
            <Button disabled={saving} onClick={() => handleApprove("approved")} className="bg-green-600 hover:bg-green-700 text-white">
              <CheckCircle2 size={14} className="mr-1" />Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
