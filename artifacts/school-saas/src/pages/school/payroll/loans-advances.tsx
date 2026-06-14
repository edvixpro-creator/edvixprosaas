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
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, DollarSign, CheckCircle } from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

interface Props { staff: Staff[] }

const EMPTY = { staffId: "", loanType: "loan", principalAmount: "0", monthlyInstallment: "0", startMonth: "", purpose: "", notes: "" };

export default function LoansAdvances({ staff }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(EMPTY);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmount, setPayAmount] = useState("");
  const [filterType, setFilterType] = useState("_all_");
  const [filterStatus, setFilterStatus] = useState("_all_");

  const { data: loans = [], isLoading } = useQuery({ queryKey: ["loans"], queryFn: () => apiFetch("/api/loans") });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["loans"] });

  const createMut = useMutation({
    mutationFn: (data: any) => apiFetch("/api/loans", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Loan/advance created" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => apiFetch(`/api/loans/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Updated" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/loans/${id}`, { method: "DELETE" }),
    onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "Deleted" }); },
  });
  const payInstallment = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => apiFetch(`/api/loans/${id}/pay-installment`, { method: "POST", body: JSON.stringify({ amount }) }),
    onSuccess: () => { invalidate(); setPayTarget(null); setPayAmount(""); toast({ title: "Installment recorded" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  function setF(k: string, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  function openEdit(l: any) {
    setEditing(l);
    setForm({ staffId: l.staffId, loanType: l.loanType, principalAmount: String(l.principalAmount), monthlyInstallment: String(l.monthlyInstallment), startMonth: l.startMonth ?? "", purpose: l.purpose ?? "", notes: l.notes ?? "" });
    setOpen(true);
  }

  async function handleSave() {
    if (!form.staffId) { toast({ title: "Select a staff member", variant: "destructive" }); return; }
    const payload = { staffId: form.staffId, loanType: form.loanType, principalAmount: Number(form.principalAmount) || 0, monthlyInstallment: Number(form.monthlyInstallment) || 0, startMonth: form.startMonth || null, purpose: form.purpose || null, notes: form.notes || null };
    if (editing) updateMut.mutate({ id: editing.id, data: payload });
    else createMut.mutate(payload);
  }

  const filtered = (loans as any[]).filter((l) => {
    if (filterType !== "_all_" && l.loanType !== filterType) return false;
    if (filterStatus !== "_all_" && l.status !== filterStatus) return false;
    return true;
  });

  const totalActive = (loans as any[]).filter((l) => l.status === "active").reduce((s: number, l: any) => s + l.remainingBalance, 0);
  const totalPrincipal = (loans as any[]).reduce((s: number, l: any) => s + l.principalAmount, 0);
  const totalSettled = (loans as any[]).filter((l) => l.status === "settled").length;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Total Outstanding</p><p className="text-xl font-bold text-orange-600">PKR {totalActive.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Total Disbursed</p><p className="text-xl font-bold">PKR {totalPrincipal.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-muted-foreground">Fully Settled</p><p className="text-xl font-bold text-green-600">{totalSettled}</p></CardContent></Card>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Types</SelectItem>
            <SelectItem value="loan">Loan</SelectItem>
            <SelectItem value="advance">Advance</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="settled">Settled</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex-1" />
        <Button size="sm" onClick={() => { setEditing(null); setForm(EMPTY); setOpen(true); }} className="gap-1.5">
          <Plus size={14} /> Add Loan/Advance
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
            : filtered.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">No loans or advances found.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Type</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Principal</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Remaining</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Progress</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Installment</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Start</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Status</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs w-28">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((l: any) => {
                      const pct = l.principalAmount > 0 ? Math.round(((l.principalAmount - l.remainingBalance) / l.principalAmount) * 100) : 0;
                      return (
                        <TableRow key={l.id} className="hover:bg-muted/30">
                          <TableCell className="font-medium text-sm py-2">{l.staffName ?? l.staffId.slice(0, 8)}</TableCell>
                          <TableCell className="py-2">
                            <Badge variant="outline" className={`text-xs ${l.loanType === "advance" ? "bg-purple-50 text-purple-700" : "bg-blue-50 text-blue-700"}`}>
                              {l.loanType === "advance" ? "Advance" : "Loan"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-sm py-2">{l.principalAmount.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm font-semibold text-orange-600 py-2">{l.remainingBalance.toLocaleString()}</TableCell>
                          <TableCell className="py-2 min-w-24">
                            <div className="space-y-0.5">
                              <Progress value={pct} className="h-1.5" />
                              <p className="text-xs text-muted-foreground">{pct}% paid</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-sm py-2">{l.monthlyInstallment.toLocaleString()}</TableCell>
                          <TableCell className="text-sm text-muted-foreground py-2">{l.startMonth ?? "—"}</TableCell>
                          <TableCell className="py-2">
                            <Badge variant="outline" className={`text-xs ${l.status === "settled" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                              {l.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-2">
                            <div className="flex gap-0.5">
                              {l.status === "active" && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" title="Pay Installment" onClick={() => { setPayTarget(l); setPayAmount(String(l.monthlyInstallment)); }}>
                                  <DollarSign size={13} />
                                </Button>
                              )}
                              {l.status === "active" && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600" title="Mark Settled" onClick={() => updateMut.mutate({ id: l.id, data: { staffId: l.staffId, status: "settled", remainingBalance: 0 } })}>
                                  <CheckCircle size={13} />
                                </Button>
                              )}
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(l)}><Pencil size={13} /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(l)}><Trash2 size={13} /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Loan/Advance" : "Add Loan/Advance"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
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
            <div className="space-y-1">
              <Label>Type</Label>
              <Select value={form.loanType} onValueChange={(v) => setF("loanType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="loan">Loan</SelectItem>
                  <SelectItem value="advance">Salary Advance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Principal Amount</Label>
                <Input type="number" min="0" value={form.principalAmount} onChange={(e) => setF("principalAmount", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Monthly Installment</Label>
                <Input type="number" min="0" value={form.monthlyInstallment} onChange={(e) => setF("monthlyInstallment", e.target.value)} />
              </div>
            </div>
            {Number(form.monthlyInstallment) > 0 && Number(form.principalAmount) > 0 && (
              <p className="text-xs text-muted-foreground bg-muted px-3 py-2 rounded">
                Estimated tenure: {Math.ceil(Number(form.principalAmount) / Number(form.monthlyInstallment))} months
              </p>
            )}
            <div className="space-y-1">
              <Label>Start Month</Label>
              <Input type="month" value={form.startMonth} onChange={(e) => setF("startMonth", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Purpose</Label>
              <Input value={form.purpose} onChange={(e) => setF("purpose", e.target.value)} placeholder="Medical, education, emergency..." />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setF("notes", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}>
              {createMut.isPending || updateMut.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pay Installment Dialog */}
      <Dialog open={!!payTarget} onOpenChange={(o) => !o && setPayTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Pay Installment</DialogTitle></DialogHeader>
          {payTarget && (
            <div className="space-y-3">
              <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-muted-foreground">Employee</span><span className="font-medium">{payTarget.staffName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Remaining Balance</span><span className="font-bold text-orange-600">PKR {payTarget.remainingBalance.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Standard Installment</span><span>PKR {payTarget.monthlyInstallment.toLocaleString()}</span></div>
              </div>
              <div className="space-y-1">
                <Label>Payment Amount</Label>
                <Input type="number" min="0" max={payTarget.remainingBalance} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayTarget(null)}>Cancel</Button>
            <Button onClick={() => payInstallment.mutate({ id: payTarget?.id, amount: Number(payAmount) || 0 })} disabled={payInstallment.isPending}>
              {payInstallment.isPending ? "Processing..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Loan/Advance?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this loan record.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMut.mutate(deleteTarget?.id)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
