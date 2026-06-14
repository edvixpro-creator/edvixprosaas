import { useEffect, useState } from "react";
import { useListClasses } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CalendarDays, Pencil, Plus, Trash2, X, Check,
  Sun, BookOpen, Clock, Loader2,
} from "lucide-react";

interface AcademicSession {
  id: string; schoolId: string; academicYear: string; title: string;
  sessionStart: string; sessionEnd: string; workingDaysPerWeek: number;
  isActive: boolean; notes?: string;
}

interface Vacation {
  id: string; sessionId: string; title: string; startDate: string; endDate: string;
}

interface CurriculumMap { id: string; classId: string; subjectId?: string; subjectName?: string; totalPeriods: number; }

const API = (path: string) => fetch(path).then(r => r.json());

function daysBetween(a: string, b: string) {
  return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1);
}

function vacationWorkingDays(vacations: Vacation[], daysPerWeek: number) {
  return vacations.reduce((total, v) => {
    const start = new Date(v.startDate);
    const end = new Date(v.endDate);
    let count = 0;
    const cur = new Date(start);
    while (cur <= end) {
      const dow = cur.getDay(); // 0=Sun, 6=Sat
      if (daysPerWeek >= 6) {
        if (dow !== 0) count++; // 6-day: Mon-Sat
      } else {
        if (dow !== 0 && dow !== 6) count++; // 5-day: Mon-Fri
      }
      cur.setDate(cur.getDate() + 1);
    }
    return total + count;
  }, 0);
}

function totalWorkingDays(session: AcademicSession, vacations: Vacation[]) {
  const start = new Date(session.sessionStart);
  const end = new Date(session.sessionEnd);
  let total = 0;
  const cur = new Date(start);
  while (cur <= end) {
    const dow = cur.getDay();
    if (session.workingDaysPerWeek >= 6) {
      if (dow !== 0) total++;
    } else {
      if (dow !== 0 && dow !== 6) total++;
    }
    cur.setDate(cur.getDate() + 1);
  }
  const vacDays = vacationWorkingDays(vacations, session.workingDaysPerWeek);
  return Math.max(0, total - vacDays);
}

const EMPTY_SESSION = {
  academicYear: new Date().getFullYear().toString(),
  title: "Academic Session",
  sessionStart: `${new Date().getFullYear()}-01-01`,
  sessionEnd: `${new Date().getFullYear()}-12-31`,
  workingDaysPerWeek: 6,
  notes: "",
};

export default function SessionTermsPage() {
  const { data: classes = [] } = useListClasses();
  const [session, setSession] = useState<AcademicSession | null>(null);
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [maps, setMaps] = useState<CurriculumMap[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_SESSION });
  const [selectedClass, setSelectedClass] = useState("");

  // Vacation add form
  const [addVac, setAddVac] = useState(false);
  const [vacForm, setVacForm] = useState({ title: "", startDate: "", endDate: "" });
  const [vacSaving, setVacSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      API("/api/curriculum/sessions"),
      API("/api/curriculum/maps"),
    ]).then(([sess, mps]) => {
      const s = Array.isArray(sess) ? sess[0] ?? null : null;
      setSession(s);
      if (s) {
        API(`/api/curriculum/sessions/${s.id}/vacations`).then(v => setVacations(Array.isArray(v) ? v : []));
        if (form.academicYear === EMPTY_SESSION.academicYear) setForm({ ...EMPTY_SESSION, ...s });
      }
      setMaps(Array.isArray(mps) ? mps : []);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const saveSession = async () => {
    setSaving(true);
    try {
      const method = session ? "PATCH" : "POST";
      const url = session ? `/api/curriculum/sessions/${session.id}` : "/api/curriculum/sessions";
      const res = await fetch(url, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const data = await res.json();
      setSession(data);
      setEditing(false);
      API(`/api/curriculum/sessions/${data.id}/vacations`).then(v => setVacations(Array.isArray(v) ? v : []));
    } finally { setSaving(false); }
  };

  const deleteVacation = async (id: string) => {
    await fetch(`/api/curriculum/vacations/${id}`, { method: "DELETE" });
    setVacations(prev => prev.filter(v => v.id !== id));
  };

  const addVacation = async () => {
    if (!session || !vacForm.title || !vacForm.startDate || !vacForm.endDate) return;
    setVacSaving(true);
    try {
      const res = await fetch(`/api/curriculum/sessions/${session.id}/vacations`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(vacForm),
      });
      const data = await res.json();
      setVacations(prev => [...prev, data]);
      setVacForm({ title: "", startDate: "", endDate: "" });
      setAddVac(false);
    } finally { setVacSaving(false); }
  };

  const workDays = session ? totalWorkingDays(session, vacations) : 0;
  const workWeeks = session ? +(workDays / session.workingDaysPerWeek).toFixed(2) : 0;
  const calendarDays = session ? daysBetween(session.sessionStart, session.sessionEnd) : 0;

  // Group by subject for the selected class
  const subjectBreakdown = (() => {
    if (!selectedClass || !session) return null;
    const classMaps = maps.filter(m => m.classId === selectedClass);
    const bySubject: Record<string, { name: string; periods: number }> = {};
    for (const m of classMaps) {
      const key = m.subjectId || m.subjectName || "Unknown";
      if (!bySubject[key]) bySubject[key] = { name: m.subjectName || "Unknown", periods: 0 };
      bySubject[key].periods += m.totalPeriods ?? 0;
    }
    return Object.values(bySubject).map(s => ({
      name: s.name,
      perWeek: workWeeks > 0 ? +(s.periods / workWeeks).toFixed(1) : 0,
    }));
  })();

  if (loading) return (
    <div className="p-6 space-y-4">
      {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
    </div>
  );

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Session & Term Management</h2>
          <p className="text-sm text-gray-500 mt-0.5">Configure academic year, working schedule, and vacations</p>
        </div>
        {!editing && (
          <Button size="sm" variant="outline" onClick={() => { setForm(session ? { ...session, notes: session.notes ?? "" } : { ...EMPTY_SESSION }); setEditing(true); }}
            className="gap-1.5">
            <Pencil size={13} /> {session ? "Edit" : "Setup Session"}
          </Button>
        )}
      </div>

      {/* Edit form */}
      {editing && (
        <Card className="border-indigo-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-indigo-700">
              {session ? "Edit Academic Session" : "Setup Academic Session"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <Label className="text-xs">Academic Year</Label>
                <Input value={form.academicYear} onChange={e => setForm(p => ({ ...p, academicYear: e.target.value }))} className="mt-1 h-8 text-sm" placeholder="2026" />
              </div>
              <div>
                <Label className="text-xs">Session Title</Label>
                <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} className="mt-1 h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Working Days / Week</Label>
                <Select value={String(form.workingDaysPerWeek)} onValueChange={v => setForm(p => ({ ...p, workingDaysPerWeek: parseInt(v) }))}>
                  <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[5, 6].map(n => <SelectItem key={n} value={String(n)}>{n} days ({n === 5 ? "Mon–Fri" : "Mon–Sat"})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Session Start</Label>
                <Input type="date" value={form.sessionStart} onChange={e => setForm(p => ({ ...p, sessionStart: e.target.value }))} className="mt-1 h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Session End</Label>
                <Input type="date" value={form.sessionEnd} onChange={e => setForm(p => ({ ...p, sessionEnd: e.target.value }))} className="mt-1 h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Notes</Label>
                <Input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="mt-1 h-8 text-sm" placeholder="Optional notes" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button size="sm" onClick={saveSession} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5">
                {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                {saving ? "Saving…" : "Save Session"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)}><X size={13} /></Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!session && !editing && (
        <div className="text-center py-16">
          <CalendarDays size={48} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No academic session configured yet</p>
          <Button size="sm" className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => { setForm({ ...EMPTY_SESSION }); setEditing(true); }}>
            Setup Academic Session
          </Button>
        </div>
      )}

      {session && (
        <>
          {/* 4-card grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Academic Session */}
            <Card className="border-0 shadow-sm overflow-hidden">
              <div className="bg-indigo-600 px-4 py-2.5">
                <p className="text-sm font-semibold text-white">{session.title} — {session.academicYear}</p>
              </div>
              <CardContent className="pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Session Start:</span>
                  <span className="font-semibold text-gray-900">{session.sessionStart}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Session End:</span>
                  <span className="font-semibold text-gray-900">{session.sessionEnd}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Working Days per Week:</span>
                  <span className="font-semibold text-gray-900">{session.workingDaysPerWeek}</span>
                </div>
                <div className="pt-2 border-t mt-2">
                  <p className="text-sm font-semibold text-indigo-700 text-center">
                    You have <span className="font-bold">{calendarDays}</span> number of days in whole Academic Session
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Vacations */}
            <Card className="border-0 shadow-sm overflow-hidden">
              <div className="bg-indigo-600 px-4 py-2.5 flex items-center justify-between">
                <p className="text-sm font-semibold text-white">Vacations</p>
                <button
                  onClick={() => setAddVac(v => !v)}
                  className="text-white/80 hover:text-white transition-colors"
                  title="Add vacation"
                >
                  <Plus size={16} />
                </button>
              </div>
              <CardContent className="pt-3 space-y-1.5 min-h-[120px]">
                {/* Add vacation form */}
                {addVac && (
                  <div className="mb-3 p-3 bg-indigo-50 rounded-lg space-y-2 border border-indigo-100">
                    <Input placeholder="Vacation title (e.g. Summer Vacations)" value={vacForm.title}
                      onChange={e => setVacForm(p => ({ ...p, title: e.target.value }))}
                      className="h-7 text-xs" />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <Label className="text-[10px] text-gray-500">From</Label>
                        <Input type="date" value={vacForm.startDate} onChange={e => setVacForm(p => ({ ...p, startDate: e.target.value }))} className="h-7 text-xs mt-0.5" />
                      </div>
                      <div className="flex-1">
                        <Label className="text-[10px] text-gray-500">To</Label>
                        <Input type="date" value={vacForm.endDate} onChange={e => setVacForm(p => ({ ...p, endDate: e.target.value }))} className="h-7 text-xs mt-0.5" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={addVacation} disabled={vacSaving} className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white">
                        {vacSaving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} Add
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAddVac(false)}><X size={11} /></Button>
                    </div>
                  </div>
                )}
                {vacations.length === 0 && !addVac && (
                  <div className="flex items-center justify-center h-20">
                    <div className="text-center">
                      <Sun size={24} className="text-gray-300 mx-auto mb-1" />
                      <p className="text-xs text-gray-400">No vacations added yet</p>
                    </div>
                  </div>
                )}
                {vacations.map(v => (
                  <div key={v.id} className="flex items-start justify-between group">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{v.title}</p>
                      <p className="text-xs text-gray-500">From {v.startDate} To {v.endDate}</p>
                    </div>
                    <button onClick={() => deleteVacation(v.id)}
                      className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all mt-0.5 shrink-0">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Session Summary */}
            <Card className="border-0 shadow-sm overflow-hidden">
              <div className="bg-indigo-600 px-4 py-2.5">
                <p className="text-sm font-semibold text-white">Session Summary</p>
              </div>
              <CardContent className="pt-4 flex flex-col items-center justify-center gap-3 min-h-[100px]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-100 flex items-center justify-center">
                    <CalendarDays size={18} className="text-indigo-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Working Days</p>
                    <p className="text-sm text-gray-700">
                      Now you have: <span className="font-bold text-gray-900">{workDays}</span> working days
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center">
                    <Clock size={18} className="text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Working Weeks</p>
                    <p className="text-sm text-gray-700">
                      And you have: <span className="font-bold text-gray-900">{workWeeks}</span> working weeks
                    </p>
                  </div>
                </div>
                {vacations.length > 0 && (
                  <p className="text-xs text-gray-400 text-center">
                    ({vacationWorkingDays(vacations, session.workingDaysPerWeek)} vacation working days excluded)
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Per week lesson plans */}
            <Card className="border-0 shadow-sm overflow-hidden">
              <div className="bg-indigo-600 px-4 py-2.5">
                <p className="text-sm font-semibold text-white">Per week no. of lesson plans</p>
              </div>
              <CardContent className="pt-4 space-y-3">
                <div>
                  <Label className="text-xs text-gray-500">Select class</Label>
                  <Select value={selectedClass || "__none"} onValueChange={v => setSelectedClass(v === "__none" ? "" : v)}>
                    <SelectTrigger className="mt-1.5 h-9 text-sm">
                      <SelectValue placeholder="Select Class" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Select Class</SelectItem>
                      {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {selectedClass && subjectBreakdown !== null && subjectBreakdown.length > 0 && (
                  <div className="mt-3">
                    <div className="grid grid-cols-3 gap-x-4 gap-y-3">
                      {subjectBreakdown.map(s => (
                        <div key={s.name} className="text-center">
                          <p className="text-xs font-medium text-gray-700 leading-tight">{s.name}</p>
                          <p className="text-lg font-bold text-indigo-700 mt-0.5">{s.perWeek}</p>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-gray-400 text-center mt-3">
                      periods per week = total curriculum periods ÷ {workWeeks} working weeks
                    </p>
                  </div>
                )}

                {selectedClass && subjectBreakdown !== null && subjectBreakdown.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-4">
                    No curriculum maps found for this class. Add curriculum maps first.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Terms list (from existing terms table) */}
          <TermsList />
        </>
      )}
    </div>
  );
}

function fmtDate(raw: string | null | undefined) {
  if (!raw) return "";
  const d = new Date(raw);
  return isNaN(d.getTime()) ? raw : d.toISOString().slice(0, 10);
}

function termProgress(
  startDate: string | null,
  endDate: string | null,
  attendanceDays?: number,
) {
  if (!startDate || !endDate) return null;
  const start = new Date(fmtDate(startDate)).getTime();
  const end   = new Date(fmtDate(endDate)).getTime();
  const now   = Date.now();
  const calTotal = Math.max(1, Math.round((end - start) / 86400000) + 1);
  const status: "upcoming" | "active" | "completed" =
    now < start ? "upcoming" : now > end ? "completed" : "active";

  // If attendance data is available use it; fall back to calendar days
  const hasAtt = attendanceDays !== undefined;
  const elapsed = hasAtt ? attendanceDays! : Math.min(calTotal, Math.max(0, Math.round((now - start) / 86400000) + 1));
  const total   = calTotal;
  const pct     = Math.min(100, Math.round((elapsed / total) * 100));
  return { total, elapsed, pct, status, hasAtt };
}

type TermForm = { name: string; academicYear: string; startDate: string; endDate: string; isCurrent: boolean; };
const EMPTY_TERM: TermForm = { name: "", academicYear: new Date().getFullYear().toString(), startDate: "", endDate: "", isCurrent: false };

function TermsList() {
  const [terms, setTerms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<TermForm>({ ...EMPTY_TERM });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<TermForm>({ ...EMPTY_TERM });
  const [editSaving, setEditSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [attDays, setAttDays] = useState<Record<string, number>>({});

  const fetchAttDays = async (loadedTerms: any[]) => {
    const results: Record<string, number> = {};
    await Promise.all(
      loadedTerms
        .filter(t => t.startDate && t.endDate)
        .map(async t => {
          const start = fmtDate(t.startDate);
          const end   = fmtDate(t.endDate);
          const r = await fetch(`/api/curriculum/attendance-days?startDate=${start}&endDate=${end}`);
          if (r.ok) { const d = await r.json(); results[t.id] = d.days ?? 0; }
        })
    );
    setAttDays(results);
  };

  const load = () => {
    setLoading(true);
    fetch("/api/terms")
      .then(r => r.json())
      .then(d => {
        const list = Array.isArray(d) ? d : [];
        setTerms(list);
        fetchAttDays(list);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const addTerm = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/terms", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      if (res.ok) { load(); setAdding(false); setForm({ ...EMPTY_TERM }); }
    } finally { setSaving(false); }
  };

  const startEdit = (t: any) => {
    setEditingId(t.id);
    setEditForm({ name: t.name, academicYear: t.academicYear || "", startDate: t.startDate || "", endDate: t.endDate || "", isCurrent: !!t.isCurrent });
  };

  const saveTerm = async () => {
    if (!editingId) return;
    setEditSaving(true);
    try {
      const res = await fetch(`/api/terms/${editingId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editForm),
      });
      if (res.ok) {
        const updated = await res.json();
        setTerms(prev => prev.map(t => t.id === editingId ? updated : t));
        setEditingId(null);
      }
    } finally { setEditSaving(false); }
  };

  const deleteTerm = async (id: string) => {
    setDeleting(id);
    await fetch(`/api/terms/${id}`, { method: "DELETE" });
    setTerms(prev => prev.filter(t => t.id !== id));
    setDeleting(null);
  };

  const TermRowForm = ({ f, setF }: { f: TermForm; setF: (fn: (p: TermForm) => TermForm) => void }) => (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      <div>
        <Label className="text-xs">Term Name</Label>
        <Input value={f.name} onChange={e => setF(p => ({ ...p, name: e.target.value }))} className="mt-1 h-7 text-sm" placeholder="e.g. Term 1" />
      </div>
      <div>
        <Label className="text-xs">Academic Year</Label>
        <Input value={f.academicYear} onChange={e => setF(p => ({ ...p, academicYear: e.target.value }))} className="mt-1 h-7 text-sm" />
      </div>
      <div className="flex items-end">
        <label className="flex items-center gap-2 text-xs cursor-pointer pb-1">
          <input type="checkbox" checked={f.isCurrent} onChange={e => setF(p => ({ ...p, isCurrent: e.target.checked }))} />
          Mark as Current
        </label>
      </div>
      <div>
        <Label className="text-xs">Start Date</Label>
        <Input type="date" value={f.startDate} onChange={e => setF(p => ({ ...p, startDate: e.target.value }))} className="mt-1 h-7 text-sm" />
      </div>
      <div>
        <Label className="text-xs">End Date</Label>
        <Input type="date" value={f.endDate} onChange={e => setF(p => ({ ...p, endDate: e.target.value }))} className="mt-1 h-7 text-sm" />
      </div>
    </div>
  );

  return (
    <Card className="border-0 shadow-sm overflow-hidden">
      <div className="bg-indigo-600 px-4 py-2.5 flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Academic Terms</p>
        <button onClick={() => { setAdding(v => !v); setEditingId(null); }} className="text-white/80 hover:text-white transition-colors"><Plus size={16} /></button>
      </div>
      <CardContent className="pt-4">
        {adding && (
          <div className="mb-4 p-3 bg-indigo-50 rounded-lg border border-indigo-100 space-y-3">
            <TermRowForm f={form} setF={setForm} />
            <div className="flex gap-2">
              <Button size="sm" onClick={addTerm} disabled={saving} className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1">
                {saving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} Add Term
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAdding(false)}><X size={11} /></Button>
            </div>
          </div>
        )}

        {loading ? <Skeleton className="h-16 w-full" /> : terms.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-6">No terms yet. Click + to add a term.</p>
        ) : (
          <div className="divide-y">
            {terms.map(t => (
              <div key={t.id}>
                {editingId === t.id ? (
                  <div className="py-3 px-2 bg-indigo-50 rounded-lg border border-indigo-100 space-y-3 my-1">
                    <TermRowForm f={editForm} setF={setEditForm} />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveTerm} disabled={editSaving} className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1">
                        {editSaving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} Save
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingId(null)}><X size={11} /></Button>
                    </div>
                  </div>
                ) : (
                  <div className="py-3 group">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${t.isCurrent ? "bg-green-500" : "bg-gray-300"}`} />
                        <div>
                          <p className="text-sm font-medium text-gray-900 leading-tight">
                            {t.name}
                            {t.isCurrent && <span className="ml-2 text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-semibold">Current</span>}
                          </p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {t.academicYear}{t.startDate && t.endDate ? ` · ${fmtDate(t.startDate)} → ${fmtDate(t.endDate)}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all shrink-0">
                        <button onClick={() => { startEdit(t); setAdding(false); }}
                          className="p-1 text-gray-400 hover:text-indigo-600 rounded">
                          <Pencil size={13} />
                        </button>
                        <button onClick={() => deleteTerm(t.id)} disabled={deleting === t.id}
                          className="p-1 text-gray-400 hover:text-red-500 rounded">
                          {deleting === t.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                        </button>
                      </div>
                    </div>

                    {/* Day completion tracker */}
                    {(() => {
                      const att = attDays[t.id];
                      const p = termProgress(t.startDate, t.endDate, att);
                      if (!p) return null;
                      const barColor =
                        p.status === "completed" ? "bg-gray-400" :
                        p.status === "upcoming"  ? "bg-indigo-200" :
                        p.pct >= 75 ? "bg-amber-400" : "bg-indigo-500";
                      const label =
                        p.status === "upcoming"
                          ? `Starts ${fmtDate(t.startDate)}`
                          : p.hasAtt
                          ? `${p.elapsed} school days held of ${p.total} total days`
                          : p.status === "completed"
                          ? "Completed"
                          : `${p.elapsed} of ${p.total} days`;
                      return (
                        <div className="mt-2 ml-5">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] text-gray-400 flex items-center gap-1">
                              {p.hasAtt && (
                                <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 mr-0.5" title="Based on attendance records" />
                              )}
                              {label}
                            </span>
                            <span className={`text-[10px] font-semibold ${
                              p.status === "completed" ? "text-gray-500" :
                              p.status === "upcoming"  ? "text-indigo-400" :
                              p.pct >= 75 ? "text-amber-600" : "text-indigo-600"
                            }`}>{p.status === "upcoming" ? "" : `${p.pct}%`}</span>
                          </div>
                          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${barColor}`}
                              style={{ width: `${p.status === "upcoming" ? 0 : p.pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
