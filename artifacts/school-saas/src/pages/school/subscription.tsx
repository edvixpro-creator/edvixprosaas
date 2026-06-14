import { useState } from "react";
import {
  useGetSchoolSubscription, getGetSchoolSubscriptionQueryKey,
  useListBillingBanks, getListBillingBanksQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  CreditCard, Calendar, Banknote, Clock, CheckCircle2, XCircle,
  AlertCircle, History, ShieldCheck, ShieldOff, ShieldAlert, Timer,
  Eye, University,
} from "lucide-react";

function InvoiceStatusBadge({ status }: { status: string }) {
  if (status === "paid")   return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100"><CheckCircle2 size={11} className="mr-1" />Paid</Badge>;
  if (status === "unpaid") return <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100"><Clock size={11} className="mr-1" />Unpaid</Badge>;
  if (status === "pending") return <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100"><Clock size={11} className="mr-1" />Pending</Badge>;
  if (status === "failed") return <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100"><XCircle size={11} className="mr-1" />Failed</Badge>;
  return <Badge variant="secondary"><AlertCircle size={11} className="mr-1" />{status}</Badge>;
}

function fmt(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function daysUntil(dateStr: string): number {
  const due = new Date(dateStr);
  due.setHours(23, 59, 59, 999);
  return Math.ceil((due.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

const INSTRUCTIONS_KEY = "edvixpro_invoice_instructions";
const DEFAULT_INSTRUCTIONS = "Please transfer the total amount to any of the bank accounts listed above and send proof of payment (screenshot/receipt) to your account manager. Payments are processed within 1-2 business days.";

export default function SubscriptionPage() {
  const { data: sub, isLoading } = useGetSchoolSubscription({ query: { queryKey: getGetSchoolSubscriptionQueryKey() } });
  const { data: banks = [] } = useListBillingBanks({ query: { queryKey: getListBillingBanksQueryKey() } });
  const invoiceInstructions = localStorage.getItem(INSTRUCTIONS_KEY) ?? DEFAULT_INSTRUCTIONS;

  type Invoice = NonNullable<typeof sub>["invoices"][number];
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Subscription</h1>
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!sub) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Subscription</h1>
        <p className="text-muted-foreground">No subscription data available.</p>
      </div>
    );
  }

  const school = sub.school;
  const subStatus = school.subscriptionStatus ?? "trial";

  const activeInvoice = sub.invoices.find((inv) => inv.status === "unpaid" && inv.dueDate);
  const dueDateStr = activeInvoice?.dueDate ?? null;
  const daysLeft = dueDateStr ? daysUntil(dueDateStr) : null;

  const totalPaid = sub.invoices
    .filter((i) => i.status === "paid")
    .reduce((sum, i) => sum + (i.amount ?? 0), 0);

  const statusConfig: Record<string, { label: string; icon: React.ReactNode; card: string; text: string }> = {
    active:   { label: "Active",    icon: <ShieldCheck size={18} className="text-emerald-600" />, card: "bg-emerald-50", text: "text-emerald-600" },
    trial:    { label: "Trial",     icon: <Timer size={18} className="text-blue-600" />,          card: "bg-blue-50",    text: "text-blue-600" },
    past_due: { label: "Past Due",  icon: <ShieldAlert size={18} className="text-red-500" />,     card: "bg-red-50",     text: "text-red-500" },
    suspended:{ label: "Suspended", icon: <ShieldOff size={18} className="text-gray-400" />,      card: "bg-gray-50",    text: "text-gray-400" },
  };
  const cfg = statusConfig[subStatus] ?? statusConfig.trial;

  const activeBanks = banks.filter((b) => b.isActive);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Subscription</h1>
        <p className="text-muted-foreground mt-1">Manage your plan and review billing history</p>
      </div>

      {/* Overdue banner */}
      {subStatus === "past_due" && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4">
          <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-700 text-sm">Account Suspended — Payment Overdue</p>
            <p className="text-xs text-red-600 mt-0.5">Your subscription expired because an invoice was not paid by its due date. Please contact your platform administrator to reactivate your account.</p>
          </div>
        </div>
      )}

      {/* Due-soon warning */}
      {(subStatus === "active" || subStatus === "trial") && dueDateStr && daysLeft !== null && daysLeft <= 7 && daysLeft >= 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <AlertCircle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-700 text-sm">
              Payment due in {daysLeft === 0 ? "less than a day" : `${daysLeft} day${daysLeft === 1 ? "" : "s"}`}
            </p>
            <p className="text-xs text-amber-600 mt-0.5">
              Your account will be suspended on <strong>{fmt(dueDateStr)}</strong> if the outstanding invoice is not paid.
            </p>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${cfg.card}`}>{cfg.icon}</div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Status</p>
                <p className={`font-semibold text-sm ${cfg.text}`}>{cfg.label}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${dueDateStr && (daysLeft ?? 99) >= 0 ? "bg-violet-50" : "bg-gray-50"}`}>
                <Calendar size={18} className={dueDateStr && (daysLeft ?? 99) >= 0 ? "text-violet-600" : "text-gray-400"} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  {subStatus === "past_due" ? "Expired On" : "Valid Until"}
                </p>
                <p className={`font-semibold text-sm ${(daysLeft ?? 99) < 0 ? "text-red-500" : ""}`}>
                  {dueDateStr ? fmt(dueDateStr) : "—"}
                </p>
                {dueDateStr && daysLeft !== null && daysLeft >= 0 && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">{daysLeft === 0 ? "Due today" : `${daysLeft}d remaining`}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-50"><Banknote size={18} className="text-blue-600" /></div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Monthly Price</p>
                <p className="font-semibold text-lg"><span className="text-[10px] font-semibold text-muted-foreground tracking-wider align-super mr-0.5">PKR</span>{(school.monthlyPrice ?? 0).toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50"><CreditCard size={18} className="text-amber-600" /></div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Paid</p>
                <p className="font-semibold text-lg"><span className="text-[10px] font-semibold text-muted-foreground tracking-wider align-super mr-0.5">PKR</span>{totalPaid.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Invoice History */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><History size={16} /> Payment History</CardTitle>
          <CardDescription>{sub.invoices.length} {sub.invoices.length === 1 ? "record" : "records"} found</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {sub.invoices.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">No payment history yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="pl-6">Invoice</TableHead>
                  <TableHead>Billing Period</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6">Paid On</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sub.invoices.map((inv) => {
                  const invDue = inv.dueDate ? daysUntil(inv.dueDate) : null;
                  const invOverdue = inv.status === "unpaid" && invDue !== null && invDue < 0;
                  return (
                    <TableRow key={inv.id} className="hover:bg-muted/30">
                      <TableCell className="pl-6 font-mono text-xs text-muted-foreground">
                        {(inv as { invoiceNumber?: string }).invoiceNumber ?? inv.id.slice(0, 8).toUpperCase()}
                      </TableCell>
                      <TableCell className="font-medium">
                        {inv.periodStart && inv.periodEnd ? `${fmt(inv.periodStart)} – ${fmt(inv.periodEnd)}` : "—"}
                      </TableCell>
                      <TableCell className="font-semibold">PKR {(inv.amount ?? 0).toLocaleString()}</TableCell>
                      <TableCell className={invOverdue ? "text-red-500 font-semibold" : "text-muted-foreground"}>
                        {inv.dueDate ? fmt(inv.dueDate) : "—"}
                        {invOverdue && <span className="ml-1.5 text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full">Overdue</span>}
                      </TableCell>
                      <TableCell><InvoiceStatusBadge status={inv.status ?? "pending"} /></TableCell>
                      <TableCell className="text-muted-foreground">{inv.paidAt ? fmt(inv.paidAt) : "—"}</TableCell>
                      <TableCell className="pr-4">
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-gray-400 hover:text-[#4f46e5] hover:bg-indigo-50"
                          onClick={() => setViewInvoice(inv)}>
                          <Eye size={13} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ── Invoice View Modal ── */}
      <Dialog open={!!viewInvoice} onOpenChange={(o) => !o && setViewInvoice(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          {viewInvoice && (
            <div className="bg-white">
              {/* Header band */}
              <div className="bg-gradient-to-r from-[#4f46e5] to-[#6366f1] px-8 py-6 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">EdvixPro</h2>
                    <p className="text-indigo-200 text-xs mt-0.5">School Management Platform</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-indigo-200 uppercase tracking-widest mb-1">Invoice</div>
                    <div className="text-xl font-mono font-bold">
                      {(viewInvoice as { invoiceNumber?: string }).invoiceNumber ?? `INV-${viewInvoice.id.slice(0, 8).toUpperCase()}`}
                    </div>
                    <div className={`mt-1.5 inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${viewInvoice.status === "paid" ? "bg-emerald-400/30 text-emerald-100" : "bg-red-400/30 text-red-100"}`}>
                      {viewInvoice.status?.toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-8 py-6 space-y-6">
                {/* Meta row */}
                <div className="grid grid-cols-3 gap-6 text-sm">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-1">Issued Date</p>
                    <p className="font-medium">{fmt(viewInvoice.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-1">Due Date</p>
                    <p className={`font-medium ${viewInvoice.status === "unpaid" && viewInvoice.dueDate && daysUntil(viewInvoice.dueDate) < 0 ? "text-red-600 font-bold" : ""}`}>
                      {viewInvoice.dueDate ? fmt(viewInvoice.dueDate) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-1">Billing Period</p>
                    <p className="font-medium">{fmt(viewInvoice.periodStart)} – {fmt(viewInvoice.periodEnd)}</p>
                  </div>
                </div>

                {/* Bill To */}
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2">Bill To</p>
                  <p className="font-bold text-base text-gray-900">{school.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Subscription Account</p>
                </div>

                {/* Line items */}
                <div className="border rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-600">Description</th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-600">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b last:border-0">
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900">Monthly Subscription Fee</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Service period: {fmt(viewInvoice.periodStart)} to {fmt(viewInvoice.periodEnd)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">
                          <span className="text-[10px] text-muted-foreground align-super mr-0.5">PKR</span>
                          {(viewInvoice.amount ?? 0).toLocaleString()}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot className="bg-[#4f46e5]/5 border-t-2 border-[#4f46e5]/20">
                      <tr>
                        <td className="px-4 py-3 font-bold text-[#4f46e5]">Total Due</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-lg text-[#4f46e5]">
                          <span className="text-xs align-super mr-0.5">PKR</span>
                          {(viewInvoice.amount ?? 0).toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Bank pay-to section (unpaid only) */}
                {viewInvoice.status === "unpaid" && activeBanks.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">Pay To</p>
                    <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
                      {activeBanks.map((bank) => (
                        <div key={bank.id} className="border border-gray-100 rounded-xl p-3 bg-gray-50 flex gap-3 items-start">
                          {bank.logoUrl ? (
                            <img src={bank.logoUrl} alt={bank.name} className="w-9 h-9 rounded-lg object-contain border border-gray-100 bg-white p-0.5 shrink-0"
                              onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                              <University size={14} className="text-[#4f46e5]" />
                            </div>
                          )}
                          <div className="min-w-0 space-y-0.5 text-xs">
                            <p className="font-semibold text-gray-900">{bank.name}</p>
                            {bank.accountTitle && <p className="text-muted-foreground">{bank.accountTitle}</p>}
                            {bank.accountNumber && <p className="font-mono text-gray-700">A/C: {bank.accountNumber}</p>}
                            {bank.iban && <p className="font-mono text-gray-700 truncate">IBAN: {bank.iban}</p>}
                            {bank.branchCode && <p className="text-muted-foreground">Branch: {bank.branchCode}</p>}
                            {bank.swiftCode && <p className="text-muted-foreground">SWIFT: {bank.swiftCode}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Instructions box (unpaid only) */}
                {viewInvoice.status === "unpaid" && invoiceInstructions.trim() && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex gap-3">
                    <AlertCircle size={15} className="text-amber-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-800 leading-relaxed">{invoiceInstructions}</p>
                  </div>
                )}

                {/* Paid confirmation */}
                {viewInvoice.status === "paid" && (
                  <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                    <div className="text-sm">
                      <span className="font-semibold text-emerald-700">Payment Received</span>
                      {viewInvoice.paidAt && <span className="text-emerald-600 ml-2">on {fmt(viewInvoice.paidAt)}</span>}
                      {viewInvoice.method && (
                        <span className="ml-2 text-emerald-600 capitalize">via {viewInvoice.method.replace("_", " ")}</span>
                      )}
                    </div>
                  </div>
                )}

                <p className="text-[10px] text-center text-muted-foreground border-t pt-4">
                  This invoice is generated by EdvixPro platform. For queries, contact your platform administrator.
                </p>
              </div>

              <div className="flex justify-end gap-2 px-8 py-4 border-t bg-gray-50">
                <Button variant="outline" size="sm" onClick={() => setViewInvoice(null)}>Close</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
