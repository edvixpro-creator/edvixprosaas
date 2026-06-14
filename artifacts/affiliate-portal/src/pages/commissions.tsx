import { 
  useListAffiliateCommissions,
  getListAffiliateCommissionsQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function Commissions() {
  const { data: commissions, isLoading } = useListAffiliateCommissions({
    query: { queryKey: getListAffiliateCommissionsQueryKey() }
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending": return <Badge variant="secondary">Pending</Badge>;
      case "approved": return <Badge variant="outline" className="text-blue-600">Approved</Badge>;
      case "paid": return <Badge variant="outline" className="text-green-600 bg-green-50 border-green-200">Paid</Badge>;
      case "rejected": return <Badge variant="destructive">Rejected</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Commissions</h1>
        <p className="text-muted-foreground">Your complete commission history.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24">Loading commissions...</TableCell>
                </TableRow>
              ) : !commissions || commissions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                    No commissions recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                commissions.map((commission) => (
                  <TableRow key={commission.id}>
                    <TableCell>{new Date(commission.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <div className="font-medium">{commission.referenceLabel}</div>
                      {commission.notes && (
                        <div className="text-xs text-muted-foreground truncate max-w-[200px]">{commission.notes}</div>
                      )}
                    </TableCell>
                    <TableCell className="capitalize">{commission.commissionType.replace("_", " ")}</TableCell>
                    <TableCell className="font-medium text-primary">PKR {commission.amount.toLocaleString()}</TableCell>
                    <TableCell>{getStatusBadge(commission.status)}</TableCell>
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
