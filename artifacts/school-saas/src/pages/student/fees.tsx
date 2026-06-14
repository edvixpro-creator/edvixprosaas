import { useListFeeInvoices, getListFeeInvoicesQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Receipt, AlertCircle, CheckCircle, Clock, Printer } from "lucide-react";
import { EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function statusStyle(status: string) {
  if (status === "paid") return { bg: "#dcfce7", border: "#86efac", text: "#16a34a", label: "Paid" };
  if (status === "unpaid") return { bg: "#fee2e2", border: "#fca5a5", text: "#dc2626", label: "Unpaid" };
  if (status === "partial") return { bg: "#fef3c7", border: "#fcd34d", text: "#d97706", label: "Partial" };
  return { bg: "#f3f4f6", border: "#d1d5db", text: "#6b7280", label: status };
}

export default function StudentFeesPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: invoices, isLoading } = useListFeeInvoices(
    {},
    { query: { queryKey: getListFeeInvoicesQueryKey() } },
  );
  if (!isEnabled("student", "fees")) return <ModuleDisabledPage />;

  const totalDue = invoices?.filter(i => i.status !== "paid").reduce((s, i) => s + (i.amount - i.amountPaid), 0) ?? 0;
  const totalPaid = invoices?.reduce((s, i) => s + i.amountPaid, 0) ?? 0;
  const unpaidCount = invoices?.filter(i => i.status !== "paid").length ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Fees</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Fee challans and payment history</p>
      </div>

      {/* Outstanding banner */}
      {totalDue > 0 ? (
        <div
          className="rounded-2xl px-6 py-5 text-white flex items-center justify-between gap-4"
          style={{ background: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)" }}
        >
          <div>
            <p className="text-white/80 text-sm font-medium flex items-center gap-1.5">
              <AlertCircle size={14} /> Outstanding Balance
            </p>
            <p className="text-3xl font-bold tracking-tight mt-1">PKR {totalDue.toLocaleString()}</p>
            <p className="text-white/70 text-sm mt-0.5">
              {unpaidCount} unpaid challan{unpaidCount !== 1 ? "s" : ""} pending
            </p>
          </div>
          <Receipt size={40} className="text-white/20 hidden sm:block shrink-0" />
        </div>
      ) : (
        <div
          className="rounded-2xl px-6 py-5 text-white flex items-center gap-4"
          style={{ background: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)" }}
        >
          <CheckCircle size={32} className="text-white/80 shrink-0" />
          <div>
            <p className="text-lg font-bold">All fees cleared!</p>
            <p className="text-white/70 text-sm">You have no outstanding balance.</p>
          </div>
        </div>
      )}

      {/* Summary pills */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border shadow-sm p-4 text-center">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Outstanding</p>
          <p className="text-xl font-bold text-red-600 mt-1">PKR {totalDue.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-4 text-center">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Paid</p>
          <p className="text-xl font-bold text-green-600 mt-1">PKR {totalPaid.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border shadow-sm p-4 text-center">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Total</p>
          <p className="text-xl font-bold text-foreground mt-1">{invoices?.length ?? "—"}</p>
          <p className="text-[11px] text-muted-foreground">challans</p>
        </div>
      </div>

      {/* Challan cards */}
      {isLoading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        </div>
      ) : invoices && invoices.length > 0 ? (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const balance = inv.amount - inv.amountPaid;
            const s = statusStyle(inv.status);
            const isOverdue = inv.status !== "paid" && inv.dueDate && new Date(inv.dueDate) < new Date();
            return (
              <div
                key={inv.id}
                className="bg-white rounded-2xl border shadow-sm overflow-hidden"
              >
                {/* Challan header */}
                <div
                  className="px-5 py-3 flex items-center justify-between gap-3"
                  style={{ background: s.bg, borderBottom: `1px solid ${s.border}` }}
                >
                  <div className="flex items-center gap-2">
                    <Receipt size={16} style={{ color: s.text }} />
                    <p className="font-bold text-sm" style={{ color: s.text }}>{s.label}</p>
                    {isOverdue && (
                      <span className="text-[11px] font-bold px-2 py-px rounded-full bg-red-700 text-white">
                        Overdue
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    onClick={() => window.print()}
                  >
                    <Printer size={12} /> Print
                  </button>
                </div>

                {/* Challan body */}
                <div className="px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-base text-foreground">{inv.description}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock size={11} />
                          Due: {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Not set"}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-2xl font-bold text-foreground">PKR {inv.amount.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Total amount</p>
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div className="mt-4 pt-4 border-t grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Total</p>
                      <p className="text-base font-bold text-foreground mt-0.5">PKR {inv.amount.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-green-600 uppercase tracking-wide font-medium">Paid</p>
                      <p className="text-base font-bold text-green-700 mt-0.5">PKR {inv.amountPaid.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide font-medium" style={{ color: balance > 0 ? "#dc2626" : "#16a34a" }}>
                        Balance
                      </p>
                      <p className="text-base font-bold mt-0.5" style={{ color: balance > 0 ? "#dc2626" : "#16a34a" }}>
                        PKR {balance.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  {inv.amountPaid > 0 && inv.status !== "paid" && (
                    <div className="mt-3">
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full bg-green-500 transition-all"
                          style={{ width: `${Math.min((inv.amountPaid / inv.amount) * 100, 100)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {Math.round((inv.amountPaid / inv.amount) * 100)}% paid
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No fee challans"
          sub="No fee invoices have been generated for you yet."
          icon={<Receipt size={40} />}
        />
      )}
    </div>
  );
}
