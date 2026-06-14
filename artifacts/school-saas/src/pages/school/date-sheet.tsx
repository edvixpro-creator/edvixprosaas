import { useState, useMemo } from "react";
import {
  useListDateSheetEntries,
  getListDateSheetEntriesQueryKey,
  useCreateDateSheetEntry,
  useUpdateDateSheetEntry,
  useDeleteDateSheetEntry,
  useListClasses,
  getListClassesQueryKey,
  useListSubjects,
  getListSubjectsQueryKey,
  useListSections,
  getListSectionsQueryKey,
  useListExams,
  getListExamsQueryKey,
  useListTerms,
  getListTermsQueryKey,
} from "@workspace/api-client-react";
import type { DateSheetEntry } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  CalendarDays, Plus, Pencil, Trash2, Printer, Bell, ChevronDown,
  TriangleAlert, CheckCircle2, Clock, BookOpen, LayoutGrid, List,
  CalendarCheck, Zap, Send,
} from "lucide-react";

// ─── Extended type with new server fields ────────────────────────────────────
type DSEntry = DateSheetEntry & {
  examId?: string | null;
  sectionId?: string | null;
  sectionName?: string | null;
  duration?: number | null;
  status?: "draft" | "published";
  publishedAt?: string | null;
  updatedAt?: string | null;
};

const EMPTY_FORM = {
  examId: "", examName: "", classId: "", className: "",
  classIds: [] as string[],
  sectionId: "", sectionName: "", subjectId: "", subjectName: "",
  examDate: "", startTime: "", endTime: "", duration: "",
  venue: "", notes: "", status: "draft" as "draft" | "published",
};

// ─── Time helpers ─────────────────────────────────────────────────────────────
function timeToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
function minsToTime(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  return timeToMins(s1) < timeToMins(e2) && timeToMins(s2) < timeToMins(e1);
}
function calcDuration(start: string, end: string): number {
  return Math.max(0, timeToMins(end) - timeToMins(start));
}
function fmtDate(d: string | Date): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Conflict detection ───────────────────────────────────────────────────────
function findConflicts(entries: DSEntry[]): Set<string> {
  const conflicted = new Set<string>();
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i], b = entries[j];
      if (!a.classId || !b.classId || a.classId !== b.classId) continue;
      if (a.examDate !== b.examDate) continue;
      if (!a.startTime || !a.endTime || !b.startTime || !b.endTime) continue;
      if (timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
        conflicted.add(a.id);
        conflicted.add(b.id);
      }
    }
  }
  return conflicted;
}

// ─── Calendar helpers ─────────────────────────────────────────────────────────
function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = [];
  const d = new Date(year, month, 1);
  while (d.getMonth() === month) {
    days.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

const STATUS_COLORS = ["bg-blue-500", "bg-purple-500", "bg-green-500", "bg-orange-500", "bg-pink-500", "bg-cyan-500"];

export default function DateSheetPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  // ── form/dialog state
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DSEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DSEntry | null>(null);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [notifyEntry, setNotifyEntry] = useState<DSEntry | null>(null);
  const [notifyChannels, setNotifyChannels] = useState({ sms: true, whatsapp: false, email: false });
  const [form, setForm] = useState(EMPTY_FORM);

  // ── multi-class picker open state
  const [classPickerOpen, setClassPickerOpen] = useState(false);

  // ── auto-schedule form
  const [autoForm, setAutoForm] = useState({ classIds: [] as string[], dateFrom: "", dateTo: "", startTime: "09:00", duration: "90" });
  const [autoClassPickerOpen, setAutoClassPickerOpen] = useState(false);

  // ── filters
  const [search, setSearch] = useState("");
  const [filterTerm, setFilterTerm] = useState("_all_");
  const [filterClass, setFilterClass] = useState("_all_");
  const [filterStatus, setFilterStatus] = useState("_all_");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  // ── form-level term filter (filters exam dropdown in dialog)
  const [formTerm, setFormTerm] = useState("_all_");

  // ── view state
  const [activeTab, setActiveTab] = useState("schedule");
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return { year: n.getFullYear(), month: n.getMonth() }; });

  // ── bulk select
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // ── data
  const { data: rawEntries = [], isLoading } = useListDateSheetEntries(undefined, {
    query: { queryKey: getListDateSheetEntriesQueryKey() },
  });
  const entries = rawEntries as DSEntry[];
  const { data: classes = [] } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: subjects = [] } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: sections = [] } = useListSections(undefined, { query: { queryKey: getListSectionsQueryKey() } });
  const { data: exams = [] } = useListExams({}, { query: { queryKey: getListExamsQueryKey() } });
  const { data: terms = [] } = useListTerms({ query: { queryKey: getListTermsQueryKey() } });

  const create = useCreateDateSheetEntry();
  const update = useUpdateDateSheetEntry();
  const remove = useDeleteDateSheetEntry();

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListDateSheetEntriesQueryKey() });
  }

  // ── conflicts
  const conflictIds = useMemo(() => findConflicts(entries), [entries]);

  // ── exams filtered by term (for form dialog dropdown)
  const termFilteredExams = useMemo(() =>
    formTerm === "_all_" ? exams : exams.filter((e) => (e as any).termId === formTerm),
    [exams, formTerm]
  );

  // ── filtered entries
  const filtered = useMemo(() => {
    // build a set of examIds that belong to selected term
    const termExamIds = filterTerm === "_all_"
      ? null
      : new Set(exams.filter((e) => (e as any).termId === filterTerm).map((e) => e.id));
    return entries.filter((e) => {
      if (search && !e.examName.toLowerCase().includes(search.toLowerCase()) &&
        !(e.className ?? "").toLowerCase().includes(search.toLowerCase()) &&
        !(e.subjectName ?? "").toLowerCase().includes(search.toLowerCase())) return false;
      if (termExamIds !== null && (!e.examId || !termExamIds.has(e.examId))) return false;
      if (filterClass !== "_all_" && e.classId !== filterClass) return false;
      if (filterStatus !== "_all_" && (e.status ?? "draft") !== filterStatus) return false;
      if (filterDateFrom && e.examDate < filterDateFrom) return false;
      if (filterDateTo && e.examDate > filterDateTo) return false;
      return true;
    });
  }, [entries, exams, search, filterTerm, filterClass, filterStatus, filterDateFrom, filterDateTo]);

  // ── stats
  const stats = useMemo(() => ({
    total: entries.length,
    published: entries.filter((e) => e.status === "published").length,
    drafts: entries.filter((e) => (e.status ?? "draft") === "draft").length,
    upcoming: entries.filter((e) => e.examDate >= new Date().toISOString().slice(0, 10)).length,
    conflicts: conflictIds.size,
  }), [entries, conflictIds]);

  // ── sections filtered by class
  const filteredSections = useMemo(() =>
    form.classId ? sections.filter((s) => s.classId === form.classId) : sections,
    [sections, form.classId]
  );

  // ── calendar entries map
  const calEntryMap = useMemo(() => {
    const map: Record<string, DSEntry[]> = {};
    for (const e of entries) {
      if (!map[e.examDate]) map[e.examDate] = [];
      map[e.examDate].push(e);
    }
    return map;
  }, [entries]);

  // ── by-class grouping
  const byClass = useMemo(() => {
    const map: Record<string, { name: string; entries: DSEntry[] }> = {};
    for (const e of filtered) {
      const key = e.classId ?? "_none_";
      if (!map[key]) map[key] = { name: e.className ?? "Unassigned", entries: [] };
      map[key].entries.push(e);
    }
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [filtered]);

  // ── dialog helpers
  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormTerm("_all_");
    setClassPickerOpen(false);
    setOpen(true);
  }
  function openEdit(e: DSEntry) {
    setEditing(e);
    setClassPickerOpen(false);
    setForm({
      examId: e.examId ?? "",
      examName: e.examName,
      classId: e.classId ?? "",
      className: e.className ?? "",
      classIds: [],
      sectionId: e.sectionId ?? "",
      sectionName: e.sectionName ?? "",
      subjectId: e.subjectId ?? "",
      subjectName: e.subjectName ?? "",
      examDate: e.examDate,
      startTime: e.startTime ?? "",
      endTime: e.endTime ?? "",
      duration: e.duration ? String(e.duration) : "",
      venue: e.venue ?? "",
      notes: e.notes ?? "",
      status: e.status ?? "draft",
    });
    setOpen(true);
  }

  function handleExamSelect(examId: string) {
    if (examId === "_none_") { setForm((f) => ({ ...f, examId: "", examName: "" })); return; }
    const ex = exams.find((e) => e.id === examId);
    setForm((f) => ({ ...f, examId: examId, examName: ex?.name ?? "" }));
  }
  function handleClassChange(classId: string) {
    if (classId === "_none_") { setForm((f) => ({ ...f, classId: "", className: "", sectionId: "", sectionName: "" })); return; }
    const cls = classes.find((c) => c.id === classId);
    setForm((f) => ({ ...f, classId, className: cls?.name ?? "", sectionId: "", sectionName: "" }));
  }
  function handleSectionChange(sectionId: string) {
    if (sectionId === "_none_") { setForm((f) => ({ ...f, sectionId: "", sectionName: "" })); return; }
    const sec = sections.find((s) => s.id === sectionId);
    setForm((f) => ({ ...f, sectionId, sectionName: sec?.name ?? "" }));
  }
  function handleSubjectChange(subjectId: string) {
    if (subjectId === "_none_") { setForm((f) => ({ ...f, subjectId: "", subjectName: "" })); return; }
    const sub = subjects.find((s) => s.id === subjectId);
    setForm((f) => ({ ...f, subjectId, subjectName: sub?.name ?? "" }));
  }
  function handleTimeChange(field: "startTime" | "endTime", val: string) {
    setForm((f) => {
      const next = { ...f, [field]: val };
      if (next.startTime && next.endTime) {
        next.duration = String(calcDuration(next.startTime, next.endTime));
      }
      return next;
    });
  }

  async function handleSave() {
    if (!form.examName.trim()) { toast({ title: "Exam name is required", variant: "destructive" }); return; }
    if (!form.examDate) { toast({ title: "Exam date is required", variant: "destructive" }); return; }
    const basePayload = {
      examName: form.examName,
      examId: form.examId || null,
      sectionId: form.sectionId || null,
      sectionName: form.sectionName || null,
      subjectId: form.subjectId || null,
      subjectName: form.subjectName || null,
      examDate: form.examDate,
      startTime: form.startTime || null,
      endTime: form.endTime || null,
      duration: form.duration ? parseInt(form.duration) : null,
      venue: form.venue || null,
      notes: form.notes || null,
      status: form.status,
    };
    try {
      if (editing) {
        const payload = { ...basePayload, classId: form.classId || null, className: form.className || null } as Parameters<typeof update.mutateAsync>[0]["data"];
        await update.mutateAsync({ entryId: editing.id, data: payload as never });
        toast({ title: "Entry updated" });
      } else if (form.classIds.length > 1) {
        // Create one entry per selected class
        for (const cid of form.classIds) {
          const cls = classes.find((c) => c.id === cid);
          await create.mutateAsync({ data: { ...basePayload, classId: cid, className: cls?.name ?? null } as never });
        }
        toast({ title: `${form.classIds.length} entries added (one per class)` });
      } else {
        const classId = form.classIds[0] ?? form.classId ?? null;
        const cls = form.classIds[0] ? classes.find((c) => c.id === form.classIds[0]) : null;
        const className = cls?.name ?? form.className ?? null;
        await create.mutateAsync({ data: { ...basePayload, classId, className } as never });
        toast({ title: "Entry added" });
      }
      invalidate();
      setOpen(false);
    } catch {
      toast({ title: "Failed to save entry", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync({ entryId: deleteTarget.id });
      invalidate();
      toast({ title: "Entry deleted" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    } finally {
      setDeleteTarget(null);
    }
  }

  async function toggleStatus(e: DSEntry) {
    const newStatus = (e.status ?? "draft") === "draft" ? "published" : "draft";
    try {
      await update.mutateAsync({ entryId: e.id, data: { ...e, status: newStatus } as never });
      invalidate();
      toast({ title: newStatus === "published" ? "Entry published" : "Reverted to draft" });
    } catch {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  }

  async function handleBulkPublish(status: "draft" | "published") {
    const ids = [...selected];
    if (!ids.length) return;
    try {
      await Promise.all(ids.map((id) => {
        const e = entries.find((x) => x.id === id);
        if (!e) return Promise.resolve();
        return update.mutateAsync({ entryId: id, data: { ...e, status } as never });
      }));
      invalidate();
      setSelected(new Set());
      toast({ title: `${ids.length} entries ${status === "published" ? "published" : "reverted to draft"}` });
    } catch {
      toast({ title: "Bulk update failed", variant: "destructive" });
    }
  }

  function handleSelectAll(checked: boolean) {
    setSelected(checked ? new Set(filtered.map((e) => e.id)) : new Set());
  }

  function handleNotify(e: DSEntry) {
    setNotifyEntry(e);
    setNotifyOpen(true);
  }

  function sendNotification() {
    const channels = Object.entries(notifyChannels).filter(([, v]) => v).map(([k]) => k.toUpperCase());
    toast({ title: `Notification queued via ${channels.join(", ")} (mock)`, description: `For: ${notifyEntry?.examName}` });
    setNotifyOpen(false);
  }

  async function handleAutoSchedule() {
    if (!autoForm.classIds.length || !autoForm.dateFrom || !autoForm.dateTo) {
      toast({ title: "Select at least one class and a date range", variant: "destructive" }); return;
    }
    const startMins = timeToMins(autoForm.startTime);
    const dur = parseInt(autoForm.duration) || 90;
    const allSubjects = subjects.filter(() => true);
    const days: string[] = [];
    const cursor = new Date(autoForm.dateFrom);
    const endDate = new Date(autoForm.dateTo);
    while (cursor <= endDate) {
      const dow = cursor.getDay();
      if (dow !== 0 && dow !== 6) days.push(cursor.toISOString().slice(0, 10));
      cursor.setDate(cursor.getDate() + 1);
    }
    if (!days.length || !allSubjects.length) {
      toast({ title: "No working days or subjects found", variant: "destructive" }); return;
    }
    const toCreate = autoForm.classIds.flatMap((cid) => {
      const cls = classes.find((c) => c.id === cid);
      return days.slice(0, allSubjects.length).map((date, i) => ({
        examName: `Auto-Scheduled Exam`,
        examId: null, classId: cid, className: cls?.name ?? null,
        sectionId: null, sectionName: null,
        subjectId: allSubjects[i].id, subjectName: allSubjects[i].name,
        examDate: date,
        startTime: minsToTime(startMins),
        endTime: minsToTime(startMins + dur),
        duration: dur, venue: null, notes: "Auto-generated (draft)", status: "draft" as const,
      }));
    });
    try {
      for (const payload of toCreate) {
        await create.mutateAsync({ data: payload as never });
      }
      invalidate();
      setAutoOpen(false);
      toast({ title: `${toCreate.length} exam slots auto-scheduled as drafts (${autoForm.classIds.length} class${autoForm.classIds.length > 1 ? "es" : ""})` });
    } catch {
      toast({ title: "Auto-schedule failed", variant: "destructive" });
    }
  }

  function handlePrint() { window.print(); }

  // ── Calendar nav helpers
  function prevMonth() {
    setCalMonth((c) => c.month === 0 ? { year: c.year - 1, month: 11 } : { ...c, month: c.month - 1 });
  }
  function nextMonth() {
    setCalMonth((c) => c.month === 11 ? { year: c.year + 1, month: 0 } : { ...c, month: c.month + 1 });
  }
  const calDays = getDaysInMonth(calMonth.year, calMonth.month);
  const calMonthName = new Date(calMonth.year, calMonth.month, 1)
    .toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // ── unique exam names for coloring
  const examColorMap = useMemo(() => {
    const names = [...new Set(entries.map((e) => e.examName))];
    return Object.fromEntries(names.map((n, i) => [n, STATUS_COLORS[i % STATUS_COLORS.length]]));
  }, [entries]);

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 print:space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarDays className="text-[#1e3a5f]" size={24} />
            Date Sheet
          </h1>
          <p className="text-muted-foreground text-sm">Examination schedule management • Draft → Publish workflow</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selected.size > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  {selected.size} selected <ChevronDown size={14} className="ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleBulkPublish("published")}>
                  <CheckCircle2 size={14} className="mr-2 text-green-600" /> Publish All
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkPublish("draft")}>
                  <Clock size={14} className="mr-2 text-orange-500" /> Revert to Draft
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setSelected(new Set())}>Clear selection</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="outline" size="sm" onClick={() => { setAutoForm({ classIds: [], dateFrom: "", dateTo: "", startTime: "09:00", duration: "90" }); setAutoClassPickerOpen(false); setAutoOpen(true); }}>
            <Zap size={14} className="mr-1 text-yellow-500" /> Auto-Schedule
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer size={14} className="mr-1" /> Print
          </Button>
          <Button size="sm" onClick={openNew} className="bg-[#1e3a5f] hover:bg-[#162d4a]">
            <Plus size={14} className="mr-1" /> Add Entry
          </Button>
        </div>
      </div>

      {/* Print header (only visible on print) */}
      <div className="hidden print:block text-center border-b pb-3 mb-4">
        <h1 className="text-2xl font-bold">Date Sheet / Examination Schedule</h1>
        <p className="text-sm text-gray-500">Printed on {new Date().toLocaleDateString()}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 print:grid-cols-5 print:gap-2">
        {[
          { label: "Total Entries", value: stats.total, icon: <CalendarDays size={16} />, color: "text-[#1e3a5f]" },
          { label: "Published", value: stats.published, icon: <CheckCircle2 size={16} />, color: "text-green-600" },
          { label: "Drafts", value: stats.drafts, icon: <Clock size={16} />, color: "text-orange-500" },
          { label: "Upcoming", value: stats.upcoming, icon: <CalendarCheck size={16} />, color: "text-blue-600" },
          { label: "Conflicts", value: stats.conflicts, icon: <TriangleAlert size={16} />, color: stats.conflicts > 0 ? "text-red-600" : "text-muted-foreground" },
        ].map((s) => (
          <Card key={s.label} className="print:shadow-none print:border">
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                <span className={s.color}>{s.icon}</span>{s.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <Input
          placeholder="Search exam, class, subject..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-64 h-8 text-sm"
        />
        <Select value={filterTerm} onValueChange={setFilterTerm}>
          <SelectTrigger className="w-40 h-8 text-sm"><SelectValue placeholder="All Terms" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Terms</SelectItem>
            {terms.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-40 h-8 text-sm"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="All Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="w-36 h-8 text-sm" placeholder="From date" />
        <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="w-36 h-8 text-sm" placeholder="To date" />
        {(search || filterTerm !== "_all_" || filterClass !== "_all_" || filterStatus !== "_all_" || filterDateFrom || filterDateTo) && (
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => {
            setSearch(""); setFilterTerm("_all_"); setFilterClass("_all_"); setFilterStatus("_all_"); setFilterDateFrom(""); setFilterDateTo("");
          }}>Clear filters</Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="print:block">
        <TabsList className="print:hidden">
          <TabsTrigger value="schedule" className="flex items-center gap-1"><List size={14} />Schedule</TabsTrigger>
          <TabsTrigger value="calendar" className="flex items-center gap-1"><LayoutGrid size={14} />Calendar</TabsTrigger>
          <TabsTrigger value="byclass" className="flex items-center gap-1"><BookOpen size={14} />By Class</TabsTrigger>
        </TabsList>

        {/* ── Schedule Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="schedule" className="mt-3">
          <Card className="print:shadow-none">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-6 space-y-2">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center">
                  <CalendarDays className="mx-auto mb-3 text-muted-foreground" size={40} />
                  <p className="text-muted-foreground font-medium">No date sheet entries found</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {entries.length === 0 ? 'Click "Add Entry" to get started.' : "Try adjusting your filters."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="bg-[#1e3a5f] text-white w-10 print:hidden">
                          <Checkbox
                            checked={selected.size === filtered.length && filtered.length > 0}
                            onCheckedChange={handleSelectAll}
                            className="border-white"
                          />
                        </TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Exam / Series</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Class / Section</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Subject</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Date</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Time</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Dur.</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Venue</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Status</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white print:hidden">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((e) => {
                        const isConflict = conflictIds.has(e.id);
                        const isPublished = e.status === "published";
                        return (
                          <TableRow key={e.id} className={isConflict ? "bg-red-50" : undefined}>
                            <TableCell className="print:hidden">
                              <Checkbox
                                checked={selected.has(e.id)}
                                onCheckedChange={(c) => {
                                  setSelected((s) => { const ns = new Set(s); c ? ns.add(e.id) : ns.delete(e.id); return ns; });
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {isConflict && <TriangleAlert size={14} className="text-red-500 shrink-0" />}
                                <span className="font-medium">{e.examName}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {e.className
                                ? <span>{e.className}{e.sectionName ? <span className="text-muted-foreground"> / {e.sectionName}</span> : null}</span>
                                : <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell>{e.subjectName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell className="whitespace-nowrap">{fmtDate(e.examDate)}</TableCell>
                            <TableCell className="whitespace-nowrap text-sm">
                              {e.startTime && e.endTime
                                ? `${e.startTime} – ${e.endTime}`
                                : e.startTime ?? <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell className="text-sm">
                              {e.duration ? `${e.duration}m` : (e.startTime && e.endTime ? `${calcDuration(e.startTime, e.endTime)}m` : <span className="text-muted-foreground">—</span>)}
                            </TableCell>
                            <TableCell>{e.venue ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell>
                              <Badge
                                variant={isPublished ? "default" : "outline"}
                                className={isPublished ? "bg-green-600 text-white text-xs" : "text-orange-600 border-orange-300 text-xs"}
                              >
                                {isPublished ? "Published" : "Draft"}
                              </Badge>
                            </TableCell>
                            <TableCell className="print:hidden">
                              <div className="flex gap-0.5">
                                <Button
                                  variant="ghost" size="icon" className="h-7 w-7"
                                  title={isPublished ? "Revert to Draft" : "Publish"}
                                  onClick={() => toggleStatus(e)}
                                >
                                  {isPublished
                                    ? <Clock size={13} className="text-orange-500" />
                                    : <CheckCircle2 size={13} className="text-green-600" />}
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleNotify(e)} title="Send notification">
                                  <Bell size={13} />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(e)} title="Edit">
                                  <Pencil size={13} />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(e)} title="Delete">
                                  <Trash2 size={13} />
                                </Button>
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

          {/* Conflict warning */}
          {conflictIds.size > 0 && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2 print:hidden">
              <TriangleAlert size={15} />
              <span><strong>{conflictIds.size} entries</strong> have scheduling conflicts — same class, same date, overlapping time slots.</span>
            </div>
          )}
        </TabsContent>

        {/* ── Calendar Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="calendar" className="mt-3">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{calMonthName}</CardTitle>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={prevMonth}>‹</Button>
                  <Button variant="outline" size="sm" onClick={() => setCalMonth({ year: new Date().getFullYear(), month: new Date().getMonth() })}>Today</Button>
                  <Button variant="outline" size="sm" onClick={nextMonth}>›</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {/* Empty leading cells */}
                {Array.from({ length: calDays[0].getDay() }).map((_, i) => <div key={`pre-${i}`} />)}
                {calDays.map((day) => {
                  const key = day.toISOString().slice(0, 10);
                  const dayEntries = calEntryMap[key] ?? [];
                  const isToday = key === new Date().toISOString().slice(0, 10);
                  return (
                    <div key={key} className={`min-h-[64px] border rounded p-1 text-xs ${isToday ? "border-[#1e3a5f] bg-blue-50" : "border-border"}`}>
                      <div className={`font-semibold mb-1 ${isToday ? "text-[#1e3a5f]" : ""}`}>{day.getDate()}</div>
                      <div className="space-y-0.5">
                        {dayEntries.slice(0, 3).map((e) => (
                          <div
                            key={e.id}
                            className={`truncate rounded px-1 text-white text-[10px] cursor-pointer ${examColorMap[e.examName] ?? "bg-blue-500"} ${conflictIds.has(e.id) ? "ring-1 ring-red-500" : ""}`}
                            title={`${e.examName} — ${e.className ?? ""} — ${e.subjectName ?? ""} — ${e.startTime ?? ""}`}
                            onClick={() => openEdit(e)}
                          >
                            {e.subjectName ?? e.examName}
                          </div>
                        ))}
                        {dayEntries.length > 3 && (
                          <div className="text-muted-foreground text-[10px]">+{dayEntries.length - 3} more</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Legend */}
              {Object.keys(examColorMap).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {Object.entries(examColorMap).map(([name, color]) => (
                    <span key={name} className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-white ${color}`}>{name}</span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── By Class Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="byclass" className="mt-3">
          {byClass.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">No entries match your filters.</div>
          ) : (
            <div className="space-y-4">
              {byClass.map((group) => (
                <Card key={group.name}>
                  <CardHeader className="pb-2 pt-3 px-4">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <BookOpen size={14} className="text-[#1e3a5f]" />
                      {group.name}
                      <Badge variant="outline" className="ml-1 text-xs">{group.entries.length} exam{group.entries.length !== 1 ? "s" : ""}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs bg-muted/50 py-2">Subject</TableHead>
                          <TableHead className="text-xs bg-muted/50 py-2">Date</TableHead>
                          <TableHead className="text-xs bg-muted/50 py-2">Time</TableHead>
                          <TableHead className="text-xs bg-muted/50 py-2">Venue</TableHead>
                          <TableHead className="text-xs bg-muted/50 py-2">Status</TableHead>
                          <TableHead className="text-xs bg-muted/50 py-2 print:hidden">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {group.entries.sort((a, b) => a.examDate.localeCompare(b.examDate)).map((e) => (
                          <TableRow key={e.id} className={conflictIds.has(e.id) ? "bg-red-50" : undefined}>
                            <TableCell className="text-sm py-2">
                              <span className="flex items-center gap-1">
                                {conflictIds.has(e.id) && <TriangleAlert size={12} className="text-red-500" />}
                                {e.subjectName ?? <span className="text-muted-foreground">—</span>}
                              </span>
                            </TableCell>
                            <TableCell className="text-sm py-2">{fmtDate(e.examDate)}</TableCell>
                            <TableCell className="text-sm py-2">
                              {e.startTime && e.endTime ? `${e.startTime} – ${e.endTime}` : <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell className="text-sm py-2">{e.venue ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell className="py-2">
                              <Badge variant={e.status === "published" ? "default" : "outline"}
                                className={e.status === "published" ? "bg-green-600 text-white text-xs" : "text-orange-600 border-orange-300 text-xs"}>
                                {e.status === "published" ? "Published" : "Draft"}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-2 print:hidden">
                              <div className="flex gap-0.5">
                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEdit(e)}><Pencil size={12} /></Button>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setDeleteTarget(e)}><Trash2 size={12} /></Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Add / Edit Dialog ────────────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Date Sheet Entry" : "Add Date Sheet Entry"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {/* Term filter for exam dropdown */}
            <div className="col-span-2 space-y-1">
              <Label>Term</Label>
              <Select value={formTerm} onValueChange={setFormTerm}>
                <SelectTrigger><SelectValue placeholder="All Terms" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all_">All Terms</SelectItem>
                  {terms.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Exam selector */}
            <div className="col-span-2 space-y-1">
              <Label>Examination <span className="text-muted-foreground text-xs">(from Examination module)</span></Label>
              <Select value={form.examId || "_none_"} onValueChange={handleExamSelect}>
                <SelectTrigger><SelectValue placeholder="Select an exam (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— Manual entry —</SelectItem>
                  {termFilteredExams.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Exam name */}
            <div className="col-span-2 space-y-1">
              <Label>Exam / Series Name <span className="text-red-500">*</span></Label>
              <Input
                value={form.examName}
                onChange={(e) => setForm((f) => ({ ...f, examName: e.target.value }))}
                placeholder="e.g. Annual Exams 2026"
              />
            </div>
            {/* Class — single select when editing, multi-select when adding */}
            <div className="space-y-1">
              <Label>Class{!editing && "es"}</Label>
              {editing ? (
                <Select value={form.classId || "_none_"} onValueChange={handleClassChange}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none_">— Any —</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <div className="border rounded-md bg-background">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted/50 rounded-md"
                    onClick={() => setClassPickerOpen((o) => !o)}
                  >
                    {form.classIds.length === 0
                      ? <span className="text-muted-foreground">Select classes…</span>
                      : <span>{form.classIds.length} class{form.classIds.length > 1 ? "es" : ""} selected</span>}
                    <ChevronDown size={14} className={`transition-transform ${classPickerOpen ? "rotate-180" : ""}`} />
                  </button>
                  {classPickerOpen && (
                    <div className="border-t max-h-44 overflow-y-auto p-1.5 space-y-0.5">
                      {classes.length === 0
                        ? <p className="text-xs text-muted-foreground px-2 py-1">No classes found</p>
                        : classes.map((c) => (
                          <label
                            key={c.id}
                            className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted rounded px-2 py-1"
                          >
                            <Checkbox
                              checked={form.classIds.includes(c.id)}
                              onCheckedChange={(checked) =>
                                setForm((f) => ({
                                  ...f,
                                  classIds: checked
                                    ? [...f.classIds, c.id]
                                    : f.classIds.filter((id) => id !== c.id),
                                  sectionId: "",
                                  sectionName: "",
                                }))
                              }
                            />
                            {c.name}
                          </label>
                        ))}
                    </div>
                  )}
                  {form.classIds.length > 0 && (
                    <div className="border-t px-2 py-1.5 flex flex-wrap gap-1">
                      {form.classIds.map((id) => {
                        const cls = classes.find((c) => c.id === id);
                        return cls ? (
                          <Badge key={id} variant="secondary" className="text-xs gap-1">
                            {cls.name}
                            <button
                              type="button"
                              className="ml-0.5 hover:text-destructive"
                              onClick={() => setForm((f) => ({ ...f, classIds: f.classIds.filter((x) => x !== id) }))}
                            >×</button>
                          </Badge>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            {/* Section — disabled for multi-class new entries */}
            <div className="space-y-1">
              <Label>Section</Label>
              <Select
                value={form.sectionId || "_none_"}
                onValueChange={handleSectionChange}
                disabled={editing ? !form.classId : form.classIds.length !== 1}
              >
                <SelectTrigger><SelectValue placeholder={!editing && form.classIds.length > 1 ? "N/A for multiple classes" : "Select section"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— Any —</SelectItem>
                  {filteredSections.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Subject */}
            <div className="space-y-1">
              <Label>Subject</Label>
              <Select value={form.subjectId || "_none_"} onValueChange={handleSubjectChange}>
                <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— Any —</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Exam Date */}
            <div className="space-y-1">
              <Label>Exam Date <span className="text-red-500">*</span></Label>
              <Input type="date" value={form.examDate} onChange={(e) => setForm((f) => ({ ...f, examDate: e.target.value }))} />
            </div>
            {/* Start Time */}
            <div className="space-y-1">
              <Label>Start Time</Label>
              <Input type="time" value={form.startTime} onChange={(e) => handleTimeChange("startTime", e.target.value)} />
            </div>
            {/* End Time */}
            <div className="space-y-1">
              <Label>End Time</Label>
              <Input type="time" value={form.endTime} onChange={(e) => handleTimeChange("endTime", e.target.value)} />
            </div>
            {/* Duration */}
            <div className="space-y-1">
              <Label>Duration (minutes)</Label>
              <Input
                type="number" min="0" value={form.duration}
                onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                placeholder="Auto from times"
              />
            </div>
            {/* Venue */}
            <div className="space-y-1">
              <Label>Venue</Label>
              <Input value={form.venue} onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))} placeholder="e.g. Hall A" />
            </div>
            {/* Status */}
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as "draft" | "published" }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* Notes */}
            <div className="col-span-2 space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Instructions, remarks..." />
            </div>
          </div>

          {/* Conflict preview */}
          {form.classId && form.examDate && form.startTime && form.endTime && (() => {
            const potentialConflicts = entries.filter((e) =>
              e.id !== editing?.id &&
              e.classId === form.classId &&
              e.examDate === form.examDate &&
              e.startTime && e.endTime &&
              timesOverlap(form.startTime, form.endTime, e.startTime, e.endTime)
            );
            if (!potentialConflicts.length) return null;
            return (
              <div className="col-span-2 flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                <span>
                  <strong>Conflict detected!</strong> This slot overlaps with:{" "}
                  {potentialConflicts.map((c) => `${c.subjectName ?? "—"} (${c.startTime}–${c.endTime})`).join(", ")}
                </span>
              </div>
            );
          })()}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending} className="bg-[#1e3a5f] hover:bg-[#162d4a]">
              {create.isPending || update.isPending ? "Saving..." : editing ? "Update Entry" : "Add Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ───────────────────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteTarget?.examName}</strong>
              {deleteTarget?.subjectName ? ` — ${deleteTarget.subjectName}` : ""} from the date sheet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Notification Dialog ──────────────────────────────────────────────── */}
      <Dialog open={notifyOpen} onOpenChange={setNotifyOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Bell size={16} /> Send Notification</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Notify parents/students about <strong>{notifyEntry?.examName}</strong>
              {notifyEntry?.subjectName ? ` — ${notifyEntry.subjectName}` : ""}.
            </p>
            <div className="space-y-2">
              {(["sms", "whatsapp", "email"] as const).map((ch) => (
                <label key={ch} className="flex items-center gap-2 cursor-pointer text-sm">
                  <Checkbox
                    checked={notifyChannels[ch]}
                    onCheckedChange={(v) => setNotifyChannels((n) => ({ ...n, [ch]: !!v }))}
                  />
                  <span className="capitalize">{ch === "whatsapp" ? "WhatsApp" : ch === "sms" ? "SMS" : "Email"}</span>
                </label>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotifyOpen(false)}>Cancel</Button>
            <Button onClick={sendNotification} disabled={!Object.values(notifyChannels).some(Boolean)}>
              <Send size={14} className="mr-1" /> Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Auto-Schedule Dialog ─────────────────────────────────────────────── */}
      <Dialog open={autoOpen} onOpenChange={(v) => { setAutoOpen(v); if (!v) setAutoClassPickerOpen(false); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Zap size={16} className="text-yellow-500" /> Auto-Schedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">Automatically generate one exam slot per subject per class across working days in the selected range.</p>
            <div className="space-y-1">
              <Label>Classes <span className="text-red-500">*</span></Label>
              <div className="relative">
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
                  onClick={() => setAutoClassPickerOpen((o) => !o)}
                >
                  {autoForm.classIds.length === 0
                    ? <span className="text-muted-foreground">Select classes…</span>
                    : <span>{autoForm.classIds.length} class{autoForm.classIds.length > 1 ? "es" : ""} selected</span>}
                  <ChevronDown size={14} className={`transition-transform ${autoClassPickerOpen ? "rotate-180" : ""}`} />
                </button>
                {autoClassPickerOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-lg max-h-48 overflow-y-auto">
                    {classes.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 px-3 py-2 hover:bg-accent cursor-pointer text-sm">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300"
                          checked={autoForm.classIds.includes(c.id)}
                          onChange={(e) => setAutoForm((f) => ({
                            ...f,
                            classIds: e.target.checked
                              ? [...f.classIds, c.id]
                              : f.classIds.filter((id) => id !== c.id),
                          }))}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              {autoForm.classIds.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {autoForm.classIds.map((id) => {
                    const cls = classes.find((c) => c.id === id);
                    return (
                      <span key={id} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                        {cls?.name ?? id}
                        <button type="button" onClick={() => setAutoForm((f) => ({ ...f, classIds: f.classIds.filter((x) => x !== id) }))} className="hover:text-destructive">×</button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>From Date <span className="text-red-500">*</span></Label>
                <Input type="date" value={autoForm.dateFrom} onChange={(e) => setAutoForm((f) => ({ ...f, dateFrom: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>To Date <span className="text-red-500">*</span></Label>
                <Input type="date" value={autoForm.dateTo} onChange={(e) => setAutoForm((f) => ({ ...f, dateTo: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Start Time</Label>
                <Input type="time" value={autoForm.startTime} onChange={(e) => setAutoForm((f) => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Duration (min)</Label>
                <Input type="number" min="30" value={autoForm.duration} onChange={(e) => setAutoForm((f) => ({ ...f, duration: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAutoOpen(false)}>Cancel</Button>
            <Button onClick={handleAutoSchedule} disabled={create.isPending} className="bg-[#1e3a5f] hover:bg-[#162d4a]">
              <Zap size={14} className="mr-1" /> Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
