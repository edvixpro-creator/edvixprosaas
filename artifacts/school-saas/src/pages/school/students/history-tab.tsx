import { useState, useMemo, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Clock, User, BookOpen, CreditCard, ClipboardCheck, Settings, Tag, X, Filter } from "lucide-react";

type HistoryRecord = {
  id: string;
  description: string;
  category: string;
  createdAt: string;
};

const CATEGORIES = ["enrollment", "fee", "attendance", "academic", "profile", "general"] as const;

const CATEGORY_META: Record<string, {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string; bg: string; ring: string; label: string;
}> = {
  enrollment: { icon: User,           color: "text-blue-600",   bg: "bg-blue-50",   ring: "ring-blue-200",   label: "Enrollment"  },
  fee:        { icon: CreditCard,     color: "text-green-600",  bg: "bg-green-50",  ring: "ring-green-200",  label: "Fee"         },
  attendance: { icon: ClipboardCheck, color: "text-cyan-600",   bg: "bg-cyan-50",   ring: "ring-cyan-200",   label: "Attendance"  },
  academic:   { icon: BookOpen,       color: "text-violet-600", bg: "bg-violet-50", ring: "ring-violet-200", label: "Academic"    },
  profile:    { icon: Settings,       color: "text-orange-600", bg: "bg-orange-50", ring: "ring-orange-200", label: "Profile"     },
  general:    { icon: Tag,            color: "text-slate-500",  bg: "bg-slate-50",  ring: "ring-slate-200",  label: "General"     },
};

function fmt(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
function fmtTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
function toDateStr(isoStr: string) { return isoStr.slice(0, 10); }

export default function HistoryTab({ studentId }: { studentId: string }) {
  const [records, setRecords]     = useState<HistoryRecord[]>([]);
  const [loading, setLoading]     = useState(true);
  const [input,   setInput]       = useState("");
  const [search,  setSearch]      = useState("");
  const [category, setCategory]   = useState<string>("all");
  const [fromDate, setFromDate]   = useState("");
  const [toDate,   setToDate]     = useState("");

  useEffect(() => {
    setLoading(true);
    fetch(`/api/students/${studentId}/history`)
      .then((r) => r.ok ? r.json() : [])
      .then((data) => { setRecords(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [studentId]);

  const filtered = useMemo(() => {
    let result = records;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((r) =>
        r.description.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
      );
    }
    if (category !== "all") {
      result = result.filter((r) => r.category === category);
    }
    if (fromDate) {
      result = result.filter((r) => toDateStr(r.createdAt) >= fromDate);
    }
    if (toDate) {
      result = result.filter((r) => toDateStr(r.createdAt) <= toDate);
    }
    return result;
  }, [records, search, category, fromDate, toDate]);

  // Count per category for badge numbers
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: records.length };
    for (const r of records) {
      map[r.category] = (map[r.category] ?? 0) + 1;
    }
    return map;
  }, [records]);

  const hasActiveFilters = search || category !== "all" || fromDate || toDate;

  function clearAll() {
    setSearch(""); setInput(""); setCategory("all"); setFromDate(""); setToDate("");
  }

  if (loading) return (
    <div className="space-y-3 mt-4">
      {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-14 rounded-xl"/>)}
    </div>
  );

  return (
    <div className="space-y-4 mt-2">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-800 tracking-tight">Profile History</h2>
          <p className="text-xs text-slate-500 mt-0.5">{records.length} event{records.length !== 1 ? "s" : ""} recorded</p>
        </div>
        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearAll}
            className="h-8 px-3 rounded-xl text-xs gap-1.5 text-slate-500 hover:text-rose-600 hover:border-rose-200"
          >
            <X size={11} /> Clear all filters
          </Button>
        )}
      </div>

      {/* ── Search + date range ── */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setSearch(input)}
            placeholder="Search history…"
            className="pl-9 h-9 text-sm rounded-xl border-slate-200 bg-white focus-visible:ring-indigo-300"
          />
        </div>

        {/* From date */}
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 h-9">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">From</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="text-xs text-slate-700 bg-transparent outline-none w-[120px]"
          />
        </div>

        {/* To date */}
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 h-9">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">To</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="text-xs text-slate-700 bg-transparent outline-none w-[120px]"
          />
        </div>

        <Button
          onClick={() => setSearch(input)}
          className="h-9 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold gap-1.5"
        >
          <Search size={13} /> Search
        </Button>
      </div>

      {/* ── Category filter pills ── */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
          <Filter size={11} /> Filter:
        </div>

        {/* All pill */}
        <button
          onClick={() => setCategory("all")}
          className={`flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all ${
            category === "all"
              ? "bg-slate-800 text-white border-slate-800 shadow-sm"
              : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
          }`}
        >
          All
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
            category === "all" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
          }`}>
            {counts.all ?? 0}
          </span>
        </button>

        {CATEGORIES.map((cat) => {
          const meta = CATEGORY_META[cat];
          const Icon = meta.icon;
          const active = category === cat;
          return (
            <button
              key={cat}
              onClick={() => setCategory(active ? "all" : cat)}
              className={`flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all ${
                active
                  ? `${meta.bg} ${meta.color} ${meta.ring} ring-1 border-transparent shadow-sm`
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
              }`}
            >
              <Icon size={11} className={active ? meta.color : "text-slate-400"} />
              {meta.label}
              {(counts[cat] ?? 0) > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  active ? `${meta.bg} ${meta.color}` : "bg-slate-100 text-slate-500"
                }`}>
                  {counts[cat]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Table ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="grid grid-cols-[40px_1fr_140px_110px] bg-[#1e3a5f] text-white text-[11px] font-semibold uppercase tracking-wider">
          <div className="px-4 py-3 text-center">Sr.</div>
          <div className="px-4 py-3">Description</div>
          <div className="px-4 py-3">Category</div>
          <div className="px-4 py-3">Date</div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-slate-400 text-sm">
              {hasActiveFilters ? "No records match the current filters." : "No history recorded yet."}
            </p>
            {hasActiveFilters && (
              <button onClick={clearAll} className="mt-2 text-xs text-indigo-500 hover:underline">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {filtered.map((r, i) => {
              const meta = CATEGORY_META[r.category] ?? CATEGORY_META.general;
              const Icon = meta.icon;
              return (
                <div
                  key={r.id}
                  className="grid grid-cols-[40px_1fr_140px_110px] items-center hover:bg-slate-50/70 transition-colors"
                >
                  <div className="px-4 py-3 text-center text-xs text-slate-400 font-medium">{i + 1}</div>

                  <div className="px-4 py-3 flex items-start gap-3">
                    <div className={`mt-0.5 w-7 h-7 rounded-lg ${meta.bg} flex items-center justify-center shrink-0`}>
                      <Icon size={13} className={meta.color} />
                    </div>
                    <span className="text-sm text-slate-700 leading-snug">{r.description}</span>
                  </div>

                  <div className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${meta.bg} ${meta.color}`}>
                      <Icon size={9} />
                      {meta.label}
                    </span>
                  </div>

                  <div className="px-4 py-3">
                    <p className="text-xs font-semibold text-slate-700">{fmt(r.createdAt)}</p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock size={9} /> {fmtTime(r.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filtered.length > 0 && (
          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/40 text-[11px] text-slate-400 flex justify-between">
            <span>Showing <span className="font-semibold text-slate-600">{filtered.length}</span> of {records.length} events</span>
            {hasActiveFilters && (
              <button onClick={clearAll} className="text-indigo-500 hover:underline">Clear filters</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
