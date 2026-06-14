import { useState, useEffect, useCallback } from "react";
import { BookOpen, Plus, Pencil, Trash2, UserPlus, X, Search, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

// ── Types ──────────────────────────────────────────────────────────────────────
interface TeacherAssignment {
  assignmentId: string;
  staffId: string;
  classId: string | null;
  role: string;
  name: string;
  designation: string;
}

interface Subject {
  id: string;
  name: string;
  code: string | null;
  classId: string | null;
  className: string | null;
  passingPercentage: number | null;
  teachers: TeacherAssignment[];
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  designation: string | null;
  role: string;
}

const ROLE_LABELS: Record<string, string> = {
  subject_teacher:     "Teacher",
  subject_coordinator: "Coordinator",
  co_teacher:          "Co-teacher",
};

const ROLE_COLORS: Record<string, string> = {
  subject_teacher:     "bg-sky-100 text-sky-700 border-sky-200",
  subject_coordinator: "bg-violet-100 text-violet-700 border-violet-200",
  co_teacher:          "bg-amber-100 text-amber-700 border-amber-200",
};

const BASE = "/api/curriculum/subjects";

export default function SubjectsPage() {
  const { toast } = useToast();

  const [subjects, setSubjects]   = useState<Subject[]>([]);
  const [staff, setStaff]         = useState<StaffMember[]>([]);
  const [classes, setClasses]     = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState("");

  // ── Subject dialog ────────────────────────────────────────────────────────
  const [subjectDialog, setSubjectDialog] = useState(false);
  const [editing, setEditing]             = useState<Subject | null>(null);
  const [form, setForm]                   = useState({ name: "", code: "", classId: "", passingPercentage: "" });
  const [saving, setSaving]               = useState(false);

  // ── Assign teacher dialog ─────────────────────────────────────────────────
  const [assignDialog, setAssignDialog]   = useState(false);
  const [assignSubject, setAssignSubject] = useState<Subject | null>(null);
  const [assignForm, setAssignForm]       = useState({ staffId: "", role: "subject_teacher", classId: "" });
  const [assigning, setAssigning]         = useState(false);

  // ── Delete confirm ────────────────────────────────────────────────────────
  const [deleteTarget, setDeleteTarget]   = useState<Subject | null>(null);
  const [deleting, setDeleting]           = useState(false);

  // ── Fetch data ─────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, stRes, cRes] = await Promise.all([
        fetch(BASE),
        fetch("/api/staff"),
        fetch("/api/classes"),
      ]);
      if (sRes.ok)  setSubjects(await sRes.json());
      if (stRes.ok) setStaff(await stRes.json());
      if (cRes.ok)  setClasses(await cRes.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Subject CRUD ───────────────────────────────────────────────────────────
  const openCreate = () => { setEditing(null); setForm({ name: "", code: "", classId: "", passingPercentage: "" }); setSubjectDialog(true); };
  const openEdit   = (s: Subject) => { setEditing(s); setForm({ name: s.name, code: s.code ?? "", classId: s.classId ?? "", passingPercentage: s.passingPercentage != null ? String(s.passingPercentage) : "" }); setSubjectDialog(true); };

  const handleSaveSubject = async () => {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const method = editing ? "PUT" : "POST";
      const url    = editing ? `${BASE}/${editing.id}` : BASE;
      const res    = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          code: form.code || undefined,
          classId: form.classId || null,
          passingPercentage: form.passingPercentage ? Number(form.passingPercentage) : null,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      toast({ title: editing ? "Subject updated" : "Subject created" });
      setSubjectDialog(false);
      load();
    } catch {
      toast({ title: "Failed to save subject", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fetch(`${BASE}/${deleteTarget.id}`, { method: "DELETE" });
      toast({ title: "Subject deleted" });
      setDeleteTarget(null);
      load();
    } catch {
      toast({ title: "Failed to delete subject", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  // ── Teacher assignment ─────────────────────────────────────────────────────
  const openAssign = (s: Subject) => {
    setAssignSubject(s);
    setAssignForm({ staffId: "", role: "subject_teacher", classId: "" });
    setAssignDialog(true);
  };

  const handleAssign = async () => {
    if (!assignSubject || !assignForm.staffId) {
      toast({ title: "Please select a teacher", variant: "destructive" });
      return;
    }
    setAssigning(true);
    try {
      const res = await fetch(`${BASE}/${assignSubject.id}/teachers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: assignForm.staffId,
          role:    assignForm.role,
          classId: assignForm.classId || null,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      toast({ title: "Teacher assigned" });
      setAssignDialog(false);
      load();
    } catch {
      toast({ title: "Failed to assign teacher", variant: "destructive" });
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveTeacher = async (subjectId: string, assignmentId: string) => {
    try {
      await fetch(`${BASE}/${subjectId}/teachers/${assignmentId}`, { method: "DELETE" });
      toast({ title: "Teacher removed" });
      load();
    } catch {
      toast({ title: "Failed to remove teacher", variant: "destructive" });
    }
  };

  // ── Derived data ───────────────────────────────────────────────────────────
  const filtered = subjects.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.code ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const teacherOptions = staff.filter(s => s.role === "teacher" || s.role === "admin");

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <BookOpen size={20} className="text-indigo-500" />
            Subjects
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage subjects and assign teachers</p>
        </div>
        <Button onClick={openCreate} className="bg-indigo-600 hover:bg-indigo-700 gap-1.5">
          <Plus size={15} /> Add Subject
        </Button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total Subjects",       value: subjects.length,                                      color: "bg-indigo-50 text-indigo-700 border-indigo-100" },
          { label: "With Teachers",        value: subjects.filter(s => s.teachers.length > 0).length,   color: "bg-emerald-50 text-emerald-700 border-emerald-100" },
          { label: "Unassigned Subjects",  value: subjects.filter(s => s.teachers.length === 0).length, color: "bg-amber-50 text-amber-700 border-amber-100" },
        ].map(stat => (
          <div key={stat.label} className={`rounded-xl border px-4 py-3 ${stat.color}`}>
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="text-xs font-medium opacity-80 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-4 max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input
          className="pl-8 h-9 text-sm"
          placeholder="Search subjects…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Subjects list */}
      {loading ? (
        <div className="flex items-center justify-center h-40 text-gray-400 text-sm">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400">
          <GraduationCap size={40} className="opacity-30 mb-3" />
          <p className="font-medium">{search ? "No subjects match your search" : "No subjects yet"}</p>
          {!search && <p className="text-xs mt-1">Click "Add Subject" to create the first one</p>}
        </div>
      ) : (
        <div className="rounded-xl border border-gray-100 overflow-hidden bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">#</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Subject Name</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-28">Code</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Class</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-24">Pass %</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Assigned Teachers</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-32">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((subj, idx) => (
                <tr key={subj.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3 text-gray-400 text-xs">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-gray-900">{subj.name}</span>
                  </td>
                  <td className="px-4 py-3">
                    {subj.code ? (
                      <span className="inline-block bg-gray-100 text-gray-600 text-xs font-mono px-2 py-0.5 rounded">
                        {subj.code}
                      </span>
                    ) : (
                      <span className="text-gray-300 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {subj.className
                      ? <span className="inline-block bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-medium px-2 py-0.5 rounded-full">{subj.className}</span>
                      : <span className="text-gray-300 text-xs">All</span>}
                  </td>
                  <td className="px-4 py-3">
                    {subj.passingPercentage != null
                      ? <span className="font-semibold text-emerald-600 text-sm">{subj.passingPercentage}%</span>
                      : <span className="text-gray-300 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {subj.teachers.length === 0 ? (
                        <span className="text-xs text-gray-400 italic">No teachers assigned</span>
                      ) : (
                        subj.teachers.map(t => (
                          <span
                            key={t.assignmentId}
                            className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${ROLE_COLORS[t.role] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}
                          >
                            <span>{t.name}</span>
                            <span className="opacity-60">·</span>
                            <span className="opacity-70 text-[10px]">{ROLE_LABELS[t.role] ?? t.role}</span>
                            <button
                              onClick={() => handleRemoveTeacher(subj.id, t.assignmentId)}
                              className="ml-0.5 opacity-50 hover:opacity-100 transition-opacity"
                              title="Remove assignment"
                            >
                              <X size={10} />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-violet-500 hover:text-violet-700 hover:bg-violet-50"
                        title="Assign Teacher"
                        onClick={() => openAssign(subj)}
                      >
                        <UserPlus size={13} />
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50"
                        title="Edit Subject"
                        onClick={() => openEdit(subj)}
                      >
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-gray-400 hover:text-red-600 hover:bg-red-50"
                        title="Delete Subject"
                        onClick={() => setDeleteTarget(subj)}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Add / Edit Subject Dialog ─────────────────────────────────────── */}
      <Dialog open={subjectDialog} onOpenChange={setSubjectDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen size={16} className="text-indigo-500" />
              {editing ? "Edit Subject" : "Add New Subject"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs text-red-500">Subject Name *</Label>
              <Input
                className="mt-1"
                placeholder="e.g. Mathematics"
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-xs">Subject Code</Label>
              <Input
                className="mt-1 font-mono"
                placeholder="e.g. MATH-01"
                value={form.code}
                onChange={e => setForm(p => ({ ...p, code: e.target.value }))}
              />
              <p className="text-xs text-gray-400 mt-1">Optional short identifier used in reports and timetables</p>
            </div>
            <div>
              <Label className="text-xs">Class</Label>
              <Select value={form.classId || "none"} onValueChange={v => setForm(p => ({ ...p, classId: v === "none" ? "" : v }))}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select class (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All classes (not class-specific)</SelectItem>
                  {classes.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Passing Percentage (%)</Label>
              <Input
                className="mt-1"
                type="number"
                min={0}
                max={100}
                placeholder="e.g. 40"
                value={form.passingPercentage}
                onChange={e => setForm(p => ({ ...p, passingPercentage: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubjectDialog(false)}>Cancel</Button>
            <Button
              onClick={handleSaveSubject}
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {saving ? "Saving…" : editing ? "Update" : "Create Subject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Assign Teacher Dialog ─────────────────────────────────────────── */}
      <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus size={16} className="text-violet-500" />
              Assign Teacher
              {assignSubject && (
                <span className="ml-1 text-sm font-normal text-gray-500">— {assignSubject.name}</span>
              )}
            </DialogTitle>
          </DialogHeader>

          {/* Current assignments */}
          {assignSubject && assignSubject.teachers.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-3 mb-1">
              <p className="text-xs font-medium text-gray-500 mb-2">Currently Assigned</p>
              <div className="flex flex-wrap gap-1.5">
                {assignSubject.teachers.map(t => (
                  <span
                    key={t.assignmentId}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${ROLE_COLORS[t.role] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}
                  >
                    {t.name}
                    <span className="opacity-60">·</span>
                    <span className="opacity-70 text-[10px]">{ROLE_LABELS[t.role] ?? t.role}</span>
                    <button
                      onClick={() => {
                        handleRemoveTeacher(assignSubject.id, t.assignmentId);
                        setAssignSubject(prev => prev ? {
                          ...prev,
                          teachers: prev.teachers.filter(x => x.assignmentId !== t.assignmentId),
                        } : prev);
                      }}
                      className="ml-0.5 opacity-50 hover:opacity-100"
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4 py-1">
            <div>
              <Label className="text-xs text-red-500">Select Teacher *</Label>
              <Select value={assignForm.staffId} onValueChange={v => setAssignForm(p => ({ ...p, staffId: v }))}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Choose a teacher…" />
                </SelectTrigger>
                <SelectContent>
                  {teacherOptions.length === 0 && (
                    <SelectItem value="__none" disabled>No staff found</SelectItem>
                  )}
                  {teacherOptions.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                      {s.designation && <span className="text-gray-400 ml-1">· {s.designation}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Role</Label>
              <Select value={assignForm.role} onValueChange={v => setAssignForm(p => ({ ...p, role: v }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="subject_teacher">Subject Teacher</SelectItem>
                  <SelectItem value="subject_coordinator">Subject Coordinator</SelectItem>
                  <SelectItem value="co_teacher">Co-teacher</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialog(false)}>Cancel</Button>
            <Button
              onClick={handleAssign}
              disabled={assigning || !assignForm.staffId}
              className="bg-violet-600 hover:bg-violet-700"
            >
              {assigning ? "Assigning…" : "Assign Teacher"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm Dialog ─────────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Subject?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.name}</strong> and remove all teacher
              assignments for it. Curriculum maps and lesson plans referencing this subject will not
              be deleted but will lose the subject link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
