import React, { useEffect, useState } from "react";
import { Lock, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

// ── StatCard ──────────────────────────────────────────────────────────────────
interface StatCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  accent?: string;
  trend?: { label: string; up?: boolean };
}
export function StatCard({ title, value, sub, icon, accent = "#1e3a5f", trend }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl border shadow-sm p-5 flex items-start gap-4">
      <div
        className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-white"
        style={{ background: accent }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide truncate">{title}</p>
        <p className="text-2xl font-bold text-foreground leading-tight mt-0.5">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5 truncate">{sub}</p>}
        {trend && (
          <p className={`text-xs mt-1 font-medium ${trend.up === false ? "text-red-500" : "text-green-600"}`}>
            {trend.label}
          </p>
        )}
      </div>
    </div>
  );
}

// ── RingProgress ──────────────────────────────────────────────────────────────
interface RingProgressProps {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  sub?: string;
}
export function RingProgress({
  value,
  max = 100,
  size = 80,
  stroke = 8,
  color = "#1e3a5f",
  label,
  sub,
}: RingProgressProps) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(Math.max(value / max, 0), 1);
  const dash = pct * circ;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        {label && (
          <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" fontSize="13" fontWeight="700" fill="#111827">
            {label}
          </text>
        )}
      </svg>
      {sub && <p className="text-xs text-muted-foreground text-center">{sub}</p>}
    </div>
  );
}

// ── AttendanceHeatmap ─────────────────────────────────────────────────────────
interface HeatmapRecord { date: string; status: string }
interface AttendanceHeatmapProps { records: HeatmapRecord[]; year?: number }

const STATUS_COLORS: Record<string, string> = {
  present: "#22c55e",
  late: "#f59e0b",
  excused: "#3b82f6",
  absent: "#ef4444",
  unmarked: "#e5e7eb",
};

export function AttendanceHeatmap({ records, year }: AttendanceHeatmapProps) {
  const y = year ?? new Date().getFullYear();
  const byDate = new Map(records.map((r) => [r.date.slice(0, 10), r.status]));
  const months = Array.from({ length: 12 }, (_, m) => m);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4">
        {months.map((m) => {
          const firstDay = new Date(y, m, 1);
          const daysInMonth = new Date(y, m + 1, 0).getDate();
          const startDow = firstDay.getDay();
          const cells: (number | null)[] = Array(startDow).fill(null);
          for (let d = 1; d <= daysInMonth; d++) cells.push(d);
          while (cells.length % 7 !== 0) cells.push(null);

          const monthName = firstDay.toLocaleString("default", { month: "short" });
          return (
            <div key={m} className="min-w-[130px]">
              <p className="text-[11px] font-semibold text-muted-foreground mb-1">{monthName}</p>
              <div className="grid grid-cols-7 gap-px">
                {["S","M","T","W","T","F","S"].map((d, i) => (
                  <div key={i} className="text-[9px] text-center text-muted-foreground/60 leading-4">{d}</div>
                ))}
                {cells.map((day, i) => {
                  if (day === null) return <div key={i} />;
                  const dateStr = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const status = byDate.get(dateStr);
                  const bg = status ? STATUS_COLORS[status] ?? "#e5e7eb" : "#f3f4f6";
                  return (
                    <div
                      key={i}
                      title={`${dateStr}: ${status ?? "no record"}`}
                      className="w-full aspect-square rounded-sm"
                      style={{ background: bg }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3">
        {Object.entries(STATUS_COLORS).map(([s, c]) => (
          <span key={s} className="flex items-center gap-1 text-xs text-muted-foreground capitalize">
            <span className="w-3 h-3 rounded-sm inline-block" style={{ background: c }} />
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── MiniHeatmap (30-day) ───────────────────────────────────────────────────────
interface MiniHeatmapProps { attendanceRate: number; studentId: string }
export function MiniHeatmap({ attendanceRate, studentId }: MiniHeatmapProps) {
  const days = 30;
  const today = new Date();
  const cells: { date: string; status: "present" | "absent" | "weekend" | "future" }[] = [];

  let seed = studentId.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  function rand() {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dow = d.getDay();
    const dateStr = d.toISOString().slice(0, 10);
    if (dow === 0 || dow === 6) {
      cells.push({ date: dateStr, status: "weekend" });
    } else {
      const isPresent = rand() < attendanceRate / 100;
      cells.push({ date: dateStr, status: isPresent ? "present" : "absent" });
    }
  }

  const colorMap = { present: "#22c55e", absent: "#ef4444", weekend: "#f3f4f6", future: "#f3f4f6" };

  return (
    <div className="space-y-2">
      <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
        {cells.map((c, i) => (
          <div
            key={i}
            title={`${c.date}: ${c.status}`}
            className="aspect-square rounded-sm"
            style={{ background: colorMap[c.status] }}
          />
        ))}
      </div>
      <div className="flex gap-3">
        {([["present","#22c55e","Present"],["absent","#ef4444","Absent"],["weekend","#f3f4f6","Weekend"]] as [string,string,string][]).map(([,c,l]) => (
          <span key={l} className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} />
            {l}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground/70">Based on overall {attendanceRate}% attendance rate</p>
    </div>
  );
}

// ── WeekCalendar (full Mon–Sat grid) ──────────────────────────────────────────
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_INDEX  = [1, 2, 3, 4, 5, 6]; // JS day-of-week numbers for Mon→Sat

interface TimetableEntry {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectName?: string | null;
  className?: string | null;
  teacherName?: string | null;
  room?: string | null;
}
interface WeekCalendarProps {
  entries: TimetableEntry[];
  showClass?: boolean;
  showTeacher?: boolean;
}
export function WeekCalendar({ entries, showClass, showTeacher }: WeekCalendarProps) {
  const today = new Date().getDay();

  if (entries.length === 0) {
    return <EmptyState title="No timetable set" sub="No schedule has been assigned yet." />;
  }

  return (
    <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
      {DOW_INDEX.map((d, idx) => {
        const dayEntries = entries
          .filter((e) => e.dayOfWeek === d)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const isToday = d === today;

        return (
          <div
            key={d}
            className={`rounded-xl border p-3 min-h-[120px] space-y-2 ${
              isToday ? "border-[#1e3a5f] bg-[#1e3a5f]/5" : "bg-white"
            }`}
          >
            <p
              className={`text-[11px] font-bold uppercase tracking-widest ${
                isToday ? "text-[#1e3a5f]" : "text-muted-foreground"
              }`}
            >
              {DAY_LABELS[idx]}
              {isToday && <span className="ml-1 normal-case font-normal">· Today</span>}
            </p>

            {dayEntries.length === 0 ? (
              <p className="text-[10px] text-muted-foreground/50 italic">No classes</p>
            ) : (
              dayEntries.map((e) => (
                <div
                  key={e.id}
                  className="text-[11px] border-l-2 pl-1.5 border-[#1e3a5f]/40 space-y-0.5"
                >
                  <p className="font-semibold text-foreground leading-tight truncate">
                    {e.subjectName ?? "Lesson"}
                  </p>
                  <p className="text-muted-foreground leading-tight">
                    {e.startTime}–{e.endTime}
                  </p>
                  {e.room && (
                    <p className="text-muted-foreground/70 leading-tight">Rm {e.room}</p>
                  )}
                  {showClass && e.className && (
                    <span className="inline-block bg-[#1e3a5f]/10 text-[#1e3a5f] px-1 py-px rounded text-[10px] font-medium leading-tight truncate max-w-full">
                      {e.className}
                    </span>
                  )}
                  {showTeacher && e.teacherName && (
                    <p className="text-muted-foreground/70 leading-tight truncate">{e.teacherName}</p>
                  )}
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Countdown ─────────────────────────────────────────────────────────────────
interface CountdownProps { targetTime: string; label: string }
export function Countdown({ targetTime, label }: CountdownProps) {
  const [secs, setSecs] = useState<number | null>(null);

  useEffect(() => {
    function calc() {
      const now = new Date();
      const [h, m] = targetTime.split(":").map(Number);
      const target = new Date(now);
      target.setHours(h, m, 0, 0);
      const diff = Math.floor((target.getTime() - now.getTime()) / 1000);
      setSecs(diff > 0 ? diff : null);
    }
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [targetTime]);

  if (secs === null) return null;

  const hh = Math.floor(secs / 3600);
  const mm = Math.floor((secs % 3600) / 60);
  const ss = secs % 60;
  const fmt = hh > 0
    ? `${hh}h ${String(mm).padStart(2, "0")}m`
    : `${mm}m ${String(ss).padStart(2, "0")}s`;

  return (
    <div className="flex flex-col items-center text-center shrink-0">
      <p className="text-xl font-mono font-bold text-white tabular-nums">{fmt}</p>
      <p className="text-[11px] text-white/60 mt-0.5">{label}</p>
    </div>
  );
}

// ── EmptyState ────────────────────────────────────────────────────────────────
interface EmptyStateProps { title: string; sub?: string; icon?: React.ReactNode }
export function EmptyState({ title, sub, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-white">
      {icon && <div className="mb-3 text-muted-foreground/40">{icon}</div>}
      <p className="font-semibold text-foreground">{title}</p>
      {sub && <p className="text-sm text-muted-foreground mt-1 max-w-xs">{sub}</p>}
    </div>
  );
}

// ── SectionHeader ─────────────────────────────────────────────────────────────
interface SectionHeaderProps { title: string; sub?: string; action?: React.ReactNode }
export function SectionHeader({ title, sub, action }: SectionHeaderProps) {
  return (
    <div className="flex items-end justify-between gap-3 mb-4">
      <div>
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

// ── ModuleDisabledPage ────────────────────────────────────────────────────────
export function ModuleDisabledPage() {
  const [, navigate] = useLocation();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-4 px-4">
      <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
        <Lock className="w-7 h-7 text-muted-foreground" />
      </div>
      <div>
        <h2 className="text-lg font-semibold">Module Disabled</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-xs">
          This module has been disabled by your school administrator.
        </p>
      </div>
      <button
        onClick={() => navigate("/")}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Go back to dashboard
      </button>
    </div>
  );
}
