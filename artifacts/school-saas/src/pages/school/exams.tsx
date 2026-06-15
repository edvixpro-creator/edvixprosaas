import { useState, useMemo, useRef, useEffect } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import {
  useListExams, getListExamsQueryKey,
  useCreateExam, useUpdateExam, useDeleteExam,
  useGetExamAnalytics, getGetExamAnalyticsQueryKey,
  useGetExamClassResults, getGetExamClassResultsQueryKey,
  useGetGradeConfig, getGetGradeConfigQueryKey,
  useSaveGradeConfig,
  useGetGradeRoster, getGetGradeRosterQueryKey,
  useSaveGrades,
  useGenerateExamAiRemarks,
  useGetReportCard, getGetReportCardQueryKey,
  useListStudents, getListStudentsQueryKey,
  useListClasses, getListClassesQueryKey,
  useListSections, getListSectionsQueryKey,
  useListSubjects, getListSubjectsQueryKey,
  useListTerms, getListTermsQueryKey,
  useCreateTerm,
  useGetMe, getGetMeQueryKey,
  type Exam,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { RemarkBadge } from "@/components/remark-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  LayoutDashboard, ClipboardList, BookOpen, FileText, BarChart2, Award, Settings2,
  Plus, Edit2, Pencil, Trash2, Printer, Sparkles, RefreshCw, Users,
  GraduationCap, Calendar, CheckCircle, XCircle, AlertCircle, ChevronDown, Check,
  Search, MoreVertical,
} from "lucide-react";

const TEST_TYPES = [
  { value: "weekly_test", label: "Weekly Test" },
  { value: "monthly_test", label: "Monthly Test" },
  { value: "unit_test", label: "Unit Test" },
  { value: "subject_test", label: "Subject Test" },
];
const TERM_EXAM_TYPES = [
  { value: "mid_term", label: "Mid-Term" },
  { value: "final_term", label: "Final Term" },
  { value: "annual", label: "Annual Exam" },
  { value: "mock", label: "Mock Exam" },
];
const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "scheduled", label: "Scheduled" },
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
  { value: "result_declared", label: "Result Declared" },
];
const STATUS_BADGE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  scheduled: "bg-blue-100 text-blue-700",
  ongoing: "bg-yellow-100 text-yellow-700",
  completed: "bg-green-100 text-green-700",
  result_declared: "bg-purple-100 text-purple-700",
};
const DEFAULT_GRADE_CONFIG = [
  { label: "A+", minPercent: 90, maxPercent: 100, gpa: 4.0, colorHex: "#22c55e" },
  { label: "A", minPercent: 80, maxPercent: 89.99, gpa: 4.0, colorHex: "#86efac" },
  { label: "B+", minPercent: 75, maxPercent: 79.99, gpa: 3.3, colorHex: "#93c5fd" },
  { label: "B", minPercent: 70, maxPercent: 74.99, gpa: 3.0, colorHex: "#bfdbfe" },
  { label: "C", minPercent: 60, maxPercent: 69.99, gpa: 2.0, colorHex: "#fde68a" },
  { label: "D", minPercent: 45, maxPercent: 59.99, gpa: 1.0, colorHex: "#fdba74" },
  { label: "F", minPercent: 0, maxPercent: 44.99, gpa: 0, colorHex: "#fca5a5" },
];

function fmt(d: unknown) {
  if (!d) return "—";
  return new Date(d as string).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Exam Form Dialog ─────────────────────────────────────────────────────────

interface ExamFormProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (exam: Exam) => void;
  category: "test" | "term_exam";
  exam?: Exam | null;
}

function ExamFormDialog({ open, onClose, onSaved, category, exam }: ExamFormProps) {
  const qc = useQueryClient();
  const { toast } = useToast();
  // Use a ref so mutation onSuccess always sees the latest onSaved (avoids stale closures)
  const onSavedRef = useRef(onSaved);
  useEffect(() => { onSavedRef.current = onSaved; });
  const types = category === "test" ? TEST_TYPES : TERM_EXAM_TYPES;

  const toDateStr = (d: Date | string | null | undefined) =>
    d ? new Date(d as string).toISOString().slice(0, 10) : "";

  const [name,           setName]           = useState(exam?.name ?? "");
  const [examType,       setExamType]       = useState(exam?.examType ?? "");
  const [classId,        setClassId]        = useState(exam?.classId ?? "");
  const [classIds,       setClassIds]       = useState<string[]>([]);
  const [subjectId,      setSubjectId]      = useState(exam?.subjectId ?? "");
  const [termId,         setTermId]         = useState(exam?.termId ?? "");
  const [maxMarks,       setMaxMarks]       = useState(String(exam?.maxMarks ?? 100));
  const [passingMarks,   setPassingMarks]   = useState(String(exam?.passingMarks ?? ""));
  const [date,           setDate]           = useState(toDateStr(exam?.date));
  const [status,         setStatus]         = useState(exam?.status ?? "open");
  const [venue,          setVenue]          = useState(exam?.venue ?? "");
  const [duration,       setDuration]       = useState(String(exam?.duration ?? ""));
  const [description,    setDescription]    = useState(exam?.description ?? "");
  const [startDate,      setStartDate]      = useState(toDateStr((exam as any)?.startDate));
  const [endDate,        setEndDate]        = useState(toDateStr((exam as any)?.endDate));
  const [resultDate,     setResultDate]     = useState(toDateStr((exam as any)?.resultDate));
  const [finalWeightage, setFinalWeightage] = useState(String((exam as any)?.finalWeightage ?? ""));

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: terms }   = useListTerms({ query: { queryKey: getListTermsQueryKey() } });

  // Sync classIds whenever the exam or the class list (async) becomes available
  useEffect(() => {
    if (!exam) return;
    const multi = (exam as any)?.multiClassIds;
    if (Array.isArray(multi) && multi.length > 0) {
      setClassIds(multi);
      return;
    }
    if (exam.classId) {
      setClassIds([exam.classId]);
      return;
    }
    // Fallback: match by className in case UUID isn't wired (e.g. legacy records)
    if (exam.className && classes) {
      const found = classes.find((c: any) => c.name === exam.className);
      if (found) { setClassIds([found.id]); return; }
    }
    setClassIds([]);
  }, [exam?.id, classes]);

  const createExam = useCreateExam({
    mutation: {
      onSuccess: (created: any) => {
        qc.invalidateQueries({ queryKey: getListExamsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetExamAnalyticsQueryKey() });
        onSavedRef.current?.(created);
        onClose();
        toast({ title: "Exam created" });
      },
    },
  });
  const updateExam = useUpdateExam({
    mutation: {
      onSuccess: (updated: any) => {
        qc.invalidateQueries({ queryKey: getListExamsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetExamAnalyticsQueryKey() });
        onSavedRef.current?.(updated);
        onClose();
        toast({ title: "Exam updated" });
      },
    },
  });

  const resetForm = () => {
    setName(exam?.name ?? "");
    setExamType(exam?.examType ?? "");
    setClassId(exam?.classId ?? "");
    setSubjectId(exam?.subjectId ?? "");
    setTermId(exam?.termId ?? "");
    setMaxMarks(String(exam?.maxMarks ?? 100));
    setPassingMarks(String(exam?.passingMarks ?? ""));
    setDate(toDateStr(exam?.date));
    setStatus(exam?.status ?? "open");
    setVenue(exam?.venue ?? "");
    setDuration(String(exam?.duration ?? ""));
    setDescription(exam?.description ?? "");
    setClassIds((exam as any)?.multiClassIds?.length ? (exam as any).multiClassIds : exam?.classId ? [exam.classId] : []);
    setStartDate(toDateStr((exam as any)?.startDate));
    setEndDate(toDateStr((exam as any)?.endDate));
    setResultDate(toDateStr((exam as any)?.resultDate));
    setFinalWeightage(String((exam as any)?.finalWeightage ?? ""));
  };

  const handleSubmit = () => {
    if (!name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    if (category === "test" && !startDate) { toast({ title: "Start Date is required", variant: "destructive" }); return; }
    if (category === "test" && !endDate)   { toast({ title: "End Date is required", variant: "destructive" }); return; }

    const baseBody = {
      name: name.trim(),
      category,
      examType: examType || null,
      subjectId: subjectId || null,
      termId: termId || null,
      maxMarks: Number(maxMarks),
      passingMarks: passingMarks ? Number(passingMarks) : null,
      date: date || null,
      status,
      venue: venue || null,
      duration: duration ? Number(duration) : null,
      description: description || null,
      startDate: startDate || null,
      endDate: endDate || null,
      resultDate: resultDate || null,
      finalWeightage: finalWeightage ? Number(finalWeightage) : null,
    } as any;

    // Build class fields: multiple → multiClassIds; single → classId; none → both null
    // classIds is used by the "test" multi-select form; classId is used by the "term exam" single-select form
    const effectiveClassIds = classIds.length > 0 ? classIds : (classId ? [classId] : []);
    const classPayload = effectiveClassIds.length > 1
      ? { multiClassIds: effectiveClassIds, classId: null }
      : effectiveClassIds.length === 1
        ? { classId: effectiveClassIds[0], multiClassIds: null }
        : { classId: null, multiClassIds: null };

    if (exam) {
      updateExam.mutate({ examId: exam.id, data: { ...baseBody, ...classPayload } as any });
      return;
    }

    createExam.mutate({ data: { ...baseBody, ...classPayload } as any });
  };

  const isPending = createExam.isPending || updateExam.isPending;

  /* ── TEST category form (matches screenshot layout) ─────── */
  if (category === "test") {
    return (
      <Dialog open={open} onOpenChange={v => { if (!v) { resetForm(); onClose(); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{exam ? "Edit" : "New"} Term</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Row 1: Class multi-select + Passing % */}
            <div className="grid grid-cols-[1fr_180px] gap-3">
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">
                  Class <span className="text-xs">(leave blank for all classes)</span>
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="w-full h-10 flex items-center justify-between rounded-md border border-input bg-background px-3 text-sm text-left hover:bg-accent/50 transition-colors"
                    >
                      <span className={classIds.length === 0 ? "text-muted-foreground" : ""}>
                        {classIds.length === 0
                          ? "— All Classes —"
                          : classIds.length === 1
                            ? (classes?.find(c => c.id === classIds[0])?.name ?? "1 class")
                            : `${classIds.length} classes selected`}
                      </span>
                      <ChevronDown size={14} className="text-muted-foreground shrink-0" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-2 max-h-64 overflow-y-auto" align="start">
                    {/* Clear all */}
                    {classIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setClassIds([])}
                        className="w-full text-xs text-muted-foreground hover:text-foreground text-left px-2 py-1.5 rounded hover:bg-accent mb-1"
                      >
                        Clear selection
                      </button>
                    )}
                    {classes?.map(c => {
                      const checked = classIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setClassIds(prev =>
                              checked ? prev.filter(id => id !== c.id) : [...prev, c.id]
                            )
                          }
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm hover:bg-accent text-left"
                        >
                          <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-input"}`}>
                            {checked && <Check size={11} className="text-primary-foreground" strokeWidth={3} />}
                          </div>
                          {c.name}
                        </button>
                      );
                    })}
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">Passing %</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    <GraduationCap size={14} />
                  </span>
                  <Input
                    type="number" min={0} max={100}
                    value={passingMarks}
                    onChange={e => setPassingMarks(e.target.value)}
                    placeholder="Passing Percentage"
                    className="h-10 pl-8"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Final Weightage + Start Date + End Date */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">Final Weightage %</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-bold">#</span>
                  <Input
                    type="number" min={0} max={100}
                    value={finalWeightage}
                    onChange={e => setFinalWeightage(e.target.value)}
                    placeholder="Final Weightage %"
                    className="h-10 pl-7"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">Start Date <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-10 pl-8" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">End Date <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-10 pl-8" />
                </div>
              </div>
            </div>

            {/* Row 3: Term Name + Result Date + Status */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">Term Name <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-bold">#</span>
                  <Input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Term Name"
                    className="h-10 pl-7"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">Result Date</Label>
                <div className="relative">
                  <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input type="date" value={resultDate} onChange={e => setResultDate(e.target.value)} className="h-10 pl-8" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-sm text-muted-foreground">Status</Label>
                <div className="flex h-10 rounded-md border border-input overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setStatus("open")}
                    className={`flex-1 text-sm font-medium transition-colors ${status === "open" ? "bg-green-500 text-white" : "bg-background text-muted-foreground hover:bg-accent"}`}
                  >
                    Open
                  </button>
                  <div className="w-px bg-border" />
                  <button
                    type="button"
                    onClick={() => setStatus("closed")}
                    className={`flex-1 text-sm font-medium transition-colors ${status === "closed" ? "bg-red-500 text-white" : "bg-background text-muted-foreground hover:bg-accent"}`}
                  >
                    Completed
                  </button>
                </div>
              </div>
            </div>

            {/* Row 4: Details */}
            <div className="space-y-1">
              <Label className="text-sm text-muted-foreground">Details</Label>
              <Textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="About term..."
                rows={4}
                className="resize-y"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={handleSubmit}
              disabled={isPending}
              className="bg-green-500 hover:bg-green-600 text-white px-8"
            >
              {isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  /* ── TERM EXAM category form (original layout) ──────────── */
  return (
    <Dialog open={open} onOpenChange={v => { if (!v) { resetForm(); onClose(); } }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{exam ? "Edit" : "New"} Term Exam</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label>Name *</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Mid-Term Mathematics" />
            </div>
            <div className="space-y-1">
              <Label>Type</Label>
              <Select value={examType} onValueChange={setExamType}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {types.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Class</Label>
              <Select value={classId || "_none_"} onValueChange={v => setClassId(v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— None —</SelectItem>
                  {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Subject</Label>
              <Select value={subjectId || "_none_"} onValueChange={v => setSubjectId(v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— None —</SelectItem>
                  {subjects?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Term</Label>
              <Select value={termId || "_none_"} onValueChange={v => setTermId(v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select term" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— None —</SelectItem>
                  {terms?.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Max Marks *</Label>
              <Input type="number" value={maxMarks} onChange={e => setMaxMarks(e.target.value)} min={1} />
            </div>
            <div className="space-y-1">
              <Label>Passing Marks</Label>
              <Input type="number" value={passingMarks} onChange={e => setPassingMarks(e.target.value)} min={0} placeholder="Optional" />
            </div>
            <div className="space-y-1">
              <Label>Venue</Label>
              <Input value={venue} onChange={e => setVenue(e.target.value)} placeholder="e.g. Room 101" />
            </div>
            <div className="space-y-1">
              <Label>Duration (min)</Label>
              <Input type="number" value={duration} onChange={e => setDuration(e.target.value)} placeholder="e.g. 90" />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Optional notes" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onClose(); }}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {exam ? "Save Changes" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab({ onTabChange }: { onTabChange: (tab: string) => void }) {
  const { data: analytics, isLoading } = useGetExamAnalytics({ query: { queryKey: getGetExamAnalyticsQueryKey() } });
  const stats = [
    { label: "Total Exams", value: analytics?.totalExams ?? 0, icon: ClipboardList, color: "text-blue-600" },
    { label: "Term Exams", value: analytics?.termExamCount ?? 0, icon: FileText, color: "text-purple-600" },
    { label: "Completed", value: analytics?.completedCount ?? 0, icon: CheckCircle, color: "text-emerald-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  {isLoading ? <Skeleton className="h-8 w-12 mt-1" /> : <p className="text-2xl font-bold">{s.value}</p>}
                </div>
                <s.icon className={`h-8 w-8 ${s.color} opacity-70`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" /> Upcoming Exams
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-32" /> : (analytics?.upcomingExams?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No upcoming exams</p>
            ) : (
              <div className="space-y-2">
                {(analytics?.upcomingExams as any[])?.map((e: any) => (
                  <div key={e.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium">{e.name}</p>
                      <p className="text-xs text-muted-foreground">{e.className || "—"} · {e.subjectName || "General"}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{fmt(e.date)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <RefreshCw className="h-4 w-4" /> Recent Exams
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-32" /> : (analytics?.recentExams?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No recent exams</p>
            ) : (
              <div className="space-y-2">
                {(analytics?.recentExams as any[])?.map((e: any) => (
                  <div key={e.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium">{e.name}</p>
                      <p className="text-xs text-muted-foreground">{e.className || "—"} · {e.subjectName || "General"}</p>
                    </div>
                    <Badge className={`text-xs ${STATUS_BADGE[e.status ?? "draft"]}`} variant="outline">
                      {STATUSES.find(s => s.value === e.status)?.label ?? e.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

    </div>
  );
}

// ─── Exam List Tab (Tests & Term Exams) ───────────────────────────────────────

function fmtDMY(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d as string).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  }).replace(/ /g, "-");
}

const TERM_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  open:             { label: "Open",            cls: "bg-green-100 text-green-700 border-green-200" },
  closed:           { label: "Closed",          cls: "bg-red-100 text-red-600 border-red-200" },
  draft:            { label: "Draft",           cls: "bg-gray-100 text-gray-600 border-gray-200" },
  scheduled:        { label: "Scheduled",       cls: "bg-blue-100 text-blue-700 border-blue-200" },
  opened:           { label: "Open",            cls: "bg-green-100 text-green-700 border-green-200" },
  ongoing:          { label: "Open",            cls: "bg-green-100 text-green-700 border-green-200" },
  completed:        { label: "Completed",       cls: "bg-slate-100 text-slate-600 border-slate-200" },
  result_declared:  { label: "Result Declared", cls: "bg-purple-100 text-purple-700 border-purple-200" },
};

function ExamListTab({ category }: { category: "test" | "term_exam" }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editExam, setEditExam] = useState<Exam | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterTerm, setFilterTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const types = category === "test" ? TEST_TYPES : TERM_EXAM_TYPES;

  const params = useMemo(() => ({
    category,
    ...(filterType ? { examType: filterType } : {}),
    ...(filterClass ? { classId: filterClass } : {}),
    ...(filterSection ? { sectionId: filterSection } : {}),
    ...(filterSubject ? { subjectId: filterSubject } : {}),
    ...(filterTerm ? { termId: filterTerm } : {}),
  }), [category, filterType, filterClass, filterSection, filterSubject, filterTerm]);

  const { data: exams, isLoading } = useListExams(params, { query: { queryKey: getListExamsQueryKey(params) } });
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: allSections } = useListSections(undefined, { query: { queryKey: getListSectionsQueryKey() } });
  const { data: allSubjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: terms } = useListTerms({ query: { queryKey: getListTermsQueryKey() } });

  const sections = useMemo(() =>
    filterClass ? (allSections ?? []).filter((s: any) => s.classId === filterClass) : (allSections ?? []),
    [allSections, filterClass]);

  const subjects = useMemo(() =>
    filterClass ? (allSubjects ?? []).filter((s: any) => s.classId === filterClass) : (allSubjects ?? []),
    [allSubjects, filterClass]);

  const filteredExams = useMemo(() => {
    if (!searchQuery) return exams ?? [];
    const q = searchQuery.toLowerCase();
    return (exams ?? []).filter(e =>
      e.name.toLowerCase().includes(q) ||
      (e.className ?? "").toLowerCase().includes(q)
    );
  }, [exams, searchQuery]);

  const deleteExam = useDeleteExam({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListExamsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetExamAnalyticsQueryKey() });
        toast({ title: "Exam deleted" });
        setDeleteId(null);
      },
    },
  });

  const dialogs = (
    <>
      <ExamFormDialog
        key={editExam?.id ?? "new"}
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditExam(null); }}
        onSaved={(saved: any) => {
          // Directly update the parameterized cache key this tab is reading from
          qc.setQueryData(getListExamsQueryKey(params), (old: any) => {
            if (!Array.isArray(old)) return old;
            const idx = old.findIndex((e: any) => e.id === saved.id);
            if (idx === -1) return [...old, saved];
            return old.map((e: any) => e.id === saved.id ? saved : e);
          });
        }}
        category={category}
        exam={editExam}
      />
      <AlertDialog open={!!deleteId} onOpenChange={v => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete exam?</AlertDialogTitle>
            <AlertDialogDescription>All marks for this exam will also be deleted. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteExam.mutate({ examId: deleteId })}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  /* ── TEST category — screenshot layout ─────────────────── */
  if (category === "test") {
    return (
      <div className="space-y-4">
        {/* Filter card */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-800">Exam Terms</h2>
            <Button size="sm" onClick={() => { setEditExam(null); setFormOpen(true); }}
              className="bg-green-500 hover:bg-green-600 text-white h-8 px-4 text-xs">
              <Plus className="h-3.5 w-3.5 mr-1" /> Add new Term
            </Button>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <Select value={filterClass || "_all_"} onValueChange={v => setFilterClass(v === "_all_" ? "" : v)}>
              <SelectTrigger className="w-44 h-9 text-sm border-slate-200">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All Classes</SelectItem>
                {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="relative flex-1 min-w-[180px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && setSearchQuery(searchInput)}
                placeholder="Search"
                className="w-full h-9 pl-8 pr-3 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>
            <Button onClick={() => setSearchQuery(searchInput)}
              className="h-9 px-5 bg-green-500 hover:bg-green-600 text-white text-sm">
              <Search size={14} className="mr-1.5" /> Search
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="rounded-xl border border-slate-100 shadow-sm overflow-hidden bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                {["Sr.", "Class", "Term Name", "Start Date", "End Date", "Passing Percentage", "Result Date", "Status", "Options"].map(h => (
                  <TableHead key={h} className="text-white font-semibold text-xs py-3 first:rounded-tl-xl last:rounded-tr-xl">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={9}><Skeleton className="h-9" /></TableCell></TableRow>
                ))
              ) : filteredExams.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-muted-foreground text-sm">
                    No exam terms found
                  </TableCell>
                </TableRow>
              ) : filteredExams.map((e, idx) => {
                const st = TERM_STATUS_BADGE[e.status ?? "draft"] ?? TERM_STATUS_BADGE.draft;
                const passPct = (e as any).passingMarks
                  ? `${(e as any).passingMarks}%`
                  : "—";
                return (
                  <TableRow key={e.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <TableCell className="text-sm text-slate-600 w-10">{idx + 1}</TableCell>
                    <TableCell className="text-sm font-medium">
                      {(e as any).multiClassNames?.length
                        ? (e as any).multiClassNames.join(", ")
                        : e.className
                          ? e.className
                          : (classes && classes.length > 0)
                            ? classes.map(c => c.name).join(", ")
                            : "ALL"}
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => { setEditExam(e); setFormOpen(true); }}
                        className="text-sm text-blue-600 hover:underline font-medium text-left"
                      >
                        {e.name}
                      </button>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">{fmtDMY((e as any).startDate)}</TableCell>
                    <TableCell className="text-sm text-slate-600">{fmtDMY((e as any).endDate)}</TableCell>
                    <TableCell className="text-sm text-slate-600">{passPct}</TableCell>
                    <TableCell className="text-sm text-slate-600">{fmtDMY((e as any).resultDate)}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${st.cls}`}>
                        {st.label}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-500 hover:text-blue-600 hover:bg-blue-50"
                          onClick={() => { setEditExam(e); setFormOpen(true); }}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => setDeleteId(e.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-600">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {dialogs}
      </div>
    );
  }

  /* ── TERM EXAM category — original layout ───────────────── */
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          <Select value={filterType || "_all_"} onValueChange={v => setFilterType(v === "_all_" ? "" : v)}>
            <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all_">All types</SelectItem>
              {types.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterClass || "_all_"} onValueChange={v => {
            const val = v === "_all_" ? "" : v;
            setFilterClass(val);
            setFilterSection("");
            setFilterSubject("");
          }}>
            <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all_">All classes</SelectItem>
              {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}{c.section ? ` (${c.section})` : ""}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterSection || "_all_"} onValueChange={v => setFilterSection(v === "_all_" ? "" : v)}>
            <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all_">All sections</SelectItem>
              {sections.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterSubject || "_all_"} onValueChange={v => setFilterSubject(v === "_all_" ? "" : v)}>
            <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all_">All subjects</SelectItem>
              {subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterTerm || "_all_"} onValueChange={v => setFilterTerm(v === "_all_" ? "" : v)}>
            <SelectTrigger className="w-32 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all_">All terms</SelectItem>
              {terms?.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" onClick={() => { setEditExam(null); setFormOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> New Term Exam
        </Button>
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Max</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={8}><Skeleton className="h-8" /></TableCell></TableRow>
              ))
            ) : (exams?.length ?? 0) === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                  No term exams found
                </TableCell>
              </TableRow>
            ) : exams?.map(e => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">{e.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {types.find(t => t.value === e.examType)?.label ?? (e.examType || "—")}
                </TableCell>
                <TableCell>{e.className || "—"}</TableCell>
                <TableCell>{e.subjectName || "—"}</TableCell>
                <TableCell className="text-sm">{fmt(e.date)}</TableCell>
                <TableCell>{e.maxMarks}</TableCell>
                <TableCell>
                  <Badge className={`text-xs ${STATUS_BADGE[e.status ?? "draft"]}`} variant="outline">
                    {STATUSES.find(s => s.value === e.status)?.label ?? e.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditExam(e); setFormOpen(true); }}>
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(e.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {dialogs}
    </div>
  );
}

// ─── Marks Entry Tab ──────────────────────────────────────────────────────────

type LocalEntry = { marks: string; isAbsent: boolean; teacherRemarks: string };

function MarksEntryTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [examId, setExamId] = useState("");
  const [loadedExamId, setLoadedExamId] = useState(""); // only set when Load is pressed
  const [loadedSubjectId, setLoadedSubjectId] = useState(""); // subject locked at load time
  const [localMarks, setLocalMarks] = useState<Record<string, LocalEntry>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [customTotalMarks, setCustomTotalMarks] = useState<string>("");
  const [applyingToAll, setApplyingToAll] = useState(false);
  const [meFilterClass, setMeFilterClass] = useState("");
  const [meFilterSection, setMeFilterSection] = useState("");
  const [meFilterSubject, setMeFilterSubject] = useState("");
  const [sectionSelectOpen, setSectionSelectOpen] = useState(false);

  const { data: allExams } = useListExams({}, { query: { queryKey: getListExamsQueryKey() } });
  const { data: meClasses } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: meAllSections } = useListSections(undefined, { query: { queryKey: getListSectionsQueryKey() } });
  const { data: meAllSubjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const meSections = useMemo(() =>
    meFilterClass ? (meAllSections ?? []).filter((s: any) => s.classId === meFilterClass) : (meAllSections ?? []),
    [meAllSections, meFilterClass]);

  const meSubjects = useMemo(() =>
    meFilterClass
      ? (meAllSubjects ?? []).filter((s: any) => !s.classId || s.classId === meFilterClass)
      : (meAllSubjects ?? []),
    [meAllSubjects, meFilterClass]);

  const exams = useMemo(() => (allExams ?? []).filter(e => {
    if (meFilterClass) {
      const hasClass = e.classId || ((e as any).multiClassIds?.length > 0);
      if (hasClass) {
        const inSingle = e.classId === meFilterClass;
        const inMulti = (e as any).multiClassIds?.includes(meFilterClass);
        if (!inSingle && !inMulti) return false;
      }
    }
    if (meFilterSection && (e as any).sectionId && (e as any).sectionId !== meFilterSection) return false;
    if (meFilterSubject && e.subjectId && e.subjectId !== meFilterSubject) return false;
    return true;
  }), [allExams, meFilterClass, meFilterSection, meFilterSubject]);
  const { data: roster, isLoading: rosterLoading } = useGetGradeRoster(
    { examId: loadedExamId, ...(loadedSubjectId ? { subjectId: loadedSubjectId } : {}) },
    { query: { enabled: !!loadedExamId, queryKey: [...getGetGradeRosterQueryKey({ examId: loadedExamId }), loadedSubjectId] } }
  );
  const saveGrades = useSaveGrades({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetGradeRosterQueryKey({ examId: loadedExamId }) });
        toast({ title: "Marks saved" });
      },
    },
  });
  const generateRemarks = useGenerateExamAiRemarks({ mutation: {} });

  const entries = roster?.entries ?? [];
  const selectedExam = (allExams ?? []).find(e => e.id === loadedExamId);
  const displayTotalMarks = customTotalMarks !== "" ? Number(customTotalMarks) : (selectedExam?.maxMarks ?? null);

  useEffect(() => {
    setCustomTotalMarks("");
    setLocalMarks({});
  }, [loadedExamId]);

  useEffect(() => {
    if (roster) {
      const init: Record<string, LocalEntry> = {};
      for (const e of roster.entries) {
        init[e.studentId] = {
          marks: e.marks != null ? String(e.marks) : "",
          isAbsent: (e as any).isAbsent ?? false,
          teacherRemarks: (e as any).teacherRemarks ?? "",
        };
      }
      setLocalMarks(init);
    }
  }, [roster]);

  const handleApplyToAll = async () => {
    const newMax = Number(customTotalMarks);
    if (!customTotalMarks || isNaN(newMax) || newMax < 1) {
      toast({ title: "Enter a valid T.Marks value first", variant: "destructive" });
      return;
    }
    const targetExams = (allExams ?? []).filter(e => e.classId === selectedExam?.classId);
    if (targetExams.length === 0) {
      toast({ title: "No exams found for this class", variant: "destructive" });
      return;
    }
    setApplyingToAll(true);
    try {
      await Promise.all(
        targetExams.map(e =>
          fetch(`/api/exams/${e.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ maxMarks: newMax }),
          })
        )
      );
      await qc.invalidateQueries({ queryKey: ["exams"] });
      toast({ title: `Updated ${targetExams.length} exam(s) to ${newMax} marks` });
    } catch {
      toast({ title: "Failed to update some exams", variant: "destructive" });
    } finally {
      setApplyingToAll(false);
    }
  };

  const handleSave = () => {
    if (!loadedExamId || !selectedExam) return;
    const effectiveMax = customTotalMarks !== "" ? Number(customTotalMarks) : selectedExam.maxMarks;
    const exceeded = entries.filter(e => {
      const local = localMarks[e.studentId];
      if (local?.isAbsent) return false;
      const v = parseFloat(local?.marks ?? "");
      return !isNaN(v) && v > effectiveMax;
    });
    if (exceeded.length > 0) {
      toast({
        title: "Marks exceed maximum",
        description: `${exceeded.map(e => e.studentName).join(", ")} ${exceeded.length === 1 ? "has" : "have"} marks above the maximum of ${effectiveMax}. Please correct before saving.`,
        variant: "destructive",
      });
      return;
    }
    // If user changed T.Marks, persist it to the exam first
    const maxMarksDirty = customTotalMarks !== "" && Number(customTotalMarks) !== selectedExam.maxMarks;
    const doSave = () => saveGrades.mutate({
      data: {
        examId: loadedExamId,
        ...(loadedSubjectId ? { subjectId: loadedSubjectId } : {}),
        entries: entries.map(e => {
          const local = localMarks[e.studentId];
          return {
            studentId: e.studentId,
            marks: local?.isAbsent ? null : (local?.marks ? Number(local.marks) : null),
            isAbsent: local?.isAbsent ?? false,
            teacherRemarks: local?.teacherRemarks || null,
          };
        }),
      },
    });
    if (maxMarksDirty) {
      fetch(`/api/exams/${loadedExamId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxMarks: Number(customTotalMarks) }),
      }).then(r => {
        if (r.ok) doSave();
        else toast({ title: "Failed to update max marks", variant: "destructive" });
      }).catch(() => toast({ title: "Failed to update max marks", variant: "destructive" }));
    } else {
      doSave();
    }
  };

  const handleAiRemarks = async () => {
    if (!selectedExam || entries.length === 0) return;
    setAiLoading(true);
    try {
      const result = await generateRemarks.mutateAsync({
        data: {
          examId: selectedExam.id,
          examName: selectedExam.name,
          subjectName: selectedExam.subjectName ?? null,
          entries: entries.map(e => {
            const local = localMarks[e.studentId];
            return {
              studentId: e.studentId,
              studentName: e.studentName,
              marks: local?.marks ? Number(local.marks) : null,
              maxMarks: selectedExam.maxMarks,
              isAbsent: local?.isAbsent ?? false,
            };
          }),
        },
      }) as any;
      if (result?.remarks) {
        setLocalMarks(prev => {
          const next = { ...prev };
          for (const r of result.remarks) {
            if (next[r.studentId]) next[r.studentId] = { ...next[r.studentId], teacherRemarks: r.remark };
          }
          return next;
        });
        toast({ title: "AI remarks generated", description: "Review and save when ready." });
      }
    } catch {
      toast({ title: "AI remarks failed", variant: "destructive" });
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* ── Filter card ── */}
      <div className="bg-white rounded-lg border shadow-sm">
        <div className="px-5 py-4 border-b">
          <h3 className="text-base font-semibold text-gray-900">Update Exam Results</h3>
        </div>
        <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
          {/* Class */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-600">Class</label>
            <Select value={meFilterClass || "_all_"} onValueChange={v => {
              const val = v === "_all_" ? "" : v;
              setMeFilterClass(val);
              setMeFilterSection("");
              setMeFilterSubject("");
              setExamId("");
              setLoadedExamId("");
              setLoadedSubjectId("");
              setLocalMarks({});
              if (val) setSectionSelectOpen(true);
            }}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Select Class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">Select Class</SelectItem>
                {meClasses?.map(c => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}{(c as any).section ? ` (${(c as any).section})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Section */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-600">Section</label>
            <Select
              open={sectionSelectOpen}
              onOpenChange={setSectionSelectOpen}
              value={meFilterSection || "_all_"}
              onValueChange={v => {
                setMeFilterSection(v === "_all_" ? "" : v);
                setExamId("");
                setLoadedExamId("");
                setLoadedSubjectId("");
                setLocalMarks({});
              }}
            >
              <SelectTrigger className="h-10">
                <SelectValue placeholder="All Sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All Sections</SelectItem>
                {meSections.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-600">Subject</label>
            <Select value={meFilterSubject || "_all_"} onValueChange={v => {
              setMeFilterSubject(v === "_all_" ? "" : v);
              setExamId("");
              setLoadedExamId("");
              setLoadedSubjectId("");
              setLocalMarks({});
            }}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="All Subjects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All Subjects</SelectItem>
                {meSubjects.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Select Exam */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-600">Exam</label>
            <Select value={examId || "_none_"} onValueChange={v => { setExamId(v === "_none_" ? "" : v); setLoadedExamId(""); setLoadedSubjectId(""); setLocalMarks({}); }}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Select Exam" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none_">Select Exam</SelectItem>
                {exams.length === 0 ? (
                  <div className="py-3 px-3 text-xs text-muted-foreground text-center">
                    No exams found
                  </div>
                ) : (
                  exams.map(e => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}{e.subjectName ? ` / ${e.subjectName}` : ""}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
        {/* Load button */}
        <div className="px-5 pb-4 flex items-center gap-3">
          <Button
            onClick={() => { if (examId) { setLoadedExamId(examId); setLoadedSubjectId(meFilterSubject); } }}
            disabled={!examId}
            className="gap-2"
          >
            Load Results
          </Button>
          {!examId && (
            <span className="text-sm text-muted-foreground">Select a class and exam first</span>
          )}
        </div>
      </div>

      {/* ── Action buttons + meta row ── */}
      {loadedExamId && selectedExam && (
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="text-sm text-muted-foreground flex gap-4 flex-wrap">
            <span>Max Marks: <strong className="text-foreground">{displayTotalMarks ?? selectedExam.maxMarks}</strong></span>
            {selectedExam.passingMarks != null && (
              <span>Passing: <strong className="text-foreground">
                {displayTotalMarks != null && selectedExam.maxMarks > 0
                  ? Math.round((selectedExam.passingMarks / selectedExam.maxMarks) * displayTotalMarks)
                  : selectedExam.passingMarks}
              </strong></span>
            )}
            {selectedExam.className && (
              <span>Class: <strong className="text-foreground">{selectedExam.className}</strong></span>
            )}
            {selectedExam.subjectName && (
              <span>Subject: <strong className="text-foreground">{selectedExam.subjectName}</strong></span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-sm text-muted-foreground whitespace-nowrap">T.Marks:</span>
              <Input
                type="number"
                min={1}
                placeholder={String(selectedExam?.maxMarks ?? 100)}
                value={customTotalMarks}
                onChange={e => setCustomTotalMarks(e.target.value)}
                className="h-8 w-20 text-sm"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleApplyToAll}
                disabled={applyingToAll || !customTotalMarks}
                title="Apply this T.Marks to all exams in this class"
              >
                {applyingToAll ? "Updating…" : "Apply to All"}
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={handleAiRemarks} disabled={aiLoading}>
              <Sparkles className="h-4 w-4 mr-1 text-purple-500" />
              {aiLoading ? "Generating…" : "AI Remarks"}
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saveGrades.isPending}>
              {saveGrades.isPending ? "Saving…" : "Save All"}
            </Button>
          </div>
        </div>
      )}

      {loadedExamId ? (
        rosterLoading ? (
          <Skeleton className="h-64" />
        ) : entries.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground border rounded-md">
            <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p>No students found for this exam's class</p>
          </div>
        ) : (
          <div className="border rounded-md bg-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead className="w-36">Father Name</TableHead>
                  <TableHead className="w-24">Section</TableHead>
                  <TableHead className="w-20">T.Marks</TableHead>
                  <TableHead className="w-28">Marks</TableHead>
                  <TableHead className="w-20">Absent</TableHead>
                  <TableHead>Teacher Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e, idx) => {
                  const local = localMarks[e.studentId] ?? { marks: "", isAbsent: false, teacherRemarks: "" };
                  return (
                    <TableRow key={e.studentId}>
                      <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                      <TableCell className="font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          {e.studentName}
                          <RemarkBadge studentId={e.studentId} />
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{(e as any).guardianName ?? "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{(e as any).sectionName ?? "—"}</TableCell>
                      <TableCell className="text-sm font-medium">{displayTotalMarks ?? "—"}</TableCell>
                      <TableCell>
                        {(() => {
                          const markVal = local.isAbsent ? "" : local.marks;
                          const num = parseFloat(markVal ?? "");
                          const effectiveMax = displayTotalMarks ?? selectedExam?.maxMarks ?? Infinity;
                          const exceeded = !isNaN(num) && num > effectiveMax;
                          return (
                          <Input
                            type="number"
                            min={0}
                            max={effectiveMax}
                            value={markVal}
                            disabled={local.isAbsent}
                            onChange={ev => {
                              const v = ev.target.value;
                              setLocalMarks(p => ({ ...p, [e.studentId]: { ...p[e.studentId] ?? local, marks: v } }));
                              const n = parseFloat(v);
                              if (!isNaN(n) && n > effectiveMax) {
                                toast({ title: "Exceeds maximum marks", description: `Max is ${effectiveMax}`, variant: "destructive" });
                              }
                            }}
                            className={`h-8 w-24 ${exceeded ? "border-red-500 focus-visible:ring-red-400 bg-red-50" : ""}`}
                          />
                          );
                        })()}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={local.isAbsent}
                          onCheckedChange={v => setLocalMarks(p => ({ ...p, [e.studentId]: { ...(p[e.studentId] ?? local), isAbsent: v, marks: v ? "" : (p[e.studentId]?.marks ?? "") } }))}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={local.teacherRemarks}
                          onChange={ev => setLocalMarks(p => ({ ...p, [e.studentId]: { ...(p[e.studentId] ?? local), teacherRemarks: ev.target.value } }))}
                          placeholder="Optional remark"
                          className="h-8"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )
      ) : (
        <div className="text-center py-16 text-muted-foreground border rounded-md border-dashed">
          <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>Select an exam to enter marks</p>
        </div>
      )}
    </div>
  );
}

// ─── Results Tab ──────────────────────────────────────────────────────────────

function ResultsTab() {
  const [examId, setExamId] = useState("");
  const [rtFilterClass, setRtFilterClass] = useState("");
  const [rtFilterSection, setRtFilterSection] = useState("");
  const [rtFilterSubject, setRtFilterSubject] = useState("");
  const [showFullClass, setShowFullClass] = useState(false);
  const [fullClassExamId, setFullClassExamId] = useState(""); // optional exam filter for full class view

  const { data: allExams } = useListExams({}, { query: { queryKey: getListExamsQueryKey() } });
  const { data: rtClasses } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: rtAllSections } = useListSections(undefined, { query: { queryKey: getListSectionsQueryKey() } });
  const { data: rtAllSubjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const rtSections = useMemo(() =>
    rtFilterClass ? (rtAllSections ?? []).filter((s: any) => s.classId === rtFilterClass) : (rtAllSections ?? []),
    [rtAllSections, rtFilterClass]);
  const rtSubjects = useMemo(() =>
    rtFilterClass
      ? (rtAllSubjects ?? []).filter((s: any) => !s.classId || s.classId === rtFilterClass)
      : (rtAllSubjects ?? []),
    [rtAllSubjects, rtFilterClass]);

  const exams = useMemo(() => (allExams ?? []).filter(e => {
    if (rtFilterClass) {
      const hasClass = e.classId || ((e as any).multiClassIds?.length > 0);
      if (hasClass) {
        const inSingle = e.classId === rtFilterClass;
        const inMulti = (e as any).multiClassIds?.includes(rtFilterClass);
        if (!inSingle && !inMulti) return false;
      }
    }
    if (rtFilterSection && (e as any).sectionId && (e as any).sectionId !== rtFilterSection) return false;
    if (rtFilterSubject && e.subjectId && e.subjectId !== rtFilterSubject) return false;
    return true;
  }), [allExams, rtFilterClass, rtFilterSection, rtFilterSubject]);

  // Auto-select first exam when list loads and nothing is selected
  useEffect(() => {
    if (!examId && exams.length > 0) {
      setExamId(exams[0].id);
    }
  }, [exams, examId]);

  const { data: results, isLoading } = useGetExamClassResults(examId, {
    query: { enabled: !!examId, queryKey: getGetExamClassResultsQueryKey(examId) },
  });
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });

  type ColDef = { key: string; examId: string; subjectId: string | null; examName: string; subjectName: string | null; maxMarks: number };
  type ColResult = { marks: number | null; percentage: number | null; grade: string | null; isAbsent: boolean; hasEntry: boolean };
  type ClassOverviewData = {
    classId: string; className: string; filterExamId: string | null;
    columns: ColDef[];
    students: {
      studentId: string; studentName: string; fatherName: string | null;
      admissionNo: string | null; rollNo: number | null;
      totalMarks: number | null; totalMaxMarks: number;
      overallPercent: number | null; overallGrade: string | null; rank: number | null;
      columns: Record<string, ColResult>;
    }[];
    teacherPerf: Record<string, { avgPct: number | null }>;
  };
  const { data: classOverview, isLoading: classOverviewLoading, isError: classOverviewError } = useQuery({
    queryKey: ["class-overview", rtFilterClass, fullClassExamId],
    queryFn: async () => {
      const params = new URLSearchParams({ classId: rtFilterClass });
      if (fullClassExamId) params.set("examId", fullClassExamId);
      const r = await fetch(`/api/exams/class-overview?${params}`);
      if (!r.ok) throw new Error(await r.text());
      return r.json() as Promise<ClassOverviewData>;
    },
    enabled: showFullClass && !!rtFilterClass,
    retry: 1,
  });

  const PRINT_COLS = [
    { key: "no",        label: "#" },
    { key: "admission", label: "Admission #" },
    { key: "rank",      label: "Rank" },
    { key: "marks",     label: "Marks" },
    { key: "pct",       label: "%" },
    { key: "grade",     label: "Grade" },
    { key: "result",    label: "Result" },
    { key: "remarks",   label: "Remarks" },
  ] as const;
  type PrintColKey = (typeof PRINT_COLS)[number]["key"];
  const [printCols, setPrintCols] = useState<Set<PrintColKey>>(
    new Set(["no", "admission", "rank", "marks", "pct", "grade", "result", "remarks"])
  );
  const [showPrintDialog, setShowPrintDialog] = useState(false);

  const togglePrintCol = (key: PrintColKey) =>
    setPrintCols(prev => { const s = new Set(prev); s.has(key) ? s.delete(key) : s.add(key); return s; });

  const doPrint = () => {
    if (!results) return;
    const has = (k: PrintColKey) => printCols.has(k);
    // Column order: # | Adm# | Student | Rank | Marks | % | Grade | Result | Remarks
    const headerCells = [
      has("no")        ? "<th>#</th>" : "",
      has("admission") ? "<th>Adm #</th>" : "",
      "<th>Student</th>",
      has("rank")      ? "<th>Rank</th>" : "",
      has("marks")     ? `<th>Marks / ${results.maxMarks}</th>` : "",
      has("pct")       ? "<th>%</th>" : "",
      has("grade")     ? "<th>Grade</th>" : "",
      has("result")    ? "<th>Result</th>" : "",
      has("remarks")   ? "<th>Remarks</th>" : "",
    ].join("");
    const rows = (results.entries as any[]).map((e: any, i: number) => {
      const cells = [
        has("no")        ? `<td>${i + 1}</td>` : "",
        has("admission") ? `<td>${e.rollNumber ?? "—"}</td>` : "",
        `<td>${e.studentName}</td>`,
        has("rank")      ? `<td>${e.rank ?? "—"}</td>` : "",
        has("marks")     ? `<td>${e.isAbsent ? "Absent" : (e.totalMarks ?? "—")}</td>` : "",
        has("pct")       ? `<td>${e.isAbsent ? "—" : (e.percentage != null ? e.percentage + "%" : "—")}</td>` : "",
        has("grade")     ? `<td>${e.grade ?? "—"}</td>` : "",
        has("result")    ? `<td style="color:${e.isAbsent ? "#888" : e.isPass ? "green" : "red"}">${e.isAbsent ? "Absent" : e.isPass ? "Pass" : "Fail"}</td>` : "",
        has("remarks")   ? `<td>${e.teacherRemarks ?? "—"}</td>` : "",
      ].join("");
      return `<tr>${cells}</tr>`;
    }).join("");
    const schoolName = (me as any)?.activeSchoolName ?? "";
    const schoolAddr = (me as any)?.activeSchoolAddress ?? "";
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Results — ${results.examName}</title><style>
      body{font-family:Arial;padding:24px;font-size:12px}
      .school-header{text-align:center;border-bottom:2px solid #222;padding-bottom:12px;margin-bottom:16px}
      .school-header h1{margin:0 0 3px;font-size:22px;font-weight:800;letter-spacing:0.3px}
      .school-header p{margin:0;color:#555;font-size:11px}
      .exam-title{font-size:15px;font-weight:700;margin:0 0 4px}
      .meta{margin:2px 0;color:#555;font-size:11px}
      .stats{display:flex;gap:24px;margin:8px 0 12px;font-size:11px;color:#555;border-top:1px solid #eee;padding-top:8px}
      table{width:100%;border-collapse:collapse;margin-top:4px}
      th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}
      th{background:#f4f4f4;font-weight:700;font-size:11px}
      td{font-size:11px}
    </style></head><body>
      <div class="school-header">
        <h1>${schoolName || "School Name"}</h1>
        ${schoolAddr ? `<p>${schoolAddr}</p>` : ""}
      </div>
      <p class="exam-title">${results.examName}</p>
      <p class="meta">Class: ${results.className ?? "—"}</p>
      <div class="stats">
        <span>Max Marks: <b>${results.maxMarks}</b></span>
        <span>Passing: <b>${(results as any).passingMarks ?? "—"}</b></span>
        <span>Pass Rate: <b>${(results as any).passRate ?? "—"}%</b></span>
        <span>Class Avg: <b>${(results as any).classAvgPercent ?? "—"}%</b></span>
      </div>
      <table><thead><tr>${headerCells}</tr></thead><tbody>${rows}</tbody></table>
    </body></html>`);
    w.document.close();
    w.print();
    setShowPrintDialog(false);
  };

  const statsCards = results
    ? [
        { label: "Total", value: (results as any).totalStudents, icon: Users, color: "text-blue-600" },
        { label: "Passed", value: (results as any).passedStudents, icon: CheckCircle, color: "text-green-600" },
        { label: "Failed", value: (results as any).failedStudents, icon: XCircle, color: "text-red-500" },
        { label: "Absent", value: (results as any).absentStudents, icon: AlertCircle, color: "text-yellow-600" },
      ]
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={rtFilterClass || "_all_"} onValueChange={v => {
          const val = v === "_all_" ? "" : v;
          setRtFilterClass(val);
          setRtFilterSection("");
          setRtFilterSubject("");
          setExamId("");
          setFullClassExamId("");
        }}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="All classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All classes</SelectItem>
            {rtClasses?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}{(c as any).section ? ` (${(c as any).section})` : ""}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={rtFilterSection || "_all_"} onValueChange={v => { setRtFilterSection(v === "_all_" ? "" : v); setExamId(""); }}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="All sections" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All sections</SelectItem>
            {rtSections.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={rtFilterSubject || "_all_"} onValueChange={v => { setRtFilterSubject(v === "_all_" ? "" : v); setExamId(""); }}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="All subjects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All subjects</SelectItem>
            {rtSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        {!showFullClass && (
          <div className="flex-1 min-w-48">
            <Select value={examId} onValueChange={setExamId}>
              <SelectTrigger><SelectValue placeholder="Select an exam..." /></SelectTrigger>
              <SelectContent>
                {exams?.map(e => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}{e.className ? ` — ${e.className}` : ""}{e.subjectName ? ` / ${e.subjectName}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {showFullClass && rtFilterClass && (
          <div className="flex-1 min-w-48">
            <Select value={fullClassExamId || "_all_"} onValueChange={v => setFullClassExamId(v === "_all_" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="All exams (combined)" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All exams (combined)</SelectItem>
                {(allExams ?? []).filter(e => e.classId === rtFilterClass).map(e => (
                  <SelectItem key={e.id} value={e.id}>{e.name}{e.subjectName ? ` / ${e.subjectName}` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {rtFilterClass && (
          <Button
            variant={showFullClass ? "default" : "outline"}
            size="sm"
            onClick={() => setShowFullClass(v => !v)}
          >
            <Users className="h-4 w-4 mr-1" />
            {showFullClass ? "Single Exam View" : "Full Class View"}
          </Button>
        )}
        {!showFullClass && results && (
          <Button variant="outline" size="sm" onClick={() => setShowPrintDialog(true)}>
            <Printer className="h-4 w-4 mr-1" />Print
          </Button>
        )}
        {showFullClass && classOverview && (
          <Button variant="outline" size="sm" onClick={() => {
            const schoolName = (me as any)?.activeSchoolName ?? "";
            const schoolAddr = (me as any)?.activeSchoolAddress ?? "";
            const co = classOverview;
            const totalMaxMarks = co.columns.reduce((sum, c) => sum + c.maxMarks, 0);
            const colHeaders = co.columns.map(c =>
              `<th>${c.subjectName ?? c.examName}<br/><small>${c.maxMarks}</small></th>`
            ).join("");
            const perfCells = co.columns.map(c => {
              const p = co.teacherPerf[c.key];
              return `<td>${p?.avgPct != null ? p.avgPct + "%" : "—"}</td>`;
            }).join("");
            const rows = co.students.map((s, i) => {
              const cells = co.columns.map(c => {
                const cr = s.columns[c.key];
                if (!cr || !cr.hasEntry) return "<td>—</td>";
                if (cr.isAbsent) return `<td style="color:#888">A</td>`;
                return `<td>${cr.marks ?? "—"}</td>`;
              }).join("");
              const pctStr = s.overallPercent != null ? s.overallPercent + "%" : "—";
              return `<tr><td>${s.rollNo ?? (i+1)}</td><td>${s.studentName}</td><td>${s.fatherName ?? "—"}</td>${cells}<td><b>${s.totalMarks ?? "—"}</b></td><td>${pctStr}</td><td>${s.overallGrade ?? "—"}</td><td>${s.rank ?? "—"}</td></tr>`;
            }).join("");
            const w = window.open("", "_blank");
            if (!w) return;
            w.document.write(`<html><head><title>Mark Sheet — ${co.className}</title><style>
              body{font-family:Arial;padding:20px;font-size:10px}
              .sh{text-align:center;border-bottom:2px solid #222;padding-bottom:8px;margin-bottom:12px}
              .sh h1{margin:0 0 2px;font-size:18px;font-weight:800}
              .sh p{margin:0;color:#555;font-size:9px}
              h2{font-size:12px;margin:0 0 4px}
              table{width:100%;border-collapse:collapse;margin-top:6px}
              th,td{border:1px solid #999;padding:3px 5px;text-align:center}
              th{background:#f0f0f0;font-weight:700}
              td:nth-child(2){text-align:left}th:nth-child(2){text-align:left}
              td:nth-child(3){text-align:left}th:nth-child(3){text-align:left}
              small{font-size:8px}
              .perf{background:#e8f4e8;font-weight:600}
            </style></head><body>
              <div class="sh"><h1>${schoolName || "School"}</h1>${schoolAddr ? `<p>${schoolAddr}</p>` : ""}</div>
              <h2>Mark Sheet — ${co.className}${co.filterExamId ? ` · ${co.columns[0]?.examName ?? ""}` : ""}</h2>
              <p style="color:#555;font-size:9px;margin:2px 0">${co.students.length} students · Total Marks: ${totalMaxMarks}</p>
              <table>
                <thead>
                  <tr><th>Roll</th><th>Student Name</th><th>Father Name</th>${colHeaders}<th>Total<br/><small>${totalMaxMarks}</small></th><th>%age</th><th>Grade</th><th>Position</th></tr>
                </thead>
                <tbody>
                  ${rows}
                  <tr class="perf"><td colspan="3">Teachers Performance (Grand Total)</td>${perfCells}<td>—</td><td>${co.students.length > 0 && co.students.some(s => s.overallPercent != null) ? Math.round(co.students.filter(s => s.overallPercent != null).reduce((a, s) => a + (s.overallPercent ?? 0), 0) / co.students.filter(s => s.overallPercent != null).length * 10) / 10 + "%" : "—"}</td><td>—</td><td>—</td></tr>
                </tbody>
              </table>
            </body></html>`);
            w.document.close();
            w.print();
          }}>
            <Printer className="h-4 w-4 mr-1" />Print
          </Button>
        )}
      </div>

      {!showFullClass && results && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {statsCards.map(s => (
              <Card key={s.label} className="py-0">
                <CardContent className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                      <p className="text-xl font-bold">{s.value}</p>
                    </div>
                    <s.icon className={`h-6 w-6 ${s.color} opacity-70`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="flex gap-4 text-sm text-muted-foreground flex-wrap">
            <span>Pass Rate: <strong className="text-foreground">{(results as any).passRate ?? "—"}%</strong></span>
            <span>Class Avg: <strong className="text-foreground">{(results as any).classAvgPercent ?? "—"}%</strong></span>
            <span>Max Marks: <strong className="text-foreground">{results.maxMarks}</strong></span>
            <span>Passing: <strong className="text-foreground">{(results as any).passingMarks}</strong></span>
          </div>
        </>
      )}

      {/* ── Full Class View ─────────────────────────────────── */}
      {showFullClass && (
        rtFilterClass ? (
          classOverviewLoading ? (
            <Skeleton className="h-64" />
          ) : classOverviewError ? (
            <div className="text-center py-12 text-red-500 border rounded-md border-dashed text-sm">
              Failed to load class results. Please try again.
            </div>
          ) : classOverview ? (
            <div className="border rounded-md bg-card overflow-x-auto">
              <div className="px-4 py-3 border-b flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm">{classOverview.className}</p>
                  <p className="text-xs text-muted-foreground">
                    {classOverview.students?.length ?? 0} students · {(classOverview.columns ?? []).length} subject{(classOverview.columns ?? []).length !== 1 ? "s" : ""}
                    {(classOverview.columns ?? []).length > 0 && ` · Total: ${(classOverview.columns ?? []).reduce((s, c) => s + c.maxMarks, 0)} marks`}
                  </p>
                </div>
              </div>
              {(classOverview.columns ?? []).length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">No marks entered yet for this class.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10 text-center">Roll</TableHead>
                      <TableHead className="min-w-40">Student</TableHead>
                      {(classOverview.columns ?? []).map(col => (
                        <TableHead key={col.key} className="text-center min-w-20">
                          <div className="text-xs font-semibold leading-tight">{col.subjectName ?? col.examName}</div>
                          {col.subjectName && <div className="text-xs text-muted-foreground font-normal leading-tight">{col.examName}</div>}
                          <div className="text-xs text-muted-foreground font-normal">/{col.maxMarks}</div>
                        </TableHead>
                      ))}
                      <TableHead className="text-center w-16 font-bold">Total<div className="text-xs font-normal text-muted-foreground">/{(classOverview.columns ?? []).reduce((s, c) => s + c.maxMarks, 0)}</div></TableHead>
                      <TableHead className="text-center w-14">%age</TableHead>
                      <TableHead className="text-center w-14">Grade</TableHead>
                      <TableHead className="text-center w-14">Rank</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(classOverview.students ?? []).map((s, idx) => (
                      <TableRow key={s.studentId}>
                        <TableCell className="text-center text-muted-foreground text-sm">{s.rollNo ?? (idx + 1)}</TableCell>
                        <TableCell className="font-medium text-sm">{s.studentName}</TableCell>
                        {(classOverview.columns ?? []).map(col => {
                          const cr = s.columns?.[col.key];
                          if (!cr || !cr.hasEntry) return <TableCell key={col.key} className="text-center text-muted-foreground text-xs">—</TableCell>;
                          if (cr.isAbsent) return (
                            <TableCell key={col.key} className="text-center">
                              <Badge variant="outline" className="bg-yellow-50 text-yellow-700 text-xs">A</Badge>
                            </TableCell>
                          );
                          return (
                            <TableCell key={col.key} className="text-center">
                              <div className="font-medium text-sm">{cr.marks ?? "—"}</div>
                              {cr.grade && <div className="text-xs text-muted-foreground">{cr.grade}</div>}
                            </TableCell>
                          );
                        })}
                        <TableCell className="text-center font-bold text-sm">{s.totalMarks ?? "—"}</TableCell>
                        <TableCell className="text-center text-sm">{s.overallPercent != null ? `${s.overallPercent}%` : "—"}</TableCell>
                        <TableCell className="text-center font-semibold text-sm">{s.overallGrade ?? "—"}</TableCell>
                        <TableCell className="text-center font-medium text-sm">{s.rank ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                    {/* Teacher Performance row */}
                    <TableRow className="bg-muted/40 font-semibold">
                      <TableCell className="text-xs text-muted-foreground" colSpan={2}>Teachers Performance (Avg %)</TableCell>
                      {(classOverview.columns ?? []).map(col => {
                        const tp = classOverview.teacherPerf?.[col.key];
                        return (
                          <TableCell key={col.key} className="text-center text-xs font-semibold">
                            {tp?.avgPct != null ? `${tp.avgPct}%` : "—"}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-center text-xs">—</TableCell>
                      <TableCell className="text-center text-xs">—</TableCell>
                      <TableCell className="text-center text-xs">—</TableCell>
                      <TableCell className="text-center text-xs">—</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </div>
          ) : null
        ) : (
          <div className="text-center py-16 text-muted-foreground border rounded-md border-dashed">
            <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p>Select a class above to view the full class results</p>
          </div>
        )
      )}

      {/* ── Single Exam View ─────────────────────────────── */}
      {!showFullClass && examId ? (
        isLoading ? (
          <Skeleton className="h-64" />
        ) : results ? (
          <div className="border rounded-md bg-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">#</TableHead>
                  <TableHead className="w-24">Adm #</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead className="w-14">Rank</TableHead>
                  <TableHead>Marks</TableHead>
                  <TableHead>%</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(results.entries as any[]).map((e: any, idx: number) => (
                  <TableRow key={e.studentId}>
                    <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{e.rollNumber ?? "—"}</TableCell>
                    <TableCell className="font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {e.studentName}
                        <RemarkBadge studentId={e.studentId} />
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">{e.rank ?? "—"}</TableCell>
                    <TableCell>
                      {e.isAbsent
                        ? <Badge variant="outline" className="bg-yellow-50 text-yellow-700 text-xs">Absent</Badge>
                        : (e.totalMarks ?? "—")}
                    </TableCell>
                    <TableCell>{e.isAbsent ? "—" : (e.percentage != null ? `${e.percentage}%` : "—")}</TableCell>
                    <TableCell><span className="font-semibold">{e.grade ?? "—"}</span></TableCell>
                    <TableCell>
                      {e.isAbsent
                        ? <span className="text-muted-foreground text-xs">Absent</span>
                        : e.isPass
                          ? <CheckCircle className="h-4 w-4 text-green-600" />
                          : <XCircle className="h-4 w-4 text-red-500" />}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-48 truncate">{e.teacherRemarks || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null
      ) : (
        <div className="text-center py-16 text-muted-foreground border rounded-md border-dashed">
          <BarChart2 className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>Select an exam to view results</p>
        </div>
      )}

      {/* Print column filter dialog */}
      <Dialog open={showPrintDialog} onOpenChange={setShowPrintDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Printer className="h-4 w-4" />Print Options</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">Choose which columns to include in the printed report:</p>
            <div className="grid grid-cols-2 gap-2">
              {PRINT_COLS.map(col => (
                <label key={col.key} className="flex items-center gap-2 cursor-pointer text-sm select-none">
                  <Checkbox
                    checked={printCols.has(col.key)}
                    onCheckedChange={() => togglePrintCol(col.key)}
                  />
                  {col.label}
                </label>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowPrintDialog(false)}>Cancel</Button>
            <Button size="sm" onClick={doPrint}><Printer className="h-4 w-4 mr-1" />Print Now</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Report Cards Tab ─────────────────────────────────────────────────────────

function ReportCardsTab() {
  const [studentId, setStudentId] = useState("");
  const { data: students } = useListStudents({}, { query: { queryKey: getListStudentsQueryKey() } });
  const { data: report, isLoading } = useGetReportCard(studentId, {
    query: { enabled: !!studentId, queryKey: getGetReportCardQueryKey(studentId) },
  });

  const handlePrint = () => {
    if (!report) return;
    const rows = report.items
      .map(i => `<tr><td>${i.subjectName}</td><td>${i.examName}</td><td>${i.marks ?? "N/A"}</td><td>${i.maxMarks}</td><td>${i.marks != null ? Math.round((i.marks / i.maxMarks) * 100) + "%" : "—"}</td><td>${i.grade ?? "—"}</td></tr>`)
      .join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Report Card — ${report.studentName}</title><style>
      body{font-family:Arial;padding:24px;font-size:13px}.header{text-align:center;border-bottom:2px solid #333;padding-bottom:12px;margin-bottom:16px}
      h2{margin:0 0 4px}p{margin:3px 0;color:#555}table{width:100%;border-collapse:collapse;margin:16px 0}
      th,td{border:1px solid #ccc;padding:7px 10px;text-align:left}th{background:#f0f0f0;font-weight:600}
      .summary{margin-top:16px;padding:12px;background:#f9f9f9;border-radius:4px}
    </style></head><body>
      <div class="header"><h2>Report Card</h2><p>${report.studentName}${report.className ? ` &nbsp;|&nbsp; ${report.className}` : ""}</p>${report.termName ? `<p>${report.termName}</p>` : ""}</div>
      <table><thead><tr><th>Subject</th><th>Exam</th><th>Marks</th><th>Max</th><th>%</th><th>Grade</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="summary"><strong>Overall Grade: ${report.overallGrade ?? "—"}</strong> &nbsp;|&nbsp; Average: ${report.averagePercent ?? "—"}%</div>
    </body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-48">
          <Select value={studentId} onValueChange={setStudentId}>
            <SelectTrigger><SelectValue placeholder="Select a student..." /></SelectTrigger>
            <SelectContent>
              {students?.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {report && (
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-1" />Print
          </Button>
        )}
      </div>

      {studentId ? (
        isLoading ? (
          <Skeleton className="h-64" />
        ) : report ? (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle>{report.studentName}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {report.className}{report.termName ? ` · ${report.termName}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Overall Grade</p>
                  <p className="text-2xl font-bold">{report.overallGrade ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">{report.averagePercent}% avg</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Max</TableHead>
                    <TableHead>%</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">No exam records</TableCell>
                    </TableRow>
                  ) : (
                    report.items.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell>{item.subjectName}</TableCell>
                        <TableCell>{item.examName}</TableCell>
                        <TableCell className="font-medium">{item.marks ?? "—"}</TableCell>
                        <TableCell>{item.maxMarks}</TableCell>
                        <TableCell>
                          {item.marks != null ? `${Math.round((item.marks / item.maxMarks) * 100)}%` : "—"}
                        </TableCell>
                        <TableCell><span className="font-semibold">{item.grade ?? "—"}</span></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : null
      ) : (
        <div className="text-center py-16 text-muted-foreground border rounded-md border-dashed">
          <GraduationCap className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>Select a student to view their report card</p>
        </div>
      )}
    </div>
  );
}

// ─── Grade Config Tab ─────────────────────────────────────────────────────────

type GradeRow = { label: string; minPercent: string; maxPercent: string; gpa: string; colorHex: string };

function GradeConfigTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: configData, isLoading } = useGetGradeConfig({ query: { queryKey: getGetGradeConfigQueryKey() } });
  const saveConfig = useSaveGradeConfig({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetGradeConfigQueryKey() });
        toast({ title: "Grade configuration saved" });
      },
    },
  });

  const [items, setItems] = useState<GradeRow[]>([]);
  const initialized = useRef(false);

  useMemo(() => {
    if (configData !== undefined && !initialized.current) {
      const src = (configData as any[]);
      if (src.length > 0) {
        setItems(src.map((i: any) => ({
          label: i.label,
          minPercent: String(i.minPercent),
          maxPercent: String(i.maxPercent),
          gpa: String(i.gpa),
          colorHex: i.colorHex ?? "#cccccc",
        })));
      } else {
        setItems(DEFAULT_GRADE_CONFIG.map(i => ({
          label: i.label,
          minPercent: String(i.minPercent),
          maxPercent: String(i.maxPercent),
          gpa: String(i.gpa),
          colorHex: i.colorHex,
        })));
      }
      initialized.current = true;
    }
  }, [configData]);

  const update = (idx: number, field: keyof GradeRow, value: string) => {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  const handleSave = () => {
    saveConfig.mutate({
      data: {
        items: items.map(i => ({
          label: i.label,
          minPercent: Number(i.minPercent),
          maxPercent: Number(i.maxPercent),
          gpa: Number(i.gpa),
          colorHex: i.colorHex || null,
        })),
      },
    });
  };

  const resetToDefault = () => {
    initialized.current = false;
    setItems(DEFAULT_GRADE_CONFIG.map(i => ({
      label: i.label,
      minPercent: String(i.minPercent),
      maxPercent: String(i.maxPercent),
      gpa: String(i.gpa),
      colorHex: i.colorHex,
    })));
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Grade Band Configuration</h3>
          <p className="text-sm text-muted-foreground">Define grade labels, percentage ranges, and GPA values used in results and report cards.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={resetToDefault}>Reset Defaults</Button>
          <Button size="sm" onClick={handleSave} disabled={saveConfig.isPending}>
            {saveConfig.isPending ? "Saving…" : "Save Config"}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="border rounded-md bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Grade</TableHead>
                <TableHead>Min %</TableHead>
                <TableHead>Max %</TableHead>
                <TableHead>GPA</TableHead>
                <TableHead>Color</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                  <TableCell>
                    <Input value={item.label} onChange={e => update(idx, "label", e.target.value)} className="h-8 w-16 font-semibold" />
                  </TableCell>
                  <TableCell>
                    <Input type="number" value={item.minPercent} onChange={e => update(idx, "minPercent", e.target.value)} className="h-8 w-20" min={0} max={100} />
                  </TableCell>
                  <TableCell>
                    <Input type="number" value={item.maxPercent} onChange={e => update(idx, "maxPercent", e.target.value)} className="h-8 w-20" min={0} max={100} />
                  </TableCell>
                  <TableCell>
                    <Input type="number" value={item.gpa} onChange={e => update(idx, "gpa", e.target.value)} className="h-8 w-20" min={0} max={4} step={0.1} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <input type="color" value={item.colorHex} onChange={e => update(idx, "colorHex", e.target.value)} className="h-8 w-10 rounded cursor-pointer border" />
                      <div className="w-5 h-5 rounded-full border" style={{ backgroundColor: item.colorHex }} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="p-3 border-t">
            <Button
              variant="ghost" size="sm"
              onClick={() => setItems(prev => [...prev, { label: "", minPercent: "0", maxPercent: "100", gpa: "0", colorHex: "#cccccc" }])}
            >
              <Plus className="h-4 w-4 mr-1" />Add Grade Band
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Terms Management Tab ─────────────────────────────────────────────────────

type TermRecord = {
  id: string;
  name: string;
  academicYear?: string | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  resultDate?: string | Date | null;
  isCurrent: boolean;
  classId?: string | null;
  passingPercentage?: number | null;
  finalWeightage?: number | null;
  details?: string | null;
};

function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}
function toDateInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  return typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}

interface TermFormState {
  name: string; classId: string; passingPercentage: string; finalWeightage: string;
  startDate: string; endDate: string; resultDate: string; details: string; isCurrent: boolean;
}
const EMPTY_TERM: TermFormState = { name:"", classId:"", passingPercentage:"", finalWeightage:"", startDate:"", endDate:"", resultDate:"", details:"", isCurrent:false };
function termFromRecord(t: TermRecord): TermFormState {
  return { name:t.name, classId:t.classId??"", passingPercentage:t.passingPercentage!=null?String(t.passingPercentage):"", finalWeightage:t.finalWeightage!=null?String(t.finalWeightage):"", startDate:toDateInput(t.startDate), endDate:toDateInput(t.endDate), resultDate:toDateInput(t.resultDate), details:t.details??"", isCurrent:t.isCurrent };
}

function TermsManagementTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TermRecord | null>(null);
  const [form, setForm] = useState<TermFormState>(EMPTY_TERM);
  const [saving, setSaving] = useState(false);

  const { data: terms, isLoading } = useListTerms({ query: { queryKey: getListTermsQueryKey() } });
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const createTerm = useCreateTerm({ mutation: { onSuccess: () => { qc.invalidateQueries({ queryKey: getListTermsQueryKey() }); close_(); toast({ title: "Term created" }); }, onError: () => toast({ title: "Failed to save", variant: "destructive" }) } });

  function close_() { setOpen(false); setEditing(null); setForm(EMPTY_TERM); }
  function openNew() { setEditing(null); setForm(EMPTY_TERM); setOpen(true); }
  function openEdit(t: TermRecord) { setEditing(t); setForm(termFromRecord(t)); setOpen(true); }
  function setF(k: keyof TermFormState, v: string | boolean) { setForm(f => ({ ...f, [k]: v })); }

  async function handleSave() {
    if (!form.name.trim()) { toast({ title: "Term Name is required", variant: "destructive" }); return; }
    if (!form.startDate) { toast({ title: "Start Date is required", variant: "destructive" }); return; }
    if (!form.endDate) { toast({ title: "End Date is required", variant: "destructive" }); return; }
    const body: any = { name:form.name.trim(), classId:form.classId||null, passingPercentage:form.passingPercentage?Number(form.passingPercentage):null, finalWeightage:form.finalWeightage?Number(form.finalWeightage):null, startDate:new Date(form.startDate), endDate:new Date(form.endDate), resultDate:form.resultDate?new Date(form.resultDate):null, details:form.details||null, isCurrent:form.isCurrent };
    if (editing) {
      setSaving(true);
      await fetch(`/api/terms/${editing.id}`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body) });
      qc.invalidateQueries({ queryKey: getListTermsQueryKey() });
      setSaving(false); close_(); toast({ title: "Term updated" });
    } else {
      createTerm.mutate({ data: body });
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/terms/${id}`, { method:"DELETE" });
    qc.invalidateQueries({ queryKey: getListTermsQueryKey() });
    toast({ title: "Term deleted" });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Manage academic terms used across exams and marks entry.</p>
        <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Add Term</Button>
      </div>

      {isLoading ? <Skeleton className="h-48" /> : (
        <div className="border rounded-md bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Term Name</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Result Date</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Passing %</TableHead>
                <TableHead>Weightage %</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(terms as TermRecord[] | undefined)?.map(t => {
                const cls = classes?.find(c => c.id === t.classId);
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell className="text-sm">{fmtDate(t.startDate)} → {fmtDate(t.endDate)}</TableCell>
                    <TableCell className="text-sm">{fmtDate(t.resultDate)}</TableCell>
                    <TableCell className="text-sm">{cls?.name ?? "All classes"}</TableCell>
                    <TableCell className="text-sm">{t.passingPercentage != null ? `${t.passingPercentage}%` : "—"}</TableCell>
                    <TableCell className="text-sm">{t.finalWeightage != null ? `${t.finalWeightage}%` : "—"}</TableCell>
                    <TableCell>{t.isCurrent ? <Badge>Current</Badge> : <Badge variant="outline">Inactive</Badge>}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(t)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(t.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {(!terms || terms.length === 0) && (
                <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground">No terms yet. Add your first term.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={open} onOpenChange={v => { if (!v) close_(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Term" : "Add Term"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1">
              <Label>Class <span className="text-muted-foreground font-normal text-xs">(leave blank for all classes)</span></Label>
              <Select value={form.classId || "_none_"} onValueChange={v => setF("classId", v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="All classes" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— All classes —</SelectItem>
                  {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Passing %</Label>
              <Input type="number" min={0} max={100} placeholder="Passing Percentage" value={form.passingPercentage} onChange={e => setF("passingPercentage", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Final Weightage %</Label>
              <Input type="number" min={0} max={100} placeholder="Final Weightage %" value={form.finalWeightage} onChange={e => setF("finalWeightage", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Start Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.startDate} onChange={e => setF("startDate", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>End Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.endDate} onChange={e => setF("endDate", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Term Name <span className="text-destructive">*</span></Label>
              <Input placeholder="Term Name" value={form.name} onChange={e => setF("name", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Result Date</Label>
              <Input type="date" value={form.resultDate} onChange={e => setF("resultDate", e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Details</Label>
              <Textarea placeholder="About term..." rows={3} value={form.details} onChange={e => setF("details", e.target.value)} />
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input type="checkbox" id="termIsCurrent" checked={form.isCurrent} onChange={e => setF("isCurrent", e.target.checked)} className="rounded" />
              <Label htmlFor="termIsCurrent" className="cursor-pointer">Mark as current term</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={close_}>Cancel</Button>
            <Button onClick={handleSave} disabled={createTerm.isPending || saving} className="bg-green-600 hover:bg-green-700 text-white">
              {createTerm.isPending || saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ExamsPage() {
  const [tab, setTab] = useState("overview");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Examinations</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage tests, term exams, marks, results, and report cards</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap h-auto gap-1 justify-start">
          <TabsTrigger value="overview" className="text-xs gap-1"><LayoutDashboard className="h-3.5 w-3.5" />Overview</TabsTrigger>
          <TabsTrigger value="exams" className="text-xs gap-1"><ClipboardList className="h-3.5 w-3.5" />Exams</TabsTrigger>
          <TabsTrigger value="marks-entry" className="text-xs gap-1"><ClipboardList className="h-3.5 w-3.5" />Marks Entry</TabsTrigger>
          <TabsTrigger value="results" className="text-xs gap-1"><BarChart2 className="h-3.5 w-3.5" />Results & Ranks</TabsTrigger>
          <TabsTrigger value="report-cards" className="text-xs gap-1"><Award className="h-3.5 w-3.5" />Report Cards</TabsTrigger>
          <TabsTrigger value="grade-config" className="text-xs gap-1"><Settings2 className="h-3.5 w-3.5" />Grade Config</TabsTrigger>
        </TabsList>

        <Separator className="my-4" />

        <TabsContent value="overview"><OverviewTab onTabChange={setTab} /></TabsContent>
        <TabsContent value="exams"><ExamListTab category="test" /></TabsContent>
        <TabsContent value="term-exams"><TermsManagementTab /></TabsContent>
        <TabsContent value="marks-entry"><MarksEntryTab /></TabsContent>
        <TabsContent value="results"><ResultsTab /></TabsContent>
        <TabsContent value="report-cards"><ReportCardsTab /></TabsContent>
        <TabsContent value="grade-config"><GradeConfigTab /></TabsContent>
      </Tabs>
    </div>
  );
}
