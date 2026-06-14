import { useListGuardians, getListGuardiansQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function GuardiansPage() {
  const { data: guardians, isLoading } = useListGuardians({ query: { queryKey: getListGuardiansQueryKey() } });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Guardians</h1>
      </div>

      {isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Relation</TableHead>
                <TableHead>Children</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {guardians?.map((guardian) => (
                <TableRow key={guardian.id}>
                  <TableCell className="font-medium">{guardian.firstName} {guardian.lastName}</TableCell>
                  <TableCell>{guardian.email}</TableCell>
                  <TableCell>{guardian.phone}</TableCell>
                  <TableCell>{guardian.relation}</TableCell>
                  <TableCell>{guardian.childrenCount}</TableCell>
                </TableRow>
              ))}
              {(!guardians || guardians.length === 0) && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No guardians found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}