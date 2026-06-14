import { useEffect, useState } from "react";
import { useListClasses, useListSubjects, useListTerms } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, CheckCircle, BookOpen, Filter, ChevronRight, Globe } from "lucide-react";

interface CurriculumMap {
  id: string; schoolId: string; subjectId: string; classId: string; termId: string | null;
  academicYear: string; title: string; titleUrdu: string | null; description: string | null;
  language: string; totalPeriods: number; completedPeriods: number; status: string;
  approvedBy: string | null; approvedAt: string | null;
  className?: string; subjectName?: string; termName?: string;
}

const STATUS_BADGE: Record<string, string> = {
  draft:    "bg-gray-100 text-gray-700",
  active:   "bg-green-100 text-green-700",
  archived: "bg-red-100 text-red-600",
};

const LANGUAGES = [
  { value: "english", label: "English" },
  { value: "urdu",    label: "اردو (Urdu)" },
  { value: "both",    label: "English & Urdu" },
];

const EMPTY: Partial<CurriculumMap> = {
  subjectId: "", classId: "", termId: "", academicYear: new Date().getFullYear() + "-" + (new Date().getFullYear() + 1),
  title: "", titleUrdu: "", description: "", language: "english", totalPeriods: 0,
};

export default function CurriculumMapsPage({ onDrill }: { onDrill: (map: CurriculumMap) => void }) {
  const { toast } = useToast();
  const [maps, setMaps] = useState<CurriculumMap[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CurriculumMap | null>(null);
  const [form, setForm] = useState<Partial<CurriculumMap>>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CurriculumMap | null>(null);
  const [filterClass, setFilterClass] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const { data: classes = [] } = useListClasses();
  const { data: subjects = [] } = useListSubjects();
  const { data: terms = [] } = useListTerms();

  const load = () => {
    const params = new URLSearchParams();
    if (filterClass)   params.set("classId", filterClass);
    if (filterSubject) params.set("subjectId", filterSubject);
    if (filterStatus)  params.set("status", filterStatus);
    fetch(`/api/curriculum/maps?${params}`)
      .then(r => r.json()).then(setMaps).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterClass, filterSubject, filterStatus]);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setDialogOpen(true); };
  const openEdit   = (m: CurriculumMap) => { setEditing(m); setForm(m); setDialogOpen(true); };

  const handleSave = async () => {
    if (!form.subjectId || !form.classId || !form.title || !form.academicYear) {
      toast({ variant: "destructive", title: "Fill all required fields" }); return;
    }
    setSaving(true);
    try {
      const url    = editing ? `/api/curriculum/maps/${editing.id}` : "/api/curriculum/maps";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const saved = await res.json();
      if (editing) setMaps(prev => prev.map(m => m.id === saved.id ? { ...saved, className: m.className, subjectName: m.subjectName, termName: m.termName } : m));
      else load();
      setDialogOpen(false);
      toast({ title: editing ? "Curriculum map updated" : "Curriculum map created" });
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/curriculum/maps/${deleteTarget.id}`, { method: "DELETE" });
    setMaps(prev => prev.filter(m => m.id !== deleteTarget.id));
    setDeleteTarget(null);
    toast({ title: "Deleted" });
  };

  const handleApprove = async (m: CurriculumMap) => {
    const res = await fetch(`/api/curriculum/maps/${m.id}/approve`, { method: "POST" });
    const updated = await res.json();
    setMaps(prev => prev.map(x => x.id === updated.id ? { ...updated, className: x.className, subjectName: x.subjectName, termName: x.termName } : x));
    toast({ title: "Curriculum map approved and activated" });
  };

  const f = (k: keyof CurriculumMap, v: unknown) => setForm(p => ({ ...p, [k]: v }));

  if (loading) return <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Curriculum Maps</h2>
          <p className="text-sm text-gray-500">Subject-wise curriculum plans per class &amp; term</p>
        </div>
        <Button onClick={openCreate} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
          <Plus size={16} /> New Curriculum
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Select value={filterClass || "__all"} onValueChange={v => setFilterClass(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Classes</SelectItem>
            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterSubject || "__all"} onValueChange={v => setFilterSubject(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="All Subjects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Subjects</SelectItem>
            {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus || "__all"} onValueChange={v => setFilterStatus(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="All Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {maps.length === 0 && (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-xl">
          <BookOpen size={40} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No curriculum maps yet</p>
          <p className="text-xs text-gray-400 mb-4">Create your first curriculum plan</p>
          <Button onClick={openCreate} variant="outline" size="sm" className="gap-2">
            <Plus size={14} /> Create Curriculum
          </Button>
        </div>
      )}

      <div className="grid gap-3">
        {maps.map(m => (
          <Card key={m.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onDrill(m)}>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900 truncate">{m.title}</h3>
                    {m.titleUrdu && <span className="text-sm text-gray-500 font-urdu" dir="rtl">{m.titleUrdu}</span>}
                    <Badge className={`text-[10px] ${STATUS_BADGE[m.status] || "bg-gray-100 text-gray-700"}`}>{m.status}</Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                    <span className="flex items-center gap-1"><BookOpen size={11} />{m.subjectName}</span>
                    <span>·</span>
                    <span>{m.className}</span>
                    {m.termName && <><span>·</span><span>{m.termName}</span></>}
                    <span>·</span>
                    <span>{m.academicYear}</span>
                    <span className="flex items-center gap-1"><Globe size={11} />{LANGUAGES.find(l => l.value === m.language)?.label}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all"
                        style={{ width: `${m.totalPeriods > 0 ? Math.round((m.completedPeriods / m.totalPeriods) * 100) : 0}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-gray-500 whitespace-nowrap">
                      {m.completedPeriods}/{m.totalPeriods} periods
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {m.status === "draft" && (
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-green-600 hover:text-green-700 hover:bg-green-50"
                      onClick={() => handleApprove(m)}>
                      <CheckCircle size={13} className="mr-1" /> Approve
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDrill(m)}>
                    <ChevronRight size={14} className="text-gray-400" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(m)}>
                    <Pencil size={13} className="text-gray-400" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteTarget(m)}>
                    <Trash2 size={13} className="text-red-400" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Curriculum Map" : "New Curriculum Map"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2">
              <Label className="text-xs">Title (English) *</Label>
              <Input value={form.title || ""} onChange={e => f("title", e.target.value)} placeholder="e.g. Mathematics Curriculum - Grade 5" />
            </div>
            <div className="col-span-2">
              <Label className="text-xs">عنوان (Urdu)</Label>
              <Input value={form.titleUrdu || ""} onChange={e => f("titleUrdu", e.target.value)} placeholder="اردو عنوان" dir="rtl" className="text-right font-urdu" />
            </div>
            <div>
              <Label className="text-xs">Class *</Label>
              <Select value={form.classId || ""} onValueChange={v => f("classId", v)}>
                <SelectTrigger><SelectValue placeholder="Select Class" /></SelectTrigger>
                <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Subject *</Label>
              <Select value={form.subjectId || ""} onValueChange={v => f("subjectId", v)}>
                <SelectTrigger><SelectValue placeholder="Select Subject" /></SelectTrigger>
                <SelectContent>{subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Term (optional)</Label>
              <Select value={form.termId || "__none"} onValueChange={v => f("termId", v === "__none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select Term" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No specific term</SelectItem>
                  {terms.map(t => <SelectItem key={t.id} value={t.id}>{t.name} {t.academicYear ? `(${t.academicYear})` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Academic Year *</Label>
              <Input value={form.academicYear || ""} onChange={e => f("academicYear", e.target.value)} placeholder="2025-2026" />
            </div>
            <div>
              <Label className="text-xs">Language</Label>
              <Select value={form.language || "english"} onValueChange={v => f("language", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{LANGUAGES.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Total Periods</Label>
              <Input type="number" min={0} value={form.totalPeriods ?? 0} onChange={e => f("totalPeriods", Number(e.target.value))} />
            </div>
            <div className="col-span-2">
              <Label className="text-xs">Description</Label>
              <Textarea value={form.description || ""} onChange={e => f("description", e.target.value)} rows={2} placeholder="Brief description of this curriculum..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
              {saving ? "Saving…" : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={o => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete curriculum map?</AlertDialogTitle>
            <AlertDialogDescription>This will also delete all chapters, topics, and progress data. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
