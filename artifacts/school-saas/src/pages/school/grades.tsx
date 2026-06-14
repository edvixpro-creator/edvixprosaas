import { useEffect, useState } from "react";
import {
  useListExams,
  getListExamsQueryKey,
  useGetGradeRoster,
  getGetGradeRosterQueryKey,
  useSaveGrades,
  type SaveGradesInputEntriesItem,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function GradesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [examId, setExamId] = useState<string>("");
  const [marks, setMarks] = useState<Record<string, string>>({});

  const { data: exams } = useListExams({}, { query: { queryKey: getListExamsQueryKey() } });

  const { data: roster, isLoading: rosterLoading } = useGetGradeRoster(
    { examId },
    { query: { enabled: !!examId, queryKey: getGetGradeRosterQueryKey({ examId }) } },
  );

  useEffect(() => {
    if (roster) {
      const next: Record<string, string> = {};
      for (const e of roster.entries) next[e.studentId] = e.marks != null ? String(e.marks) : "";
      setMarks(next);
    }
  }, [roster]);

  const saveGrades = useSaveGrades();

  const handleSave = () => {
    if (!examId || !roster) return;
    const entries: SaveGradesInputEntriesItem[] = roster.entries.map((e) => {
      const raw = marks[e.studentId];
      const parsed = raw === "" || raw == null ? null : Number(raw);
      return { studentId: e.studentId, marks: parsed != null && Number.isNaN(parsed) ? null : parsed };
    });
    saveGrades.mutate(
      { data: { examId, entries } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetGradeRosterQueryKey({ examId }) });
          toast({ title: "Grades saved", description: `${entries.length} student records updated.` });
        },
        onError: () => {
          toast({ title: "Could not save grades", variant: "destructive" });
        },
      },
    );
  };

  const maxMarks = roster?.exam.maxMarks;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Grade Entry</h1>
        {roster && roster.entries.length > 0 && (
          <Button onClick={handleSave} disabled={saveGrades.isPending}>
            {saveGrades.isPending ? "Saving..." : "Save grades"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label>Exam</Label>
          <Select value={examId} onValueChange={setExamId}>
            <SelectTrigger className="w-72">
              <SelectValue placeholder="Select an exam" />
            </SelectTrigger>
            <SelectContent>
              {exams?.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name}
                  {e.className ? ` — ${e.className}` : ""}
                  {e.subjectName ? ` (${e.subjectName})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {maxMarks != null && (
          <Badge variant="secondary" className="mb-1.5">
            Max marks: {maxMarks}
          </Badge>
        )}
      </div>

      {!examId ? (
        <div className="rounded-md border bg-card py-12 text-center text-muted-foreground">
          Select an exam to enter grades.
        </div>
      ) : rosterLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead className="w-40">Marks</TableHead>
                <TableHead className="w-24">Grade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roster?.entries.map((e) => (
                <TableRow key={e.studentId}>
                  <TableCell className="font-medium">{e.studentName}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      max={maxMarks}
                      value={marks[e.studentId] ?? ""}
                      onChange={(ev) => setMarks((m) => ({ ...m, [e.studentId]: ev.target.value }))}
                      placeholder="—"
                      className="w-28"
                    />
                  </TableCell>
                  <TableCell>{e.grade ?? "-"}</TableCell>
                </TableRow>
              ))}
              {(!roster || roster.entries.length === 0) && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                    No students to grade for this exam.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
