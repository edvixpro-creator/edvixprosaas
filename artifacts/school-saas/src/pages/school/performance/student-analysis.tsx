import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Printer, RefreshCw } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";

// ── helpers ───────────────────────────────────────────────────────────────────
function todayStr() { return new Date().toISOString().slice(0, 10); }
function firstOfYearStr() { const d = new Date(); d.setMonth(0, 1); return d.toISOString().slice(0, 10); }
function fmtDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
function fmtDateShort(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

// ── types ─────────────────────────────────────────────────────────────────────
interface StudentHit { id: string; name: string; admissionNo: string | null; className: string | null; photoUrl: string | null; }
interface TestRow {
  testId: string; testName: string; date: string | null;
  obtained: number | null; maxMarks: number; percentage: number | null;
  grade: string; gradeRemarks: string; isAbsent: boolean;
}
interface SubjectBlock {
  subjectId: string | null; subjectName: string;
  tests: TestRow[];
  totalObtained: number; totalMaxMarks: number; totalTests: number;
  overallPercentage: number | null; overallGrade: string; subjectRemark: string; subjectRank: number;
  chartData: { date: string; testName: string; percentage: number }[];
}
interface Analysis {
  student: { id: string; name: string; admissionNo: string | null; className: string | null; classId: string | null; photoUrl: string | null };
  overallPercentage: number | null; overallGrade: string; overallRemark: string;
  grandObtained: number; grandMax: number;
  subjects: SubjectBlock[];
}
interface MeData { activeSchoolName?: string; activeSchoolAddress?: string; activeSchoolPhone?: string; activeSchoolLogoUrl?: string; }

// ── colour helpers ────────────────────────────────────────────────────────────
function gradeColor(grade: string) {
  if (["A+", "A"].includes(grade)) return "#16a34a";
  if (["B+", "B"].includes(grade)) return "#2563eb";
  if (["C+", "C"].includes(grade)) return "#d97706";
  return "#ef4444";
}
function pctColor(pct: number | null) {
  if (pct == null) return "#6b7280";
  if (pct >= 80) return "#16a34a";
  if (pct >= 60) return "#2563eb";
  if (pct >= 40) return "#d97706";
  return "#ef4444";
}

// ── SVG line chart for print ──────────────────────────────────────────────────
function buildChartSVG(chartData: SubjectBlock["chartData"], width = 680): string {
  if (chartData.length < 2) return "";
  const padL = 42, padR = 20, padT = 12, padB = 28;
  const height = 170;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const pcts = chartData.map(d => d.percentage);
  const rawMin = Math.min(...pcts);
  const rawMax = Math.max(...pcts);
  const yMin = Math.floor((rawMin - 5) / 10) * 10;
  const yMax = Math.ceil((rawMax + 5) / 10) * 10;

  const toX = (i: number) => padL + (i / (chartData.length - 1)) * chartW;
  const toY = (pct: number) => padT + chartH - ((pct - yMin) / (yMax - yMin || 1)) * chartH;

  const gridLines: string[] = [];
  for (let y = yMin; y <= yMax; y += 10) {
    const yp = toY(y);
    gridLines.push(`<line x1="${padL}" y1="${yp.toFixed(1)}" x2="${padL + chartW}" y2="${yp.toFixed(1)}" stroke="#e5e7eb" stroke-width="1"/>`);
    gridLines.push(`<text x="${padL - 4}" y="${(yp + 3.5).toFixed(1)}" text-anchor="end" font-size="9" fill="#6b7280">${y}%</text>`);
  }

  const step = Math.max(1, Math.ceil(chartData.length / 9));
  const xLabels: string[] = [];
  chartData.forEach((d, i) => {
    if (i % step === 0 || i === chartData.length - 1) {
      xLabels.push(`<text x="${toX(i).toFixed(1)}" y="${(padT + chartH + 16).toFixed(1)}" text-anchor="middle" font-size="9" fill="#6b7280">${fmtDateShort(d.date)}</text>`);
    }
  });

  const pathPoints = chartData.map((d, i) => `${toX(i).toFixed(1)},${toY(d.percentage).toFixed(1)}`).join(" L ");
  const dots = chartData.map((d, i) => `<circle cx="${toX(i).toFixed(1)}" cy="${toY(d.percentage).toFixed(1)}" r="3.5" fill="#e07b00"/>`).join("");

  return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
    ${gridLines.join("")}
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#d1d5db" stroke-width="1"/>
    <line x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" stroke="#d1d5db" stroke-width="1"/>
    <path d="M ${pathPoints}" stroke="#e07b00" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
    ${dots}
    ${xLabels.join("")}
  </svg>`;
}

// ── print layout ──────────────────────────────────────────────────────────────
const PRINT_CSS = `
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Arial,sans-serif;font-size:12px;color:#111;padding:20px 24px}
  @page{margin:6mm;size:A4 portrait}
  @media print{
    *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}
    .no-print{display:none!important}
    body{padding:0}
  }
  table{border-collapse:collapse;width:100%}
`;

function buildSubjectPrintPage(
  block: SubjectBlock,
  student: Analysis["student"],
  school: MeData,
  fromDate: string,
  toDate: string,
): string {
  const takenCount  = block.tests.filter(t => !t.isAbsent && t.obtained != null).length;
  const absentCount = block.tests.filter(t => t.isAbsent).length;
  const skippedCount = block.tests.filter(t => !t.isAbsent && t.obtained == null).length;

  const logoHTML = school.activeSchoolLogoUrl
    ? `<img src="${school.activeSchoolLogoUrl}" style="width:64px;height:64px;border-radius:50%;border:2px solid #ccc;object-fit:cover" />`
    : `<div style="width:64px;height:64px;border-radius:50%;border:2px solid #ccc;background:#f0f4f8;display:flex;align-items:center;justify-content:center;font-size:10px;color:#999;text-align:center;font-weight:600">SCHOOL LOGO</div>`;

  const photoHTML = student.photoUrl
    ? `<img src="${student.photoUrl}" style="width:64px;height:64px;border-radius:50%;border:2px solid #ccc;object-fit:cover" />`
    : `<div style="width:64px;height:64px;border-radius:50%;border:2px solid #ccc;background:#f0f4f8"></div>`;

  const chartSVG = buildChartSVG(block.chartData);

  const tableRows = block.tests.map((t, i) => `
    <tr style="background:${i % 2 === 0 ? "#fff" : "#f9fafb"}">
      <td style="text-align:center;padding:7px 8px;color:#555;font-weight:600">${i + 1}</td>
      <td style="padding:7px 8px;white-space:nowrap">${fmtDate(t.date)}</td>
      <td style="padding:7px 8px">${t.testName}</td>
      <td style="padding:7px 8px;font-weight:700;text-align:center">${t.isAbsent ? '<span style="color:#ef4444">Absent</span>' : t.obtained != null ? `${t.obtained} / ${t.maxMarks}` : "—"}</td>
      <td style="padding:7px 8px;font-weight:600;text-align:center;color:${pctColor(t.percentage)}">${t.percentage != null ? t.percentage + " %" : "—"}</td>
      <td style="padding:7px 8px;text-align:center;font-weight:700">${t.grade}</td>
      <td style="padding:7px 8px">${t.gradeRemarks}</td>
    </tr>`).join("");

  return `
    <!-- School header -->
    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:2px solid #111;margin-bottom:14px">
      <div style="width:72px;flex-shrink:0">${logoHTML}</div>
      <div style="flex:1;text-align:center;padding:0 12px">
        <div style="font-size:20px;font-weight:800;color:#111;line-height:1.2">${school.activeSchoolName ?? ""}</div>
        ${school.activeSchoolAddress ? `<div style="font-size:11px;color:#555;margin-top:2px">${school.activeSchoolAddress}</div>` : ""}
        ${school.activeSchoolPhone ? `<div style="font-size:11px;color:#555">${school.activeSchoolPhone}</div>` : ""}
        <div style="font-size:13px;margin-top:8px;color:#111">
          Performance Analysis for <strong><em>${block.subjectName}</em></strong>
        </div>
        <div style="font-size:11px;margin-top:3px;color:#111">
          Throughout the period from <strong>${fmtDate(fromDate)}</strong> to <strong>${fmtDate(toDate)}</strong>
        </div>
      </div>
      <div style="width:72px;flex-shrink:0;display:flex;justify-content:flex-end">${photoHTML}</div>
    </div>

    <!-- Student info bar -->
    <div style="border:1px solid #d1d5db;border-radius:6px;overflow:hidden;margin-bottom:14px">
      <div style="background:#3b4a6b;color:#fff;text-align:center;padding:7px 12px;font-weight:700;font-size:13px">
        (${student.admissionNo ?? "—"}) ${student.name}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0">
        <div style="padding:7px 12px;border-right:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb">
          <span style="color:#6b7280;font-size:10px">Total Tests: </span>
          <strong style="font-size:11px">(${takenCount} Taken) (${absentCount} Absent) (${skippedCount} Skipped)</strong>
        </div>
        <div style="padding:7px 12px;border-right:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb">
          <span style="color:#6b7280;font-size:10px">Class: </span>
          <strong style="font-size:11px">${student.className ?? "—"}</strong>
        </div>
        <div style="padding:7px 12px;border-bottom:1px solid #e5e7eb">
          <span style="color:#6b7280;font-size:10px">Overall Marks: </span>
          <strong style="font-size:11px">${block.totalObtained} / ${block.totalMaxMarks}</strong>
        </div>
        <div style="padding:7px 12px;border-right:1px solid #e5e7eb">
          <span style="color:#6b7280;font-size:10px">Overall % </span>
          <strong style="font-size:11px;color:${pctColor(block.overallPercentage)}">${block.overallPercentage ?? "—"} %</strong>
        </div>
        <div style="padding:7px 12px;border-right:1px solid #e5e7eb">
          <span style="color:#6b7280;font-size:10px">Overall Grade </span>
          <strong style="font-size:11px">${block.overallGrade} Grade</strong>
        </div>
        <div style="padding:7px 12px">
          <span style="color:#6b7280;font-size:10px">Subject Rank: </span>
          <strong style="font-size:11px">${block.subjectRemark} ✦</strong>
        </div>
      </div>
    </div>

    ${block.chartData.length > 1 ? `
    <!-- Chart -->
    <div style="margin-bottom:14px;text-align:center">
      <div style="font-style:italic;font-weight:700;font-size:15px;margin-bottom:10px">
        Graphical Analysis of the Student Performance
      </div>
      ${chartSVG}
    </div>` : ""}

    <!-- Test table -->
    <table style="border-collapse:collapse;width:100%;font-size:11px">
      <thead>
        <tr style="border-top:2px solid #d1d5db;border-bottom:2px solid #d1d5db">
          <th style="padding:8px;text-align:center;font-size:10px;color:#374151">Sr.#</th>
          <th style="padding:8px;text-align:left;font-size:10px;color:#374151">Test Date</th>
          <th style="padding:8px;text-align:left;font-size:10px;color:#374151">Test Name</th>
          <th style="padding:8px;text-align:center;font-size:10px;color:#374151">Obtained</th>
          <th style="padding:8px;text-align:center;font-size:10px;color:#374151">Percentage</th>
          <th style="padding:8px;text-align:center;font-size:10px;color:#374151">Grade</th>
          <th style="padding:8px;text-align:left;font-size:10px;color:#374151">Grade Remarks</th>
        </tr>
      </thead>
      <tbody>${tableRows}</tbody>
      <tfoot>
        <tr style="border-top:2px solid #d1d5db">
          <td colspan="3" style="padding:8px;text-align:right;font-weight:800;font-size:12px">Grand Total</td>
          <td colspan="4" style="padding:8px">
            <span style="background:#16a34a;color:#fff;font-weight:800;font-size:13px;padding:4px 18px;border-radius:4px">
              ${block.totalObtained} / ${block.totalMaxMarks}
            </span>
          </td>
        </tr>
      </tfoot>
    </table>`;
}

function openPrintWindow(title: string, bodyHTML: string) {
  const w = window.open("", "_blank", "width=900,height=750");
  if (!w) { alert("Please allow pop-ups to print."); return; }
  w.document.write(`<!DOCTYPE html><html><head>
    <meta charset="utf-8"><title>${title}</title>
    <style>${PRINT_CSS}</style>
  </head><body>
    <div class="no-print" style="display:flex;justify-content:flex-end;margin-bottom:14px">
      <button onclick="window.print()" style="padding:6px 20px;border:1px solid #ccc;border-radius:6px;background:#fff;cursor:pointer;font-size:13px">🖨 Print</button>
    </div>
    ${bodyHTML}
    <script>window.onload=()=>{window.print();}<\/script>
  </body></html>`);
  w.document.close();
}

// ── SubjectPanel (on-screen) ──────────────────────────────────────────────────
function SubjectPanel({
  block, student, onPrint,
}: { block: SubjectBlock; student: Analysis["student"]; onPrint: () => void }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#1e3a5f", borderRadius: "10px 10px 0 0", padding: "10px 16px" }}>
        <span style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>
          Subject : <span style={{ color: "#fbbf24" }}>{block.subjectName}</span>
        </span>
        <button onClick={onPrint}
          style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 12px", border: "1px solid rgba(255,255,255,0.4)", borderRadius: 6, background: "transparent", color: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
          <Printer size={12} /> Print Analysis
        </button>
      </div>

      <div style={{ display: "flex", background: "#fff", border: "1px solid #e5e7eb", borderTop: "none" }}>
        <div style={{ flex: 1, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0" }}>
                {["Sr.#", "Test Date", "Test Name", "Obtained", "Percentage", "Grade", "Grade Remarks"].map(h => (
                  <th key={h} style={{ padding: "9px 10px", textAlign: h === "Sr.#" ? "center" : "left", fontWeight: 700, fontSize: 11, color: "#374151", whiteSpace: "nowrap", background: "#f8fafc" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.tests.map((t, i) => (
                <tr key={t.testId} style={{ background: i % 2 === 0 ? "#fff" : "#f9fafb", borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ padding: "8px 10px", textAlign: "center", color: "#6b7280", fontWeight: 600 }}>{i + 1}</td>
                  <td style={{ padding: "8px 10px", color: "#374151", whiteSpace: "nowrap" }}>{fmtDate(t.date)}</td>
                  <td style={{ padding: "8px 10px", color: "#2563eb", fontWeight: 500 }}>{t.testName}</td>
                  <td style={{ padding: "8px 10px", fontWeight: 700, color: "#111827", whiteSpace: "nowrap" }}>
                    {t.isAbsent ? <span style={{ color: "#ef4444" }}>Absent</span> : t.obtained != null ? `${t.obtained} / ${t.maxMarks}` : "—"}
                  </td>
                  <td style={{ padding: "8px 10px", fontWeight: 600, color: pctColor(t.percentage) }}>
                    {t.percentage != null ? `${t.percentage} %` : "—"}
                  </td>
                  <td style={{ padding: "8px 10px" }}>
                    <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 12, background: gradeColor(t.grade), color: "#fff", fontWeight: 700, fontSize: 11 }}>{t.grade}</span>
                  </td>
                  <td style={{ padding: "8px 10px", color: "#374151" }}>{t.gradeRemarks}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: "2px solid #e2e8f0" }}>
                <td colSpan={3} style={{ padding: "10px", fontWeight: 800, fontSize: 12, color: "#374151", textAlign: "right" }}>Grand Total</td>
                <td colSpan={4} style={{ padding: "8px 10px" }}>
                  <span style={{ display: "inline-block", background: "#16a34a", color: "#fff", fontWeight: 800, fontSize: 13, padding: "5px 20px", borderRadius: 6 }}>
                    {block.totalObtained} / {block.totalMaxMarks}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div style={{ width: 240, flexShrink: 0, borderLeft: "1px solid #e5e7eb", padding: 14, background: "#fff" }}>
          <div style={{ background: "#d97706", borderRadius: 10, padding: "10px 12px", marginBottom: 12, display: "flex", alignItems: "center", gap: 10 }}>
            {student.photoUrl
              ? <img src={student.photoUrl} style={{ width: 46, height: 46, borderRadius: "50%", objectFit: "cover", border: "2px solid rgba(255,255,255,0.5)", flexShrink: 0 }} alt="" />
              : <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 800, color: "#fff", flexShrink: 0 }}>{student.name.charAt(0)}</div>
            }
            <div>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 13, lineHeight: 1.3 }}>({student.admissionNo}) {student.name}</div>
              <div style={{ color: "rgba(255,255,255,0.85)", fontSize: 11, marginTop: 2 }}>Class {student.className ?? "—"}</div>
            </div>
          </div>
          {[
            { label: "Total Test Taken",    value: String(block.totalTests),                                               bg: "#1e3a5f" },
            { label: "Total Overall Marks", value: `${block.totalObtained} / ${block.totalMaxMarks}`,                      bg: "#2563eb" },
            { label: "Overall Percentage",  value: block.overallPercentage != null ? `${block.overallPercentage} %` : "—", bg: pctColor(block.overallPercentage) },
            { label: "Overall Grade",       value: block.overallGrade,                                                      bg: gradeColor(block.overallGrade) },
            { label: "Subject Rank",        value: block.subjectRemark,                                                     bg: "#7c3aed" },
          ].map(row => (
            <div key={row.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid #f3f4f6" }}>
              <span style={{ fontSize: 11, color: "#6b7280", fontWeight: 500 }}>{row.label}</span>
              <span style={{ background: row.bg, color: "#fff", fontWeight: 700, fontSize: 11, padding: "3px 10px", borderRadius: 10 }}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      {block.chartData.length > 1 && (
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderTop: "none", borderRadius: "0 0 10px 10px", padding: "16px 16px 8px" }}>
          <div style={{ textAlign: "center", fontStyle: "italic", fontWeight: 600, fontSize: 14, color: "#374151", marginBottom: 12 }}>
            Graphical Analysis of the Student Performance
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={block.chartData} margin={{ top: 5, right: 24, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tickFormatter={fmtDateShort} tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 10 }} width={36} />
              <Tooltip formatter={(v: number) => [`${v}%`, "Score"]} labelFormatter={(l: string) => fmtDate(l)} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
              <ReferenceLine y={70} stroke="#d1d5db" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="percentage" stroke="#e07b00" strokeWidth={2.5} dot={{ fill: "#e07b00", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function StudentAnalysisPage({ initialStudentId }: { initialStudentId?: string } = {}) {
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<StudentHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);
  const [studentId, setStudentId] = useState<string | null>(initialStudentId ?? null);
  const [fromDate, setFromDate] = useState(firstOfYearStr());
  const [toDate, setToDate] = useState(todayStr());
  const [appliedFrom, setAppliedFrom] = useState(firstOfYearStr());
  const [appliedTo, setAppliedTo] = useState(todayStr());
  const dropRef = useRef<HTMLDivElement>(null);

  // When navigated from Overall Performance with a pre-selected student
  useEffect(() => {
    if (initialStudentId && initialStudentId !== studentId) {
      setStudentId(initialStudentId);
      setAppliedFrom(fromDate);
      setAppliedTo(toDate);
      setSearch(""); // will be filled once data loads
    }
  }, [initialStudentId]);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setDropOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  async function doSearch() {
    const q = search.trim();
    if (!q) return;
    setSearching(true);
    try {
      const r = await fetch(`/api/performance-student-search?q=${encodeURIComponent(q)}`);
      const hits: StudentHit[] = await r.json();
      setSearchResults(hits);
      if (hits.length === 1) selectStudent(hits[0]);
      else if (hits.length > 1) setDropOpen(true);
    } finally { setSearching(false); }
  }

  function selectStudent(hit: StudentHit) {
    setStudentId(hit.id);
    setSearch(`${hit.admissionNo ? hit.admissionNo + " — " : ""}${hit.name}`);
    setDropOpen(false);
    setAppliedFrom(fromDate);
    setAppliedTo(toDate);
  }

  function applyDates() { setAppliedFrom(fromDate); setAppliedTo(toDate); }

  const { data: me } = useQuery<MeData>({
    queryKey: ["me"],
    queryFn: () => fetch("/api/me").then(r => r.json()),
    staleTime: Infinity,
  });

  const { data, isLoading, isError } = useQuery<Analysis>({
    queryKey: ["student-analysis", studentId, appliedFrom, appliedTo],
    queryFn: () => fetch(`/api/performance-student-analysis/${studentId}?fromDate=${appliedFrom}&toDate=${appliedTo}`).then(r => r.json()),
    enabled: !!studentId,
  });

  // Populate search box with student name once data loads (e.g. when navigated from Overall Performance)
  useEffect(() => {
    if (data?.student?.name && !search) {
      setSearch(data.student.name + (data.student.admissionNo ? ` (${data.student.admissionNo})` : ""));
    }
  }, [data?.student?.name]);

  const school: MeData = me ?? {};

  function handlePrintSubject(block: SubjectBlock) {
    if (!data) return;
    const body = buildSubjectPrintPage(block, data.student, school, appliedFrom, appliedTo);
    openPrintWindow(`Performance Analysis — ${data.student.name} — ${block.subjectName}`, body);
  }

  function handlePrintAll() {
    if (!data) return;
    const pages = data.subjects.map((block, i) => {
      const pageBreak = i > 0 ? `<div style="page-break-before:always;margin-top:24px"></div>` : "";
      return pageBreak + buildSubjectPrintPage(block, data.student, school, appliedFrom, appliedTo);
    }).join("");
    openPrintWindow(`Performance Analysis — ${data.student.name}`, pages);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      {data && (
        <div style={{ background: "#d97706", padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <span style={{ fontWeight: 800, fontSize: 16, color: "#fff", flex: 1, textAlign: "center" }}>
            Performance Analysis ( {data.student.name} )
          </span>
          <button onClick={handlePrintAll}
            style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 14px", border: "1px solid rgba(255,255,255,0.5)", borderRadius: 6, background: "transparent", color: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>
            <Printer size={13} /> Print
          </button>
        </div>
      )}

      <div style={{ background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "10px 16px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", flexShrink: 0 }}>
        {data && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: "#6b7280" }}>Print :</span>
            <button onClick={handlePrintAll}
              style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 12px", background: "#16a34a", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>
              🏆 {data.overallPercentage != null ? `${data.overallPercentage}%` : "—"}
            </button>
          </div>
        )}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4, border: "1px solid #d1d5db", borderRadius: 8, padding: "4px 10px", background: "#f9fafb" }}>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
              style={{ border: "none", background: "transparent", fontSize: 12, outline: "none", color: "#374151" }} />
            <span style={{ color: "#9ca3af", fontSize: 11 }}>—</span>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
              style={{ border: "none", background: "transparent", fontSize: 12, outline: "none", color: "#374151" }} />
            <button onClick={applyDates} style={{ marginLeft: 4, padding: "2px 8px", border: "none", background: "#1e3a5f", color: "#fff", borderRadius: 4, cursor: "pointer", fontSize: 11, fontWeight: 600 }}>Go</button>
          </div>
          <div ref={dropRef} style={{ position: "relative" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid #d1d5db", borderRadius: 8, padding: "5px 12px", background: "#fff", minWidth: 260 }}>
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === "Enter" && doSearch()}
                placeholder="Type GR or Name and enter"
                style={{ border: "none", outline: "none", fontSize: 12, flex: 1, color: "#374151" }} />
              {searching
                ? <RefreshCw size={14} className="animate-spin text-gray-400" />
                : <button onClick={doSearch} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#1e3a5f", display: "flex", alignItems: "center" }}><Search size={14} /></button>}
            </div>
            {dropOpen && searchResults.length > 1 && (
              <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 100, maxHeight: 280, overflowY: "auto" }}>
                {searchResults.map(hit => (
                  <button key={hit.id} onClick={() => selectStudent(hit)}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: "transparent", border: "none", borderBottom: "1px solid #f3f4f6", cursor: "pointer", textAlign: "left" }}>
                    {hit.photoUrl
                      ? <img src={hit.photoUrl} style={{ width: 30, height: 30, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} alt="" />
                      : <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#e0e7ef", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#1e3a5f", flexShrink: 0 }}>{hit.name.charAt(0)}</div>}
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "#111827" }}>{hit.name}</div>
                      <div style={{ fontSize: 11, color: "#6b7280" }}>{hit.admissionNo} · {hit.className ?? "—"}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {dropOpen && searchResults.length === 0 && !searching && (
              <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: "12px", textAlign: "center", color: "#9ca3af", fontSize: 12, zIndex: 100, boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }}>
                No students found
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {!studentId && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 300, gap: 12 }}>
            <Search size={40} style={{ color: "#d1d5db" }} />
            <p style={{ color: "#9ca3af", fontSize: 14, fontWeight: 500 }}>Search for a student by GR number or name to view their performance analysis</p>
          </div>
        )}
        {studentId && isLoading && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {[1, 2].map(i => <div key={i} style={{ height: 300, borderRadius: 10, background: "#f3f4f6" }} />)}
          </div>
        )}
        {studentId && isError && <div style={{ textAlign: "center", padding: 48, color: "#ef4444" }}>Failed to load student analysis.</div>}
        {data && data.subjects.length === 0 && (
          <div style={{ textAlign: "center", padding: 48, color: "#9ca3af", fontSize: 14 }}>
            No test results found for {data.student.name} in the selected date range.
          </div>
        )}
        {data && data.subjects.map(block => (
          <SubjectPanel key={block.subjectId ?? "__none__"} block={block} student={data.student} onPrint={() => handlePrintSubject(block)} />
        ))}
      </div>
    </div>
  );
}
