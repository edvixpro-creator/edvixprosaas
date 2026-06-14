import { useListStudents, getListStudentsQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatDate } from "./student-status";
import { useTheme } from "@/contexts/theme-context";

function initials(first: string, last: string) {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export default function StudentCardsPage() {
  const { logoUrl: schoolLogo } = useTheme();
  const { data: students, isLoading } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );

  const active = (students ?? []).filter((s) => s.status === "active");

  if (isLoading) {
    return <Skeleton className="h-96" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Student Cards</h1>
          <p className="text-muted-foreground">Printable identity cards for active students</p>
        </div>
        <Button onClick={() => window.print()} disabled={active.length === 0}>
          Print
        </Button>
      </div>

      {active.length === 0 ? (
        <div className="rounded-md border py-16 text-center text-muted-foreground">
          No active students
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((s) => (
            <div
              key={s.id}
              className="overflow-hidden rounded-lg border bg-card shadow-sm"
            >
              <div className="bg-primary px-4 py-2 flex items-center justify-center gap-2 text-sm font-semibold uppercase tracking-wide text-primary-foreground">
                {schoolLogo && (
                  <img src={schoolLogo} alt="" className="h-5 w-5 object-contain rounded-sm flex-shrink-0" />
                )}
                Student ID Card
              </div>
              <div className="flex items-center gap-4 p-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-xl font-bold">
                  {initials(s.firstName, s.lastName)}
                </div>
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="truncate text-base font-semibold">
                    {s.firstName} {s.lastName}
                  </p>
                  <p className="text-muted-foreground">Adm: {s.admissionNo}</p>
                  <p className="text-muted-foreground">Class: {s.className ?? "-"}</p>
                  <p className="text-muted-foreground">DOB: {formatDate(s.dateOfBirth)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
