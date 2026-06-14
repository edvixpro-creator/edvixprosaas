import { useState, useMemo } from "react";
import {
  useListFeeInvoices,
  useListStudents,
  useListClasses,
  useCollectFamilyFees,
  getListFeeInvoicesQueryKey,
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
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { Users, Search, Receipt, ChevronRight, User, CreditCard } from "lucide-react";

function fmt(n: number) {
  return "Rs " + (n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

const METHODS = [
  { value: "cash",        label: "💵 Cash" },
  { value: "bank",        label: "🏦 Bank Transfer" },
  { value: "jazzcash",    label: "📱 JazzCash" },
  { value: "easypaisa",   label: "📲 Easypaisa" },
  { value: "credit_card", label: "💳 Credit/Debit Card" },
  { value: "cheque",      label: "📝 Cheque" },
];

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-700 border-emerald-200",
  partial: "bg-yellow-100 text-yellow-700 border-yellow-200",
  unpaid: "bg-red-100 text-red-700 border-red-200",
  overdue: "bg-red-200 text-red-800 border-red-300",
};

export default function FamilyFeePage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: invoices = [], isLoading } = useListFeeInvoices({});
  const { data: students = [] } = useListStudents({});
  const { data: classes = [] } = useListClasses();
  const collectFamily = useCollectFamilyFees();

  const [search, setSearch] = useState("");
  const [collectDialog, setCollectDialog] = useState<{ guardianName: string; guardianId: string; studentIds: string[]; totalDue: number } | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payRef, setPayRef] = useState("");
  const [paying, setPaying] = useState(false);

  const classMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);

  const familyGroups = useMemo(() => {
    const byGuardian = new Map<string, {
      guardianId: string;
      guardianName: string;
      students: Array<{ id: string; name: string; admissionNo: string; className: string; invoices: typeof invoices }>;
    }>();

    for (const student of students) {
      if (!student.guardianName) continue;
      const gid = student.guardianId ?? student.guardianName;
      if (!byGuardian.has(gid)) {
        byGuardian.set(gid, {
          guardianId: gid,
          guardianName: student.guardianName,
          students: [],
        });
      }
      const studInvoices = invoices.filter((i) => i.studentId === student.id);
      byGuardian.get(gid)!.students.push({
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        admissionNo: student.admissionNo ?? "—",
        className: classMap[student.classId ?? ""]?.name ?? "—",
        invoices: studInvoices,
      });
    }

    return Array.from(byGuardian.values())
      .filter((g) => g.students.length > 1)
      .map((g) => {
        const allInvoices = g.students.flatMap((s) => s.invoices);
        const totalDue = allInvoices.reduce((s, i) => s + Math.max(0, (i.amount ?? 0) + (i.fineAmount ?? 0) - (i.concessionAmount ?? 0) - (i.amountPaid ?? 0)), 0);
        const totalPaid = allInvoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
        const totalAmount = allInvoices.reduce((s, i) => s + (i.amount ?? 0), 0);
        const unpaidCount = allInvoices.filter((i) => i.status !== "paid").length;
        return { ...g, totalDue, totalPaid, totalAmount, unpaidCount, studentIds: g.students.map((s) => s.id) };
      });
  }, [students, invoices, classMap]);

  const filtered = useMemo(() => {
    if (!search) return familyGroups;
    const q = search.toLowerCase();
    return familyGroups.filter((g) =>
      g.guardianName.toLowerCase().includes(q) ||
      g.students.some((s) => s.name.toLowerCase().includes(q))
    );
  }, [familyGroups, search]);

  const totalFamilies = familyGroups.length;
  const totalDueAll = familyGroups.reduce((s, g) => s + g.totalDue, 0);
  const totalPaidAll = familyGroups.reduce((s, g) => s + g.totalPaid, 0);

  async function handleCollect() {
    if (!collectDialog) return;
    const amount = parseFloat(payAmt);
    if (!amount || amount <= 0) {
      toast({ title: "Enter valid amount", variant: "destructive" });
      return;
    }
    setPaying(true);
    try {
      await collectFamily.mutateAsync({
        guardianId: collectDialog.guardianId,
        data: { amount, method: payMethod, reference: payRef || null } as any,
      });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Family payment recorded" });
      setCollectDialog(null);
      setPayAmt(""); setPayRef("");
    } catch {
      toast({ title: "Failed to record payment", variant: "destructive" });
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" /> Family-wise Fee Management
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            View and collect fees by family — combined challans for siblings
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border border-indigo-200 bg-indigo-50 shadow-none">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-indigo-800">{totalFamilies}</p>
            <p className="text-xs text-indigo-600 mt-0.5 font-medium">Families (2+ Children)</p>
          </CardContent>
        </Card>
        <Card className="border border-emerald-200 bg-emerald-50 shadow-none">
          <CardContent className="p-4 text-center">
            <p className="text-xl font-bold text-emerald-800">{fmt(totalPaidAll)}</p>
            <p className="text-xs text-emerald-600 mt-0.5 font-medium">Total Collected</p>
          </CardContent>
        </Card>
        <Card className="border border-red-200 bg-red-50 shadow-none">
          <CardContent className="p-4 text-center">
            <p className="text-xl font-bold text-red-800">{fmt(totalDueAll)}</p>
            <p className="text-xs text-red-600 mt-0.5 font-medium">Total Outstanding</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Search by parent name or student name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Family Groups */}
      {isLoading ? (
        <div className="space-y-3">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center border rounded-xl bg-gray-50">
          <Users className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">
            {familyGroups.length === 0
              ? "No families with multiple children found."
              : "No families match the search."}
          </p>
        </div>
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {filtered.map((family) => (
            <AccordionItem
              key={family.guardianId}
              value={family.guardianId}
              className="border rounded-xl overflow-hidden shadow-sm"
            >
              <AccordionTrigger className="px-4 py-3 hover:bg-gray-50 hover:no-underline">
                <div className="flex items-center justify-between w-full pr-2">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-indigo-100 flex items-center justify-center">
                      <User className="h-4 w-4 text-indigo-700" />
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-sm text-gray-900">{family.guardianName}</p>
                      <p className="text-xs text-gray-500">
                        {family.students.length} children ·{" "}
                        {family.students.map((s) => s.name.split(" ")[0]).join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-auto mr-2">
                    {family.unpaidCount > 0 && (
                      <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200">
                        {family.unpaidCount} unpaid
                      </Badge>
                    )}
                    <div className="text-right">
                      <p className="text-xs text-gray-500">Outstanding</p>
                      <p className={`text-sm font-bold ${family.totalDue > 0 ? "text-red-600" : "text-emerald-600"}`}>
                        {fmt(family.totalDue)}
                      </p>
                    </div>
                    {family.totalDue > 0 && (
                      <Button
                        size="sm"
                        className="gap-1 bg-indigo-600 hover:bg-indigo-700 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollectDialog({
                            guardianName: family.guardianName,
                            guardianId: family.guardianId,
                            studentIds: family.studentIds,
                            totalDue: family.totalDue,
                          });
                          setPayAmt(family.totalDue.toFixed(2));
                        }}
                      >
                        <CreditCard className="h-3 w-3" /> Collect
                      </Button>
                    )}
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 pt-0">
                <div className="space-y-3">
                  {family.students.map((student) => (
                    <div key={student.id} className="border rounded-lg overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b">
                        <div>
                          <p className="text-sm font-medium text-gray-800">{student.name}</p>
                          <p className="text-xs text-gray-500">{student.className} · #{student.admissionNo}</p>
                        </div>
                        <div className="text-right text-xs text-gray-500">
                          {student.invoices.length} invoice{student.invoices.length !== 1 ? "s" : ""}
                        </div>
                      </div>
                      {student.invoices.length > 0 ? (
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b bg-white">
                              <th className="text-left px-3 py-1.5 font-medium text-gray-500">Description</th>
                              <th className="text-left px-3 py-1.5 font-medium text-gray-500">Month</th>
                              <th className="text-right px-3 py-1.5 font-medium text-gray-500">Amount</th>
                              <th className="text-right px-3 py-1.5 font-medium text-gray-500">Paid</th>
                              <th className="text-right px-3 py-1.5 font-medium text-gray-500">Due</th>
                              <th className="text-right px-3 py-1.5 font-medium text-gray-500">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {student.invoices.slice(0, 5).map((inv: any) => {
                              const netDue = Math.max(0, (inv.amount ?? 0) + (inv.fineAmount ?? 0) - (inv.concessionAmount ?? 0) - (inv.amountPaid ?? 0));
                              return (
                                <tr key={inv.id} className="border-b last:border-0 hover:bg-gray-50">
                                  <td className="px-3 py-1.5 text-gray-700">{inv.description}</td>
                                  <td className="px-3 py-1.5 text-gray-500">{inv.month ?? "—"}</td>
                                  <td className="px-3 py-1.5 text-right">{fmt(inv.amount)}</td>
                                  <td className="px-3 py-1.5 text-right text-emerald-700">{fmt(inv.amountPaid)}</td>
                                  <td className="px-3 py-1.5 text-right font-semibold text-red-700">{fmt(netDue)}</td>
                                  <td className="px-3 py-1.5 text-right">
                                    <Badge
                                      variant="outline"
                                      className={`text-xs ${STATUS_STYLE[inv.status] ?? ""}`}
                                    >
                                      {inv.status}
                                    </Badge>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      ) : (
                        <p className="text-xs text-gray-400 px-3 py-2">No invoices</p>
                      )}
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      {/* Collect Dialog */}
      <Dialog open={!!collectDialog} onOpenChange={() => setCollectDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-indigo-600" /> Collect Family Payment
            </DialogTitle>
          </DialogHeader>
          {collectDialog && (
            <div className="space-y-4 py-1">
              <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-200 text-sm">
                <p className="font-medium text-indigo-800">{collectDialog.guardianName}</p>
                <p className="text-indigo-600 mt-0.5">
                  Total Outstanding: <span className="font-bold">{fmt(collectDialog.totalDue)}</span>
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Amount to Collect (Rs) <span className="text-red-500">*</span></Label>
                <Input
                  type="number"
                  value={payAmt}
                  onChange={(e) => setPayAmt(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={payMethod} onValueChange={setPayMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METHODS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Reference / Transaction No.</Label>
                <Input
                  placeholder="Optional"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCollectDialog(null)} disabled={paying}>Cancel</Button>
            <Button onClick={handleCollect} disabled={paying} className="bg-indigo-600 hover:bg-indigo-700">
              {paying ? "Recording..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
