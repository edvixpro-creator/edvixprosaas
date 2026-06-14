import { useState, useMemo } from "react";
import { useListFeeInvoices, useListFeeConcessions } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Search } from "lucide-react";

function formatTableDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day  = String(d.getDate()).padStart(2, "0");
  const mon  = d.toLocaleString("en", { month: "short" });
  const yr   = d.getFullYear();
  return `${day}-${mon}-${yr}`;
}

function buildTitle(inv: { description?: string | null; month?: string | null; feeHeadName?: string | null }): string {
  if (inv.month) {
    const d = new Date(inv.month + "-01");
    if (!isNaN(d.getTime())) {
      const monthName = d.toLocaleString("en", { month: "long" });
      return `Fee Challan (${monthName} - ${d.getFullYear()})`;
    }
  }
  return inv.feeHeadName || inv.description || "Fee Challan";
}

function fmtNum(n: number): string {
  return Math.round(n).toLocaleString("en-PK");
}

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  paid:    { label: "Full Received",      className: "bg-green-600 hover:bg-green-600 text-white" },
  partial: { label: "Partially Received", className: "bg-blue-600 hover:bg-blue-600 text-white" },
  unpaid:  { label: "Not Received",       className: "bg-orange-500 hover:bg-orange-500 text-white" },
  overdue: { label: "Not Received",       className: "bg-orange-500 hover:bg-orange-500 text-white" },
};

function SummaryStrip({
  label, total, received, adjusted, balance,
}: { label: string; total: number; received: number; adjusted: number; balance: number }) {
  return (
    <div className="grid grid-cols-4 text-xs border-b last:border-b-0">
      <div className="px-3 py-2 border-r font-medium text-gray-700">
        {label}:<span className="font-bold ml-1">{fmtNum(total)}</span>
      </div>
      <div className="px-3 py-2 border-r font-medium text-green-700">
        Received:<span className="font-bold ml-1">{fmtNum(received)}</span>
      </div>
      <div className="px-3 py-2 border-r font-medium text-blue-700">
        Adjusted:<span className="font-bold ml-1">{fmtNum(adjusted)}</span>
      </div>
      <div className="px-3 py-2 font-medium text-red-700">
        Balance:<span className="font-bold ml-1">{fmtNum(balance)}</span>
      </div>
    </div>
  );
}

export default function AccountsTab({ studentId }: { studentId: string }) {
  const [search, setSearch]   = useState("");
  const [query,  setQuery]    = useState("");

  const { data: allInvoices    = [], isLoading } = useListFeeInvoices({});
  const { data: allConcessions = [] }             = useListFeeConcessions({});

  const invoices = useMemo(
    () => [...allInvoices.filter((i) => i.studentId === studentId)]
            .sort((a, b) => {
              const ma = a.month ?? a.dueDate ?? "";
              const mb = b.month ?? b.dueDate ?? "";
              return mb.localeCompare(ma);
            }),
    [allInvoices, studentId],
  );
  const concessions = useMemo(
    () => allConcessions.filter((c) => c.studentId === studentId),
    [allConcessions, studentId],
  );

  const currentYear = String(new Date().getFullYear());
  const sessionInvoices = useMemo(
    () => invoices.filter((i) => i.month?.startsWith(currentYear) || (!i.month && i.dueDate?.startsWith(currentYear))),
    [invoices, currentYear],
  );

  function calcSummary(list: typeof invoices) {
    const total    = list.reduce((s, i) => s + i.amount, 0);
    const received = list.reduce((s, i) => s + i.amountPaid, 0);
    const adjInv   = list.reduce((s, i) => s + (i.concessionAmount ?? 0), 0);
    const adjConc  = list === invoices ? concessions.reduce((s, c) => s + c.amount, 0) : 0;
    const adjusted = adjInv + adjConc;
    const balance  = Math.max(0, total - received - adjusted);
    return { total, received, adjusted, balance };
  }

  const sessionSummary = calcSummary(sessionInvoices);
  const allTimeSummary = calcSummary(invoices);

  const filtered = useMemo(() => {
    if (!query) return invoices;
    const q = query.toLowerCase();
    return invoices.filter((i) => buildTitle(i).toLowerCase().includes(q));
  }, [invoices, query]);

  if (isLoading) {
    return (
      <div className="space-y-3 mt-4">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 rounded" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4 mt-2">
      <h2 className="text-sm font-bold text-gray-800">Student Accounts</h2>

      {/* Search bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setQuery(search)}
            className="pl-8 text-sm h-9"
          />
        </div>
        <Button
          size="sm"
          className="bg-green-600 hover:bg-green-700 text-white gap-1.5 h-9 px-4"
          onClick={() => setQuery(search)}
        >
          <Search size={13} />
          Search
        </Button>
      </div>

      {/* Summary strips */}
      <div className="border rounded overflow-hidden">
        <SummaryStrip
          label={`Total Fee(Session: ${currentYear})`}
          {...sessionSummary}
        />
        <SummaryStrip
          label="Total Fee(Since joining)"
          {...allTimeSummary}
        />
      </div>

      {/* Fee challan table */}
      <div className="border rounded overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
              <TableHead className="text-white font-semibold text-xs w-14 py-2.5">Sr.</TableHead>
              <TableHead className="text-white font-semibold text-xs py-2.5">Title</TableHead>
              <TableHead className="text-white font-semibold text-xs py-2.5">Amount</TableHead>
              <TableHead className="text-white font-semibold text-xs py-2.5">Status</TableHead>
              <TableHead className="text-white font-semibold text-xs py-2.5">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-10">
                  No fee records found
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((inv, idx) => {
                const cfg     = STATUS_CONFIG[inv.status] ?? STATUS_CONFIG.unpaid;
                const dateStr = inv.month
                  ? formatTableDate(inv.month + "-01")
                  : formatTableDate(inv.dueDate);
                return (
                  <TableRow key={inv.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50/60"}>
                    <TableCell className="text-xs py-2">{idx + 1}</TableCell>
                    <TableCell className="text-xs py-2 font-medium">{buildTitle(inv)}</TableCell>
                    <TableCell className="text-xs py-2">{fmtNum(inv.amount)}</TableCell>
                    <TableCell className="text-xs py-2">
                      <Badge className={`text-[10px] px-2 py-0.5 rounded ${cfg.className}`}>
                        {cfg.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs py-2 text-gray-600">{dateStr}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
