import { Link } from "wouter";
import { useGetParentChildren, getGetParentChildrenQueryKey, useListFeeInvoices, getListFeeInvoicesQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, GraduationCap, Calendar, Banknote, CheckCircle, AlertCircle, Receipt } from "lucide-react";
import { RingProgress, StatCard, ModuleDisabledPage } from "@/components/portal";
import { RemarkBadge } from "@/components/remark-badge";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function attendanceRing(rate: number) {
  if (rate >= 90) return "#22c55e";
  if (rate >= 75) return "#f59e0b";
  return "#ef4444";
}

function attendanceLabel(rate: number) {
  if (rate >= 90) return "Excellent";
  if (rate >= 75) return "Needs attention";
  return "Critical — contact school";
}

function gradeLabel(pct: number | null) {
  if (pct == null) return "No grades recorded";
  if (pct >= 80) return "Good standing";
  if (pct >= 60) return "Passing";
  return "Needs improvement";
}

function gradeLetter(pct: number) {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= 50) return "D";
  return "F";
}

export default function ParentChildDetailPage({ studentId }: { studentId: string }) {
  const { isEnabled } = useModuleVisibility();
  const { data: children, isLoading } = useGetParentChildren({
    query: { queryKey: getGetParentChildrenQueryKey() },
  });
  const { data: invoices } = useListFeeInvoices(
    {},
    { query: { queryKey: getListFeeInvoicesQueryKey() } },
  );
  if (!isEnabled("parent", "children")) return <ModuleDisabledPage />;

  const child = children?.find((c) => c.studentId === studentId);
  const childInvoices = invoices?.filter((inv: any) =>
    inv.studentName === child?.name || inv.studentId === studentId,
  ) ?? [];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  if (!child) {
    return (
      <div className="space-y-4">
        <Link href="/children">
          <button type="button" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft size={14} /> Back to My Children
          </button>
        </Link>
        <div className="border rounded-2xl py-16 text-center text-muted-foreground bg-white">
          Child not found
        </div>
      </div>
    );
  }

  const invoiceDue = childInvoices.filter((i) => i.status !== "paid").reduce((s, i) => s + (i.amount - i.amountPaid), 0);

  return (
    <div className="space-y-6">
      {/* Back + header */}
      <div className="flex items-center gap-3">
        <Link href="/children">
          <button type="button" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft size={14} /> Back
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            {child.name}
            <RemarkBadge studentId={child.studentId} size={20} />
          </h1>
          <p className="text-muted-foreground text-sm">{child.className ?? "No class assigned"}</p>
        </div>
      </div>

      {/* Summary stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Attendance"
          value={`${child.attendanceRate}%`}
          sub={attendanceLabel(child.attendanceRate)}
          icon={<Calendar size={20} />}
          accent={attendanceRing(child.attendanceRate)}
        />
        <StatCard
          title="Average Grade"
          value={child.averagePercent != null ? `${child.averagePercent}%` : "—"}
          sub={gradeLabel(child.averagePercent)}
          icon={<GraduationCap size={20} />}
          accent="#1e3a5f"
        />
        <StatCard
          title="Fees Due"
          value={`PKR ${child.feesDue.toLocaleString()}`}
          sub={child.feesDue > 0 ? "Outstanding balance" : "No outstanding balance"}
          icon={<Banknote size={20} />}
          accent={child.feesDue > 0 ? "#dc2626" : "#16a34a"}
        />
      </div>

      {/* Attendance overview */}
      <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Attendance Overview</h2>
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
            child.attendanceRate >= 90 ? "bg-green-100 text-green-700" :
            child.attendanceRate >= 75 ? "bg-amber-100 text-amber-700" :
            "bg-red-100 text-red-700"
          }`}>
            {child.attendanceRate}% overall
          </span>
        </div>

        <div className="flex items-center gap-6">
          <RingProgress
            value={child.attendanceRate}
            max={100}
            size={88}
            stroke={10}
            color={attendanceRing(child.attendanceRate)}
            label={`${child.attendanceRate}%`}
          />
          <div className="flex-1 space-y-2">
            <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
              <div
                className="h-3 rounded-full transition-all"
                style={{
                  width: `${Math.min(child.attendanceRate, 100)}%`,
                  background: attendanceRing(child.attendanceRate),
                }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>0%</span>
              <span className="font-medium text-foreground">{child.attendanceRate}%</span>
              <span>100%</span>
            </div>
            <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${
              child.attendanceRate >= 90 ? "bg-green-50 border-green-200 text-green-700" :
              child.attendanceRate >= 75 ? "bg-yellow-50 border-yellow-200 text-yellow-700" :
              "bg-red-50 border-red-200 text-red-700"
            }`}>
              {child.attendanceRate >= 75 ? <CheckCircle size={10} /> : <AlertCircle size={10} />}
              {attendanceLabel(child.attendanceRate)}
            </span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Day-by-day attendance records are available through your child's student account.
        </p>
      </div>

      {/* Academic performance */}
      <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Academic Performance</h2>
          {child.averagePercent != null && (
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#1e3a5f]/10 text-[#1e3a5f]">
              {gradeLetter(child.averagePercent)} · {child.averagePercent}% avg
            </span>
          )}
        </div>

        {child.averagePercent != null ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">Overall Average</p>
                <span className="text-xs font-bold" style={{
                  color: child.averagePercent >= 80 ? "#16a34a" : child.averagePercent >= 60 ? "#d97706" : "#dc2626"
                }}>
                  {child.averagePercent}%
                </span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div
                  className="h-2.5 rounded-full transition-all"
                  style={{
                    width: `${Math.min(child.averagePercent, 100)}%`,
                    background: child.averagePercent >= 80 ? "#22c55e" : child.averagePercent >= 60 ? "#f59e0b" : "#ef4444",
                  }}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              Detailed subject-wise results are available from the school or through the exam results module.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No exam results recorded yet.</p>
        )}
      </div>

      {/* Fee breakdown */}
      <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Fee Breakdown</h2>
          <Link href="/fee-payments">
            <span className="text-xs text-[#1e3a5f] hover:underline cursor-pointer font-medium">Manage fees →</span>
          </Link>
        </div>

        {childInvoices.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-red-50 border border-red-100 p-3 text-center">
                <p className="text-[11px] text-red-600 font-medium uppercase tracking-wide">Outstanding</p>
                <p className="text-lg font-bold text-red-700 mt-0.5">PKR {invoiceDue.toLocaleString()}</p>
              </div>
              <div className="rounded-xl bg-green-50 border border-green-100 p-3 text-center">
                <p className="text-[11px] text-green-600 font-medium uppercase tracking-wide">Paid</p>
                <p className="text-lg font-bold text-green-700 mt-0.5">
                  PKR {childInvoices.reduce((s, i) => s + i.amountPaid, 0).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {childInvoices.slice(0, 5).map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-2 py-2 border-b last:border-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Receipt size={14} className="text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{inv.description}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-xs font-bold ${inv.status === "paid" ? "text-green-600" : "text-red-600"}`}>
                      PKR {inv.amount.toLocaleString()}
                    </p>
                    <span className={`text-[10px] px-1.5 py-px rounded-full ${
                      inv.status === "paid" ? "bg-green-100 text-green-700" :
                      inv.status === "partial" ? "bg-yellow-100 text-yellow-700" :
                      "bg-red-100 text-red-700"
                    }`}>
                      {inv.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No fee records found. Contact the school office.</p>
        )}
      </div>

      {/* Class info */}
      <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-2">
        <h2 className="text-base font-bold">Class &amp; Timetable</h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Class:</span>
          <span className="font-semibold text-sm">{child.className ?? "Not assigned"}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Detailed timetable is available from the class teacher or school administration.
        </p>
      </div>
    </div>
  );
}
