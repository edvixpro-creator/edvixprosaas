import { useState } from "react";
import {
  useListStudents,
  getListStudentsQueryKey,
  useGetReportCard,
  getGetReportCardQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { RemarkBadge } from "@/components/remark-badge";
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

export default function ReportCardsPage() {
  const [studentId, setStudentId] = useState<string>("");
  const { logoUrl: schoolLogo } = useTheme();

  const { data: students } = useListStudents({}, { query: { queryKey: getListStudentsQueryKey({}) } });

  const { data: report, isLoading } = useGetReportCard(studentId, {
    query: { enabled: !!studentId, queryKey: getGetReportCardQueryKey(studentId) },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Report Cards</h1>

      <div className="space-y-1.5">
        <Label>Student</Label>
        <Select value={studentId} onValueChange={setStudentId}>
          <SelectTrigger className="w-72">
            <SelectValue placeholder="Select a student" />
          </SelectTrigger>
          <SelectContent>
            {students?.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.firstName} {s.lastName}
                {s.className ? ` — ${s.className}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!studentId ? (
        <div className="rounded-md border bg-card py-12 text-center text-muted-foreground">
          Select a student to view their report card.
        </div>
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : report ? (
        <Card>
          {schoolLogo && (
            <div className="flex items-center gap-3 px-6 pt-6 pb-0">
              <img src={schoolLogo} alt="School logo" className="h-12 w-12 object-contain" />
            </div>
          )}
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                {report.studentName}
                <RemarkBadge studentId={studentId} />
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {report.className ?? "—"}
                {report.termName ? ` · ${report.termName}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-1.5" />Print
              </Button>
              {report.averagePercent != null && (
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Average</p>
                  <p className="text-lg font-semibold">{report.averagePercent.toFixed(1)}%</p>
                </div>
              )}
              {report.overallGrade && (
                <Badge className="text-base">{report.overallGrade}</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead className="text-right">Marks</TableHead>
                    <TableHead className="w-24">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.items.map((item, idx) => (
                    <TableRow key={`${item.subjectName}-${item.examName}-${idx}`}>
                      <TableCell className="font-medium">{item.subjectName}</TableCell>
                      <TableCell>{item.examName}</TableCell>
                      <TableCell className="text-right">
                        {item.marks != null ? `${item.marks} / ${item.maxMarks}` : `— / ${item.maxMarks}`}
                      </TableCell>
                      <TableCell>{item.grade ?? "-"}</TableCell>
                    </TableRow>
                  ))}
                  {report.items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                        No graded exams yet for this student.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-md border bg-card py-12 text-center text-muted-foreground">
          No report card available.
        </div>
      )}
    </div>
  );
}
