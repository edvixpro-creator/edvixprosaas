import { useState, useMemo } from "react";
import { useListSubjects, useListClasses, useCreateSubject, useDeleteSubject, getListSubjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Search } from "lucide-react";
import { toast } from "sonner";

export default function SubjectsPage() {
  const qc = useQueryClient();
  const { data: subjects, isLoading } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: classes } = useListClasses();

  const [search, setSearch] = useState("");
  const [filterClassId, setFilterClassId] = useState<string>("all");
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [classId, setClassId] = useState<string>("none");
  const [passingPct, setPassingPct] = useState("");
  const [saving, setSaving] = useState(false);

  const createSubject = useCreateSubject();
  const deleteSubject = useDeleteSubject();

  const filtered = useMemo(() => {
    if (!subjects) return [];
    return subjects.filter(s => {
      const matchSearch = !search || s.name.toLowerCase().includes(search.toLowerCase()) || (s.code ?? "").toLowerCase().includes(search.toLowerCase());
      const matchClass = filterClassId === "all" || s.classId === filterClassId;
      return matchSearch && matchClass;
    });
  }, [subjects, search, filterClassId]);

  function resetForm() {
    setName(""); setCode(""); setClassId("none"); setPassingPct("");
  }

  async function handleSave() {
    if (!name.trim()) { toast.error("Subject name is required"); return; }
    setSaving(true);
    try {
      await createSubject.mutateAsync({
        data: {
          name: name.trim(),
          code: code.trim() || undefined,
          classId: classId === "none" ? undefined : classId,
          passingPercentage: passingPct ? Number(passingPct) : undefined,
        }
      });
      await qc.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
      toast.success("Subject added");
      setOpen(false);
      resetForm();
    } catch {
      toast.error("Failed to add subject");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, subjectName: string) {
    if (!confirm(`Delete "${subjectName}"?`)) return;
    try {
      await deleteSubject.mutateAsync({ subjectId: id });
      await qc.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
      toast.success("Subject deleted");
    } catch {
      toast.error("Failed to delete subject");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Subjects</h1>
        <Button onClick={() => { resetForm(); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Add Subject
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search subjects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterClassId} onValueChange={setFilterClassId}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes?.map(c => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Passing %</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell>{s.code || <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell>
                    {s.className
                      ? <Badge variant="secondary">{s.className}</Badge>
                      : <span className="text-muted-foreground text-sm">All classes</span>}
                  </TableCell>
                  <TableCell>
                    {s.passingPercentage != null
                      ? <span className="font-medium text-green-600">{s.passingPercentage}%</span>
                      : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDelete(s.id, s.name)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                    {subjects?.length === 0 ? "No subjects yet. Add one to get started." : "No subjects match your filters."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add Subject Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Subject</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Subject Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Mathematics" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Code</Label>
              <Input placeholder="e.g. MATH101" value={code} onChange={e => setCode(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select class (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All classes (not class-specific)</SelectItem>
                  {classes?.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Passing Percentage (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="e.g. 40"
                value={passingPct}
                onChange={e => setPassingPct(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Add Subject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
