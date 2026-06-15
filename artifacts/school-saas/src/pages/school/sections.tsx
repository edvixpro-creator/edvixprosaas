import { useState, useMemo } from "react";
import {
  useListSections,
  useCreateSection,
  useUpdateSection,
  useDeleteSection,
  useListClasses,
  useListStaff,
  getListSectionsQueryKey,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";

interface SectionFormData {
  classId: string;
  name: string;
  displayOrder: string;
  inchargeId: string;
}

const EMPTY_FORM: SectionFormData = {
  classId: "none",
  name: "",
  displayOrder: "1",
  inchargeId: "none",
};

export default function SectionsPage() {
  const queryClient = useQueryClient();

  const { data: sections, isLoading } = useListSections(undefined, {
    query: { queryKey: getListSectionsQueryKey() },
  });
  const { data: classes } = useListClasses();
  const { data: staffList } = useListStaff();

  const createSection = useCreateSection();
  const updateSection = useUpdateSection();
  const deleteSection = useDeleteSection();

  const [classFilter, setClassFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SectionFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!sections) return [];
    let result = sections;
    if (classFilter !== "all") result = result.filter((s) => s.classId === classFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.className ?? "").toLowerCase().includes(q) ||
          (s.inchargeName ?? "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [sections, classFilter, search]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(s: (typeof filtered)[0]) {
    setEditingId(s.id);
    setForm({
      classId: s.classId ?? "none",
      name: s.name,
      displayOrder: String(s.displayOrder ?? 1),
      inchargeId: s.inchargeId ?? "none",
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim() || form.classId === "none") return;
    setSaving(true);
    try {
      const payload = {
        classId: form.classId,
        name: form.name.trim(),
        displayOrder: parseFloat(form.displayOrder) || 1,
        inchargeId: form.inchargeId === "none" ? null : form.inchargeId,
      };
      if (editingId) {
        await updateSection.mutateAsync({ sectionId: editingId, data: payload });
      } else {
        await createSection.mutateAsync({ data: payload });
      }
      await queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() });
      setDialogOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteSection.mutateAsync({ sectionId: id });
    await queryClient.invalidateQueries({ queryKey: getListSectionsQueryKey() });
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
          Assign Section
        </Button>
      </div>

      {/* Search */}
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <p className="font-semibold text-gray-700 mb-3">Search Sections</p>
        <div className="flex gap-3 items-end">
          <div className="space-y-1">
            <Label className="text-sm text-gray-600">Class</Label>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
              <th className="px-4 py-3 text-left font-semibold w-14">Sr.</th>
              <th className="px-4 py-3 text-left font-semibold">Class Name</th>
              <th className="px-4 py-3 text-left font-semibold">Section Name</th>
              <th className="px-4 py-3 text-left font-semibold">Display Order</th>
              <th className="px-4 py-3 text-left font-semibold">Incharge Name</th>
              <th className="px-4 py-3 text-center font-semibold">Options</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                  No sections found. Click &quot;Assign Section&quot; to create one.
                </td>
              </tr>
            ) : (
              filtered.map((s, i) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-600">{i + 1}</td>
                  <td className="px-4 py-3 text-gray-800">{s.className ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-800">{s.name}</td>
                  <td className="px-4 py-3 text-gray-700">{s.displayOrder.toFixed(2)}</td>
                  <td className="px-4 py-3 text-gray-700">{s.inchargeName ?? "—"}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => openEdit(s)}
                        className="p-1 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteId(s.id)}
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
        </table>
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="bg-green-600 text-white -mx-6 -mt-6 px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white text-lg font-semibold">
              {editingId ? "Edit Section" : "Add New Section"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-4 pt-2">
            {/* Class */}
            <div className="space-y-1">
              <Label>Class</Label>
              <Select
                value={form.classId}
                onValueChange={(v) => setForm((f) => ({ ...f, classId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All Classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All Classes</SelectItem>
                  {classes?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Section Name */}
            <div className="space-y-1">
              <Label>
                Section <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="Section name (e.g. A, B, Tulip)"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            {/* Section Incharge */}
            <div className="space-y-1">
              <Label>Section Incharge</Label>
              <Select
                value={form.inchargeId}
                onValueChange={(v) => setForm((f) => ({ ...f, inchargeId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select incharge" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select incharge</SelectItem>
                  {staffList?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Display Order (secondary row) */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label>Display Order</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="1.00"
                value={form.displayOrder}
                onChange={(e) => setForm((f) => ({ ...f, displayOrder: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-blue-600">
              Close
            </Button>
            <Button
              onClick={handleSave}
              disabled={!form.name.trim() || form.classId === "none" || saving}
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
            <DialogTitle>Delete Section</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this section? This action cannot be undone.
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
