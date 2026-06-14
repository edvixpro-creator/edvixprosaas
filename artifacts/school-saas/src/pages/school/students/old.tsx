import { useState, useMemo } from "react";
import { StudentAvatar } from "./student-avatar";
import * as XLSX from "xlsx";
import {
  useListStudents,
  getListStudentsQueryKey,
  useUpdateStudent,
  useListClasses,
  getListClassesQueryKey,
} from "@workspace/api-client-react";
import type { Student } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { toStudentInput, formatDate } from "./student-status";
import {
  BookOpen,
  GraduationCap,
  Search,
  Download,
  Users,
  Filter,
  RotateCcw,
  Star,
  UserCheck,
  Layers,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  active:      "bg-emerald-100 text-emerald-700",
  withdrawn:   "bg-orange-100 text-orange-700",
  inactive:    "bg-red-100 text-red-700",
  alumni:      "bg-blue-100 text-blue-700",
  graduated:   "bg-purple-100 text-purple-700",
  transferred: "bg-yellow-100 text-yellow-700",
};

const STATUSES_TO_SET = [
  { value: "graduated",   label: "Graduated" },
  { value: "alumni",      label: "Alumni" },
  { value: "transferred", label: "Transferred" },
  { value: "inactive",    label: "Inactive" },
];

export default function OldStudentsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: students, isLoading } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: classes = [] } = useListClasses({
    query: { queryKey: getListClassesQueryKey() },
  });
  const updateStudent = useUpdateStudent();

  const [selectedClass, setSelectedClass] = useState("all");
  const [searchType, setSearchType]       = useState("default");
  const [search, setSearch]               = useState("");
  const [markOpen, setMarkOpen]           = useState(false);
  const [markStudentId, setMarkStudentId] = useState("");
  const [markStatus, setMarkStatus]       = useState("graduated");
  const [marking, setMarking]             = useState(false);
  const [reinstating, setReinstating]     = useState<string | null>(null);

  const [advSearchOpen, setAdvSearchOpen] = useState(false);
  const [advGender, setAdvGender]         = useState("all");
  const [advGuardian, setAdvGuardian]     = useState("");
  const [advFromDate, setAdvFromDate]     = useState("");
  const [advToDate, setAdvToDate]         = useState("");

  const all = useMemo(() => students ?? [], [students]);

  const old = useMemo(
    () =>
      [...all.filter((s) => s.status !== "active" && s.status !== "withdrawn")]
        .sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime()),
    [all],
  );

  const activeStudents = useMemo(() => all.filter((s) => s.status === "active"), [all]);

  const stats = useMemo(() => ({
    total:       old.length,
    graduated:   old.filter((s) => s.status === "graduated").length,
    alumni:      old.filter((s) => s.status === "alumni").length,
    transferred: old.filter((s) => s.status === "transferred" || s.status === "inactive").length,
  }), [old]);

  const filtered = useMemo(() => {
    let list = old;
    if (selectedClass !== "all") list = list.filter((s) => s.classId === selectedClass);
    if (advGender !== "all") list = list.filter((s) => (s.gender ?? "").toLowerCase() === advGender.toLowerCase());
    if (advGuardian.trim()) list = list.filter((s) => (s.guardianName ?? "").toLowerCase().includes(advGuardian.trim().toLowerCase()));
    if (advFromDate) list = list.filter((s) => s.enrolledAt >= advFromDate);
    if (advToDate) list = list.filter((s) => s.enrolledAt <= advToDate + "T23:59:59.999Z");
    const term = search.trim().toLowerCase();
    if (!term) return list;
    if (searchType === "name")
      return list.filter((s) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(term));
    if (searchType === "class")
      return list.filter((s) => (s.className ?? "").toLowerCase().includes(term));
    if (searchType === "admission")
      return list.filter((s) => (s.admissionNo ?? "").toLowerCase().includes(term));
    return list.filter(
      (s) =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(term) ||
        (s.admissionNo ?? "").toLowerCase().includes(term) ||
        (s.className ?? "").toLowerCase().includes(term) ||
        (s.guardianName ?? "").toLowerCase().includes(term),
    );
  }, [old, selectedClass, search, searchType, advGender, advGuardian, advFromDate, advToDate]);

  const selectedMarkStudent = useMemo(
    () => activeStudents.find((s) => s.id === markStudentId),
    [activeStudents, markStudentId],
  );

  const handleMark = () => {
    if (!selectedMarkStudent) return;
    setMarking(true);
    updateStudent.mutate(
      { studentId: selectedMarkStudent.id, data: toStudentInput(selectedMarkStudent, markStatus as Student["status"]) },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
          toast({ title: `${selectedMarkStudent.firstName} ${selectedMarkStudent.lastName} marked as ${markStatus}.` });
          setMarkOpen(false);
          setMarkStudentId("");
          setMarking(false);
        },
        onError: () => {
          toast({ title: "Could not update student", variant: "destructive" });
          setMarking(false);
        },
      },
    );
  };

  const handleReinstate = (student: Student) => {
    setReinstating(student.id);
    updateStudent.mutate(
      { studentId: student.id, data: toStudentInput(student, "active") },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
          toast({ title: `${student.firstName} ${student.lastName} reinstated as active.` });
          setReinstating(null);
        },
        onError: () => {
          toast({ title: "Could not reinstate student", variant: "destructive" });
          setReinstating(null);
        },
      },
    );
  };

  const exportExcel = () => {
    const rows = filtered.map((s, i) => ({
      "Sr.":             i + 1,
      "Student Name":    `${s.firstName} ${s.lastName}`,
      "Father/Guardian": s.guardianName ?? "",
      "Class":           s.className ?? "",
      "Admission No":    s.admissionNo ?? "",
      "Enrolled Date":   formatDate(s.enrolledAt),
      "Status":          s.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Old Students");
    XLSX.writeFile(wb, "old_students_register.xlsx");
  };

  return (
    <div className="space-y-4">

      {/* ── Toolbar ── */}
      <div className="flex flex-wrap gap-2">
        <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-slate-700 to-slate-800 shadow-sm hover:from-slate-800 hover:to-slate-900 transition-all">
          <BookOpen size={15} />
          Old Students Register
        </button>
        <button
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-purple-700 shadow-sm hover:from-purple-700 hover:to-purple-800 transition-all"
          onClick={() => { setMarkOpen(true); setMarkStudentId(""); setMarkStatus("graduated"); }}
        >
          <GraduationCap size={15} />
          Mark as Graduated / Alumni
        </button>
      </div>

      {/* ── Stats cards ── */}
      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-100 to-blue-200">
              <Users size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
              <p className="text-xs text-slate-500">Total Old Students</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-100 to-purple-200">
              <GraduationCap size={18} className="text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-800">{stats.graduated}</p>
              <p className="text-xs text-slate-500">Graduated</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-sky-100 to-sky-200">
              <Star size={18} className="text-sky-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-800">{stats.alumni}</p>
              <p className="text-xs text-slate-500">Alumni</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-yellow-100 to-yellow-200">
              <Layers size={18} className="text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-800">{stats.transferred}</p>
              <p className="text-xs text-slate-500">Transferred / Inactive</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Filter card ── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-4 py-3">
          <h2 className="text-sm font-semibold text-white tracking-wide">
            Old Students Register — Session {new Date().getFullYear()}
          </h2>
        </div>
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="w-44 rounded-lg border-slate-200">
                <SelectValue placeholder="Select Class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={searchType} onValueChange={(v) => { setSearchType(v); setSearch(""); }}>
              <SelectTrigger className="w-44 rounded-lg border-slate-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Default Search</SelectItem>
                <SelectItem value="name">By Name</SelectItem>
                <SelectItem value="class">By Class</SelectItem>
                <SelectItem value="admission">By Admission No</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <Input
                placeholder={
                  searchType === "name"      ? "Search by name..."         :
                  searchType === "class"     ? "Search by class..."        :
                  searchType === "admission" ? "Search by admission no..." : "Search..."
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-56 rounded-lg border-slate-200"
              />
            </div>

            <button className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 transition-all shadow-sm">
              <Search size={14} />Search
            </button>
            <button
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border transition-all ${advSearchOpen ? "bg-teal-50 border-teal-400 text-teal-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              onClick={() => setAdvSearchOpen((o) => !o)}
            >
              <Filter size={14} />Advance Search
              {advSearchOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
            <button
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 ml-auto disabled:opacity-50 transition-all"
              onClick={exportExcel}
              disabled={filtered.length === 0}
            >
              <Download size={14} />Export
            </button>
          </div>

          {advSearchOpen && (
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-slate-500">Gender</Label>
                <Select value={advGender} onValueChange={setAdvGender}>
                  <SelectTrigger className="h-8 text-sm rounded-lg border-slate-200"><SelectValue placeholder="All Genders" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Genders</SelectItem>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-500">Guardian Name</Label>
                <Input value={advGuardian} onChange={(e) => setAdvGuardian(e.target.value)} placeholder="Guardian name..." className="h-8 text-sm rounded-lg border-slate-200" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-500">Enrolled From</Label>
                <Input type="date" value={advFromDate} onChange={(e) => setAdvFromDate(e.target.value)} className="h-8 text-sm rounded-lg border-slate-200" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-500">Enrolled To</Label>
                <Input type="date" value={advToDate} onChange={(e) => setAdvToDate(e.target.value)} className="h-8 text-sm rounded-lg border-slate-200" />
              </div>
              <div className="flex items-end">
                <button
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-600 hover:bg-white transition-all"
                  onClick={() => { setAdvGender("all"); setAdvGuardian(""); setAdvFromDate(""); setAdvToDate(""); }}
                >
                  Clear Filters
                </button>
              </div>
            </div>
          )}

          {!isLoading && (
            <p className="text-sm text-slate-500">
              <span className="font-semibold text-slate-700">{filtered.length}</span>{" "}
              record{filtered.length !== 1 ? "s" : ""}
              {search && <span className="ml-1">(filtered from {old.length} total)</span>}
            </p>
          )}
        </div>
      </div>

      {/* ── Table ── */}
      {isLoading ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (
        <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-700 hover:to-slate-800">
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold w-12">Sr.</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Student Name</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Father/Guardian</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Class</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Admission No</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Enrolled Date</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Status</TableHead>
                <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Options</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s, idx) => (
                <TableRow
                  key={s.id}
                  className={`transition-colors hover:bg-blue-50/40 ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}`}
                >
                  <TableCell className="text-slate-400 text-sm">{idx + 1}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <StudentAvatar photoUrl={s.photoUrl} gender={s.gender} />
                      <span className="font-medium text-blue-600 text-sm cursor-pointer hover:underline">
                        {s.firstName} {s.lastName}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-slate-500">{s.guardianName ?? "—"}</TableCell>
                  <TableCell className="text-sm text-slate-700">{s.className ?? "—"}</TableCell>
                  <TableCell className="text-sm font-mono text-slate-600">{s.admissionNo ?? "—"}</TableCell>
                  <TableCell className="text-sm text-slate-600">{formatDate(s.enrolledAt)}</TableCell>
                  <TableCell>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${STATUS_COLORS[s.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {s.status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <button
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 transition-all"
                      disabled={reinstating === s.id}
                      onClick={() => handleReinstate(s)}
                    >
                      <RotateCcw size={12} />
                      {reinstating === s.id ? "Reinstating..." : "Reinstate"}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16 text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <GraduationCap size={36} className="text-slate-200" />
                      <p className="font-medium text-slate-400">No old student records found</p>
                      {search && <p className="text-sm text-slate-400">Try adjusting your search or class filter</p>}
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ── Mark as Graduated / Alumni Dialog ── */}
      <Dialog open={markOpen} onOpenChange={(o) => { if (!o) setMarkOpen(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GraduationCap size={18} className="text-purple-600" />
              Mark Student as Old
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Select Student <span className="text-red-500">*</span></Label>
              <Select value={markStudentId} onValueChange={setMarkStudentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select an active student..." />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {activeStudents.length === 0 ? (
                    <div className="py-4 text-center text-sm text-muted-foreground">
                      No active students
                    </div>
                  ) : (
                    activeStudents.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}
                        {s.className ? ` — ${s.className}` : ""}
                        {s.admissionNo ? ` (${s.admissionNo})` : ""}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {selectedMarkStudent && (
              <div className="rounded-xl bg-purple-50 border border-purple-200 p-3 text-sm space-y-1">
                <p className="font-semibold text-purple-800">
                  {selectedMarkStudent.firstName} {selectedMarkStudent.lastName}
                </p>
                <p className="text-purple-700">Class: {selectedMarkStudent.className ?? "—"}</p>
                <p className="text-purple-700">Admission No: {selectedMarkStudent.admissionNo ?? "—"}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>New Status <span className="text-red-500">*</span></Label>
              <Select value={markStatus} onValueChange={setMarkStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES_TO_SET.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkOpen(false)}>Cancel</Button>
            <button
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 disabled:opacity-50 transition-all"
              disabled={!markStudentId || marking}
              onClick={handleMark}
            >
              <UserCheck size={14} />
              {marking ? "Saving..." : "Confirm"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
