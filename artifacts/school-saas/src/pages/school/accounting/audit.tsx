import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { History, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) => "PKR " + n.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const statusColor = (s: string) =>
  s === "posted" ? "bg-green-100 text-green-700" :
  s === "draft"  ? "bg-yellow-100 text-yellow-700" :
                   "bg-gray-100 text-gray-400 line-through";

const VOUCHER_TYPES = ["ALL","JV","PV","RV","CPV","CRV","BPV","BRV"];
const VOUCHER_TYPE_LABELS: Record<string, string> = {
  JV: "Journal Voucher", PV: "Payment Voucher", RV: "Receipt Voucher",
  CPV: "Cash Payment", CRV: "Cash Receipt", BPV: "Bank Payment", BRV: "Bank Receipt",
};

export default function AuditPage() {
  const { toast } = useToast();
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => { load(); }, [typeFilter, statusFilter, fromDate, toDate]);

  async function load() {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      if (statusFilter !== "ALL") p.set("status", statusFilter);
      if (fromDate) p.set("from", fromDate);
      if (toDate) p.set("to", toDate);
      const res = await fetch(`/api/vouchers?${p}`);
      setVouchers(await res.json());
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function viewDetail(id: string) {
    setDetailLoading(true); setDetail({});
    try {
      const res = await fetch(`/api/vouchers/${id}`);
      setDetail(await res.json());
    } catch { toast({ title: "Failed to load detail", variant: "destructive" }); }
    finally { setDetailLoading(false); }
  }

  function printVoucher() {
    if (!detail) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Voucher ${detail.voucherNo}</title>
      <style>body{font-family:Arial,sans-serif;padding:30px;max-width:700px;margin:auto}
      h2{color:#1e3a5f}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;font-size:13px}
      th{background:#1e3a5f;color:white}.total{font-weight:bold;background:#f8f9fa}</style></head><body>
      <h2>${VOUCHER_TYPE_LABELS[detail.type] || detail.type}</h2>
      <table><tr><td><strong>Voucher No:</strong> ${detail.voucherNo}</td><td><strong>Date:</strong> ${detail.voucherDate}</td></tr>
      <tr><td><strong>Status:</strong> ${detail.status}</td><td><strong>Reference:</strong> ${detail.reference || "—"}</td></tr>
      <tr><td colspan="2"><strong>Narration:</strong> ${detail.narration || "—"}</td></tr></table><br/>
      <table><tr><th>Account</th><th>Description</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th></tr>
      ${(detail.lines || []).map((l: any) => `<tr><td>${l.account ? `${l.account.code} – ${l.account.name}` : l.accountId}</td><td>${l.narration || ""}</td><td style="text-align:right">${l.debit > 0 ? "PKR " + l.debit.toLocaleString() : ""}</td><td style="text-align:right">${l.credit > 0 ? "PKR " + l.credit.toLocaleString() : ""}</td></tr>`).join("")}
      <tr class="total"><td colspan="2">Total</td><td style="text-align:right">PKR ${detail.totalDebit?.toLocaleString()}</td><td style="text-align:right">PKR ${detail.totalCredit?.toLocaleString()}</td></tr></table>
      </body></html>`);
    w.document.close(); w.print();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1e3a5f] flex items-center gap-2"><History size={20} />Audit Trail</h2>
          <p className="text-sm text-muted-foreground">Complete transaction log — all vouchers</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>{VOUCHER_TYPES.map((t) => <SelectItem key={t} value={t}>{t === "ALL" ? "All Types" : `${t} – ${VOUCHER_TYPE_LABELS[t] || ""}`}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-32 h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            {["ALL","draft","posted","void"].map((s) => <SelectItem key={s} value={s}>{s === "ALL" ? "All Status" : s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input type="date" className="h-8 text-sm w-36" value={fromDate} onChange={(e) => setFromDate(e.target.value)} placeholder="From" />
        <Input type="date" className="h-8 text-sm w-36" value={toDate} onChange={(e) => setToDate(e.target.value)} placeholder="To" />
        <Button size="sm" variant="outline" onClick={() => { setFromDate(""); setToDate(""); setTypeFilter("ALL"); setStatusFilter("ALL"); }}>Clear</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : vouchers.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No vouchers found for selected filters.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {["Voucher No","Date","Type","Narration","Reference","Debit","Credit","Status",""].map((h) => (
                    <TableHead key={h} className="bg-[#1e3a5f] text-white text-xs">{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {vouchers.map((v) => (
                  <TableRow key={v.id} className="hover:bg-gray-50">
                    <TableCell className="font-mono text-xs font-semibold text-[#1e3a5f]">{v.voucherNo}</TableCell>
                    <TableCell className="text-xs">{v.voucherDate}</TableCell>
                    <TableCell><Badge className="text-[10px] bg-blue-100 text-blue-700">{v.type}</Badge></TableCell>
                    <TableCell className="text-xs max-w-32 truncate">{v.narration || <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{v.reference || "—"}</TableCell>
                    <TableCell className="text-xs font-semibold text-right">{fmt(v.totalDebit)}</TableCell>
                    <TableCell className="text-xs font-semibold text-right">{fmt(v.totalCredit)}</TableCell>
                    <TableCell><Badge className={`text-[10px] ${statusColor(v.status)}`}>{v.status}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => viewDetail(v.id)}><Eye size={12} /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{VOUCHER_TYPE_LABELS[detail?.type] || detail?.type} — {detail?.voucherNo}</span>
              <Button size="sm" variant="outline" onClick={printVoucher}>Print</Button>
            </DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : detail?.lines ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Date:</span> <strong>{detail.voucherDate}</strong></div>
                <div><span className="text-muted-foreground">Status:</span> <Badge className={`text-[10px] ${statusColor(detail.status)}`}>{detail.status}</Badge></div>
                <div><span className="text-muted-foreground">Reference:</span> {detail.reference || "—"}</div>
                <div><span className="text-muted-foreground">Auto-generated:</span> {detail.isAutoGenerated ? "Yes" : "No"}</div>
                {detail.narration && <div className="col-span-2"><span className="text-muted-foreground">Narration:</span> {detail.narration}</div>}
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs">Account</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs">Description</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Debit</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Credit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.lines.map((l: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs">{l.account ? `${l.account.code} – ${l.account.name}` : l.accountId}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.narration || "—"}</TableCell>
                      <TableCell className="text-xs text-right font-semibold">{l.debit > 0 ? fmt(l.debit) : "—"}</TableCell>
                      <TableCell className="text-xs text-right font-semibold">{l.credit > 0 ? fmt(l.credit) : "—"}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-gray-50 font-bold">
                    <TableCell className="text-xs" colSpan={2}>Total</TableCell>
                    <TableCell className="text-xs text-right">{fmt(detail.totalDebit)}</TableCell>
                    <TableCell className="text-xs text-right">{fmt(detail.totalCredit)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
