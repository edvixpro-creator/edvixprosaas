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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Unlock, TrendingDown, TrendingUp } from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

interface Props { staff: Staff[] }

const STATUS_COLORS: Record<string, string> = { active: "bg-green-100 text-green-700", released: "bg-gray-100 text-gray-600", partial_release: "bg-amber-100 text-amber-700" };

const EMPTY_HOLD = { staffId: "", holdType: "fixed", fixedAmount: "0", percentage: "0", monthlyDeduction: "0", startDate: "", notes: "" };

export default function SecurityHolds({ staff }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_HOLD);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [releaseTarget, setReleaseTarget] = useState<any>(null);
  const [releaseAmount, setReleaseAmount] = useState("");
  const [releaseNotes, setReleaseNotes] = useState("");
  const [releaseType, setReleaseType] = useState<"partial" | "full">("partial");
  const [ledgerStaffId, setLedgerStaffId] = useState<string>("_all_");

  const { data: holds = [], isLoading } = useQuery({ queryKey: ["security-holds"], queryFn: () => apiFetch("/api/security-holds") });
  const { data: ledger = [], isLoading: ledgerLoading } = useQuery({ queryKey: ["hold-ledger", ledgerStaffId], queryFn: () => apiFetch(`/api/hold-ledger${ledgerStaffId !== "_all_" ? `?staffId=${ledgerStaffId}` : ""}`) });

  const invalidate = () => { qc.invalidateQueries({ queryKey: ["security-holds"] }); qc.invalidateQueries({ queryKey: ["hold-ledger"] }); };

  const createMut = useMutation({
    mutationFn: (data: any) => apiFetch("/api/security-holds", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Security hold created" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => apiFetch(`/api/security-holds/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Hold updated" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/security-holds/${id}`, { method: "DELETE" }),
    onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "Deleted" }); },
  });
  const releaseMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => apiFetch(`/api/security-holds/${id}/release`, { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setReleaseTarget(null); setReleaseAmount(""); toast({ title: "Hold released successfully" }); },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  function openEdit(h: any) {
    setEditing(h);
    setForm({ staffId: h.staffId, holdType: h.holdType, fixedAmount: String(h.fixedAmount ?? 0), percentage: String(h.percentage ?? 0), monthlyDeduction: String(h.monthlyDeduction ?? 0), startDate: h.startDate ?? "", notes: h.notes ?? "" });
    setOpen(true);
  }

  function setF(key: string, val: string) { setForm((f) => ({ ...f, [key]: val })); }

  async function handleSave() {
    if (!form.staffId) { toast({ title: "Select a staff member", variant: "destructive" }); return; }
    const payload = { staffId: form.staffId, holdType: form.holdType, fixedAmount: form.holdType === "fixed" ? Number(form.fixedAmount) || 0 : null, percentage: form.holdType === "percentage" ? Number(form.percentage) || 0 : null, monthlyDeduction: Number(form.monthlyDeduction) || 0, startDate: form.startDate || null, notes: form.notes || null };
    if (editing) await updateMut.mutateAsync({ id: editing.id, data: payload });
    else await createMut.mutateAsync(payload);
  }

  function handleRelease() {
    if (!releaseTarget) return;
    releaseMut.mutate({ id: releaseTarget.id, data: { amount: Number(releaseAmount) || 0, notes: releaseNotes, type: releaseType } });
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="holds">
        <TabsList>
          <TabsTrigger value="holds">Security Holds</TabsTrigger>
          <TabsTrigger value="ledger">Hold Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="holds" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Manage security deposits deducted from employee salaries monthly.</p>
            <Button size="sm" onClick={() => { setEditing(null); setForm(EMPTY_HOLD); setOpen(true); }} className="gap-1.5">
              <Plus size={14} /> Add Security Hold
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {isLoading ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
                : (holds as any[]).length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">No security holds configured.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Type</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Monthly Ded.</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Accumulated</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Released</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Balance</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Status</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs w-28">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(holds as any[]).map((h) => (
                          <TableRow key={h.id} className="hover:bg-muted/30">
                            <TableCell className="font-medium text-sm py-2">{h.staffName ?? h.staffId.slice(0, 8)}</TableCell>
                            <TableCell className="text-sm py-2">
                              {h.holdType === "fixed" ? `Fixed: ${(h.fixedAmount ?? 0).toLocaleString()}` : `${h.percentage}%`}
                            </TableCell>
                            <TableCell className="text-right text-sm py-2">{(h.monthlyDeduction ?? 0).toLocaleString()}</TableCell>
                            <TableCell className="text-right text-sm py-2">{(h.totalAccumulated ?? 0).toLocaleString()}</TableCell>
                            <TableCell className="text-right text-sm text-green-600 py-2">{(h.totalReleased ?? 0).toLocaleString()}</TableCell>
                            <TableCell className="text-right text-sm font-semibold py-2">PKR {(h.balance ?? 0).toLocaleString()}</TableCell>
                            <TableCell className="py-2">
                              <Badge variant="outline" className={`text-xs ${STATUS_COLORS[h.status] ?? ""}`}>{h.status}</Badge>
                            </TableCell>
                            <TableCell className="py-2">
                              <div className="flex gap-0.5">
                                {h.balance > 0 && (
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" title="Release Hold" onClick={() => { setReleaseTarget(h); setReleaseAmount(String(h.balance)); setReleaseType("partial"); setReleaseNotes(""); }}>
                                    <Unlock size={13} />
                                  </Button>
                                )}
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(h)}><Pencil size={13} /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(h)}><Trash2 size={13} /></Button>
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
        </TabsContent>

        <TabsContent value="ledger" className="mt-4 space-y-4">
          <div className="flex items-center gap-3">
            <Label className="text-sm shrink-0">Filter by Employee:</Label>
            <Select value={ledgerStaffId} onValueChange={setLedgerStaffId}>
              <SelectTrigger className="w-56"><SelectValue placeholder="All employees" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All Employees</SelectItem>
                {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Card>
            <CardContent className="p-0">
              {ledgerLoading ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
                : (ledger as any[]).length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">No ledger entries. Entries are created when holds are deducted or released.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Date</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Type</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Amount</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Running Balance</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Month</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Notes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(ledger as any[]).map((l) => (
                          <TableRow key={l.id} className="hover:bg-muted/30">
                            <TableCell className="text-sm py-2">{new Date(l.createdAt).toLocaleDateString()}</TableCell>
                            <TableCell className="py-2">
                              <Badge variant="outline" className={`text-xs ${l.type === "deduction" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
                                {l.type === "deduction" ? <TrendingDown size={11} className="inline mr-1" /> : <TrendingUp size={11} className="inline mr-1" />}
                                {l.type}
                              </Badge>
                            </TableCell>
                            <TableCell className={`text-right text-sm py-2 font-medium ${l.type === "deduction" ? "text-red-600" : "text-green-600"}`}>
                              {l.type === "deduction" ? "-" : "+"}PKR {(l.amount ?? 0).toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right text-sm py-2">PKR {(l.runningBalance ?? 0).toLocaleString()}</TableCell>
                            <TableCell className="text-sm py-2 text-muted-foreground">{l.month ?? "—"}</TableCell>
                            <TableCell className="text-sm py-2 text-muted-foreground max-w-32 truncate">{l.notes ?? "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Hold Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Security Hold" : "Add Security Hold"}</DialogTitle></DialogHeader>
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
              <Label>Hold Type</Label>
              <Select value={form.holdType} onValueChange={(v) => setF("holdType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed Amount</SelectItem>
                  <SelectItem value="percentage">Percentage of Salary</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.holdType === "fixed" ? (
              <div className="space-y-1">
                <Label>Fixed Hold Amount (PKR)</Label>
                <Input type="number" min="0" value={form.fixedAmount} onChange={(e) => setF("fixedAmount", e.target.value)} />
              </div>
            ) : (
              <div className="space-y-1">
                <Label>Percentage (%)</Label>
                <Input type="number" min="0" max="100" value={form.percentage} onChange={(e) => setF("percentage", e.target.value)} />
              </div>
            )}
            <div className="space-y-1">
              <Label>Monthly Deduction (PKR)</Label>
              <Input type="number" min="0" value={form.monthlyDeduction} onChange={(e) => setF("monthlyDeduction", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Start Date</Label>
              <Input type="date" value={form.startDate} onChange={(e) => setF("startDate", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setF("notes", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}>
              {createMut.isPending || updateMut.isPending ? "Saving..." : "Save Hold"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Release Dialog */}
      <Dialog open={!!releaseTarget} onOpenChange={(o) => !o && setReleaseTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Release Security Hold</DialogTitle></DialogHeader>
          {releaseTarget && (
            <div className="space-y-3">
              <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-muted-foreground">Employee</span><span className="font-medium">{releaseTarget.staffName}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Available Balance</span><span className="font-bold text-green-700">PKR {(releaseTarget.balance ?? 0).toLocaleString()}</span></div>
              </div>
              <div className="space-y-1">
                <Label>Release Type</Label>
                <Select value={releaseType} onValueChange={(v) => { setReleaseType(v as any); if (v === "full") setReleaseAmount(String(releaseTarget.balance)); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="partial">Partial Release</SelectItem>
                    <SelectItem value="full">Full Release</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {releaseType === "partial" && (
                <div className="space-y-1">
                  <Label>Amount to Release (PKR)</Label>
                  <Input type="number" min="0" max={releaseTarget.balance} value={releaseAmount} onChange={(e) => setReleaseAmount(e.target.value)} />
                </div>
              )}
              <div className="space-y-1">
                <Label>Notes</Label>
                <Textarea rows={2} value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} placeholder="Reason for release..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseTarget(null)}>Cancel</Button>
            <Button onClick={handleRelease} disabled={releaseMut.isPending} className="bg-green-600 hover:bg-green-700">
              {releaseMut.isPending ? "Releasing..." : "Confirm Release"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Security Hold?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the hold record and all ledger entries.</AlertDialogDescription>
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
