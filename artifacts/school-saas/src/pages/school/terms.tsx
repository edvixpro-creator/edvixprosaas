import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListTerms, getListTermsQueryKey,
  useCreateTerm,
  useListClasses, getListClassesQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2 } from "lucide-react";

type Term = {
  id: string;
  name: string;
  academicYear?: string | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  resultDate?: string | Date | null;
  isCurrent: boolean;
  classId?: string | null;
  passingPercentage?: number | null;
  finalWeightage?: number | null;
  details?: string | null;
};

function formatDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return typeof d === "string" ? d : d.toISOString().slice(0, 10);
}

function toDateInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  return typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}

interface FormState {
  name: string;
  classId: string;
  passingPercentage: string;
  finalWeightage: string;
  startDate: string;
  endDate: string;
  resultDate: string;
  details: string;
  isCurrent: boolean;
}

const EMPTY_FORM: FormState = {
  name: "",
  classId: "",
  passingPercentage: "",
  finalWeightage: "",
  startDate: "",
  endDate: "",
  resultDate: "",
  details: "",
  isCurrent: false,
};

function fromTerm(t: Term): FormState {
  return {
    name: t.name,
    classId: t.classId ?? "",
    passingPercentage: t.passingPercentage != null ? String(t.passingPercentage) : "",
    finalWeightage: t.finalWeightage != null ? String(t.finalWeightage) : "",
    startDate: toDateInput(t.startDate),
    endDate: toDateInput(t.endDate),
    resultDate: toDateInput(t.resultDate),
    details: t.details ?? "",
    isCurrent: t.isCurrent,
  };
}

export default function TermsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTerm, setEditTerm] = useState<Term | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const { data: terms, isLoading } = useListTerms({ query: { queryKey: getListTermsQueryKey() } });
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const createTerm = useCreateTerm({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListTermsQueryKey() });
        closeDialog();
        toast({ title: editTerm ? "Term updated" : "Term created" });
      },
      onError: () => toast({ title: "Failed to save term", variant: "destructive" }),
    },
  });

  function openNew() {
    setEditTerm(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(t: Term) {
    setEditTerm(t);
    setForm(fromTerm(t));
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditTerm(null);
    setForm(EMPTY_FORM);
  }

  function set(key: keyof FormState, value: string | boolean) {
    setForm(f => ({ ...f, [key]: value }));
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast({ title: "Term Name is required", variant: "destructive" });
      return;
    }
    if (!form.startDate) {
      toast({ title: "Start Date is required", variant: "destructive" });
      return;
    }
    if (!form.endDate) {
      toast({ title: "End Date is required", variant: "destructive" });
      return;
    }

    const body = {
      name: form.name.trim(),
      classId: form.classId || null,
      passingPercentage: form.passingPercentage ? Number(form.passingPercentage) : null,
      finalWeightage: form.finalWeightage ? Number(form.finalWeightage) : null,
      startDate: form.startDate ? new Date(form.startDate) : null,
      endDate: form.endDate ? new Date(form.endDate) : null,
      resultDate: form.resultDate ? new Date(form.resultDate) : null,
      details: form.details || null,
      isCurrent: form.isCurrent,
    } as any;

    if (editTerm) {
      await fetch(`/api/terms/${editTerm.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      qc.invalidateQueries({ queryKey: getListTermsQueryKey() });
      closeDialog();
      toast({ title: "Term updated" });
    } else {
      createTerm.mutate({ data: body });
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/terms/${id}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: getListTermsQueryKey() });
    toast({ title: "Term deleted" });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Terms</h1>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4 mr-1" /> Add Term
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Term Name</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Result Date</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Passing %</TableHead>
                <TableHead>Weightage %</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {terms?.map((t) => {
                const term = t as Term;
                const cls = classes?.find(c => c.id === term.classId);
                return (
                  <TableRow key={term.id}>
                    <TableCell className="font-medium">{term.name}</TableCell>
                    <TableCell className="text-sm">
                      {formatDate(term.startDate)} → {formatDate(term.endDate)}
                    </TableCell>
                    <TableCell className="text-sm">{formatDate(term.resultDate)}</TableCell>
                    <TableCell className="text-sm">{cls?.name ?? "All classes"}</TableCell>
                    <TableCell className="text-sm">{term.passingPercentage != null ? `${term.passingPercentage}%` : "—"}</TableCell>
                    <TableCell className="text-sm">{term.finalWeightage != null ? `${term.finalWeightage}%` : "—"}</TableCell>
                    <TableCell>
                      {term.isCurrent ? <Badge>Current</Badge> : <Badge variant="outline">Inactive</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(term)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(term.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {(!terms || terms.length === 0) && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                    No terms found. Add your first term.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={v => { if (!v) closeDialog(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editTerm ? "Edit Term" : "Add Term"}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1">
              <Label>Class <span className="text-muted-foreground font-normal text-xs">(leave blank for all classes)</span></Label>
              <Select value={form.classId || "_none_"} onValueChange={v => set("classId", v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="All classes" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— All classes —</SelectItem>
                  {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Passing % </Label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="Passing Percentage"
                value={form.passingPercentage}
                onChange={e => set("passingPercentage", e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>Final Weightage %</Label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="Final Weightage %"
                value={form.finalWeightage}
                onChange={e => set("finalWeightage", e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>Start Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.startDate} onChange={e => set("startDate", e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label>End Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.endDate} onChange={e => set("endDate", e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label>Term Name <span className="text-destructive">*</span></Label>
              <Input
                placeholder="Term Name"
                value={form.name}
                onChange={e => set("name", e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>Result Date</Label>
              <Input type="date" value={form.resultDate} onChange={e => set("resultDate", e.target.value)} />
            </div>

            <div className="col-span-2 space-y-1">
              <Label>Details</Label>
              <Textarea
                placeholder="About term..."
                rows={3}
                value={form.details}
                onChange={e => set("details", e.target.value)}
              />
            </div>

            <div className="col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="isCurrent"
                checked={form.isCurrent}
                onChange={e => set("isCurrent", e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="isCurrent" className="cursor-pointer">Mark as current term</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={createTerm.isPending}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {createTerm.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
