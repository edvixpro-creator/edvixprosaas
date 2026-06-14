import { useState, useMemo, useCallback } from "react";
import {
  useGetTimetable, getGetTimetableQueryKey,
  useCreateTimetableEntry, useUpdateTimetableEntry, useDeleteTimetableEntry,
  useBulkCreateTimetableEntries,
  useListTimetablePeriods, getListTimetablePeriodsQueryKey,
  useCreateTimetablePeriod, useUpdateTimetablePeriod, useDeleteTimetablePeriod,
  useListTimetableRooms, getListTimetableRoomsQueryKey,
  useCreateTimetableRoom, useDeleteTimetableRoom,
  useGetTimetableWorkload, getGetTimetableWorkloadQueryKey,
  useListClasses, getListClassesQueryKey,
  useListStaff, getListStaffQueryKey,
  useListSubjects, getListSubjectsQueryKey,
  type TimetableEntry, type TimetablePeriod, type TimetableRoom, type TimetableWorkloadEntry,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, Edit2, Printer, Sparkles, BookOpen, Users, Settings,
  BarChart3, ChevronDown, GripHorizontal, AlertTriangle, Clock, Building2,
  Zap, X, Check,
} from "lucide-react";

// ─── Color palette ────────────────────────────────────────────────────────────

const PALETTE = [
  { bg: "bg-blue-100",   text: "text-blue-800",   border: "border-blue-300",   hex: "#dbeafe" },
  { bg: "bg-emerald-100",text: "text-emerald-800", border: "border-emerald-300",hex: "#d1fae5" },
  { bg: "bg-violet-100", text: "text-violet-800",  border: "border-violet-300", hex: "#ede9fe" },
  { bg: "bg-orange-100", text: "text-orange-800",  border: "border-orange-300", hex: "#ffedd5" },
  { bg: "bg-pink-100",   text: "text-pink-800",    border: "border-pink-300",   hex: "#fce7f3" },
  { bg: "bg-amber-100",  text: "text-amber-800",   border: "border-amber-300",  hex: "#fef3c7" },
  { bg: "bg-teal-100",   text: "text-teal-800",    border: "border-teal-300",   hex: "#ccfbf1" },
  { bg: "bg-rose-100",   text: "text-rose-800",    border: "border-rose-300",   hex: "#ffe4e6" },
  { bg: "bg-indigo-100", text: "text-indigo-800",  border: "border-indigo-300", hex: "#e0e7ff" },
  { bg: "bg-lime-100",   text: "text-lime-800",    border: "border-lime-300",   hex: "#ecfccb" },
  { bg: "bg-cyan-100",   text: "text-cyan-800",    border: "border-cyan-300",   hex: "#cffafe" },
  { bg: "bg-fuchsia-100",text: "text-fuchsia-800", border: "border-fuchsia-300",hex: "#fae8ff" },
];

function subjectPalette(name: string | null | undefined) {
  if (!name) return PALETTE[0];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 37 + name.charCodeAt(i)) % PALETTE.length;
  return PALETTE[h];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS = [
  { num: 1, label: "Monday",    short: "Mon" },
  { num: 2, label: "Tuesday",   short: "Tue" },
  { num: 3, label: "Wednesday", short: "Wed" },
  { num: 4, label: "Thursday",  short: "Thu" },
  { num: 5, label: "Friday",    short: "Fri" },
  { num: 6, label: "Saturday",  short: "Sat" },
];

const DEFAULT_PERIODS = [
  { id: "__1", name: "Period 1", startTime: "08:00", endTime: "08:45", isBreak: false, sequence: 1 },
  { id: "__2", name: "Period 2", startTime: "08:45", endTime: "09:30", isBreak: false, sequence: 2 },
  { id: "__3", name: "Break",    startTime: "09:30", endTime: "09:50", isBreak: true,  sequence: 3 },
  { id: "__4", name: "Period 3", startTime: "09:50", endTime: "10:35", isBreak: false, sequence: 4 },
  { id: "__5", name: "Period 4", startTime: "10:35", endTime: "11:20", isBreak: false, sequence: 5 },
  { id: "__6", name: "Period 5", startTime: "11:20", endTime: "12:05", isBreak: false, sequence: 6 },
  { id: "__7", name: "Lunch",    startTime: "12:05", endTime: "12:45", isBreak: true,  sequence: 7 },
  { id: "__8", name: "Period 6", startTime: "12:45", endTime: "13:30", isBreak: false, sequence: 8 },
  { id: "__9", name: "Period 7", startTime: "13:30", endTime: "14:15", isBreak: false, sequence: 9 },
];

// ─── Entry Card ───────────────────────────────────────────────────────────────

function EntryCard({
  entry, conflict, onEdit, onDelete,
}: {
  entry: TimetableEntry;
  conflict: boolean;
  onEdit: (e: TimetableEntry) => void;
  onDelete: (id: string) => void;
}) {
  const pal = subjectPalette(entry.subjectName);
  return (
    <div
      className={`group relative rounded-md border px-2 py-1.5 cursor-pointer transition-all hover:shadow-md select-none
        ${pal.bg} ${pal.text} ${conflict ? "border-red-500 ring-1 ring-red-400" : pal.border}`}
      onClick={() => onEdit(entry)}
    >
      {conflict && (
        <span className="absolute -top-1.5 -right-1.5 text-red-500" title="Schedule conflict">
          <AlertTriangle size={12} />
        </span>
      )}
      <div className="font-semibold text-[11px] leading-tight truncate">
        {entry.subjectName ?? "Free Period"}
      </div>
      {entry.teacherName && (
        <div className="text-[10px] opacity-75 truncate mt-0.5">{entry.teacherName}</div>
      )}
      {(entry.roomName ?? entry.room) && (
        <div className="text-[10px] opacity-60 truncate">{entry.roomName ?? entry.room}</div>
      )}
      <button
        className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 text-current hover:bg-black/10 rounded p-0.5"
        onClick={(e) => { e.stopPropagation(); onDelete(entry.id); }}
        title="Remove"
      >
        <X size={9} />
      </button>
    </div>
  );
}

// ─── Timetable Grid ───────────────────────────────────────────────────────────

function TimetableGrid({
  entries, periods, conflictIds, onCellClick, onEdit, onDelete, activeDays = 5,
}: {
  entries: TimetableEntry[];
  periods: (TimetablePeriod | typeof DEFAULT_PERIODS[number])[];
  conflictIds: Set<string>;
  onCellClick: (day: number, period: TimetablePeriod | typeof DEFAULT_PERIODS[number]) => void;
  onEdit: (entry: TimetableEntry) => void;
  onDelete: (id: string) => void;
  activeDays?: number;
}) {
  const days = DAYS.slice(0, activeDays);

  const cellMap = useMemo(() => {
    const map = new Map<string, TimetableEntry[]>();
    for (const e of entries) {
      const day = e.dayOfWeek;
      for (const p of periods) {
        const key = `${day}-${p.id}`;
        const match = e.periodId
          ? e.periodId === p.id
          : e.startTime === p.startTime;
        if (match) {
          if (!map.has(key)) map.set(key, []);
          map.get(key)!.push(e);
        }
      }
    }
    return map;
  }, [entries, periods]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="border border-border bg-muted/50 px-3 py-2 text-left text-xs font-medium text-muted-foreground w-28 min-w-[6rem]">
              Period
            </th>
            {days.map((d) => (
              <th key={d.num} className="border border-border bg-muted/50 px-2 py-2 text-center text-xs font-medium min-w-[110px]">
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => (
            <tr
              key={p.id}
              className={p.isBreak ? "bg-muted/30" : "bg-background"}
            >
              <td className="border border-border px-3 py-1.5 align-top">
                <div className="font-medium text-[11px]">{p.name}</div>
                <div className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                  <Clock size={9} />
                  {p.startTime}–{p.endTime}
                </div>
                {p.isBreak && <Badge variant="secondary" className="text-[9px] px-1 h-4 mt-0.5">Break</Badge>}
              </td>
              {days.map((d) => {
                const key = `${d.num}-${p.id}`;
                const cellEntries = cellMap.get(key) ?? [];
                return (
                  <td
                    key={d.num}
                    className={`border border-border align-top p-1 min-h-[56px] ${p.isBreak ? "bg-muted/20" : "hover:bg-accent/20 cursor-pointer"}`}
                    onClick={p.isBreak ? undefined : () => onCellClick(d.num, p)}
                  >
                    <div className="space-y-0.5 min-h-[52px]">
                      {cellEntries.map((e) => (
                        <EntryCard
                          key={e.id}
                          entry={e}
                          conflict={conflictIds.has(e.id)}
                          onEdit={onEdit}
                          onDelete={onDelete}
                        />
                      ))}
                      {cellEntries.length === 0 && !p.isBreak && (
                        <div className="flex items-center justify-center h-12 text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors">
                          <Plus size={14} />
                        </div>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Entry Modal ──────────────────────────────────────────────────────────────

interface EntryForm {
  classId: string;
  subjectId: string;
  teacherId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
  periodId: string;
  roomId: string;
  notes: string;
}

function emptyForm(defaultClassId?: string, day?: number, period?: TimetablePeriod | typeof DEFAULT_PERIODS[number]): EntryForm {
  return {
    classId: defaultClassId ?? "",
    subjectId: "",
    teacherId: "",
    dayOfWeek: day ?? 1,
    startTime: period?.startTime ?? "08:00",
    endTime: period?.endTime ?? "08:45",
    room: "",
    periodId: period && !period.id.startsWith("__") ? period.id : "",
    roomId: "",
    notes: "",
  };
}

function EntryModal({
  open, onClose, defaultClassId, classes, staff, subjects, rooms, periods,
  initial, existingEntry, onSave,
}: {
  open: boolean;
  onClose: () => void;
  defaultClassId?: string;
  classes: { id: string; name: string }[];
  staff: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
  rooms: TimetableRoom[];
  periods: (TimetablePeriod | typeof DEFAULT_PERIODS[number])[];
  initial: EntryForm;
  existingEntry: TimetableEntry | null;
  onSave: (form: EntryForm) => void;
}) {
  const [form, setForm] = useState<EntryForm>(initial);
  const f = (k: keyof EntryForm) => (v: string | number) => setForm((p) => ({ ...p, [k]: v }));

  const handlePeriodChange = (pid: string) => {
    const p = periods.find((x) => x.id === pid);
    setForm((prev) => ({
      ...prev,
      periodId: pid.startsWith("__") ? "" : pid,
      startTime: p?.startTime ?? prev.startTime,
      endTime: p?.endTime ?? prev.endTime,
    }));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{existingEntry ? "Edit Entry" : "Add Entry"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {!defaultClassId && (
            <div className="space-y-1">
              <Label>Class</Label>
              <Select value={form.classId} onValueChange={f("classId")}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Day</Label>
              <Select value={String(form.dayOfWeek)} onValueChange={(v) => f("dayOfWeek")(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DAYS.map((d) => <SelectItem key={d.num} value={String(d.num)}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Period</Label>
              <Select
                value={form.periodId || periods.find((p) => p.startTime === form.startTime)?.id || ""}
                onValueChange={handlePeriodChange}
              >
                <SelectTrigger><SelectValue placeholder="Select period" /></SelectTrigger>
                <SelectContent>
                  {periods.filter((p) => !p.isBreak).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} ({p.startTime})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Start Time</Label>
              <Input type="time" value={form.startTime} onChange={(e) => f("startTime")(e.currentTarget.value)} />
            </div>
            <div className="space-y-1">
              <Label>End Time</Label>
              <Input type="time" value={form.endTime} onChange={(e) => f("endTime")(e.currentTarget.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Subject</Label>
            <Select value={form.subjectId || "__none"} onValueChange={(v) => f("subjectId")(v === "__none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">— No subject —</SelectItem>
                {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Teacher</Label>
            <Select value={form.teacherId || "__none"} onValueChange={(v) => f("teacherId")(v === "__none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">— No teacher —</SelectItem>
                {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Room</Label>
              <Select value={form.roomId || form.room || "__none"} onValueChange={(v) => {
                if (v === "__none") { setForm((p) => ({ ...p, roomId: "", room: "" })); }
                else {
                  const r = rooms.find((x) => x.id === v);
                  setForm((p) => ({ ...p, roomId: r ? v : "", room: r ? "" : v }));
                }
              }}>
                <SelectTrigger><SelectValue placeholder="Select room" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">— No room —</SelectItem>
                  {rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Custom Room</Label>
              <Input placeholder="Or type room name" value={form.roomId ? "" : form.room}
                onChange={(e) => setForm((p) => ({ ...p, roomId: "", room: e.currentTarget.value }))} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea placeholder="Optional notes..." value={form.notes}
              onChange={(e) => f("notes")(e.currentTarget.value)} className="h-16 resize-none" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(form)} disabled={!form.classId || !form.startTime}>
            {existingEntry ? "Save Changes" : "Add Entry"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── AI Generate Modal ────────────────────────────────────────────────────────

function AIGenerateModal({
  open, onClose, classId, subjects, staff, periods, onApply,
}: {
  open: boolean;
  onClose: () => void;
  classId: string;
  subjects: { id: string; name: string }[];
  staff: { id: string; name: string }[];
  periods: (TimetablePeriod | typeof DEFAULT_PERIODS[number])[];
  onApply: (entries: ReturnType<typeof buildEntries>) => void;
}) {
  const activePeriods = periods.filter((p) => !p.isBreak);
  const [assignments, setAssignments] = useState<{ subjectId: string; teacherId: string; periodsPerWeek: number }[]>([
    { subjectId: "", teacherId: "", periodsPerWeek: 5 },
  ]);
  const [preview, setPreview] = useState<ReturnType<typeof buildEntries> | null>(null);

  function buildEntries(assignments: typeof assignments) {
    const slots: { day: number; periodIdx: number }[] = [];
    for (const day of [1, 2, 3, 4, 5]) {
      for (let pi = 0; pi < activePeriods.length; pi++) {
        slots.push({ day, periodIdx: pi });
      }
    }
    const entries: { classId: string; subjectId: string | null; teacherId: string | null; dayOfWeek: number; startTime: string; endTime: string; periodId: string | null }[] = [];
    let slotIdx = 0;
    const teacherSlots = new Map<string, Set<string>>();
    for (const a of assignments) {
      if (!a.subjectId) continue;
      let placed = 0;
      let attempts = 0;
      while (placed < a.periodsPerWeek && slotIdx < slots.length && attempts < slots.length * 2) {
        const slot = slots[slotIdx % slots.length];
        const slotKey = `${slot.day}-${activePeriods[slot.periodIdx]?.id ?? slot.periodIdx}`;
        const conflict = a.teacherId && teacherSlots.get(a.teacherId)?.has(slotKey);
        if (!conflict) {
          const period = activePeriods[slot.periodIdx];
          if (period && !entries.find((e) => e.dayOfWeek === slot.day && e.startTime === period.startTime)) {
            entries.push({
              classId,
              subjectId: a.subjectId,
              teacherId: a.teacherId || null,
              dayOfWeek: slot.day,
              startTime: period.startTime,
              endTime: period.endTime,
              periodId: period.id.startsWith("__") ? null : period.id,
            });
            if (a.teacherId) {
              if (!teacherSlots.has(a.teacherId)) teacherSlots.set(a.teacherId, new Set());
              teacherSlots.get(a.teacherId)!.add(slotKey);
            }
            placed++;
          }
          slotIdx++;
        }
        attempts++;
        slotIdx++;
      }
    }
    return entries;
  }

  function generate() {
    setPreview(buildEntries(assignments));
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); setPreview(null); } }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles size={16} className="text-violet-500" />
            Smart Timetable Generator
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Assign subjects and teachers below. The generator distributes them across the week avoiding scheduling conflicts.
          </p>
          <div className="space-y-2">
            {assignments.map((a, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_60px_28px] gap-1.5 items-start">
                <Select value={a.subjectId || "__none"} onValueChange={(v) => setAssignments((prev) => {
                  const n = [...prev]; n[i] = { ...n[i], subjectId: v === "__none" ? "" : v }; return n;
                })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Subject" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">— Subject —</SelectItem>
                    {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={a.teacherId || "__none"} onValueChange={(v) => setAssignments((prev) => {
                  const n = [...prev]; n[i] = { ...n[i], teacherId: v === "__none" ? "" : v }; return n;
                })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Teacher" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">— Teacher —</SelectItem>
                    {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input type="number" min={1} max={10} className="h-8 text-xs text-center px-1"
                  value={a.periodsPerWeek}
                  onChange={(e) => setAssignments((prev) => {
                    const n = [...prev]; n[i] = { ...n[i], periodsPerWeek: Number(e.currentTarget.value) }; return n;
                  })} />
                <Button size="icon" variant="ghost" className="h-8 w-7"
                  onClick={() => setAssignments((prev) => prev.filter((_, j) => j !== i))}>
                  <X size={12} />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" className="w-full h-8 text-xs"
              onClick={() => setAssignments((prev) => [...prev, { subjectId: "", teacherId: "", periodsPerWeek: 5 }])}>
              <Plus size={12} className="mr-1" /> Add Subject
            </Button>
          </div>
          {preview && (
            <div className="rounded-lg border bg-muted/40 p-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground mb-2">Preview — {preview.length} entries will be created</p>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {preview.slice(0, 20).map((e, i) => {
                  const subj = subjects.find((s) => s.id === e.subjectId);
                  const teacher = staff.find((s) => s.id === e.teacherId);
                  const day = DAYS.find((d) => d.num === e.dayOfWeek);
                  return (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground w-8">{day?.short}</span>
                      <span className="text-muted-foreground w-20">{e.startTime}–{e.endTime}</span>
                      <span className="font-medium">{subj?.name ?? "—"}</span>
                      {teacher && <span className="text-muted-foreground">· {teacher.name}</span>}
                    </div>
                  );
                })}
                {preview.length > 20 && <p className="text-xs text-muted-foreground">...and {preview.length - 20} more</p>}
              </div>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          {!preview ? (
            <Button onClick={generate} className="gap-1">
              <Zap size={14} /> Generate Preview
            </Button>
          ) : (
            <Button onClick={() => { onApply(preview); onClose(); setPreview(null); }} className="gap-1">
              <Check size={14} /> Apply {preview.length} Entries
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Settings Tab (top-level to avoid re-mount) ──────────────────────────────

function SettingsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: periods = [] } = useListTimetablePeriods({ query: { queryKey: getListTimetablePeriodsQueryKey() } });
  const { data: rooms = [] } = useListTimetableRooms({ query: { queryKey: getListTimetableRoomsQueryKey() } });

  const [newPeriod, setNewPeriod] = useState({ name: "", startTime: "08:00", endTime: "08:45", isBreak: false, sequence: 1 });
  const [newRoom, setNewRoom] = useState({ name: "", type: "classroom", capacity: "" });
  const [editPeriodId, setEditPeriodId] = useState<string | null>(null);
  const [editPeriodData, setEditPeriodData] = useState<Partial<TimetablePeriod>>({});

  const createPeriodMut = useCreateTimetablePeriod({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListTimetablePeriodsQueryKey() }); setNewPeriod({ name: "", startTime: "08:00", endTime: "08:45", isBreak: false, sequence: periods.length + 2 }); toast({ title: "Period added" }); },
      onError: () => toast({ title: "Failed to add period", variant: "destructive" }),
    },
  });
  const updatePeriodMut = useUpdateTimetablePeriod({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListTimetablePeriodsQueryKey() }); setEditPeriodId(null); toast({ title: "Period updated" }); },
      onError: () => toast({ title: "Failed to update period", variant: "destructive" }),
    },
  });
  const deletePeriodMut = useDeleteTimetablePeriod({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListTimetablePeriodsQueryKey() }); toast({ title: "Period deleted" }); },
      onError: () => toast({ title: "Failed to delete period", variant: "destructive" }),
    },
  });
  const createRoomMut = useCreateTimetableRoom({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListTimetableRoomsQueryKey() }); setNewRoom({ name: "", type: "classroom", capacity: "" }); toast({ title: "Room added" }); },
      onError: () => toast({ title: "Failed to add room", variant: "destructive" }),
    },
  });
  const deleteRoomMut = useDeleteTimetableRoom({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListTimetableRoomsQueryKey() }); toast({ title: "Room deleted" }); },
      onError: () => toast({ title: "Failed to delete room", variant: "destructive" }),
    },
  });

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Periods */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock size={16} className="text-muted-foreground" /> Time Periods
          </CardTitle>
          <CardDescription className="text-xs">Define the daily schedule slots used in the timetable grid.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {periods.map((p) => (
              <div key={p.id} className="flex items-center gap-2 p-2 rounded-md border bg-muted/30 hover:bg-muted/60">
                {editPeriodId === p.id ? (
                  <>
                    <Input className="h-7 text-xs flex-1" value={editPeriodData.name ?? p.name}
                      onChange={(e) => setEditPeriodData((x) => ({ ...x, name: e.currentTarget.value }))} />
                    <Input type="time" className="h-7 text-xs w-24" value={editPeriodData.startTime ?? p.startTime}
                      onChange={(e) => setEditPeriodData((x) => ({ ...x, startTime: e.currentTarget.value }))} />
                    <Input type="time" className="h-7 text-xs w-24" value={editPeriodData.endTime ?? p.endTime}
                      onChange={(e) => setEditPeriodData((x) => ({ ...x, endTime: e.currentTarget.value }))} />
                    <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0"
                      onClick={() => updatePeriodMut.mutate({ periodId: p.id, data: editPeriodData })}>
                      <Check size={12} />
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate">{p.name}</div>
                      <div className="text-[10px] text-muted-foreground">{p.startTime} – {p.endTime}</div>
                    </div>
                    {p.isBreak && <Badge variant="secondary" className="text-[9px] px-1 h-4 shrink-0">Break</Badge>}
                    <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0"
                      onClick={() => { setEditPeriodId(p.id); setEditPeriodData({}); }}>
                      <Edit2 size={11} />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                      onClick={() => confirm("Delete this period?") && deletePeriodMut.mutate({ periodId: p.id })}>
                      <Trash2 size={11} />
                    </Button>
                  </>
                )}
              </div>
            ))}
            {periods.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No periods defined. Add one below to customize the grid rows.</p>
            )}
          </div>
          <div className="space-y-2 pt-1 border-t">
            <p className="text-xs font-medium">Add Period</p>
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Name (e.g. Period 1)" className="h-8 text-xs" value={newPeriod.name}
                onChange={(e) => setNewPeriod((p) => ({ ...p, name: e.currentTarget.value }))} />
              <div className="flex items-center gap-1.5">
                <input type="checkbox" id="isBreakNew" checked={newPeriod.isBreak}
                  onChange={(e) => setNewPeriod((p) => ({ ...p, isBreak: e.currentTarget.checked }))} className="h-3.5 w-3.5" />
                <label htmlFor="isBreakNew" className="text-xs cursor-pointer">Break</label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] text-muted-foreground mb-0.5">Start</p>
                <Input type="time" className="h-8 text-xs" value={newPeriod.startTime}
                  onChange={(e) => setNewPeriod((p) => ({ ...p, startTime: e.currentTarget.value }))} />
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground mb-0.5">End</p>
                <Input type="time" className="h-8 text-xs" value={newPeriod.endTime}
                  onChange={(e) => setNewPeriod((p) => ({ ...p, endTime: e.currentTarget.value }))} />
              </div>
            </div>
            <Button size="sm" className="w-full h-8 text-xs"
              onClick={() => createPeriodMut.mutate({ data: { name: newPeriod.name, startTime: newPeriod.startTime, endTime: newPeriod.endTime, isBreak: newPeriod.isBreak, sequence: periods.length + 1 } })}
              disabled={!newPeriod.name}>
              <Plus size={12} className="mr-1" /> Add Period
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Rooms */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 size={16} className="text-muted-foreground" /> Rooms & Labs
          </CardTitle>
          <CardDescription className="text-xs">Define classrooms, labs, and halls available for scheduling.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {rooms.map((r) => (
              <div key={r.id} className="flex items-center gap-2 p-2 rounded-md border bg-muted/30">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{r.name}</div>
                  <div className="text-[10px] text-muted-foreground capitalize">
                    {r.type}{r.capacity ? ` · Cap. ${r.capacity}` : ""}
                  </div>
                </div>
                <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                  onClick={() => confirm("Delete this room?") && deleteRoomMut.mutate({ roomId: r.id })}>
                  <Trash2 size={11} />
                </Button>
              </div>
            ))}
            {rooms.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No rooms defined yet.</p>
            )}
          </div>
          <div className="space-y-2 pt-1 border-t">
            <p className="text-xs font-medium">Add Room</p>
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Room name" className="h-8 text-xs" value={newRoom.name}
                onChange={(e) => setNewRoom((r) => ({ ...r, name: e.currentTarget.value }))} />
              <Select value={newRoom.type} onValueChange={(v) => setNewRoom((r) => ({ ...r, type: v }))}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="classroom">Classroom</SelectItem>
                  <SelectItem value="lab">Lab</SelectItem>
                  <SelectItem value="hall">Hall</SelectItem>
                  <SelectItem value="ground">Ground / Gym</SelectItem>
                  <SelectItem value="library">Library</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Input placeholder="Capacity (optional)" type="number" className="h-8 text-xs" value={newRoom.capacity}
              onChange={(e) => setNewRoom((r) => ({ ...r, capacity: e.currentTarget.value }))} />
            <Button size="sm" className="w-full h-8 text-xs"
              onClick={() => createRoomMut.mutate({ data: { name: newRoom.name, type: newRoom.type, capacity: newRoom.capacity ? Number(newRoom.capacity) : null } })}
              disabled={!newRoom.name}>
              <Plus size={12} className="mr-1" /> Add Room
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TimetablePage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  // ── View state ──
  const [tab, setTab] = useState("class");
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [activeDays, setActiveDays] = useState(5);

  // ── Modal state ──
  const [showEntry, setShowEntry] = useState(false);
  const [editEntry, setEditEntry] = useState<TimetableEntry | null>(null);
  const [cellCtx, setCellCtx] = useState<{ day: number; period: TimetablePeriod | typeof DEFAULT_PERIODS[number] } | null>(null);
  const [showAI, setShowAI] = useState(false);

  // ── Data ──
  const { data: classes = [] } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: allStaff = [] } = useListStaff({ query: { queryKey: getListStaffQueryKey() } });
  const { data: subjects = [] } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: periods = [] } = useListTimetablePeriods({ query: { queryKey: getListTimetablePeriodsQueryKey() } });
  const { data: rooms = [] } = useListTimetableRooms({ query: { queryKey: getListTimetableRoomsQueryKey() } });
  const { data: classEntries = [], isLoading: loadingClass } = useGetTimetable(
    classId ? { classId } : {},
    { query: { queryKey: getGetTimetableQueryKey(classId ? { classId } : {}), enabled: tab === "class" } },
  );
  const { data: teacherEntries = [], isLoading: loadingTeacher } = useGetTimetable(
    teacherId ? { teacherId } : {},
    { query: { queryKey: getGetTimetableQueryKey(teacherId ? { teacherId } : {}), enabled: tab === "teacher" && !!teacherId } },
  );
  const { data: workload = [], isLoading: loadingWorkload } = useGetTimetableWorkload(
    { query: { queryKey: getGetTimetableWorkloadQueryKey(), enabled: tab === "workload" } },
  );

  const displayPeriods = useMemo(
    () => (periods.length > 0 ? periods : DEFAULT_PERIODS) as (TimetablePeriod | typeof DEFAULT_PERIODS[number])[],
    [periods],
  );

  const activeEntries = tab === "teacher" ? teacherEntries : classEntries;

  // ── Conflict detection ──
  const conflictIds = useMemo(() => {
    const ids = new Set<string>();
    const teacherSlots = new Map<string, string[]>();
    for (const e of classEntries) {
      if (!e.teacherId) continue;
      const key = `${e.teacherId}:${e.dayOfWeek}:${e.startTime}`;
      if (!teacherSlots.has(key)) teacherSlots.set(key, []);
      teacherSlots.get(key)!.push(e.id);
    }
    for (const [, arr] of teacherSlots) {
      if (arr.length > 1) arr.forEach((id) => ids.add(id));
    }
    return ids;
  }, [classEntries]);

  const staffOptions = useMemo(
    () => allStaff.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`.trim() })),
    [allStaff],
  );

  // ── Mutations ──
  const invalidateTimetable = useCallback(() => {
    qc.invalidateQueries({ queryKey: getGetTimetableQueryKey({}) });
    qc.invalidateQueries({ queryKey: getGetTimetableQueryKey(classId ? { classId } : {}) });
    qc.invalidateQueries({ queryKey: getGetTimetableQueryKey(teacherId ? { teacherId } : {}) });
    qc.invalidateQueries({ queryKey: getGetTimetableWorkloadQueryKey() });
  }, [qc, classId, teacherId]);

  const createMut = useCreateTimetableEntry({
    mutation: {
      onSuccess: () => { invalidateTimetable(); toast({ title: "Entry added" }); setShowEntry(false); },
      onError: () => toast({ title: "Failed to add entry", variant: "destructive" }),
    },
  });

  const updateMut = useUpdateTimetableEntry({
    mutation: {
      onSuccess: () => { invalidateTimetable(); toast({ title: "Entry updated" }); setShowEntry(false); setEditEntry(null); },
      onError: () => toast({ title: "Failed to update entry", variant: "destructive" }),
    },
  });

  const deleteMut = useDeleteTimetableEntry({
    mutation: {
      onSuccess: () => { invalidateTimetable(); toast({ title: "Entry removed" }); },
      onError: () => toast({ title: "Failed to delete entry", variant: "destructive" }),
    },
  });

  const bulkMut = useBulkCreateTimetableEntries({
    mutation: {
      onSuccess: (r) => { invalidateTimetable(); toast({ title: `Generated ${r.created} entries` }); },
      onError: () => toast({ title: "Auto-generate failed", variant: "destructive" }),
    },
  });

  // ── Handlers ──
  function openAddCell(day: number, period: TimetablePeriod | typeof DEFAULT_PERIODS[number]) {
    setCellCtx({ day, period });
    setEditEntry(null);
    setShowEntry(true);
  }

  function openEditEntry(entry: TimetableEntry) {
    setEditEntry(entry);
    setCellCtx(null);
    setShowEntry(true);
  }

  function handleSaveEntry(form: EntryForm) {
    const payload = {
      classId: form.classId || classId,
      subjectId: form.subjectId || null,
      teacherId: form.teacherId || null,
      dayOfWeek: form.dayOfWeek,
      startTime: form.startTime,
      endTime: form.endTime,
      room: form.room || null,
      periodId: form.periodId || null,
      roomId: form.roomId || null,
      notes: form.notes || null,
    };
    if (editEntry) {
      updateMut.mutate({ entryId: editEntry.id, data: payload });
    } else {
      createMut.mutate({ data: payload });
    }
  }

  function handleDeleteEntry(id: string) {
    if (confirm("Remove this timetable entry?")) deleteMut.mutate({ entryId: id });
  }

  function handleApplyAI(entries: any[]) {
    bulkMut.mutate({
      data: {
        classId,
        clearExisting: false,
        entries: entries.map((e) => ({
          classId: e.classId,
          subjectId: e.subjectId,
          teacherId: e.teacherId,
          dayOfWeek: e.dayOfWeek,
          startTime: e.startTime,
          endTime: e.endTime,
          periodId: e.periodId,
        })),
      },
    });
  }

  // ── Print ──
  function printTimetable() {
    const cls = classes.find((c) => c.id === classId);
    const html = buildPrintHTML(activeEntries, displayPeriods, `${cls?.name ?? "Class"} Timetable`, activeDays);
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 500);
  }

  // ── Entry modal initial state ──
  const entryInitial = useMemo(() => {
    if (editEntry) {
      return {
        classId: editEntry.classId,
        subjectId: editEntry.subjectId ?? "",
        teacherId: editEntry.teacherId ?? "",
        dayOfWeek: editEntry.dayOfWeek,
        startTime: editEntry.startTime,
        endTime: editEntry.endTime,
        room: editEntry.room ?? "",
        periodId: editEntry.periodId ?? "",
        roomId: editEntry.roomId ?? "",
        notes: editEntry.notes ?? "",
      };
    }
    return emptyForm(classId || undefined, cellCtx?.day, cellCtx?.period);
  }, [editEntry, cellCtx, classId]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <GripHorizontal className="text-muted-foreground" size={22} />
            Smart Timetable
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Visual weekly schedule management with conflict detection</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {conflictIds.size > 0 && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle size={12} /> {conflictIds.size} Conflict{conflictIds.size > 1 ? "s" : ""}
            </Badge>
          )}
          <Button size="sm" variant="outline" onClick={printTimetable} disabled={!classId} className="gap-1.5">
            <Printer size={14} /> Print
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowAI(true)} disabled={!classId} className="gap-1.5">
            <Sparkles size={14} /> AI Generate
          </Button>
          <Button size="sm" onClick={() => { setEditEntry(null); setCellCtx(null); setShowEntry(true); }} className="gap-1.5">
            <Plus size={14} /> Add Entry
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <TabsList>
            <TabsTrigger value="class" className="gap-1.5"><BookOpen size={14} /> Class View</TabsTrigger>
            <TabsTrigger value="teacher" className="gap-1.5"><Users size={14} /> Teacher View</TabsTrigger>
            <TabsTrigger value="workload" className="gap-1.5"><BarChart3 size={14} /> Workload</TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5"><Settings size={14} /> Settings</TabsTrigger>
          </TabsList>

          {(tab === "class") && (
            <Select value={classId || "__none"} onValueChange={(v) => setClassId(v === "__none" ? "" : v)}>
              <SelectTrigger className="h-8 w-48 text-sm gap-1">
                <SelectValue placeholder="Select class..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">All classes</SelectItem>
                {classes.map((c) => <SelectItem key={c.id} value={c.id}>{(c as any).name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}

          {tab === "teacher" && (
            <Select value={teacherId || "__none"} onValueChange={(v) => setTeacherId(v === "__none" ? "" : v)}>
              <SelectTrigger className="h-8 w-48 text-sm gap-1">
                <SelectValue placeholder="Select teacher..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">All teachers</SelectItem>
                {staffOptions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}

          {(tab === "class" || tab === "teacher") && (
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-xs text-muted-foreground">Days:</span>
              {[5, 6].map((d) => (
                <Button key={d} size="sm" variant={activeDays === d ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs" onClick={() => setActiveDays(d)}>
                  {d === 5 ? "Mon–Fri" : "Mon–Sat"}
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Class View */}
        <TabsContent value="class" className="mt-0">
          {loadingClass ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <Card>
              <CardContent className="p-0">
                {!classId && (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                    <BookOpen size={32} className="opacity-40" />
                    <p className="text-sm">Select a class above to view its timetable</p>
                  </div>
                )}
                {classId && (
                  <TimetableGrid
                    entries={classEntries}
                    periods={displayPeriods}
                    conflictIds={conflictIds}
                    onCellClick={openAddCell}
                    onEdit={openEditEntry}
                    onDelete={handleDeleteEntry}
                    activeDays={activeDays}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Teacher View */}
        <TabsContent value="teacher" className="mt-0">
          {loadingTeacher ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <Card>
              <CardContent className="p-0">
                {!teacherId && (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                    <Users size={32} className="opacity-40" />
                    <p className="text-sm">Select a teacher above to view their timetable</p>
                  </div>
                )}
                {teacherId && (
                  <TimetableGrid
                    entries={teacherEntries}
                    periods={displayPeriods}
                    conflictIds={new Set()}
                    onCellClick={(day, period) => openAddCell(day, period)}
                    onEdit={openEditEntry}
                    onDelete={handleDeleteEntry}
                    activeDays={activeDays}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Workload */}
        <TabsContent value="workload" className="mt-0">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Teacher Workload</CardTitle>
              <CardDescription>Periods assigned per teacher per week.</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingWorkload ? (
                <Skeleton className="h-48 w-full" />
              ) : workload.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No timetable data yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Teacher</TableHead>
                      <TableHead className="text-center">Periods / Week</TableHead>
                      <TableHead>Classes</TableHead>
                      <TableHead>Subjects</TableHead>
                      <TableHead className="text-center">Load</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workload.map((w: TimetableWorkloadEntry) => {
                      const pct = Math.min(100, Math.round((w.periodsPerWeek / 30) * 100));
                      return (
                        <TableRow key={w.teacherId}>
                          <TableCell className="font-medium">{w.teacherName}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant={w.periodsPerWeek > 25 ? "destructive" : w.periodsPerWeek > 18 ? "secondary" : "outline"}>
                              {w.periodsPerWeek}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{w.classNames.join(", ")}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{w.subjectNames.join(", ")}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-muted rounded-full h-1.5">
                                <div
                                  className={`h-1.5 rounded-full ${pct > 80 ? "bg-red-500" : pct > 60 ? "bg-amber-500" : "bg-emerald-500"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs text-muted-foreground w-8 text-right">{pct}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings */}
        <TabsContent value="settings" className="mt-0">
          <SettingsTab />
        </TabsContent>
      </Tabs>

      {/* Entry Modal */}
      {showEntry && (
        <EntryModal
          open={showEntry}
          onClose={() => { setShowEntry(false); setEditEntry(null); setCellCtx(null); }}
          defaultClassId={classId || undefined}
          classes={classes as { id: string; name: string }[]}
          staff={staffOptions}
          subjects={subjects as { id: string; name: string }[]}
          rooms={rooms}
          periods={displayPeriods}
          initial={entryInitial}
          existingEntry={editEntry}
          onSave={handleSaveEntry}
        />
      )}

      {/* AI Generate Modal */}
      {showAI && (
        <AIGenerateModal
          open={showAI}
          onClose={() => setShowAI(false)}
          classId={classId}
          subjects={subjects as { id: string; name: string }[]}
          staff={staffOptions}
          periods={displayPeriods}
          onApply={handleApplyAI}
        />
      )}
    </div>
  );
}

// ─── Print HTML builder ────────────────────────────────────────────────────────

function buildPrintHTML(
  entries: TimetableEntry[],
  periods: (TimetablePeriod | typeof DEFAULT_PERIODS[number])[],
  title: string,
  activeDays: number,
) {
  const days = DAYS.slice(0, activeDays);
  const entryMap = new Map<string, TimetableEntry>();
  for (const e of entries) {
    for (const p of periods) {
      const match = e.periodId ? e.periodId === p.id : e.startTime === p.startTime;
      if (match) entryMap.set(`${e.dayOfWeek}-${p.id}`, e);
    }
  }

  const rows = periods.map((p) => {
    const cells = days.map((d) => {
      const e = entryMap.get(`${d.num}-${p.id}`);
      if (!e) return `<td style="border:1px solid #ddd;padding:6px 8px;min-height:48px;">&nbsp;</td>`;
      return `<td style="border:1px solid #ddd;padding:6px 8px;background:#f0f4ff;">
        <strong style="font-size:11px">${e.subjectName ?? "—"}</strong><br>
        <span style="font-size:10px;color:#555">${e.teacherName ?? ""}</span>
        ${e.roomName ?? e.room ? `<br><span style="font-size:9px;color:#888">${e.roomName ?? e.room}</span>` : ""}
      </td>`;
    }).join("");
    const bg = p.isBreak ? "background:#f5f5f5;color:#888;" : "";
    return `<tr style="${bg}">
      <td style="border:1px solid #ddd;padding:6px 8px;font-size:11px;white-space:nowrap;min-width:90px;">
        <strong>${p.name}</strong><br><span style="font-size:10px;color:#666">${p.startTime}–${p.endTime}</span>
      </td>
      ${cells}
    </tr>`;
  }).join("\n");

  const headerCells = days.map((d) => `<th style="border:1px solid #ddd;padding:8px 12px;background:#1e40af;color:#fff;font-size:12px;">${d.label}</th>`).join("");

  return `<!DOCTYPE html><html><head>
    <title>${title}</title>
    <style>body{font-family:Arial,sans-serif;margin:16px;}table{border-collapse:collapse;width:100%;}@media print{@page{size:landscape;}}</style>
  </head><body>
    <h2 style="margin-bottom:12px;font-size:16px;">${title}</h2>
    <table>
      <thead><tr>
        <th style="border:1px solid #ddd;padding:8px 12px;background:#1e40af;color:#fff;font-size:12px;">Period</th>
        ${headerCells}
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="margin-top:12px;font-size:10px;color:#999;">Printed on ${new Date().toLocaleDateString()}</p>
  </body></html>`;
}
