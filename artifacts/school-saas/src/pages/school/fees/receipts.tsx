import { useState, useMemo, useRef } from "react";
import {
  useListFeeReceipts,
  useCreateFeeReceipt,
  useListStudents,
  useListFeeInvoices,
  getListFeeReceiptsQueryKey,
} from "@workspace/api-client-react";
import type { FeeReceipt } from "@workspace/api-client-react";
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
import { Plus, Search, Printer, Receipt, Eye, Download } from "lucide-react";

const METHODS = ["cash", "online", "bank_transfer", "cheque", "other"];

function ReceiptPrint({ receipt, onClose }: { receipt: FeeReceipt; onClose: () => void }) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(receipt.receiptNo)}&size=90x90`;

  const handlePrint = () => window.print();

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 pt-4 pb-2 border-b print:hidden">
          <h2 className="font-semibold text-gray-800">Fee Receipt</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={handlePrint}><Printer size={14} className="mr-1" />Print</Button>
            <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
          </div>
        </div>

        <div id="receipt-content" className="p-6 font-mono text-sm">
          <div className="text-center mb-4">
            <div className="text-lg font-bold uppercase tracking-widest">Fee Receipt</div>
            <div className="text-xs text-gray-500 mt-1">Official Payment Receipt</div>
          </div>

          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="text-xs text-gray-500">Receipt No.</div>
              <div className="font-bold text-blue-700">{receipt.receiptNo}</div>
              <div className="text-xs text-gray-500 mt-2">Date</div>
              <div className="font-medium">{new Date(receipt.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</div>
            </div>
            <img src={qrUrl} alt="QR" className="w-20 h-20" />
          </div>

          <div className="border-t border-b border-gray-200 py-3 my-3 space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-500">Student</span>
              <span className="font-medium">{receipt.studentName || "—"}</span>
            </div>
            {receipt.admissionNo && (
              <div className="flex justify-between">
                <span className="text-gray-500">Adm No.</span>
                <span>{receipt.admissionNo}</span>
              </div>
            )}
            {receipt.className && (
              <div className="flex justify-between">
                <span className="text-gray-500">Class</span>
                <span>{receipt.className}</span>
              </div>
            )}
          </div>

          <div className="my-3 space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-500">Method</span>
              <span className="capitalize">{receipt.method.replace("_", " ")}</span>
            </div>
            {receipt.receivedBy && (
              <div className="flex justify-between">
                <span className="text-gray-500">Received By</span>
                <span>{receipt.receivedBy}</span>
              </div>
            )}
            {receipt.notes && (
              <div className="flex justify-between">
                <span className="text-gray-500">Notes</span>
                <span className="text-right max-w-[60%]">{receipt.notes}</span>
              </div>
            )}
          </div>

          <div className="border-t-2 border-gray-800 pt-3 mt-3">
            <div className="flex justify-between text-base font-bold">
              <span>TOTAL PAID</span>
              <span className="text-green-700">PKR {receipt.totalAmount.toLocaleString()}</span>
            </div>
          </div>

          <div className="text-center text-xs text-gray-400 mt-5">
            Thank you — This is a computer-generated receipt.
          </div>
        </div>
      </div>

      <style>{`@media print { body > *:not(#receipt-root) { display: none; } }`}</style>
    </div>
  );
}

export default function ReceiptsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState(false);
  const [printing, setPrinting] = useState<FeeReceipt | null>(null);

  const { data: receipts = [], isLoading } = useListFeeReceipts(
    { from: from || undefined, to: to || undefined },
    { query: { queryKey: getListFeeReceiptsQueryKey() } }
  );

  const { data: students = [] } = useListStudents(
    {},
    { query: { queryKey: ["students-active"] } }
  );

  const [form, setForm] = useState({
    studentId: "", invoiceIds: [] as string[], totalAmount: "",
    method: "cash", receivedBy: "", notes: "",
  });
  const [studentSearch, setStudentSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const { mutateAsync: createReceipt } = useCreateFeeReceipt();

  const filteredStudents = useMemo(() =>
    studentSearch.length > 1
      ? students.filter(s => `${s.firstName} ${s.lastName} ${s.admissionNo ?? ""}`.toLowerCase().includes(studentSearch.toLowerCase())).slice(0, 8)
      : [],
    [students, studentSearch]
  );

  const { data: invoices = [] } = useListFeeInvoices(
    { studentId: form.studentId || undefined },
    { query: { queryKey: ["fee-invoices-student", form.studentId], enabled: !!form.studentId } }
  );

  const unpaidInvoices = useMemo(() =>
    invoices.filter(inv => inv.status !== "paid" && (inv.amount + inv.fineAmount - inv.concessionAmount - inv.amountPaid) > 0),
    [invoices]
  );

  const filtered = useMemo(() => {
    if (!search) return receipts;
    const q = search.toLowerCase();
    return receipts.filter(r =>
      r.receiptNo.toLowerCase().includes(q) ||
      (r.studentName ?? "").toLowerCase().includes(q) ||
      (r.admissionNo ?? "").toLowerCase().includes(q)
    );
  }, [receipts, search]);

  async function handleSave() {
    if (!form.studentId || !form.totalAmount) {
      toast({ title: "Student and amount are required", variant: "destructive" }); return;
    }
    setSaving(true);
    try {
      const receipt = await createReceipt({ data: {
        studentId: form.studentId,
        invoiceIds: form.invoiceIds,
        totalAmount: parseFloat(form.totalAmount),
        method: form.method,
        receivedBy: form.receivedBy || undefined,
        notes: form.notes || undefined,
      }});
      await qc.invalidateQueries({ queryKey: getListFeeReceiptsQueryKey() });
      toast({ title: `Receipt ${receipt.receiptNo} created` });
      setOpen(false);
      setPrinting(receipt);
      setForm({ studentId: "", invoiceIds: [], totalAmount: "", method: "cash", receivedBy: "", notes: "" });
      setStudentSearch("");
    } catch {
      toast({ title: "Failed to create receipt", variant: "destructive" });
    } finally { setSaving(false); }
  }

  function toggleInvoice(id: string) {
    setForm(f => {
      const ids = f.invoiceIds.includes(id) ? f.invoiceIds.filter(i => i !== id) : [...f.invoiceIds, id];
      const total = unpaidInvoices
        .filter(inv => ids.includes(inv.id))
        .reduce((sum, inv) => sum + (inv.amount + inv.fineAmount - inv.concessionAmount - inv.amountPaid), 0);
      return { ...f, invoiceIds: ids, totalAmount: ids.length ? total.toFixed(2) : f.totalAmount };
    });
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-green-100"><Receipt size={20} className="text-green-700" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Fee Receipts</h1>
            <p className="text-xs text-gray-500">Generate & print official fee receipts</p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white">
          <Plus size={15} className="mr-1" />New Receipt
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <Input placeholder="Search receipt no, student…" className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Input type="date" className="w-36" value={from} onChange={e => setFrom(e.target.value)} placeholder="From" />
        <Input type="date" className="w-36" value={to} onChange={e => setTo(e.target.value)} placeholder="To" />
      </div>

      <div className="border rounded-xl overflow-hidden bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#1e3a5f]/5">
              <TableHead className="font-semibold">Receipt No.</TableHead>
              <TableHead className="font-semibold">Student</TableHead>
              <TableHead className="font-semibold">Class</TableHead>
              <TableHead className="font-semibold">Method</TableHead>
              <TableHead className="font-semibold text-right">Amount</TableHead>
              <TableHead className="font-semibold">Date</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center text-gray-400 py-10">No receipts found</TableCell></TableRow>
            ) : filtered.map(r => (
              <TableRow key={r.id} className="hover:bg-gray-50">
                <TableCell className="font-mono font-semibold text-blue-700">{r.receiptNo}</TableCell>
                <TableCell>{r.studentName || "—"}<div className="text-xs text-gray-400">{r.admissionNo}</div></TableCell>
                <TableCell>{r.className || "—"}</TableCell>
                <TableCell><Badge variant="outline" className="capitalize">{r.method.replace("_", " ")}</Badge></TableCell>
                <TableCell className="text-right font-semibold text-green-700">PKR {r.totalAmount.toLocaleString()}</TableCell>
                <TableCell className="text-gray-500 text-sm">{new Date(r.createdAt).toLocaleDateString("en-GB")}</TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => setPrinting(r)}><Printer size={14} /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Generate Fee Receipt</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Student *</Label>
              <Input placeholder="Search student name or admission no…"
                value={studentSearch} onChange={e => { setStudentSearch(e.target.value); setForm(f => ({ ...f, studentId: "" })); }} />
              {filteredStudents.length > 0 && !form.studentId && (
                <div className="border rounded-lg mt-1 bg-white shadow-sm divide-y max-h-48 overflow-y-auto">
                  {filteredStudents.map(s => (
                    <button key={s.id} className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm" onClick={() => {
                      setForm(f => ({ ...f, studentId: s.id, invoiceIds: [] }));
                      setStudentSearch(`${s.firstName} ${s.lastName}`);
                    }}>
                      <span className="font-medium">{s.firstName} {s.lastName}</span>
                      <span className="text-gray-400 ml-2 text-xs">{s.admissionNo}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {form.studentId && unpaidInvoices.length > 0 && (
              <div>
                <Label>Link Invoices (optional)</Label>
                <div className="border rounded-lg mt-1 divide-y max-h-48 overflow-y-auto">
                  {unpaidInvoices.map(inv => {
                    const due = inv.amount + inv.fineAmount - inv.concessionAmount - inv.amountPaid;
                    const checked = form.invoiceIds.includes(inv.id);
                    return (
                      <label key={inv.id} className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-blue-50 ${checked ? "bg-blue-50" : ""}`}>
                        <input type="checkbox" checked={checked} onChange={() => toggleInvoice(inv.id)} />
                        <span className="text-sm flex-1">{inv.month || "Invoice"}</span>
                        <span className="text-sm font-medium text-red-600">PKR {due.toLocaleString()}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <Label>Total Amount (PKR) *</Label>
              <Input type="number" placeholder="0" value={form.totalAmount}
                onChange={e => setForm(f => ({ ...f, totalAmount: e.target.value }))} />
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select value={form.method} onValueChange={v => setForm(f => ({ ...f, method: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{METHODS.map(m => <SelectItem key={m} value={m} className="capitalize">{m.replace("_", " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Received By</Label>
              <Input placeholder="Cashier / Admin name" value={form.receivedBy}
                onChange={e => setForm(f => ({ ...f, receivedBy: e.target.value }))} />
            </div>
            <div>
              <Label>Notes</Label>
              <Input placeholder="Optional notes" value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} onClick={handleSave} className="bg-green-600 hover:bg-green-700 text-white">
              {saving ? "Saving…" : "Generate Receipt"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {printing && <ReceiptPrint receipt={printing} onClose={() => setPrinting(null)} />}
    </div>
  );
}
