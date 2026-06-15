import { useState, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { StudentAvatar } from "./student-avatar";
import * as XLSX from "xlsx";
import {
  useListStudents,
  getListStudentsQueryKey,
  useUpdateStudent,
  useCreateStudent,
  useListClasses,
  getListClassesQueryKey,
  useListSections,
  getListSectionsQueryKey,
  useGetCampusSetting,
  getGetCampusSettingQueryKey,
  useListGuardians,
  getListGuardiansQueryKey,
} from "@workspace/api-client-react";
import type { Student } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { formatDate, toStudentInput } from "./student-status";
import {
  BookOpen,
  PlusCircle,
  Users,
  Search,
  Filter,
  Pencil,
  MoreVertical,
  Upload,
  X,
  Save,
  GraduationCap,
  User,
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  Hash,
  Calendar,
  CreditCard,
  Tag,
  Download,
  UserCheck,
  UserMinus,
  Building2,
  Truck,
  Heart,
  FileText,
  Banknote,
  Briefcase,
  Settings2,
} from "lucide-react";
import { ImageCropDialog } from "@/components/image-crop-dialog";

/* ─── constants ─────────────────────────────────────────────── */

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  withdrawn: "bg-orange-100 text-orange-700",
  inactive: "bg-red-100 text-red-700",
  alumni: "bg-blue-100 text-blue-700",
  graduated: "bg-purple-100 text-purple-700",
};

const GENDER_OPTIONS = ["Male", "Female", "Other"];
const RELATION_OPTIONS = ["Father", "Mother", "Brother", "Sister", "Uncle", "Aunt", "Grandparent", "Guardian", "Other"];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const RELIGIONS = ["Islam", "Christianity", "Hinduism", "Sikhism", "Other"];

const PRIMARY_FIELDS = [
  { value: "admissionNo", label: "Admission No" },
  { value: "studentName", label: "Student Name" },
  { value: "email", label: "Email" },
];

const IMPORT_COLUMNS = [
  { value: "studentName", label: "Student Name" },
  { value: "guardianName", label: "Guardian Name" },
  { value: "guardianPhone", label: "Guardian Phone" },
  { value: "guardianEmail", label: "Guardian Email" },
  { value: "gender", label: "Gender" },
  { value: "admissionNo", label: "Admission No" },
  { value: "email", label: "Email" },
  { value: "dateOfBirth", label: "Date of Birth" },
];

function colLabel(k: string) { return IMPORT_COLUMNS.find((c) => c.value === k)?.label ?? k; }
function primaryLabel(k: string) { return PRIMARY_FIELDS.find((f) => f.value === k)?.label ?? k; }

/* ─── admission bulk-import template ────────────────────────── */

const ADM_TEMPLATE_HEADERS = [
  "First Name *",
  "Last Name *",
  "Gender",
  "Date of Birth (YYYY-MM-DD)",
  "Admission No",
  "Class Name *",
  "Section",
  "Roll No",
  "Email",
  "Father Name",
  "Father CNIC",
  "Father Mobile",
  "Father WhatsApp",
  "Father Email",
  "Father Occupation",
  "Mother Name",
  "Mother Mobile",
  "Guardian Name",
  "Guardian Relation",
  "Guardian CNIC",
  "Guardian Mobile",
  "Home Address",
  "City",
  "Postal Code",
  "Blood Group",
  "Religion",
  "Nationality",
  "Medical Condition",
  "Allergies",
  "Status",
];

function downloadAdmissionTemplate() {
  const sampleRow = [
    "Ahmed", "Khan", "Male", "2010-05-15",
    "", "Class 1", "A", "01",
    "", "Muhammad Khan", "35202-1234567-1", "03001234567",
    "03001234567", "father@email.com", "Engineer",
    "Fatima Khan", "03009876543",
    "", "", "", "",
    "House #5, Street 3, Model Town", "Lahore", "54000",
    "B+", "Islam", "Pakistani",
    "", "", "active",
  ];

  const instructionRows = [
    ["Column", "Required", "Notes"],
    ["First Name *", "Yes", "Student's first name"],
    ["Last Name *", "Yes", "Student's last name"],
    ["Gender", "No", "Male / Female / Other"],
    ["Date of Birth (YYYY-MM-DD)", "No", "Format: 2010-05-15"],
    ["Admission No", "No", "Leave blank to auto-generate"],
    ["Class Name *", "Yes", "Must match exactly with class name in system"],
    ["Section", "No", "e.g. A, B, Red"],
    ["Roll No", "No", "Class roll number"],
    ["Email", "No", "Student email address"],
    ["Father Name", "No", "Full name of father"],
    ["Father CNIC", "No", "Format: 35202-1234567-1 (links to family)"],
    ["Father Mobile", "No", "Format: 03xx-xxxxxxx"],
    ["Father WhatsApp", "No", "WhatsApp number"],
    ["Father Email", "No", "Father's email address"],
    ["Father Occupation", "No", "e.g. Engineer, Doctor"],
    ["Mother Name", "No", "Full name of mother"],
    ["Mother Mobile", "No", "Mobile number"],
    ["Guardian Name", "No", "If different from father"],
    ["Guardian Relation", "No", "e.g. Father, Uncle, Guardian"],
    ["Guardian CNIC", "No", "Guardian CNIC"],
    ["Guardian Mobile", "No", "Guardian mobile"],
    ["Home Address", "No", "Full home address"],
    ["City", "No", "City name"],
    ["Postal Code", "No", "Postal/ZIP code"],
    ["Blood Group", "No", "A+, A-, B+, B-, AB+, AB-, O+, O-"],
    ["Religion", "No", "Islam, Christianity, Hinduism, Sikhism, Other"],
    ["Nationality", "No", "e.g. Pakistani, Indian"],
    ["Medical Condition", "No", "e.g. Asthma, None"],
    ["Allergies", "No", "e.g. Penicillin, None"],
    ["Status", "No", "active (default) / inactive / withdrawn"],
  ];

  const dataWs = XLSX.utils.aoa_to_sheet([ADM_TEMPLATE_HEADERS, sampleRow]);
  // Style header row width hints
  dataWs["!cols"] = ADM_TEMPLATE_HEADERS.map(() => ({ wch: 22 }));

  const instrWs = XLSX.utils.aoa_to_sheet(instructionRows);
  instrWs["!cols"] = [{ wch: 32 }, { wch: 10 }, { wch: 55 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, dataWs, "Admission Details");
  XLSX.utils.book_append_sheet(wb, instrWs, "Instructions");
  XLSX.writeFile(wb, "admission_bulk_import_template.xlsx");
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

function applyRowToStudent(student: Student, row: Record<string, string>, columns: string[]): ReturnType<typeof toStudentInput> {
  const base = toStudentInput(student, student.status);
  const u = { ...base };
  for (const col of columns) {
    const val = row[colLabel(col)]?.trim() ?? "";
    if (col === "studentName") { const p = val.split(/\s+/); u.firstName = p[0] ?? base.firstName; u.lastName = p.slice(1).join(" ") || base.lastName; }
    else if (col === "guardianName") u.guardianName = val || null;
    else if (col === "guardianPhone") u.guardianPhone = val || null;
    else if (col === "guardianEmail") u.guardianEmail = val || null;
    else if (col === "gender") u.gender = val || null;
    else if (col === "admissionNo") u.admissionNo = val || null;
    else if (col === "email") u.email = val || null;
    else if (col === "dateOfBirth") u.dateOfBirth = val || null;
  }
  return u;
}

function downloadSampleFile(primary: string, columns: string[]) {
  const headers = [primaryLabel(primary), ...columns.filter((c) => c !== primary).map(colLabel)];
  const ws = XLSX.utils.aoa_to_sheet([headers, headers.map(() => "")]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Students");
  XLSX.writeFile(wb, "admission_import_sample.xlsx");
}

/* ─── section heading component ─────────────────────────────── */

function SectionHeading({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <div className={`flex items-center gap-2 text-sm font-semibold uppercase tracking-wide ${color} mb-3`}>
      {icon}
      {label}
    </div>
  );
}

/* ─── admission form field-visibility helpers ────────────────── */

const ADM_STORAGE_KEY = "admission_form_field_settings_v2";

function loadJson<T>(key: string, fallback: T): T {
  try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; }
}

function loadAdmissionFieldVis():    Record<string, boolean>    { return loadJson(ADM_STORAGE_KEY, {}); }
function loadAdmissionFieldNames():  Record<string, string>     { return loadJson("admission_form_field_names_v2", {}); }
function loadAdmissionCustomFields(): Record<string, string[]>  { return loadJson("admission_form_custom_fields_v2", {}); }

function custKey(secId: string, idx: number) { return `${secId}__c${idx}`; }

/* ─── registration form ──────────────────────────────────────── */

const OCCUPATIONS = ["Business", "Government Employee", "Private Employee", "Teacher", "Doctor", "Engineer", "Farmer", "Other"];
const MEDIUMS     = ["English", "Urdu", "Sindhi", "Pashto", "Other"];

function RegistrationForm({
  classes,
  students,
  onSave,
  onCancel,
  saving,
}: {
  classes: { id: string; name: string }[];
  students: Student[];
  onSave: (data: ReturnType<typeof toStudentInput>) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const { data: allSections } = useListSections(undefined, {
    query: { queryKey: getListSectionsQueryKey() },
  });

  const { data: campusSetting } = useGetCampusSetting({
    query: { queryKey: getGetCampusSettingQueryKey() },
  });

  const nextNo = useMemo(() => {
    const nums = students
      .map((s) => {
        // Strip prefix if present (e.g. "ADM-0012" → 12)
        const raw = s.admissionNo ?? "";
        const num = parseInt(raw.includes("-") ? raw.split("-").pop()! : raw, 10);
        return isNaN(num) ? 0 : num;
      })
      .filter(Boolean);
    return nums.length ? Math.max(...nums) + 1 : 1;
  }, [students]);

  const prefix = (campusSetting?.admissionPrefix ?? "ADM").toUpperCase();
  const formattedAdmissionNo = `${prefix}-${String(nextNo).padStart(4, "0")}`;

  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    admissionDate: today,
    academicSession: "",
    campus: "",
    classId: "",
    classRollNo: "",
    section: "",
    studentName: "",
    gender: "Male",
    dateOfBirth: "",
    placeOfBirth: "",
    bForm: "",
    nationality: "Pakistani",
    religion: "",
    bloodGroup: "",
    homeAddress: "",
    city: "",
    postalCode: "",
    fatherName: "",
    fatherCnic: "",
    fatherMobile: "",
    fatherWhatsapp: "",
    fatherEmail: "",
    fatherOccupation: "",
    fatherOrganization: "",
    fatherIncome: "",
    motherName: "",
    motherCnic: "",
    motherMobile: "",
    motherWhatsapp: "",
    motherOccupation: "",
    guardianName: "",
    guardianRelation: "",
    guardianCnic: "",
    guardianMobile: "",
    prevSchool: "",
    prevClass: "",
    prevSchoolAddress: "",
    lastResult: "",
    mediumOfInstruction: "",
    reasonLeaving: "",
    transportRequired: false,
    pickupLocation: "",
    dropLocation: "",
    medicalCondition: "",
    allergies: "",
    physicalDisability: "",
    emergencyContactName: "",
    emergencyContactNumber: "",
    regFee: "",
    admissionFee: "",
    securityFee: "",
    tuitionFee: "",
    otherCharges: "",
    scholarship: "",
  });

  const [siblings, setSiblings] = useState([
    { name: "", cls: "", campus: "" },
    { name: "", cls: "", campus: "" },
  ]);

  const [docs, setDocs] = useState({
    studentBForm: false,
    fatherCnicDoc: false,
    motherCnicDoc: false,
    birthCert: false,
    schoolLeaving: false,
    resultCard: false,
    photos: false,
    medicalRecord: false,
  });

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const filteredSections = useMemo(
    () => (allSections ?? []).filter((s: any) => !form.classId || s.classId === form.classId),
    [allSections, form.classId],
  );

  const fieldVis     = useMemo(loadAdmissionFieldVis, []);
  const fieldNames   = useMemo(loadAdmissionFieldNames, []);
  const customFields = useMemo(loadAdmissionCustomFields, []);

  const fv  = (sec: string, idx: number) => fieldVis[`${sec}__${idx}`] ?? true;
  const cfv = (sec: string, idx: number) => fieldVis[custKey(sec, idx)] ?? true;
  const secVis = (sec: string, count: number) =>
    Array.from({ length: count }, (_, i) => fv(sec, i)).some(Boolean) ||
    (customFields[sec] ?? []).some((_, i) => cfv(sec, i));
  const lbl = (key: string, def: string) => fieldNames[key] || def;

  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});

  const [familyOpen, setFamilyOpen] = useState(false);
  const [selectedFamilyId, setSelectedFamilyId] = useState<string | null>(null);

  const { data: guardians = [] } = useListGuardians({
    query: { queryKey: getListGuardiansQueryKey() },
  });

  const renderCustomFields = (secId: string) => {
    const fields = customFields[secId] ?? [];
    return fields.map((fieldLabel, i) => cfv(secId, i) ? (
      <div key={`${secId}-c${i}`} className="space-y-1">
        <Label className="text-xs text-muted-foreground">{lbl(custKey(secId, i), fieldLabel)}</Label>
        <Input
          value={customFieldValues[custKey(secId, i)] ?? ""}
          onChange={e => setCustomFieldValues(p => ({ ...p, [custKey(secId, i)]: e.target.value }))}
          placeholder={lbl(custKey(secId, i), fieldLabel)}
        />
      </div>
    ) : null);
  };

  const f = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [key]: e.target.value }));

  const nameParts = form.studentName.trim().split(/\s+/);
  const firstName = nameParts[0] ?? "";
  const lastName  = nameParts.slice(1).join(" ");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      firstName,
      lastName,
      admissionNo:   formattedAdmissionNo,
      classRollNo:   form.classRollNo    || null,
      classId:       form.classId       || null,
      gender:        form.gender        || null,
      dateOfBirth:   form.dateOfBirth   || null,
      email:         form.fatherEmail   || null,
      guardianName:  form.fatherName    || form.guardianName  || null,
      guardianPhone: form.fatherMobile  || form.guardianMobile || null,
      guardianEmail: form.fatherEmail   || null,
      fatherCnic:    form.fatherCnic    || null,
      photoUrl:      photoPreview       || null,
      status: "active",
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* ── Header ── */}
      <div className="bg-gradient-to-r from-[#1e3a5f] to-[#2a5298] rounded-xl px-6 py-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-white font-bold text-lg tracking-wide">Student Admission Form</h2>
          <p className="text-blue-200 text-xs mt-0.5">Next Admission No: <span className="font-semibold font-mono">{formattedAdmissionNo}</span></p>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <div
            className="w-20 h-20 rounded-full border-4 border-white/30 bg-white/10 overflow-hidden cursor-pointer flex items-center justify-center hover:border-white/60 transition-colors"
            onClick={() => photoRef.current?.click()}
            title="Upload student photo"
          >
            {photoPreview
              ? <img src={photoPreview} alt="Student" className="w-full h-full object-cover" />
              : <User size={28} className="text-white/50" />}
          </div>
          <button type="button" onClick={() => photoRef.current?.click()}
            className="text-white/70 hover:text-white text-xs flex items-center gap-1">
            <Upload size={11} /> Upload Photo
          </button>
          <input ref={photoRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              setCropSrc(URL.createObjectURL(file));
            }} />
        </div>
      </div>

      {/* ── 1. Admission Details ── */}
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-teal-600 px-5 py-2.5 flex items-center gap-2">
          <GraduationCap size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Admission Details</span>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Admission No</Label>
            <div className="flex items-center gap-2 h-9 px-3 rounded-md border bg-gray-50 text-sm font-semibold text-[#1e3a5f]">
              <Hash size={13} className="text-muted-foreground shrink-0" />
              {formattedAdmissionNo}
              <span className="ml-auto text-[10px] font-normal bg-teal-100 text-teal-700 rounded px-1.5 py-0.5 tracking-wide">Auto</span>
            </div>
          </div>
          {fv("admission", 1) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Admission Date</Label>
            <div className="relative">
              <Calendar size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input type="date" value={form.admissionDate} onChange={f("admissionDate")} className="pl-7" />
            </div>
          </div>
          )}
          {fv("admission", 2) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Academic Session</Label>
            <div className="relative">
              <BookOpen size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="e.g. 2024–25" value={form.academicSession} onChange={f("academicSession")} className="pl-7" />
            </div>
          </div>
          )}
          {fv("admission", 3) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Campus</Label>
            <div className="relative">
              <Building2 size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Campus name" value={form.campus} onChange={f("campus")} className="pl-7" />
            </div>
          </div>
          )}
          {fv("admission", 4) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class Applying For <span className="text-red-500">*</span></Label>
            <Select value={form.classId} onValueChange={(v) => setForm((p) => ({ ...p, classId: v, section: "" }))}>
              <SelectTrigger><SelectValue placeholder="Select Class" /></SelectTrigger>
              <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          )}
          {fv("admission", 6) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class Roll No</Label>
            <div className="relative">
              <Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="e.g. 01" value={form.classRollNo} onChange={f("classRollNo")} className="pl-7" />
            </div>
          </div>
          )}
          {fv("admission", 5) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Section</Label>
            <Select
              value={form.section || "_none_"}
              onValueChange={(v) => setForm((p) => ({ ...p, section: v === "_none_" ? "" : v }))}
            >
              <SelectTrigger><SelectValue placeholder="Select Section" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_none_">— None —</SelectItem>
                {filteredSections.length === 0 && form.classId ? (
                  <SelectItem value="_empty_" disabled>No sections for this class</SelectItem>
                ) : (
                  filteredSections.map((s: any) => (
                    <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          )}
          {renderCustomFields("admission")}
        </div>
      </div>

      {/* ── 2. Student Information ── */}
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-indigo-600 px-5 py-2.5 flex items-center gap-2">
          <User size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Student Information</span>
        </div>
        <div className="p-5 space-y-5">
          <div>
            <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-3 border-l-2 border-indigo-400 pl-2">Personal Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {fv("student", 0) && (
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Student Full Name <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input placeholder="Full name as per B-Form" value={form.studentName} onChange={f("studentName")} className="pl-7" required />
                </div>
              </div>
              )}
              {fv("student", 1) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Gender</Label>
                <Select value={form.gender} onValueChange={(v) => setForm((p) => ({ ...p, gender: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{GENDER_OPTIONS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              )}
              {fv("student", 2) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Date of Birth</Label>
                <div className="relative">
                  <Calendar size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input type="date" value={form.dateOfBirth} onChange={f("dateOfBirth")} className="pl-7" />
                </div>
              </div>
              )}
              {fv("student", 3) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Place of Birth</Label>
                <div className="relative">
                  <MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input placeholder="City / Town" value={form.placeOfBirth} onChange={f("placeOfBirth")} className="pl-7" />
                </div>
              </div>
              )}
              {fv("student", 4) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">B-Form / CNIC No</Label>
                <div className="relative">
                  <CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input placeholder="xxxxx-xxxxxxx-x" value={form.bForm} onChange={f("bForm")} className="pl-7" />
                </div>
              </div>
              )}
              {fv("student", 5) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Nationality</Label>
                <Select value={form.nationality} onValueChange={(v) => setForm((p) => ({ ...p, nationality: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["Pakistani", "Afghan", "Indian", "Other"].map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              )}
              {fv("student", 6) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Religion</Label>
                <Select value={form.religion} onValueChange={(v) => setForm((p) => ({ ...p, religion: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select Religion" /></SelectTrigger>
                  <SelectContent>{RELIGIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              )}
              {fv("student", 7) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Blood Group</Label>
                <Select value={form.bloodGroup} onValueChange={(v) => setForm((p) => ({ ...p, bloodGroup: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{BLOOD_GROUPS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              )}
              {renderCustomFields("student")}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-3 border-l-2 border-indigo-400 pl-2">Contact Information</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {fv("address", 0) && (
              <div className="space-y-1 sm:col-span-3">
                <Label className="text-xs text-muted-foreground">Home Address</Label>
                <div className="relative">
                  <MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input placeholder="Street / House no / Area" value={form.homeAddress} onChange={f("homeAddress")} className="pl-7" />
                </div>
              </div>
              )}
              {fv("address", 1) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">City</Label>
                <Input placeholder="City" value={form.city} onChange={f("city")} />
              </div>
              )}
              {fv("address", 2) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Postal Code</Label>
                <Input placeholder="Postal Code" value={form.postalCode} onChange={f("postalCode")} />
              </div>
              )}
              {renderCustomFields("address")}
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Parent / Guardian Information ── */}
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-orange-500 px-5 py-2.5 flex items-center gap-2">
          <Users size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Parent / Guardian Information</span>
        </div>
        <div className="p-5 space-y-6">
          {/* Father */}
          <div>
            <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide mb-3 border-l-2 border-orange-400 pl-2">Father Information</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {/* Select Family combobox — always shown */}
              <div className="space-y-1 sm:col-span-3">
                <Label className="text-xs text-muted-foreground">Select Family <span className="text-red-500">*</span></Label>
                <Popover open={familyOpen} onOpenChange={setFamilyOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="w-full flex items-center justify-between rounded-md border border-input bg-background px-3 h-9 text-sm text-left hover:bg-accent/40 transition-colors"
                    >
                      <span className={selectedFamilyId ? "text-foreground" : "text-muted-foreground"}>
                        {selectedFamilyId
                          ? (() => {
                              const g = guardians.find(x => x.id === selectedFamilyId);
                              if (!g) return "Select a family…";
                              const num = g.familyNumber != null ? `#${String(g.familyNumber).padStart(4, "0")} — ` : "";
                              return `${num}${g.firstName} ${g.lastName}`;
                            })()
                          : "Search a family by name or family number"}
                      </span>
                      <ChevronDown size={14} className="text-muted-foreground shrink-0 ml-2" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start" sideOffset={4}>
                    <Command>
                      <CommandInput placeholder="Search by name or family number…" />
                      <CommandList>
                        <CommandEmpty>No family found.</CommandEmpty>
                        <CommandGroup>
                          {guardians.map(g => (
                            <CommandItem
                              key={g.id}
                              value={`${g.familyNumber ?? ""} ${g.firstName} ${g.lastName}`}
                              onSelect={() => {
                                setSelectedFamilyId(g.id);
                                setFamilyOpen(false);
                                setForm(p => ({
                                  ...p,
                                  fatherName: `${g.firstName} ${g.lastName}`,
                                  fatherCnic: g.cnic ?? p.fatherCnic,
                                  fatherMobile: g.phone ?? p.fatherMobile,
                                }));
                              }}
                            >
                              <span className="font-medium text-xs text-orange-600 mr-2">#{g.familyNumber ?? "—"}</span>
                              {g.firstName} {g.lastName}
                              {g.phone && <span className="ml-auto text-xs text-muted-foreground">{g.phone}</span>}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              {/* Family Number — read-only, shown after selection */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Family Number</Label>
                <div className="flex items-center gap-2 h-9 px-3 rounded-md border bg-gray-50 text-sm font-semibold text-[#1e3a5f]">
                  <Hash size={13} className="text-muted-foreground shrink-0" />
                  {selectedFamilyId
                    ? (() => {
                        const g = guardians.find(x => x.id === selectedFamilyId);
                        return g?.familyNumber != null ? `F-${String(g.familyNumber).padStart(4, "0")}` : "—";
                      })()
                    : <span className="text-muted-foreground font-normal">Auto</span>
                  }
                </div>
              </div>
              {fv("father", 0) && (
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Father Name <span className="text-red-500">*</span></Label>
                <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Father full name" value={form.fatherName} onChange={f("fatherName")} className="pl-7" /></div>
              </div>
              )}
              {fv("father", 1) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">CNIC No <span className="text-red-500">*</span></Label>
                <div className="relative"><CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="xxxxx-xxxxxxx-x" value={form.fatherCnic} onChange={f("fatherCnic")} className="pl-7" /></div>
              </div>
              )}
              {fv("father", 2) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Mobile No</Label>
                <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="03xx-xxxxxxx" value={form.fatherMobile} onChange={f("fatherMobile")} className="pl-7" /></div>
              </div>
              )}
              {fv("father", 3) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">WhatsApp No</Label>
                <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="WhatsApp number" value={form.fatherWhatsapp} onChange={f("fatherWhatsapp")} className="pl-7" /></div>
              </div>
              )}
              {fv("father", 4) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Email</Label>
                <Input type="email" placeholder="father@email.com" value={form.fatherEmail} onChange={f("fatherEmail")} />
              </div>
              )}
              {fv("father", 5) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Occupation</Label>
                <Select value={form.fatherOccupation} onValueChange={(v) => setForm((p) => ({ ...p, fatherOccupation: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{OCCUPATIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              )}
              {fv("father", 6) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Organization / Business</Label>
                <div className="relative"><Building2 size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Company / Business name" value={form.fatherOrganization} onChange={f("fatherOrganization")} className="pl-7" /></div>
              </div>
              )}
              {fv("father", 7) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Monthly Income</Label>
                <div className="relative"><Banknote size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="e.g. 50000" value={form.fatherIncome} onChange={f("fatherIncome")} className="pl-7" /></div>
              </div>
              )}
              {renderCustomFields("father")}
            </div>
          </div>
          {/* Mother */}
          <div>
            <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide mb-3 border-l-2 border-orange-400 pl-2">Mother Information</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {fv("mother", 0) && (
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Mother Name</Label>
                <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Mother full name" value={form.motherName} onChange={f("motherName")} className="pl-7" /></div>
              </div>
              )}
              {fv("mother", 1) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">CNIC No</Label>
                <div className="relative"><CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="xxxxx-xxxxxxx-x" value={form.motherCnic} onChange={f("motherCnic")} className="pl-7" /></div>
              </div>
              )}
              {fv("mother", 2) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Mobile No</Label>
                <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="03xx-xxxxxxx" value={form.motherMobile} onChange={f("motherMobile")} className="pl-7" /></div>
              </div>
              )}
              {fv("mother", 3) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">WhatsApp No</Label>
                <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="WhatsApp number" value={form.motherWhatsapp} onChange={f("motherWhatsapp")} className="pl-7" /></div>
              </div>
              )}
              {fv("mother", 4) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Occupation</Label>
                <div className="relative"><Briefcase size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="e.g. Teacher, Homemaker" value={form.motherOccupation} onChange={f("motherOccupation")} className="pl-7" /></div>
              </div>
              )}
              {renderCustomFields("mother")}
            </div>
          </div>
          {/* Guardian */}
          <div>
            <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide mb-3 border-l-2 border-orange-400 pl-2">Guardian Information <span className="font-normal normal-case text-muted-foreground">(If Applicable)</span></p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {fv("guardian", 0) && (
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Guardian Name</Label>
                <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Guardian full name" value={form.guardianName} onChange={f("guardianName")} className="pl-7" /></div>
              </div>
              )}
              {fv("guardian", 1) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Relationship</Label>
                <Select value={form.guardianRelation} onValueChange={(v) => setForm((p) => ({ ...p, guardianRelation: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{RELATION_OPTIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              )}
              {fv("guardian", 2) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">CNIC No</Label>
                <div className="relative"><CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="xxxxx-xxxxxxx-x" value={form.guardianCnic} onChange={f("guardianCnic")} className="pl-7" /></div>
              </div>
              )}
              {fv("guardian", 3) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Mobile No</Label>
                <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="03xx-xxxxxxx" value={form.guardianMobile} onChange={f("guardianMobile")} className="pl-7" /></div>
              </div>
              )}
              {renderCustomFields("guardian")}
            </div>
          </div>
        </div>
      </div>

      {/* ── 4. Academic Information ── */}
      {secVis("prevschool", 6) && (
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-purple-600 px-5 py-2.5 flex items-center gap-2">
          <BookOpen size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Academic Information</span>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {fv("prevschool", 0) && (
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Previous School Name</Label>
            <div className="relative"><GraduationCap size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Previous school name" value={form.prevSchool} onChange={f("prevSchool")} className="pl-7" /></div>
          </div>
          )}
          {fv("prevschool", 1) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Previous Class</Label>
            <div className="relative"><Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="e.g. Grade 5" value={form.prevClass} onChange={f("prevClass")} className="pl-7" /></div>
          </div>
          )}
          {fv("prevschool", 2) && (
          <div className="space-y-1 sm:col-span-3">
            <Label className="text-xs text-muted-foreground">Previous School Address</Label>
            <div className="relative"><MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Full address of previous school" value={form.prevSchoolAddress} onChange={f("prevSchoolAddress")} className="pl-7" /></div>
          </div>
          )}
          {fv("prevschool", 3) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Last Examination Result</Label>
            <div className="relative"><FileText size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="e.g. A+, 85%" value={form.lastResult} onChange={f("lastResult")} className="pl-7" /></div>
          </div>
          )}
          {fv("prevschool", 4) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Medium of Instruction</Label>
            <Select value={form.mediumOfInstruction} onValueChange={(v) => setForm((p) => ({ ...p, mediumOfInstruction: v }))}>
              <SelectTrigger><SelectValue placeholder="Select Medium" /></SelectTrigger>
              <SelectContent>{MEDIUMS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          )}
          {fv("prevschool", 5) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Reason for Leaving</Label>
            <Input placeholder="Reason" value={form.reasonLeaving} onChange={f("reasonLeaving")} />
          </div>
          )}
          {renderCustomFields("prevschool")}
        </div>
      </div>
      )}

      {/* ── 5. Transport Information ── */}
      {secVis("transport", 3) && (
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-cyan-600 px-5 py-2.5 flex items-center gap-2">
          <Truck size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Transport Information</span>
        </div>
        <div className="p-5">
          {fv("transport", 0) && (
          <label className="flex items-center gap-2 text-sm mb-4 cursor-pointer">
            <Checkbox checked={form.transportRequired} onCheckedChange={(v) => setForm((p) => ({ ...p, transportRequired: !!v }))} />
            <span className="font-medium">Transport Required</span>
          </label>
          )}
          {form.transportRequired && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {fv("transport", 1) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Pickup Location</Label>
                <div className="relative"><MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Pickup address" value={form.pickupLocation} onChange={f("pickupLocation")} className="pl-7" /></div>
              </div>
              )}
              {fv("transport", 2) && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Drop Location</Label>
                <div className="relative"><MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Drop address" value={form.dropLocation} onChange={f("dropLocation")} className="pl-7" /></div>
              </div>
              )}
              {renderCustomFields("transport")}
            </div>
          )}
        </div>
      </div>
      )}

      {/* ── 6. Medical Information ── */}
      {(secVis("medical", 3) || secVis("emergency", 2)) && (
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-rose-600 px-5 py-2.5 flex items-center gap-2">
          <Heart size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Medical Information</span>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {fv("medical", 0) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Any Medical Condition</Label>
            <Input placeholder="e.g. Asthma, Diabetes" value={form.medicalCondition} onChange={f("medicalCondition")} />
          </div>
          )}
          {fv("medical", 1) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Allergies</Label>
            <Input placeholder="e.g. Penicillin, Peanuts" value={form.allergies} onChange={f("allergies")} />
          </div>
          )}
          {fv("medical", 2) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Physical Disability (if any)</Label>
            <Input placeholder="Description" value={form.physicalDisability} onChange={f("physicalDisability")} />
          </div>
          )}
          {fv("emergency", 0) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Emergency Contact Name</Label>
            <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Contact person name" value={form.emergencyContactName} onChange={f("emergencyContactName")} className="pl-7" /></div>
          </div>
          )}
          {fv("emergency", 1) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Emergency Contact Number</Label>
            <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="03xx-xxxxxxx" value={form.emergencyContactNumber} onChange={f("emergencyContactNumber")} className="pl-7" /></div>
          </div>
          )}
          {renderCustomFields("medical")}
          {renderCustomFields("emergency")}
        </div>
      </div>
      )}

      {/* ── 7. Sibling Information ── */}
      {secVis("siblings", 3) && (
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-blue-600 px-5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users size={14} className="text-white" />
            <span className="text-white font-semibold text-sm uppercase tracking-wide">Sibling Information</span>
          </div>
          <button type="button" onClick={() => setSiblings((s) => [...s, { name: "", cls: "", campus: "" }])}
            className="text-white/80 hover:text-white text-xs flex items-center gap-1">
            <PlusCircle size={13} /> Add Row
          </button>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="text-left text-xs text-muted-foreground font-medium px-3 py-2 border w-8">#</th>
                {fv("siblings", 0) && <th className="text-left text-xs text-muted-foreground font-medium px-3 py-2 border">Student Name</th>}
                {fv("siblings", 1) && <th className="text-left text-xs text-muted-foreground font-medium px-3 py-2 border">Class</th>}
                {fv("siblings", 2) && <th className="text-left text-xs text-muted-foreground font-medium px-3 py-2 border">Campus</th>}
                <th className="border w-8"></th>
              </tr>
            </thead>
            <tbody>
              {siblings.map((row, i) => (
                <tr key={i}>
                  <td className="px-3 py-1.5 border text-muted-foreground text-xs text-center">{i + 1}</td>
                  {fv("siblings", 0) && <td className="px-2 py-1.5 border"><Input className="h-7 text-sm" placeholder="Sibling name" value={row.name} onChange={(e) => setSiblings((s) => s.map((r, j) => j === i ? { ...r, name: e.target.value } : r))} /></td>}
                  {fv("siblings", 1) && <td className="px-2 py-1.5 border"><Input className="h-7 text-sm" placeholder="Class" value={row.cls} onChange={(e) => setSiblings((s) => s.map((r, j) => j === i ? { ...r, cls: e.target.value } : r))} /></td>}
                  {fv("siblings", 2) && <td className="px-2 py-1.5 border"><Input className="h-7 text-sm" placeholder="Campus" value={row.campus} onChange={(e) => setSiblings((s) => s.map((r, j) => j === i ? { ...r, campus: e.target.value } : r))} /></td>}
                  <td className="px-2 py-1.5 border text-center">
                    {siblings.length > 1 && (
                      <button type="button" onClick={() => setSiblings((s) => s.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-600"><X size={13} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* ── 8. Fee Information ── */}
      {secVis("fees", 6) && (
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-green-600 px-5 py-2.5 flex items-center gap-2">
          <Banknote size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Fee Information</span>
        </div>
        <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
          {([
            ["regFee",       "Registration Fee",      0],
            ["admissionFee", "Admission Fee",          1],
            ["securityFee",  "Security Fee",           2],
            ["tuitionFee",   "Tuition Fee",            3],
            ["otherCharges", "Other Charges",          4],
            ["scholarship",  "Scholarship / Discount", 5],
          ] as const).map(([key, label, idx]) => fv("fees", idx) ? (
            <div key={key} className="space-y-1">
              <Label className="text-xs text-muted-foreground">{label}</Label>
              <div className="relative">
                <Banknote size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                <Input type="number" min="0" placeholder="0" value={form[key]} onChange={f(key)} className="pl-7" />
              </div>
            </div>
          ) : null)}
          {renderCustomFields("fees")}
        </div>
      </div>
      )}

      {/* ── 9. Required Documents ── */}
      {secVis("documents", 8) && (
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="bg-slate-600 px-5 py-2.5 flex items-center gap-2">
          <FileText size={14} className="text-white" />
          <span className="text-white font-semibold text-sm uppercase tracking-wide">Required Documents</span>
        </div>
        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            ["studentBForm",  "Student B-Form Copy",              0],
            ["fatherCnicDoc", "Father CNIC Copy",                 1],
            ["motherCnicDoc", "Mother CNIC Copy",                 2],
            ["birthCert",     "Birth Certificate",                3],
            ["schoolLeaving", "School Leaving Certificate",       4],
            ["resultCard",    "Previous Result Card",             5],
            ["photos",        "Passport Size Photographs",        6],
            ["medicalRecord", "Medical Record (If Applicable)",   7],
          ] as const).map(([key, label, idx]) => fv("documents", idx) ? (
            <label key={key} className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 hover:text-gray-900">
              <Checkbox checked={docs[key]} onCheckedChange={(v) => setDocs((d) => ({ ...d, [key]: !!v }))} />
              {label}
            </label>
          ) : null)}
          {(customFields["documents"] ?? []).map((fieldLabel, i) => cfv("documents", i) ? (
            <div key={`documents-c${i}`} className="space-y-1">
              <Label className="text-xs text-muted-foreground">{lbl(custKey("documents", i), fieldLabel)}</Label>
              <Input
                value={customFieldValues[custKey("documents", i)] ?? ""}
                onChange={e => setCustomFieldValues(p => ({ ...p, [custKey("documents", i)]: e.target.value }))}
                placeholder={lbl(custKey("documents", i), fieldLabel)}
              />
            </div>
          ) : null)}
        </div>
      </div>
      )}

      {/* ── Actions ── */}
      <div className="flex justify-end gap-3 pt-1 pb-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-2">
          <Save size={14} />
          {saving ? "Registering..." : "Register Student"}
        </Button>
      </div>

      {/* ── Crop Dialog ── */}
      {cropSrc && (
        <ImageCropDialog
          open
          imageSrc={cropSrc}
          onCancel={() => { URL.revokeObjectURL(cropSrc); setCropSrc(null); }}
          onCrop={(dataUrl) => { setPhotoPreview(dataUrl); setCropSrc(null); }}
        />
      )}
    </form>
  );
}

/* ─── simple edit form (dialog) ─────────────────────────────── */

function SimpleEditForm({
  initial, classes, onSave, onCancel, saving,
}: {
  initial: Student; classes: { id: string; name: string }[];
  onSave: (d: ReturnType<typeof toStudentInput>) => void; onCancel: () => void; saving: boolean;
}) {
  const [form, setForm] = useState({
    firstName: initial.firstName, lastName: initial.lastName,
    admissionNo: initial.admissionNo ?? "", gender: initial.gender ?? "",
    dateOfBirth: initial.dateOfBirth ?? "", email: initial.email ?? "",
    classId: initial.classId ?? "", guardianName: initial.guardianName ?? "",
    guardianPhone: initial.guardianPhone ?? "", guardianEmail: initial.guardianEmail ?? "",
    photoUrl: initial.photoUrl ?? "",
  });
  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, [k]: e.target.value }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, admissionNo: form.admissionNo || null, gender: form.gender || null, dateOfBirth: form.dateOfBirth || null, email: form.email || null, classId: form.classId || null, guardianName: form.guardianName || null, guardianPhone: form.guardianPhone || null, guardianEmail: form.guardianEmail || null, photoUrl: form.photoUrl || null, status: initial.status }); }} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1"><Label>First Name *</Label><Input value={form.firstName} onChange={f("firstName")} required /></div>
        <div className="space-y-1"><Label>Last Name *</Label><Input value={form.lastName} onChange={f("lastName")} required /></div>
        <div className="space-y-1"><Label>Admission No</Label><Input value={form.admissionNo} onChange={f("admissionNo")} /></div>
        <div className="space-y-1"><Label>Gender</Label><Select value={form.gender} onValueChange={(v) => setForm((p) => ({ ...p, gender: v }))}><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{GENDER_OPTIONS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Date of Birth</Label><Input type="date" value={form.dateOfBirth} onChange={f("dateOfBirth")} /></div>
        <div className="space-y-1"><Label>Email</Label><Input type="email" value={form.email} onChange={f("email")} /></div>
        <div className="space-y-1 col-span-2"><Label>Class</Label><Select value={form.classId} onValueChange={(v) => setForm((p) => ({ ...p, classId: v }))}><SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger><SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label>Guardian Name</Label><Input value={form.guardianName} onChange={f("guardianName")} /></div>
        <div className="space-y-1"><Label>Guardian Phone</Label><Input value={form.guardianPhone} onChange={f("guardianPhone")} /></div>
        <div className="space-y-1 col-span-2"><Label>Guardian Email</Label><Input type="email" value={form.guardianEmail} onChange={f("guardianEmail")} /></div>
        <div className="space-y-1 col-span-2"><Label>Photo URL</Label><Input placeholder="https://..." value={form.photoUrl} onChange={f("photoUrl")} /></div>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving} className="bg-[#1e3a5f] text-white">{saving ? "Saving..." : "Save"}</Button>
      </DialogFooter>
    </form>
  );
}

/* ─── main page ──────────────────────────────────────────────── */

export default function AdmissionRegisterPage() {
  const [search, setSearch] = useState("");
  const [searchType, setSearchType] = useState("default");
  const [selectedClass, setSelectedClass] = useState("all");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<"update" | "create">("create");
  const [importClass, setImportClass] = useState("all");
  const [importPrimary, setImportPrimary] = useState("");
  const [importColumns, setImportColumns] = useState<string[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importRows, setImportRows] = useState<Record<string, string>[]>([]);
  const [importProcessing, setImportProcessing] = useState(false);
  const [importColsOpen, setImportColsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Admission bulk-create import
  const [admFileName, setAdmFileName] = useState("");
  const [admRows, setAdmRows] = useState<Record<string, string>[]>([]);
  const [admProcessing, setAdmProcessing] = useState(false);
  const admFileRef = useRef<HTMLInputElement>(null);

  const [advSearchOpen, setAdvSearchOpen] = useState(false);
  const [advGender, setAdvGender] = useState("all");
  const [advGuardian, setAdvGuardian] = useState("");
  const [advFromDate, setAdvFromDate] = useState("");
  const [advToDate, setAdvToDate] = useState("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: students, isLoading } = useListStudents({}, { query: { queryKey: getListStudentsQueryKey({}) } });
  const { data: classes = [] } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();

  const all = useMemo(
    () => [...(students ?? [])].sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime()),
    [students],
  );

  const filtered = useMemo(() => {
    let list = all;
    if (selectedClass !== "all") list = list.filter((s) => s.classId === selectedClass);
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
      (s.className ?? "").toLowerCase().includes(term) ||
      (s.guardianName ?? "").toLowerCase().includes(term),
    );
  }, [all, search, searchType, selectedClass, advGender, advGuardian, advFromDate, advToDate]);

  const stats = useMemo(() => {
    const now = new Date();
    return {
      total: all.length,
      active: all.filter((s) => s.status === "active").length,
      withdrawn: all.filter((s) => s.status === "withdrawn").length,
      thisMonth: all.filter((s) => {
        const d = new Date(s.enrolledAt);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }).length,
    };
  }, [all]);

  const matchedCount = useMemo(
    () => importRows.filter((row) => !!matchStudent(all, importPrimary, row)).length,
    [importRows, all, importPrimary],
  );

  const handleCreate = (data: ReturnType<typeof toStudentInput>) => {
    createStudent.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
        toast({ title: "Student registered successfully." });
        setRegisterOpen(false);
      },
      onError: () => toast({ title: "Could not register student", variant: "destructive" }),
    });
  };

  const handleEdit = (data: ReturnType<typeof toStudentInput>) => {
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

  const parseImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        setImportRows(XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" }));
      } catch { toast({ title: "Could not parse file.", variant: "destructive" }); }
    };
    reader.readAsArrayBuffer(file);
  };

  const processImport = async () => {
    if (!importPrimary || importColumns.length === 0 || importRows.length === 0) return;
    setImportProcessing(true);
    const toUpdate = importRows
      .map((row) => ({ row, student: matchStudent(all, importPrimary, row) }))
      .filter((r): r is { row: Record<string, string>; student: Student } => !!r.student);
    const results = await Promise.allSettled(
      toUpdate.map(({ row, student }) => new Promise<void>((res, rej) =>
        updateStudent.mutate({ studentId: student.id, data: applyRowToStudent(student, row, importColumns) }, { onSuccess: () => res(), onError: rej }),
      )),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    const succeeded = results.length - failed;
    await queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
    setImportProcessing(false);
    if (failed === 0) {
      toast({ title: `${succeeded} student${succeeded !== 1 ? "s" : ""} imported.` });
      setImportRows([]); setImportFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      toast({ title: `${succeeded} imported, ${failed} failed.`, variant: "destructive" });
    }
  };

  const parseAdmissionFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        // Use "Admission Details" sheet if present, otherwise first sheet
        const sheetName = wb.SheetNames.includes("Admission Details") ? "Admission Details" : wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        setAdmRows(XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" }));
      } catch { toast({ title: "Could not parse file.", variant: "destructive" }); }
    };
    reader.readAsArrayBuffer(file);
  };

  const processAdmissionImport = async () => {
    if (admRows.length === 0) return;
    setAdmProcessing(true);
    let succeeded = 0;
    let failed = 0;
    for (const row of admRows) {
      const firstName = (row["First Name *"] ?? row["First Name"] ?? "").trim();
      const lastName  = (row["Last Name *"]  ?? row["Last Name"]  ?? "").trim();
      if (!firstName || !lastName) { failed++; continue; }
      const className = (row["Class Name *"] ?? row["Class Name"] ?? "").trim();
      const matchedClass = classes.find((c) => c.name.trim().toLowerCase() === className.toLowerCase());
      try {
        await new Promise<void>((res, rej) =>
          createStudent.mutate({
            data: {
              firstName,
              lastName,
              gender:         row["Gender"]?.trim()                          || null,
              dateOfBirth:    row["Date of Birth (YYYY-MM-DD)"]?.trim()      || null,
              admissionNo:    row["Admission No"]?.trim()                    || null,
              classId:        matchedClass?.id                               ?? null,
              email:          row["Email"]?.trim()                           || null,
              guardianName:   (row["Father Name"] ?? row["Guardian Name"] ?? "").trim() || null,
              guardianPhone:  (row["Father Mobile"] ?? row["Guardian Mobile"] ?? "").trim() || null,
              guardianEmail:  (row["Father Email"] ?? row["Guardian Email"] ?? "").trim() || null,
              fatherCnic:     row["Father CNIC"]?.trim()                     || null,
              status:         (row["Status"]?.trim() as any)                 || "active",
              photoUrl:       null,
            },
          }, { onSuccess: () => res(), onError: () => rej() })
        );
        succeeded++;
      } catch { failed++; }
    }
    await queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
    setAdmProcessing(false);
    if (failed === 0) {
      toast({ title: `${succeeded} student${succeeded !== 1 ? "s" : ""} imported successfully.` });
      setAdmRows([]); setAdmFileName("");
      if (admFileRef.current) admFileRef.current.value = "";
    } else {
      toast({ title: `${succeeded} imported, ${failed} failed (check required fields).`, variant: "destructive" });
    }
  };

  const exportExcel = () => {
    const rows = filtered.map((s, i) => ({
      "Sr.": i + 1,
      "Student Name": `${s.firstName} ${s.lastName}`,
      "Admission No": s.admissionNo ?? "",
      "Class": s.className ?? "",
      "Gender": s.gender ?? "",
      "Father/Guardian": s.guardianName ?? "",
      "Phone": s.guardianPhone ?? "",
      "Admission Date": formatDate(s.enrolledAt),
      "Status": s.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Admissions");
    XLSX.writeFile(wb, "admission_register.xlsx");
  };

  const [, setLocation] = useLocation();
  const year = new Date().getFullYear();
  const showTable = !registerOpen && !importOpen;

  return (
    <div className="space-y-4">
      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-rose-500 to-red-600 shadow-sm hover:from-rose-600 hover:to-red-700 transition-all">
          <BookOpen size={15} />
          Admission Register
        </button>
        <button
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${registerOpen ? "bg-gradient-to-r from-indigo-700 to-indigo-800 hover:from-indigo-800 hover:to-indigo-900" : "bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700"}`}
          onClick={() => { setRegisterOpen((o) => !o); setImportOpen(false); }}
        >
          <PlusCircle size={15} />
          Register New Student
        </button>
        <button
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${importOpen ? "bg-gradient-to-r from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900" : "bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700"}`}
          onClick={() => { setImportOpen((o) => !o); setRegisterOpen(false); }}
        >
          <Users size={15} />
          Import Students
        </button>
        <button
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#1e3a5f] to-[#2a5298] shadow-sm hover:from-[#162d4a] hover:to-[#1e3a8a] transition-all"
          onClick={() => setLocation("/students/admission-form")}
        >
          <Settings2 size={15} />
          Manage Admission Form
        </button>
      </div>

      {/* Registration form (inline) */}
      {registerOpen && (
        <RegistrationForm
          classes={classes}
          students={all}
          onSave={handleCreate}
          onCancel={() => setRegisterOpen(false)}
          saving={createStudent.isPending}
        />
      )}

      {/* Import panel */}
      {importOpen && (
        <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
          {/* header */}
          <div className="bg-[#c0355a] px-4 py-3 flex items-center justify-between">
            <span className="text-white font-semibold text-sm">Import Bulk Students</span>
            <button onClick={() => setImportOpen(false)} className="text-white/80 hover:text-white"><ChevronDown size={16} /></button>
          </div>

          {/* mode tabs */}
          <div className="flex border-b">
            <button
              className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors ${importMode === "create" ? "border-[#c0355a] text-[#c0355a]" : "border-transparent text-gray-500 hover:text-gray-700"}`}
              onClick={() => setImportMode("create")}
            >
              Add New Students
            </button>
            <button
              className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors ${importMode === "update" ? "border-[#c0355a] text-[#c0355a]" : "border-transparent text-gray-500 hover:text-gray-700"}`}
              onClick={() => setImportMode("update")}
            >
              Update Existing Students
            </button>
          </div>

          {/* ── Add New Students ── */}
          {importMode === "create" && (
            <>
              <div className="p-6 space-y-4">
                <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-3 text-xs text-amber-800 flex gap-2 items-start">
                  <FileText size={13} className="mt-0.5 shrink-0" />
                  <span>
                    Download the admission template, fill in the student details, then upload to create all students at once.
                    Required fields: <strong>First Name</strong>, <strong>Last Name</strong>, <strong>Class Name</strong> (must match exactly).
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                    onClick={downloadAdmissionTemplate}
                  >
                    <Download size={13} />
                    Download Admission Template
                  </Button>
                  <span className="text-xs text-muted-foreground">(.xlsx — 2 sheets: Admission Details + Instructions)</span>
                </div>

                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    <div className="flex items-center gap-1"><Upload size={12} /> Upload Filled Template</div>
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => admFileRef.current?.click()}>Choose File</Button>
                      <span className="text-sm text-muted-foreground">{admFileName || "No file chosen"}</span>
                    </div>
                    <input
                      ref={admFileRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; setAdmFileName(file.name); parseAdmissionFile(file); }}
                    />
                    {admRows.length > 0 && (
                      <div className="flex items-center gap-3">
                        <p className="text-xs text-green-700 bg-green-50 rounded px-2 py-1">
                          {admRows.length} student row{admRows.length !== 1 ? "s" : ""} ready to import
                        </p>
                        <button className="text-xs text-red-400 hover:text-red-600" onClick={() => { setAdmRows([]); setAdmFileName(""); if (admFileRef.current) admFileRef.current.value = ""; }}>Clear</button>
                      </div>
                    )}
                    {admRows.length > 0 && (
                      <div className="mt-2 max-h-40 overflow-auto border rounded text-xs">
                        <table className="w-full">
                          <thead className="bg-gray-50 sticky top-0">
                            <tr>
                              <th className="px-2 py-1 text-left font-medium text-gray-500 border-r">#</th>
                              <th className="px-2 py-1 text-left font-medium text-gray-500 border-r">First Name</th>
                              <th className="px-2 py-1 text-left font-medium text-gray-500 border-r">Last Name</th>
                              <th className="px-2 py-1 text-left font-medium text-gray-500 border-r">Class</th>
                              <th className="px-2 py-1 text-left font-medium text-gray-500">Father Name</th>
                            </tr>
                          </thead>
                          <tbody>
                            {admRows.slice(0, 5).map((row, i) => (
                              <tr key={i} className="border-t">
                                <td className="px-2 py-1 text-gray-400 border-r">{i + 1}</td>
                                <td className="px-2 py-1 border-r">{row["First Name *"] || row["First Name"] || "—"}</td>
                                <td className="px-2 py-1 border-r">{row["Last Name *"] || row["Last Name"] || "—"}</td>
                                <td className="px-2 py-1 border-r">{row["Class Name *"] || row["Class Name"] || "—"}</td>
                                <td className="px-2 py-1">{row["Father Name"] || "—"}</td>
                              </tr>
                            ))}
                            {admRows.length > 5 && (
                              <tr className="border-t">
                                <td colSpan={5} className="px-2 py-1 text-center text-gray-400">…and {admRows.length - 5} more</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="border-t px-6 py-3 flex justify-end">
                <Button
                  className="bg-[#c0355a] hover:bg-[#a82d4e] text-white gap-2"
                  disabled={admProcessing || admRows.length === 0}
                  onClick={processAdmissionImport}
                >
                  <Save size={14} />{admProcessing ? `Importing…` : `Import ${admRows.length > 0 ? admRows.length + " Students" : "Students"}`}
                </Button>
              </div>
            </>
          )}

          {/* ── Update Existing Students ── */}
          {importMode === "update" && (
            <>
              <div className="p-6 flex flex-wrap gap-8">
                <div className="min-w-[200px] space-y-1">
                  <Label className="text-sm font-medium text-gray-700">Class</Label>
                  <Select value={importClass} onValueChange={setImportClass}>
                    <SelectTrigger className="w-48"><SelectValue placeholder="Select Class" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Select Class</SelectItem>
                      {classes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-[300px]">
                  <div className="border border-gray-300 rounded-md overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      <div className="flex items-center gap-1"><Upload size={12} /> Upload Excel File</div>
                      <button className="text-[#c0355a] hover:underline normal-case font-normal tracking-normal" onClick={() => downloadSampleFile("admissionNo", ["firstName", "lastName", "className"])}>Download Sample File</button>
                    </div>
                    <div className="p-4 space-y-2">
                      <p className="text-sm text-muted-foreground">Select excel file</p>
                      <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>Choose file</Button>
                        <span className="text-sm text-muted-foreground">{importFileName || "No file chosen"}</span>
                      </div>
                      <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; setImportFileName(file.name); parseImportFile(file); }} />
                      {importRows.length > 0 && <p className="text-xs text-green-700 bg-green-50 rounded px-2 py-1">{importRows.length} row{importRows.length !== 1 ? "s" : ""} loaded</p>}
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-t px-6 py-3 flex justify-end">
                <Button
                  className="bg-green-500 hover:bg-green-600 text-white gap-2"
                  disabled={importProcessing || importRows.length === 0}
                  onClick={processImport}
                >
                  <Save size={14} />{importProcessing ? "Saving..." : "Save"}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Search + table */}
      {showTable && (
        <>
          {/* Stats cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-100 to-blue-200"><Users size={18} className="text-blue-600" /></div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
                <p className="text-xs text-slate-500">Total Admissions</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-100 to-emerald-200"><UserCheck size={18} className="text-emerald-600" /></div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{stats.active}</p>
                <p className="text-xs text-slate-500">Active Students</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-orange-100 to-orange-200"><UserMinus size={18} className="text-orange-500" /></div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{stats.withdrawn}</p>
                <p className="text-xs text-slate-500">Withdrawn</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 shadow-sm">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-100 to-purple-200"><Calendar size={18} className="text-purple-600" /></div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{stats.thisMonth}</p>
                <p className="text-xs text-slate-500">New This Month</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-4 py-3">
              <h2 className="text-sm font-semibold text-white tracking-wide">Admission Register — Session {year}</h2>
            </div>
            <div className="p-4 space-y-3">
            <div className="flex flex-wrap gap-2 items-center">
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger className="w-44 rounded-lg border-slate-200"><SelectValue placeholder="Select Class" /></SelectTrigger>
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
                  placeholder={searchType === "name" ? "Search by name..." : searchType === "class" ? "Search by class..." : searchType === "admission" ? "Search by admission no..." : "Search..."}
                  value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 w-56 rounded-lg border-slate-200"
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
                <span className="font-semibold text-slate-700">{filtered.length}</span> record{filtered.length !== 1 ? "s" : ""}
                {search && <span className="ml-1">(filtered from {all.length} total)</span>}
              </p>
            )}
            </div>
          </div>

          {isLoading ? <Skeleton className="h-96 rounded-2xl" /> : (
            <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-700 hover:to-slate-800">
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold w-12">Sr.</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Name</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Admission No</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Class</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Gender</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Guardian</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Phone</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Admission Date</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Status</TableHead>
                    <TableHead className="text-slate-300 text-xs uppercase tracking-wider font-semibold">Options</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((s, idx) => (
                    <TableRow key={s.id} className={`transition-colors hover:bg-blue-50/40 ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}`}>
                      <TableCell className="text-slate-400 text-sm">{idx + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <StudentAvatar photoUrl={s.photoUrl} gender={s.gender} />
                          <span className="font-medium text-blue-600 cursor-pointer hover:underline text-sm">{s.firstName} {s.lastName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm font-mono text-slate-600">{s.admissionNo ?? "—"}</TableCell>
                      <TableCell className="text-sm text-slate-700">{s.className ?? "—"}</TableCell>
                      <TableCell className="text-sm text-slate-600">{s.gender ?? "—"}</TableCell>
                      <TableCell className="text-sm text-slate-500">{s.guardianName ?? "—"}</TableCell>
                      <TableCell className="text-sm text-slate-600">{s.guardianPhone ?? "—"}</TableCell>
                      <TableCell className="text-sm text-slate-600">{formatDate(s.enrolledAt)}</TableCell>
                      <TableCell>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${STATUS_COLORS[s.status] ?? "bg-gray-100 text-gray-600"}`}>{s.status}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-blue-600 hover:bg-blue-50" onClick={() => setEditStudent(s)}><Pencil size={14} /></Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:bg-slate-100"><MoreVertical size={14} /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              <DropdownMenuItem onClick={() => setEditStudent(s)}><Pencil size={12} className="mr-2" />Edit</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={10} className="text-center py-12 text-slate-400">{search ? `No records matching "${search}"` : "No admissions found"}</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editStudent} onOpenChange={(o) => !o && setEditStudent(null)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit — {editStudent?.firstName} {editStudent?.lastName}</DialogTitle></DialogHeader>
          {editStudent && <SimpleEditForm initial={editStudent} classes={classes} onSave={handleEdit} onCancel={() => setEditStudent(null)} saving={updateStudent.isPending} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
