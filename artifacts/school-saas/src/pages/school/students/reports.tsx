import { useState, useMemo, useEffect, useRef } from "react";
import {
  useListStudents,
  getListStudentsQueryKey,
  useListClasses,
  getListClassesQueryKey,
  useListFeeInvoices,
  useListFeeConcessions,
  useListExtraCoaching,
  getListExtraCoachingQueryKey,
} from "@workspace/api-client-react";
import { useTheme } from "@/contexts/theme-context";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart2, Users, UserCheck, UserMinus, GraduationCap,
  FileText, Download, Printer, BookOpen, ClipboardList,
  UsersRound, TrendingUp, UserPlus, UserX, ArrowLeftRight,
  Tag, Dumbbell, ChevronLeft, ArrowRight, SlidersHorizontal,
  Eye, Filter, Search,
} from "lucide-react";

/* ────────────────────────────────────────────────────────────────────────── */
/*  Types                                                                      */
/* ────────────────────────────────────────────────────────────────────────── */

type Tab = "student" | "family" | "forms";
type SubReport =
  | "strength" | "admission" | "withdrawal"
  | "adm-wd" | "free" | "discount" | "coaching"
  | null;

interface ColDef {
  id: string;
  label: string;
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Column configs per report                                                  */
/* ────────────────────────────────────────────────────────────────────────── */

const REPORT_COLS: Record<string, ColDef[]> = {
  strength:   [
    { id: "class",   label: "Class"  },
    { id: "male",    label: "Male"   },
    { id: "female",  label: "Female" },
    { id: "total",   label: "Total"  },
  ],
  admission:  [
    { id: "adm_no",      label: "Adm #"         },
    { id: "name",        label: "Student"        },
    { id: "class",       label: "Class"          },
    { id: "gender",      label: "Gender"         },
    { id: "guardian",    label: "Guardian"       },
    { id: "phone",       label: "Phone"          },
    { id: "dob",         label: "Date of Birth"  },
    { id: "enrolled_at", label: "Admission Date" },
    { id: "status",      label: "Status"         },
  ],
  withdrawal: [
    { id: "adm_no",       label: "Adm #"          },
    { id: "name",         label: "Student"         },
    { id: "class",        label: "Class"           },
    { id: "gender",       label: "Gender"          },
    { id: "guardian",     label: "Guardian"        },
    { id: "phone",        label: "Phone"           },
    { id: "enrolled_at",  label: "Admitted"        },
    { id: "withdrawn_at", label: "Withdrawn"       },
  ],
  "adm-wd":   [
    { id: "type_badge",  label: "Type"    },
    { id: "adm_no",      label: "Adm #"   },
    { id: "name",        label: "Student" },
    { id: "class",       label: "Class"   },
    { id: "gender",      label: "Gender"  },
    { id: "date",        label: "Date"    },
  ],
  free:       [
    { id: "adm_no",      label: "Adm #"         },
    { id: "name",        label: "Student"        },
    { id: "class",       label: "Class"          },
    { id: "gender",      label: "Gender"         },
    { id: "guardian",    label: "Guardian"       },
    { id: "phone",       label: "Phone"          },
    { id: "enrolled_at", label: "Enrolled"       },
  ],
  discount:   [
    { id: "student",    label: "Student" },
    { id: "invoice",    label: "Invoice" },
    { id: "conc_type",  label: "Type"    },
    { id: "amount",     label: "Amount"  },
    { id: "reason",     label: "Reason"  },
    { id: "date",       label: "Date"    },
  ],
  coaching:   [
    { id: "student",  label: "Student"  },
    { id: "subject",  label: "Subject"  },
    { id: "tutor",    label: "Tutor"    },
    { id: "schedule", label: "Schedule" },
    { id: "date",     label: "Enrolled" },
  ],
};

/* ────────────────────────────────────────────────────────────────────────── */
/*  Utilities                                                                  */
/* ────────────────────────────────────────────────────────────────────────── */

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [headers, ...rows]
    .map((r) => r.map(escape).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function printTable(
  title: string,
  headers: string[],
  rows: string[][],
  opts: { logoUrl?: string; schoolName?: string } = {},
) {
  const { logoUrl, schoolName } = opts;
  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" style="height:56px;width:56px;object-fit:contain;flex-shrink:0" alt="School logo" />`
    : "";
  const letterhead = (logoUrl || schoolName)
    ? `<div style="display:flex;align-items:center;gap:12px;border-bottom:2px solid #1e293b;padding-bottom:14px;margin-bottom:20px">
        ${logoHtml}
        ${schoolName ? `<div style="font-size:20px;font-weight:800;color:#1e293b;letter-spacing:.01em">${schoolName}</div>` : ""}
      </div>`
    : "";
  const thRow = headers
    .map((h) => `<th style="border:1px solid #cbd5e1;padding:8px 12px;background:#1e293b;color:#e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:.05em">${h}</th>`)
    .join("");
  const bodyRows = rows
    .map(
      (r, i) =>
        `<tr style="background:${i % 2 === 0 ? "#ffffff" : "#f8fafc"}">${r
          .map(
            (c) =>
              `<td style="border:1px solid #e2e8f0;padding:7px 12px;font-size:12px;color:#334155">${c}</td>`,
          )
          .join("")}</tr>`,
    )
    .join("");
  const html = `<!DOCTYPE html><html><head><title>${title}</title>
<style>body{font-family:system-ui,sans-serif;margin:32px}h2{color:#1e293b;margin-bottom:8px}table{border-collapse:collapse;width:100%}@media print{body{margin:16px}}</style>
</head><body>${letterhead}<h2>${title}</h2><p style="color:#64748b;font-size:12px;margin-bottom:16px">Generated: ${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}</p>
<table><thead><tr>${thRow}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); }, 300);
}

function countBy<T>(items: T[], key: (item: T) => string) {
  const map = new Map<string, number>();
  for (const item of items) {
    const k = key(item) || "Unspecified";
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Sub-components                                                             */
/* ────────────────────────────────────────────────────────────────────────── */

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-widest mt-5 mb-3">
      <span>{label}</span>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  );
}

interface FilterPanelProps {
  cols: ColDef[];
  visibleCols: Record<string, boolean>;
  onToggleCol: (id: string) => void;
  filterGender: string;
  setFilterGender: (v: string) => void;
  filterStatus: string;
  setFilterStatus: (v: string) => void;
  filterClass: string;
  setFilterClass: (v: string) => void;
  filterSearch: string;
  setFilterSearch: (v: string) => void;
  classes: { id: string; name: string }[];
  showClassFilter?: boolean;
  showGenderFilter?: boolean;
  showStatusFilter?: boolean;
  showSearchFilter?: boolean;
  onPrint: () => void;
  onDownload: () => void;
  resultCount: number;
}

function FilterPanel({
  cols, visibleCols, onToggleCol,
  filterGender, setFilterGender,
  filterStatus, setFilterStatus,
  filterClass, setFilterClass,
  filterSearch, setFilterSearch,
  classes,
  showClassFilter = true,
  showGenderFilter = true,
  showStatusFilter = true,
  showSearchFilter = false,
  onPrint, onDownload,
  resultCount,
}: FilterPanelProps) {
  const selectCls =
    "border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all";

  return (
    <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
      {/* ── Column Visibility ── */}
      <div className="px-5 pt-4 pb-3">
        <div className="flex items-center gap-2 mb-3">
          <div className="rounded-lg p-1.5 bg-gradient-to-br from-blue-100 to-indigo-200">
            <Eye className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">
            Tick the items to display in the report
          </span>
        </div>
        <div className="h-px bg-slate-100 mb-3" />
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {cols.map((col) => (
            <label key={col.id} className="flex items-center gap-1.5 cursor-pointer group">
              <input
                type="checkbox"
                checked={!!visibleCols[col.id]}
                onChange={() => onToggleCol(col.id)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-400 cursor-pointer"
              />
              <span className="text-sm text-slate-600 group-hover:text-slate-900 transition-colors select-none">
                {col.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="px-5 pb-4 border-t border-slate-100 bg-slate-50/40 mt-1">
        <div className="flex items-center gap-2 mb-3 pt-3">
          <div className="rounded-lg p-1.5 bg-gradient-to-br from-violet-100 to-purple-200">
            <Filter className="w-3.5 h-3.5 text-violet-600" />
          </div>
          <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">
            Data Filters
          </span>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {showClassFilter && (
            <div className="flex flex-col gap-1 min-w-[160px]">
              <label className="text-xs font-medium text-slate-500">Class</label>
              <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)} className={selectCls}>
                <option value="all">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          {showGenderFilter && (
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-xs font-medium text-slate-500">Gender</label>
              <select value={filterGender} onChange={(e) => setFilterGender(e.target.value)} className={selectCls}>
                <option value="all">All Genders</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          )}
          {showStatusFilter && (
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-xs font-medium text-slate-500">Status</label>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className={selectCls}>
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="withdrawn">Withdrawn</option>
                <option value="graduated">Graduated</option>
              </select>
            </div>
          )}
          {showSearchFilter && (
            <div className="flex flex-col gap-1 min-w-[200px] flex-1">
              <label className="text-xs font-medium text-slate-500">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search students…"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  className={`${selectCls} pl-8 w-full`}
                />
              </div>
            </div>
          )}

          {/* spacer + action buttons */}
          <div className="flex-1" />
          <div className="flex items-end gap-2">
            <div className="text-xs text-slate-400 pb-2.5">{resultCount} records</div>
            <button
              onClick={onPrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-slate-600 to-slate-700 hover:from-slate-700 hover:to-slate-800 shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button
              onClick={onDownload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-sm transition-all"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Status badge helper                                                        */
/* ────────────────────────────────────────────────────────────────────────── */

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active:    "bg-emerald-50 text-emerald-700 border-emerald-100",
    withdrawn: "bg-red-50 text-red-600 border-red-100",
    graduated: "bg-purple-50 text-purple-700 border-purple-100",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${map[status] ?? "bg-slate-50 text-slate-500 border-slate-100"}`}>
      {status}
    </span>
  );
}

function ClassBadge({ name }: { name: string | null | undefined }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
      {name ?? "—"}
    </span>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Main page component                                                        */
/* ────────────────────────────────────────────────────────────────────────── */

export default function StudentReportsPage() {
  const [tab, setTab] = useState<Tab>("student");
  const [activeReport, setActiveReport] = useState<SubReport>(null);
  const { logoUrl: schoolLogo } = useTheme();
  const [schoolName, setSchoolName] = useState("");
  useEffect(() => {
    fetch("/api/me").then(r => r.json()).then(me => {
      if (me.activeSchoolName) setSchoolName(me.activeSchoolName);
    }).catch(() => {});
  }, []);

  /* data hooks */
  const { data: students, isLoading } = useListStudents(
    {}, { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: classes = [] } = useListClasses({
    query: { queryKey: getListClassesQueryKey() },
  });
  const { data: allInvoices = [] }   = useListFeeInvoices({});
  const { data: concessions = [] }   = useListFeeConcessions({});
  const { data: coachingRecords = [] } = useListExtraCoaching({
    query: { queryKey: getListExtraCoachingQueryKey() },
  });

  /* filter state (shared, reset per report) */
  const [filterGender, setFilterGender] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterClass,  setFilterClass]  = useState("all");
  const [filterSearch, setFilterSearch] = useState("");
  const [visibleCols, setVisibleCols]   = useState<Record<string, boolean>>({});

  /* reset filters + columns when report changes */
  useEffect(() => {
    setFilterGender("all");
    setFilterStatus("all");
    setFilterClass("all");
    setFilterSearch("");
    if (activeReport) {
      const defaults: Record<string, boolean> = {};
      (REPORT_COLS[activeReport] ?? []).forEach((c) => { defaults[c.id] = true; });
      setVisibleCols(defaults);
    }
  }, [activeReport]);

  const toggleCol = (id: string) =>
    setVisibleCols((prev) => ({ ...prev, [id]: !prev[id] }));

  /* base student list */
  const list = students ?? [];
  const total     = list.length;
  const active    = list.filter((s) => s.status === "active").length;
  const withdrawn = list.filter((s) => s.status === "withdrawn").length;
  const other     = total - active - withdrawn;

  const byClass  = countBy(list, (s) => s.className ?? "Unassigned");
  const byGender = countBy(list, (s) => s.gender    ?? "Unspecified");

  const familyStats = useMemo(() => {
    const withGuardian    = list.filter((s) => s.guardianName).length;
    const withoutGuardian = total - withGuardian;
    return { withGuardian, withoutGuardian };
  }, [list, total]);

  /* ── student filter helper ── */
  const filterStudents = useMemo(() => {
    return list.filter((s) => {
      if (filterGender !== "all" && s.gender !== filterGender) return false;
      if (filterStatus !== "all" && s.status !== filterStatus) return false;
      if (filterClass  !== "all" && s.className !== filterClass) return false;
      if (filterSearch) {
        const q = filterSearch.toLowerCase();
        const name = `${s.firstName} ${s.lastName}`.toLowerCase();
        if (!name.includes(q) && !s.admissionNo?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [list, filterGender, filterStatus, filterClass, filterSearch]);

  /* ── per-report derived data ── */
  const strengthData = useMemo(() => {
    const src = filterStudents.filter((s) => s.status === "active");
    const m = new Map<string, { total: number; male: number; female: number }>();
    for (const s of src) {
      const cls = s.className ?? "Unassigned";
      const cur = m.get(cls) ?? { total: 0, male: 0, female: 0 };
      cur.total++;
      if (s.gender === "male") cur.male++;
      if (s.gender === "female") cur.female++;
      m.set(cls, cur);
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [filterStudents]);

  const admissionList = useMemo(() =>
    [...filterStudents]
      .filter((s) => s.enrolledAt)
      .sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime()),
    [filterStudents],
  );

  const withdrawalList = useMemo(() =>
    filterStudents
      .filter((s) => s.status === "withdrawn")
      .sort((a, b) => (b.withdrawnAt ?? "").localeCompare(a.withdrawnAt ?? "")),
    [filterStudents],
  );

  const admWdList = useMemo(() => [
    ...admissionList.map((s) => ({ ...s, _type: "admission" as const })),
    ...withdrawalList.map((s) => ({ ...s, _type: "withdrawal" as const })),
  ].sort((a, b) => {
    const da = a._type === "admission" ? a.enrolledAt : (a.withdrawnAt ?? "");
    const db = b._type === "admission" ? b.enrolledAt : (b.withdrawnAt ?? "");
    return db.localeCompare(da);
  }), [admissionList, withdrawalList]);

  const invoiceStudentIds = useMemo(() => new Set(allInvoices.map((i) => i.studentId)), [allInvoices]);
  const freeStudents = useMemo(() =>
    filterStudents.filter((s) => s.status === "active" && !invoiceStudentIds.has(s.id)),
    [filterStudents, invoiceStudentIds],
  );

  const filteredConcessions = useMemo(() => {
    if (!filterSearch) return concessions;
    const q = filterSearch.toLowerCase();
    return concessions.filter((c) => c.studentName?.toLowerCase().includes(q));
  }, [concessions, filterSearch]);

  const filteredCoaching = useMemo(() => {
    if (!filterSearch) return coachingRecords;
    const q = filterSearch.toLowerCase();
    return coachingRecords.filter((r) =>
      r.studentName?.toLowerCase().includes(q) || r.subject?.toLowerCase().includes(q),
    );
  }, [coachingRecords, filterSearch]);

  /* ── print / download helpers ── */
  const vc = visibleCols;

  const handlePrint = (reportId: SubReport) => {
    const cols = (REPORT_COLS[reportId ?? ""] ?? []).filter((c) => vc[c.id]);
    const headers = cols.map((c) => c.label);
    const rows = buildCSVRows(reportId, cols);
    printTable(subReports.find((r) => r.id === reportId)?.label ?? "Report", headers, rows, { logoUrl: schoolLogo, schoolName });
  };

  const handleDownload = (reportId: SubReport) => {
    const cols = (REPORT_COLS[reportId ?? ""] ?? []).filter((c) => vc[c.id]);
    const headers = cols.map((c) => c.label);
    const rows = buildCSVRows(reportId, cols);
    const label = subReports.find((r) => r.id === reportId)?.label ?? "report";
    downloadCSV(`${label.replace(/\s+/g, "_")}.csv`, headers, rows);
  };

  const buildCSVRows = (reportId: SubReport, cols: ColDef[]): string[][] => {
    const cell = (row: Record<string, unknown>, id: string): string => {
      const v = row[id];
      if (v === null || v === undefined) return "—";
      return String(v);
    };
    switch (reportId) {
      case "strength":
        return strengthData.map(([cls, c]) =>
          cols.map((col) => {
            if (col.id === "class")  return cls;
            if (col.id === "male")   return String(c.male);
            if (col.id === "female") return String(c.female);
            if (col.id === "total")  return String(c.total);
            return "";
          }),
        );
      case "admission":
        return admissionList.map((s) =>
          cols.map((col) => {
            const m: Record<string, string> = {
              adm_no:      s.admissionNo ?? "",
              name:        `${s.firstName} ${s.lastName}`,
              class:       s.className ?? "",
              gender:      s.gender ?? "",
              guardian:    s.guardianName ?? "",
              phone:       s.guardianPhone ?? "",
              dob:         fmtDate(s.dateOfBirth),
              enrolled_at: fmtDate(s.enrolledAt),
              status:      s.status,
            };
            return m[col.id] ?? "";
          }),
        );
      case "withdrawal":
        return withdrawalList.map((s) =>
          cols.map((col) => {
            const m: Record<string, string> = {
              adm_no:       s.admissionNo ?? "",
              name:         `${s.firstName} ${s.lastName}`,
              class:        s.className ?? "",
              gender:       s.gender ?? "",
              guardian:     s.guardianName ?? "",
              phone:        s.guardianPhone ?? "",
              enrolled_at:  fmtDate(s.enrolledAt),
              withdrawn_at: fmtDate(s.withdrawnAt),
            };
            return m[col.id] ?? "";
          }),
        );
      case "adm-wd":
        return admWdList.map((s) =>
          cols.map((col) => {
            const m: Record<string, string> = {
              type_badge: s._type === "admission" ? "Admitted" : "Withdrawn",
              adm_no:     s.admissionNo ?? "",
              name:       `${s.firstName} ${s.lastName}`,
              class:      s.className ?? "",
              gender:     s.gender ?? "",
              date:       s._type === "admission" ? fmtDate(s.enrolledAt) : fmtDate(s.withdrawnAt),
            };
            return m[col.id] ?? "";
          }),
        );
      case "free":
        return freeStudents.map((s) =>
          cols.map((col) => {
            const m: Record<string, string> = {
              adm_no:      s.admissionNo ?? "",
              name:        `${s.firstName} ${s.lastName}`,
              class:       s.className ?? "",
              gender:      s.gender ?? "",
              guardian:    s.guardianName ?? "",
              phone:       s.guardianPhone ?? "",
              enrolled_at: fmtDate(s.enrolledAt),
            };
            return m[col.id] ?? "";
          }),
        );
      case "discount":
        return filteredConcessions.map((c) =>
          cols.map((col) => {
            const m: Record<string, string> = {
              student:   c.studentName ?? "",
              invoice:   c.invoiceDescription ?? "",
              conc_type: c.type,
              amount:    c.type === "percent" ? `${c.amount}%` : `PKR ${Number(c.amount).toLocaleString()}`,
              reason:    c.reason ?? "",
              date:      fmtDate(c.createdAt),
            };
            return m[col.id] ?? "";
          }),
        );
      case "coaching":
        return filteredCoaching.map((r) =>
          cols.map((col) => {
            const m: Record<string, string> = {
              student:  r.studentName ?? "",
              subject:  r.subject,
              tutor:    r.tutorName ?? "",
              schedule: r.schedule ?? "",
              date:     fmtDate(r.createdAt),
            };
            return m[col.id] ?? "";
          }),
        );
      default:
        return [];
    }
  };

  /* ── report card config ── */
  const subReports: {
    id: SubReport;
    label: string;
    desc: string;
    icon: React.ElementType;
    from: string;
    to: string;
    iconText: string;
    count: number;
  }[] = [
    { id: "strength",   label: "Student Strength Report",       desc: "Active enrollment by class & gender",      icon: TrendingUp,    from: "from-blue-100",   to: "to-blue-200",   iconText: "text-blue-600",   count: active },
    { id: "admission",  label: "Student Admission Report",      desc: "All admitted students sorted by date",     icon: UserPlus,      from: "from-emerald-100",to: "to-emerald-200",iconText: "text-emerald-600",count: list.length },
    { id: "withdrawal", label: "Student Withdrawal Report",     desc: "Withdrawn students with exit dates",       icon: UserX,         from: "from-red-100",    to: "to-red-200",    iconText: "text-red-500",    count: withdrawn },
    { id: "adm-wd",    label: "Admissions / Withdrawal Report", desc: "Combined admission & withdrawal activity", icon: ArrowLeftRight,from: "from-amber-100",  to: "to-orange-200", iconText: "text-amber-600",  count: list.length + withdrawn },
    { id: "free",       label: "Free Students Report",          desc: "Active students with no fee invoices",     icon: UserCheck,     from: "from-teal-100",   to: "to-teal-200",   iconText: "text-teal-600",   count: freeStudents.length },
    { id: "discount",   label: "Student Discount Report",       desc: "Students receiving fee concessions",       icon: Tag,           from: "from-violet-100", to: "to-violet-200", iconText: "text-violet-600", count: concessions.length },
    { id: "coaching",   label: "Extra Coaching Report",         desc: "Students enrolled in extra coaching",      icon: Dumbbell,      from: "from-pink-100",   to: "to-rose-200",   iconText: "text-pink-600",   count: coachingRecords.length },
  ];

  const currentReport = subReports.find((r) => r.id === activeReport);

  /* ── tab config ── */
  const tabs = [
    { id: "student" as Tab, label: "Student Reports", icon: BarChart2, from: "from-blue-600",   to: "to-indigo-600" },
    { id: "family"  as Tab, label: "Family Reports",  icon: UsersRound,from: "from-emerald-600",to: "to-teal-600" },
    { id: "forms"   as Tab, label: "Forms",           icon: ClipboardList,from:"from-violet-600",to: "to-purple-600" },
  ];

  /* ── shared filter panel config per report ── */
  const fpConfig = (id: SubReport) => ({
    showClassFilter:  !["discount","coaching"].includes(id ?? ""),
    showGenderFilter: !["discount","coaching","adm-wd","strength"].includes(id ?? ""),
    showStatusFilter: id === "admission",
    showSearchFilter: true,
  });

  const activeCols   = activeReport ? (REPORT_COLS[activeReport] ?? []) : [];
  const fpProps      = activeReport ? fpConfig(activeReport) : ({} as ReturnType<typeof fpConfig>);

  /* ── table header / row shared styles ── */
  const thCls  = "text-xs font-semibold text-slate-500 uppercase tracking-wider py-3";
  const rowFn  = (i: number) => `${i % 2 === 0 ? "bg-white" : "bg-slate-50/50"} hover:bg-blue-50/40 transition-colors`;

  /* ─────────────────────────────────────────────────────────────────────── */
  return (
    <div className="space-y-6">
      {/* ── Page header ── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Reports</h1>
          <p className="text-slate-500 mt-1">Student, family, and official forms</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {tabs.map(({ id, label, icon: Icon, from, to }) => (
            <button
              key={id}
              onClick={() => { setTab(id); setActiveReport(null); }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                tab === id
                  ? `text-white bg-gradient-to-r ${from} ${to} shadow-sm`
                  : "text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════ */}
      {/*  STUDENT REPORTS TAB                                         */}
      {/* ════════════════════════════════════════════════════════════ */}
      {tab === "student" && (
        <div className="space-y-5">
          {/* stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Students",   value: total,     icon: Users,        from: "from-blue-100",  to: "to-blue-200",  text: "text-blue-600"  },
              { label: "Active",           value: active,    icon: UserCheck,    from: "from-emerald-100",to:"to-emerald-200",text: "text-emerald-600"},
              { label: "Withdrawn",        value: withdrawn, icon: UserMinus,    from: "from-red-100",   to: "to-red-200",   text: "text-red-500"   },
              { label: "Graduated / Other",value: other,     icon: GraduationCap,from: "from-purple-100",to: "to-purple-200",text: "text-purple-600"},
            ].map(({ label, value, icon: Icon, from, to, text }) => (
              <div key={label} className="rounded-2xl border border-slate-100 shadow-sm bg-white p-5 flex items-center gap-4">
                <div className={`rounded-xl p-3 bg-gradient-to-br ${from} ${to}`}>
                  <Icon className={`w-5 h-5 ${text}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-800">{value}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* back link when drilling down */}
          {activeReport && (
            <button
              onClick={() => setActiveReport(null)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-blue-600 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to Reports
            </button>
          )}

          {/* ── Report card grid ── */}
          {!activeReport && (
            <>
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-5 py-3 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-slate-300" />
                  <span className="text-slate-200 font-semibold text-sm tracking-wide">Available Reports</span>
                </div>
                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {subReports.map(({ id, label, desc, icon: Icon, from, to, iconText, count }) => (
                    <button
                      key={id as string}
                      onClick={() => setActiveReport(id)}
                      className="rounded-xl border border-slate-100 p-4 flex items-start gap-3 hover:shadow-md hover:border-blue-200 hover:bg-blue-50/20 transition-all group text-left"
                    >
                      <div className={`rounded-xl p-2.5 bg-gradient-to-br ${from} ${to} flex-shrink-0 mt-0.5`}>
                        <Icon className={`w-4 h-4 ${iconText}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800 text-sm leading-tight">{label}</p>
                        <p className="text-xs text-slate-500 mt-1 leading-snug">{desc}</p>
                        <p className={`text-xl font-bold mt-2 ${iconText}`}>{count}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-400 transition-colors flex-shrink-0 mt-1" />
                    </button>
                  ))}
                </div>
              </div>

              {/* overview tables */}
              {isLoading ? <Skeleton className="h-64" /> : (
                <div className="grid gap-6 lg:grid-cols-2">
                  {[
                    { title: "Students by Class",  rows: byClass,  badgeCls: "bg-blue-50 text-blue-700 border-blue-100" },
                    { title: "Students by Gender", rows: byGender, badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-100" },
                  ].map(({ title, rows, badgeCls }) => (
                    <div key={title} className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                      <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-5 py-3">
                        <span className="text-slate-200 font-semibold text-sm tracking-wide">{title}</span>
                      </div>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200">
                            <th className={`${thCls} text-left px-5`}>Name</th>
                            <th className={`${thCls} text-right px-5`}>Count</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map(([name, count], i) => (
                            <tr key={name} className={rowFn(i)}>
                              <td className="px-5 py-3 font-medium text-slate-700 capitalize">{name}</td>
                              <td className="px-5 py-3 text-right">
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeCls}`}>{count}</span>
                              </td>
                            </tr>
                          ))}
                          {rows.length === 0 && (
                            <tr><td colSpan={2} className="text-center py-8 text-slate-400 text-sm">No data</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ════════════════════════════ DRILL-DOWN VIEWS ════════════════════════════ */}

          {/* ── 1. Student Strength ── */}
          {activeReport === "strength" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                showGenderFilter={false} showStatusFilter={false}
                resultCount={strengthData.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Student Strength Report</p>
                    <p className="text-blue-100 text-xs mt-0.5">Active enrollment by class &amp; gender</p>
                  </div>
                  <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">{strengthData.reduce((a,[,c])=>a+c.total,0)} Active</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["class"]  && <th className={`${thCls} text-left px-5`}>Class</th>}
                      {vc["male"]   && <th className={`${thCls} text-center px-5`}>Male</th>}
                      {vc["female"] && <th className={`${thCls} text-center px-5`}>Female</th>}
                      {vc["total"]  && <th className={`${thCls} text-right px-5`}>Total</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {strengthData.map(([cls, c], i) => (
                      <tr key={cls} className={rowFn(i)}>
                        {vc["class"]  && <td className="px-5 py-3 font-medium text-slate-800">{cls}</td>}
                        {vc["male"]   && <td className="px-5 py-3 text-center text-slate-600">{c.male}</td>}
                        {vc["female"] && <td className="px-5 py-3 text-center text-slate-600">{c.female}</td>}
                        {vc["total"]  && <td className="px-5 py-3 text-right"><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100">{c.total}</span></td>}
                      </tr>
                    ))}
                    {strengthData.length === 0 && <tr><td colSpan={4} className="text-center py-10 text-slate-400 text-sm">No active students</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 2. Admission ── */}
          {activeReport === "admission" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                resultCount={admissionList.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-emerald-600 to-teal-700 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Student Admission Report</p>
                    <p className="text-emerald-100 text-xs mt-0.5">All admitted students sorted by date</p>
                  </div>
                  <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">{admissionList.length} Students</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["adm_no"]      && <th className={`${thCls} text-left px-5`}>Adm #</th>}
                      {vc["name"]        && <th className={`${thCls} text-left px-5`}>Student</th>}
                      {vc["class"]       && <th className={`${thCls} text-left px-5`}>Class</th>}
                      {vc["gender"]      && <th className={`${thCls} text-left px-5`}>Gender</th>}
                      {vc["guardian"]    && <th className={`${thCls} text-left px-5`}>Guardian</th>}
                      {vc["phone"]       && <th className={`${thCls} text-left px-5`}>Phone</th>}
                      {vc["dob"]         && <th className={`${thCls} text-left px-5`}>Date of Birth</th>}
                      {vc["enrolled_at"] && <th className={`${thCls} text-left px-5`}>Admission Date</th>}
                      {vc["status"]      && <th className={`${thCls} text-left px-5`}>Status</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {admissionList.map((s, i) => (
                      <tr key={s.id} className={rowFn(i)}>
                        {vc["adm_no"]      && <td className="px-5 py-3 font-mono text-slate-500 text-xs">{s.admissionNo}</td>}
                        {vc["name"]        && <td className="px-5 py-3 font-medium text-slate-800">{s.firstName} {s.lastName}</td>}
                        {vc["class"]       && <td className="px-5 py-3"><ClassBadge name={s.className} /></td>}
                        {vc["gender"]      && <td className="px-5 py-3 capitalize text-slate-600">{s.gender ?? "—"}</td>}
                        {vc["guardian"]    && <td className="px-5 py-3 text-slate-600">{s.guardianName ?? "—"}</td>}
                        {vc["phone"]       && <td className="px-5 py-3 text-slate-600">{s.guardianPhone ?? "—"}</td>}
                        {vc["dob"]         && <td className="px-5 py-3 text-slate-600">{fmtDate(s.dateOfBirth)}</td>}
                        {vc["enrolled_at"] && <td className="px-5 py-3 text-slate-600">{fmtDate(s.enrolledAt)}</td>}
                        {vc["status"]      && <td className="px-5 py-3"><StatusBadge status={s.status} /></td>}
                      </tr>
                    ))}
                    {admissionList.length === 0 && <tr><td colSpan={9} className="text-center py-10 text-slate-400 text-sm">No records</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 3. Withdrawal ── */}
          {activeReport === "withdrawal" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                showStatusFilter={false}
                resultCount={withdrawalList.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-red-500 to-rose-600 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Student Withdrawal Report</p>
                    <p className="text-red-100 text-xs mt-0.5">Withdrawn students with exit dates</p>
                  </div>
                  <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">{withdrawalList.length} Withdrawn</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["adm_no"]       && <th className={`${thCls} text-left px-5`}>Adm #</th>}
                      {vc["name"]         && <th className={`${thCls} text-left px-5`}>Student</th>}
                      {vc["class"]        && <th className={`${thCls} text-left px-5`}>Class</th>}
                      {vc["gender"]       && <th className={`${thCls} text-left px-5`}>Gender</th>}
                      {vc["guardian"]     && <th className={`${thCls} text-left px-5`}>Guardian</th>}
                      {vc["phone"]        && <th className={`${thCls} text-left px-5`}>Phone</th>}
                      {vc["enrolled_at"]  && <th className={`${thCls} text-left px-5`}>Admitted</th>}
                      {vc["withdrawn_at"] && <th className={`${thCls} text-left px-5`}>Withdrawn</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {withdrawalList.map((s, i) => (
                      <tr key={s.id} className={`${i%2===0?"bg-white":"bg-slate-50/50"} hover:bg-red-50/30 transition-colors`}>
                        {vc["adm_no"]       && <td className="px-5 py-3 font-mono text-slate-500 text-xs">{s.admissionNo}</td>}
                        {vc["name"]         && <td className="px-5 py-3 font-medium text-slate-800">{s.firstName} {s.lastName}</td>}
                        {vc["class"]        && <td className="px-5 py-3"><ClassBadge name={s.className} /></td>}
                        {vc["gender"]       && <td className="px-5 py-3 capitalize text-slate-600">{s.gender ?? "—"}</td>}
                        {vc["guardian"]     && <td className="px-5 py-3 text-slate-600">{s.guardianName ?? "—"}</td>}
                        {vc["phone"]        && <td className="px-5 py-3 text-slate-600">{s.guardianPhone ?? "—"}</td>}
                        {vc["enrolled_at"]  && <td className="px-5 py-3 text-slate-600">{fmtDate(s.enrolledAt)}</td>}
                        {vc["withdrawn_at"] && <td className="px-5 py-3 font-medium text-red-600">{fmtDate(s.withdrawnAt)}</td>}
                      </tr>
                    ))}
                    {withdrawalList.length === 0 && <tr><td colSpan={8} className="text-center py-10 text-slate-400 text-sm">No withdrawn students</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 4. Admissions / Withdrawal ── */}
          {activeReport === "adm-wd" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                showGenderFilter={false} showStatusFilter={false}
                resultCount={admWdList.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-amber-500 to-orange-600 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Admissions / Withdrawal Report</p>
                    <p className="text-amber-100 text-xs mt-0.5">Combined admission &amp; withdrawal activity</p>
                  </div>
                  <div className="flex gap-2">
                    <span className="bg-emerald-500/80 text-white text-xs font-bold px-2.5 py-1 rounded-full">{admissionList.length} Admitted</span>
                    <span className="bg-red-500/80 text-white text-xs font-bold px-2.5 py-1 rounded-full">{withdrawalList.length} Withdrawn</span>
                  </div>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["type_badge"] && <th className={`${thCls} text-left px-5`}>Type</th>}
                      {vc["adm_no"]     && <th className={`${thCls} text-left px-5`}>Adm #</th>}
                      {vc["name"]       && <th className={`${thCls} text-left px-5`}>Student</th>}
                      {vc["class"]      && <th className={`${thCls} text-left px-5`}>Class</th>}
                      {vc["gender"]     && <th className={`${thCls} text-left px-5`}>Gender</th>}
                      {vc["date"]       && <th className={`${thCls} text-left px-5`}>Date</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {admWdList.map((s, i) => (
                      <tr key={`${s.id}-${s._type}`} className={rowFn(i)}>
                        {vc["type_badge"] && (
                          <td className="px-5 py-3">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              s._type === "admission"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                : "bg-red-50 text-red-600 border-red-100"
                            }`}>
                              {s._type === "admission" ? "Admitted" : "Withdrawn"}
                            </span>
                          </td>
                        )}
                        {vc["adm_no"] && <td className="px-5 py-3 font-mono text-slate-500 text-xs">{s.admissionNo}</td>}
                        {vc["name"]   && <td className="px-5 py-3 font-medium text-slate-800">{s.firstName} {s.lastName}</td>}
                        {vc["class"]  && <td className="px-5 py-3"><ClassBadge name={s.className} /></td>}
                        {vc["gender"] && <td className="px-5 py-3 capitalize text-slate-600">{s.gender ?? "—"}</td>}
                        {vc["date"]   && <td className="px-5 py-3 text-slate-600">{s._type === "admission" ? fmtDate(s.enrolledAt) : fmtDate(s.withdrawnAt)}</td>}
                      </tr>
                    ))}
                    {admWdList.length === 0 && <tr><td colSpan={6} className="text-center py-10 text-slate-400 text-sm">No records</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 5. Free Students ── */}
          {activeReport === "free" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                showStatusFilter={false}
                resultCount={freeStudents.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-teal-500 to-cyan-600 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Free Students Report</p>
                    <p className="text-teal-100 text-xs mt-0.5">Active students with no fee invoices</p>
                  </div>
                  <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">{freeStudents.length} Students</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["adm_no"]      && <th className={`${thCls} text-left px-5`}>Adm #</th>}
                      {vc["name"]        && <th className={`${thCls} text-left px-5`}>Student</th>}
                      {vc["class"]       && <th className={`${thCls} text-left px-5`}>Class</th>}
                      {vc["gender"]      && <th className={`${thCls} text-left px-5`}>Gender</th>}
                      {vc["guardian"]    && <th className={`${thCls} text-left px-5`}>Guardian</th>}
                      {vc["phone"]       && <th className={`${thCls} text-left px-5`}>Phone</th>}
                      {vc["enrolled_at"] && <th className={`${thCls} text-left px-5`}>Enrolled</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {freeStudents.map((s, i) => (
                      <tr key={s.id} className={`${i%2===0?"bg-white":"bg-slate-50/50"} hover:bg-teal-50/30 transition-colors`}>
                        {vc["adm_no"]      && <td className="px-5 py-3 font-mono text-slate-500 text-xs">{s.admissionNo}</td>}
                        {vc["name"]        && <td className="px-5 py-3 font-medium text-slate-800">{s.firstName} {s.lastName}</td>}
                        {vc["class"]       && <td className="px-5 py-3"><ClassBadge name={s.className} /></td>}
                        {vc["gender"]      && <td className="px-5 py-3 capitalize text-slate-600">{s.gender ?? "—"}</td>}
                        {vc["guardian"]    && <td className="px-5 py-3 text-slate-600">{s.guardianName ?? "—"}</td>}
                        {vc["phone"]       && <td className="px-5 py-3 text-slate-600">{s.guardianPhone ?? "—"}</td>}
                        {vc["enrolled_at"] && <td className="px-5 py-3 text-slate-600">{fmtDate(s.enrolledAt)}</td>}
                      </tr>
                    ))}
                    {freeStudents.length === 0 && <tr><td colSpan={7} className="text-center py-10 text-slate-400 text-sm">All active students have fee invoices</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 6. Discount ── */}
          {activeReport === "discount" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                showClassFilter={false} showGenderFilter={false} showStatusFilter={false}
                resultCount={filteredConcessions.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-violet-600 to-purple-700 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Student Discount Report</p>
                    <p className="text-violet-100 text-xs mt-0.5">Fee concessions granted to students</p>
                  </div>
                  <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">{filteredConcessions.length} Records</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["student"]   && <th className={`${thCls} text-left px-5`}>Student</th>}
                      {vc["invoice"]   && <th className={`${thCls} text-left px-5`}>Invoice</th>}
                      {vc["conc_type"] && <th className={`${thCls} text-left px-5`}>Type</th>}
                      {vc["amount"]    && <th className={`${thCls} text-right px-5`}>Amount</th>}
                      {vc["reason"]    && <th className={`${thCls} text-left px-5`}>Reason</th>}
                      {vc["date"]      && <th className={`${thCls} text-left px-5`}>Date</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredConcessions.map((c, i) => (
                      <tr key={c.id} className={`${i%2===0?"bg-white":"bg-slate-50/50"} hover:bg-violet-50/30 transition-colors`}>
                        {vc["student"]   && <td className="px-5 py-3 font-medium text-slate-800">{c.studentName}</td>}
                        {vc["invoice"]   && <td className="px-5 py-3 text-slate-500">{c.invoiceDescription ?? "—"}</td>}
                        {vc["conc_type"] && (
                          <td className="px-5 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                              c.type === "percent" ? "bg-violet-50 text-violet-700 border-violet-100" : "bg-blue-50 text-blue-700 border-blue-100"
                            }`}>{c.type}</span>
                          </td>
                        )}
                        {vc["amount"]    && <td className="px-5 py-3 text-right font-semibold text-slate-700">{c.type === "percent" ? `${c.amount}%` : `PKR ${Number(c.amount).toLocaleString()}`}</td>}
                        {vc["reason"]    && <td className="px-5 py-3 text-slate-500">{c.reason ?? "—"}</td>}
                        {vc["date"]      && <td className="px-5 py-3 text-slate-600">{fmtDate(c.createdAt)}</td>}
                      </tr>
                    ))}
                    {filteredConcessions.length === 0 && <tr><td colSpan={6} className="text-center py-10 text-slate-400 text-sm">No discount records</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── 7. Extra Coaching ── */}
          {activeReport === "coaching" && (
            <div className="space-y-4">
              <FilterPanel
                cols={activeCols} visibleCols={vc} onToggleCol={toggleCol}
                filterGender={filterGender} setFilterGender={setFilterGender}
                filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                filterClass={filterClass}   setFilterClass={setFilterClass}
                filterSearch={filterSearch} setFilterSearch={setFilterSearch}
                classes={classes}
                {...fpProps}
                showClassFilter={false} showGenderFilter={false} showStatusFilter={false}
                resultCount={filteredCoaching.length}
                onPrint={() => handlePrint(activeReport)}
                onDownload={() => handleDownload(activeReport)}
              />
              <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
                <div className="bg-gradient-to-r from-pink-500 to-rose-600 px-5 py-4 flex items-center justify-between">
                  <div>
                    <p className="text-white font-bold">Extra Coaching Report</p>
                    <p className="text-pink-100 text-xs mt-0.5">Students enrolled in extra coaching sessions</p>
                  </div>
                  <span className="bg-white/20 text-white text-sm font-bold px-3 py-1 rounded-full">{filteredCoaching.length} Records</span>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {vc["student"]  && <th className={`${thCls} text-left px-5`}>Student</th>}
                      {vc["subject"]  && <th className={`${thCls} text-left px-5`}>Subject</th>}
                      {vc["tutor"]    && <th className={`${thCls} text-left px-5`}>Tutor</th>}
                      {vc["schedule"] && <th className={`${thCls} text-left px-5`}>Schedule</th>}
                      {vc["date"]     && <th className={`${thCls} text-left px-5`}>Enrolled</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCoaching.map((r, i) => (
                      <tr key={r.id} className={`${i%2===0?"bg-white":"bg-slate-50/50"} hover:bg-pink-50/30 transition-colors`}>
                        {vc["student"]  && <td className="px-5 py-3 font-medium text-slate-800">{r.studentName ?? "—"}</td>}
                        {vc["subject"]  && (
                          <td className="px-5 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-pink-50 text-pink-700 border border-pink-100">{r.subject}</span>
                          </td>
                        )}
                        {vc["tutor"]    && <td className="px-5 py-3 text-slate-600">{r.tutorName ?? "—"}</td>}
                        {vc["schedule"] && <td className="px-5 py-3 text-slate-600">{r.schedule ?? "—"}</td>}
                        {vc["date"]     && <td className="px-5 py-3 text-slate-600">{fmtDate(r.createdAt)}</td>}
                      </tr>
                    ))}
                    {filteredCoaching.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-slate-400 text-sm">No extra coaching records</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════ */}
      {/*  FAMILY REPORTS TAB                                          */}
      {/* ════════════════════════════════════════════════════════════ */}
      {tab === "family" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { label: "Total Families",   value: total,                       icon: UsersRound, from:"from-teal-100",   to:"to-emerald-200", text:"text-teal-600"   },
              { label: "With Guardian Info",value: familyStats.withGuardian,   icon: UserCheck,  from:"from-emerald-100",to:"to-emerald-200", text:"text-emerald-600"},
              { label: "Missing Guardian",  value: familyStats.withoutGuardian,icon: UserMinus,  from:"from-amber-100",  to:"to-orange-200",  text:"text-amber-600"  },
            ].map(({ label, value, icon: Icon, from, to, text }) => (
              <div key={label} className="rounded-2xl border border-slate-100 shadow-sm bg-white p-5 flex items-center gap-4">
                <div className={`rounded-xl p-3 bg-gradient-to-br ${from} ${to}`}>
                  <Icon className={`w-5 h-5 ${text}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-800">{value}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                </div>
              </div>
            ))}
          </div>
          {isLoading ? <Skeleton className="h-64" /> : (
            <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
              <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-5 py-3 flex items-center justify-between">
                <span className="text-slate-200 font-semibold text-sm tracking-wide">Family Contact Directory</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => printTable("Family Contact Directory",
                      ["Student","Class","Guardian","Phone"],
                      list.map((s) => [`${s.firstName} ${s.lastName}`, s.className ?? "—", s.guardianName ?? "—", s.guardianPhone ?? "—"]),
                      { logoUrl: schoolLogo, schoolName },
                    )}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  <button
                    onClick={() => downloadCSV("family_contacts.csv",
                      ["Student","Class","Guardian","Phone"],
                      list.map((s) => [`${s.firstName} ${s.lastName}`, s.className ?? "—", s.guardianName ?? "—", s.guardianPhone ?? "—"]),
                    )}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className={`${thCls} text-left px-5`}>Student</th>
                    <th className={`${thCls} text-left px-5`}>Class</th>
                    <th className={`${thCls} text-left px-5`}>Guardian</th>
                    <th className={`${thCls} text-left px-5`}>Phone</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s, i) => (
                    <tr key={s.id} className={rowFn(i)}>
                      <td className="px-5 py-3 font-medium text-slate-800">{s.firstName} {s.lastName}</td>
                      <td className="px-5 py-3"><ClassBadge name={s.className} /></td>
                      <td className="px-5 py-3 text-slate-600">{s.guardianName ?? <span className="text-slate-300">—</span>}</td>
                      <td className="px-5 py-3 text-slate-600">{s.guardianPhone ?? <span className="text-slate-300">—</span>}</td>
                    </tr>
                  ))}
                  {list.length === 0 && <tr><td colSpan={4} className="text-center py-10 text-slate-400 text-sm">No records</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════ */}
      {/*  FORMS TAB                                                   */}
      {/* ════════════════════════════════════════════════════════════ */}
      {tab === "forms" && (
        <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
          <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-5 py-3">
            <span className="text-slate-200 font-semibold text-sm tracking-wide">Official Forms &amp; Documents</span>
          </div>
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: "Admission Form",       desc: "New student enrollment form",       icon: FileText,  color:"text-blue-600",   bg:"from-blue-100 to-blue-200"     },
              { title: "Withdrawal Form",      desc: "Student withdrawal request",        icon: FileText,  color:"text-red-500",    bg:"from-red-100 to-red-200"       },
              { title: "Transfer Certificate", desc: "School transfer document",          icon: BookOpen,  color:"text-indigo-600", bg:"from-indigo-100 to-indigo-200" },
              { title: "Character Certificate",desc: "Student conduct certificate",       icon: BookOpen,  color:"text-emerald-600",bg:"from-emerald-100 to-emerald-200"},
              { title: "Enrolment Report",     desc: "Class-wise enrollment summary",     icon: BarChart2, color:"text-violet-600", bg:"from-violet-100 to-violet-200" },
              { title: "Family Contact List",  desc: "Guardian phone & address list",     icon: UsersRound,color:"text-teal-600",   bg:"from-teal-100 to-teal-200"     },
            ].map(({ title, desc, icon: Icon, color, bg }) => (
              <div key={title} className="rounded-xl border border-slate-100 p-4 flex items-start gap-4 hover:shadow-md hover:border-slate-200 transition-all group">
                <div className={`rounded-xl p-3 bg-gradient-to-br ${bg} flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800 text-sm">{title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                </div>
                <div className="flex gap-1.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors" title="Print">
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                  <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors" title="Download">
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
