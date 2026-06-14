import { useListFeeInvoices, getListFeeInvoicesQueryKey, useCreateFeeCheckout } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Receipt, CreditCard, AlertCircle, CheckCircle } from "lucide-react";
import { StatCard, EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function statusBadge(status: string) {
  if (status === "paid") return <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">Paid</Badge>;
  if (status === "unpaid") return <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">Unpaid</Badge>;
  if (status === "partial") return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-100">Partial</Badge>;
  return <Badge variant="secondary">{status}</Badge>;
}

export default function ParentFeesPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: invoices, isLoading } = useListFeeInvoices(
    {},
    { query: { queryKey: getListFeeInvoicesQueryKey() } },
  );
  const checkout = useCreateFeeCheckout();
  const { toast } = useToast();
  if (!isEnabled("parent", "fee_payments")) return <ModuleDisabledPage />;

  const totalDue = invoices?.filter(i => i.status !== "paid").reduce((s, i) => s + (i.amount - i.amountPaid), 0) ?? 0;
  const totalPaid = invoices?.reduce((s, i) => s + i.amountPaid, 0) ?? 0;
  const unpaidCount = invoices?.filter(i => i.status !== "paid").length ?? 0;

  const pay = (invoiceId: string) => {
    checkout.mutate(
      { invoiceId, data: { successUrl: window.location.href, cancelUrl: window.location.href } },
      {
        onSuccess: (res) => {
          if (res.configured && res.url) {
            window.location.href = res.url;
          } else {
            toast({ title: "Online payment unavailable", description: res.message || "Contact school office.", variant: "destructive" });
          }
        },
        onError: () => toast({ title: "Could not start payment", variant: "destructive" }),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Fee Payments</h1>
        <p className="text-muted-foreground text-sm mt-0.5">All fee invoices for your children</p>
      </div>

      {/* Summary stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Outstanding"
          value={`PKR ${totalDue.toLocaleString()}`}
          sub={`${unpaidCount} unpaid invoice${unpaidCount !== 1 ? "s" : ""}`}
          icon={<AlertCircle size={20} />}
          accent={totalDue > 0 ? "#dc2626" : "#16a34a"}
        />
        <StatCard
          title="Amount Paid"
          value={`PKR ${totalPaid.toLocaleString()}`}
          sub="Total payments received"
          icon={<CheckCircle size={20} />}
          accent="#16a34a"
        />
        <StatCard
          title="Total Invoices"
          value={invoices?.length ?? "—"}
          sub="All time"
          icon={<Receipt size={20} />}
          accent="#1e3a5f"
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : invoices && invoices.length > 0 ? (
        <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                <TableHead className="text-white font-semibold">Student</TableHead>
                <TableHead className="text-white font-semibold">Description</TableHead>
                <TableHead className="text-white font-semibold">Amount</TableHead>
                <TableHead className="text-white font-semibold">Paid</TableHead>
                <TableHead className="text-white font-semibold">Due Date</TableHead>
                <TableHead className="text-white font-semibold">Status</TableHead>
                <TableHead className="text-white font-semibold text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv, idx) => (
                <TableRow key={inv.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <TableCell className="font-medium text-sm">{inv.studentName}</TableCell>
                  <TableCell className="text-sm">{inv.description}</TableCell>
                  <TableCell className="text-sm font-semibold">PKR {inv.amount.toLocaleString()}</TableCell>
                  <TableCell className="text-sm text-green-700">PKR {inv.amountPaid.toLocaleString()}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}
                  </TableCell>
                  <TableCell>{statusBadge(inv.status)}</TableCell>
                  <TableCell className="text-right">
                    {inv.status !== "paid" && (
                      <Button
                        size="sm"
                        className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1 h-7 text-xs"
                        onClick={() => pay(inv.id)}
                        disabled={checkout.isPending}
                      >
                        <CreditCard size={12} /> Pay Online
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState title="No fee invoices" sub="No fee invoices found for your children." icon={<Receipt size={40} />} />
      )}
    </div>
  );
}
