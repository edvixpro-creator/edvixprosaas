import { useEffect, useState } from "react";
import {
  useListClasses,
  getListClassesQueryKey,
  useGetAttendanceRoster,
  getGetAttendanceRosterQueryKey,
  useSaveAttendance,
  SaveAttendanceInputEntriesItemStatus,
  type SaveAttendanceInputEntriesItem,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

type Status = SaveAttendanceInputEntriesItem["status"];

const STATUSES: Status[] = [
  SaveAttendanceInputEntriesItemStatus.present,
  SaveAttendanceInputEntriesItemStatus.absent,
  SaveAttendanceInputEntriesItemStatus.late,
  SaveAttendanceInputEntriesItemStatus.excused,
];

export default function AttendancePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [classId, setClassId] = useState<string>("");
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, Status>>({});

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const { data: roster, isLoading: rosterLoading } = useGetAttendanceRoster(
    { classId, date },
    { query: { enabled: !!classId && !!date, queryKey: getGetAttendanceRosterQueryKey({ classId, date }) } },
  );

  useEffect(() => {
    if (roster) {
      const next: Record<string, Status> = {};
      for (const e of roster.entries) {
        next[e.studentId] = (STATUSES as string[]).includes(e.status)
          ? (e.status as Status)
          : SaveAttendanceInputEntriesItemStatus.present;
      }
      setMarks(next);
    }
  }, [roster]);

  const saveAttendance = useSaveAttendance();

  const handleSave = () => {
    if (!classId || !roster) return;
    const entries: SaveAttendanceInputEntriesItem[] = roster.entries.map((e) => ({
      studentId: e.studentId,
      status: marks[e.studentId] ?? SaveAttendanceInputEntriesItemStatus.present,
    }));
    saveAttendance.mutate(
      { data: { classId, date, entries } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAttendanceRosterQueryKey({ classId, date }) });
          toast({ title: "Attendance saved", description: `${entries.length} student records updated.` });
        },
        onError: () => {
          toast({ title: "Could not save attendance", variant: "destructive" });
        },
      },
    );
  };

  const setAll = (status: Status) => {
    if (!roster) return;
    const next: Record<string, Status> = {};
    for (const e of roster.entries) next[e.studentId] = status;
    setMarks(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Attendance</h1>
        {roster && roster.entries.length > 0 && (
          <Button onClick={handleSave} disabled={saveAttendance.isPending}>
            {saveAttendance.isPending ? "Saving..." : "Save attendance"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label>Class</Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Select a class" />
            </SelectTrigger>
            <SelectContent>
              {classes?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Date</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" />
        </div>
        {roster && roster.entries.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setAll(SaveAttendanceInputEntriesItemStatus.present)}>
              Mark all present
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAll(SaveAttendanceInputEntriesItemStatus.absent)}>
              Mark all absent
            </Button>
          </div>
        )}
      </div>

      {!classId ? (
        <div className="rounded-md border bg-card py-12 text-center text-muted-foreground">
          Select a class to take attendance.
        </div>
      ) : rosterLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Admission No</TableHead>
                <TableHead className="w-44">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roster?.entries.map((e) => (
                <TableRow key={e.studentId}>
                  <TableCell className="font-medium">{e.studentName}</TableCell>
                  <TableCell>{e.admissionNo}</TableCell>
                  <TableCell>
                    <Select
                      value={marks[e.studentId] ?? SaveAttendanceInputEntriesItemStatus.present}
                      onValueChange={(v) => setMarks((m) => ({ ...m, [e.studentId]: v as Status }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s} className="capitalize">
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
              {(!roster || roster.entries.length === 0) && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                    No students in this class.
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
