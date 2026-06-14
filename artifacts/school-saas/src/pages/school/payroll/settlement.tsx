import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Staff } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Printer, CheckCircle, DollarSign, Bot } from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

interface Props { staff: Staff[] }

const STATUS_COLORS: Record<string, string> = { draft: "bg-gray-100 text-gray-700", approved: "bg-blue-100 text-blue-700", paid: "bg-green-100 text-green-700" };
const EMPTY = { staffId: "", settlementDate: "", lastWorkingDay: "", pendingSalary: "0", securityHoldBalance: "0", loanBalance: "0", otherDeductions: "0", gratuity: "0", notes: "" };

export default function Settlement({ staff }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [printTarget, setPrintTarget] = useState<any>(null);
  const [aiMode, setAiMode] = useState(false);
  const [aiStaffId, setAiStaffId] = useState("");

  const { data: settlements = [], isLoading } = useQuery({ queryKey: ["settlements"], queryFn: () => apiFetch("/api/settlements") });
  const { data: holds = [] } = useQuery({ queryKey: ["security-holds"], queryFn: () => apiFetch("/api/security-holds") });
  const { data: loans = [] } = useQuery({ queryKey: ["loans-all"], queryFn: () => apiFetch("/api/loans") });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["settlements"] });

  const createMut = useMutation({
    mutationFn: (data: any) => apiFetch("/api/settlements", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Settlement created" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });
  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiFetch(`/api/settlements/${id}`, { method: "PATCH", body: JSON.stringify({ staffId: "_placeholder_", status }) }),
    onSuccess: () => { invalidate(); toast({ title: "Status updated" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  function setF(k: string, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  const n = (k: keyof typeof EMPTY) => Number(form[k]) || 0;
  const netSettlement = n("pendingSalary") + n("securityHoldBalance") + n("gratuity") - n("loanBalance") - n("otherDeductions");

  function autoFill() {
    if (!aiStaffId) { toast({ title: "Select a staff member first", variant: "destructive" }); return; }
    const hold = (holds as any[]).find((h) => h.staffId === aiStaffId && h.status === "active");
    const loanRec = (loans as any[]).find((l) => l.staffId === aiStaffId && l.status === "active");
    const staffRec = staff.find((s) => s.id === aiStaffId) as any;
    const basicSalary = staffRec?.salary ? parseFloat(staffRec.salary) : 0;
    setForm((f) => ({
      ...f,
      staffId: aiStaffId,
      pendingSalary: String(basicSalary),
      securityHoldBalance: String(hold?.balance ?? 0),
      loanBalance: String(loanRec?.remainingBalance ?? 0),
      settlementDate: new Date().toISOString().slice(0, 10),
    }));
    setAiMode(false);
    setOpen(true);
    toast({ title: "Settlement auto-filled from employee data" });
  }

  async function handleSave() {
    if (!form.staffId) { toast({ title: "Select a staff member", variant: "destructive" }); return; }
    createMut.mutate({ staffId: form.staffId, settlementDate: form.settlementDate || null, lastWorkingDay: form.lastWorkingDay || null, pendingSalary: n("pendingSalary"), securityHoldBalance: n("securityHoldBalance"), loanBalance: n("loanBalance"), otherDeductions: n("otherDeductions"), gratuity: n("gratuity"), netSettlement, notes: form.notes || null });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground flex-1">Generate and manage final settlement for employees leaving service.</p>
        <Button variant="outline" size="sm" onClick={() => { setAiMode(true); setAiStaffId(""); }} className="gap-1.5">
          <Bot size={14} /> AI Auto-Calculate
        </Button>
        <Button size="sm" onClick={() => { setForm(EMPTY); setOpen(true); }} className="gap-1.5">
          <Plus size={14} /> New Settlement
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
            : (settlements as any[]).length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">No settlements yet. Generate one when an employee leaves.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Last Day</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Pending Salary</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Hold Return</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Gratuity</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Loan Deductions</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right font-bold">Net Settlement</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Status</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs w-28">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(settlements as any[]).map((s) => (
                      <TableRow key={s.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium text-sm py-2">{s.staffName ?? s.staffId.slice(0, 8)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground py-2">{s.lastWorkingDay ?? "—"}</TableCell>
                        <TableCell className="text-right text-sm py-2">{(s.pendingSalary ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-green-600 py-2">+{(s.securityHoldBalance ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-green-600 py-2">+{(s.gratuity ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-red-500 py-2">-{((s.loanBalance ?? 0) + (s.otherDeductions ?? 0)).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm font-bold py-2">PKR {(s.netSettlement ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="py-2">
                          <Badge variant="outline" className={`text-xs ${STATUS_COLORS[s.status] ?? ""}`}>{s.status}</Badge>
                        </TableCell>
                        <TableCell className="py-2">
                          <div className="flex gap-0.5">
                            {s.status === "draft" && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600" title="Approve" onClick={() => statusMut.mutate({ id: s.id, status: "approved" })}>
                                <CheckCircle size={13} />
                              </Button>
                            )}
                            {s.status === "approved" && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" title="Mark Paid" onClick={() => statusMut.mutate({ id: s.id, status: "paid" })}>
                                <DollarSign size={13} />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Print" onClick={() => setPrintTarget(s)}><Printer size={13} /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Final Settlement</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            <div className="space-y-1">
              <Label>Employee *</Label>
              <Select value={form.staffId || "_none_"} onValueChange={(v) => setF("staffId", v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">Select...</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Settlement Date</Label>
                <Input type="date" value={form.settlementDate} onChange={(e) => setF("settlementDate", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Last Working Day</Label>
                <Input type="date" value={form.lastWorkingDay} onChange={(e) => setF("lastWorkingDay", e.target.value)} />
              </div>
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-1">Receivables (+)</p>
            <div className="grid grid-cols-2 gap-2">
              {[["pendingSalary","Pending Salary"],["securityHoldBalance","Security Hold Return"],["gratuity","Gratuity"]].map(([k, l]) => (
                <div key={k} className="space-y-1">
                  <Label className="text-xs">{l}</Label>
                  <Input type="number" min="0" value={(form as any)[k]} onChange={(e) => setF(k, e.target.value)} />
                </div>
              ))}
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-1">Deductions (-)</p>
            <div className="grid grid-cols-2 gap-2">
              {[["loanBalance","Loan Outstanding"],["otherDeductions","Other Deductions"]].map(([k, l]) => (
                <div key={k} className="space-y-1">
                  <Label className="text-xs">{l}</Label>
                  <Input type="number" min="0" value={(form as any)[k]} onChange={(e) => setF(k, e.target.value)} />
                </div>
              ))}
            </div>
            <div className={`rounded-lg p-3 text-sm space-y-1 ${netSettlement >= 0 ? "bg-green-50" : "bg-red-50"}`}>
              <div className="flex justify-between text-xs text-muted-foreground"><span>Pending Salary + Hold + Gratuity</span><span>+PKR {(n("pendingSalary")+n("securityHoldBalance")+n("gratuity")).toLocaleString()}</span></div>
              <div className="flex justify-between text-xs text-muted-foreground"><span>Loan + Other Deductions</span><span>-PKR {(n("loanBalance")+n("otherDeductions")).toLocaleString()}</span></div>
              <div className={`flex justify-between font-bold border-t pt-1 ${netSettlement >= 0 ? "text-green-700" : "text-red-700"}`}><span>Net Settlement</span><span>PKR {netSettlement.toLocaleString()}</span></div>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setF("notes", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMut.isPending}>
              {createMut.isPending ? "Saving..." : "Generate Settlement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Auto-Calculate Dialog */}
      <Dialog open={aiMode} onOpenChange={(o) => !o && setAiMode(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Bot size={16} className="text-blue-600" /> AI Settlement Calculator</DialogTitle></DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground text-xs">Select an employee and the system will auto-fill their settlement from existing records (salary structure, security holds, outstanding loans).</p>
            <div className="space-y-1">
              <Label>Employee</Label>
              <Select value={aiStaffId || "_none_"} onValueChange={(v) => setAiStaffId(v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">Select...</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {aiStaffId && (() => {
              const hold = (holds as any[]).find((h) => h.staffId === aiStaffId && h.status === "active");
              const loan = (loans as any[]).find((l) => l.staffId === aiStaffId && l.status === "active");
              const staffRec = staff.find((s) => s.id === aiStaffId) as any;
              const basic = staffRec?.salary ? parseFloat(staffRec.salary) : 0;
              const net2 = basic + (hold?.balance ?? 0) - (loan?.remainingBalance ?? 0);
              return (
                <div className="bg-blue-50 rounded-lg p-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-blue-800 mb-1">Estimated Settlement</p>
                  <div className="flex justify-between"><span className="text-muted-foreground">Pending Salary</span><span>PKR {basic.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Security Hold Balance</span><span className="text-green-600">+PKR {(hold?.balance ?? 0).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Loan Outstanding</span><span className="text-red-500">-PKR {(loan?.remainingBalance ?? 0).toLocaleString()}</span></div>
                  <div className="border-t pt-1 flex justify-between font-bold text-sm"><span>Net Settlement</span><span className={net2 >= 0 ? "text-green-700" : "text-red-700"}>PKR {net2.toLocaleString()}</span></div>
                </div>
              );
            })()}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAiMode(false)}>Cancel</Button>
            <Button onClick={autoFill} disabled={!aiStaffId}>Use This Data</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Print Settlement Letter */}
      {printTarget && (
        <Dialog open={!!printTarget} onOpenChange={() => setPrintTarget(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Settlement Letter</DialogTitle></DialogHeader>
            <div className="border rounded-lg p-5 space-y-4 text-sm">
              <div className="text-center border-b pb-3">
                <h2 className="text-lg font-bold">FINAL SETTLEMENT STATEMENT</h2>
                <p className="text-xs text-muted-foreground">Date: {printTarget.settlementDate ?? new Date().toLocaleDateString()}</p>
              </div>
              <div className="grid grid-cols-2 gap-1 text-xs">
                <div><span className="text-muted-foreground">Employee: </span><span className="font-medium">{printTarget.staffName}</span></div>
                <div><span className="text-muted-foreground">Last Working Day: </span><span className="font-medium">{printTarget.lastWorkingDay ?? "—"}</span></div>
              </div>
              <table className="w-full text-xs">
                <tbody>
                  {[
                    ["Pending Salary", (printTarget.pendingSalary ?? 0).toLocaleString(), "credit"],
                    ["Security Hold Return", (printTarget.securityHoldBalance ?? 0).toLocaleString(), "credit"],
                    ["Gratuity", (printTarget.gratuity ?? 0).toLocaleString(), "credit"],
                    ["Loan Deduction", (printTarget.loanBalance ?? 0).toLocaleString(), "debit"],
                    ["Other Deductions", (printTarget.otherDeductions ?? 0).toLocaleString(), "debit"],
                  ].map(([label, val, type]) => (
                    <tr key={String(label)} className="border-b">
                      <td className="py-1.5">{label}</td>
                      <td className={`py-1.5 text-right ${type === "credit" ? "text-green-600" : "text-red-500"}`}>{type === "credit" ? "+" : "-"}PKR {val}</td>
                    </tr>
                  ))}
                  <tr className="bg-muted">
                    <td className="py-2 font-bold">NET SETTLEMENT</td>
                    <td className={`py-2 text-right font-bold ${(printTarget.netSettlement ?? 0) >= 0 ? "text-green-700" : "text-red-700"}`}>PKR {(printTarget.netSettlement ?? 0).toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
              {printTarget.notes && <p className="text-xs text-muted-foreground border-t pt-2">Notes: {printTarget.notes}</p>}
              <div className="flex justify-between text-xs text-muted-foreground pt-2 border-t">
                <span>Employee Signature: _______________</span>
                <span>Authorized By: _______________</span>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPrintTarget(null)}>Close</Button>
              <Button onClick={() => window.print()} className="gap-1.5"><Printer size={14} /> Print</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
