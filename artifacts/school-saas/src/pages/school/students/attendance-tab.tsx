import { useState, useMemo, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, TrendingUp, UserCheck, UserX, Timer, Umbrella, CalendarOff, Sun } from "lucide-react";

type AttendanceRecord = { id: string; date: string; status: string; classId: string };

const STATUS = {
  present:  { label: "P", bg: "bg-emerald-500",  text: "text-white", dot: "bg-emerald-500",  full: "Present",  gradient: "from-emerald-400 to-emerald-600" },
  absent:   { label: "A", bg: "bg-rose-500",     text: "text-white", dot: "bg-rose-500",     full: "Absent",   gradient: "from-rose-400 to-rose-600"       },
  late:     { label: "L", bg: "bg-amber-400",    text: "text-white", dot: "bg-amber-400",    full: "Late",     gradient: "from-amber-300 to-amber-500"     },
  half_day: { label: "H", bg: "bg-orange-400",   text: "text-white", dot: "bg-orange-400",   full: "Half Day", gradient: "from-orange-300 to-orange-500"   },
  leave:    { label: "LV", bg: "bg-violet-400",  text: "text-white", dot: "bg-violet-400",   full: "Leave",    gradient: "from-violet-400 to-violet-600"   },
  holiday:  { label: "HO", bg: "bg-teal-400",    text: "text-white", dot: "bg-teal-400",     full: "Holiday",  gradient: "from-teal-300 to-teal-500"       },
  excused:  { label: "E", bg: "bg-sky-400",      text: "text-white", dot: "bg-sky-400",      full: "Excused",  gradient: "from-sky-400 to-sky-500"         },
  unmarked: { label: "·", bg: "bg-slate-100",    text: "text-slate-400", dot: "bg-slate-300", full: "Unmarked", gradient: "" },
};

const DAY_NAMES   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmt2(n: number) { return String(n).padStart(2, "0"); }

function PctBar({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-slate-300 text-xs">—</span>;
  const bar  = pct >= 85 ? "bg-emerald-500" : pct >= 70 ? "bg-amber-400" : "bg-rose-500";
  const text = pct >= 85 ? "text-emerald-600" : pct >= 70 ? "text-amber-600" : "text-rose-600";
  return (
    <div className="flex items-center gap-2 min-w-[100px]">
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${bar} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-bold tabular-nums w-8 text-right ${text}`}>{pct}%</span>
    </div>
  );
}

function Chip({ val, colorCls }: { val: number; colorCls: string }) {
  if (!val) return <span className="text-slate-300 text-xs">—</span>;
  return (
    <span className={`inline-flex items-center justify-center min-w-[26px] h-5 rounded-md px-1.5 text-xs font-bold ${colorCls}`}>
      {val}
    </span>
  );
}

export default function AttendanceTab({ studentId }: { studentId: string }) {
  const now = new Date();
  const [year,  setYear]  = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/attendance/student/${studentId}?year=${year}`)
      .then((r) => r.ok ? r.json() : [])
      .then((data) => { setRecords(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [studentId, year]);

  const byMonth = useMemo(() => {
    const map: Record<string, Record<string, string>> = {};
    for (const r of records) {
      const ym = r.date.slice(0, 7);
      if (!map[ym]) map[ym] = {};
      map[ym][r.date] = r.status;
    }
    return map;
  }, [records]);

  const monthStats = useMemo(() => {
    return MONTH_NAMES.map((name, idx) => {
      const ym  = `${year}-${fmt2(idx + 1)}`;
      const rec = byMonth[ym] ?? {};
      const c = { present: 0, absent: 0, late: 0, half_day: 0, leave: 0, holiday: 0, excused: 0, total: 0 };
      for (const s of Object.values(rec)) {
        c.total++;
        if      (s === "present")  c.present++;
        else if (s === "absent")   c.absent++;
        else if (s === "late")     c.late++;
        else if (s === "half_day") c.half_day++;
        else if (s === "leave")    c.leave++;
        else if (s === "holiday")  c.holiday++;
        else if (s === "excused")  c.excused++;
      }
      // working days = total - holidays
      const working = c.total - c.holiday;
      const attended = c.present + c.late + c.half_day * 0.5;
      const pct = working > 0 ? Math.round((attended / working) * 100) : null;
      return { name, ym, idx, ...c, working, pct };
    });
  }, [byMonth, year]);

  const calendarDays = useMemo(() => {
    const ym = `${year}-${fmt2(month + 1)}`;
    const rec = byMonth[ym] ?? {};
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDow    = new Date(year, month, 1).getDay();
    const cells: Array<{ day: number | null; date: string; status: string }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ day: null, date: "", status: "" });
    for (let d = 1; d <= daysInMonth; d++) {
      const date  = `${year}-${fmt2(month + 1)}-${fmt2(d)}`;
      const dow   = new Date(year, month, d).getDay();
      const status = dow === 0 || dow === 6 ? "weekend" : (rec[date] ?? "unmarked");
      cells.push({ day: d, date, status });
    }
    return cells;
  }, [byMonth, year, month]);

  const sel = monthStats[month];

  const yearTotals = useMemo(() => {
    const t = { present: 0, absent: 0, late: 0, half_day: 0, leave: 0, holiday: 0 };
    for (const m of monthStats) {
      t.present  += m.present;  t.absent  += m.absent;
      t.late     += m.late;     t.half_day += m.half_day;
      t.leave    += m.leave;    t.holiday  += m.holiday;
    }
    const working  = monthStats.reduce((s,m)=>s+m.working, 0);
    const attended = t.present + t.late + t.half_day * 0.5;
    const ytd = working > 0 ? Math.round((attended / working) * 100) : null;
    return { ...t, ytd };
  }, [monthStats]);

  function prevMonth() { if (month === 0) { setMonth(11); setYear(y=>y-1); } else setMonth(m=>m-1); }
  function nextMonth() { if (month === 11) { setMonth(0); setYear(y=>y+1); } else setMonth(m=>m+1); }

  if (loading) return (
    <div className="space-y-3 mt-4">
      {[1,2,3].map(i=><Skeleton key={i} className="h-16 rounded-2xl"/>)}
    </div>
  );

  return (
    <div className="space-y-5 mt-2">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-800 tracking-tight">Attendance Overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">Monthly breakdown · {year}</p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl shadow-sm px-1 py-1">
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 rounded-lg hover:bg-slate-100" onClick={()=>setYear(y=>y-1)}>
            <ChevronLeft size={14}/>
          </Button>
          <span className="text-sm font-bold px-3 text-slate-700 tabular-nums">{year}</span>
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 rounded-lg hover:bg-slate-100" onClick={()=>setYear(y=>y+1)}>
            <ChevronRight size={14}/>
          </Button>
        </div>
      </div>

      {/* ── Year KPI cards (7 stats) ─────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
        {[
          { label: "Present",  val: yearTotals.present,  icon: UserCheck,   color:"text-emerald-600", bg:"bg-emerald-50",  ring:"ring-emerald-100" },
          { label: "Absent",   val: yearTotals.absent,   icon: UserX,       color:"text-rose-600",    bg:"bg-rose-50",     ring:"ring-rose-100"    },
          { label: "Late",     val: yearTotals.late,     icon: Timer,       color:"text-amber-600",   bg:"bg-amber-50",    ring:"ring-amber-100"   },
          { label: "Half Day", val: yearTotals.half_day, icon: Sun,         color:"text-orange-600",  bg:"bg-orange-50",   ring:"ring-orange-100"  },
          { label: "Leave",    val: yearTotals.leave,    icon: Umbrella,    color:"text-violet-600",  bg:"bg-violet-50",   ring:"ring-violet-100"  },
          { label: "Holiday",  val: yearTotals.holiday,  icon: CalendarOff, color:"text-teal-600",    bg:"bg-teal-50",     ring:"ring-teal-100"    },
          { label: "YTD %",    val: yearTotals.ytd !== null ? `${yearTotals.ytd}%` : "—", icon: TrendingUp,
            color: yearTotals.ytd && yearTotals.ytd>=80 ? "text-emerald-600" : yearTotals.ytd && yearTotals.ytd>=65 ? "text-amber-600" : "text-rose-600",
            bg:"bg-slate-50", ring:"ring-slate-100" },
        ].map((k) => (
          <div key={k.label} className={`${k.bg} ring-1 ${k.ring} rounded-2xl p-3 space-y-1.5 col-span-1`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide leading-none">{k.label}</span>
              <k.icon size={13} className={k.color}/>
            </div>
            <p className={`text-xl font-black ${k.color} leading-none tabular-nums`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* ── Monthly breakdown table ──────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Monthly Breakdown</span>
          <span className="text-[10px] text-slate-400">Click a row to view day details</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60">
                <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Month</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wide text-center">Days</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-emerald-600 uppercase tracking-wide text-center">Present</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-rose-600 uppercase tracking-wide text-center">Absent</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-amber-600 uppercase tracking-wide text-center">Late</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-orange-600 uppercase tracking-wide text-center">Half Day</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-violet-600 uppercase tracking-wide text-center">Leave</th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-teal-600 uppercase tracking-wide text-center">Holiday</th>
                <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Percentage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {monthStats.map((ms) => {
                const isSelected = ms.idx === month;
                return (
                  <tr
                    key={ms.ym}
                    onClick={() => setMonth(ms.idx)}
                    className={`cursor-pointer transition-all duration-150 ${
                      isSelected ? "bg-indigo-50/80" : "hover:bg-slate-50/60"
                    }`}
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        {isSelected && <div className="w-1 h-5 rounded-full bg-indigo-500 shrink-0" />}
                        <span className={`font-semibold ${isSelected ? "text-indigo-700" : "text-slate-700"}`}>
                          {ms.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-center text-slate-500 font-medium">
                      {ms.working || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Chip val={ms.present}  colorCls="bg-emerald-50 text-emerald-700"/>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Chip val={ms.absent}   colorCls="bg-rose-50 text-rose-600"/>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Chip val={ms.late}     colorCls="bg-amber-50 text-amber-600"/>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Chip val={ms.half_day} colorCls="bg-orange-50 text-orange-600"/>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Chip val={ms.leave}    colorCls="bg-violet-50 text-violet-600"/>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Chip val={ms.holiday}  colorCls="bg-teal-50 text-teal-600"/>
                    </td>
                    <td className="px-4 py-2.5">
                      <PctBar pct={ms.pct}/>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Calendar detail ──────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-white font-bold text-sm tracking-tight">{MONTH_NAMES[month]} {year}</h3>
            <p className="text-indigo-200 text-[11px] mt-0.5">
              {sel.working > 0 ? `${sel.working} working days` : "No records this month"}
              {sel.holiday > 0 && ` · ${sel.holiday} holiday${sel.holiday>1?"s":""}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {sel.pct !== null && (
              <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                sel.pct>=85 ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30"
                : sel.pct>=70 ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30"
                : "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/30"
              }`}>
                {sel.pct}% attendance
              </div>
            )}
            <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1">
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-white hover:bg-white/20 rounded-lg" onClick={prevMonth}>
                <ChevronLeft size={14}/>
              </Button>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-white hover:bg-white/20 rounded-lg" onClick={nextMonth}>
                <ChevronRight size={13}/>
              </Button>
            </div>
          </div>
        </div>

        {/* Month quick-jump */}
        <div className="flex gap-1 px-4 py-3 border-b border-slate-100 overflow-x-auto">
          {MONTH_SHORT.map((m,i) => (
            <button key={m} onClick={()=>setMonth(i)}
              className={`shrink-0 text-[10px] font-semibold px-2.5 py-1 rounded-lg transition-all ${
                i===month ? "bg-indigo-600 text-white shadow-sm"
                : monthStats[i].total>0 ? "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                : "text-slate-300 cursor-default"
              }`}>
              {m}
            </button>
          ))}
        </div>

        {/* 7-col KPI */}
        <div className="grid grid-cols-7 divide-x divide-slate-100 border-b border-slate-100 text-center">
          {[
            { label:"Present",  val:sel.present,  c:"text-emerald-600 bg-emerald-50/40" },
            { label:"Absent",   val:sel.absent,   c:"text-rose-600    bg-rose-50/40"    },
            { label:"Late",     val:sel.late,     c:"text-amber-600   bg-amber-50/40"   },
            { label:"Half Day", val:sel.half_day, c:"text-orange-600  bg-orange-50/40"  },
            { label:"Leave",    val:sel.leave,    c:"text-violet-600  bg-violet-50/40"  },
            { label:"Holiday",  val:sel.holiday,  c:"text-teal-600    bg-teal-50/40"    },
            { label:"Days",     val:sel.working,  c:"text-slate-600   bg-slate-50/40"   },
          ].map((k) => (
            <div key={k.label} className={`py-2.5 ${k.c}`}>
              <span className="text-base font-black leading-none block">{k.val}</span>
              <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide mt-0.5 block">{k.label}</span>
            </div>
          ))}
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/50">
          {DAY_NAMES.map((d) => (
            <div key={d} className={`text-center py-2 text-[10px] font-bold uppercase tracking-wider ${
              d==="Sun"||d==="Sat" ? "text-slate-300" : "text-slate-500"
            }`}>{d}</div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1.5 p-3 bg-slate-50/30">
          {calendarDays.map((cell, i) => {
            if (!cell.day) return <div key={i} className="aspect-square"/>;
            if (cell.status==="weekend") return (
              <div key={i} className="aspect-square flex items-center justify-center rounded-xl bg-slate-100/60">
                <span className="text-[12px] text-slate-300 font-semibold">{cell.day}</span>
              </div>
            );
            const cfg = STATUS[cell.status as keyof typeof STATUS] ?? STATUS.unmarked;
            const isUnmarked = cell.status==="unmarked";
            return (
              <div key={i} title={`${cell.date} — ${cfg.full}`}
                className={`aspect-square flex flex-col items-center justify-center rounded-xl cursor-default transition-transform hover:scale-105 ${
                  isUnmarked ? "bg-slate-100 ring-1 ring-slate-200"
                  : `bg-gradient-to-br ${cfg.gradient} shadow-sm`
                }`}>
                <span className={`text-[12px] font-bold leading-none ${cfg.text}`}>{cell.day}</span>
                <span className={`text-[8px] leading-none mt-0.5 font-semibold ${cfg.text} ${isUnmarked?"opacity-40":"opacity-90"}`}>
                  {cfg.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 border-t border-slate-100 bg-white">
          {(["present","absent","late","half_day","leave","holiday"] as const).map((k) => (
            <div key={k} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${STATUS[k].dot}`}/>
              <span className="text-[11px] text-slate-500 font-medium">{STATUS[k].full}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-200"/>
            <span className="text-[11px] text-slate-400">Weekend</span>
          </div>
        </div>
      </div>
    </div>
  );
}
