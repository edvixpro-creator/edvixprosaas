import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Staff } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Download, Search } from "lucide-react";

const apiFetch = (path: string) => fetch(path).then((r) => r.json());

const MONTHS_LABELS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
function mLabel(m: string) {
  const [y, mo] = m.split("-");
  return `${MONTHS_LABELS[parseInt(mo) - 1]} ${y}`;
}

const ACTION_COLORS: Record<string, string> = {
  payroll_reviewed: "bg-blue-50 text-blue-700",
  payroll_approved: "bg-amber-50 text-amber-700",
  payroll_paid: "bg-green-50 text-green-700",
  salary_structure_created: "bg-purple-50 text-purple-700",
  hold_created: "bg-orange-50 text-orange-700",
  hold_released: "bg-green-50 text-green-700",
  loan_created: "bg-indigo-50 text-indigo-700",
  advance_created: "bg-cyan-50 text-cyan-700",
  installment_paid: "bg-emerald-50 text-emerald-700",
  settlement_created: "bg-red-50 text-red-700",
  settlement_approved: "bg-teal-50 text-teal-700",
  settlement_paid: "bg-green-50 text-green-700",
};

interface Props { staff: Staff[] }

export default function PayrollReports({ staff }: Props) {
  const [filterStaff, setFilterStaff] = useState("_all_");
  const [auditSearch, setAuditSearch] = useState("");
  const [reportMonth, setReportMonth] = useState("");

  const { data: payroll = [], isLoading: pl } = useQuery({ queryKey: ["payroll-records"], queryFn: () => apiFetch("/api/payroll") });
  const { data: audit = [], isLoading: al } = useQuery({ queryKey: ["payroll-audit"], queryFn: () => apiFetch("/api/payroll-audit") });

  // Monthly summary
  const monthGroups = useMemo(() => {
    const map = new Map<string, { count: number; totalNet: number; paid: number; totalBasic: number; totalAllowances: number; totalDeductions: number }>();
    for (const r of payroll as any[]) {
      const cur = map.get(r.month) ?? { count: 0, totalNet: 0, paid: 0, totalBasic: 0, totalAllowances: 0, totalDeductions: 0 };
      cur.count++;
      cur.totalNet += r.netSalary ?? 0;
      cur.totalBasic += r.basicSalary ?? 0;
      cur.totalAllowances += r.allowances ?? 0;
      cur.totalDeductions += r.deductions ?? 0;
      if (r.status === "paid") cur.paid++;
      map.set(r.month, cur);
    }
    return Array.from(map.entries()).map(([month, data]) => ({ month, ...data })).sort((a, b) => b.month.localeCompare(a.month));
  }, [payroll]);

  const filteredMonth = reportMonth ? monthGroups.filter((m) => m.month === reportMonth) : monthGroups;

  // Employee summary
  const staffGroups = useMemo(() => {
    const map = new Map<string, { staffName: string; count: number; totalNet: number; paid: number; lastMonth: string }>();
    for (const r of payroll as any[]) {
      const cur = map.get(r.staffId) ?? { staffName: r.staffName ?? r.staffId.slice(0, 8), count: 0, totalNet: 0, paid: 0, lastMonth: "" };
      cur.count++;
      cur.totalNet += r.netSalary ?? 0;
      if (r.status === "paid") cur.paid++;
      if (!cur.lastMonth || r.month > cur.lastMonth) cur.lastMonth = r.month;
      map.set(r.staffId, cur);
    }
    return Array.from(map.entries()).map(([staffId, data]) => ({ staffId, ...data })).sort((a, b) => b.totalNet - a.totalNet);
  }, [payroll]);

  const filteredStaffGroups = filterStaff !== "_all_" ? staffGroups.filter((s) => s.staffId === filterStaff) : staffGroups;

  // Audit log filter
  const filteredAudit = useMemo(() => {
    let rows = audit as any[];
    if (filterStaff !== "_all_") rows = rows.filter((a) => a.staffId === filterStaff);
    if (auditSearch) rows = rows.filter((a) => (a.action + a.description + (a.staffName ?? "")).toLowerCase().includes(auditSearch.toLowerCase()));
    return rows;
  }, [audit, filterStaff, auditSearch]);

  // Chart data
  const chartData = monthGroups.slice(0, 6).reverse().map((m) => ({ month: mLabel(m.month).slice(0, 6), total: Math.round(m.totalNet) }));

  function exportCSV() {
    const rows = [["Month","Count","Total Net","Paid"]];
    for (const m of monthGroups) rows.push([m.month, String(m.count), String(Math.round(m.totalNet)), String(m.paid)]);
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "payroll-report.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Monthly Summary</TabsTrigger>
          <TabsTrigger value="staff">Staff Report</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* Monthly Summary */}
        <TabsContent value="summary" className="mt-4 space-y-4">
          <div className="flex items-center gap-3">
            <Label className="text-sm shrink-0">Filter Month:</Label>
            <Input type="month" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} className="w-44" />
            {reportMonth && <Button variant="ghost" size="sm" onClick={() => setReportMonth("")}>Clear</Button>}
            <div className="flex-1" />
            <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1.5"><Download size={14} /> Export CSV</Button>
          </div>

          {chartData.length > 0 && (
            <Card>
              <CardHeader className="pb-2 pt-4 px-5"><CardTitle className="text-sm">Payroll Trend</CardTitle></CardHeader>
              <CardContent className="px-2 pb-4">
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={chartData}>
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v/1000).toFixed(0)}K`} />
                    <Tooltip formatter={(v: number) => [`PKR ${v.toLocaleString()}`, "Total"]} />
                    <Bar dataKey="total" fill="#1e3a5f" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0">
              {pl ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
                : filteredMonth.length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">No payroll data found.</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs">Month</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Employees</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Basic Total</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Allowances</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Deductions</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Net Payroll</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Paid</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMonth.map((m) => (
                        <TableRow key={m.month} className="hover:bg-muted/30">
                          <TableCell className="font-medium text-sm py-2">{mLabel(m.month)}</TableCell>
                          <TableCell className="text-right text-sm py-2">{m.count}</TableCell>
                          <TableCell className="text-right text-sm py-2">{Math.round(m.totalBasic).toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm text-green-600 py-2">+{Math.round(m.totalAllowances).toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm text-red-500 py-2">-{Math.round(m.totalDeductions).toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm font-bold py-2">PKR {Math.round(m.totalNet).toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm py-2">
                            <span className="text-green-600 font-medium">{m.paid}</span>/{m.count}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-muted/50 font-semibold">
                        <TableCell className="text-sm py-2">TOTAL</TableCell>
                        <TableCell className="text-right text-sm py-2">{filteredMonth.reduce((s, m) => s + m.count, 0)}</TableCell>
                        <TableCell className="text-right text-sm py-2">{Math.round(filteredMonth.reduce((s, m) => s + m.totalBasic, 0)).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm py-2">{Math.round(filteredMonth.reduce((s, m) => s + m.totalAllowances, 0)).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm py-2">{Math.round(filteredMonth.reduce((s, m) => s + m.totalDeductions, 0)).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm py-2">PKR {Math.round(filteredMonth.reduce((s, m) => s + m.totalNet, 0)).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm py-2">{filteredMonth.reduce((s, m) => s + m.paid, 0)}/{filteredMonth.reduce((s, m) => s + m.count, 0)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Staff Report */}
        <TabsContent value="staff" className="mt-4 space-y-4">
          <div className="flex items-center gap-3">
            <Label className="text-sm shrink-0">Employee:</Label>
            <Select value={filterStaff} onValueChange={setFilterStaff}>
              <SelectTrigger className="w-56"><SelectValue placeholder="All employees" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All Employees</SelectItem>
                {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Card>
            <CardContent className="p-0">
              {pl ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
                : filteredStaffGroups.length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">No data found.</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Months Processed</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Total Earned</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Months Paid</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white text-xs">Last Month</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStaffGroups.map((s) => (
                        <TableRow key={s.staffId} className="hover:bg-muted/30">
                          <TableCell className="font-medium text-sm py-2">{s.staffName}</TableCell>
                          <TableCell className="text-right text-sm py-2">{s.count}</TableCell>
                          <TableCell className="text-right text-sm font-bold py-2">PKR {Math.round(s.totalNet).toLocaleString()}</TableCell>
                          <TableCell className="text-right text-sm py-2"><span className="text-green-600">{s.paid}</span>/{s.count}</TableCell>
                          <TableCell className="text-sm text-muted-foreground py-2">{s.lastMonth ? mLabel(s.lastMonth) : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Log */}
        <TabsContent value="audit" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} placeholder="Search actions..." className="pl-9" />
            </div>
            <Select value={filterStaff} onValueChange={setFilterStaff}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All employees" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_all_">All Employees</SelectItem>
                {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Card>
            <CardContent className="p-0">
              {al ? <div className="p-6"><Skeleton className="h-8 w-full" /></div>
                : filteredAudit.length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">No audit entries found.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Date & Time</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Action</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Description</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Gross</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs">Deduction Breakdown</TableHead>
                          <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Net / Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAudit.slice(0, 100).map((a: any) => {
                          const isPayrollAction = ["payroll_reviewed","payroll_approved","payroll_paid","payroll_draft"].includes(a.action);
                          // parse month from description e.g. "Payroll for 2025-04 marked paid"
                          const monthMatch = isPayrollAction ? (a.description ?? "").match(/(\d{4}-\d{2})/) : null;
                          const matchedRecord = monthMatch
                            ? (payroll as any[]).find((r) => r.staffId === a.staffId && r.month === monthMatch[1])
                            : null;
                          return (
                            <TableRow key={a.id} className="hover:bg-muted/30 align-top">
                              <TableCell className="text-xs text-muted-foreground py-2 whitespace-nowrap">{new Date(a.createdAt).toLocaleString()}</TableCell>
                              <TableCell className="text-sm py-2">{a.staffName ?? (a.staffId ? a.staffId.slice(0, 8) : "—")}</TableCell>
                              <TableCell className="py-2">
                                <Badge variant="outline" className={`text-xs ${ACTION_COLORS[a.action] ?? "bg-gray-50 text-gray-700"}`}>
                                  {a.action.replace(/_/g, " ")}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground py-2 max-w-40 truncate">{a.description ?? "—"}</TableCell>
                              <TableCell className="text-right text-xs py-2 text-muted-foreground">
                                {matchedRecord ? `PKR ${Number(matchedRecord.grossSalary ?? 0).toLocaleString()}` : "—"}
                              </TableCell>
                              <TableCell className="py-2">
                                {matchedRecord ? (
                                  <div className="flex flex-wrap gap-1">
                                    {matchedRecord.deductions > 0 && (
                                      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] bg-red-50 text-red-700 whitespace-nowrap">
                                        Tax+PF+EOBI −{Number(matchedRecord.deductions).toLocaleString()}
                                      </span>
                                    )}
                                    {matchedRecord.holdDeduction > 0 && (
                                      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] bg-orange-50 text-orange-700 whitespace-nowrap">
                                        Hold −{Number(matchedRecord.holdDeduction).toLocaleString()}
                                      </span>
                                    )}
                                    {matchedRecord.loanDeduction > 0 && (
                                      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] bg-purple-50 text-purple-700 whitespace-nowrap">
                                        Loan −{Number(matchedRecord.loanDeduction).toLocaleString()}
                                      </span>
                                    )}
                                    {matchedRecord.advanceDeduction > 0 && (
                                      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] bg-cyan-50 text-cyan-700 whitespace-nowrap">
                                        Advance −{Number(matchedRecord.advanceDeduction).toLocaleString()}
                                      </span>
                                    )}
                                  </div>
                                ) : a.action === "hold_created" ? (
                                  <span className="inline-flex rounded px-1.5 py-0.5 text-[10px] bg-orange-50 text-orange-700">Security Hold</span>
                                ) : a.action === "hold_released" ? (
                                  <span className="inline-flex rounded px-1.5 py-0.5 text-[10px] bg-green-50 text-green-700">Hold Released</span>
                                ) : (a.action === "loan_created" || a.action === "advance_created") ? (
                                  <span className="inline-flex rounded px-1.5 py-0.5 text-[10px] bg-indigo-50 text-indigo-700">
                                    {a.action === "advance_created" ? "Salary Advance" : "Loan Disbursed"}
                                  </span>
                                ) : a.action === "installment_paid" ? (
                                  <span className="inline-flex rounded px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700">Installment</span>
                                ) : a.action.startsWith("settlement") ? (
                                  <span className="inline-flex rounded px-1.5 py-0.5 text-[10px] bg-teal-50 text-teal-700">Settlement</span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right text-sm py-2 font-medium">
                                {matchedRecord
                                  ? <span className="text-green-700">PKR {Number(matchedRecord.netSalary ?? 0).toLocaleString()}</span>
                                  : a.amount != null ? `PKR ${Number(a.amount).toLocaleString()}` : "—"}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    {filteredAudit.length > 100 && (
                      <p className="text-center text-xs text-muted-foreground py-3">Showing 100 of {filteredAudit.length} entries</p>
                    )}
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
