import { useState } from "react";
import { 
  useListAffiliatePayouts, 
  useRequestAffiliatePayout,
  useGetAffiliateDashboard,
  getListAffiliatePayoutsQueryKey,
  getGetAffiliateDashboardQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { BadgeDollarSign, Wallet as WalletIcon, ArrowUpRight, History } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const payoutSchema = z.object({
  amount: z.coerce.number().min(1000, "Minimum withdrawal is PKR 1,000"),
  method: z.string().min(1, "Payment method is required"),
  accountDetails: z.string().min(10, "Please provide complete account details"),
});

type PayoutFormValues = z.infer<typeof payoutSchema>;

export default function Wallet() {
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: dashboard, isLoading: isLoadingDashboard } = useGetAffiliateDashboard({
    query: { queryKey: getGetAffiliateDashboardQueryKey() }
  });

  const { data: payouts, isLoading: isLoadingPayouts } = useListAffiliatePayouts({
    query: { queryKey: getListAffiliatePayoutsQueryKey() }
  });

  const requestPayout = useRequestAffiliatePayout();

  const availableBalance = dashboard ? (dashboard.totalEarnings - dashboard.totalWithdrawn - dashboard.pendingPayouts) : 0;

  const form = useForm<PayoutFormValues>({
    resolver: zodResolver(payoutSchema),
    defaultValues: {
      amount: 0,
      method: dashboard?.profile?.paymentMethod || "",
      accountDetails: dashboard?.profile?.paymentDetails || "",
    },
  });

  const onSubmit = (data: PayoutFormValues) => {
    if (data.amount > availableBalance) {
      form.setError("amount", { message: "Amount exceeds available balance" });
      return;
    }

    requestPayout.mutate(
      { data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAffiliatePayoutsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetAffiliateDashboardQueryKey() });
          setIsRequestOpen(false);
          form.reset();
          toast({ title: "Withdrawal requested successfully", description: "Your request is pending review." });
        },
        onError: (err: any) => {
          toast({ title: "Failed to request withdrawal", description: err?.message || "Please try again later.", variant: "destructive" });
        }
      }
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "requested": return <Badge variant="secondary">Pending Review</Badge>;
      case "processing": return <Badge variant="outline" className="text-blue-600">Processing</Badge>;
      case "paid": return <Badge variant="outline" className="text-green-600 bg-green-50 border-green-200">Paid</Badge>;
      case "rejected": return <Badge variant="destructive">Rejected</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Wallet</h1>
        <p className="text-muted-foreground">Manage your earnings and withdrawals.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-primary text-primary-foreground">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Balance</CardTitle>
            <WalletIcon className="h-4 w-4 opacity-75" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">PKR {availableBalance.toLocaleString()}</div>
            <p className="text-xs opacity-75 mt-1">Ready for withdrawal</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Payouts</CardTitle>
            <History className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">PKR {dashboard?.pendingPayouts?.toLocaleString() || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently processing</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Withdrawn</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">PKR {dashboard?.totalWithdrawn?.toLocaleString() || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Lifetime withdrawals</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Dialog open={isRequestOpen} onOpenChange={setIsRequestOpen}>
          <DialogTrigger asChild>
            <Button size="lg" disabled={availableBalance < 1000} data-testid="button-request-withdrawal">
              <BadgeDollarSign className="mr-2 h-5 w-5" />
              Request Withdrawal
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request Withdrawal</DialogTitle>
              <DialogDescription>
                Available balance: <strong>PKR {availableBalance.toLocaleString()}</strong>. Minimum withdrawal is PKR 1,000.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="amount" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount (PKR)</FormLabel>
                    <FormControl><Input type="number" min={1000} max={availableBalance} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="method" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Transfer Method</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select method" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="easypaisa">Easypaisa</SelectItem>
                        <SelectItem value="jazzcash">JazzCash</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="accountDetails" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Account Details</FormLabel>
                    <FormControl>
                      <Textarea placeholder="IBAN / Account Number / Account Title" className="resize-none" {...field} />
                    </FormControl>
                    <FormDescription>Please ensure these details are accurate to avoid delays.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={requestPayout.isPending}>
                    {requestPayout.isPending ? "Submitting..." : "Submit Request"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payout History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Processed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingPayouts ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24">Loading payouts...</TableCell>
                </TableRow>
              ) : !payouts || payouts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                    No withdrawal requests found.
                  </TableCell>
                </TableRow>
              ) : (
                payouts.map((payout) => (
                  <TableRow key={payout.id}>
                    <TableCell>{new Date(payout.requestedAt).toLocaleDateString()}</TableCell>
                    <TableCell className="font-medium text-primary">PKR {payout.amount.toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="capitalize">{payout.method.replace("_", " ")}</div>
                      <div className="text-xs text-muted-foreground truncate max-w-[150px]">{payout.accountDetails}</div>
                    </TableCell>
                    <TableCell>{getStatusBadge(payout.status)}</TableCell>
                    <TableCell>{payout.processedAt ? new Date(payout.processedAt).toLocaleDateString() : "-"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
