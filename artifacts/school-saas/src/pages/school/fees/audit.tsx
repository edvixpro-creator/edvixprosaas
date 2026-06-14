import { useState, useMemo } from "react";
import {
  useListFeeAuditLogs,
  getListFeeAuditLogsQueryKey,
} from "@workspace/api-client-react";
import type { FeeAuditLog } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Search, ClipboardList, Receipt, RotateCcw, Wallet, CreditCard, FileText } from "lucide-react";

const ENTITY_ICONS: Record<string, React.ReactNode> = {
  receipt: <Receipt size={13} className="text-green-600" />,
  refund: <RotateCcw size={13} className="text-orange-600" />,
  advance: <Wallet size={13} className="text-purple-600" />,
  invoice: <FileText size={13} className="text-blue-600" />,
  payment: <CreditCard size={13} className="text-teal-600" />,
};

const ACTION_COLORS: Record<string, string> = {
  create_receipt: "bg-green-100 text-green-800",
  create_refund: "bg-orange-100 text-orange-800",
  refund_approved: "bg-green-100 text-green-800",
  refund_rejected: "bg-red-100 text-red-800",
  advance_payment: "bg-purple-100 text-purple-800",
  checkout: "bg-blue-100 text-blue-800",
};

export default function FeeAuditPage() {
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data: logs = [], isLoading } = useListFeeAuditLogs(
    {
      entityType: entityType === "all" ? undefined : entityType,
      from: from || undefined,
      to: to || undefined,
    },
    { query: { queryKey: [...getListFeeAuditLogsQueryKey(), entityType, from, to] } }
  );

  const filtered = useMemo(() => {
    if (!search) return logs;
    const q = search.toLowerCase();
    return logs.filter(l =>
      l.description.toLowerCase().includes(q) ||
      (l.performedBy ?? "").toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      (l.entityId ?? "").toLowerCase().includes(q)
    );
  }, [logs, search]);

  const actionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of logs) counts[l.entityType] = (counts[l.entityType] ?? 0) + 1;
    return counts;
  }, [logs]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-slate-100"><ClipboardList size={20} className="text-slate-700" /></div>
        <div>
          <h1 className="text-xl font-bold text-gray-800">Fee Audit Log</h1>
          <p className="text-xs text-gray-500">Track all fee-related actions and changes</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { key: "receipt", label: "Receipts", color: "green" },
          { key: "refund", label: "Refunds", color: "orange" },
          { key: "advance", label: "Advances", color: "purple" },
          { key: "invoice", label: "Invoices", color: "blue" },
        ].map(({ key, label, color }) => (
          <button
            key={key}
            onClick={() => setEntityType(entityType === key ? "all" : key)}
            className={`text-left p-3 rounded-xl border transition-all ${entityType === key ? `border-${color}-400 bg-${color}-50` : "border-gray-200 bg-white hover:bg-gray-50"}`}
          >
            <div className={`text-xs font-medium uppercase tracking-wide text-${color}-700`}>{label}</div>
            <div className={`text-xl font-bold text-${color}-800 mt-0.5`}>{actionCounts[key] ?? 0}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <Input placeholder="Search action, description, user…" className="pl-8" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={entityType} onValueChange={setEntityType}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="receipt">Receipts</SelectItem>
            <SelectItem value="refund">Refunds</SelectItem>
            <SelectItem value="advance">Advances</SelectItem>
            <SelectItem value="invoice">Invoices</SelectItem>
            <SelectItem value="payment">Payments</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" className="w-36" value={from} onChange={e => setFrom(e.target.value)} />
        <Input type="date" className="w-36" value={to} onChange={e => setTo(e.target.value)} />
      </div>

      <div className="border rounded-xl overflow-hidden bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#1e3a5f]/5">
              <TableHead className="font-semibold">Type</TableHead>
              <TableHead className="font-semibold">Action</TableHead>
              <TableHead className="font-semibold">Description</TableHead>
              <TableHead className="font-semibold">Performed By</TableHead>
              <TableHead className="font-semibold">Entity ID</TableHead>
              <TableHead className="font-semibold">Date & Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-gray-400 py-10">No audit logs found</TableCell></TableRow>
            ) : filtered.map(log => (
              <TableRow key={log.id} className="hover:bg-gray-50">
                <TableCell>
                  <span className="flex items-center gap-1.5 text-sm capitalize">
                    {ENTITY_ICONS[log.entityType] ?? <FileText size={13} className="text-gray-400" />}
                    {log.entityType}
                  </span>
                </TableCell>
                <TableCell>
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] ?? "bg-gray-100 text-gray-700"}`}>
                    {log.action.replace(/_/g, " ")}
                  </span>
                </TableCell>
                <TableCell className="text-sm text-gray-700 max-w-[260px]">{log.description}</TableCell>
                <TableCell className="text-sm text-gray-600">{log.performedBy || "System"}</TableCell>
                <TableCell>
                  {log.entityId && (
                    <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">
                      {log.entityId.slice(0, 8)}…
                    </code>
                  )}
                </TableCell>
                <TableCell className="text-gray-500 text-xs whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString("en-GB", {
                    day: "2-digit", month: "short", year: "numeric",
                    hour: "2-digit", minute: "2-digit",
                  })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {filtered.length > 0 && (
        <div className="text-right text-sm text-gray-400">{filtered.length} record{filtered.length !== 1 ? "s" : ""}</div>
      )}
    </div>
  );
}
