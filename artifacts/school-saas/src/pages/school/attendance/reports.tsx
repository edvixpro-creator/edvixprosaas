import { useState, useMemo } from "react";
import {
  useListStaff, getListStaffQueryKey,
  useListStaffAttendance, getListStaffAttendanceQueryKey,
  useListClasses, getListClassesQueryKey,
  useGetAttendanceRoster, getGetAttendanceRosterQueryKey,
} from "@workspace/api-client-react";
import { BarChart2, Users, GraduationCap, TrendingUp, Download, Calendar } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const STATUSES_STAFF = ["present","absent","late","halfday","leave","holiday","other"] as const;
type StaffStatus = typeof STATUSES_STAFF[number];

const STATUS_COLORS: Record<StaffStatus, string> = {
  present: "#22c55e", absent: "#ef4444", late: "#f59e0b",
  halfday: "#f97316", leave: "#3b82f6", holiday: "#a855f7", other: "#9ca3af",
};

const STATUS_BG: Record<StaffStatus, string> = {
  present: "bg-green-500", absent: "bg-red-500", late: "bg-yellow-400",
  halfday: "bg-orange-400", leave: "bg-blue-500", holiday: "bg-purple-500", other: "bg-gray-400",
};

type Tab = "staff" | "students";

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

function todayKey() { return new Date().toISOString().slice(0,10); }

/* ── Stat card ─────────────────────────────────────────────────────────────── */
function StatCard({ label, value, sub, color }: { label: string; value: number | string; sub?: string; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center mb-3`}>
        <TrendingUp size={18} className="text-white" />
      </div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <div className="text-sm text-gray-500 mt-0.5">{label}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </div>
  );
}

/* ── Horizontal bar ─────────────────────────────────────────────────────────── */
function Bar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const w = pct(value, total);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-600 font-medium capitalize">{label}</span>
        <span className="text-gray-500">{value} <span className="text-gray-400">({w}%)</span></span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${w}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

/* ── Month column chart (pure CSS) ──────────────────────────────────────────── */
function MonthChart({ data }: { data: { month: string; present: number; absent: number; total: number }[] }) {
  const maxTotal = Math.max(...data.map(d => d.total), 1);
  return (
    <div className="flex items-end gap-1.5 h-32">
      {data.map(d => (
        <div key={d.month} className="flex-1 flex flex-col items-center gap-0.5">
          <div className="w-full flex flex-col justify-end" style={{ height: 96 }}>
            <div className="w-full flex flex-col gap-px" style={{ height: `${pct(d.total, maxTotal)}%` }}>
              <div className="w-full rounded-t-sm" style={{ flex: d.absent, backgroundColor: "#ef4444", minHeight: d.absent > 0 ? 2 : 0 }} />
              <div className="w-full rounded-t-sm" style={{ flex: d.present, backgroundColor: "#22c55e", minHeight: d.present > 0 ? 2 : 0 }} />
            </div>
          </div>
          <span className="text-[9px] text-gray-400 font-medium">{d.month}</span>
        </div>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   Staff Reports
══════════════════════════════════════════════════════════════════════════════ */
function StaffReports() {
  const currentYear = new Date().getFullYear();
  const [year, setYear]       = useState(currentYear);
  const [staffId, setStaffId] = useState<string>("");

  const { data: allStaff } = useListStaff({ query: { queryKey: getListStaffQueryKey() } });

  const { data: attRecords } = useListStaffAttendance(
    staffId,
    { year },
    { query: { queryKey: getListStaffAttendanceQueryKey(staffId, { year }), enabled: !!staffId } },
  );

  /* Build date → status map */
  const attMap = useMemo(() => {
    const m = new Map<string, StaffStatus>();
    for (const r of attRecords ?? []) m.set(r.date, r.status as StaffStatus);
    return m;
  }, [attRecords]);

  /* Count statuses across the year */
  const yearStats = useMemo(() => {
    const counts: Record<StaffStatus, number> = { present:0, absent:0, late:0, halfday:0, leave:0, holiday:0, other:0 };
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= new Date(year, m + 1, 0).getDate(); d++) {
        const dt = new Date(year, m, d);
        if (dt > new Date()) continue;
        const key = `${year}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
        const s: StaffStatus = attMap.get(key) ?? (dt.getDay() === 0 ? "holiday" : "other");
        counts[s]++;
      }
    }
    return counts;
  }, [year, attMap]);

  const totalPast = Object.values(yearStats).reduce((a, b) => a + b, 0);

  /* Monthly breakdown */
  const monthlyData = useMemo(() => MONTHS.map((month, mi) => {
    let present = 0, absent = 0, total = 0;
    for (let d = 1; d <= new Date(year, mi + 1, 0).getDate(); d++) {
      const dt = new Date(year, mi, d);
      if (dt > new Date()) continue;
      const key = `${year}-${String(mi+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const s: StaffStatus = attMap.get(key) ?? (dt.getDay() === 0 ? "holiday" : "other");
      total++;
      if (s === "present" || s === "late" || s === "halfday") present++;
      if (s === "absent") absent++;
    }
    return { month: month.slice(0,3), present, absent, total };
  }), [year, attMap]);

  const yearOptions = Array.from({ length: 6 }, (_, i) => currentYear - i);
  const selectedStaff = allStaff?.find(s => s.id === staffId);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <Label className="text-sm font-medium text-gray-700">Staff Member</Label>
          <Select value={staffId} onValueChange={setStaffId}>
            <SelectTrigger className="mt-1.5 w-56"><SelectValue placeholder="Select staff…" /></SelectTrigger>
            <SelectContent>
              {allStaff?.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-sm font-medium text-gray-700">Year</Label>
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="mt-1.5 w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!staffId ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm py-20 text-center text-gray-400">
          <Users size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Select a staff member to view their attendance report</p>
        </div>
      ) : (
        <>
          {/* Staff info */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-5 text-white flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center text-xl font-bold">
              {selectedStaff ? `${selectedStaff.firstName[0]}${selectedStaff.lastName[0]}`.toUpperCase() : "?"}
            </div>
            <div>
              <div className="font-bold text-lg">{selectedStaff?.firstName} {selectedStaff?.lastName}</div>
              <div className="text-blue-200 text-sm">{selectedStaff?.designation ?? selectedStaff?.department ?? "Staff"}</div>
            </div>
            <div className="ml-auto text-right">
              <div className="text-blue-200 text-xs">Attendance Rate</div>
              <div className="text-3xl font-bold">
                {pct((yearStats.present + yearStats.late + yearStats.halfday), totalPast)}%
              </div>
            </div>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-4 gap-4">
            <StatCard label="Days Present"  value={yearStats.present}  color="bg-green-500" />
            <StatCard label="Days Absent"   value={yearStats.absent}   color="bg-red-500" />
            <StatCard label="Days Late"     value={yearStats.late}     color="bg-yellow-400" />
            <StatCard label="Days on Leave" value={yearStats.leave}    color="bg-blue-500" />
          </div>

          <div className="grid grid-cols-2 gap-6">
            {/* Status breakdown */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-gray-800 mb-4">Status Breakdown ({year})</h3>
              <div className="space-y-3">
                {STATUSES_STAFF.map(s => (
                  <Bar key={s} label={s} value={yearStats[s]} total={totalPast} color={STATUS_COLORS[s]} />
                ))}
              </div>
            </div>

            {/* Monthly chart */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-gray-800 mb-4">Monthly Overview ({year})</h3>
              <MonthChart data={monthlyData} />
              <div className="flex gap-4 mt-3">
                <span className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" /> Present</span>
                <span className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" /> Absent</span>
              </div>
            </div>
          </div>

          {/* Monthly table */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">Monthly Breakdown</h3>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["Month","Present","Absent","Late","Leave","Total","Rate"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {monthlyData.map((row, i) => {
                  const m = row.month;
                  const mi = i;
                  const late   = Array.from({length: new Date(year, mi+1,0).getDate()},(_,d)=>new Date(year,mi,d+1))
                    .filter(dt=>dt<=new Date()).reduce((acc,dt)=>{
                      const k=`${year}-${String(mi+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}`;
                      return acc+(attMap.get(k)==="late"?1:0);
                    },0);
                  const leave_ = Array.from({length: new Date(year, mi+1,0).getDate()},(_,d)=>new Date(year,mi,d+1))
                    .filter(dt=>dt<=new Date()).reduce((acc,dt)=>{
                      const k=`${year}-${String(mi+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}`;
                      return acc+(attMap.get(k)==="leave"?1:0);
                    },0);
                  const rate = pct(row.present, row.total);
                  return (
                    <tr key={m} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-4 py-3 font-medium text-gray-800">{MONTHS[i]} {year}</td>
                      <td className="px-4 py-3"><span className="text-green-700 font-semibold">{row.present}</span></td>
                      <td className="px-4 py-3"><span className="text-red-600 font-semibold">{row.absent}</span></td>
                      <td className="px-4 py-3"><span className="text-yellow-600 font-semibold">{late}</span></td>
                      <td className="px-4 py-3"><span className="text-blue-600 font-semibold">{leave_}</span></td>
                      <td className="px-4 py-3 text-gray-600">{row.total}</td>
                      <td className="px-4 py-3">
                        <span className={`font-bold ${rate >= 80 ? "text-green-600" : rate >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                          {row.total > 0 ? `${rate}%` : "—"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   Student Reports
══════════════════════════════════════════════════════════════════════════════ */
function StudentReports() {
  const currentYear = new Date().getFullYear();
  const [classId, setClassId] = useState("");
  const [month, setMonth]     = useState(new Date().getMonth());
  const [year, setYear]       = useState(currentYear);

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const dateStr = `${year}-${String(month+1).padStart(2,"0")}-01`;
  const { data: roster } = useGetAttendanceRoster(
    { classId, date: dateStr },
    { query: { enabled: !!classId, queryKey: getGetAttendanceRosterQueryKey({ classId, date: dateStr }) } },
  );

  const daysInMonth = new Date(year, month+1, 0).getDate();
  const workdays    = Array.from({length: daysInMonth}, (_,d)=> new Date(year,month,d+1))
    .filter(dt => dt.getDay() !== 0).length;

  const total    = roster?.entries.length ?? 0;
  const present  = roster?.entries.filter(e => e.status === "present").length ?? 0;
  const absent   = roster?.entries.filter(e => e.status === "absent").length ?? 0;
  const late     = roster?.entries.filter(e => e.status === "late").length ?? 0;
  const excused  = roster?.entries.filter(e => e.status === "excused").length ?? 0;

  const yearOptions = Array.from({length:6},(_,i)=>currentYear-i);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <Label className="text-sm font-medium text-gray-700">Class</Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="mt-1.5 w-48"><SelectValue placeholder="Select class…" /></SelectTrigger>
            <SelectContent>
              {classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-sm font-medium text-gray-700">Month</Label>
          <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
            <SelectTrigger className="mt-1.5 w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m,i) => <SelectItem key={i} value={String(i)}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-sm font-medium text-gray-700">Year</Label>
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="mt-1.5 w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!classId ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm py-20 text-center text-gray-400">
          <GraduationCap size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Select a class to view attendance report</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4">
            <StatCard label="Total Students" value={total}    color="bg-blue-500"   />
            <StatCard label="Present Today"  value={present}  color="bg-green-500"  />
            <StatCard label="Absent Today"   value={absent}   color="bg-red-500"    />
            <StatCard label="Late / Excused" value={late + excused} color="bg-yellow-400" />
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-gray-800 mb-4">Attendance Breakdown</h3>
              <div className="space-y-3">
                {[
                  { label:"Present", value:present, color:"#22c55e" },
                  { label:"Absent",  value:absent,  color:"#ef4444" },
                  { label:"Late",    value:late,    color:"#f59e0b" },
                  { label:"Excused", value:excused, color:"#3b82f6" },
                ].map(row => <Bar key={row.label} {...row} total={total || 1} />)}
              </div>
              <div className="mt-4 bg-blue-50 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-blue-700">{pct(present, total || 1)}%</div>
                <div className="text-xs text-blue-500">Present rate for {MONTHS[month]} {year}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-gray-800 mb-4">Class Info</h3>
              <div className="space-y-3 text-sm">
                {[
                  { label:"Class", value:classes?.find(c=>c.id===classId)?.name ?? "—" },
                  { label:"Total Students", value:total },
                  { label:"Month", value:`${MONTHS[month]} ${year}` },
                  { label:"Working Days (est.)", value:workdays },
                  { label:"Days in Month", value:daysInMonth },
                ].map(row => (
                  <div key={row.label} className="flex justify-between py-2 border-b border-gray-50 last:border-0">
                    <span className="text-gray-500">{row.label}</span>
                    <span className="font-semibold text-gray-800">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Student list */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Student Attendance — {MONTHS[month]} {year}</h3>
              <span className="text-xs text-gray-400">{roster?.entries.length ?? 0} students</span>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["#","Student","Admission No","Status"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {roster?.entries.map((e, i) => {
                  const statusColors: Record<string,string> = {
                    present:"bg-green-100 text-green-700", absent:"bg-red-100 text-red-700",
                    late:"bg-yellow-100 text-yellow-700", excused:"bg-blue-100 text-blue-700",
                  };
                  return (
                    <tr key={e.studentId} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-400">{i+1}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{e.studentName}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs font-mono">{e.admissionNo}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${statusColors[e.status] ?? "bg-gray-100 text-gray-600"}`}>
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {(!roster || roster.entries.length === 0) && (
                  <tr><td colSpan={4} className="py-10 text-center text-gray-400">No data for selected date.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   Main Reports Page
══════════════════════════════════════════════════════════════════════════════ */
export default function AttendanceReportsPage() {
  const [tab, setTab] = useState<Tab>("staff");
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance Reports</h1>
          <p className="text-sm text-gray-500 mt-0.5">Analyse staff and student attendance trends</p>
        </div>
      </div>

      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {([
          { id:"staff", label:"Staff Reports", icon:Users },
          { id:"students", label:"Student Reports", icon:GraduationCap },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id as Tab)}
            className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === id ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-900"}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === "staff"    && <StaffReports />}
      {tab === "students" && <StudentReports />}
    </div>
  );
}
