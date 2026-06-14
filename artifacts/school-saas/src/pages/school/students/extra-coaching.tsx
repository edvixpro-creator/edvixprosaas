import { useState, useMemo } from "react";
import {
  useListExtraCoaching,
  getListExtraCoachingQueryKey,
  useCreateExtraCoaching,
  useUpdateExtraCoaching,
  useDeleteExtraCoaching,
  useListStudents,
  getListStudentsQueryKey,
  useListClasses,
  getListClassesQueryKey,
  useListSubjects,
  getListSubjectsQueryKey,
  type ExtraCoaching,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  BookOpen,
  GraduationCap,
  Users,
  DollarSign,
  Plus,
  Pencil,
  Trash2,
  Search,
} from "lucide-react";

export default function ExtraCoachingPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterSearch, setFilterSearch] = useState("");

  const [formClassId, setFormClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [allSubjects, setAllSubjects] = useState(false);
  const [tutorName, setTutorName] = useState("");
  const [schedule, setSchedule] = useState("");
  const [fee, setFee] = useState("");
  const [notes, setNotes] = useState("");

  const { data: records, isLoading } = useListExtraCoaching({
    query: { queryKey: getListExtraCoachingQueryKey() },
  });
  const { data: students = [] } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: classes = [] } = useListClasses({
    query: { queryKey: getListClassesQueryKey() },
  });
  const { data: subjects = [] } = useListSubjects({
    query: { queryKey: getListSubjectsQueryKey() },
  });

  const createCoaching = useCreateExtraCoaching();
  const updateCoaching = useUpdateExtraCoaching();
  const deleteCoaching = useDeleteExtraCoaching();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListExtraCoachingQueryKey() });

  const reset = () => {
    setEditingId(null);
    setFormClassId("");
    setStudentId("");
    setSelectedSubjects([]);
    setAllSubjects(false);
    setTutorName("");
    setSchedule("");
    setFee("");
    setNotes("");
  };

  const openAdd = () => {
    reset();
    setOpen(true);
  };

  const openEdit = (record: ExtraCoaching & { fee?: number | null }) => {
    setEditingId(record.id);
    setStudentId(record.studentId);
    const subjectStr = record.subject ?? "";
    if (subjectStr === "All Subjects") {
      setAllSubjects(true);
      setSelectedSubjects([]);
    } else {
      setAllSubjects(false);
      setSelectedSubjects(subjectStr ? subjectStr.split(", ") : []);
    }
    setTutorName(record.tutorName ?? "");
    setSchedule(record.schedule ?? "");
    setFee(record.fee != null ? String(record.fee) : "");
    setNotes(record.notes ?? "");
    setOpen(true);
  };

  const toggleSubject = (name: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name],
    );
  };

  const subjectValue = allSubjects
    ? "All Subjects"
    : selectedSubjects.join(", ");

  const submit = () => {
    if (!studentId) {
      toast({ title: "Please select a student", variant: "destructive" });
      return;
    }
    if (!allSubjects && selectedSubjects.length === 0) {
      toast({ title: "Please select at least one subject", variant: "destructive" });
      return;
    }
    const parsedFee = fee.trim() ? parseFloat(fee.trim()) : null;
    const data = {
      studentId,
      subject: subjectValue,
      tutorName: tutorName.trim() || null,
      schedule: schedule.trim() || null,
      notes: notes.trim() || null,
      fee: parsedFee,
    };
    if (editingId) {
      updateCoaching.mutate(
        { coachingId: editingId, data },
        {
          onSuccess: () => {
            invalidate();
            toast({ title: "Extra coaching updated" });
            reset();
            setOpen(false);
          },
          onError: () =>
            toast({ title: "Could not update record", variant: "destructive" }),
        },
      );
      return;
    }
    createCoaching.mutate(
      { data },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: "Extra coaching added" });
          reset();
          setOpen(false);
        },
        onError: () =>
          toast({ title: "Could not add record", variant: "destructive" }),
      },
    );
  };

  const remove = (id: string) => {
    deleteCoaching.mutate(
      { coachingId: id },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: "Record removed" });
        },
        onError: () =>
          toast({ title: "Could not remove record", variant: "destructive" }),
      },
    );
  };

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchClass = formClassId === "all" || !formClassId || s.classId === formClassId;
      return matchClass;
    });
  }, [students, formClassId]);

  const filtered = useMemo(() => {
    if (!filterSearch.trim()) return records ?? [];
    const q = filterSearch.toLowerCase();
    return (records ?? []).filter(
      (r) =>
        (r.studentName ?? "").toLowerCase().includes(q) ||
        (r.subject ?? "").toLowerCase().includes(q) ||
        (r.tutorName ?? "").toLowerCase().includes(q),
    );
  }, [records, filterSearch]);

  const totalFee = useMemo(
    () =>
      (records ?? []).reduce(
        (sum, r) => sum + ((r as ExtraCoaching & { fee?: number | null }).fee ?? 0),
        0,
      ),
    [records],
  );

  const uniqueStudents = new Set((records ?? []).map((r) => r.studentId)).size;
  const uniqueSubjects = new Set(
    (records ?? []).flatMap((r) =>
      r.subject === "All Subjects" ? ["All Subjects"] : r.subject.split(", "),
    ),
  ).size;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Extra Coaching</h1>
          <p className="text-slate-500 mt-1">Additional tutoring sessions for students</p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          Add Coaching
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Total Records",
            value: records?.length ?? 0,
            icon: BookOpen,
            from: "from-violet-100",
            to: "to-purple-200",
            text: "text-violet-600",
          },
          {
            label: "Students Enrolled",
            value: uniqueStudents,
            icon: GraduationCap,
            from: "from-blue-100",
            to: "to-blue-200",
            text: "text-blue-600",
          },
          {
            label: "Subjects Covered",
            value: uniqueSubjects,
            icon: Users,
            from: "from-emerald-100",
            to: "to-emerald-200",
            text: "text-emerald-600",
          },
          {
            label: "Total Fees",
            value: `Rs. ${totalFee.toLocaleString()}`,
            icon: DollarSign,
            from: "from-amber-100",
            to: "to-orange-200",
            text: "text-amber-600",
          },
        ].map(({ label, value, icon: Icon, from, to, text }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-100 shadow-sm bg-white p-5 flex items-center gap-4"
          >
            <div className={`rounded-xl p-3 bg-gradient-to-br ${from} ${to}`}>
              <Icon className={`w-5 h-5 ${text}`} />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
        <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-5 py-3 flex items-center justify-between">
          <span className="text-slate-200 font-semibold text-sm tracking-wide">
            Coaching Records
          </span>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search..."
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-600 text-slate-100 placeholder:text-slate-400 border border-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-400 w-44"
            />
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 m-4" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider py-3">Student</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Subjects</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tutor</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Schedule</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Fee</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Notes</TableHead>
                <TableHead className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r, i) => {
                const rec = r as ExtraCoaching & { fee?: number | null };
                return (
                  <TableRow
                    key={r.id}
                    className={`${i % 2 === 0 ? "bg-white" : "bg-slate-50/50"} hover:bg-blue-50/40 transition-colors`}
                  >
                    <TableCell className="font-medium text-slate-800">
                      {r.studentName ?? "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {r.subject === "All Subjects" ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-700 border border-violet-200">
                            All Subjects
                          </span>
                        ) : (
                          r.subject.split(", ").filter(Boolean).map((s) => (
                            <span
                              key={s}
                              className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100"
                            >
                              {s}
                            </span>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600">{r.tutorName ?? "-"}</TableCell>
                    <TableCell className="text-slate-600">{r.schedule ?? "-"}</TableCell>
                    <TableCell>
                      {rec.fee != null ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100">
                          Rs. {rec.fee.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-slate-500 text-sm">
                      {r.notes ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          onClick={() => remove(r.id)}
                          disabled={deleteCoaching.isPending}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-slate-400">
                    <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No extra coaching records found</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-800">
              {editingId ? "Edit Extra Coaching" : "Add Extra Coaching"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Class
                </Label>
                <Select value={formClassId} onValueChange={setFormClassId}>
                  <SelectTrigger className="rounded-xl border-slate-200">
                    <SelectValue placeholder="Filter by class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Student <span className="text-red-500">*</span>
                </Label>
                <Select value={studentId} onValueChange={setStudentId}>
                  <SelectTrigger className="rounded-xl border-slate-200">
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredStudents.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.firstName} {s.lastName} ({s.admissionNo})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                Subjects <span className="text-red-500">*</span>
              </Label>
              <div className="rounded-xl border border-slate-200 p-3 bg-slate-50 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={allSubjects}
                    onCheckedChange={(checked) => {
                      setAllSubjects(!!checked);
                      if (checked) setSelectedSubjects([]);
                    }}
                  />
                  <span className="text-sm font-semibold text-violet-700">All Subjects</span>
                </label>
                {!allSubjects && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200">
                    {subjects.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 cursor-pointer py-0.5">
                        <Checkbox
                          checked={selectedSubjects.includes(s.name)}
                          onCheckedChange={() => toggleSubject(s.name)}
                        />
                        <span className="text-sm text-slate-700">{s.name}</span>
                      </label>
                    ))}
                    {subjects.length === 0 && (
                      <p className="text-xs text-slate-400 col-span-2">No subjects configured</p>
                    )}
                  </div>
                )}
              </div>
              {selectedSubjects.length > 0 && !allSubjects && (
                <p className="text-xs text-slate-500">
                  Selected: {selectedSubjects.join(", ")}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Tutor Name
                </Label>
                <Input
                  value={tutorName}
                  onChange={(e) => setTutorName(e.target.value)}
                  placeholder="Tutor name"
                  className="rounded-xl border-slate-200"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  Fee (Rs.)
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="e.g. 2000"
                  className="rounded-xl border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                Schedule
              </Label>
              <Input
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="e.g. Mon & Wed 4pm"
                className="rounded-xl border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                Notes
              </Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes"
                className="rounded-xl border-slate-200 resize-none"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              className="rounded-xl border-slate-200"
            >
              Cancel
            </Button>
            <button
              onClick={submit}
              disabled={createCoaching.isPending || updateCoaching.isPending}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:opacity-50 transition-all"
            >
              {(createCoaching.isPending || updateCoaching.isPending) ? "Saving..." : "Save"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
