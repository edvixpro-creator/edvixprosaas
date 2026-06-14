import { useState, useMemo } from "react";
import {
  useListClasses,
  useCreateClass,
  useUpdateClass,
  useDeleteClass,
  useListStaff,
  getListClassesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Search, Pencil, Trash2, MoreVertical, ChevronDown } from "lucide-react";

const EXAM_SYSTEMS = [
  { value: "grade_based", label: "Grade Based Exam" },
  { value: "marks_based", label: "Marks Based Exam" },
  { value: "gpa_based", label: "GPA Based Exam" },
];

function examLabel(value: string | null | undefined) {
  return EXAM_SYSTEMS.find((e) => e.value === value)?.label ?? "Grade Based Exam";
}

interface ClassFormData {
  inchargeId: string;
  name: string;
  fee: string;
  examMarkingSystem: string;
}

const EMPTY_FORM: ClassFormData = {
  inchargeId: "none",
  name: "",
  fee: "",
  examMarkingSystem: "grade_based",
};

export default function ClassesPage() {
  const queryClient = useQueryClient();
  const { data: classes, isLoading } = useListClasses({
    query: { queryKey: getListClassesQueryKey() },
  });
  const { data: staffList } = useListStaff();

  const createClass = useCreateClass();
  const updateClass = useUpdateClass();
  const deleteClass = useDeleteClass();

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingClass, setEditingClass] = useState<(typeof filtered)[0] | null>(null);
  const [form, setForm] = useState<ClassFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!classes) return [];
    const q = search.toLowerCase();
    if (!q) return classes;
    return classes.filter((c) => c.name.toLowerCase().includes(q));
  }, [classes, search]);

  const grandTotalStudents = useMemo(
    () => filtered.reduce((s, c) => s + c.studentCount, 0),
    [filtered],
  );
  const grandTotalFee = useMemo(
    () => filtered.reduce((s, c) => s + c.totalFee, 0),
    [filtered],
  );
  const grandBudget = useMemo(
    () => filtered.reduce((s, c) => s + c.budget, 0),
    [filtered],
  );

  function openCreate() {
    setEditingId(null);
    setEditingClass(null);
    setForm(EMPTY_FORM);
    setSaveError(null);
    setDialogOpen(true);
  }

  function openEdit(c: (typeof filtered)[0]) {
    setEditingId(c.id);
    setEditingClass(c);
    setForm({
      inchargeId: c.inchargeId ?? "none",
      name: c.name,
      fee: c.fee > 0 ? String(c.fee) : "",
      examMarkingSystem: c.examMarkingSystem ?? "grade_based",
    });
    setSaveError(null);
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      const payload = {
        name: form.name.trim(),
        inchargeId: form.inchargeId === "none" ? null : form.inchargeId,
        fee: form.fee ? parseFloat(form.fee) : 0,
        examMarkingSystem: form.examMarkingSystem,
      };
      if (editingId) {
        await updateClass.mutateAsync({ classId: editingId, data: payload });
      } else {
        await createClass.mutateAsync({ data: payload });
      }
      await queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
      setDialogOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save class. Please try again.";
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteClass.mutateAsync({ classId: id });
    await queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
    setDeleteId(null);
  }

  return (
    <div className="space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <Button
          onClick={openCreate}
          className="bg-red-600 hover:bg-red-700 text-white gap-2"
        >
          <Plus className="w-4 h-4" />
          Add New Class
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-1 border-red-600 text-red-600 hover:bg-red-50">
              <MoreVertical className="w-4 h-4" />
              More
              <ChevronDown className="w-3 h-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Update Sequence</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Search */}
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <p className="font-semibold text-gray-700 mb-3">Search Classes</p>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button className="bg-green-600 hover:bg-green-700 text-white gap-2">
            <Search className="w-4 h-4" />
            Search
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg overflow-hidden border shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#1a2b4a] text-white">
              <th className="px-4 py-3 text-center font-semibold w-12">Sr.</th>
              <th className="px-4 py-3 text-center font-semibold">Class Name</th>
              <th className="px-4 py-3 text-center font-semibold">Standard Fee</th>
              <th className="px-4 py-3 text-center font-semibold">Students</th>
              <th className="px-4 py-3 text-center font-semibold">Total Fee</th>
              <th className="px-4 py-3 text-center font-semibold">Budget</th>
              <th className="px-4 py-3 text-center font-semibold">Options</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                  No classes found. Click &quot;Add New Class&quot; to create one.
                </td>
              </tr>
            ) : (
              filtered.map((c, i) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-center text-gray-600">{i + 1}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      className="text-blue-600 hover:underline font-medium"
                      onClick={() => openEdit(c)}
                    >
                      {c.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center text-gray-700">
                    {c.fee.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-700">{c.studentCount}</td>
                  <td className="px-4 py-3 text-center text-gray-700">
                    {c.totalFee.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-700">
                    {c.budget.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => openEdit(c)}
                        className="p-1 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteId(c.id)}
                        className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {!isLoading && filtered.length > 0 && (
            <tfoot>
              <tr className="bg-[#1a2b4a] text-white font-semibold">
                <td className="px-4 py-3 text-center" colSpan={2}>
                  Grand Total
                </td>
                <td className="px-4 py-3 text-center" />
                <td className="px-4 py-3 text-center">{grandTotalStudents}</td>
                <td className="px-4 py-3 text-center">{grandTotalFee.toLocaleString()}</td>
                <td className="px-4 py-3 text-center">{grandBudget.toLocaleString()}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader className="bg-green-600 text-white -mx-6 -mt-6 px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white text-lg font-semibold">
              {editingId ? "Edit Class" : "Create New Class"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-4 gap-4 pt-2">
            {/* Incharge */}
            <div className="space-y-1">
              <Label>Incharge</Label>
              <Select
                value={form.inchargeId}
                onValueChange={(v) => setForm((f) => ({ ...f, inchargeId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Incharge" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select Incharge</SelectItem>
                  {staffList?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Class Name */}
            <div className="space-y-1">
              <Label>
                Class Name <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="Class Name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            {/* Class Fee */}
            <div className="space-y-1">
              <Label>Class Fee</Label>
              <Input
                type="number"
                placeholder="Class Fee"
                value={form.fee}
                onChange={(e) => setForm((f) => ({ ...f, fee: e.target.value }))}
              />
            </div>

            {/* Exam Marking System */}
            <div className="space-y-1">
              <Label>Exam Marking System</Label>
              <Select
                value={form.examMarkingSystem}
                onValueChange={(v) => setForm((f) => ({ ...f, examMarkingSystem: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXAM_SYSTEMS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Financial summary — visible when editing an existing class */}
          {editingClass && (
            <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 mb-3">
                Financial Summary
              </p>
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-md bg-white border border-blue-100 p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Students Enrolled</p>
                  <p className="text-xl font-bold text-gray-800">{editingClass.studentCount}</p>
                </div>
                <div className="rounded-md bg-white border border-blue-100 p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Total Expected Fee</p>
                  <p className="text-xl font-bold text-green-700">
                    {editingClass.totalFee.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {editingClass.fee.toLocaleString()} × {editingClass.studentCount}
                  </p>
                </div>
                <div className="rounded-md bg-white border border-blue-100 p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Budget</p>
                  <p className="text-xl font-bold text-indigo-700">
                    {editingClass.budget.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          {saveError && (
            <div className="rounded-md bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-700">
              {saveError}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-blue-600">
              Close
            </Button>
            <Button
              onClick={handleSave}
              disabled={!form.name.trim() || saving}
              className="bg-green-600 hover:bg-green-700 text-white gap-2"
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Class</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this class? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteId && handleDelete(deleteId)}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
