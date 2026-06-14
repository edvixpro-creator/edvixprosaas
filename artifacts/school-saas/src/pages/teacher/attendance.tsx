import { useState, useMemo } from "react";
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  useGetTeacherClasses,
  getGetTeacherClassesQueryKey,
  useGetAttendanceRoster,
  getGetAttendanceRosterQueryKey,
  useSaveAttendance,
} from "@workspace/api-client-react";
import type { SaveAttendanceInputEntriesItemStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { Save, CheckCircle, XCircle, UserCheck, UserX } from "lucide-react";
import { RemarkBadge } from "@/components/remark-badge";

const STATUS_OPTIONS: { value: SaveAttendanceInputEntriesItemStatus; label: string; color: string }[] = [
  { value: "present", label: "Present", color: "bg-green-100 text-green-700" },
  { value: "absent", label: "Absent", color: "bg-red-100 text-red-700" },
  { value: "late", label: "Late", color: "bg-yellow-100 text-yellow-700" },
  { value: "excused", label: "Excused", color: "bg-blue-100 text-blue-700" },
];

function StatusBadge({ status }: { status: string }) {
  const opt = STATUS_OPTIONS.find((s) => s.value === status);
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${opt?.color ?? "bg-gray-100 text-gray-600"}`}>
      {opt?.label ?? status}
    </span>
  );
}

export default function TeacherAttendancePage() {
  const { isEnabled } = useModuleVisibility();
  const today = new Date().toISOString().slice(0, 10);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(today);
  const [statuses, setStatuses] = useState<Record<string, SaveAttendanceInputEntriesItemStatus>>({});
  const [saved, setSaved] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: classes, isLoading: classesLoading } = useGetTeacherClasses({
    query: { queryKey: getGetTeacherClassesQueryKey() },
  });

  const enabled = !!classId && !!date;
  const { data: roster, isLoading: rosterLoading } = useGetAttendanceRoster(
    { classId, date },
    { query: { enabled, queryKey: getGetAttendanceRosterQueryKey({ classId, date }) } },
  );

  const saveAttendance = useSaveAttendance();

  const localStatuses = useMemo(() => {
    if (!roster) return statuses;
    const merged: Record<string, SaveAttendanceInputEntriesItemStatus> = {};
    for (const e of roster.entries) {
      merged[e.studentId] = (statuses[e.studentId] ?? e.status) as SaveAttendanceInputEntriesItemStatus;
    }
    return merged;
  }, [roster, statuses]);
  if (!isEnabled("teacher", "attendance")) return <ModuleDisabledPage />;

  const setStatus = (studentId: string, status: SaveAttendanceInputEntriesItemStatus) => {
    setSaved(false);
    setStatuses((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAll = (status: SaveAttendanceInputEntriesItemStatus) => {
    if (!roster) return;
    const next: Record<string, SaveAttendanceInputEntriesItemStatus> = {};
    for (const e of roster.entries) next[e.studentId] = status;
    setStatuses(next);
    setSaved(false);
  };

  const handleSave = () => {
    if (!roster || !classId) return;
    const entries = roster.entries.map((e) => ({
      studentId: e.studentId,
      status: localStatuses[e.studentId] ?? "present",
    }));
    saveAttendance.mutate(
      { data: { classId, date, entries } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAttendanceRosterQueryKey({ classId, date }) });
          toast({ title: "Attendance saved." });
          setSaved(true);
        },
        onError: () => toast({ title: "Could not save attendance", variant: "destructive" }),
      },
    );
  };

  const presentCount = roster ? roster.entries.filter((e) => localStatuses[e.studentId] === "present").length : 0;
  const absentCount = roster ? roster.entries.filter((e) => localStatuses[e.studentId] === "absent").length : 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Mark Attendance</h1>
        <p className="text-muted-foreground">Record student attendance for your classes</p>
      </div>

      {/* Filters */}
      <div className="bg-white border rounded-lg p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class</Label>
            {classesLoading ? (
              <Skeleton className="h-9 w-48" />
            ) : (
              <Select value={classId} onValueChange={(v) => { setClassId(v); setStatuses({}); setSaved(false); }}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Date</Label>
            <input
              type="date"
              value={date}
              onChange={(e) => { setDate(e.target.value); setStatuses({}); setSaved(false); }}
              className="border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        {roster && (() => {
          const total = roster.entries.length;
          const lateCount = roster.entries.filter((e) => localStatuses[e.studentId] === "late").length;
          const excusedCount = roster.entries.filter((e) => localStatuses[e.studentId] === "excused").length;
          const presentPct = total > 0 ? Math.round((presentCount / total) * 100) : 0;
          return (
            <div className="pt-2 space-y-3 border-t">
              {/* Live summary bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-muted-foreground">{roster.className} · {new Date(date).toLocaleDateString()}</span>
                  <span className={`font-bold ${presentPct >= 80 ? "text-green-600" : presentPct >= 60 ? "text-amber-600" : "text-red-600"}`}>
                    {presentPct}% present
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-gray-100 overflow-hidden flex">
                  {presentCount > 0 && (
                    <div className="h-full bg-green-500 transition-all" style={{ width: `${(presentCount / total) * 100}%` }} />
                  )}
                  {lateCount > 0 && (
                    <div className="h-full bg-amber-400 transition-all" style={{ width: `${(lateCount / total) * 100}%` }} />
                  )}
                  {excusedCount > 0 && (
                    <div className="h-full bg-blue-400 transition-all" style={{ width: `${(excusedCount / total) * 100}%` }} />
                  )}
                  {absentCount > 0 && (
                    <div className="h-full bg-red-500 transition-all" style={{ width: `${(absentCount / total) * 100}%` }} />
                  )}
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="flex items-center gap-1 text-green-600 font-medium">
                    <UserCheck size={12} /> {presentCount} present
                  </span>
                  <span className="flex items-center gap-1 text-red-600 font-medium">
                    <UserX size={12} /> {absentCount} absent
                  </span>
                  {lateCount > 0 && <span className="text-amber-600 font-medium">{lateCount} late</span>}
                  {excusedCount > 0 && <span className="text-blue-600 font-medium">{excusedCount} excused</span>}
                  <span className="text-muted-foreground ml-auto">{total} total</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => markAll("present")}>
                  <CheckCircle size={13} className="mr-1 text-green-600" /> All Present
                </Button>
                <Button variant="outline" size="sm" onClick={() => markAll("absent")}>
                  <XCircle size={13} className="mr-1 text-red-600" /> All Absent
                </Button>
                <Button
                  size="sm"
                  className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1"
                  onClick={handleSave}
                  disabled={saveAttendance.isPending}
                >
                  <Save size={13} />
                  {saveAttendance.isPending ? "Saving..." : saved ? "Saved ✓" : "Save Attendance"}
                </Button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Roster table */}
      {!classId ? (
        <div className="border rounded-lg py-16 text-center text-muted-foreground bg-white">
          Select a class to mark attendance
        </div>
      ) : rosterLoading ? (
        <Skeleton className="h-64 rounded-lg" />
      ) : roster ? (
        <div className="border rounded-lg overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                <TableHead className="text-white font-semibold w-10">Sr.</TableHead>
                <TableHead className="text-white font-semibold">Student</TableHead>
                <TableHead className="text-white font-semibold">Admission No</TableHead>
                <TableHead className="text-white font-semibold">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roster.entries.map((entry, idx) => (
                <TableRow key={entry.studentId} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                  <TableCell className="font-medium text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      {entry.studentName}
                      <RemarkBadge studentId={entry.studentId} />
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{entry.admissionNo}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setStatus(entry.studentId, opt.value)}
                          className={`px-2 py-0.5 rounded-full text-xs font-medium transition-all border ${
                            localStatuses[entry.studentId] === opt.value
                              ? `${opt.color} border-current`
                              : "bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-400"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {roster.entries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-10 text-muted-foreground">
                    No students in this class
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
