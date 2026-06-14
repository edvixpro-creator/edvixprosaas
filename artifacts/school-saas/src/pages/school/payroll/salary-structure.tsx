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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Copy } from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

interface Props { staff: Staff[] }

const EMPTY = { staffId: "", basicSalary: "0", houseRent: "0", medicalAllowance: "0", conveyanceAllowance: "0", specialAllowance: "0", otherAllowance: "0", incomeTax: "0", providentFund: "0", eobiContribution: "0", otherDeduction: "0", effectiveFrom: "", notes: "" };

type FormType = typeof EMPTY;

export default function SalaryStructure({ staff }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<FormType>(EMPTY);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const { data: structures = [], isLoading } = useQuery({ queryKey: ["salary-structures"], queryFn: () => apiFetch("/api/salary-structures") });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["salary-structures"] });

  const createMut = useMutation({
    mutationFn: (data: any) => apiFetch("/api/salary-structures", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Salary structure saved" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => apiFetch(`/api/salary-structures/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Structure updated" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/salary-structures/${id}`, { method: "DELETE" }),
    onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "Deleted" }); },
  });

  function toForm(s: any): FormType {
    return { staffId: s.staffId, basicSalary: String(s.basicSalary ?? 0), houseRent: String(s.houseRent ?? 0), medicalAllowance: String(s.medicalAllowance ?? 0), conveyanceAllowance: String(s.conveyanceAllowance ?? 0), specialAllowance: String(s.specialAllowance ?? 0), otherAllowance: String(s.otherAllowance ?? 0), incomeTax: String(s.incomeTax ?? 0), providentFund: String(s.providentFund ?? 0), eobiContribution: String(s.eobiContribution ?? 0), otherDeduction: String(s.otherDeduction ?? 0), effectiveFrom: s.effectiveFrom ?? "", notes: s.notes ?? "" };
  }

  function openNew() { setEditing(null); setForm(EMPTY); setOpen(true); }
  function openEdit(s: any) { setEditing(s); setForm(toForm(s)); setOpen(true); }
  function copyFrom(s: any) { setEditing(null); setForm({ ...toForm(s), staffId: "" }); setOpen(true); }

  function n(key: keyof FormType) { return Number(form[key]) || 0; }
  const totalAllowances = n("houseRent") + n("medicalAllowance") + n("conveyanceAllowance") + n("specialAllowance") + n("otherAllowance");
  const totalDeductions = n("incomeTax") + n("providentFund") + n("eobiContribution") + n("otherDeduction");
  const gross = n("basicSalary") + totalAllowances;
  const net = gross - totalDeductions;

  async function handleSave() {
    if (!form.staffId) { toast({ title: "Select a staff member", variant: "destructive" }); return; }
    const payload = { staffId: form.staffId, basicSalary: n("basicSalary"), houseRent: n("houseRent"), medicalAllowance: n("medicalAllowance"), conveyanceAllowance: n("conveyanceAllowance"), specialAllowance: n("specialAllowance"), otherAllowance: n("otherAllowance"), incomeTax: n("incomeTax"), providentFund: n("providentFund"), eobiContribution: n("eobiContribution"), otherDeduction: n("otherDeduction"), effectiveFrom: form.effectiveFrom || null, notes: form.notes || null };
    if (editing) await updateMut.mutateAsync({ id: editing.id, data: payload });
    else await createMut.mutateAsync(payload);
  }

  function setF(key: string, val: string) { setForm((f) => ({ ...f, [key]: val })); }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Define salary components per employee. Active structure is used for payroll generation.</p>
        <Button size="sm" onClick={openNew} className="gap-1.5"><Plus size={14} /> Add Structure</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="p-6 space-y-2"><Skeleton className="h-8 w-full" /></div>
            : (structures as any[]).length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">No salary structures configured. Add one to enable bulk payroll generation.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Basic</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Allowances</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Gross</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Deductions</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Net</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Effective</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs">Status</TableHead>
                      <TableHead className="bg-[#1e3a5f] text-white text-xs w-24">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(structures as any[]).map((s) => {
                      const allw = s.houseRent + s.medicalAllowance + s.conveyanceAllowance + s.specialAllowance + s.otherAllowance;
                      const ded = s.incomeTax + s.providentFund + s.eobiContribution + s.otherDeduction;
                      const gr = s.basicSalary + allw;
                      return (
                        <TableRow key={s.id} className="hover:bg-muted/30">
                          <TableCell className="font-medium text-sm py-2">{s.staffName ?? s.staffId.slice(0, 8)}</TableCell>
                          <TableCell className="text-right text-sm py-2">{(s.basicSalary ?? 0).toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm text-green-600 py-2">+{allw.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm py-2">{gr.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm text-red-500 py-2">-{ded.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm font-bold py-2">PKR {(gr - ded).toLocaleString()}</TableCell>
                          <TableCell className="text-sm py-2 text-muted-foreground">{s.effectiveFrom ?? "—"}</TableCell>
                          <TableCell className="py-2">
                            <Badge variant={s.isActive ? "default" : "secondary"} className={`text-xs ${s.isActive ? "bg-green-600" : ""}`}>{s.isActive ? "Active" : "Inactive"}</Badge>
                          </TableCell>
                          <TableCell className="py-2">
                            <div className="flex gap-0.5">
                              <Button variant="ghost" size="icon" className="h-7 w-7" title="Copy for new employee" onClick={() => copyFrom(s)}><Copy size={13} /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(s)}><Pencil size={13} /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(s)}><Trash2 size={13} /></Button>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit Salary Structure" : "Add Salary Structure"}</DialogTitle></DialogHeader>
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

            <div className="space-y-1">
              <Label>Basic Salary</Label>
              <Input type="number" min="0" value={form.basicSalary} onChange={(e) => setF("basicSalary", e.target.value)} />
            </div>

            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-1">Allowances / Earnings</p>
            <div className="grid grid-cols-2 gap-2">
              {[["houseRent","House Rent"],["medicalAllowance","Medical"],["conveyanceAllowance","Conveyance"],["specialAllowance","Special"],["otherAllowance","Other Allowance"]].map(([k, l]) => (
                <div key={k} className="space-y-1">
                  <Label className="text-xs">{l}</Label>
                  <Input type="number" min="0" value={(form as any)[k]} onChange={(e) => setF(k, e.target.value)} />
                </div>
              ))}
            </div>

            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-1">Deductions</p>
            <div className="grid grid-cols-2 gap-2">
              {[["incomeTax","Income Tax"],["providentFund","Provident Fund"],["eobiContribution","EOBI"],["otherDeduction","Other Deduction"]].map(([k, l]) => (
                <div key={k} className="space-y-1">
                  <Label className="text-xs">{l}</Label>
                  <Input type="number" min="0" value={(form as any)[k]} onChange={(e) => setF(k, e.target.value)} />
                </div>
              ))}
            </div>

            {/* Live Summary */}
            <div className="bg-muted rounded-lg p-3 text-sm space-y-1.5">
              <div className="flex justify-between"><span className="text-muted-foreground">Basic</span><span>PKR {n("basicSalary").toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">+ Allowances</span><span className="text-green-600">+PKR {totalAllowances.toLocaleString()}</span></div>
              <div className="flex justify-between font-medium"><span>= Gross</span><span>PKR {gross.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">- Deductions</span><span className="text-red-500">-PKR {totalDeductions.toLocaleString()}</span></div>
              <div className="flex justify-between font-bold border-t pt-1.5"><span>Net Salary</span><span className="text-green-700">PKR {net.toLocaleString()}</span></div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Effective From</Label>
                <Input type="date" value={form.effectiveFrom} onChange={(e) => setF("effectiveFrom", e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setF("notes", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}>
              {createMut.isPending || updateMut.isPending ? "Saving..." : "Save Structure"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Salary Structure?</AlertDialogTitle>
            <AlertDialogDescription>This will remove the salary structure. Existing payroll records are not affected.</AlertDialogDescription>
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