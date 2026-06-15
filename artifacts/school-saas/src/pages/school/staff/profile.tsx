import { useState, useRef, useMemo, useCallback } from "react";
import { useLocation, useRoute } from "wouter";
import {
  useListStaff,
  useUpdateStaff,
  useListStaffAcademicRecords,
  useCreateStaffAcademicRecord,
  useDeleteStaffAcademicRecord,
  useListStaffWorkExperience,
  useCreateStaffWorkExperience,
  useDeleteStaffWorkExperience,
  useListStaffAttendance,
  getListStaffQueryKey,
  getListStaffAcademicRecordsQueryKey,
  getListStaffWorkExperienceQueryKey,
  getListStaffAttendanceQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  User, Phone, Briefcase, GraduationCap, ArrowLeft, Plus, Trash2,
  Calendar, BookOpen, History, Receipt, MinusCircle, Camera,
  Mail, MapPin, Shield, CreditCard, BadgeCheck, Building2, Wand2,
} from "lucide-react";
import { ImageCropDialog } from "@/components/image-crop-dialog";

const TABS = [
  { id: "profile",    label: "Profile",           icon: User,          color: "bg-red-500    hover:bg-red-600" },
  { id: "attendance", label: "Attendance",         icon: Calendar,      color: "bg-blue-500   hover:bg-blue-600" },
  { id: "allowances", label: "Allowances",         icon: Receipt,       color: "bg-green-500  hover:bg-green-600" },
  { id: "deductions", label: "Deductions",         icon: MinusCircle,   color: "bg-rose-500   hover:bg-rose-600" },
  { id: "courses",    label: "Courses / Subjects", icon: BookOpen,      color: "bg-violet-500 hover:bg-violet-600" },
  { id: "history",    label: "History",            icon: History,       color: "bg-amber-500  hover:bg-amber-600" },
];

function SectionHeader({ icon: Icon, title, color }: { icon: React.ElementType; title: string; color: string }) {
  return (
    <div className={`${color} text-white px-4 py-2.5 flex items-center gap-2 text-sm font-bold tracking-wide`}>
      <Icon size={14} /> {title}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start py-1.5 border-b border-gray-50 last:border-0">
      <span className="text-gray-400 text-xs w-32 shrink-0 pt-0.5">{label}</span>
      <span className="text-gray-800 text-sm font-medium flex-1">{value || <span className="text-gray-300">—</span>}</span>
    </div>
  );
}

interface AcadForm { degree: string; year: string; rollNo: string; marks: string; institute: string; }
interface ExpForm  { designation: string; fromDate: string; toDate: string; institute: string; }
const EMPTY_ACAD: AcadForm = { degree: "", year: "", rollNo: "", marks: "", institute: "" };
const EMPTY_EXP:  ExpForm  = { designation: "", fromDate: "", toDate: "", institute: "" };

/* ─────────────────────────── Attendance Tab ─────────────────────────── */
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type AttStatus = "" | "present" | "holiday" | "late" | "halfday" | "absent" | "leave" | "other";

const STATUS_STYLE: Record<AttStatus, string> = {
  present:  "bg-green-500 text-white",
  holiday:  "bg-purple-500 text-white",
  late:     "bg-yellow-400 text-white",
  halfday:  "bg-orange-400 text-white",
  absent:   "bg-red-500 text-white",
  leave:    "bg-blue-400 text-white",
  other:    "bg-gray-300 text-gray-600",
  "":       "",
};
const STATUS_LABEL: Record<AttStatus, string> = {
  present: "Present", holiday: "Holiday", late: "Late", halfday: "Half Day",
  absent: "Absent", leave: "Leave", other: "Other", "": "",
};

function mkSunday(from: Date) {
  const d = new Date(from); d.setHours(0,0,0,0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function AttendanceSection({ staffId }: { staffId: string }) {
  const todayRef = useMemo(() => { const d = new Date(); d.setHours(0,0,0,0); return d; }, []);

  const [viewYear,   setViewYear]   = useState(todayRef.getFullYear());
  const [viewMonth,  setViewMonth]  = useState(todayRef.getMonth());
  const [viewMode,   setViewMode]   = useState<"month" | "week">("month");
  const [weekSunday, setWeekSunday] = useState<Date>(() => mkSunday(todayRef));

  /* ── Real attendance data ── */
  const { data: attRecords } = useListStaffAttendance(
    staffId,
    { year: viewYear },
    { query: { queryKey: getListStaffAttendanceQueryKey(staffId, { year: viewYear }) } },
  );

  const attMap = useMemo(() => {
    const map = new Map<string, AttStatus>();
    for (const r of attRecords ?? []) map.set(r.date, r.status as AttStatus);
    return map;
  }, [attRecords]);

  /* Status for a date: real record → fallback logic */
  function getStatus(date: Date): AttStatus {
    const d = new Date(date); d.setHours(0,0,0,0);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    if (attMap.has(key)) return attMap.get(key)!;
    if (d > todayRef) return "";
    if (d.getDay() === 0) return "holiday";
    return "other";
  }

  /* Year stats */
  const yearStats = useMemo(() => {
    let holidays = 0, present = 0, late = 0, halfday = 0, leaves = 0, absent = 0, others = 0;
    const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const total = isLeap(viewYear) ? 366 : 365;
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= new Date(viewYear, m+1, 0).getDate(); d++) {
        const s = getStatus(new Date(viewYear, m, d));
        if (s === "holiday") holidays++;
        else if (s === "present") present++;
        else if (s === "late") late++;
        else if (s === "halfday") halfday++;
        else if (s === "absent") absent++;
        else if (s === "leave") leaves++;
        else if (s === "other") others++;
      }
    }
    return { total, holidays, present, late, halfday, leaves, absent, others };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewYear, attMap]);

  /* Month grid */
  const calendarDays = useMemo(() => {
    const startDow = new Date(viewYear, viewMonth, 1).getDay();
    const lastDate  = new Date(viewYear, viewMonth+1, 0).getDate();
    const cells: (Date | null)[] = Array(startDow).fill(null);
    for (let d = 1; d <= lastDate; d++) cells.push(new Date(viewYear, viewMonth, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  /* Week grid: 7 days starting from weekSunday */
  const weekDays = useMemo(() =>
    Array.from({length:7}, (_,i) => { const d = new Date(weekSunday); d.setDate(d.getDate()+i); return d; }),
  [weekSunday]);

  /* Navigation */
  const prevPeriod = () => {
    if (viewMode === "month") {
      if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y-1); }
      else setViewMonth(m => m-1);
    } else {
      const s = new Date(weekSunday); s.setDate(s.getDate()-7);
      setWeekSunday(s); setViewYear(s.getFullYear()); setViewMonth(s.getMonth());
    }
  };
  const nextPeriod = () => {
    if (viewMode === "month") {
      if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y+1); }
      else setViewMonth(m => m+1);
    } else {
      const s = new Date(weekSunday); s.setDate(s.getDate()+7);
      setWeekSunday(s); setViewYear(s.getFullYear()); setViewMonth(s.getMonth());
    }
  };
  const goToday = () => {
    setViewYear(todayRef.getFullYear()); setViewMonth(todayRef.getMonth());
    setWeekSunday(mkSunday(todayRef));
  };
  const switchMode = (m: "month"|"week") => {
    if (m === "week") setWeekSunday(mkSunday(new Date(viewYear, viewMonth, 1)));
    setViewMode(m);
  };

  const isToday = (d: Date) =>
    d.getFullYear() === todayRef.getFullYear() && d.getMonth() === todayRef.getMonth() && d.getDate() === todayRef.getDate();

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString("en-US", {month:"long"});
  const weekLabel  = useMemo(() => {
    const end = new Date(weekSunday); end.setDate(end.getDate()+6);
    return `${weekSunday.toLocaleDateString("en-US",{month:"short",day:"numeric"})} – ${end.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}`;
  }, [weekSunday]);

  const yearOptions: number[] = [];
  for (let y = todayRef.getFullYear()+1; y >= 2020; y--) yearOptions.push(y);

  const STATS = [
    { label:"Total Days", value:yearStats.total,    bg:"bg-blue-600" },
    { label:"Holidays",   value:yearStats.holidays, bg:"bg-purple-500" },
    { label:"Present",    value:yearStats.present,  bg:"bg-green-500" },
    { label:"Late",       value:yearStats.late,     bg:"bg-yellow-500" },
    { label:"Half Day",   value:yearStats.halfday,  bg:"bg-orange-400" },
    { label:"Leaves",     value:yearStats.leaves,   bg:"bg-blue-400" },
    { label:"Absent",     value:yearStats.absent,   bg:"bg-red-500" },
    { label:"Others",     value:yearStats.others,   bg:"bg-gray-400" },
  ];

  function DayCell({ day, minH }: { day: Date; minH: string }) {
    const status = getStatus(day);
    const td = isToday(day);
    const future = day > todayRef;
    return (
      <div className={`${minH} border-r border-gray-100 last:border-r-0 p-1.5 ${td ? "bg-green-50" : "bg-white"}`}>
        <div className={`text-right text-sm font-medium mb-1.5 ${td ? "text-green-700 font-bold" : future ? "text-gray-300" : "text-gray-600"}`}>
          {day.getDate()}
        </div>
        {status && (
          <span className={`block text-center text-xs font-semibold py-1 rounded ${STATUS_STYLE[status]}`}>
            {STATUS_LABEL[status]}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
      {/* ── Header + Year selector ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-gray-800">Attendance Record For the Year ({viewYear})</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2">
            {STATS.map(({ label, value, bg }) => (
              <span key={label} className="text-xs text-gray-600">
                {label}:{" "}
                <span className={`${bg} text-white text-xs font-bold px-1.5 py-0.5 rounded`}>{value}</span>
              </span>
            ))}
          </div>
        </div>
        <select value={viewYear} onChange={e => setViewYear(Number(e.target.value))}
          className="shrink-0 border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400">
          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* ── Calendar navigation ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button onClick={prevPeriod} className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-100 text-gray-600 transition-colors text-base">‹</button>
          <button onClick={nextPeriod} className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-100 text-gray-600 transition-colors text-base">›</button>
          <button onClick={goToday} className="px-3 h-8 rounded border border-gray-200 hover:bg-gray-100 text-gray-600 text-sm transition-colors">today</button>
        </div>
        <span className="text-sm font-semibold text-gray-800">
          {viewMode === "month" ? `${monthLabel} ${viewYear}` : weekLabel}
        </span>
        <div className="flex border border-gray-200 rounded-lg overflow-hidden">
          {(["month","week"] as const).map(m => (
            <button key={m} onClick={() => switchMode(m)}
              className={`px-3 py-1 text-sm font-medium transition-colors ${viewMode===m ? "bg-gray-800 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* ── Calendar grid ── */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        {/* Headers */}
        <div className={`grid grid-cols-7 border-b border-gray-200 bg-gray-50`}>
          {DOW.map((d, i) => (
            <div key={d} className="py-2.5 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">
              {viewMode === "week"
                ? <>{d}<br /><span className="text-gray-400 font-normal text-xs normal-case">{weekDays[i].toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span></>
                : d}
            </div>
          ))}
        </div>

        {/* Month view: multiple rows */}
        {viewMode === "month" && Array.from({length: calendarDays.length/7}, (_,row) => (
          <div key={row} className="grid grid-cols-7 border-b border-gray-200 last:border-b-0">
            {calendarDays.slice(row*7, row*7+7).map((day, col) =>
              day
                ? <DayCell key={col} day={day} minH="min-h-[90px]" />
                : <div key={col} className="min-h-[90px] border-r border-gray-100 last:border-r-0 bg-gray-50/40" />
            )}
          </div>
        ))}

        {/* Week view: single row, taller */}
        {viewMode === "week" && (
          <div className="grid grid-cols-7">
            {weekDays.map((day, col) => <DayCell key={col} day={day} minH="min-h-[200px]" />)}
          </div>
        )}
      </div>

      {/* ── Legend ── */}
      <div className="border border-gray-100 rounded-xl p-4 space-y-1.5 text-sm">
        {[
          {label:"Holidays", desc:"Holidays.",                            color:"text-purple-600"},
          {label:"Present",  desc:"Staff present in time.",               color:"text-green-600"},
          {label:"Late",     desc:"Staff present but arrived late.",      color:"text-yellow-600"},
          {label:"Half Day", desc:"Staff arrived but left early.",        color:"text-orange-500"},
          {label:"Absent",   desc:"Staff absent without leave.",          color:"text-red-600"},
          {label:"Leave",    desc:"Staff on official leave.",             color:"text-blue-500"},
          {label:"Other",    desc:"Attendance not marked for staff.",     color:"text-gray-500"},
        ].map(({ label, desc, color }) => (
          <p key={label} className="text-gray-600">
            <span className={`font-semibold ${color}`}>{label}:</span>{" "}{desc}
          </p>
        ))}
      </div>
    </div>
  );
}
/* ──────────────────────────────────────────────────────────────────────── */

export default function StaffProfilePage() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/staff/profile/:staffId");
  const staffId = params?.staffId ?? "";

  const qc = useQueryClient();
  const { data: allStaff, isLoading: loadingStaff } = useListStaff({ query: { queryKey: getListStaffQueryKey() } });
  const { data: acadRecords, isLoading: loadingAcad } = useListStaffAcademicRecords(
    staffId, { query: { queryKey: getListStaffAcademicRecordsQueryKey(staffId), enabled: !!staffId } }
  );
  const { data: workExp, isLoading: loadingExp } = useListStaffWorkExperience(
    staffId, { query: { queryKey: getListStaffWorkExperienceQueryKey(staffId), enabled: !!staffId } }
  );

  const updateStaff  = useUpdateStaff();
  const createAcad   = useCreateStaffAcademicRecord();
  const deleteAcad   = useDeleteStaffAcademicRecord();
  const createExp    = useCreateStaffWorkExperience();
  const deleteExp    = useDeleteStaffWorkExperience();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab]   = useState("profile");
  const [acadDialog, setAcadDialog] = useState(false);
  const [expDialog, setExpDialog]   = useState(false);
  const [acadForm, setAcadForm]     = useState<AcadForm>(EMPTY_ACAD);
  const [expForm, setExpForm]       = useState<ExpForm>(EMPTY_EXP);
  const [uploading, setUploading]   = useState(false);
  const [generatingId, setGeneratingId] = useState(false);
  const [cropSrc, setCropSrc]       = useState<string | null>(null);

  const member = (allStaff ?? []).find(s => s.id === staffId);

  /* ── Monthly Leave Record ── */
  const now = useMemo(() => new Date(), []);
  const currentYear  = now.getFullYear();
  const currentMonth = now.getMonth();

  const { data: payrollPolicy } = useQuery({
    queryKey: ["payroll-policy"],
    queryFn:  () => fetch("/api/payroll-policy", { credentials: "include" }).then(r => r.json()) as Promise<{
      leaveAllowedMonthly: number;
      shortLeaveAllowedMonthly: number;
      lateArrivalAllowedMonthly: number;
    }>,
  });

  const { data: currYearAtt } = useListStaffAttendance(
    staffId,
    { year: currentYear },
    { query: { queryKey: getListStaffAttendanceQueryKey(staffId, { year: currentYear }), enabled: !!staffId } },
  );

  const leaveRecord = useMemo(() => {
    const monthRecs = (currYearAtt ?? []).filter(r => {
      const d = new Date(r.date);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    });
    const leavesAvailed      = monthRecs.filter(r => r.status === "leave").length;
    const shortLeavesAvailed = monthRecs.filter(r => r.status === "halfday").length;
    const lateAvailed        = monthRecs.filter(r => r.status === "late").length;
    const leavesAllowed      = payrollPolicy?.leaveAllowedMonthly      ?? 1;
    const shortAllowed       = payrollPolicy?.shortLeaveAllowedMonthly  ?? 0;
    const lateAllowed        = payrollPolicy?.lateArrivalAllowedMonthly ?? 0;
    return [
      { type: "Leaves",        allowed: leavesAllowed, availed: leavesAvailed,      remaining: Math.max(0, leavesAllowed - leavesAvailed) },
      { type: "Short Leaves",  allowed: shortAllowed,  availed: shortLeavesAvailed, remaining: Math.max(0, shortAllowed  - shortLeavesAvailed) },
      { type: "Late Arrivals", allowed: lateAllowed,   availed: lateAvailed,        remaining: Math.max(0, lateAllowed   - lateAvailed) },
    ];
  }, [currYearAtt, payrollPolicy, currentYear, currentMonth]);


  /* ── Hooks that must stay above any early return ── */
  const handleCropDone = useCallback(async (dataUrl: string) => {
    setCropSrc(null);
    if (!member) return;
    setUploading(true);
    try {
      await updateStaff.mutateAsync({
        staffId,
        data: {
          firstName: member.firstName,
          lastName:  member.lastName,
          photoUrl:  dataUrl,
        } as Parameters<typeof updateStaff.mutateAsync>[0]["data"],
      });
      await qc.invalidateQueries({ queryKey: getListStaffQueryKey() });
    } catch {
      // silent — user can try again
    } finally {
      setUploading(false);
    }
  }, [member, staffId, updateStaff, qc]);

  const handleCropCancel = useCallback(() => {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
  }, [cropSrc]);

  if (loadingStaff) {
    return (
      <div className="space-y-4 p-2">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }
  if (!member) {
    return (
      <div className="p-8 text-center text-gray-500">
        Staff member not found.{" "}
        <button onClick={() => setLocation("/staff/active")} className="text-blue-600 underline">Go back</button>
      </div>
    );
  }

  const fullName = `${member.firstName} ${member.lastName}`;
  const initials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();

  /* ── Image upload ── */
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !member) return;
    e.target.value = "";
    // Open crop dialog with a blob URL
    const objectUrl = URL.createObjectURL(file);
    setCropSrc(objectUrl);
  }

  /* ── Auto-generate Employee ID ── */
  async function handleGenerateEmpId() {
    if (!member) return;
    setGeneratingId(true);
    try {
      const existing = (allStaff ?? []).map(s => s.employeeId ?? "").filter(Boolean);
      let max = 0;
      for (const id of existing) {
        const num = parseInt(id.replace(/\D/g, ""), 10);
        if (!isNaN(num) && num > max) max = num;
      }
      const nextId = `EMP-${String(max + 1).padStart(4, "0")}`;
      await updateStaff.mutateAsync({
        staffId,
        data: {
          firstName:  member.firstName,
          lastName:   member.lastName,
          employeeId: nextId,
        } as Parameters<typeof updateStaff.mutateAsync>[0]["data"],
      });
      await qc.invalidateQueries({ queryKey: getListStaffQueryKey() });
    } finally {
      setGeneratingId(false);
    }
  }

  /* ── Academic record ── */
  async function handleAddAcad() {
    await createAcad.mutateAsync({ staffId, data: { degree: acadForm.degree || null, year: acadForm.year || null, rollNo: acadForm.rollNo || null, marks: acadForm.marks || null, institute: acadForm.institute || null } });
    await qc.invalidateQueries({ queryKey: getListStaffAcademicRecordsQueryKey(staffId) });
    setAcadForm(EMPTY_ACAD); setAcadDialog(false);
  }
  async function handleDeleteAcad(recordId: string) {
    await deleteAcad.mutateAsync({ staffId, recordId });
    await qc.invalidateQueries({ queryKey: getListStaffAcademicRecordsQueryKey(staffId) });
  }

  /* ── Work experience ── */
  async function handleAddExp() {
    await createExp.mutateAsync({ staffId, data: { designation: expForm.designation || null, fromDate: expForm.fromDate || null, toDate: expForm.toDate || null, institute: expForm.institute || null } });
    await qc.invalidateQueries({ queryKey: getListStaffWorkExperienceQueryKey(staffId) });
    setExpForm(EMPTY_EXP); setExpDialog(false);
  }
  async function handleDeleteExp(experienceId: string) {
    await deleteExp.mutateAsync({ staffId, experienceId });
    await qc.invalidateQueries({ queryKey: getListStaffWorkExperienceQueryKey(staffId) });
  }

  return (
    <div className="space-y-4">
      {/* ── Tab bar ── */}
      <div className="flex items-center gap-2 flex-wrap bg-white border rounded-xl px-4 py-3 shadow-sm">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-sm font-semibold transition-all ${tab.color} ${active ? "shadow-md scale-105" : "opacity-70 hover:opacity-100"}`}
            >
              <Icon size={13} /> {tab.label}
            </button>
          );
        })}
        <button onClick={() => setLocation("/staff/active")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold ml-auto shadow-sm transition-all"
        >
          <ArrowLeft size={13} /> Go Back
        </button>
      </div>

      {activeTab === "profile" && (
        <>
          {/* ── Hero Banner ── */}
          <div className="relative rounded-2xl overflow-hidden shadow-lg"
            style={{ background: "linear-gradient(135deg, #1e2a4a 0%, #2d3e6b 50%, #1a3a5c 100%)" }}>
            {/* Decorative circles */}
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-10" style={{ background: "radial-gradient(circle, #60a5fa 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
            <div className="absolute bottom-0 left-0 w-48 h-48 rounded-full opacity-10" style={{ background: "radial-gradient(circle, #818cf8 0%, transparent 70%)", transform: "translate(-30%, 30%)" }} />

            <div className="relative flex items-center gap-6 p-6">
              {/* Photo with upload overlay — single click target, no duplicate input */}
              <div className="relative shrink-0 group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                {member.photoUrl ? (
                  <img src={member.photoUrl} alt={fullName}
                    className="w-28 h-28 rounded-2xl object-cover border-4 border-white/30 shadow-xl" />
                ) : (
                  <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-4xl border-4 border-white/30 shadow-xl">
                    {initials}
                  </div>
                )}
                <div className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                  <Camera size={22} className="text-white" />
                  <span className="text-white text-xs font-semibold">{uploading ? "Uploading…" : "Change Photo"}</span>
                </div>
              </div>

              {/* Main info */}
              <div className="flex-1 text-white">
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="text-2xl font-bold tracking-wide">{fullName}</h1>
                  <span className="bg-green-500 text-white text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <BadgeCheck size={11} /> {(member.status ?? "Active").toUpperCase()}
                  </span>
                </div>
                <p className="text-blue-200 text-sm mb-3">{member.designation ?? member.title ?? "Staff Member"} · {member.department ?? "—"}</p>

                <div className="flex flex-wrap gap-3">
                  {/* EMP ID chip — shows generate button when missing */}
                  <div className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5">
                    <CreditCard size={13} className="text-blue-300 shrink-0" />
                    <div>
                      <div className="text-blue-300 text-[10px] uppercase tracking-wide leading-none">Emp ID</div>
                      {member.employeeId ? (
                        <div className="text-white text-xs font-semibold mt-0.5 font-mono">{member.employeeId}</div>
                      ) : (
                        <button
                          onClick={handleGenerateEmpId}
                          disabled={generatingId}
                          className="flex items-center gap-1 mt-0.5 bg-yellow-400 hover:bg-yellow-300 text-yellow-900 text-[10px] font-bold px-1.5 py-0.5 rounded transition-colors disabled:opacity-60"
                        >
                          <Wand2 size={9} /> {generatingId ? "…" : "Generate"}
                        </button>
                      )}
                    </div>
                  </div>

                  {[
                    { icon: Building2, label: "Dept",   value: member.department ?? "—" },
                    { icon: Phone,     label: "Mobile", value: member.mobileNumber ?? member.phone ?? "—" },
                    { icon: Mail,      label: "Email",  value: member.email ?? "—" },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5">
                      <Icon size={13} className="text-blue-300 shrink-0" />
                      <div>
                        <div className="text-blue-300 text-[10px] uppercase tracking-wide leading-none">{label}</div>
                        <div className="text-white text-xs font-semibold mt-0.5 truncate max-w-[120px]">{value}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Salary badge */}
              {member.salary && (
                <div className="shrink-0 text-center bg-white/10 rounded-2xl px-6 py-4 border border-white/20">
                  <p className="text-blue-300 text-xs uppercase tracking-widest">Monthly Salary</p>
                  <p className="text-white text-2xl font-bold mt-1">{Number(member.salary).toLocaleString()}</p>
                  <p className="text-blue-300 text-xs">{member.paymentMethod ?? "—"}</p>
                </div>
              )}
            </div>
          </div>

          {/* ── Main 2-column layout ── */}
          <div className="flex gap-4">
            {/* Left: info panels */}
            <div className="flex-1 space-y-4">

              {/* 3 info columns */}
              <div className="grid grid-cols-3 gap-4">
                {/* Personal */}
                <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100">
                  <SectionHeader icon={User} title="PERSONAL INFORMATION" color="bg-gradient-to-r from-blue-600 to-blue-500" />
                  <div className="p-4 bg-white">
                    <InfoRow label="Qualification"    value={member.qualification} />
                    <InfoRow label="Date of Birth"    value={member.dateOfBirth} />
                    <InfoRow label="Religion"         value={member.religion} />
                    <InfoRow label="Nationality"      value={member.nationality} />
                    <InfoRow label="Birth Place"      value={member.birthPlace} />
                    <InfoRow label="Caste/Race"       value={member.caste} />
                    <InfoRow label="Gender"           value={member.gender} />
                    <InfoRow label="Blood Group"      value={member.bloodGroup} />
                    <InfoRow label="Writing Hand"     value={member.writingHand} />
                    <InfoRow label="C.N.I.C #"        value={member.cnicNumber} />
                    <InfoRow label="C.N.I.C Expiry"   value={member.cnicExpiry} />
                    <InfoRow label="Disability"       value={member.disability || "None"} />
                  </div>
                </div>

                {/* Contact */}
                <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100">
                  <SectionHeader icon={Phone} title="CONTACT INFORMATION" color="bg-gradient-to-r from-teal-600 to-teal-500" />
                  <div className="p-4 bg-white">
                    <InfoRow label="Mobile"          value={member.mobileNumber ?? member.phone} />
                    <InfoRow label="Landline"         value={member.landlinePhone} />
                    <InfoRow label="WhatsApp"         value={member.whatsappNumber} />
                    <InfoRow label="Email"            value={member.email} />
                  </div>
                  <div className="mx-3 mb-3">
                    <div className="bg-gradient-to-r from-orange-500 to-orange-400 text-white text-center text-xs font-bold py-1.5 rounded-lg mb-3 flex items-center justify-center gap-1.5">
                      <Shield size={12} /> EMERGENCY CONTACT
                    </div>
                    <div className="bg-orange-50 rounded-lg p-3 space-y-0">
                      <InfoRow label="Contact Name"  value={member.emergencyContactName} />
                      <InfoRow label="Relation"      value={member.emergencyContactRelation} />
                      <InfoRow label="Phone"         value={member.emergencyContactPhone} />
                      <InfoRow label="Mobile"        value={member.emergencyContactMobile} />
                      <InfoRow label="Address"       value={member.emergencyContactAddress} />
                    </div>
                  </div>
                </div>

                {/* Professional */}
                <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100">
                  <SectionHeader icon={Briefcase} title="PROFESSIONAL INFORMATION" color="bg-gradient-to-r from-indigo-600 to-indigo-500" />
                  <div className="p-4 bg-white">
                    <InfoRow label="Employee ID"      value={member.employeeId} />
                    <InfoRow label="Joining Date"     value={member.joinedAt ? new Date(member.joinedAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : undefined} />
                    <InfoRow label="Department"       value={member.department} />
                    <InfoRow label="Designation"      value={member.designation ?? member.title} />
                    <InfoRow label="Salary"           value={member.salary ? Number(member.salary).toLocaleString() : undefined} />
                    <InfoRow label="Pay Method"       value={member.paymentMethod} />
                    <InfoRow label="Bank"             value={member.bankName} />
                    <InfoRow label="Branch"           value={member.bankBranch} />
                    <InfoRow label="Account#"         value={member.bankAccountNumber} />
                    <InfoRow label="Social Security"  value={member.socialSecurityNo || "N/A"} />
                    <InfoRow label="EOBI#"            value={member.eobiNo || "N/A"} />
                    <InfoRow label="Tax No"           value={member.taxNumber} />
                  </div>
                </div>
              </div>

              {/* Monthly Leave Record */}
              <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100">
                <SectionHeader icon={Calendar} title="MONTHLY LEAVE RECORD" color="bg-gradient-to-r from-blue-700 to-blue-600" />
                <table className="w-full text-sm bg-white">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {["Sr.", "Type", "Allowed", "Availed", "Remaining"].map(h => (
                        <th key={h} className="px-5 py-2.5 text-left text-gray-500 font-semibold text-xs uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {leaveRecord.map((row, i) => (
                      <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                        <td className="px-5 py-2.5 text-gray-400 text-xs">{i + 1}</td>
                        <td className="px-5 py-2.5 text-gray-700 font-medium">{row.type}</td>
                        <td className="px-5 py-2.5"><span className="bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full">{row.allowed}</span></td>
                        <td className="px-5 py-2.5"><span className="bg-red-100 text-red-600 text-xs font-semibold px-2 py-0.5 rounded-full">{row.availed}</span></td>
                        <td className="px-5 py-2.5"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${row.remaining > 0 ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>{row.remaining}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Academic Record */}
              <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100">
                <div className="bg-gradient-to-r from-green-600 to-emerald-500 text-white px-4 py-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-bold tracking-wide"><GraduationCap size={14} /> ACADEMIC RECORD</span>
                  <button onClick={() => { setAcadForm(EMPTY_ACAD); setAcadDialog(true); }}
                    className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors">
                    <Plus size={12} /> Add
                  </button>
                </div>
                {loadingAcad ? <div className="p-4 bg-white"><Skeleton className="h-10 w-full" /></div> : (
                  <table className="w-full text-sm bg-white">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        {["Sr.", "Degree", "Year", "Roll No", "Marks", "Institute", ""].map(h => (
                          <th key={h} className="px-4 py-2.5 text-left text-gray-500 font-semibold text-xs uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(acadRecords ?? []).map((r, i) => (
                        <tr key={r.id} className={`${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"} hover:bg-blue-50/30 transition-colors`}>
                          <td className="px-4 py-2.5 text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-2.5 text-gray-800 font-medium">{r.degree ?? "—"}</td>
                          <td className="px-4 py-2.5 text-gray-600">{r.year ?? "—"}</td>
                          <td className="px-4 py-2.5 text-gray-600">{r.rollNo ?? "—"}</td>
                          <td className="px-4 py-2.5"><span className="text-green-700 font-semibold">{r.marks ?? "—"}</span></td>
                          <td className="px-4 py-2.5 text-gray-600">{r.institute ?? "—"}</td>
                          <td className="px-4 py-2.5">
                            <button onClick={() => handleDeleteAcad(r.id)} className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors">
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(acadRecords ?? []).length === 0 && (
                        <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-300 text-sm">No academic records — click Add to add one</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Work Experience */}
              <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100">
                <div className="bg-gradient-to-r from-green-600 to-emerald-500 text-white px-4 py-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-bold tracking-wide"><Briefcase size={14} /> WORK EXPERIENCE</span>
                  <button onClick={() => { setExpForm(EMPTY_EXP); setExpDialog(true); }}
                    className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors">
                    <Plus size={12} /> Add
                  </button>
                </div>
                {loadingExp ? <div className="p-4 bg-white"><Skeleton className="h-10 w-full" /></div> : (
                  <table className="w-full text-sm bg-white">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        {["Sr.", "Designation", "From", "To", "Institute", ""].map(h => (
                          <th key={h} className="px-4 py-2.5 text-left text-gray-500 font-semibold text-xs uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(workExp ?? []).map((e, i) => (
                        <tr key={e.id} className={`${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"} hover:bg-blue-50/30 transition-colors`}>
                          <td className="px-4 py-2.5 text-gray-400 text-xs">{i + 1}</td>
                          <td className="px-4 py-2.5 text-gray-800 font-medium">{e.designation ?? "—"}</td>
                          <td className="px-4 py-2.5 text-gray-600">{e.fromDate ?? "—"}</td>
                          <td className="px-4 py-2.5 text-gray-600">{e.toDate ?? "—"}</td>
                          <td className="px-4 py-2.5 text-gray-600">{e.institute ?? "—"}</td>
                          <td className="px-4 py-2.5">
                            <button onClick={() => handleDeleteExp(e.id)} className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors">
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(workExp ?? []).length === 0 && (
                        <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-300 text-sm">No work experience — click Add to add one</td></tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* ── Right Sidebar ── */}
            <div className="w-60 shrink-0 space-y-4">

              {/* Photo upload card */}
              <div className="rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-slate-700 to-slate-600 px-4 py-2.5 text-white text-xs font-bold uppercase tracking-wide flex items-center gap-2">
                  <Camera size={12} /> Staff Photo
                </div>
                <div className="p-4 text-center bg-white space-y-3">
                  <div className="relative mx-auto w-32 h-36 rounded-xl overflow-hidden border-2 border-dashed border-gray-200 cursor-pointer group"
                    onClick={() => fileInputRef.current?.click()}>
                    {member.photoUrl ? (
                      <img src={member.photoUrl} alt={fullName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center gap-2">
                        <User size={32} className="text-slate-400" />
                        <span className="text-slate-400 text-xs">No photo</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                      <Camera size={20} className="text-white" />
                      <span className="text-white text-xs">Browse</span>
                    </div>
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                  <Button onClick={() => fileInputRef.current?.click()} disabled={uploading} size="sm"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-1.5 text-xs">
                    <Camera size={12} /> {uploading ? "Uploading…" : "Browse & Upload"}
                  </Button>
                </div>
              </div>

              {/* Personal details */}
              <div className="rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-purple-600 to-purple-500 px-4 py-2.5 text-white text-xs font-bold uppercase tracking-wide flex items-center gap-2">
                  <User size={12} /> Personal Details
                </div>
                <div className="p-4 bg-white space-y-0">
                  <InfoRow label="Father Name"    value={member.fatherName} />
                  <InfoRow label="Mother Name"    value={member.motherName} />
                  <InfoRow label="Marital Status" value={member.maritalStatus} />
                </div>
              </div>

              {/* Address */}
              <div className="rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-rose-600 to-rose-500 px-4 py-2.5 text-white text-xs font-bold uppercase tracking-wide flex items-center gap-2">
                  <MapPin size={12} /> Address
                </div>
                <div className="p-4 bg-white space-y-3">
                  {member.postalCode && (
                    <div>
                      <p className="text-xs text-gray-400 mb-0.5">Postal Code</p>
                      <p className="text-sm font-medium text-gray-700">{member.postalCode}</p>
                    </div>
                  )}
                  {member.currentAddress && (
                    <div>
                      <p className="text-xs text-gray-400 mb-0.5">Current</p>
                      <p className="text-sm font-medium text-gray-700">{member.currentAddress}</p>
                    </div>
                  )}
                  {member.permanentAddress && (
                    <div>
                      <p className="text-xs text-gray-400 mb-0.5">Permanent</p>
                      <p className="text-sm font-medium text-gray-700">{member.permanentAddress}</p>
                    </div>
                  )}
                  {!member.postalCode && !member.currentAddress && !member.permanentAddress && (
                    <p className="text-xs text-gray-300 text-center py-2">No address on file</p>
                  )}
                </div>
              </div>

              {/* Quick Stats */}
              <div className="rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-white text-xs font-bold uppercase tracking-wide">
                  Academic Records
                </div>
                <div className="p-4 bg-white text-center">
                  <p className="text-3xl font-bold text-amber-500">{(acadRecords ?? []).length}</p>
                  <p className="text-xs text-gray-400 mt-1">Degrees / Certificates</p>
                </div>
              </div>

              <div className="rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-cyan-600 to-cyan-500 px-4 py-2.5 text-white text-xs font-bold uppercase tracking-wide">
                  Work Experience
                </div>
                <div className="p-4 bg-white text-center">
                  <p className="text-3xl font-bold text-cyan-500">{(workExp ?? []).length}</p>
                  <p className="text-xs text-gray-400 mt-1">Previous Positions</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === "attendance" && <AttendanceSection staffId={staffId} />}

      {activeTab !== "profile" && activeTab !== "attendance" && (
        <div className="rounded-2xl border border-gray-100 shadow-sm p-16 text-center bg-white">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
            {(() => { const Tab = TABS.find(t => t.id === activeTab); const Icon = Tab?.icon ?? BookOpen; return <Icon size={28} className="text-gray-400" />; })()}
          </div>
          <p className="text-lg font-semibold text-gray-600 capitalize">{activeTab}</p>
          <p className="text-sm text-gray-400 mt-1">This section is coming soon</p>
        </div>
      )}

      {/* Academic Record Dialog */}
      <Dialog open={acadDialog} onOpenChange={setAcadDialog}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-r from-green-600 to-emerald-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold flex items-center gap-2">
              <GraduationCap size={16} /> Add Academic Record
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">Degree</Label>
                <Input value={acadForm.degree} onChange={e => setAcadForm(p => ({ ...p, degree: e.target.value }))} placeholder="e.g. M.A Islamiyat" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Year</Label>
                <Input value={acadForm.year} onChange={e => setAcadForm(p => ({ ...p, year: e.target.value }))} placeholder="e.g. 2012" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Roll No</Label>
                <Input value={acadForm.rollNo} onChange={e => setAcadForm(p => ({ ...p, rollNo: e.target.value }))} placeholder="e.g. 012875" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Marks</Label>
                <Input value={acadForm.marks} onChange={e => setAcadForm(p => ({ ...p, marks: e.target.value }))} placeholder="e.g. 560/800" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Institute</Label>
                <Input value={acadForm.institute} onChange={e => setAcadForm(p => ({ ...p, institute: e.target.value }))} placeholder="e.g. Punjab University Lahore" className="mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setAcadDialog(false)}>Cancel</Button>
              <Button onClick={handleAddAcad} disabled={createAcad.isPending} className="bg-green-600 hover:bg-green-700 text-white">Save Record</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Work Experience Dialog */}
      <Dialog open={expDialog} onOpenChange={setExpDialog}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-r from-green-600 to-emerald-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold flex items-center gap-2">
              <Briefcase size={16} /> Add Work Experience
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label className="text-sm font-medium">Designation</Label>
                <Input value={expForm.designation} onChange={e => setExpForm(p => ({ ...p, designation: e.target.value }))} placeholder="e.g. Director" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">From Date</Label>
                <Input type="date" value={expForm.fromDate} onChange={e => setExpForm(p => ({ ...p, fromDate: e.target.value }))} className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">To Date</Label>
                <Input type="date" value={expForm.toDate} onChange={e => setExpForm(p => ({ ...p, toDate: e.target.value }))} className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Institute</Label>
                <Input value={expForm.institute} onChange={e => setExpForm(p => ({ ...p, institute: e.target.value }))} placeholder="e.g. Premier School System" className="mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setExpDialog(false)}>Cancel</Button>
              <Button onClick={handleAddExp} disabled={createExp.isPending} className="bg-green-600 hover:bg-green-700 text-white">Save Experience</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Image Crop Dialog ── */}
      {cropSrc && (
        <ImageCropDialog
          open
          imageSrc={cropSrc}
          onCancel={handleCropCancel}
          onCrop={handleCropDone}
        />
      )}
    </div>
  );
}
