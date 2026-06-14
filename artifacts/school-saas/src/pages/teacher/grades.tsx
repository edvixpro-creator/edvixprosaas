import { useState } from "react";
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  useGetTeacherClasses,
  getGetTeacherClassesQueryKey,
  useListExams,
  getListExamsQueryKey,
  useGetGradeRoster,
  getGetGradeRosterQueryKey,
  useSaveGrades,
} from "@workspace/api-client-react";
import type { GradeRosterEntry } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Save, Pencil, X, TrendingUp } from "lucide-react";
import { RemarkBadge } from "@/components/remark-badge";

export default function TeacherGradesPage() {
  const { isEnabled } = useModuleVisibility();
  const [classId, setClassId] = useState("");
  const [examId, setExamId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMarks, setEditMarks] = useState("");
  const [localEdits, setLocalEdits] = useState<Record<string, number | null>>({});

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: classes, isLoading: classesLoading } = useGetTeacherClasses({
    query: { queryKey: getGetTeacherClassesQueryKey() },
  });

  const { data: exams, isLoading: examsLoading } = useListExams(
    { classId: classId || undefined },
    { query: { queryKey: getListExamsQueryKey({ classId: classId || undefined }), enabled: !!classId } },
  );

  const { data: roster, isLoading: rosterLoading } = useGetGradeRoster(
    { examId },
    { query: { queryKey: getGetGradeRosterQueryKey({ examId }), enabled: !!examId } },
  );

  const saveGrades = useSaveGrades();
  if (!isEnabled("teacher", "grades")) return <ModuleDisabledPage />;

  const selectedExam = exams?.find((e) => e.id === examId);

  const startEdit = (entry: GradeRosterEntry) => {
    setEditingId(entry.studentId);
    setEditMarks(entry.marks != null ? String(entry.marks) : "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditMarks("");
  };

  const commitEdit = (entry: GradeRosterEntry) => {
    const marks = editMarks.trim() === "" ? null : parseFloat(editMarks);
    if (editMarks.trim() !== "" && (isNaN(marks as number) || (marks as number) < 0)) {
      toast({ title: "Enter a valid number", variant: "destructive" });
      return;
    }
    setLocalEdits((prev) => ({ ...prev, [entry.studentId]: marks as number | null }));
    cancelEdit();
  };

  const handleSaveAll = () => {
    if (!roster || !examId) return;
    const entries = roster.entries.map((e) => ({
      studentId: e.studentId,
      marks: e.studentId in localEdits ? localEdits[e.studentId] : (e.marks ?? null),
    }));
    saveGrades.mutate(
      { data: { examId, entries } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetGradeRosterQueryKey({ examId }) });
          setLocalEdits({});
          toast({ title: "Grades saved." });
        },
        onError: () => toast({ title: "Could not save grades", variant: "destructive" }),
      },
    );
  };

  const hasEdits = Object.keys(localEdits).length > 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Grade Entry</h1>
        <p className="text-muted-foreground">Enter and update student marks by exam</p>
      </div>

      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class</Label>
            {classesLoading ? (
              <Skeleton className="h-9 w-44" />
            ) : (
              <Select value={classId} onValueChange={(v) => { setClassId(v); setExamId(""); setLocalEdits({}); }}>
                <SelectTrigger className="w-44"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Exam</Label>
            {examsLoading && classId ? (
              <Skeleton className="h-9 w-52" />
            ) : (
              <Select value={examId} onValueChange={(v) => { setExamId(v); setLocalEdits({}); }} disabled={!classId}>
                <SelectTrigger className="w-52"><SelectValue placeholder="Select exam" /></SelectTrigger>
                <SelectContent>
                  {exams?.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          {selectedExam && <span className="text-sm text-muted-foreground">Max: <span className="font-semibold text-foreground">{selectedExam.maxMarks}</span></span>}
          {hasEdits && (
            <Button
              className="ml-auto bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1"
              onClick={handleSaveAll}
              disabled={saveGrades.isPending}
            >
              <Save size={13} />{saveGrades.isPending ? "Saving..." : `Save ${Object.keys(localEdits).length} change${Object.keys(localEdits).length !== 1 ? "s" : ""}`}
            </Button>
          )}
        </div>
      </div>

      {/* Class-average sparkline — shown when roster is loaded */}
      {roster && (() => {
        const validMarks = roster.entries
          .map((e) => (e.studentId in localEdits ? localEdits[e.studentId] : e.marks))
          .filter((m): m is number => m != null);
        const max = selectedExam?.maxMarks ?? 100;
        const avg = validMarks.length > 0
          ? Math.round((validMarks.reduce((s, m) => s + m, 0) / validMarks.length) * 10) / 10
          : null;
        const avgPct = avg != null ? Math.round((avg / max) * 100) : null;

        const buckets = [0, 20, 40, 60, 80, 100];
        const bucketCounts = buckets.slice(0, -1).map((lo, i) => {
          const hi = buckets[i + 1];
          return validMarks.filter((m) => {
            const p = (m / max) * 100;
            return i === buckets.length - 2 ? p >= lo && p <= hi : p >= lo && p < hi;
          }).length;
        });
        const maxBucket = Math.max(...bucketCounts, 1);
        const bucketLabels = ["0-20", "21-40", "41-60", "61-80", "81-100"];
        const bucketColors = ["#ef4444", "#f97316", "#f59e0b", "#84cc16", "#22c55e"];

        return (
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-[#1e3a5f]" />
                <h3 className="font-bold text-sm text-foreground">Class Performance Overview</h3>
              </div>
              {avg != null && (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{validMarks.length} / {roster.entries.length} graded</span>
                  <span
                    className="text-sm font-bold px-3 py-1 rounded-full"
                    style={{
                      background: avgPct != null && avgPct >= 80 ? "#dcfce7" : avgPct != null && avgPct >= 60 ? "#fef3c7" : "#fee2e2",
                      color: avgPct != null && avgPct >= 80 ? "#16a34a" : avgPct != null && avgPct >= 60 ? "#d97706" : "#dc2626",
                    }}
                  >
                    Avg: {avg} / {max} ({avgPct}%)
                  </span>
                </div>
              )}
            </div>
            {validMarks.length > 0 ? (
              <div className="flex items-end gap-2 h-16">
                {bucketCounts.map((count, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-foreground">{count > 0 ? count : ""}</span>
                    <div
                      className="w-full rounded-t-sm transition-all"
                      style={{
                        height: `${Math.max((count / maxBucket) * 44, count > 0 ? 4 : 0)}px`,
                        background: bucketColors[i],
                        opacity: count === 0 ? 0.2 : 1,
                      }}
                    />
                    <span className="text-[9px] text-muted-foreground">{bucketLabels[i]}%</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No marks entered yet — start editing rows below</p>
            )}
          </div>
        );
      })()}

      {!examId ? (
        <div className="border rounded-lg py-16 text-center text-muted-foreground bg-white">
          Select a class and exam to enter grades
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
                <TableHead className="text-white font-semibold">Marks</TableHead>
                <TableHead className="text-white font-semibold">Grade</TableHead>
                <TableHead className="text-white font-semibold w-20">Edit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roster.entries.map((entry, idx) => {
                const isEditing = editingId === entry.studentId;
                const displayMarks = entry.studentId in localEdits ? localEdits[entry.studentId] : entry.marks;
                const isDirty = entry.studentId in localEdits;
                return (
                  <TableRow key={entry.studentId} className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} ${isDirty ? "ring-1 ring-inset ring-blue-200" : ""}`}>
                    <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                    <TableCell className="font-medium text-sm">
                      <span className="inline-flex items-center gap-1.5">
                        {entry.studentName}
                        <RemarkBadge studentId={entry.studentId} />
                      </span>
                    </TableCell>
                    <TableCell>
                      {isEditing ? (
                        <Input
                          className="w-20 h-7 text-sm"
                          value={editMarks}
                          onChange={(e) => setEditMarks(e.target.value)}
                          type="number"
                          min={0}
                          max={selectedExam?.maxMarks}
                          autoFocus
                        />
                      ) : (
                        <span className={`text-sm ${isDirty ? "font-semibold text-blue-700" : ""}`}>
                          {displayMarks != null ? `${displayMarks} / ${selectedExam?.maxMarks ?? "-"}` : "-"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.grade ? <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-medium">{entry.grade}</span> : "-"}
                    </TableCell>
                    <TableCell>
                      {isEditing ? (
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" onClick={() => commitEdit(entry)}><Save size={12} /></Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-gray-400" onClick={cancelEdit}><X size={12} /></Button>
                        </div>
                      ) : (
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-gray-500" onClick={() => startEdit(entry)}><Pencil size={12} /></Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {roster.entries.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">No students in this exam</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
