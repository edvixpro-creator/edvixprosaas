import { useState } from "react";
import {
  useListFeeStructures,
  useCreateFeeStructure,
  useListFeeHeads,
  useListClasses,
  useGenerateFeeInvoices,
  getListFeeStructuresQueryKey,
  getListFeeInvoicesQueryKey,
} from "@workspace/api-client-react";
import type { FeeStructure } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { Plus, Zap, Pencil } from "lucide-react";

const THIS_YEAR = new Date().getFullYear();
const MONTH_OPTIONS = [
  ...[THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].flatMap((y) =>
    Array.from({ length: 12 }, (_, i) => ({
      value: `${y}-${String(i + 1).padStart(2, "0")}`,
      label: `${new Date(y, i, 1).toLocaleString("default", { month: "long" })} ${y}`,
    })),
  ),
];

const blankForm = {
  name: "", classId: "", feeHeadId: "", month: "", amount: "",
  dueDate: "", lateFineType: "", lateFineAmount: "", lateFineAfterDays: "",
};

const blankGen = { classId: "", month: "" };

export default function FeeStructuresPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: structures = [], isLoading } = useListFeeStructures({
    query: { queryKey: getListFeeStructuresQueryKey() },
  });
  const { data: heads = [] } = useListFeeHeads({ query: { queryKey: ["fee-heads"] } });
  const { data: classes = [] } = useListClasses({ query: { queryKey: ["classes"] } });

  const createStructure = useCreateFeeStructure();
  const generateInvoices = useGenerateFeeInvoices();

  // Create dialog
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [saving, setSaving] = useState(false);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<FeeStructure | null>(null);
  const [editForm, setEditForm] = useState(blankForm);
  const [editSaving, setEditSaving] = useState(false);

  // Generate dialog
  const [genOpen, setGenOpen] = useState(false);
  const [genTarget, setGenTarget] = useState<FeeStructure | null>(null);
  const [genForm, setGenForm] = useState(blankGen);
  const [generating, setGenerating] = useState(false);

  function openEdit(s: FeeStructure) {
    setEditTarget(s);
    setEditForm({
      name: s.name,
      classId: s.classId ?? "",
      feeHeadId: s.feeHeadId ?? "",
      month: s.month ?? "",
      amount: String(s.amount),
      dueDate: s.dueDate ? String(s.dueDate).slice(0, 10) : "",
      lateFineType: s.lateFineType ?? "",
      lateFineAmount: s.lateFineAmount != null ? String(s.lateFineAmount) : "",
      lateFineAfterDays: s.lateFineAfterDays != null ? String(s.lateFineAfterDays) : "",
    });
    setEditOpen(true);
  }

  async function handleCreate() {
    if (!form.name || !form.amount) {
      toast({ title: "Name and amount are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await createStructure.mutateAsync({
        data: {
          name: form.name,
          classId: form.classId || null,
          feeHeadId: (form.feeHeadId || null) as any,
          month: (form.month || null) as any,
          amount: parseFloat(form.amount),
          dueDate: (form.dueDate || null) as any,
          lateFineType: (form.lateFineType || null) as any,
          lateFineAmount: form.lateFineAmount ? (parseFloat(form.lateFineAmount) as any) : null,
          lateFineAfterDays: form.lateFineAfterDays ? (parseInt(form.lateFineAfterDays) as any) : null,
        } as any,
      });
      qc.invalidateQueries({ queryKey: getListFeeStructuresQueryKey() });
      toast({ title: "Fee structure created" });
      setOpen(false);
      setForm(blankForm);
    } catch {
      toast({ title: "Failed to create structure", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit() {
    if (!editTarget) return;
    if (!editForm.name || !editForm.amount) {
      toast({ title: "Name and amount are required", variant: "destructive" });
      return;
    }
    setEditSaving(true);
    try {
      const resp = await fetch(`/api/fee-structures/${editTarget.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          classId: editForm.classId || null,
          feeHeadId: editForm.feeHeadId || null,
          month: editForm.month || null,
          amount: parseFloat(editForm.amount),
          dueDate: editForm.dueDate || null,
          lateFineType: editForm.lateFineType || null,
          lateFineAmount: editForm.lateFineAmount ? parseFloat(editForm.lateFineAmount) : null,
          lateFineAfterDays: editForm.lateFineAfterDays ? parseInt(editForm.lateFineAfterDays) : null,
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error ?? "Failed to update");
      }
      await qc.invalidateQueries({ queryKey: getListFeeStructuresQueryKey() });
      toast({ title: "Fee structure updated" });
      setEditOpen(false);
      setEditTarget(null);
    } catch (e: any) {
      toast({ title: e.message ?? "Failed to update structure", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  }

  async function handleGenerate() {
    if (!genTarget) return;
    setGenerating(true);
    try {
      const result = await generateInvoices.mutateAsync({
        structureId: genTarget.id,
      });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: `Generated ${(result as any).created ?? 0} invoices` });
      setGenOpen(false);
    } catch {
      toast({ title: "Failed to generate invoices", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fee Structures</h1>
          <p className="text-muted-foreground mt-1">Templates that define fee amounts per class, head, and month.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> New Structure
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Fee Head</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Month</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Late Fine</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {structures.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell>{s.feeHeadName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell>{s.className ?? <span className="text-muted-foreground">All</span>}</TableCell>
                  <TableCell>{s.month ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="font-semibold">Rs {s.amount.toLocaleString()}</TableCell>
                  <TableCell>
                    {s.dueDate ? new Date(s.dueDate).toLocaleDateString() : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    {s.lateFineType ? (
                      <Badge variant="outline" className="text-xs">
                        {s.lateFineType === "percent" ? `${s.lateFineAmount}%` : `Rs ${s.lateFineAmount}`}
                        {s.lateFineAfterDays ? ` after ${s.lateFineAfterDays}d` : ""}
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        + Configure
                      </button>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm" variant="outline"
                        onClick={() => { setGenTarget(s); setGenForm({ classId: s.classId ?? "", month: s.month ?? "" }); setGenOpen(true); }}
                      >
                        <Zap className="w-3 h-3 mr-1" /> Generate
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {structures.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No structures yet. Create a structure to start generating invoices.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create Structure Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Fee Structure</DialogTitle></DialogHeader>
          <StructureForm form={form} setForm={setForm} heads={heads} classes={classes} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? "Saving…" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Structure Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Fee Structure</DialogTitle>
          </DialogHeader>
          <StructureForm form={editForm} setForm={setEditForm} heads={heads} classes={classes} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={editSaving}>{editSaving ? "Saving…" : "Save Changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generate Invoices Dialog */}
      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Generate Invoices</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Structure: <span className="font-medium text-foreground">{genTarget?.name}</span>
          </p>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Class (override)</Label>
              <Select value={genForm.classId || "_all"} onValueChange={(v) => setGenForm({ ...genForm, classId: v === "_all" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Use structure default" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">Use structure default</SelectItem>
                  {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Month (override)</Label>
              <Select value={genForm.month || "_all"} onValueChange={(v) => setGenForm({ ...genForm, month: v === "_all" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Use structure default" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all">Use structure default</SelectItem>
                  {MONTH_OPTIONS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenOpen(false)}>Cancel</Button>
            <Button onClick={handleGenerate} disabled={generating}>
              <Zap className="w-4 h-4 mr-2" />
              {generating ? "Generating…" : "Generate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StructureForm({
  form, setForm, heads, classes,
}: {
  form: ReturnType<typeof useState<typeof blankForm>>[0];
  setForm: (f: any) => void;
  heads: any[];
  classes: any[];
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="col-span-2 space-y-1.5">
        <Label>Structure Name *</Label>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Monthly Tuition - Class 5" />
      </div>
      <div className="space-y-1.5">
        <Label>Fee Head</Label>
        <Select value={form.feeHeadId || "_none"} onValueChange={(v) => setForm({ ...form, feeHeadId: v === "_none" ? "" : v })}>
          <SelectTrigger><SelectValue placeholder="Select head" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_none">None</SelectItem>
            {heads.filter((h) => h.isActive).map((h) => (
              <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Class</Label>
        <Select value={form.classId || "_all"} onValueChange={(v) => setForm({ ...form, classId: v === "_all" ? "" : v })}>
          <SelectTrigger><SelectValue placeholder="All classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Classes</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Month</Label>
        <Select value={form.month || "_none"} onValueChange={(v) => setForm({ ...form, month: v === "_none" ? "" : v })}>
          <SelectTrigger><SelectValue placeholder="No month" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_none">No month</SelectItem>
            {MONTH_OPTIONS.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Amount *</Label>
        <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" />
      </div>
      <div className="space-y-1.5">
        <Label>Due Date</Label>
        <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
      </div>
      <div className="col-span-2 border-t pt-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase mb-3">Late Fine (Optional)</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Fine Type</Label>
            <Select value={form.lateFineType || "_none"} onValueChange={(v) => setForm({ ...form, lateFineType: v === "_none" ? "" : v })}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_none">None</SelectItem>
                <SelectItem value="fixed">Fixed Amount</SelectItem>
                <SelectItem value="percent">Percentage</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{form.lateFineType === "percent" ? "Percent %" : "Amount (Rs)"}</Label>
            <Input
              type="number"
              value={form.lateFineAmount}
              onChange={(e) => setForm({ ...form, lateFineAmount: e.target.value })}
              placeholder="0"
              disabled={!form.lateFineType}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Grace Days</Label>
            <Input
              type="number"
              value={form.lateFineAfterDays}
              onChange={(e) => setForm({ ...form, lateFineAfterDays: e.target.value })}
              placeholder="0"
              disabled={!form.lateFineType}
            />
          </div>
        </div>
        {form.lateFineType && (
          <p className="text-xs text-muted-foreground mt-2">
            {form.lateFineType === "percent"
              ? `A ${form.lateFineAmount || "0"}% fine will be added after ${form.lateFineAfterDays || "0"} days overdue.`
              : `A fixed fine of Rs ${form.lateFineAmount || "0"} will be added after ${form.lateFineAfterDays || "0"} days overdue.`}
          </p>
        )}
      </div>
    </div>
  );
}
