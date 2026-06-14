import { useState, useMemo } from "react";
import { useListFeeInvoices } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Receipt, TrendingUp, CreditCard, AlertCircle } from "lucide-react";

function fmtNum(n: number) {
  return Math.round(n).toLocaleString("en-PK");
}

function fmtDate(dateStr?: string | null) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

function makeRef(id: string, month?: string | null): string {
  // Build a ref number from month (YYMM) + last 6 of id
  if (month) {
    const ym = month.replace("-", "").slice(2); // e.g. "2604"
    return ym + id.replace(/-/g, "").slice(0, 6).toUpperCase();
  }
  return id.replace(/-/g, "").slice(0, 10).toUpperCase();
}

function buildTitle(
  inv: { description?: string | null; month?: string | null; feeHeadName?: string | null; id: string },
  studentName: string,
  admissionNo: string,
): string {
  let head = "";
  if (inv.month) {
    const d = new Date(inv.month + "-01");
    if (!isNaN(d.getTime())) {
      const mon = d.toLocaleString("en", { month: "long" });
      head = `Fee (${mon} - ${d.getFullYear()})`;
    }
  }
  if (!head) head = inv.feeHeadName || inv.description || "Fee Challan";
  const ref = makeRef(inv.id, inv.month);
  return `${head}(${studentName}, CN: ${admissionNo}, Ref:${ref})`;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  paid:    { label: "Full Received",      cls: "bg-green-600  hover:bg-green-600  text-white" },
  partial: { label: "Partially Received", cls: "bg-blue-600   hover:bg-blue-600   text-white" },
  unpaid:  { label: "Not Received",       cls: "bg-orange-500 hover:bg-orange-500 text-white" },
  overdue: { label: "Not Received",       cls: "bg-orange-500 hover:bg-orange-500 text-white" },
};

export default function FeeHistoryTab({
  studentId,
  studentName,
  admissionNo,
}: {
  studentId: string;
  studentName: string;
  admissionNo: string;
}) {
  const [search, setSearch] = useState("");
  const [query,  setQuery]  = useState("");

  const { data: allInvoices = [], isLoading } = useListFeeInvoices({});

  const invoices = useMemo(() =>
    [...allInvoices.filter((i) => i.studentId === studentId)]
      .sort((a, b) => {
        const da = a.month ?? a.dueDate ?? "";
        const db = b.month ?? b.dueDate ?? "";
        return db.localeCompare(da);
      }),
    [allInvoices, studentId],
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return invoices;
    const q = query.toLowerCase();
    return invoices.filter((i) =>
      buildTitle(i, studentName, admissionNo).toLowerCase().includes(q)
    );
  }, [invoices, query, studentName, admissionNo]);

  // KPI stats
  const totalAmount   = invoices.reduce((s, i) => s + i.amount, 0);
  const totalReceived = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
  const totalBalance  = Math.max(0, totalAmount - totalReceived);
  const paidCount     = invoices.filter((i) => i.status === "paid").length;

  if (isLoading) return (
    <div className="space-y-3 mt-4">
      {[1,2,3,4].map(i => <Skeleton key={i} className="h-12 rounded-xl"/>)}
    </div>
  );

  return (
    <div className="space-y-4 mt-2">

      {/* ── Header ── */}
      <div>
        <h2 className="text-sm font-bold text-slate-800 tracking-tight">Fee Payment History</h2>
        <p className="text-xs text-slate-500 mt-0.5">{invoices.length} challan{invoices.length !== 1 ? "s" : ""} on record</p>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Total Billed",  val: `Rs. ${fmtNum(totalAmount)}`,   icon: Receipt,      color: "text-slate-600",    bg: "bg-slate-50",   ring: "ring-slate-100"   },
          { label: "Total Received",val: `Rs. ${fmtNum(totalReceived)}`, icon: CreditCard,   color: "text-emerald-600",  bg: "bg-emerald-50", ring: "ring-emerald-100" },
          { label: "Balance Due",   val: `Rs. ${fmtNum(totalBalance)}`,  icon: AlertCircle,  color: totalBalance > 0 ? "text-rose-600" : "text-emerald-600", bg: totalBalance > 0 ? "bg-rose-50" : "bg-emerald-50", ring: totalBalance > 0 ? "ring-rose-100" : "ring-emerald-100" },
          { label: "Paid Challans", val: `${paidCount} / ${invoices.length}`, icon: TrendingUp, color: "text-blue-600",  bg: "bg-blue-50",    ring: "ring-blue-100"    },
        ].map((k) => (
          <div key={k.label} className={`${k.bg} ring-1 ${k.ring} rounded-2xl p-3 space-y-2`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{k.label}</span>
              <k.icon size={13} className={k.color}/>
            </div>
            <p className={`text-sm font-black ${k.color} leading-none`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* ── Search ── */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <Input
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setQuery(search)}
            className="pl-9 h-9 text-sm rounded-xl border-slate-200 bg-white focus-visible:ring-indigo-300"
          />
        </div>
        <Button
          onClick={() => setQuery(search)}
          className="h-9 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold gap-1.5"
        >
          <Search size={13}/>
          Search
        </Button>
        {query && (
          <Button
            variant="outline"
            onClick={() => { setQuery(""); setSearch(""); }}
            className="h-9 px-4 rounded-xl text-sm"
          >
            Clear
          </Button>
        )}
      </div>

      {/* ── Table ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[40px_1fr_140px_120px_110px] bg-[#1e3a5f] text-white text-[11px] font-semibold uppercase tracking-wider">
          <div className="px-4 py-3 text-center">Sr.</div>
          <div className="px-4 py-3">Title</div>
          <div className="px-4 py-3 text-right">Amount Received</div>
          <div className="px-4 py-3 text-center">Status</div>
          <div className="px-4 py-3">Date</div>
        </div>

        {/* Rows */}
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-slate-400 text-sm">
            {query ? `No results for "${query}"` : "No fee records found."}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {filtered.map((inv, i) => {
              const cfg     = STATUS_META[inv.status] ?? STATUS_META.unpaid;
              const dateStr = inv.month
                ? fmtDate(inv.month + "-01")
                : fmtDate(inv.dueDate);
              const title = buildTitle(inv, studentName, admissionNo);
              return (
                <div
                  key={inv.id}
                  className={`grid grid-cols-[40px_1fr_140px_120px_110px] items-center hover:bg-slate-50/60 transition-colors ${
                    i % 2 === 1 ? "bg-slate-50/30" : ""
                  }`}
                >
                  <div className="px-4 py-3 text-xs text-slate-400 font-medium text-center">{i + 1}</div>
                  <div className="px-4 py-3 text-sm text-slate-700">{title}</div>
                  <div className="px-4 py-3 text-sm font-semibold text-slate-800 text-right tabular-nums">
                    {fmtNum(inv.amountPaid ?? 0)}
                  </div>
                  <div className="px-4 py-3 text-center">
                    <Badge className={`text-[10px] px-2 py-0.5 rounded-md ${cfg.cls}`}>
                      {cfg.label}
                    </Badge>
                  </div>
                  <div className="px-4 py-3 text-xs text-slate-600 font-medium">{dateStr}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer count */}
        {filtered.length > 0 && (
          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/40 flex items-center justify-between text-[11px] text-slate-400">
            <span>Showing {filtered.length} of {invoices.length} records</span>
            <span className="font-semibold text-slate-600">
              Total received: <span className="text-emerald-600">Rs. {fmtNum(filtered.reduce((s,i) => s + (i.amountPaid ?? 0), 0))}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
