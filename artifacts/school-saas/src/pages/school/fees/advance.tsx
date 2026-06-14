import { useState, useMemo } from "react";
import {
  useListFeeAdvancePayments,
  useCreateFeeAdvancePayment,
  useListStudents,
  getListFeeAdvancePaymentsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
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
import { Plus, Search, Wallet, ArrowDownToLine, Clock } from "lucide-react";

const METHODS = ["cash", "online", "bank_transfer", "cheque", "other"];

const STATUS_COLORS: Record<string, string> = {
  available: "bg-green-100 text-green-800",
  adjusted: "bg-blue-100 text-blue-800",
  partial: "bg-yellow-100 text-yellow-800",
};

export default function AdvancePaymentsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    studentId: "", amount: "", method: "cash", description: "", receivedBy: "",
  });

  const { data: advances = [], isLoading } = useListFeeAdvancePayments(
    { status: statusFilter === "all" ? undefined : statusFilter },
    { query: { queryKey: [...getListFeeAdvancePaymentsQueryKey(), statusFilter] } }
  );

  const { data: students = [] } = useListStudents(
    {}, { query: { queryKey: ["students-active"] } }
  );

  const { mutateAsync: createAdvance } = useCreateFeeAdvancePayment();

  const filteredStudents = useMemo(() =>
    studentSearch.length > 1
      ? students.filter(s => `${s.firstName} ${s.lastName} ${s.admissionNo ?? ""}`.toLowerCase().includes(studentSearch.toLowerCase())).slice(0, 8)
      : [],
    [students, studentSearch]
  );

  const filtered = useMemo(() => {
    if (!search) return advances;
    const q = search.toLowerCase();
    return advances.filter(r =>
      r.referenceNo.toLowerCase().includes(q) ||
      (r.studentName ?? "").toLowerCase().includes(q) ||
      (r.admissionNo ?? "").toLowerCase().includes(q)
    );
  }, [advances, search]);

  const totalAvailable = useMemo(() =>
    advances.filter(a => a.status === "available").reduce((s, a) => s + (a.amount - a.adjustedAmount), 0),
    [advances]
  );
  const totalCollected = useMemo(() => advances.reduce((s, a) => s + a.amount, 0), [advances]);

  async function handleSave() {
    if (!form.studentId || !form.amount) {
      toast({ title: "Student and amount are required", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      await createAdvance({ data: {
        studentId: form.studentId,
        amount: parseFloat(form.amount),
        method: form.method,
        description: form.description || undefined,
        receivedBy: form.receivedBy || undefined,
      }});
      await qc.invalidateQueries({ queryKey: getListFeeAdvancePaymentsQueryKey() });
      toast({ title: "Advance payment recorded" });
      setOpen(false);
      setForm({ studentId: "", amount: "", method: "cash", description: "", receivedBy: "" });
      setStudentSearch("");
    } catch {
      toast({ title: "Failed to save advance payment", variant: "destructive" });
    } finally { setSaving(false); }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-purple-100"><Wallet size={20} className="text-purple-700" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Advance Fee Payments</h1>
            <p className="text-xs text-gray-500">Record fee payments received in advance</p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white">
          <Plus size={15} className="mr-1" />Record Advance
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <div className="text-xs text-purple-700 font-medium uppercase tracking-wide">Total Collected</div>
          <div className="text-xl font-bold text-purple-800 mt-1">PKR {totalCollected.toLocaleString()}</div>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="text-xs text-green-700 font-medium uppercase tracking-wide">Available Balance</div>
          <div className="text-xl font-bold text-green-800 mt-1">PKR {totalAvailable.toLocaleString()}</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="text-xs text-blue-700 font-medium uppercase tracking-wide">Total Records</div>
          <div className="text-xl font-bold text-blue-800 mt-1">{advances.length}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <Input placeholder="Search reference no, student…" className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="available">Available</SelectItem>
            <SelectItem value="adjusted">Adjusted</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-xl overflow-hidden bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#1e3a5f]/5">
              <TableHead className="font-semibold">Reference No.</TableHead>
              <TableHead className="font-semibold">Student</TableHead>
              <TableHead className="font-semibold">Class</TableHead>
              <TableHead className="font-semibold">Method</TableHead>
              <TableHead className="font-semibold text-right">Amount</TableHead>
              <TableHead className="font-semibold text-right">Adjusted</TableHead>
              <TableHead className="font-semibold text-right">Balance</TableHead>
              <TableHead className="font-semibold">Status</TableHead>
              <TableHead className="font-semibold">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={9}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center text-gray-400 py-10">No advance payments found</TableCell></TableRow>
            ) : filtered.map(a => (
              <TableRow key={a.id} className="hover:bg-gray-50">
                <TableCell className="font-mono font-semibold text-purple-700">{a.referenceNo}</TableCell>
                <TableCell>{a.studentName || "—"}<div className="text-xs text-gray-400">{a.admissionNo}</div></TableCell>
                <TableCell>{a.className || "—"}</TableCell>
                <TableCell><Badge variant="outline" className="capitalize">{a.method.replace("_", " ")}</Badge></TableCell>
                <TableCell className="text-right font-semibold">PKR {a.amount.toLocaleString()}</TableCell>
                <TableCell className="text-right text-orange-600">PKR {a.adjustedAmount.toLocaleString()}</TableCell>
                <TableCell className="text-right font-semibold text-green-700">PKR {(a.amount - a.adjustedAmount).toLocaleString()}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[a.status] ?? "bg-gray-100 text-gray-700"}`}>
                    {a.status === "available" ? <ArrowDownToLine size={11} /> : <Clock size={11} />}
                    {a.status}
                  </span>
                </TableCell>
                <TableCell className="text-gray-500 text-sm">{new Date(a.createdAt).toLocaleDateString("en-GB")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Record Advance Payment</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Student *</Label>
              <Input placeholder="Search student name or admission no…" value={studentSearch}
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
              <Input type="number" placeholder="0" value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select value={form.method} onValueChange={v => setForm(f => ({ ...f, method: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{METHODS.map(m => <SelectItem key={m} value={m} className="capitalize">{m.replace("_", " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Description</Label>
              <Input placeholder="e.g. Annual fee in advance" value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div>
              <Label>Received By</Label>
              <Input placeholder="Cashier / Admin name" value={form.receivedBy}
                onChange={e => setForm(f => ({ ...f, receivedBy: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} onClick={handleSave} className="bg-purple-600 hover:bg-purple-700 text-white">
              {saving ? "Saving…" : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
