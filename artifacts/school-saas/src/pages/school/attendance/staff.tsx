import { useState, useMemo } from "react";
import {
  useListDailyStaffAttendance,
  getListDailyStaffAttendanceQueryKey,
  useSaveStaffAttendance,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Save, Users, CheckCircle2, XCircle, Clock, CalendarDays, Search, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type AttStatus = "present" | "absent" | "late" | "halfday" | "leave" | "holiday" | "other";

const STATUS_OPTIONS: { value: AttStatus; label: string; color: string; bg: string }[] = [
  { value:"present",  label:"Present",  color:"text-green-700",  bg:"bg-green-100 border-green-300 ring-green-500" },
  { value:"absent",   label:"Absent",   color:"text-red-700",    bg:"bg-red-100 border-red-300 ring-red-500" },
  { value:"late",     label:"Late",     color:"text-yellow-700", bg:"bg-yellow-100 border-yellow-300 ring-yellow-500" },
  { value:"halfday",  label:"Half Day", color:"text-orange-700", bg:"bg-orange-100 border-orange-300 ring-orange-500" },
  { value:"leave",    label:"Leave",    color:"text-blue-700",   bg:"bg-blue-100 border-blue-300 ring-blue-500" },
  { value:"holiday",  label:"Holiday",  color:"text-purple-700", bg:"bg-purple-100 border-purple-300 ring-purple-500" },
];

const STATUS_DOT: Record<AttStatus, string> = {
  present:"bg-green-500", absent:"bg-red-500", late:"bg-yellow-400",
  halfday:"bg-orange-400", leave:"bg-blue-500", holiday:"bg-purple-500", other:"bg-gray-400",
};

function todayStr() { return new Date().toISOString().slice(0,10); }

export default function StaffAttendancePage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [date, setDate]         = useState(todayStr());
  const [search, setSearch]     = useState("");
  const [filterDept, setFilterDept] = useState("all");
  const [bulk, setBulk]         = useState<AttStatus | "">("");

  /* Local status overrides — key: staffId → status */
  const [overrides, setOverrides] = useState<Record<string, AttStatus>>({});
  const [notes, setNotes]         = useState<Record<string, string>>({});

  const queryKey = getListDailyStaffAttendanceQueryKey({ date });
  const { data: roster, isLoading } = useListDailyStaffAttendance(
    { date },
    { query: { queryKey } },
  );

  const saveMutation = useSaveStaffAttendance();

  /* Merge server data with local overrides */
  const entries = useMemo(() => {
    return (roster ?? []).map(r => ({
      ...r,
      currentStatus: (overrides[r.staffId] ?? r.status ?? "other") as AttStatus,
      currentNote:   notes[r.staffId] ?? r.note ?? "",
    }));
  }, [roster, overrides, notes]);

  /* Unique departments for filter */
  const departments = useMemo(() => {
    const depts = new Set<string>();
    for (const r of roster ?? []) { if (r.department) depts.add(r.department); }
    return Array.from(depts).sort();
  }, [roster]);

  /* Filtered list */
  const filtered = useMemo(() => entries.filter(e => {
    if (filterDept !== "all" && e.department !== filterDept) return false;
    if (search) {
      const name = `${e.firstName} ${e.lastName}`.toLowerCase();
      if (!name.includes(search.toLowerCase()) && !(e.employeeId ?? "").toLowerCase().includes(search.toLowerCase())) return false;
    }
    return true;
  }), [entries, filterDept, search]);

  /* Summary counts */
  const summary = useMemo(() => {
    const c: Record<AttStatus, number> = { present:0, absent:0, late:0, halfday:0, leave:0, holiday:0, other:0 };
    for (const e of entries) c[e.currentStatus]++;
    return c;
  }, [entries]);

  const setStatus = (staffId: string, status: AttStatus) =>
    setOverrides(o => ({ ...o, [staffId]: status }));
  const setNote = (staffId: string, note: string) =>
    setNotes(n => ({ ...n, [staffId]: note }));

  const applyBulk = () => {
    if (!bulk) return;
    const next: Record<string, AttStatus> = {};
    for (const e of filtered) next[e.staffId] = bulk;
    setOverrides(o => ({ ...o, ...next }));
  };

  const handleSave = async () => {
    const toSave = entries.filter(e => overrides[e.staffId]);
    if (toSave.length === 0) { toast({ title:"No changes to save" }); return; }
    let saved = 0;
    for (const e of toSave) {
      try {
        await saveMutation.mutateAsync({
          staffId: e.staffId,
          data: { date, status: e.currentStatus as string, note: e.currentNote || undefined },
        });
        saved++;
      } catch {}
    }
    await qc.invalidateQueries({ queryKey });
    setOverrides({});
    toast({ title: `Attendance saved`, description: `${saved} record${saved !== 1 ? "s" : ""} saved for ${date}` });
  };

  const pendingCount = Object.keys(overrides).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Attendance</h1>
          <p className="text-sm text-gray-500 mt-0.5">Mark daily attendance for all staff members</p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <span className="text-xs bg-orange-100 text-orange-700 px-3 py-1.5 rounded-full font-medium border border-orange-200">
              {pendingCount} unsaved change{pendingCount !== 1 ? "s" : ""}
            </span>
          )}
          <Button onClick={handleSave} disabled={saveMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
            <Save size={15} />
            {saveMutation.isPending ? "Saving…" : "Save Attendance"}
          </Button>
        </div>
      </div>

      {/* Date + Bulk */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <Label className="text-sm font-medium text-gray-700">Date</Label>
          <Input type="date" value={date} onChange={e => { setDate(e.target.value); setOverrides({}); }}
            className="mt-1.5 w-44" />
        </div>
        <div className="flex items-end gap-2">
          <div>
            <Label className="text-sm font-medium text-gray-700">Bulk Mark Filtered</Label>
            <Select value={bulk} onValueChange={v => setBulk(v as AttStatus | "")}>
              <SelectTrigger className="mt-1.5 w-36"><SelectValue placeholder="Select status…" /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(o => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={applyBulk} disabled={!bulk} className="mb-px">Apply</Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-6 gap-3">
        {[
          { label:"Present",  key:"present",  color:"bg-green-500" },
          { label:"Absent",   key:"absent",   color:"bg-red-500" },
          { label:"Late",     key:"late",     color:"bg-yellow-400" },
          { label:"Half Day", key:"halfday",  color:"bg-orange-400" },
          { label:"Leave",    key:"leave",    color:"bg-blue-500" },
          { label:"Holiday",  key:"holiday",  color:"bg-purple-500" },
        ].map(({ label, key, color }) => (
          <div key={key} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center">
            <div className={`w-2 h-2 rounded-full ${color} mx-auto mb-2`} />
            <div className="text-xl font-bold text-gray-800">{summary[key as AttStatus]}</div>
            <div className="text-xs text-gray-500">{label}</div>
          </div>
        ))}
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        {/* Filters */}
        <div className="p-4 border-b border-gray-100 flex gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input placeholder="Search name or employee ID…" value={search}
              onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={filterDept} onValueChange={setFilterDept}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All departments" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Staff rows */}
        <div className="divide-y divide-gray-50">
          {isLoading && (
            <div className="py-16 text-center text-gray-400">
              <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-3" />
              Loading staff roster…
            </div>
          )}
          {!isLoading && filtered.length === 0 && (
            <div className="py-16 text-center text-gray-400">
              <Users size={36} className="mx-auto mb-3 opacity-30" />
              {roster?.length === 0 ? "No active staff found." : "No staff match the current filters."}
            </div>
          )}

          {filtered.map((entry, i) => {
            const isDirty  = !!overrides[entry.staffId];
            const initials = `${entry.firstName[0]}${entry.lastName[0]}`.toUpperCase();
            return (
              <div key={entry.staffId}
                className={`flex items-center gap-4 px-5 py-3.5 ${isDirty ? "bg-amber-50/60" : i%2===0?"bg-white":"bg-gray-50/40"} hover:bg-blue-50/30 transition-colors`}>
                {/* Avatar */}
                {entry.photoUrl ? (
                  <img src={entry.photoUrl} alt={initials}
                    className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-500 to-gray-700 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {initials}
                  </div>
                )}

                {/* Name + dept */}
                <div className="min-w-0 w-48 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-gray-800 text-sm">{entry.firstName} {entry.lastName}</span>
                    {isDirty && <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />}
                  </div>
                  <div className="text-xs text-gray-400 truncate">{entry.department ?? entry.designation ?? "—"}</div>
                  {entry.employeeId && <div className="text-xs text-gray-300 font-mono">{entry.employeeId}</div>}
                </div>

                {/* Status buttons */}
                <div className="flex gap-1.5 flex-wrap flex-1">
                  {STATUS_OPTIONS.map(opt => {
                    const active = entry.currentStatus === opt.value;
                    return (
                      <button key={opt.value} onClick={() => setStatus(entry.staffId, opt.value)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition-all ${
                          active
                            ? `${opt.bg} ring-1 shadow-sm font-semibold ${opt.color}`
                            : "bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50"
                        }`}>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Note */}
                <div className="w-48 shrink-0">
                  <Input placeholder="Note (optional)"
                    value={entry.currentNote}
                    onChange={e => setNote(entry.staffId, e.target.value)}
                    className="text-xs h-8 border-gray-200" />
                </div>

                {/* Current indicator dot */}
                <div className="shrink-0 flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${STATUS_DOT[entry.currentStatus]}`} />
                  <span className="text-xs text-gray-400 capitalize">{entry.currentStatus}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        {filtered.length > 0 && (
          <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400 flex items-center justify-between">
            <span>Showing {filtered.length} of {entries.length} staff</span>
            {pendingCount > 0 && (
              <button onClick={handleSave} className="text-blue-600 font-medium hover:underline">
                Save {pendingCount} change{pendingCount !== 1 ? "s" : ""}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
