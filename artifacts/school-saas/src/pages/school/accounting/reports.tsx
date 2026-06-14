import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Printer, RefreshCw, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const fmt = (n: number) =>
  "PKR " + Math.abs(n).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const REPORT_TABS = [
  { id: "trial-balance",   label: "Trial Balance"   },
  { id: "general-ledger",  label: "General Ledger"  },
  { id: "profit-loss",     label: "Profit & Loss"   },
  { id: "balance-sheet",   label: "Balance Sheet"   },
  { id: "cash-flow",       label: "Cash Flow"       },
];

const TYPE_COLOR: Record<string, string> = {
  ASSET: "text-blue-700", LIABILITY: "text-red-600",
  EQUITY: "text-purple-700", INCOME: "text-green-700", EXPENSE: "text-orange-600",
};

const REPORT_TITLE: Record<string, string> = {
  "trial-balance":  "Trial Balance",
  "general-ledger": "General Ledger",
  "profit-loss":    "Profit & Loss Statement",
  "balance-sheet":  "Balance Sheet",
  "cash-flow":      "Cash Flow Statement",
};

interface SchoolInfo {
  name: string;
  phone: string | null;
  logoUrl: string | null;
}

export default function ReportsPage({ initialTab = "trial-balance" }: { initialTab?: string }) {
  const { toast } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [fromDate, setFromDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().slice(0, 10));
  const [glAccountId, setGlAccountId] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);
  const [school, setSchool] = useState<SchoolInfo | null>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((me) => {
        if (me.activeSchoolName) {
          setSchool({
            name: me.activeSchoolName,
            phone: me.activeSchoolPhone ?? null,
            logoUrl: me.activeSchoolLogoUrl ?? null,
          });
        }
      })
      .catch(() => {});
  }, []);

  async function loadAccounts() {
    if (accounts.length > 0) return;
    try { const res = await fetch("/api/accounts"); setAccounts(await res.json()); } catch {}
  }

  async function run() {
    setLoading(true); setData(null); setAiSummary("");
    try {
      let url = "";
      const p = new URLSearchParams();
      if (tab === "trial-balance") { url = "/api/accounting/trial-balance"; p.set("from", fromDate); p.set("to", toDate); }
      else if (tab === "general-ledger") {
        if (!glAccountId) { toast({ title: "Select an account", variant: "destructive" }); setLoading(false); return; }
        url = "/api/accounting/general-ledger"; p.set("accountId", glAccountId); p.set("from", fromDate); p.set("to", toDate);
      }
      else if (tab === "profit-loss") { url = "/api/accounting/profit-loss"; p.set("from", fromDate); p.set("to", toDate); }
      else if (tab === "balance-sheet") { url = "/api/accounting/balance-sheet"; p.set("asOf", asOfDate); }
      else if (tab === "cash-flow") { url = "/api/accounting/cash-flow"; p.set("from", fromDate); p.set("to", toDate); }
      const res = await fetch(`${url}?${p}`);
      if (!res.ok) { const j = await res.json(); toast({ title: j.error || "Failed", variant: "destructive" }); return; }
      setData(await res.json());
    } catch { toast({ title: "Failed to load report", variant: "destructive" }); }
    finally { setLoading(false); }
  }

  async function generateAISummary() {
    if (!data) return;
    setLoadingAI(true); setAiSummary("");
    await new Promise((r) => setTimeout(r, 1000));
    let summary = "";
    if (tab === "profit-loss") {
      const margin = data.totalIncome > 0 ? ((data.netProfit / data.totalIncome) * 100).toFixed(1) : "0";
      summary = data.netProfit >= 0
        ? `Profit & Loss Analysis: The institution recorded a net surplus of ${fmt(data.netProfit)} (${margin}% margin) from ${data.from} to ${data.to}. Total income of ${fmt(data.totalIncome)} against expenses of ${fmt(data.totalExpense)} indicates healthy financial management. Key recommendation: maintain expense controls while exploring additional income streams.`
        : `Profit & Loss Analysis: A deficit of ${fmt(Math.abs(data.netProfit))} was recorded from ${data.from} to ${data.to}. Expenses (${fmt(data.totalExpense)}) exceeded income (${fmt(data.totalIncome)}) by ${(Math.abs(data.netProfit / data.totalIncome) * 100).toFixed(1)}%. Immediate cost-reduction measures and fee revision should be considered.`;
    } else if (tab === "balance-sheet") {
      const ratio = data.totalLiabilities > 0 ? (data.totalAssets / data.totalLiabilities).toFixed(2) : "N/A";
      summary = `Balance Sheet Analysis: Total assets stand at ${fmt(data.totalAssets)} as of ${data.asOf}. Current debt-to-asset ratio is ${ratio}x. ${data.ytdProfit >= 0 ? `YTD profit of ${fmt(data.ytdProfit)} is being added to equity.` : `YTD deficit of ${fmt(Math.abs(data.ytdProfit))} is reducing equity.`} Net equity position: ${fmt(data.totalEquity)}.`;
    } else if (tab === "cash-flow") {
      summary = `Cash Flow Analysis (${data.from} to ${data.to}): Net cash flow is ${data.netCashFlow >= 0 ? "positive" : "negative"} at ${fmt(data.netCashFlow)}. Inflows: ${fmt(data.totalInflows)}, Outflows: ${fmt(data.totalOutflows)}. Closing balance: ${fmt(data.closingBalance)}. ${data.netCashFlow >= 0 ? "Liquidity position appears stable." : "Cash reserves are declining — review payment scheduling."}`;
    } else {
      summary = "AI summary is available for Profit & Loss, Balance Sheet, and Cash Flow reports.";
    }
    setAiSummary(summary);
    setLoadingAI(false);
  }

  function printReport() {
    window.print();
  }

  const printedAt = new Date().toLocaleDateString("en-PK", { year: "numeric", month: "long", day: "numeric" });

  return (
    <>
      {/* ── Print-only global styles ── */}
      <style>{`
        @page {
          margin: 0mm 14mm 0mm 14mm;
        }
        @media print {
          html, body { height: auto !important; overflow: visible !important; }
          body * { visibility: hidden !important; }
          #accounting-print-area,
          #accounting-print-area * { visibility: visible !important; }
          #accounting-print-area {
            position: absolute !important;
            top: 0 !important; left: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            background: white !important;
          }
          .print-letterhead { display: flex !important; }
          .no-print { display: none !important; }
        }
        @media screen {
          .print-letterhead { display: none; }
        }
      `}</style>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1e3a5f]">Financial Reports</h2>
            <p className="text-sm text-muted-foreground">Trial Balance, General Ledger, P&amp;L, Balance Sheet, Cash Flow</p>
          </div>
          <div className="flex gap-2 no-print">
            {data && <Button variant="outline" size="sm" onClick={printReport}><Printer size={13} className="mr-1" />Print</Button>}
          </div>
        </div>

        {/* Tab selector */}
        <div className="flex gap-1 flex-wrap border-b pb-2 no-print">
          {REPORT_TABS.map((t) => (
            <button key={t.id} onClick={() => { setTab(t.id); setData(null); setAiSummary(""); }}
              className={`px-3 py-1.5 text-sm rounded-t font-medium transition-colors ${tab === t.id ? "bg-[#1e3a5f] text-white" : "text-muted-foreground hover:text-[#1e3a5f]"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <Card className="border-dashed no-print">
          <CardContent className="p-4">
            <div className="flex gap-3 flex-wrap items-end">
              {tab === "balance-sheet" ? (
                <div className="space-y-1">
                  <Label className="text-xs">As of Date</Label>
                  <Input type="date" className="h-8 text-sm w-40" value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)} />
                </div>
              ) : (
                <>
                  <div className="space-y-1"><Label className="text-xs">From</Label><Input type="date" className="h-8 text-sm w-36" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></div>
                  <div className="space-y-1"><Label className="text-xs">To</Label><Input type="date" className="h-8 text-sm w-36" value={toDate} onChange={(e) => setToDate(e.target.value)} /></div>
                </>
              )}
              {tab === "general-ledger" && (
                <div className="space-y-1 flex-1 min-w-48">
                  <Label className="text-xs">Account</Label>
                  <Select value={glAccountId || "none"} onValueChange={(v) => setGlAccountId(v === "none" ? "" : v)} onOpenChange={() => loadAccounts()}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select account…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Select account —</SelectItem>
                      {accounts.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{a.code} – {a.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button onClick={run} disabled={loading} className="bg-[#1e3a5f] hover:bg-[#16304f] h-8">
                <RefreshCw size={13} className={`mr-1 ${loading ? "animate-spin" : ""}`} />
                {loading ? "Loading…" : "Generate Report"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* AI Summary */}
        {(aiSummary || (data && ["profit-loss","balance-sheet","cash-flow"].includes(tab))) && (
          <Card className="border-purple-200 bg-purple-50 no-print">
            <CardContent className="p-4 flex items-start gap-3">
              <Sparkles size={16} className="text-purple-600 mt-0.5 shrink-0" />
              {aiSummary ? (
                <p className="text-sm text-purple-800">{aiSummary}</p>
              ) : (
                <Button size="sm" variant="ghost" className="text-purple-700 hover:bg-purple-100 p-0 h-auto" onClick={generateAISummary} disabled={loadingAI}>
                  <Sparkles size={13} className="mr-1" />{loadingAI ? "Generating AI Summary…" : "Generate AI Management Summary"}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── Report output (printable) ── */}
        {data && (
          <div id="accounting-print-area">

            {/* Letterhead — only shown during print */}
            <div className="print-letterhead" style={{ alignItems: "flex-start", justifyContent: "space-between", borderBottom: "2px solid #1e3a5f", paddingBottom: "12px", marginBottom: "16px", gap: "16px" }}>

              {/* LEFT — School details */}
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                {school?.logoUrl && (
                  <img
                    src={school.logoUrl}
                    alt="School logo"
                    style={{ height: "60px", width: "60px", objectFit: "contain", flexShrink: 0 }}
                  />
                )}
                <div>
                  <div style={{ fontSize: "18px", fontWeight: "800", color: "#1e3a5f", letterSpacing: "0.02em" }}>
                    {school?.name ?? "School"}
                  </div>
                  {school?.phone && (
                    <div style={{ fontSize: "12px", color: "#555", marginTop: "3px" }}>
                      📞 {school.phone}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT — Report details */}
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "15px", fontWeight: "700", color: "#1e3a5f", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {REPORT_TITLE[tab]}
                </div>
                <div style={{ fontSize: "11px", color: "#666", marginTop: "4px" }}>
                  {tab === "balance-sheet"
                    ? `As of: ${data.asOf}`
                    : tab === "general-ledger"
                      ? `Period: ${data.from} → ${data.to}`
                      : data.from
                        ? `Period: ${data.from} → ${data.to}`
                        : ""}
                </div>
                <div style={{ fontSize: "11px", color: "#999", marginTop: "2px" }}>
                  Printed on {printedAt}
                </div>
              </div>

            </div>

            {tab === "trial-balance"  && <TrialBalance  data={data} />}
            {tab === "general-ledger" && <GeneralLedger data={data} />}
            {tab === "profit-loss"    && <ProfitLoss    data={data} />}
            {tab === "balance-sheet"  && <BalanceSheet  data={data} />}
            {tab === "cash-flow"      && <CashFlow      data={data} />}
          </div>
        )}

        {!data && !loading && (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Set the date range and click <strong>Generate Report</strong> to view results.
          </div>
        )}
      </div>
    </>
  );
}

// ── Sub-reports ───────────────────────────────────────────────────────────────

function TrialBalance({ data }: { data: any }) {
  return (
    <Card>
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm text-[#1e3a5f]">Trial Balance · {data.from} to {data.to}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="bg-[#1e3a5f] text-white text-xs">Code</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-xs">Account Name</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-xs">Type</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Debit (PKR)</TableHead>
              <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Credit (PKR)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.accounts.map((a: any) => (
              <TableRow key={a.id}>
                <TableCell className="font-mono text-xs">{a.code}</TableCell>
                <TableCell className={`text-sm font-medium ${TYPE_COLOR[a.type] || ""}`}>{a.name}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{a.type}</TableCell>
                <TableCell className="text-xs text-right">{a.periodDebit > 0 ? fmt(a.periodDebit) : "—"}</TableCell>
                <TableCell className="text-xs text-right">{a.periodCredit > 0 ? fmt(a.periodCredit) : "—"}</TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-[#1e3a5f] text-white font-bold">
              <TableCell colSpan={3} className="text-sm">TOTAL</TableCell>
              <TableCell className="text-sm text-right">{fmt(data.totalDebit)}</TableCell>
              <TableCell className="text-sm text-right">{fmt(data.totalCredit)}</TableCell>
            </TableRow>
            {Math.abs(data.totalDebit - data.totalCredit) < 0.01 && (
              <TableRow><TableCell colSpan={5} className="text-center text-xs text-green-600 py-2">✓ Balanced</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function GeneralLedger({ data }: { data: any }) {
  return (
    <Card>
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm text-[#1e3a5f]">
          General Ledger · {data.account?.code} – {data.account?.name} · {data.from} to {data.to}
        </CardTitle>
        <p className="text-xs text-muted-foreground">Opening Balance: {fmt(data.openingBalance)}</p>
      </CardHeader>
      <CardContent className="p-0">
        {data.entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No transactions in this period.</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="bg-[#1e3a5f] text-white text-xs">Date</TableHead>
                <TableHead className="bg-[#1e3a5f] text-white text-xs">Voucher No</TableHead>
                <TableHead className="bg-[#1e3a5f] text-white text-xs">Type</TableHead>
                <TableHead className="bg-[#1e3a5f] text-white text-xs">Narration</TableHead>
                <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Debit</TableHead>
                <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Credit</TableHead>
                <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="bg-gray-50">
                <TableCell colSpan={6} className="text-xs font-medium text-muted-foreground">Opening Balance</TableCell>
                <TableCell className="text-xs text-right font-semibold">{fmt(data.openingBalance)}</TableCell>
              </TableRow>
              {data.entries.map((e: any, i: number) => (
                <TableRow key={i}>
                  <TableCell className="text-xs">{e.voucherDate}</TableCell>
                  <TableCell className="font-mono text-xs text-[#1e3a5f]">{e.voucherNo}</TableCell>
                  <TableCell className="text-xs">{e.voucherType}</TableCell>
                  <TableCell className="text-xs max-w-40 truncate">{e.voucherNarration || e.narration || "—"}</TableCell>
                  <TableCell className="text-xs text-right">{e.debit > 0 ? fmt(e.debit) : "—"}</TableCell>
                  <TableCell className="text-xs text-right">{e.credit > 0 ? fmt(e.credit) : "—"}</TableCell>
                  <TableCell className={`text-xs text-right font-semibold ${e.runningBalance >= 0 ? "text-[#1e3a5f]" : "text-red-600"}`}>{fmt(e.runningBalance)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-[#1e3a5f] text-white font-bold">
                <TableCell colSpan={6} className="text-sm">Closing Balance</TableCell>
                <TableCell className="text-sm text-right">{fmt(data.closingBalance)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function ProfitLoss({ data }: { data: any }) {
  return (
    <div className="space-y-4">
      <Card className="border-green-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm text-green-700">Income · {data.from} to {data.to}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="bg-green-700 text-white text-xs">Account</TableHead>
              <TableHead className="bg-green-700 text-white text-xs">Sub-Type</TableHead>
              <TableHead className="bg-green-700 text-white text-xs text-right">Amount (PKR)</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {data.incomeAccounts.map((a: any) => (
                <TableRow key={a.id}><TableCell className="text-sm">{a.code} – {a.name}</TableCell><TableCell className="text-xs text-muted-foreground">{a.subType || "—"}</TableCell><TableCell className="text-sm text-right font-semibold text-green-700">{fmt(Math.max(0, a.balance))}</TableCell></TableRow>
              ))}
              <TableRow className="bg-green-50 font-bold"><TableCell colSpan={2} className="text-sm">Total Income</TableCell><TableCell className="text-sm text-right text-green-700">{fmt(data.totalIncome)}</TableCell></TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="border-red-200">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm text-red-600">Expenses · {data.from} to {data.to}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="bg-red-600 text-white text-xs">Account</TableHead>
              <TableHead className="bg-red-600 text-white text-xs">Sub-Type</TableHead>
              <TableHead className="bg-red-600 text-white text-xs text-right">Amount (PKR)</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {data.expenseAccounts.map((a: any) => (
                <TableRow key={a.id}><TableCell className="text-sm">{a.code} – {a.name}</TableCell><TableCell className="text-xs text-muted-foreground">{a.subType || "—"}</TableCell><TableCell className="text-sm text-right font-semibold text-red-600">{fmt(Math.max(0, a.balance))}</TableCell></TableRow>
              ))}
              <TableRow className="bg-red-50 font-bold"><TableCell colSpan={2} className="text-sm">Total Expenses</TableCell><TableCell className="text-sm text-right text-red-600">{fmt(data.totalExpense)}</TableCell></TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className={data.netProfit >= 0 ? "border-emerald-400" : "border-orange-400"}>
        <CardContent className="p-5 flex items-center justify-between">
          <p className="text-lg font-bold text-[#1e3a5f]">{data.netProfit >= 0 ? "Net Surplus" : "Net Deficit"}</p>
          <p className={`text-2xl font-bold ${data.netProfit >= 0 ? "text-emerald-600" : "text-orange-600"}`}>{fmt(data.netProfit)}</p>
        </CardContent>
      </Card>
    </div>
  );
}

function BalanceSheet({ data }: { data: any }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Assets */}
      <Card className="border-blue-200">
        <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm text-blue-700">Assets — as of {data.asOf}</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead className="bg-blue-700 text-white text-xs">Account</TableHead><TableHead className="bg-blue-700 text-white text-xs text-right">Balance (PKR)</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.assetAccounts.map((a: any) => (
                <TableRow key={a.id}><TableCell className="text-sm">{a.code} – {a.name}</TableCell><TableCell className="text-sm text-right font-semibold text-blue-700">{fmt(a.balance)}</TableCell></TableRow>
              ))}
              <TableRow className="bg-blue-50 font-bold"><TableCell className="text-sm">Total Assets</TableCell><TableCell className="text-sm text-right text-blue-700">{fmt(data.totalAssets)}</TableCell></TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Liabilities + Equity */}
      <div className="space-y-4">
        <Card className="border-red-200">
          <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm text-red-600">Liabilities</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead className="bg-red-600 text-white text-xs">Account</TableHead><TableHead className="bg-red-600 text-white text-xs text-right">Balance (PKR)</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.liabilityAccounts.map((a: any) => (
                  <TableRow key={a.id}><TableCell className="text-sm">{a.code} – {a.name}</TableCell><TableCell className="text-sm text-right font-semibold text-red-600">{fmt(a.balance)}</TableCell></TableRow>
                ))}
                {data.liabilityAccounts.length === 0 && <TableRow><TableCell colSpan={2} className="text-xs text-center text-muted-foreground py-3">No liabilities</TableCell></TableRow>}
                <TableRow className="bg-red-50 font-bold"><TableCell className="text-sm">Total Liabilities</TableCell><TableCell className="text-sm text-right text-red-600">{fmt(data.totalLiabilities)}</TableCell></TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-purple-200">
          <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm text-purple-700">Equity</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead className="bg-purple-700 text-white text-xs">Account</TableHead><TableHead className="bg-purple-700 text-white text-xs text-right">Balance (PKR)</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.equityAccounts.map((a: any) => (
                  <TableRow key={a.id}><TableCell className="text-sm">{a.code} – {a.name}</TableCell><TableCell className="text-sm text-right font-semibold text-purple-700">{fmt(a.balance)}</TableCell></TableRow>
                ))}
                <TableRow className="bg-gray-50"><TableCell className="text-sm text-muted-foreground">YTD Profit / (Loss)</TableCell><TableCell className={`text-sm text-right font-semibold ${data.ytdProfit >= 0 ? "text-green-600" : "text-red-600"}`}>{data.ytdProfit >= 0 ? "" : "(−) "}{fmt(data.ytdProfit)}</TableCell></TableRow>
                <TableRow className="bg-purple-50 font-bold"><TableCell className="text-sm">Total Equity</TableCell><TableCell className="text-sm text-right text-purple-700">{fmt(data.totalEquity)}</TableCell></TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className={Math.abs(data.totalAssets - (data.totalLiabilities + data.totalEquity)) < 1 ? "border-emerald-400" : "border-orange-400"}>
          <CardContent className="p-4 flex items-center justify-between">
            <p className="text-sm font-bold text-muted-foreground">Total Liabilities + Equity</p>
            <p className="text-lg font-bold text-[#1e3a5f]">{fmt(data.totalLiabilities + data.totalEquity)}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function CashFlow({ data }: { data: any }) {
  const inflows  = data.entries.filter((e: any) => e.direction === "inflow");
  const outflows = data.entries.filter((e: any) => e.direction === "outflow");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Opening Balance",  value: fmt(data.openingBalance),   color: "text-blue-600"  },
          { label: "Total Inflows",    value: fmt(data.totalInflows),     color: "text-green-600" },
          { label: "Total Outflows",   value: fmt(data.totalOutflows),    color: "text-red-600"   },
          { label: "Closing Balance",  value: fmt(data.closingBalance),   color: data.closingBalance >= 0 ? "text-emerald-600" : "text-orange-600" },
        ].map(({ label, value, color }) => (
          <Card key={label}><CardContent className="p-3"><p className="text-xs text-muted-foreground mb-1">{label}</p><p className={`text-lg font-bold ${color}`}>{value}</p></CardContent></Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-green-200">
          <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm text-green-700">Cash Inflows</CardTitle></CardHeader>
          <CardContent className="p-0">
            {inflows.length === 0 ? <p className="p-4 text-xs text-muted-foreground">No inflows.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead className="bg-green-600 text-white text-xs">Date</TableHead><TableHead className="bg-green-600 text-white text-xs">Voucher</TableHead><TableHead className="bg-green-600 text-white text-xs">Narration</TableHead><TableHead className="bg-green-600 text-white text-xs text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {inflows.map((e: any, i: number) => (
                    <TableRow key={i}><TableCell className="text-xs">{e.voucherDate}</TableCell><TableCell className="font-mono text-xs">{e.voucherNo}</TableCell><TableCell className="text-xs">{e.narration || "—"}</TableCell><TableCell className="text-xs text-right font-semibold text-green-600">{fmt(e.amount)}</TableCell></TableRow>
                  ))}
                  <TableRow className="bg-green-50 font-bold"><TableCell colSpan={3} className="text-xs">Total Inflows</TableCell><TableCell className="text-xs text-right text-green-600">{fmt(data.totalInflows)}</TableCell></TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="border-red-200">
          <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm text-red-600">Cash Outflows</CardTitle></CardHeader>
          <CardContent className="p-0">
            {outflows.length === 0 ? <p className="p-4 text-xs text-muted-foreground">No outflows.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead className="bg-red-600 text-white text-xs">Date</TableHead><TableHead className="bg-red-600 text-white text-xs">Voucher</TableHead><TableHead className="bg-red-600 text-white text-xs">Narration</TableHead><TableHead className="bg-red-600 text-white text-xs text-right">Amount</TableHead></TableRow></TableHeader>
                <TableBody>
                  {outflows.map((e: any, i: number) => (
                    <TableRow key={i}><TableCell className="text-xs">{e.voucherDate}</TableCell><TableCell className="font-mono text-xs">{e.voucherNo}</TableCell><TableCell className="text-xs">{e.narration || "—"}</TableCell><TableCell className="text-xs text-right font-semibold text-red-600">{fmt(e.amount)}</TableCell></TableRow>
                  ))}
                  <TableRow className="bg-red-50 font-bold"><TableCell colSpan={3} className="text-xs">Total Outflows</TableCell><TableCell className="text-xs text-right text-red-600">{fmt(data.totalOutflows)}</TableCell></TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className={`${data.netCashFlow >= 0 ? "border-emerald-300" : "border-orange-300"}`}>
        <CardContent className="p-4 flex items-center justify-between">
          <p className="font-bold text-[#1e3a5f]">Net Cash Flow ({data.from} → {data.to})</p>
          <p className={`text-xl font-bold ${data.netCashFlow >= 0 ? "text-emerald-600" : "text-orange-600"}`}>{data.netCashFlow >= 0 ? "+" : ""}{fmt(data.netCashFlow)}</p>
        </CardContent>
      </Card>
    </div>
  );
}
