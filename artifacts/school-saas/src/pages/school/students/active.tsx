import { useState, useMemo, useRef, lazy, Suspense } from "react";
import { StudentAvatar } from "./student-avatar";
import * as XLSX from "xlsx";
import {
  useListStudents,
  getListStudentsQueryKey,
  useUpdateStudent,
  useListClasses,
  getListClassesQueryKey,
  useListSections,
  getListSectionsQueryKey,
  useListFeeInvoices,
} from "@workspace/api-client-react";
import type { Student, StudentInput } from "@workspace/api-client-react";
import { StudentFullEditForm } from "./student-full-form";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { toStudentInput } from "./student-status";
import { RemarkBadge } from "@/components/remark-badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Users,
  Pencil,
  MessageSquare,
  Upload,
  Search,
  Filter,
  Printer,
  Mail,
  MoreVertical,
  UserX,
  UserCheck,
  X,
  Save,
  RotateCcw,
  BarChart2,
  Trash2,
} from "lucide-react";

const StudentAnalysisPage = lazy(() => import("../performance/student-analysis"));

const GENDER_OPTIONS = ["Male", "Female", "Other"];

const PRIMARY_FIELDS = [
  { value: "admissionNo", label: "Admission No" },
  { value: "studentName", label: "Student Name" },
  { value: "email", label: "Email" },
];

const UPLOAD_DATA_COLUMNS = [
  { value: "studentName", label: "Student Name" },
  { value: "guardianName", label: "Guardian Name" },
  { value: "guardianPhone", label: "Guardian Phone" },
  { value: "guardianEmail", label: "Guardian Email" },
  { value: "gender", label: "Gender" },
  { value: "admissionNo", label: "Admission No" },
  { value: "email", label: "Email" },
  { value: "dateOfBirth", label: "Date of Birth" },
];

function colLabel(key: string) {
  return UPLOAD_DATA_COLUMNS.find((c) => c.value === key)?.label ?? key;
}

function primaryLabel(key: string) {
  return PRIMARY_FIELDS.find((f) => f.value === key)?.label ?? key;
}

function applyRowToStudent(student: Student, row: Record<string, string>, columns: string[]): ReturnType<typeof toStudentInput> {
  const base = toStudentInput(student, student.status);
  const updated = { ...base };
  for (const col of columns) {
    const val = row[colLabel(col)]?.trim() ?? "";
    if (col === "studentName") {
      const parts = val.split(/\s+/);
      updated.firstName = parts[0] ?? base.firstName;
      updated.lastName = parts.slice(1).join(" ") || base.lastName;
    } else if (col === "guardianName") updated.guardianName = val || null;
    else if (col === "guardianPhone") updated.guardianPhone = val || null;
    else if (col === "guardianEmail") updated.guardianEmail = val || null;
    else if (col === "gender") updated.gender = val || null;
    else if (col === "admissionNo") updated.admissionNo = val || null;
    else if (col === "email") updated.email = val || null;
    else if (col === "dateOfBirth") updated.dateOfBirth = val || null;
  }
  return updated;
}

function matchStudent(students: Student[], primary: string, row: Record<string, string>): Student | undefined {
  const val = (row[primaryLabel(primary)] ?? "").trim().toLowerCase();
  if (!val) return undefined;
  return students.find((s) => {
    if (primary === "admissionNo") return (s.admissionNo ?? "").toLowerCase() === val;
    if (primary === "studentName") return `${s.firstName} ${s.lastName}`.toLowerCase() === val;
    if (primary === "email") return (s.email ?? "").toLowerCase() === val;
    return false;
  });
}

function downloadSampleFile(primary: string, columns: string[]) {
  const headers = [primaryLabel(primary), ...columns.filter((c) => c !== primary).map(colLabel)];
  const ws = XLSX.utils.aoa_to_sheet([headers, headers.map(() => "")]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Students");
  XLSX.writeFile(wb, "student_update_sample.xlsx");
}

const BULK_FIELDS: { value: string; label: string }[] = [
  { value: "studentName", label: "Student Name" },
  { value: "guardianName", label: "Guardian Name" },
  { value: "guardianPhone", label: "Guardian Phone" },
  { value: "guardianEmail", label: "Guardian Email" },
  { value: "class", label: "Class" },
  { value: "gender", label: "Gender" },
  { value: "admissionNo", label: "Admission No" },
  { value: "email", label: "Email" },
];

function getFieldValue(student: Student, field: string): string {
  switch (field) {
    case "studentName": return `${student.firstName} ${student.lastName}`;
    case "guardianName": return student.guardianName ?? "";
    case "guardianPhone": return student.guardianPhone ?? "";
    case "guardianEmail": return student.guardianEmail ?? "";
    case "class": return student.classId ?? "";
    case "gender": return student.gender ?? "";
    case "admissionNo": return student.admissionNo ?? "";
    case "email": return student.email ?? "";
    default: return "";
  }
}

function applyFieldEdit(
  student: Student,
  field: string,
  value: string,
  classes: { id: string; name: string }[],
): ReturnType<typeof toStudentInput> {
  const base = toStudentInput(student, student.status);
  switch (field) {
    case "studentName": {
      const parts = value.trim().split(/\s+/);
      return { ...base, firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") || base.lastName };
    }
    case "guardianName": return { ...base, guardianName: value || null };
    case "guardianPhone": return { ...base, guardianPhone: value || null };
    case "guardianEmail": return { ...base, guardianEmail: value || null };
    case "class": {
      const cls = classes.find((c) => c.id === value);
      return { ...base, classId: value || null };
    }
    case "gender": return { ...base, gender: value || null };
    case "admissionNo": return { ...base, admissionNo: value || null };
    case "email": return { ...base, email: value || null };
    default: return base;
  }
}

type NameEdit = { firstName: string; lastName: string };

function BulkFieldCell({
  student,
  field,
  classes,
  value,
  onChange,
}: {
  student: Student;
  field: string;
  classes: { id: string; name: string }[];
  value: string;
  onChange: (val: string) => void;
}) {
  if (field === "class") {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 text-xs">
          <SelectValue placeholder="Select class" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_none">— None —</SelectItem>
          {classes.map((c) => (
            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  if (field === "gender") {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 text-xs">
          <SelectValue placeholder="Select gender" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_none">— None —</SelectItem>
          {GENDER_OPTIONS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  }
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 text-xs"
      type={field === "guardianEmail" || field === "email" ? "email" : "text"}
    />
  );
}

export default function ActiveStudentsPage() {
  const [search, setSearch] = useState("");
  const [searchType, setSearchType] = useState("default");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [listOpen, setListOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [perfStudentId, setPerfStudentId] = useState<string | null>(null);
  const [deleteStudentId, setDeleteStudentId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkField, setBulkField] = useState("studentName");
  const [bulkClass, setBulkClass] = useState("all");
  const [bulkSearch, setBulkSearch] = useState("");
  const [bulkEdits, setBulkEdits] = useState<Record<string, string>>({});
  const [bulkSaving, setBulkSaving] = useState(false);

  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [uploadPrimary, setUploadPrimary] = useState("");
  const [uploadColumns, setUploadColumns] = useState<string[]>([]);
  const [uploadFileName, setUploadFileName] = useState("");
  const [uploadRows, setUploadRows] = useState<Record<string, string>[]>([]);
  const [uploadProcessing, setUploadProcessing] = useState(false);
  const [uploadColsOpen, setUploadColsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [advSearchOpen, setAdvSearchOpen] = useState(false);
  const [advClass, setAdvClass] = useState("all");
  const [advGender, setAdvGender] = useState("all");
  const [advGuardian, setAdvGuardian] = useState("");
  const [advFromDate, setAdvFromDate] = useState("");
  const [advToDate, setAdvToDate] = useState("");

  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: students, isLoading } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: classes = [] } = useListClasses(
    { query: { queryKey: getListClassesQueryKey() } },
  );
  const { data: sections = [] } = useListSections(undefined, {
    query: { queryKey: getListSectionsQueryKey() },
  });
  const { data: allInvoices = [] } = useListFeeInvoices({});

  const feeBalanceMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const inv of allInvoices) {
      const bal = inv.amount - (inv.amountPaid ?? 0) - (inv.concessionAmount ?? 0);
      if (bal > 0) map[inv.studentId] = (map[inv.studentId] ?? 0) + bal;
    }
    return map;
  }, [allInvoices]);

  const tFeeMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const inv of allInvoices) {
      const decided = inv.amount - (inv.concessionAmount ?? 0);
      map[inv.studentId] = (map[inv.studentId] ?? 0) + decided;
    }
    return map;
  }, [allInvoices]);

  const updateStudent = useUpdateStudent();

  const active = (students ?? []).filter((s) => s.status === "active");

  const filtered = useMemo(() => {
    let list = active;
    if (advClass !== "all") list = list.filter((s) => s.classId === advClass);
    if (advGender !== "all") list = list.filter((s) => (s.gender ?? "").toLowerCase() === advGender.toLowerCase());
    if (advGuardian.trim()) list = list.filter((s) => (s.guardianName ?? "").toLowerCase().includes(advGuardian.trim().toLowerCase()));
    if (advFromDate) list = list.filter((s) => s.enrolledAt >= advFromDate);
    if (advToDate) list = list.filter((s) => s.enrolledAt <= advToDate + "T23:59:59.999Z");
    const term = search.trim().toLowerCase();
    if (!term) return list;
    if (searchType === "name") return list.filter((s) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(term));
    if (searchType === "class") return list.filter((s) => (s.className ?? "").toLowerCase().includes(term));
    if (searchType === "admission") return list.filter((s) => (s.admissionNo ?? "").toLowerCase().includes(term));
    return list.filter((s) =>
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(term) ||
      (s.admissionNo ?? "").toLowerCase().includes(term) ||
      (s.guardianName ?? "").toLowerCase().includes(term) ||
      (s.className ?? "").toLowerCase().includes(term)
    );
  }, [active, search, searchType, advClass, advGender, advGuardian, advFromDate, advToDate]);

  const bulkResults = useMemo(() => {
    const term = bulkSearch.trim().toLowerCase();
    return active.filter((s) => {
      const byClass = bulkClass === "all" || s.classId === bulkClass;
      if (!byClass) return false;
      if (!term) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(term) ||
        (s.admissionNo ?? "").toLowerCase().includes(term)
      );
    });
  }, [active, bulkClass, bulkSearch]);

  const dirtyCount = Object.keys(bulkEdits).length;

  const getBulkCellValue = (studentId: string, student: Student) =>
    bulkEdits[studentId] !== undefined
      ? bulkEdits[studentId]
      : getFieldValue(student, bulkField);

  const onBulkFieldChange = (field: string) => {
    setBulkField(field);
    setBulkEdits({});
  };

  const onBulkCellChange = (studentId: string, student: Student, val: string) => {
    const original = getFieldValue(student, bulkField);
    setBulkEdits((prev) => {
      const next = { ...prev };
      if (val === original) {
        delete next[studentId];
      } else {
        next[studentId] = val;
      }
      return next;
    });
  };

  const resetRowEdit = (studentId: string) => {
    setBulkEdits((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
  };

  const saveAllBulkEdits = async () => {
    const dirty = Object.entries(bulkEdits);
    if (dirty.length === 0) return;
    setBulkSaving(true);

    const results = await Promise.allSettled(
      dirty.map(([studentId, value]) => {
        const student = active.find((s) => s.id === studentId);
        if (!student) return Promise.resolve();
        const effectiveValue = value === "_none" ? "" : value;
        const data = applyFieldEdit(student, bulkField, effectiveValue, classes);
        return new Promise<void>((resolve, reject) =>
          updateStudent.mutate({ studentId, data }, { onSuccess: () => resolve(), onError: reject }),
        );
      }),
    );

    const failed = results.filter((r) => r.status === "rejected").length;
    const succeeded = results.length - failed;

    await queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
    setBulkEdits({});
    setBulkSaving(false);

    if (failed === 0) {
      toast({ title: `${succeeded} student${succeeded !== 1 ? "s" : ""} updated successfully.` });
    } else {
      toast({
        title: `${succeeded} updated, ${failed} failed.`,
        variant: "destructive",
      });
    }
  };

  const allChecked = filtered.length > 0 && selected.size === filtered.length;
  const toggleAll = (checked: boolean) =>
    setSelected(checked ? new Set(filtered.map((s) => s.id)) : new Set());
  const toggleOne = (id: string, checked: boolean) => {
    const next = new Set(selected);
    checked ? next.add(id) : next.delete(id);
    setSelected(next);
  };

  const handleDelete = async () => {
    if (!deleteStudentId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/students/${deleteStudentId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
      toast({ title: "Student deleted successfully." });
      setDeleteStudentId(null);
    } catch {
      toast({ title: "Could not delete student", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const changeStatus = (student: Student, status: string, label: string) => {
    updateStudent.mutate(
      { studentId: student.id, data: toStudentInput(student, status) },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
          toast({ title: `${student.firstName} ${student.lastName} ${label}.` });
        },
        onError: () => toast({ title: "Could not update student", variant: "destructive" }),
      },
    );
  };

  const bulkWithdraw = () => {
    active.filter((s) => selected.has(s.id)).forEach((s) => changeStatus(s, "withdrawn", "marked as withdrawn"));
    setSelected(new Set());
  };

  const handleEdit = (data: StudentInput) => {
    if (!editStudent) return;
    updateStudent.mutate({ studentId: editStudent.id, data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
        toast({ title: "Student updated." });
        setEditStudent(null);
      },
      onError: () => toast({ title: "Could not update student", variant: "destructive" }),
    });
  };

  const parseUploadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });
        setUploadRows(rows);
      } catch {
        toast({ title: "Could not parse file. Please upload a valid Excel or CSV file.", variant: "destructive" });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const processUpload = async () => {
    if (!uploadPrimary || uploadColumns.length === 0 || uploadRows.length === 0) return;
    setUploadProcessing(true);
    const toUpdate = uploadRows
      .map((row) => ({ row, student: matchStudent(active, uploadPrimary, row) }))
      .filter((r): r is { row: Record<string, string>; student: Student } => !!r.student);

    const results = await Promise.allSettled(
      toUpdate.map(({ row, student }) => {
        const data = applyRowToStudent(student, row, uploadColumns);
        return new Promise<void>((resolve, reject) =>
          updateStudent.mutate({ studentId: student.id, data }, { onSuccess: () => resolve(), onError: reject }),
        );
      }),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    const succeeded = results.length - failed;
    await queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
    setUploadProcessing(false);
    if (failed === 0) {
      toast({ title: `${succeeded} student${succeeded !== 1 ? "s" : ""} updated from file.` });
      setUploadRows([]);
      setUploadFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      toast({ title: `${succeeded} updated, ${failed} failed.`, variant: "destructive" });
    }
  };

  const matchedCount = useMemo(
    () => uploadRows.filter((row) => !!matchStudent(active, uploadPrimary, row)).length,
    [uploadRows, active, uploadPrimary],
  );

  const year = new Date().getFullYear();
  const selectedFieldLabel = BULK_FIELDS.find((f) => f.value === bulkField)?.label ?? "Field";

  /* ── Inline full edit form ─────────────────────────────────── */
  if (editStudent) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setEditStudent(null)}>
            ← Back to Students
          </Button>
          <h2 className="text-xl font-semibold">
            Edit Student — {editStudent.firstName} {editStudent.lastName}
          </h2>
        </div>
        <StudentFullEditForm
          initial={editStudent}
          classes={classes}
          sections={sections.map(s => ({ id: s.id, name: s.name, classId: s.classId }))}
          onSave={handleEdit}
          onCancel={() => setEditStudent(null)}
          saving={updateStudent.isPending}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setListOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-sm transition-all"
        >
          <Users size={14} /> Students
        </button>
        <button
          onClick={() => { setBulkEditOpen((o) => !o); setBulkEdits({}); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${bulkEditOpen ? "bg-gradient-to-r from-blue-700 to-indigo-800" : "bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"}`}
        >
          <Pencil size={14} /> Edit Bulk Students
        </button>
        <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-sm transition-all">
          <MessageSquare size={14} /> Send SMS
        </button>
        <button
          onClick={() => { setUploadPanelOpen((o) => !o); setBulkEditOpen(false); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${uploadPanelOpen ? "bg-gradient-to-r from-orange-700 to-amber-800" : "bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700"}`}
        >
          <Upload size={14} /> Update Data (Via File)
        </button>
      </div>

      {/* Inline Student List Panel */}
      {listOpen && (
        <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b bg-[#1e3a5f]">
            <h3 className="text-white font-semibold text-sm">Active Students</h3>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:text-white hover:bg-white/20"
              onClick={() => setListOpen(false)}
            >
              <X size={14} className="mr-1" /> Close
            </Button>
          </div>
          <div className="p-4">
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                    <TableHead className="text-white">Student Name</TableHead>
                    <TableHead className="text-white">Adm/GR No</TableHead>
                    <TableHead className="text-white">Roll No</TableHead>
                    <TableHead className="text-white">Class</TableHead>
                    <TableHead className="text-white">Gender</TableHead>
                    <TableHead className="text-white">Guardian</TableHead>
                    <TableHead className="text-white text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <StudentAvatar photoUrl={student.photoUrl} gender={student.gender} feeBalance={feeBalanceMap[student.id] ?? 0} />
                          <span>{student.firstName} {student.lastName}</span>
                          <RemarkBadge studentId={student.id} onClick={() => setPerfStudentId(student.id)} />
                        </div>
                      </TableCell>
                      <TableCell>{student.admissionNo ?? "-"}</TableCell>
                      <TableCell>{(student as any).classRollNo ?? "-"}</TableCell>
                      <TableCell>{student.className ?? "-"}</TableCell>
                      <TableCell>{student.gender ?? "-"}</TableCell>
                      <TableCell>{student.guardianName ?? "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-purple-500 hover:text-purple-700 hover:bg-purple-50"
                            title="Performance Analysis"
                            onClick={() => setPerfStudentId(student.id)}
                          >
                            <BarChart2 size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-gray-500"
                            onClick={() => { setListOpen(false); setEditStudent(student); }}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-gray-500"
                            onClick={() => { setListOpen(false); navigate(`/students/active/${student.id}`); }}
                          >
                            <UserCheck size={14} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No active students found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Edit Panel */}
      {bulkEditOpen && (
        <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
          {/* Filter bar */}
          <div className="p-4 border-b">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="space-y-1 min-w-[180px]">
                <Label className="text-sm font-medium">
                  Field <span className="text-red-500">*</span>
                </Label>
                <Select value={bulkField} onValueChange={onBulkFieldChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BULK_FIELDS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 min-w-[180px]">
                <Label className="text-sm font-medium">Class</Label>
                <Select value={bulkClass} onValueChange={setBulkClass}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 flex-1 min-w-[200px]">
                <Label className="text-sm font-medium">Search student</Label>
                <div className="relative">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search Text"
                    value={bulkSearch}
                    onChange={(e) => setBulkSearch(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>

              {dirtyCount > 0 && (
                <Button
                  className="bg-green-600 hover:bg-green-700 text-white gap-2"
                  onClick={saveAllBulkEdits}
                  disabled={bulkSaving}
                >
                  <Save size={14} />
                  {bulkSaving ? "Saving..." : `Save ${dirtyCount} Change${dirtyCount !== 1 ? "s" : ""}`}
                </Button>
              )}
              {dirtyCount > 0 && (
                <Button variant="outline" onClick={() => setBulkEdits({})} disabled={bulkSaving}>
                  <RotateCcw size={14} className="mr-1" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* Results table */}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                  <TableHead className="text-white font-semibold w-10">Sr.</TableHead>
                  <TableHead className="text-white font-semibold">Student Name</TableHead>
                  <TableHead className="text-white font-semibold">Class</TableHead>
                  <TableHead className="text-white font-semibold">Adm. No</TableHead>
                  <TableHead className="text-white font-semibold min-w-[220px]">
                    {selectedFieldLabel}
                    {dirtyCount > 0 && (
                      <Badge className="ml-2 bg-yellow-400 text-yellow-900 text-xs">{dirtyCount} changed</Badge>
                    )}
                  </TableHead>
                  <TableHead className="text-white font-semibold w-16"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bulkResults.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                      {bulkSearch ? `No students match "${bulkSearch}"` : "No active students in selected class"}
                    </TableCell>
                  </TableRow>
                ) : (
                  bulkResults.map((student, idx) => {
                    const isDirty = bulkEdits[student.id] !== undefined;
                    return (
                      <TableRow
                        key={student.id}
                        className={isDirty ? "bg-yellow-50" : idx % 2 === 0 ? "bg-white" : "bg-gray-50"}
                      >
                        <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                        <TableCell className="font-medium text-sm">
                          {student.firstName} {student.lastName}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {student.className ?? "-"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {student.admissionNo}
                        </TableCell>
                        <TableCell>
                          <BulkFieldCell
                            student={student}
                            field={bulkField}
                            classes={classes}
                            value={getBulkCellValue(student.id, student)}
                            onChange={(val) => onBulkCellChange(student.id, student, val)}
                          />
                        </TableCell>
                        <TableCell>
                          {isDirty && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              title="Undo change"
                              onClick={() => resetRowEdit(student.id)}
                            >
                              <RotateCcw size={12} />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {bulkResults.length > 0 && (
            <div className="px-4 py-3 border-t bg-gray-50 flex items-center justify-between text-sm text-muted-foreground">
              <span>{bulkResults.length} student{bulkResults.length !== 1 ? "s" : ""} shown</span>
              {dirtyCount > 0 && (
                <Button
                  className="bg-green-600 hover:bg-green-700 text-white gap-2"
                  onClick={saveAllBulkEdits}
                  disabled={bulkSaving}
                >
                  <Save size={14} />
                  {bulkSaving ? "Saving..." : `Save ${dirtyCount} Change${dirtyCount !== 1 ? "s" : ""}`}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upload Data Panel */}
      {uploadPanelOpen && (
        <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
          {/* Header */}
          <div className="bg-[#3d4db7] px-4 py-3 flex items-center justify-between">
            <span className="text-white font-semibold text-sm">Update Student Data</span>
            <button onClick={() => setUploadPanelOpen(false)} className="text-white/80 hover:text-white">
              <X size={16} />
            </button>
          </div>

          <div className="p-6 flex flex-wrap gap-8">
            {/* Left: field selectors */}
            <div className="flex-1 min-w-[260px] space-y-4">
              <div className="space-y-1">
                <Label className="text-sm font-medium">
                  Primary Column <span className="text-red-500">*</span>
                </Label>
                <Select value={uploadPrimary} onValueChange={(v) => { setUploadPrimary(v); setUploadRows([]); setUploadFileName(""); }}>
                  <SelectTrigger className="w-full max-w-xs">
                    <SelectValue placeholder="Select primary field" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIMARY_FIELDS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-sm font-medium">
                  Data Columns <span className="text-red-500">*</span>
                </Label>
                <div className="relative max-w-xs">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between border rounded-md px-3 py-2 text-sm bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-ring"
                    onClick={() => setUploadColsOpen((o) => !o)}
                  >
                    <span className={uploadColumns.length === 0 ? "text-muted-foreground" : ""}>
                      {uploadColumns.length === 0
                        ? "Select columns"
                        : uploadColumns.map(colLabel).join(", ")}
                    </span>
                    <Filter size={14} className="text-muted-foreground ml-2 shrink-0" />
                  </button>
                  {uploadColsOpen && (
                    <div className="absolute z-50 top-full mt-1 w-full bg-white border rounded-md shadow-lg py-1 max-h-56 overflow-y-auto">
                      {UPLOAD_DATA_COLUMNS.filter((c) => c.value !== uploadPrimary).map((col) => (
                        <label key={col.value} className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer text-sm">
                          <Checkbox
                            checked={uploadColumns.includes(col.value)}
                            onCheckedChange={(checked) =>
                              setUploadColumns((prev) =>
                                checked ? [...prev, col.value] : prev.filter((c) => c !== col.value),
                              )
                            }
                          />
                          {col.label}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {uploadRows.length > 0 && uploadPrimary && uploadColumns.length > 0 && (
                <div className="space-y-3">
                  <div className="flex gap-3 text-sm">
                    <span className="px-2 py-1 bg-green-50 text-green-700 rounded border border-green-200">
                      {matchedCount} matched
                    </span>
                    <span className="px-2 py-1 bg-red-50 text-red-700 rounded border border-red-200">
                      {uploadRows.length - matchedCount} unmatched
                    </span>
                  </div>
                  <Button
                    className="bg-[#3d4db7] hover:bg-[#2f3d9e] text-white gap-2"
                    onClick={processUpload}
                    disabled={uploadProcessing || matchedCount === 0}
                  >
                    <Save size={14} />
                    {uploadProcessing ? "Processing..." : `Process ${matchedCount} Student${matchedCount !== 1 ? "s" : ""}`}
                  </Button>
                </div>
              )}
            </div>

            {/* Right: file upload box */}
            <div className="min-w-[320px] flex-1">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wide pb-2 border-b">
                  <div className="flex items-center gap-1">
                    <Upload size={12} />
                    Upload Excel File
                  </div>
                  {uploadPrimary && uploadColumns.length > 0 && (
                    <button
                      className="text-blue-600 hover:underline normal-case font-normal tracking-normal"
                      onClick={() => downloadSampleFile(uploadPrimary, uploadColumns)}
                    >
                      Download Sample File
                    </button>
                  )}
                </div>

                <p className="text-sm text-muted-foreground">Select excel file</p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose file
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {uploadFileName || "No file chosen"}
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadFileName(file.name);
                    parseUploadFile(file);
                  }}
                />

                {uploadRows.length > 0 && (
                  <p className="text-xs text-green-700 bg-green-50 rounded px-2 py-1">
                    {uploadRows.length} row{uploadRows.length !== 1 ? "s" : ""} loaded from file
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Preview table */}
          {uploadRows.length > 0 && uploadPrimary && uploadColumns.length > 0 && (
            <div className="border-t overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#1e3a5f] text-white">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Status</th>
                    <th className="px-3 py-2 text-left font-semibold">{primaryLabel(uploadPrimary)}</th>
                    {uploadColumns.filter((c) => c !== uploadPrimary).map((c) => (
                      <th key={c} className="px-3 py-2 text-left font-semibold">{colLabel(c)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {uploadRows.slice(0, 20).map((row, i) => {
                    const matched = !!matchStudent(active, uploadPrimary, row);
                    return (
                      <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                        <td className="px-3 py-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${matched ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                            {matched ? "Match" : "No match"}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-muted-foreground">{row[primaryLabel(uploadPrimary)]}</td>
                        {uploadColumns.filter((c) => c !== uploadPrimary).map((c) => (
                          <td key={c} className="px-3 py-1.5">{row[colLabel(c)]}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {uploadRows.length > 20 && (
                <p className="text-xs text-muted-foreground px-3 py-2 border-t">
                  Showing first 20 of {uploadRows.length} rows
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
          <span className="text-sm font-medium text-blue-800">
            {selected.size} student{selected.size !== 1 ? "s" : ""} selected
          </span>
          <Button
            size="sm"
            variant="outline"
            className="border-orange-400 text-orange-600 hover:bg-orange-50 gap-1 h-7 text-xs"
            onClick={bulkWithdraw}
          >
            <UserX size={12} />
            Withdraw Selected
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground h-7 text-xs ml-auto gap-1"
            onClick={() => setSelected(new Set())}
          >
            <X size={12} />
            Clear
          </Button>
        </div>
      )}

      {/* Search card */}
      {!bulkEditOpen && !uploadPanelOpen && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3 bg-gradient-to-r from-slate-700 to-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">Student List — Session {year}</h2>
              {!isLoading && (
                <p className="text-[11px] text-slate-300 mt-0.5">
                  <span className="font-semibold text-white">{filtered.length}</span> students enrolled
                  {search && <span className="ml-1 text-slate-400">(of {active.length} total)</span>}
                </p>
              )}
            </div>
            <Users size={18} className="text-slate-400" />
          </div>
          <div className="px-5 py-3 flex flex-wrap gap-2 items-center border-b border-slate-50">
            <Select value={searchType} onValueChange={(v) => { setSearchType(v); setSearch(""); }}>
              <SelectTrigger className="w-40 h-9 text-sm rounded-xl border-slate-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Default Search</SelectItem>
                <SelectItem value="name">By Name</SelectItem>
                <SelectItem value="class">By Class</SelectItem>
                <SelectItem value="admission">By Admission No</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
              <Input
                placeholder={
                  searchType === "name" ? "Search by name..." :
                  searchType === "class" ? "Search by class..." :
                  searchType === "admission" ? "Search by admission no..." : "Search..."
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-56 h-9 text-sm rounded-xl border-slate-200"
              />
            </div>
            <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-sm transition-all">
              <Search size={13} /> Search
            </button>
            <button
              onClick={() => setAdvSearchOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${advSearchOpen ? "bg-teal-50 border-teal-400 text-teal-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
            >
              <Filter size={13} /> Advance Search
            </button>
          </div>
          {advSearchOpen && (
            <div className="px-5 py-3 bg-slate-50/60 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Class</Label>
                <Select value={advClass} onValueChange={setAdvClass}>
                  <SelectTrigger className="h-8 text-sm rounded-xl border-slate-200"><SelectValue placeholder="All Classes" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Gender</Label>
                <Select value={advGender} onValueChange={setAdvGender}>
                  <SelectTrigger className="h-8 text-sm rounded-xl border-slate-200"><SelectValue placeholder="All Genders" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Genders</SelectItem>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Guardian</Label>
                <Input value={advGuardian} onChange={(e) => setAdvGuardian(e.target.value)} placeholder="Guardian name..." className="h-8 text-sm rounded-xl border-slate-200" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Enrolled From</Label>
                <Input type="date" value={advFromDate} onChange={(e) => setAdvFromDate(e.target.value)} className="h-8 text-sm rounded-xl border-slate-200" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Enrolled To</Label>
                <Input type="date" value={advToDate} onChange={(e) => setAdvToDate(e.target.value)} className="h-8 text-sm rounded-xl border-slate-200" />
              </div>
              <div className="flex items-end">
                <button
                  onClick={() => { setAdvClass("all"); setAdvGender("all"); setAdvGuardian(""); setAdvFromDate(""); setAdvToDate(""); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-500 hover:bg-slate-100 transition-all"
                >
                  <X size={11} /> Clear Filters
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main table */}
      {!bulkEditOpen && !uploadPanelOpen && (isLoading ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (
        <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-700 hover:to-slate-800">
                <TableHead className="text-white w-10">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(c) => toggleAll(!!c)}
                    className="border-white data-[state=checked]:bg-white data-[state=checked]:text-slate-800"
                  />
                </TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider w-12">Sr.</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Name</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Father Name</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">WhatsApp</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Class</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Group</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Comp.No</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">T.Fee</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Options</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((student, idx) => (
                <TableRow key={student.id} className={`border-b border-slate-50 transition-colors hover:bg-blue-50/40 ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}`}>
                  <TableCell>
                    <Checkbox
                      checked={selected.has(student.id)}
                      onCheckedChange={(c) => toggleOne(student.id, !!c)}
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <StudentAvatar photoUrl={student.photoUrl} gender={student.gender} feeBalance={feeBalanceMap[student.id] ?? 0} />
                      <span
                        className="font-medium text-blue-600 cursor-pointer hover:underline"
                        onClick={() => navigate(`/students/active/${student.id}`)}
                      >
                        {student.firstName} {student.lastName}
                      </span>
                      <RemarkBadge studentId={student.id} onClick={() => setPerfStudentId(student.id)} />
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{student.guardianName ?? "-"}</TableCell>
                  <TableCell className="text-sm">{student.guardianPhone ?? "-"}</TableCell>
                  <TableCell className="text-sm text-wrap max-w-[120px]">{student.className ?? "-"}</TableCell>
                  <TableCell className="text-sm">-</TableCell>
                  <TableCell className="text-sm">{student.admissionNo ?? "-"}</TableCell>
                  <TableCell className="text-sm font-medium">
                    {tFeeMap[student.id] != null
                      ? `Rs. ${Math.round(tFeeMap[student.id]).toLocaleString("en-PK")}`
                      : <span className="text-slate-300">—</span>}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-sm transition-all">
                            <Printer size={11} /> Print
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-44 rounded-xl shadow-lg">
                          <DropdownMenuItem onClick={() => navigate(`/students/active/${student.id}`)}>Profile</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate(`/attendance?studentId=${student.id}`)}>Attendance Register</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate("/students/cards")}>Identity Card</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <button
                        title="Send email"
                        onClick={() => {
                          const addr = student.email || student.guardianEmail;
                          if (addr) window.open(`mailto:${addr}?subject=Regarding ${student.firstName} ${student.lastName}`);
                        }}
                        className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all"
                      >
                        <Mail size={13} />
                      </button>
                      <button
                        onClick={() => setPerfStudentId(student.id)}
                        className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-all"
                        title="Performance Analysis"
                      >
                        <BarChart2 size={13} />
                      </button>
                      <button
                        onClick={() => setEditStudent(student)}
                        className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-all"
                        title="Edit student"
                      >
                        <Pencil size={13} />
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
                            <MoreVertical size={13} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 rounded-xl shadow-lg">
                          <DropdownMenuItem onClick={() => changeStatus(student, "withdrawn", "marked as withdrawn")}>
                            <UserX size={14} className="mr-2 text-slate-400" />
                            Withdraw Student
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-500 focus:text-red-500"
                            onClick={() => changeStatus(student, "inactive", "disabled")}
                          >
                            <UserX size={14} className="mr-2" />
                            Disable Student
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-red-500 focus:text-red-500">
                            <Users size={14} className="mr-2" />
                            Disable App Login
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-teal-600 focus:text-teal-600"
                            onClick={() => changeStatus(student, "alumni", "marked as alumni")}
                          >
                            <UserCheck size={14} className="mr-2" />
                            Mark Alumni
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Users size={14} className="mr-2 text-slate-400" />
                            Change Password
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => setDeleteStudentId(student.id)}
                          >
                            <Trash2 size={14} className="mr-2" />
                            Delete Student
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="text-center py-12 text-muted-foreground">
                    {search ? `No students found matching "${search}"` : "No active students found"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ))}

      {/* Performance Analysis Sheet */}
      <Sheet open={!!perfStudentId} onOpenChange={open => { if (!open) setPerfStudentId(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-3xl overflow-y-auto p-0">
          <SheetHeader className="px-6 pt-5 pb-3 border-b">
            <SheetTitle className="flex items-center gap-2 text-base">
              <BarChart2 size={16} className="text-purple-600" />
              Student Performance Analysis
            </SheetTitle>
          </SheetHeader>
          <div className="p-4">
            <Suspense fallback={<div className="flex items-center justify-center py-20 text-muted-foreground text-sm">Loading…</div>}>
              {perfStudentId && <StudentAnalysisPage initialStudentId={perfStudentId} />}
            </Suspense>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteStudentId} onOpenChange={(open) => { if (!open) setDeleteStudentId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the student and all their associated records. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
