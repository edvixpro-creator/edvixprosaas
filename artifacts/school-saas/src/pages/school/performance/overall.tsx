import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useListClasses } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Sprout, Printer, Columns3, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface RemarkConfig {
  id: string; grade: string; markFrom: number; markUpto: number;
  icon: string; remarksComment: string; sortOrder: number;
}

function getRemarkForPct(pct: number | null, configs: RemarkConfig[]): RemarkConfig | null {
  if (pct === null || configs.length === 0) return null;
  const sorted = [...configs].sort((a, b) => b.markUpto - a.markUpto);
  for (const c of sorted) {
    if (c.markFrom === 0 && c.markUpto === 0) continue;
    if (pct >= c.markFrom && pct <= c.markUpto) return c;
  }
  return configs.find(c => c.grade.toUpperCase() === "FAILED") ?? null;
}

interface SubjectHeader {
  subjectId: string; subjectName: string; testCount: number;
  totalMaxMarks: number; emptyTestCount: number;
}
interface SubjectResult {
  obtained: number; maxMarks: number; percentage: number | null;
  testsAppeared: number; totalTests: number; absentCount: number; absent: boolean;
}
interface StudentRow {
  studentId: string; studentName: string; admissionNo: string | null;
  photoUrl: string | null; classId: string | null;
  subjectResults: Record<string, SubjectResult>;
  total: { obtained: number; maxMarks: number; percentage: number | null };
}
interface MatrixData { subjects: SubjectHeader[]; students: StudentRow[]; }

function CircleBadge({ value, bg, label, onClick }: { value: number; bg: string; label: string; onClick?: () => void }) {
  return (
    <span style={{ position: "relative", display: "inline-flex" }}
      onMouseEnter={e => { const el = e.currentTarget.querySelector<HTMLElement>(".circle-tip"); if (el) el.style.opacity = "1"; el && (el.style.pointerEvents = "auto"); }}
      onMouseLeave={e => { const el = e.currentTarget.querySelector<HTMLElement>(".circle-tip"); if (el) el.style.opacity = "0"; el && (el.style.pointerEvents = "none"); }}
      onClick={e => { e.stopPropagation(); onClick?.(); }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 20, height: 20, borderRadius: "50%", background: bg, color: "#fff", fontSize: 10, fontWeight: 700, cursor: onClick ? "pointer" : "default", boxShadow: onClick ? "0 0 0 2px rgba(255,255,255,0.4)" : "none" }}>
        {value}
      </span>
      <span className="circle-tip" style={{
        opacity: 0, pointerEvents: "none", transition: "opacity 0.15s",
        position: "absolute", bottom: "calc(100% + 5px)", left: "50%", transform: "translateX(-50%)",
        background: bg, color: "#fff", fontSize: 10, fontWeight: 600,
        padding: "3px 8px", borderRadius: 20, whiteSpace: "nowrap",
        boxShadow: "0 2px 8px rgba(0,0,0,0.18)", zIndex: 50,
      }}>
        {label}
      </span>
    </span>
  );
}

type TestEntry = { testId: string; testName: string; subjectName: string; maxMarks: number; date: string | null; marks: number | null; percentage: number | null };
type StudentDetail = {
  student: { id: string; name: string; admissionNo: string; photoUrl: string | null; guardianName: string | null; guardianPhone: string | null; enrolledAt: string; className: string | null };
  missingTestsSubject: string | null;
  stats: { missed: number; absent: number; empty: number; taken: number; skipped: number };
  tests: { missed: TestEntry[]; absent: TestEntry[]; empty: TestEntry[]; taken: TestEntry[]; skipped: TestEntry[] };
};

function TestPill({ name, bg, textColor }: { name: string; bg: string; textColor?: string }) {
  return (
    <span style={{ display: "inline-block", padding: "4px 12px", borderRadius: 20, background: bg, color: textColor ?? "#fff", fontSize: 11, fontWeight: 600, margin: "3px 3px" }}>
      {name}
    </span>
  );
}

function StatCircle({ value, bg, label }: { value: number; bg: string; label: string }) {
  return (
    <span style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 3 }}
      onMouseEnter={e => { const el = e.currentTarget.querySelector<HTMLElement>(".sc-tip"); if (el) el.style.opacity = "1"; }}
      onMouseLeave={e => { const el = e.currentTarget.querySelector<HTMLElement>(".sc-tip"); if (el) el.style.opacity = "0"; }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 28, height: 28, borderRadius: "50%", background: bg, color: "#fff", fontSize: 12, fontWeight: 700 }}>
        {value}
      </span>
      <span className="sc-tip" style={{
        opacity: 0, transition: "opacity 0.15s",
        position: "absolute", bottom: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)",
        background: "#1e3a5f", color: "#fff", fontSize: 10, fontWeight: 600,
        padding: "3px 8px", borderRadius: 20, whiteSpace: "nowrap",
        boxShadow: "0 2px 8px rgba(0,0,0,0.18)", zIndex: 9999,
      }}>
        {label}
      </span>
    </span>
  );
}

function TestSection({ title, tests, pillBg, pillText, emptyNote }: { title: string; tests: TestEntry[]; pillBg: string; pillText?: string; emptyNote: string }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ background: "#d4edda", border: "1px solid #c3e6cb", borderRadius: 6, padding: "8px 16px", fontWeight: 700, fontSize: 13, color: "#155724", marginBottom: 8 }}>
        {title}
      </div>
      <div style={{ minHeight: 32, padding: "4px 4px" }}>
        {tests.length === 0
          ? <span style={{ color: "#9ca3af", fontSize: 12 }}>{emptyNote}</span>
          : tests.map(t => <TestPill key={t.testId} name={t.testName} bg={pillBg} textColor={pillText} />)
        }
      </div>
    </div>
  );
}

function StudentDetailDrawer({ studentId, classId: filterClassId, onClose, schoolName, fromDate, toDate }: { studentId: string; classId: string; onClose: () => void; schoolName: string; fromDate: string; toDate: string }) {
  const p = filterClassId && filterClassId !== "_all" ? `?classId=${filterClassId}` : "";
  const { data, isPending, isError, error, refetch } = useQuery<StudentDetail, Error>({
    queryKey: ["student-detail", studentId, filterClassId],
    queryFn: async () => {
      const r = await fetch(`/api/performance-student-detail/${studentId}${p}`);
      const text = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${text.slice(0, 300)}`);
      try {
        return JSON.parse(text) as StudentDetail;
      } catch {
        throw new Error(`Parse error (status ${r.status}): ${text.slice(0, 300)}`);
      }
    },
    retry: 0,
    staleTime: 0,
    gcTime: 0,
  });

  const isLoading = isPending;
  function retry() { void refetch(); }

  function handlePrintDetail() {
    if (!data) return;
    const { student, missingTestsSubject, stats, tests } = data;
    const fmt = (d: string | null) => d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
    const fmtHeader = (iso: string) => {
      const d = new Date(iso + "T00:00:00");
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
    };
    function pillsHtml(arr: TestEntry[], bg: string) {
      if (arr.length === 0) return `<span style="color:#9ca3af;font-size:12px;">None</span>`;
      return arr.map(t => `<span style="display:inline-block;padding:4px 12px;border-radius:20px;background:${bg};color:#fff;font-size:11px;font-weight:600;margin:3px;">${t.testName}</span>`).join("");
    }
    function section(title: string, arr: TestEntry[], bg: string) {
      return `<div style="margin-bottom:12px;">
        <div style="background:#d4edda;border:1px solid #c3e6cb;border-radius:6px;padding:8px 16px;font-weight:700;font-size:13px;color:#155724;margin-bottom:8px;">${title}</div>
        <div style="min-height:32px;padding:4px;">${pillsHtml(arr, bg)}</div>
      </div>`;
    }
    const className = student.className ?? "";
    const subjectLabel = missingTestsSubject ?? "";
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Student Test Details</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:Arial,sans-serif;font-size:12px;color:#111;padding:16px}
      @page{margin:8mm;size:A4}
      @media print{
        *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}
        .no-print{display:none!important}
      }
    </style></head><body>
    <div class="no-print" style="display:flex;justify-content:flex-end;margin-bottom:12px;">
      <button onclick="window.print()" style="padding:6px 18px;border:1px solid #ccc;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;">🖨 Print</button>
    </div>
    <div style="text-align:center;margin-bottom:14px;padding-bottom:10px;border-bottom:2px solid #111;">
      ${schoolName ? `<div style="font-size:18px;font-weight:800;color:#111;letter-spacing:0.3px;margin-bottom:4px;">${schoolName}</div>` : ""}
      <div style="font-size:13px;color:#111;margin-bottom:3px;">
        Performance Tests Statistics${className ? ` for <strong>Class ${className}</strong>` : ""}${subjectLabel ? ` for Subject <strong>${subjectLabel}</strong>` : ""}
      </div>
      <div style="font-size:12px;color:#111;">
        Throughout the period from <strong>${fmtHeader(fromDate)}</strong> to <strong>${fmtHeader(toDate)}</strong>
      </div>
    </div>
    <div style="border:1px solid #e5e7eb;border-radius:8px;margin-bottom:16px;overflow:hidden;">
      <div style="padding:8px 16px;font-weight:700;font-size:14px;color:#e07b00;border-bottom:1px solid #fde8c8;">Student Information</div>
      <div style="display:flex;gap:20px;padding:12px 16px;align-items:flex-start;">
        <div style="flex-shrink:0;">
          ${student.photoUrl
            ? `<img src="${student.photoUrl}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;" />`
            : `<div style="width:72px;height:72px;border-radius:50%;background:#e0e7ef;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:#1e3a5f;">${student.name.charAt(0)}</div>`
          }
        </div>
        <table style="flex:1;border-collapse:collapse;">
          <tr>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;white-space:nowrap;">GR Number</td>
            <td style="padding:3px 8px;color:#e07b00;font-weight:600;">${student.admissionNo}</td>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;white-space:nowrap;">Admission Date</td>
            <td style="padding:3px 8px;color:#e07b00;font-weight:600;">${fmt(student.enrolledAt)}</td>
          </tr>
          <tr>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;">Name</td>
            <td style="padding:3px 8px;color:#2563eb;font-weight:600;">${student.name}</td>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;">Class</td>
            <td style="padding:3px 8px;color:#e07b00;font-weight:600;">${student.className ?? "—"}</td>
          </tr>
          <tr>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;">Parent Name</td>
            <td style="padding:3px 8px;color:#2563eb;font-weight:600;">${student.guardianName ?? "—"}</td>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;">Parent Phone</td>
            <td style="padding:3px 8px;color:#e07b00;font-weight:600;">${student.guardianPhone ?? "—"}</td>
          </tr>
          <tr>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;">Missing Tests Subject</td>
            <td style="padding:3px 8px;color:#e07b00;font-weight:600;">${missingTestsSubject ?? "—"}</td>
            <td style="padding:3px 8px;color:#6b7280;font-size:11px;">Tests Statistics</td>
            <td style="padding:3px 8px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#f97316;color:#fff;font-size:11px;font-weight:700;margin-right:4px;">${stats.missed}</span>
              <span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#ef4444;color:#fff;font-size:11px;font-weight:700;margin-right:4px;">${stats.absent}</span>
              <span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#8b5cf6;color:#fff;font-size:11px;font-weight:700;margin-right:4px;">${stats.empty}</span>
              <span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#16a34a;color:#fff;font-size:11px;font-weight:700;margin-right:4px;">${stats.taken}</span>
              <span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#3b82f6;color:#fff;font-size:11px;font-weight:700;">${stats.skipped}</span>
            </td>
          </tr>
        </table>
      </div>
    </div>
    ${section("Tests Missed", tests.missed, "#f97316")}
    ${section("Tests Absent", tests.absent, "#ef4444")}
    ${section("Tests Still Empty", tests.empty, "#8b5cf6")}
    ${section("Tests Taken", tests.taken, "#16a34a")}
    ${section("Tests Skipped", tests.skipped, "#3b82f6")}
    </body></html>`;
    const pw = window.open("", "_blank", "width=900,height=700");
    if (!pw) return;
    pw.document.write(html);
    pw.document.close();
    pw.focus();
    setTimeout(() => pw.print(), 600);
  }

  const fmt = (d: string | null | undefined) => d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "flex-start", justifyContent: "center", background: "rgba(0,0,0,0.5)", overflowY: "auto", padding: "24px 16px" }}
      onClick={onClose}
    >
      <div style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 900, boxShadow: "0 20px 60px rgba(0,0,0,0.3)", overflow: "hidden" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid #e5e7eb" }}>
          <button
            onClick={handlePrintDetail}
            disabled={!data}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", border: "1px solid #d1d5db", borderRadius: 6, background: "#fff", cursor: data ? "pointer" : "not-allowed", fontSize: 12, fontWeight: 600, color: "#374151" }}
          >
            🖨 Print
          </button>
          <button onClick={onClose} style={{ padding: 6, border: "none", background: "transparent", cursor: "pointer", color: "#6b7280", borderRadius: 6 }}>
            <X size={18} />
          </button>
        </div>

        {isLoading ? (
          <div style={{ padding: 48, textAlign: "center", color: "#9ca3af" }}>Loading student details…</div>
        ) : isError || !data ? (
          <div style={{ padding: 48, textAlign: "center" }}>
            <div style={{ color: "#ef4444", marginBottom: 8, fontWeight: 600 }}>Failed to load student details.</div>
            <div style={{ color: "#6b7280", fontSize: 11, marginBottom: 12, maxWidth: 360, margin: "0 auto 12px", wordBreak: "break-all" }}>{error?.message ?? "unknown error"}</div>
            <button onClick={retry} style={{ padding: "6px 16px", borderRadius: 6, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#374151" }}>Retry</button>
          </div>
        ) : (
          <div style={{ padding: 16 }}>
            <div style={{ border: "1px solid #fde8c8", borderRadius: 8, marginBottom: 16, overflow: "hidden" }}>
              <div style={{ padding: "8px 16px", fontWeight: 700, fontSize: 14, color: "#e07b00", borderBottom: "1px solid #fde8c8", background: "#fffbf5" }}>
                Student Information
              </div>
              <div style={{ display: "flex", gap: 20, padding: "12px 16px", alignItems: "flex-start" }}>
                <div style={{ flexShrink: 0 }}>
                  {data.student.photoUrl
                    ? <img src={data.student.photoUrl} style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "2px solid #e5e7eb" }} alt="" />
                    : <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#e0e7ef", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 700, color: "#1e3a5f" }}>{data.student.name.charAt(0)}</div>
                  }
                </div>
                <table style={{ flex: 1, borderCollapse: "collapse" }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12, whiteSpace: "nowrap" }}>GR Number</td>
                      <td style={{ padding: "4px 10px", color: "#e07b00", fontWeight: 600, fontSize: 12 }}>{data.student.admissionNo}</td>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12, whiteSpace: "nowrap" }}>Admission Date</td>
                      <td style={{ padding: "4px 10px", color: "#e07b00", fontWeight: 600, fontSize: 12 }}>{fmt(data.student.enrolledAt)}</td>
                    </tr>
                    <tr style={{ background: "#f9fafb" }}>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12 }}>Name</td>
                      <td style={{ padding: "4px 10px", color: "#2563eb", fontWeight: 600, fontSize: 12 }}>{data.student.name}</td>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12 }}>Class</td>
                      <td style={{ padding: "4px 10px", color: "#e07b00", fontWeight: 600, fontSize: 12 }}>{data.student.className ?? "—"}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12 }}>Parent Name</td>
                      <td style={{ padding: "4px 10px", color: "#2563eb", fontWeight: 600, fontSize: 12 }}>{data.student.guardianName ?? "—"}</td>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12 }}>Parent Phone</td>
                      <td style={{ padding: "4px 10px", color: "#e07b00", fontWeight: 600, fontSize: 12 }}>{data.student.guardianPhone ?? "—"}</td>
                    </tr>
                    <tr style={{ background: "#f9fafb" }}>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12, whiteSpace: "nowrap" }}>Missing Tests Subject</td>
                      <td style={{ padding: "4px 10px", color: "#e07b00", fontWeight: 600, fontSize: 12 }}>{data.missingTestsSubject ?? "—"}</td>
                      <td style={{ padding: "4px 10px", color: "#6b7280", fontSize: 12, whiteSpace: "nowrap" }}>Tests Statistics</td>
                      <td style={{ padding: "4px 10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <StatCircle value={data.stats.missed} bg="#f97316" label="Tests Missed" />
                          <StatCircle value={data.stats.absent} bg="#ef4444" label="Tests Absent" />
                          <StatCircle value={data.stats.empty} bg="#8b5cf6" label="Tests Still Empty" />
                          <StatCircle value={data.stats.taken} bg="#16a34a" label="Tests Taken" />
                          <StatCircle value={data.stats.skipped} bg="#3b82f6" label="Tests Skipped" />
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <TestSection title="Tests Missed" tests={data.tests.missed} pillBg="#f97316" emptyNote="No tests missed" />
            <TestSection title="Tests Absent" tests={data.tests.absent} pillBg="#ef4444" emptyNote="No tests absent" />
            <TestSection title="Tests Still Empty" tests={data.tests.empty} pillBg="#8b5cf6" emptyNote="No empty tests" />
            <TestSection title="Tests Taken" tests={data.tests.taken} pillBg="#16a34a" emptyNote="No tests taken yet" />
            <TestSection title="Tests Skipped" tests={data.tests.skipped} pillBg="#3b82f6" emptyNote="No tests skipped" />
          </div>
        )}
      </div>
    </div>
  );
}

function RemarkIconBadge({ icon, grade, comment, onClick }: { icon: string; grade: string; comment: string; onClick?: () => void }) {
  return (
    <span style={{ position: "relative", display: "inline-flex" }}
      onMouseEnter={e => { const el = e.currentTarget.querySelector<HTMLElement>(".remark-tip"); if (el) { el.style.opacity = "1"; el.style.pointerEvents = "auto"; } }}
      onMouseLeave={e => { const el = e.currentTarget.querySelector<HTMLElement>(".remark-tip"); if (el) { el.style.opacity = "0"; el.style.pointerEvents = "none"; } }}
    >
      <span
        onClick={onClick}
        title={onClick ? "View Performance Analysis" : undefined}
        style={{ fontSize: 16, lineHeight: 1, cursor: onClick ? "pointer" : "default", transition: "transform 0.1s", display: "inline-block" }}
        onMouseDown={e => { if (onClick) (e.currentTarget as HTMLElement).style.transform = "scale(0.85)"; }}
        onMouseUp={e => { (e.currentTarget as HTMLElement).style.transform = "scale(1)"; }}
      >{icon}</span>
      <span className="remark-tip" style={{
        opacity: 0, pointerEvents: "none", transition: "opacity 0.15s",
        position: "absolute", bottom: "calc(100% + 5px)", left: "50%", transform: "translateX(-50%)",
        background: "#1e3a5f", color: "#fff", fontSize: 10, fontWeight: 600,
        padding: "4px 10px", borderRadius: 20, whiteSpace: "nowrap",
        boxShadow: "0 2px 8px rgba(0,0,0,0.18)", zIndex: 50,
      }}>
        {grade} · {comment}{onClick ? " · Click for Analysis" : ""}
      </span>
    </span>
  );
}

function cellBg(pct: number | null, absent: boolean) {
  if (absent) return { bg: "#9ca3af", text: "#fff" };
  if (pct == null) return { bg: "transparent", text: "#9ca3af" };
  return { bg: "#16a34a", text: "#fff" };
}


const COL = { sr: 36, gr: 80, roll: 64, photo: 44, name: 148 };
const STICKY_TOTAL = COL.sr + COL.gr + COL.roll + COL.photo + COL.name;

function todayStr() { return new Date().toISOString().slice(0, 10); }
function firstOfMonthStr() { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); }
function fmtDateRange(from: string, to: string) {
  const fmt = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  return `${fmt(from)} – ${fmt(to)}`;
}

export default function OverallPage({ onNavigateToAnalysis }: { onNavigateToAnalysis?: (studentId: string) => void } = {}) {
  const [classId, setClassId] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [hiddenSubjects, setHiddenSubjects] = useState<Set<string>>(new Set());
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState(firstOfMonthStr());
  const [toDate, setToDate] = useState(todayStr());
  const [appliedFrom, setAppliedFrom] = useState(firstOfMonthStr());
  const [appliedTo, setAppliedTo] = useState(todayStr());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [subjectDropOpen, setSubjectDropOpen] = useState(false);
  const subjectDropRef = useRef<HTMLDivElement>(null);

  const FIXED_COLS = [
    { id: "sr", label: "Sr." },
    { id: "gr", label: "Adm#" },
    { id: "roll", label: "Roll No" },
    { id: "photo", label: "Picture" },
    { id: "name", label: "Student Name" },
    { id: "total", label: "Total" },
  ];
  function toggleCol(id: string) {
    setHiddenCols(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  const showCol = (id: string) => !hiddenCols.has(id);
  const filterRef = useRef<HTMLDivElement>(null);
  const { data: classes = [] } = useListClasses();
  const qc = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false);
      if (subjectDropRef.current && !subjectDropRef.current.contains(e.target as Node)) setSubjectDropOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const { data: me } = useQuery<{ activeSchoolName?: string }>({
    queryKey: ["me"],
    queryFn: () => fetch("/api/me").then(r => r.json()),
  });

  const { data: remarkConfigs = [] } = useQuery<RemarkConfig[]>({
    queryKey: ["performance-remark-configs"],
    queryFn: () => fetch("/api/performance-remark-configs").then(r => r.json()),
  });

  async function seedDemo() {
    setSeeding(true);
    try {
      const seedClass = (classId && classId !== "_all") ? classId : (classes as any[])[0]?.id;
      const r = await fetch("/api/performance/seed-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: seedClass }),
      });
      const d = await r.json();
      if (!r.ok) { toast({ title: "Error", description: d.error, variant: "destructive" }); return; }
      toast({ title: "Demo data seeded!", description: d.message });
      qc.invalidateQueries({ queryKey: ["performance-matrix"] });
      qc.invalidateQueries({ queryKey: ["performance-analytics"] });
    } finally { setSeeding(false); }
  }

  const { data, isLoading } = useQuery<MatrixData>({
    queryKey: ["performance-matrix", classId, appliedFrom, appliedTo],
    queryFn: () => {
      const params = new URLSearchParams();
      if (classId && classId !== "_all") params.set("classId", classId);
      if (appliedFrom) params.set("fromDate", appliedFrom);
      if (appliedTo)   params.set("toDate",   appliedTo);
      const qs = params.toString();
      return fetch(`/api/performance-matrix${qs ? "?" + qs : ""}`).then(r => r.json());
    },
  });

  function generate() {
    setAppliedFrom(fromDate);
    setAppliedTo(toDate);
  }

  const subjects = data?.subjects ?? [];
  const students = data?.students ?? [];
  const visibleSubjects = subjects.filter(s => !hiddenSubjects.has(s.subjectId));
  const grandTotal = visibleSubjects.reduce((s, sub) => s + sub.totalMaxMarks, 0);

  // Dynamic sticky left offsets — recalculate whenever columns are toggled
  const SO = useMemo(() => {
    let offset = 0;
    const r: Record<string, number> = {};
    for (const id of ["sr", "gr", "roll", "photo", "name"] as const) {
      r[id] = offset;
      if (showCol(id)) offset += COL[id];
    }
    r._total = offset;
    return r;
  }, [hiddenCols]);

  const handlePrint = useCallback(() => {
    const schoolName = me?.activeSchoolName ?? "School";
    const selectedClass = (classes as any[]).find((c: any) => c.id === classId);
    const classLabel = selectedClass ? selectedClass.name : "All Classes";

    function circleBadge(val: number, bg: string): string {
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:${bg};color:#fff;font-size:9px;font-weight:700;">${val}</span>`;
    }

    function getStudentRemark(pct: number | null): RemarkConfig | null {
      if (pct === null || remarkConfigs.length === 0) return null;
      const sorted = [...remarkConfigs].sort((a, b) => b.markUpto - a.markUpto);
      for (const c of sorted) {
        if (c.markFrom === 0 && c.markUpto === 0) continue;
        if (pct >= c.markFrom && pct <= c.markUpto) return c;
      }
      return remarkConfigs.find(c => c.grade.toUpperCase() === "FAILED") ?? null;
    }

    const headerRow = `
      <tr style="background:#f1f5f9;">
        ${showCol("sr") ? `<th style="padding:6px 4px;text-align:center;border:1px solid #cbd5e1;font-weight:600;font-size:10px;white-space:nowrap;">Sr.<br>No.</th>` : ""}
        ${showCol("gr") ? `<th style="padding:6px 5px;text-align:left;border:1px solid #cbd5e1;font-weight:600;font-size:10px;white-space:nowrap;">Adm#</th>` : ""}
        ${showCol("roll") ? `<th style="padding:6px 5px;text-align:left;border:1px solid #cbd5e1;font-weight:600;font-size:10px;white-space:nowrap;">Roll No</th>` : ""}
        ${showCol("photo") ? `<th style="padding:6px 4px;text-align:center;border:1px solid #cbd5e1;font-weight:600;font-size:10px;">📷</th>` : ""}
        ${showCol("name") ? `<th style="padding:6px 8px;text-align:left;border:1px solid #cbd5e1;min-width:110px;">
          <div style="font-weight:700;font-size:10px;">Students</div>
          <div style="font-weight:400;font-size:9px;color:#94a3b8;">Subjects ↓</div>
        </th>` : ""}
        ${visibleSubjects.map(s => `
          <th style="padding:5px 5px;text-align:center;border:1px solid #cbd5e1;min-width:95px;vertical-align:top;">
            <div style="font-weight:700;font-size:10px;margin-bottom:3px;line-height:1.2;">${s.subjectName}</div>
            <div style="display:flex;align-items:center;justify-content:center;gap:3px;margin-bottom:3px;">
              ${circleBadge(s.testCount, "#2a4f7a")}
              ${circleBadge(s.emptyTestCount, "#eab308")}
            </div>
            <span style="display:inline-block;font-size:9px;font-weight:700;color:#1e3a5f;background:#e0e7ef;border-radius:20px;padding:1px 8px;border:1px solid #c7d2e0;">Total: ${s.totalMaxMarks}</span>
          </th>`).join("")}
        ${showCol("total") ? `
          <th style="padding:5px 5px;text-align:center;border:1px solid #cbd5e1;min-width:95px;vertical-align:top;">
            <div style="font-weight:700;font-size:10px;margin-bottom:3px;">Total</div>
            <div style="display:flex;align-items:center;justify-content:center;gap:3px;margin-bottom:3px;">
              ${circleBadge(visibleSubjects.reduce((s, sub) => s + sub.testCount, 0), "#2a4f7a")}
              ${circleBadge(visibleSubjects.reduce((s, sub) => s + sub.emptyTestCount, 0), "#eab308")}
            </div>
            <span style="display:inline-block;font-size:9px;font-weight:700;color:#1e3a5f;background:#e0e7ef;border-radius:20px;padding:1px 8px;border:1px solid #c7d2e0;">Total: ${grandTotal}</span>
          </th>` : ""}
      </tr>`;

    const dataRows = students.map((student, idx) => {
      const rowBg = idx % 2 === 0 ? "#fff" : "#f9fafb";
      const remark = getStudentRemark(student.total.percentage);
      const tTotal = visibleSubjects.reduce((sum, s) => sum + (student.subjectResults[s.subjectId]?.totalTests ?? 0), 0);
      const tAppeared = visibleSubjects.reduce((sum, s) => sum + (student.subjectResults[s.subjectId]?.testsAppeared ?? 0), 0);
      const tAbsent = visibleSubjects.reduce((sum, s) => sum + (student.subjectResults[s.subjectId]?.absentCount ?? 0), 0);
      const tAllDone = tAppeared === tTotal && tAbsent === 0 && tTotal > 0;
      const tSelective = tAppeared > 0 && tAppeared < tTotal;

      const photoCell = showCol("photo") ? `<td style="padding:4px;text-align:center;border:1px solid #e5e7eb;background:${rowBg};">
        ${student.photoUrl
          ? `<img src="${student.photoUrl}" style="width:26px;height:26px;border-radius:50%;object-fit:cover;display:block;margin:0 auto;" />`
          : `<div style="width:26px;height:26px;border-radius:50%;background:#e0e7ef;display:flex;align-items:center;justify-content:center;margin:0 auto;color:#1e3a5f;font-weight:700;font-size:11px;">${student.studentName.charAt(0)}</div>`
        }
      </td>` : "";

      const subjectCells = visibleSubjects.map(s => {
        const sr = student.subjectResults[s.subjectId];
        const noData = !sr || (sr.testsAppeared === 0 && sr.absentCount === 0);
        if (noData) return `<td style="padding:4px 5px;text-align:center;border:1px solid #e5e7eb;background:${rowBg};"><span style="color:#d1d5db;">—</span></td>`;
        const allDone = sr.testsAppeared === sr.totalTests && sr.absentCount === 0;
        const selective = sr.testsAppeared > 0 && sr.testsAppeared < sr.totalTests;
        const bg = sr.absent ? "#9ca3af" : "#16a34a";
        const badges = [
          allDone ? circleBadge(sr.totalTests, "#111827") : "",
          selective ? circleBadge(sr.testsAppeared, "#16a34a") : "",
          sr.absentCount > 0 ? circleBadge(sr.absentCount, "#eab308") : "",
        ].filter(Boolean).join("&nbsp;");
        const scoreBox = sr.absent
          ? `<div style="background:${bg};color:#fff;border-radius:5px;padding:2px 5px;text-align:center;min-width:72px;font-size:9px;font-weight:600;">Absent</div>`
          : `<div style="background:${bg};color:#fff;border-radius:5px;padding:2px 5px;text-align:center;min-width:72px;line-height:1.3;">
              <div style="font-size:10px;font-weight:700;">${sr.obtained} / ${sr.maxMarks}</div>
              <div style="font-size:9px;opacity:0.9;">(${sr.percentage}%)</div>
            </div>`;
        return `<td style="padding:4px 5px;text-align:center;vertical-align:middle;border:1px solid #e5e7eb;background:${rowBg};">
          <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
            ${badges ? `<div style="display:flex;align-items:center;gap:2px;">${badges}</div>` : ""}
            ${scoreBox}
          </div>
        </td>`;
      }).join("");

      const totalBadges = [
        tAllDone ? circleBadge(tTotal, "#111827") : "",
        tSelective ? circleBadge(tAppeared, "#16a34a") : "",
        tAbsent > 0 ? circleBadge(tAbsent, "#eab308") : "",
        remark ? `<span style="font-size:12px;">${remark.icon}</span>` : "",
      ].filter(Boolean).join("&nbsp;");
      const totalScoreBox = student.total.maxMarks > 0
        ? `<div style="background:#16a34a;color:#fff;border-radius:5px;padding:2px 5px;text-align:center;min-width:80px;line-height:1.3;">
            <div style="font-size:10px;font-weight:700;">${student.total.obtained} / ${student.total.maxMarks}</div>
            <div style="display:flex;align-items:center;justify-content:center;gap:3px;font-size:9px;opacity:0.9;">
              <span>(${student.total.percentage}%)</span>
              ${remark ? `<span style="background:rgba(255,255,255,0.25);border-radius:3px;padding:0 3px;font-weight:700;">${remark.grade}</span>` : ""}
            </div>
          </div>`
        : `<span style="color:#d1d5db;">—</span>`;

      const totalCell = showCol("total") ? `<td style="padding:4px 5px;text-align:center;vertical-align:middle;border:1px solid #e5e7eb;background:${rowBg};">
        <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
          ${totalBadges ? `<div style="display:flex;align-items:center;gap:2px;">${totalBadges}</div>` : ""}
          ${totalScoreBox}
        </div>
      </td>` : "";

      return `<tr>
        ${showCol("sr") ? `<td style="padding:6px 4px;text-align:center;border:1px solid #e5e7eb;background:${rowBg};color:#6b7280;font-weight:600;font-size:10px;">${idx + 1}</td>` : ""}
        ${showCol("gr") ? `<td style="padding:6px 5px;border:1px solid #e5e7eb;background:${rowBg};color:#374151;font-size:10px;white-space:nowrap;">${student.admissionNo ?? "—"}</td>` : ""}
        ${showCol("roll") ? `<td style="padding:6px 5px;border:1px solid #e5e7eb;background:${rowBg};color:#374151;font-size:10px;white-space:nowrap;">${student.classRollNo ?? "—"}</td>` : ""}
        ${photoCell}
        ${showCol("name") ? `<td style="padding:6px 8px;border:1px solid #e5e7eb;background:${rowBg};white-space:nowrap;">
          <div style="font-weight:600;color:#111827;font-size:11px;">${student.studentName}</div>
        </td>` : ""}
        ${subjectCells}
        ${totalCell}
      </tr>`;
    }).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
      <title>Performance Overview — ${schoolName}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @page { size: landscape; margin: 8mm; }
        body { font-family: Arial, sans-serif; font-size: 11px; color: #111; background: #fff; }
        table { border-collapse: collapse; width: 100%; }
        th, td { vertical-align: middle; }
        .report-header { text-align: center; margin-bottom: 10px; }
        .report-header h1 { font-size: 14px; font-weight: 700; margin-bottom: 2px; }
        .report-header h2 { font-size: 11px; font-weight: 400; color: #374151; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style>
    </head><body>
      <div class="report-header">
        <h1>${schoolName}</h1>
        <h2>Performance Overview for Class ${classLabel}</h2>
      </div>
      <table>${headerRow}${dataRows}</table>
    </body></html>`;

    const pw = window.open("", "_blank", "width=1200,height=800");
    if (!pw) return;
    pw.document.write(html);
    pw.document.close();
    pw.focus();
    setTimeout(() => { pw.print(); }, 600);
  }, [me, classes, classId, students, visibleSubjects, grandTotal, hiddenCols, remarkConfigs, showCol]);

  const stickyCell = (left: number, width: number, bg: string) => ({
    position: "sticky" as const, left, width, minWidth: width, background: bg, zIndex: 10,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Overall Performance</h2>
          <p className="text-sm text-muted-foreground">Subject-wise results matrix for all students</p>
        </div>
        {!isLoading && subjects.length === 0 && (
          <Button variant="outline" size="sm" onClick={seedDemo} disabled={seeding} className="shrink-0">
            <Sprout size={13} className="mr-1.5" />
            {seeding ? "Seeding…" : "Seed Demo Data"}
          </Button>
        )}
      </div>

      {/* ── Row 1: Class · Date range · Generate ── */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Class selector */}
        <Select value={classId} onValueChange={v => { setClassId(v); }}>
          <SelectTrigger className="h-9 w-44 text-sm border-gray-300">
            <SelectValue placeholder="All Classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all" className="text-sm">All Classes</SelectItem>
            {(classes as any[]).map(c => (
              <SelectItem key={c.id} value={c.id} className="text-sm">{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Date range */}
        <div className="flex items-center gap-1 bg-white border border-gray-300 rounded-lg px-2 h-9 text-sm text-gray-700">
          <input
            type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
            className="border-0 outline-none bg-transparent text-sm text-gray-700 w-32"
          />
          <span className="text-gray-400 mx-0.5">–</span>
          <input
            type="date" value={toDate} onChange={e => setToDate(e.target.value)}
            className="border-0 outline-none bg-transparent text-sm text-gray-700 w-32"
          />
          <button
            onClick={() => { const f = firstOfMonthStr(); const t = todayStr(); setFromDate(f); setToDate(t); setAppliedFrom(f); setAppliedTo(t); }}
            className="ml-1 text-gray-400 hover:text-[#1e3a5f] transition-colors" title="Reset to this month"
          >
            ↺
          </button>
        </div>

        {/* Generate button */}
        <Button size="sm" className="h-9 bg-[#1e3a5f] hover:bg-[#16305a] text-white text-xs gap-1.5 px-4" onClick={generate}>
          <Sprout size={13} /> Generate Overall Performance
        </Button>

        {/* Right-side actions */}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={handlePrint} disabled={students.length === 0}>
            <Printer size={13} /> Print
          </Button>

          <div ref={filterRef} className="relative">
            <Button
              variant="outline" size="sm"
              className={`h-8 text-xs gap-1.5 ${hiddenCols.size > 0 ? "border-[#1e3a5f] text-[#1e3a5f]" : ""}`}
              onClick={() => setFilterOpen(p => !p)}
            >
              <Columns3 size={13} /> Columns
              {hiddenCols.size > 0 && (
                <span className="ml-1 bg-[#1e3a5f] text-white text-[10px] rounded-full px-1.5 py-0">{hiddenCols.size}</span>
              )}
            </Button>
            {filterOpen && (
              <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 min-w-[180px] p-2">
                <div className="text-[10px] font-semibold text-gray-400 uppercase px-2 py-1">Fixed Columns</div>
                {FIXED_COLS.map(col => {
                  const hidden = hiddenCols.has(col.id);
                  return (
                    <button key={col.id} onClick={() => toggleCol(col.id)}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm hover:bg-gray-50 transition-colors ${hidden ? "text-gray-400" : "text-gray-800"}`}>
                      <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${hidden ? "border-gray-300 bg-white" : "border-[#1e3a5f] bg-[#1e3a5f] text-white"}`}>
                        {!hidden && "✓"}
                      </span>
                      {col.label}
                    </button>
                  );
                })}
                {hiddenCols.size > 0 && (
                  <button onClick={() => setHiddenCols(new Set())} className="w-full mt-1 text-xs text-[#1e3a5f] hover:underline px-2 py-1 text-left border-t border-gray-100 pt-2">
                    Show all
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 2: Subject bar ── */}
      {subjects.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap bg-white border border-gray-200 rounded-xl px-3 py-2 min-h-[44px]">

          {/* Dropdown trigger */}
          <div ref={subjectDropRef} className="relative flex-shrink-0">
            <button
              onClick={() => setSubjectDropOpen(p => !p)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 8, border: "1px solid #d1d5db", background: "#f9fafb", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#1e3a5f" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              Subjects
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>

            {subjectDropOpen && (
              <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, zIndex: 100, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", minWidth: 200, padding: "6px 0" }}>
                {/* Select all row */}
                <button
                  onClick={() => hiddenSubjects.size === 0
                    ? setHiddenSubjects(new Set(subjects.map(s => s.subjectId)))
                    : setHiddenSubjects(new Set())
                  }
                  style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", background: "transparent", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, color: "#1e3a5f", borderBottom: "1px solid #f3f4f6" }}
                >
                  <span style={{ width: 16, height: 16, borderRadius: 4, border: "2px solid #1e3a5f", background: hiddenSubjects.size === 0 ? "#1e3a5f" : "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {hiddenSubjects.size === 0 && <span style={{ color: "#fff", fontSize: 10, lineHeight: 1 }}>✓</span>}
                  </span>
                  Select All
                </button>

                {/* Individual subjects */}
                {subjects.map(s => {
                  const selected = !hiddenSubjects.has(s.subjectId);
                  return (
                    <button key={s.subjectId}
                      onClick={() => setHiddenSubjects(prev => { const n = new Set(prev); selected ? n.add(s.subjectId) : n.delete(s.subjectId); return n; })}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", background: "transparent", border: "none", cursor: "pointer", fontSize: 13, color: selected ? "#111827" : "#9ca3af" }}
                    >
                      <span style={{ width: 16, height: 16, borderRadius: 4, border: `2px solid ${selected ? "#1e3a5f" : "#d1d5db"}`, background: selected ? "#1e3a5f" : "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        {selected && <span style={{ color: "#fff", fontSize: 10, lineHeight: 1 }}>✓</span>}
                      </span>
                      {s.subjectName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected subject pills with ✕ */}
          {visibleSubjects.map(s => (
            <span key={s.subjectId} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px 3px 12px", borderRadius: 20, background: "#1e3a5f", color: "#fff", fontSize: 12, fontWeight: 600 }}>
              {s.subjectName}
              <button
                onClick={() => setHiddenSubjects(prev => { const n = new Set(prev); n.add(s.subjectId); return n; })}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 16, height: 16, borderRadius: "50%", background: "rgba(255,255,255,0.2)", border: "none", cursor: "pointer", color: "#fff", fontSize: 11, fontWeight: 700, lineHeight: 1, padding: 0 }}
              >✕</button>
            </span>
          ))}

          {/* Count badge */}
          <span style={{ marginLeft: "auto", background: "#1e3a5f", color: "#fff", borderRadius: "50%", width: 22, height: 22, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
            {visibleSubjects.length}
          </span>

          {/* Select-all checkbox */}
          <button
            onClick={() => hiddenSubjects.size === 0
              ? setHiddenSubjects(new Set(subjects.map(s => s.subjectId)))
              : setHiddenSubjects(new Set())
            }
            style={{ width: 20, height: 20, borderRadius: 4, border: "2px solid #1e3a5f", background: hiddenSubjects.size === 0 ? "#1e3a5f" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
            title={hiddenSubjects.size === 0 ? "Deselect all" : "Select all"}
          >
            {hiddenSubjects.size === 0 && <span style={{ color: "#fff", fontSize: 11, fontWeight: 700, lineHeight: 1 }}>✓</span>}
          </button>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto overflow-y-auto max-h-[70vh]">
          <table className="text-xs border-collapse" style={{ minWidth: SO._total + visibleSubjects.length * 130 + 110 }}>
            <thead style={{ position: "sticky", top: 0, zIndex: 30 }}>
              <tr style={{ background: "#f1f5f9", color: "#374151" }}>
                {showCol("sr") && <th style={{ ...stickyCell(SO.sr, COL.sr, "#f1f5f9"), padding: "10px 6px", textAlign: "center", borderRight: "1px solid #e2e8f0", fontWeight: 600, fontSize: 11 }}>Sr.</th>}
                {showCol("gr") && <th style={{ ...stickyCell(SO.gr, COL.gr, "#f1f5f9"), padding: "10px 8px", textAlign: "left", borderRight: "1px solid #e2e8f0", fontWeight: 600, fontSize: 11 }}>Adm#</th>}
                {showCol("roll") && <th style={{ ...stickyCell(SO.roll, COL.roll, "#f1f5f9"), padding: "10px 8px", textAlign: "left", borderRight: "1px solid #e2e8f0", fontWeight: 600, fontSize: 11 }}>Roll No</th>}
                {showCol("photo") && <th style={{ ...stickyCell(SO.photo, COL.photo, "#f1f5f9"), padding: "10px 4px", textAlign: "center", borderRight: "1px solid #e2e8f0", fontWeight: 600, fontSize: 11 }}>📷</th>}
                {showCol("name") && <th style={{ ...stickyCell(SO.name, COL.name, "#f1f5f9"), padding: "10px 10px", textAlign: "left", borderRight: "1px solid #e2e8f0" }}>
                  <div style={{ fontWeight: 700, fontSize: 11 }}>Students</div>
                  <div style={{ fontWeight: 400, fontSize: 10, color: "#94a3b8" }}>Subjects ↓</div>
                </th>}
                {visibleSubjects.map(s => (
                  <th key={s.subjectId} style={{ padding: "6px 8px", textAlign: "center", borderRight: "1px solid #e2e8f0", minWidth: 130, verticalAlign: "top" }}>
                    <div style={{ fontWeight: 700, fontSize: 11, marginBottom: 4, lineHeight: 1.2 }}>{s.subjectName}</div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 3 }}>
                      <CircleBadge value={s.testCount} bg="#2a4f7a" label="Total Tests Conducted" />
                      <CircleBadge value={s.emptyTestCount} bg="#eab308" label="Total Test Empty" />
                    </div>
                    <div style={{ display: "inline-block", fontSize: 10, fontWeight: 700, color: "#1e3a5f", background: "#e0e7ef", borderRadius: 20, padding: "2px 10px", border: "1px solid #c7d2e0" }}>Total: {s.totalMaxMarks}</div>
                  </th>
                ))}
                {showCol("total") && <th style={{ padding: "6px 8px", textAlign: "center", minWidth: 110, verticalAlign: "top" }}>
                  <div style={{ fontWeight: 700, fontSize: 11, marginBottom: 4 }}>Total</div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 3 }}>
                    <CircleBadge value={visibleSubjects.reduce((s, sub) => s + sub.testCount, 0)} bg="#2a4f7a" label="Total Tests Conducted" />
                    <CircleBadge value={visibleSubjects.reduce((s, sub) => s + sub.emptyTestCount, 0)} bg="#eab308" label="Total Test Empty" />
                  </div>
                  <div style={{ display: "inline-block", fontSize: 10, fontWeight: 700, color: "#1e3a5f", background: "#e0e7ef", borderRadius: 20, padding: "2px 10px", border: "1px solid #c7d2e0" }}>Total: {grandTotal}</div>
                </th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #f3f4f6" }}>
                    {[...Array(subjects.length + 5)].map((_, j) => (
                      <td key={j} style={{ padding: "10px 8px" }}>
                        <div style={{ height: 32, background: "#f3f4f6", borderRadius: 6, animation: "pulse 1.5s ease-in-out infinite" }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={subjects.length + 5} style={{ textAlign: "center", padding: "48px 16px", color: "#9ca3af", fontSize: 13 }}>
                    {subjects.length > 0
                      ? "No students enrolled in this class yet."
                      : "No data yet — click \"Seed Demo Data\" above to populate the matrix with sample students and results."}
                  </td>
                </tr>
              ) : students.map((student, idx) => {
                const rowBg = idx % 2 === 0 ? "#ffffff" : "#f9fafb";
                const remark = getRemarkForPct(student.total.percentage, remarkConfigs);
                const tTotal = visibleSubjects.reduce((sum, s) => sum + (student.subjectResults[s.subjectId]?.totalTests ?? 0), 0);
                const tAppeared = visibleSubjects.reduce((sum, s) => sum + (student.subjectResults[s.subjectId]?.testsAppeared ?? 0), 0);
                const tAbsent = visibleSubjects.reduce((sum, s) => sum + (student.subjectResults[s.subjectId]?.absentCount ?? 0), 0);
                const tAllDone = tAppeared === tTotal && tAbsent === 0 && tTotal > 0;
                const tSelective = tAppeared > 0 && tAppeared < tTotal;
                const openDetail = () => setSelectedStudentId(student.studentId);
                const totalCell = student.total.maxMarks > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 3, marginBottom: 1 }}>
                      {tAllDone && <CircleBadge value={tTotal} bg="#111827" label="View Test Details" onClick={openDetail} />}
                      {tSelective && <CircleBadge value={tAppeared} bg="#16a34a" label="View Test Details" onClick={openDetail} />}
                      {tAbsent > 0 && <CircleBadge value={tAbsent} bg="#eab308" label="View Test Details" onClick={openDetail} />}
                      {remark && <RemarkIconBadge icon={remark.icon} grade={remark.grade} comment={remark.remarksComment} onClick={onNavigateToAnalysis ? () => onNavigateToAnalysis(student.studentId) : undefined} />}
                    </div>
                    <div style={{ background: "#16a34a", color: "#fff", borderRadius: 6, padding: "3px 6px", textAlign: "center", minWidth: 88, lineHeight: 1.3 }}>
                      <div style={{ fontSize: 11, fontWeight: 700 }}>{student.total.obtained} / {student.total.maxMarks}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 10, opacity: 0.9 }}>
                        <span>({student.total.percentage}%)</span>
                        {remark && <span style={{ background: "rgba(255,255,255,0.25)", borderRadius: 3, padding: "0 4px", fontWeight: 700, opacity: 1 }}>{remark.grade}</span>}
                      </div>
                    </div>
                  </div>
                ) : <span style={{ color: "#d1d5db" }}>—</span>;
                return (
                  <tr key={student.studentId} style={{ borderBottom: "1px solid #f3f4f6" }}>
                    {showCol("sr") && <td style={{ ...stickyCell(SO.sr, COL.sr, rowBg), padding: "8px 4px", textAlign: "center", borderRight: "1px solid #f3f4f6", color: "#6b7280", fontWeight: 600 }}>{idx + 1}</td>}
                    {showCol("gr") && <td style={{ ...stickyCell(SO.gr, COL.gr, rowBg), padding: "8px", borderRight: "1px solid #f3f4f6", color: "#374151", whiteSpace: "nowrap" }}>{student.admissionNo ?? "—"}</td>}
                {showCol("roll") && <td style={{ ...stickyCell(SO.roll, COL.roll, rowBg), padding: "8px", borderRight: "1px solid #f3f4f6", color: "#374151", whiteSpace: "nowrap" }}>{student.classRollNo ?? "—"}</td>}
                    {showCol("photo") && <td style={{ ...stickyCell(SO.photo, COL.photo, rowBg), padding: "6px 4px", textAlign: "center", borderRight: "1px solid #f3f4f6" }}>
                      {student.photoUrl
                        ? <img src={student.photoUrl} style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover", margin: "0 auto" }} alt="" />
                        : <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#e0e7ef", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto", color: "#1e3a5f", fontWeight: 700, fontSize: 12 }}>
                            {student.studentName.charAt(0)}
                          </div>
                      }
                    </td>}
                    {showCol("name") && <td style={{ ...stickyCell(SO.name, COL.name, rowBg), padding: "8px 10px", borderRight: "1px solid #f3f4f6", whiteSpace: "nowrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 4, fontWeight: 600, color: "#111827", fontSize: 12 }}>
                        {student.studentName}
                        {remark && <RemarkIconBadge icon={remark.icon} grade={remark.grade} comment={remark.remarksComment} />}
                      </div>
                    </td>}

                    {visibleSubjects.map(s => {
                      const sr = student.subjectResults[s.subjectId];
                      const noData = !sr || (sr.testsAppeared === 0 && sr.absentCount === 0);
                      if (noData) return (
                        <td key={s.subjectId} style={{ padding: "6px 8px", textAlign: "center", borderRight: "1px solid #f3f4f6" }}>
                          <span style={{ color: "#d1d5db" }}>—</span>
                        </td>
                      );
                      const allDone = sr.testsAppeared === sr.totalTests && sr.absentCount === 0;
                      const selective = sr.testsAppeared > 0 && sr.testsAppeared < sr.totalTests;
                      const { bg, text } = cellBg(sr.percentage, sr.absent);
                      return (
                        <td key={s.subjectId} style={{ padding: "5px 6px", borderRight: "1px solid #f3f4f6", verticalAlign: "middle" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 3, marginBottom: 1 }}>
                              {allDone && (
                                <CircleBadge value={sr.totalTests} bg="#111827" label="View Test Details" onClick={openDetail} />
                              )}
                              {selective && (
                                <CircleBadge value={sr.testsAppeared} bg="#16a34a" label="View Test Details" onClick={openDetail} />
                              )}
                              {sr.absentCount > 0 && (
                                <CircleBadge value={sr.absentCount} bg="#eab308" label="View Test Details" onClick={openDetail} />
                              )}
                            </div>
                            <div style={{ background: bg, color: text, borderRadius: 6, padding: "3px 6px", textAlign: "center", minWidth: 88, lineHeight: 1.3 }}>
                              {sr.absent
                                ? <div style={{ fontSize: 10, fontWeight: 600 }}>Absent</div>
                                : <>
                                    <div style={{ fontSize: 11, fontWeight: 700 }}>{sr.obtained} / {sr.maxMarks}</div>
                                    <div style={{ fontSize: 10, opacity: 0.9 }}>({sr.percentage}%)</div>
                                  </>
                              }
                            </div>
                          </div>
                        </td>
                      );
                    })}

                    {showCol("total") && (
                      <td style={{ padding: "5px 8px", textAlign: "center", verticalAlign: "middle" }}>{totalCell}</td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedStudentId && (
        <StudentDetailDrawer
          studentId={selectedStudentId}
          classId={classId}
          onClose={() => setSelectedStudentId(null)}
          schoolName={me?.activeSchoolName ?? ""}
          fromDate={appliedFrom}
          toDate={appliedTo}
        />
      )}
    </div>
  );
}
