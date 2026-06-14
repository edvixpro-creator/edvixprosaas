import { useEffect, useState, useMemo } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import {
  useListClasses,
  getListClassesQueryKey,
  useGetAttendanceRoster,
  getGetAttendanceRosterQueryKey,
  getAttendanceRoster,
  useSaveAttendance,
  SaveAttendanceInputEntriesItemStatus,
  type SaveAttendanceInputEntriesItem,
} from "@workspace/api-client-react";
import { Save, GraduationCap, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

type Status = SaveAttendanceInputEntriesItem["status"];
const S = SaveAttendanceInputEntriesItemStatus;
const ALL_CLASSES = "__all__";

/* ── Status button config ── */
type StatusOption = {
  value: Status;
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
};

const STATUS_OPTIONS: StatusOption[] = [
  {
    value: S.present,
    label: "Present",
    activeBg: "bg-green-50",
    activeBorder: "border-green-400",
    activeText: "text-green-700",
  },
  {
    value: S.absent,
    label: "Absent",
    activeBg: "bg-red-50",
    activeBorder: "border-red-400",
    activeText: "text-red-700",
  },
  {
    value: S.late,
    label: "Late",
    activeBg: "bg-yellow-50",
    activeBorder: "border-yellow-400",
    activeText: "text-yellow-700",
  },
  {
    value: S.halfday,
    label: "Half Day",
    activeBg: "bg-orange-50",
    activeBorder: "border-orange-400",
    activeText: "text-orange-700",
  },
  {
    value: S.leave,
    label: "Leave",
    activeBg: "bg-sky-50",
    activeBorder: "border-sky-400",
    activeText: "text-sky-700",
  },
  {
    value: S.holiday,
    label: "Holiday",
    activeBg: "bg-purple-50",
    activeBorder: "border-purple-400",
    activeText: "text-purple-700",
  },
];

const STATUS_DOT: Record<string, string> = {
  present: "bg-green-500",
  absent:  "bg-red-500",
  late:    "bg-yellow-400",
  halfday: "bg-orange-400",
  leave:   "bg-sky-500",
  holiday: "bg-purple-500",
  excused: "bg-blue-500",
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

type RosterEntry = {
  studentId: string;
  studentName: string;
  admissionNo: string;
  status: string;
  classId: string;
  className: string;
};

export default function StudentAttendancePage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [classId, setClassId]     = useState("");
  const [date, setDate]           = useState(todayStr);
  const [search, setSearch]       = useState("");
  const [overrides, setOverrides] = useState<Record<string, Status>>({});
  const [notes, setNotes]         = useState<Record<string, string>>({});

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const isAll = classId === ALL_CLASSES;

  /* ── Single-class mode ── */
  const singleQueryKey = getGetAttendanceRosterQueryKey({ classId, date });
  const { data: singleRoster, isLoading: singleLoading } = useGetAttendanceRoster(
    { classId, date },
    { query: { enabled: !!classId && !isAll, queryKey: singleQueryKey } },
  );

  /* ── All-classes mode: parallel queries ── */
  const allClassesResults = useQueries({
    queries: (isAll && classes ? classes : []).map((cls) => ({
      queryKey: getGetAttendanceRosterQueryKey({ classId: cls.id, date }),
      queryFn: () => getAttendanceRoster({ classId: cls.id, date }),
    })),
  });
  const allLoading = isAll && allClassesResults.some(r => r.isLoading);

  /* ── Build flat entries list ── */
  const entries: RosterEntry[] = useMemo(() => {
    if (isAll) {
      return allClassesResults.flatMap((r, i) => {
        const cls = classes?.[i];
        if (!r.data || !cls) return [];
        return r.data.entries.map(e => ({
          ...e,
          classId: cls.id,
          className: cls.name,
        }));
      });
    }
    if (!singleRoster) return [];
    return singleRoster.entries.map(e => ({
      ...e,
      classId,
      className: singleRoster.className,
    }));
  }, [isAll, allClassesResults, singleRoster, classId, classes]);

  /* Stable key that changes when the DB-returned statuses change (e.g. after save + refetch) */
  const entriesKey = entries.map(e => `${e.studentId}:${e.status}`).join("|");

  /* Pre-fill overrides from loaded data — re-runs whenever fetched statuses change */
  useEffect(() => {
    if (!entries.length) return;
    const valid = Object.values(S) as string[];
    setOverrides(prev => {
      const next: Record<string, Status> = {};
      for (const e of entries) {
        /* Keep any unsaved user change; otherwise seed from DB */
        next[e.studentId] = (e.studentId in prev)
          ? prev[e.studentId]
          : (valid.includes(e.status) ? (e.status as Status) : S.present);
      }
      return next;
    });
  // entriesKey captures studentId+status so effect fires when data refreshes after save
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entriesKey]);

  /* Reset when class / date changes */
  useEffect(() => { setOverrides({}); setNotes({}); }, [classId, date]);

  const saveAttendance = useSaveAttendance();

  /* Map of DB-saved status per student (used for dirty detection) */
  const baseStatus = useMemo(() => {
    const m: Record<string, string> = {};
    for (const e of entries) m[e.studentId] = e.status;
    return m;
  }, [entries]);

  /* Filtered + enriched entries */
  const filtered = useMemo(() => {
    const base = entries.map(e => ({
      ...e,
      currentStatus: overrides[e.studentId] ?? S.present,
      currentNote: notes[e.studentId] ?? "",
    }));
    if (!search) return base;
    const q = search.toLowerCase();
    return base.filter(e =>
      e.studentName.toLowerCase().includes(q) ||
      (e.admissionNo ?? "").toLowerCase().includes(q) ||
      e.className.toLowerCase().includes(q),
    );
  }, [entries, overrides, notes, search]);

  /* Summary */
  const summary = useMemo(() => {
    const c: Record<string, number> = {};
    for (const opt of STATUS_OPTIONS) c[opt.value as string] = 0;
    for (const e of filtered) {
      const s = overrides[e.studentId] ?? S.present;
      c[s as string] = (c[s as string] ?? 0) + 1;
    }
    return c;
  }, [filtered, overrides]);

  const pendingCount = Object.entries(overrides).filter(([id, s]) => s !== baseStatus[id]).length;
  const isLoading = isAll ? allLoading : singleLoading;

  const setStatus = (studentId: string, status: Status) =>
    setOverrides(o => ({ ...o, [studentId]: status }));

  const setNote = (studentId: string, note: string) =>
    setNotes(n => ({ ...n, [studentId]: note }));

  const markAll = (status: Status) => {
    const next: Record<string, Status> = {};
    for (const e of filtered) next[e.studentId] = status;
    setOverrides(o => ({ ...o, ...next }));
  };

  const handleSave = async () => {
    if (!classId || !entries.length) return;
    const byClass: Record<string, { studentId: string; status: Status }[]> = {};
    for (const e of entries) {
      if (!byClass[e.classId]) byClass[e.classId] = [];
      byClass[e.classId].push({ studentId: e.studentId, status: overrides[e.studentId] ?? S.present });
    }
    try {
      await Promise.all(
        Object.entries(byClass).map(([cid, saveEntries]) =>
          saveAttendance.mutateAsync({ data: { classId: cid, date, entries: saveEntries } }),
        ),
      );
      if (isAll && classes) {
        await Promise.all(
          classes.map(cls =>
            qc.invalidateQueries({ queryKey: getGetAttendanceRosterQueryKey({ classId: cls.id, date }) }),
          ),
        );
      } else {
        await qc.invalidateQueries({ queryKey: singleQueryKey });
      }
      setOverrides({});
      toast({ title: "Attendance saved", description: `${entries.length} student records updated.` });
    } catch {
      toast({ title: "Could not save attendance", variant: "destructive" });
    }
  };

  const selectedClass = classes?.find(c => c.id === classId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Attendance</h1>
          <p className="text-sm text-gray-500 mt-0.5">Mark daily attendance for students by class</p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <span className="text-xs bg-orange-100 text-orange-700 px-3 py-1.5 rounded-full font-medium border border-orange-200">
              {pendingCount} unsaved change{pendingCount !== 1 ? "s" : ""}
            </span>
          )}
          <Button
            onClick={handleSave}
            disabled={saveAttendance.isPending || !classId || !entries.length}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
          >
            <Save size={15} />
            {saveAttendance.isPending ? "Saving…" : "Save Attendance"}
          </Button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <Label className="text-sm font-medium text-gray-700">Class</Label>
          <Select value={classId} onValueChange={v => setClassId(v)}>
            <SelectTrigger className="mt-1.5 w-52">
              <SelectValue placeholder="Select a class…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CLASSES}>
                <span className="font-medium text-blue-700">All Classes</span>
              </SelectItem>
              {classes?.map(c => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-sm font-medium text-gray-700">Date</Label>
          <Input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="mt-1.5 w-44"
          />
        </div>

        {classId && entries.length > 0 && (
          <div>
            <Label className="text-sm font-medium text-gray-700">
              Bulk Mark {search ? "Filtered" : isAll ? "All Classes" : "All Students"}
            </Label>
            <div className="flex gap-2 mt-1.5 flex-wrap">
              {STATUS_OPTIONS.map(opt => (
                <button
                  key={opt.value as string}
                  onClick={() => markAll(opt.value)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition-all
                    bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50`}
                >
                  All {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Summary cards */}
      {classId && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {STATUS_OPTIONS.map(opt => (
            <div
              key={opt.value as string}
              className={`${opt.activeBg} rounded-2xl p-3 flex flex-col items-center gap-1`}
            >
              <div className={`text-xl font-bold ${opt.activeText}`}>
                {summary[opt.value as string] ?? 0}
              </div>
              <div className="text-xs text-gray-500">{opt.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Class banner */}
      {classId && (isAll ? (
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl px-5 py-4 flex items-center gap-4 text-white">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <GraduationCap size={20} />
          </div>
          <div>
            <div className="font-bold">All Classes</div>
            <div className="text-blue-100 text-sm">
              {classes?.length ?? 0} classes · {entries.length} students total
            </div>
          </div>
          <div className="ml-auto text-right">
            <div className="text-blue-100 text-xs">Attendance Rate</div>
            <div className="text-2xl font-bold">
              {filtered.length > 0
                ? `${Math.round(((summary.present ?? 0) / filtered.length) * 100)}%`
                : "—"}
            </div>
          </div>
        </div>
      ) : selectedClass && (
        <div className="bg-gradient-to-r from-teal-600 to-emerald-600 rounded-2xl px-5 py-4 flex items-center gap-4 text-white">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <GraduationCap size={20} />
          </div>
          <div>
            <div className="font-bold">{selectedClass.name}</div>
            <div className="text-teal-100 text-sm">{entries.length} students enrolled</div>
          </div>
          <div className="ml-auto text-right">
            <div className="text-teal-100 text-xs">Attendance Rate</div>
            <div className="text-2xl font-bold">
              {entries.length > 0
                ? `${Math.round(((summary.present ?? 0) / entries.length) * 100)}%`
                : "—"}
            </div>
          </div>
        </div>
      ))}

      {/* No class selected */}
      {!classId && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm py-20 text-center text-gray-400">
          <GraduationCap size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Select a class and date to take attendance</p>
          <p className="text-sm mt-1">You can select a single class or "All Classes" for bulk marking</p>
        </div>
      )}

      {/* Roster */}
      {classId && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-4 border-b border-gray-100">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder={isAll
                  ? "Search by student, admission no, or class…"
                  : "Search student name or admission no…"}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {isLoading && (
            <div className="py-16 text-center text-gray-400">
              <div className="animate-spin w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full mx-auto mb-3" />
              Loading {isAll ? "all class rosters" : "class roster"}…
            </div>
          )}

          {!isLoading && entries.length === 0 && classId && (
            <div className="py-16 text-center text-gray-400">
              <GraduationCap size={36} className="mx-auto mb-3 opacity-30" />
              No students found for the selected date.
            </div>
          )}

          <div className="divide-y divide-gray-50">
            {filtered.map((entry, i) => {
              const isDirty  = overrides[entry.studentId] !== undefined && overrides[entry.studentId] !== baseStatus[entry.studentId];
              const currentStatus = (overrides[entry.studentId] ?? S.present) as string;
              const activeOpt = STATUS_OPTIONS.find(o => (o.value as string) === currentStatus);
              const initials = entry.studentName
                .split(" ")
                .map((n: string) => n[0])
                .join("")
                .toUpperCase()
                .slice(0, 2);

              return (
                <div
                  key={entry.studentId}
                  className={`flex items-center gap-4 px-5 py-3 transition-colors ${
                    isDirty ? "bg-amber-50/60" : i % 2 === 0 ? "bg-white" : "bg-gray-50/30"
                  } hover:bg-teal-50/20`}
                >
                  {/* Row # */}
                  <div className="w-6 text-xs text-gray-300 font-mono text-right shrink-0">{i + 1}</div>

                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
                    {initials}
                  </div>

                  {/* Name + admission */}
                  <div className="min-w-0 w-44 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-gray-800 text-sm truncate">{entry.studentName}</span>
                      {isDirty && <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />}
                    </div>
                    <div className="text-xs text-gray-400 font-mono">{entry.admissionNo}</div>
                  </div>

                  {/* Class badge in all-classes mode */}
                  {isAll && (
                    <div className="w-24 shrink-0">
                      <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md px-2 py-0.5 font-medium truncate block">
                        {entry.className}
                      </span>
                    </div>
                  )}

                  {/* ── Status pill buttons (matching screenshot) ── */}
                  <div className="flex gap-2 flex-1 flex-wrap">
                    {STATUS_OPTIONS.map(opt => {
                      const active = currentStatus === (opt.value as string);
                      return (
                        <button
                          key={opt.value as string}
                          onClick={() => setStatus(entry.studentId, opt.value)}
                          className={`
                            text-sm font-medium px-4 py-1.5 rounded-xl border-2 transition-all select-none
                            ${active
                              ? `${opt.activeBg} ${opt.activeBorder} ${opt.activeText} font-bold`
                              : "bg-white border-gray-200 text-gray-500 hover:border-gray-300"}
                          `}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Note input */}
                  <div className="w-36 shrink-0">
                    <Input
                      placeholder="Note…"
                      value={notes[entry.studentId] ?? ""}
                      onChange={e => setNote(entry.studentId, e.target.value)}
                      className="text-xs h-8 border-gray-200"
                    />
                  </div>

                  {/* Status dot */}
                  <div className="shrink-0 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${STATUS_DOT[currentStatus] ?? "bg-gray-400"}`} />
                    <span className="text-xs text-gray-400 capitalize w-14">{currentStatus}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {filtered.length > 0 && (
            <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400 flex items-center justify-between">
              <span>
                Showing {filtered.length} of {entries.length} students
                {search ? ` matching "${search}"` : ""}
                {isAll ? ` across ${classes?.length} class${(classes?.length ?? 0) !== 1 ? "es" : ""}` : ""}
              </span>
              {pendingCount > 0 && (
                <button onClick={handleSave} className="text-teal-600 font-medium hover:underline">
                  Save {pendingCount} change{pendingCount !== 1 ? "s" : ""}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
