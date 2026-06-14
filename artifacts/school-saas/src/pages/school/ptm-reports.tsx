import { useState } from "react";
import {
  useGetPtmSummaryReport,
  getGetPtmSummaryReportQueryKey,
  useGetPtmStudentReport,
  getGetPtmStudentReportQueryKey,
  useListPtmTeacherStats,
  getListPtmTeacherStatsQueryKey,
  useListPtmActionPlanItems,
  getListPtmActionPlanItemsQueryKey,
  useListStudents,
  getListStudentsQueryKey,
} from "@workspace/api-client-react";
import type {
  PtmAppointmentWithSession,
  PtmTeacherStat,
  PtmActionPlanItem,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  BarChart3, Users, BookOpen, Lightbulb, Printer, TrendingUp,
  UserCheck, ClipboardList, CheckCircle2, XCircle, Clock, AlertCircle,
} from "lucide-react";

// ─── helpers ──────────────────────────────────────────────────────────────────
function pct(numerator: number, denominator: number) {
  if (!denominator) return "0%";
  return `${Math.round((numerator / denominator) * 100)}%`;
}

function attendanceBadge(val: string) {
  if (val === "present") return <Badge className="bg-green-600 text-white text-[10px] px-1.5">Present</Badge>;
  if (val === "absent") return <Badge variant="destructive" className="text-[10px] px-1.5">Absent</Badge>;
  return <Badge variant="outline" className="text-[10px] px-1.5 text-muted-foreground">Unknown</Badge>;
}

function statusBadge(val: string) {
  if (val === "completed") return <Badge className="bg-green-600 text-white text-[10px] px-1.5">Completed</Badge>;
  if (val === "cancelled") return <Badge variant="destructive" className="text-[10px] px-1.5">Cancelled</Badge>;
  return <Badge variant="secondary" className="text-[10px] px-1.5">Pending</Badge>;
}

function fmt(date: string | null | undefined) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// ─── PDF print helper ─────────────────────────────────────────────────────────
function printHtml(title: string, html: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${title}</title>
      <style>
        body { font-family: Arial, sans-serif; font-size: 12px; margin: 24px; color: #111; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        p.sub { color: #555; margin-bottom: 16px; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th { background: #1e3a5f; color: #fff; padding: 6px 10px; text-align: left; font-size: 11px; }
        td { padding: 5px 10px; border-bottom: 1px solid #ddd; font-size: 11px; }
        tr:nth-child(even) td { background: #f7f8fa; }
        .stat-grid { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
        .stat { border: 1px solid #ddd; border-radius: 6px; padding: 10px 16px; min-width: 120px; }
        .stat-label { font-size: 10px; color: #666; text-transform: uppercase; }
        .stat-value { font-size: 20px; font-weight: bold; }
        @media print { body { margin: 12px; } }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <p class="sub">Generated: ${new Date().toLocaleString()}</p>
      ${html}
      <script>window.onload = () => { window.print(); }<\/script>
    </body>
    </html>
  `);
  w.document.close();
}

// ─── Summary Report ───────────────────────────────────────────────────────────
function SummaryReport() {
  const { data: r, isLoading } = useGetPtmSummaryReport({
    query: { queryKey: getGetPtmSummaryReportQueryKey() },
  });

  function handlePrint() {
    if (!r) return;
    const parentRate = pct(r.parentPresentCount, r.parentPresentCount + r.parentAbsentCount);
    const teacherRate = pct(r.teacherPresentCount, r.teacherPresentCount + r.teacherAbsentCount);
    printHtml("School PTM Summary Report", `
      <div class="stat-grid">
        <div class="stat"><div class="stat-label">Total Sessions</div><div class="stat-value">${r.totalSessions}</div></div>
        <div class="stat"><div class="stat-label">Completed</div><div class="stat-value">${r.completedSessions}</div></div>
        <div class="stat"><div class="stat-label">Published</div><div class="stat-value">${r.publishedSessions}</div></div>
        <div class="stat"><div class="stat-label">Drafts</div><div class="stat-value">${r.draftSessions}</div></div>
        <div class="stat"><div class="stat-label">Total Appointments</div><div class="stat-value">${r.totalAppointments}</div></div>
        <div class="stat"><div class="stat-label">Parent Attendance</div><div class="stat-value">${parentRate}</div></div>
        <div class="stat"><div class="stat-label">Teacher Attendance</div><div class="stat-value">${teacherRate}</div></div>
        <div class="stat"><div class="stat-label">With Notes</div><div class="stat-value">${r.appointmentsWithNotes}</div></div>
        <div class="stat"><div class="stat-label">Action Plans</div><div class="stat-value">${r.appointmentsWithActionPlan}</div></div>
      </div>
    `);
  }

  if (isLoading) return <Skeleton className="h-48 w-full" />;
  if (!r) return null;

  const parentRate = pct(r.parentPresentCount, r.parentPresentCount + r.parentAbsentCount);
  const teacherRate = pct(r.teacherPresentCount, r.teacherPresentCount + r.teacherAbsentCount);

  const stats = [
    { label: "Total Sessions", value: r.totalSessions, icon: BarChart3, color: "" },
    { label: "Completed", value: r.completedSessions, icon: CheckCircle2, color: "text-green-600" },
    { label: "Published", value: r.publishedSessions, icon: TrendingUp, color: "text-blue-600" },
    { label: "Drafts", value: r.draftSessions, icon: Clock, color: "text-yellow-600" },
    { label: "Total Appointments", value: r.totalAppointments, icon: Users, color: "" },
    { label: "Completed Appointments", value: r.completedAppointments, icon: CheckCircle2, color: "text-green-600" },
    { label: "Pending Appointments", value: r.pendingAppointments, icon: Clock, color: "text-yellow-600" },
    { label: "With Teacher Notes", value: r.appointmentsWithNotes, icon: BookOpen, color: "" },
    { label: "With Action Plans", value: r.appointmentsWithActionPlan, icon: Lightbulb, color: "" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Overall school-wide PTM performance and engagement</p>
        <Button variant="outline" size="sm" onClick={handlePrint}>
          <Printer size={13} className="mr-1" />Print / PDF
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardHeader className="pb-1 pt-3 px-4 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</CardTitle>
              <Icon size={14} className={color || "text-muted-foreground"} />
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <p className="text-2xl font-bold">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <UserCheck size={15} />Parent Attendance
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Present</span>
              <span className="font-medium text-green-600">{r.parentPresentCount}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Absent</span>
              <span className="font-medium text-red-500">{r.parentAbsentCount}</span>
            </div>
            <div className="flex justify-between text-sm border-t pt-2 mt-1">
              <span className="font-medium">Attendance Rate</span>
              <span className="font-bold text-blue-600">{parentRate}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BookOpen size={15} />Teacher Attendance
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Present</span>
              <span className="font-medium text-green-600">{r.teacherPresentCount}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Absent</span>
              <span className="font-medium text-red-500">{r.teacherAbsentCount}</span>
            </div>
            <div className="flex justify-between text-sm border-t pt-2 mt-1">
              <span className="font-medium">Attendance Rate</span>
              <span className="font-bold text-blue-600">{teacherRate}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Student Report ───────────────────────────────────────────────────────────
function StudentReport() {
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const { data: students = [] } = useListStudents({}, {
    query: { queryKey: getListStudentsQueryKey({}) },
  });

  const { data: report, isLoading, isFetching } = useGetPtmStudentReport(
    selectedStudentId,
    { query: { queryKey: getGetPtmStudentReportQueryKey(selectedStudentId), enabled: !!selectedStudentId } },
  );

  function handlePrint() {
    if (!report) return;
    const rows = report.appointments.map((a: PtmAppointmentWithSession) => `
      <tr>
        <td>${fmt(a.sessionDate)}</td>
        <td>${a.sessionTitle ?? "—"}</td>
        <td>${a.teacherName ?? "—"}</td>
        <td>${a.scheduledTime ?? "—"}</td>
        <td>${a.status}</td>
        <td>${a.parentAttended}</td>
        <td>${a.teacherNotes ?? "—"}</td>
        <td>${a.parentFeedback ?? "—"}</td>
        <td>${a.actionPlan ?? "—"}</td>
      </tr>
    `).join("");
    printHtml(
      `Student PTM Report — ${report.studentName ?? report.studentId}`,
      `
      <div class="stat-grid">
        <div class="stat"><div class="stat-label">Student</div><div class="stat-value" style="font-size:15px">${report.studentName ?? "—"}</div></div>
        <div class="stat"><div class="stat-label">Total PTMs</div><div class="stat-value">${report.totalPtms}</div></div>
        <div class="stat"><div class="stat-label">Attended</div><div class="stat-value">${report.attendedCount}</div></div>
        <div class="stat"><div class="stat-label">Attendance Rate</div><div class="stat-value">${pct(report.attendedCount, report.totalPtms)}</div></div>
      </div>
      <table>
        <thead><tr><th>Date</th><th>Session</th><th>Teacher</th><th>Time</th><th>Status</th><th>Parent Att.</th><th>Teacher Notes</th><th>Parent Feedback</th><th>Action Plan</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      `,
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-72">
          <Select value={selectedStudentId || "none"} onValueChange={(v) => setSelectedStudentId(v === "none" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder="Select a student..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— Select student —</SelectItem>
              {students.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {report && (
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer size={13} className="mr-1" />Print / PDF
          </Button>
        )}
      </div>

      {!selectedStudentId && (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground text-sm">
            Select a student to view their PTM history.
          </CardContent>
        </Card>
      )}

      {selectedStudentId && isLoading && <Skeleton className="h-40 w-full" />}

      {report && !isFetching && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Student", value: report.studentName ?? "—" },
              { label: "Total PTMs", value: String(report.totalPtms) },
              { label: "Attended", value: String(report.attendedCount) },
              { label: "Attendance Rate", value: pct(report.attendedCount, report.totalPtms) },
            ].map(({ label, value }) => (
              <Card key={label}>
                <CardHeader className="pb-1 pt-3 px-4">
                  <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">{label}</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-3">
                  <p className="text-xl font-bold truncate">{value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {report.appointments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground text-sm">
                No PTM appointments found for this student.
              </CardContent>
            </Card>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="bg-[#1e3a5f] text-white">Date</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Session</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Teacher</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Time</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Status</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Parent</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Teacher Notes</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Feedback</TableHead>
                  <TableHead className="bg-[#1e3a5f] text-white">Action Plan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.appointments.map((a: PtmAppointmentWithSession) => (
                  <TableRow key={a.id}>
                    <TableCell className="text-sm whitespace-nowrap">{fmt(a.sessionDate)}</TableCell>
                    <TableCell className="text-sm max-w-[160px] truncate">{a.sessionTitle ?? "—"}</TableCell>
                    <TableCell className="text-sm">{a.teacherName ?? "—"}</TableCell>
                    <TableCell className="text-sm">{a.scheduledTime ?? "—"}</TableCell>
                    <TableCell>{statusBadge(a.status)}</TableCell>
                    <TableCell>{attendanceBadge(a.parentAttended)}</TableCell>
                    <TableCell className="text-sm max-w-[180px]">
                      {a.teacherNotes
                        ? <span title={a.teacherNotes} className="line-clamp-2">{a.teacherNotes}</span>
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-sm max-w-[160px]">
                      {a.parentFeedback
                        ? <span title={a.parentFeedback} className="line-clamp-2">{a.parentFeedback}</span>
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-sm max-w-[160px]">
                      {a.actionPlan
                        ? <span title={a.actionPlan} className="line-clamp-2">{a.actionPlan}</span>
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Teacher Stats Report ─────────────────────────────────────────────────────
function TeacherReport() {
  const { data: stats = [], isLoading } = useListPtmTeacherStats({
    query: { queryKey: getListPtmTeacherStatsQueryKey() },
  });

  function handlePrint() {
    const rows = stats.map((t: PtmTeacherStat) => `
      <tr>
        <td>${t.teacherName || "—"}</td>
        <td>${t.total}</td>
        <td>${t.present}</td>
        <td>${pct(t.present, t.total)}</td>
        <td>${t.notes}</td>
        <td>${t.actions}</td>
      </tr>
    `).join("");
    printHtml("Teacher PTM Performance Report", `
      <table>
        <thead><tr><th>Teacher</th><th>Total Appointments</th><th>Attended</th><th>Attendance Rate</th><th>Notes Submitted</th><th>Action Plans</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `);
  }

  if (isLoading) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {stats.length} teacher{stats.length !== 1 ? "s" : ""} with PTM appointments — sorted by total meetings
        </p>
        <Button variant="outline" size="sm" onClick={handlePrint} disabled={!stats.length}>
          <Printer size={13} className="mr-1" />Print / PDF
        </Button>
      </div>

      {stats.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground text-sm">
            No PTM appointments with assigned teachers yet.
          </CardContent>
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="bg-[#1e3a5f] text-white">Teacher</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-center">Appointments</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-center">Attended</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-center">Attendance Rate</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-center">Notes Submitted</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-center">Action Plans</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-center">Engagement</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stats.map((t: PtmTeacherStat) => {
              const rate = t.total ? Math.round((t.present / t.total) * 100) : 0;
              const engagement = rate >= 80 ? "High" : rate >= 50 ? "Medium" : "Low";
              return (
                <TableRow key={t.teacherId}>
                  <TableCell className="font-medium">{t.teacherName || "—"}</TableCell>
                  <TableCell className="text-center">{t.total}</TableCell>
                  <TableCell className="text-center text-green-600 font-medium">{t.present}</TableCell>
                  <TableCell className="text-center font-semibold">
                    <span className={rate >= 80 ? "text-green-600" : rate >= 50 ? "text-yellow-600" : "text-red-500"}>
                      {pct(t.present, t.total)}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">{t.notes}</TableCell>
                  <TableCell className="text-center">{t.actions}</TableCell>
                  <TableCell className="text-center">
                    <Badge
                      className={
                        engagement === "High"
                          ? "bg-green-100 text-green-700 border-green-200"
                          : engagement === "Medium"
                            ? "bg-yellow-100 text-yellow-700 border-yellow-200"
                            : "bg-red-100 text-red-700 border-red-200"
                      }
                      variant="outline"
                    >
                      {engagement}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

// ─── Action Plans Report ──────────────────────────────────────────────────────
function ActionPlanReport() {
  const [filterStatus, setFilterStatus] = useState("all");

  const { data: items = [], isLoading } = useListPtmActionPlanItems({
    query: { queryKey: getListPtmActionPlanItemsQueryKey() },
  });

  const filtered = filterStatus === "all" ? items : items.filter((i: PtmActionPlanItem) => i.status === filterStatus);

  function handlePrint() {
    const rows = filtered.map((i: PtmActionPlanItem) => `
      <tr>
        <td>${i.studentName ?? "—"}</td>
        <td>${i.teacherName ?? "—"}</td>
        <td>${fmt(i.sessionDate)}</td>
        <td>${i.sessionTitle ?? "—"}</td>
        <td>${i.actionPlan ?? "—"}</td>
        <td>${i.teacherNotes ?? "—"}</td>
        <td>${i.status}</td>
        <td>${i.parentAttended}</td>
      </tr>
    `).join("");
    printHtml("PTM Action Plans Report", `
      <table>
        <thead><tr><th>Student</th><th>Teacher</th><th>Date</th><th>Session</th><th>Action Plan</th><th>Teacher Notes</th><th>Status</th><th>Parent Attended</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `);
  }

  if (isLoading) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40 h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">{filtered.length} item{filtered.length !== 1 ? "s" : ""}</span>
        </div>
        <Button variant="outline" size="sm" onClick={handlePrint} disabled={!filtered.length}>
          <Printer size={13} className="mr-1" />Print / PDF
        </Button>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground text-sm">
            {items.length === 0
              ? "No action plans have been recorded yet."
              : "No appointments match the selected filter."}
          </CardContent>
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="bg-[#1e3a5f] text-white">Student</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">Teacher</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">Session Date</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">PTM Event</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">Action Plan</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">Teacher Notes</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">Status</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white">Parent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((i: PtmActionPlanItem) => (
              <TableRow key={i.id}>
                <TableCell className="font-medium">{i.studentName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>{i.teacherName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-sm whitespace-nowrap">{fmt(i.sessionDate)}</TableCell>
                <TableCell className="text-sm max-w-[140px] truncate">{i.sessionTitle ?? "—"}</TableCell>
                <TableCell className="text-sm max-w-[200px]">
                  <span title={i.actionPlan ?? ""} className="line-clamp-2">{i.actionPlan}</span>
                </TableCell>
                <TableCell className="text-sm max-w-[160px]">
                  {i.teacherNotes
                    ? <span title={i.teacherNotes} className="line-clamp-2 text-muted-foreground">{i.teacherNotes}</span>
                    : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>{statusBadge(i.status)}</TableCell>
                <TableCell>{attendanceBadge(i.parentAttended)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

// ─── Main Reports Component ───────────────────────────────────────────────────
export default function PTMReports() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ClipboardList size={18} className="text-muted-foreground" />
        <div>
          <h2 className="text-lg font-semibold">PTM Reports</h2>
          <p className="text-xs text-muted-foreground">Analytics, attendance tracking, and action plan monitoring</p>
        </div>
      </div>

      <Tabs defaultValue="summary">
        <TabsList className="grid grid-cols-4 w-full max-w-lg">
          <TabsTrigger value="summary" className="text-xs">
            <BarChart3 size={12} className="mr-1" />Summary
          </TabsTrigger>
          <TabsTrigger value="student" className="text-xs">
            <Users size={12} className="mr-1" />Student
          </TabsTrigger>
          <TabsTrigger value="teachers" className="text-xs">
            <UserCheck size={12} className="mr-1" />Teachers
          </TabsTrigger>
          <TabsTrigger value="actions" className="text-xs">
            <Lightbulb size={12} className="mr-1" />Action Plans
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4">
          <SummaryReport />
        </TabsContent>
        <TabsContent value="student" className="mt-4">
          <StudentReport />
        </TabsContent>
        <TabsContent value="teachers" className="mt-4">
          <TeacherReport />
        </TabsContent>
        <TabsContent value="actions" className="mt-4">
          <ActionPlanReport />
        </TabsContent>
      </Tabs>
    </div>
  );
}
