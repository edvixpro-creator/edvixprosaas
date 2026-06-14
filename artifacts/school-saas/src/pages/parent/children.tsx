import { Link } from "wouter";
import { useGetParentChildren, getGetParentChildrenQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, ArrowRight, CheckCircle, AlertCircle } from "lucide-react";
import { RingProgress, EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

function attendanceRing(rate: number) {
  if (rate >= 90) return "#22c55e";
  if (rate >= 75) return "#f59e0b";
  return "#ef4444";
}

export default function ParentChildrenPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: children, isLoading } = useGetParentChildren({
    query: { queryKey: getGetParentChildrenQueryKey() },
  });
  if (!isEnabled("parent", "children")) return <ModuleDisabledPage />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Children</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Overview and quick links for each child</p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-52 rounded-2xl" />)}
        </div>
      ) : children && children.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {children.map((child) => (
            <div key={child.studentId} className="bg-white rounded-2xl border shadow-sm p-5 space-y-4">
              {/* Avatar + name */}
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-full bg-[#1e3a5f]/10 flex items-center justify-center shrink-0">
                  <Users size={20} className="text-[#1e3a5f]" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-foreground truncate">{child.name}</p>
                  <p className="text-xs text-muted-foreground">{child.className ?? "No class assigned"}</p>
                </div>
              </div>

              {/* Ring metrics */}
              <div className="flex items-center justify-around py-3 border-y">
                <RingProgress
                  value={child.attendanceRate}
                  max={100}
                  size={64}
                  color={attendanceRing(child.attendanceRate)}
                  label={`${child.attendanceRate}%`}
                  sub="Attend."
                />
                <RingProgress
                  value={child.averagePercent ?? 0}
                  max={100}
                  size={64}
                  color="#1e3a5f"
                  label={child.averagePercent != null ? `${child.averagePercent}%` : "—"}
                  sub="Average"
                />
                <div className="text-center">
                  <p className={`text-sm font-bold ${child.feesDue > 0 ? "text-red-600" : "text-green-600"}`}>
                    {child.feesDue > 0 ? `PKR ${child.feesDue.toLocaleString()}` : "Clear"}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Fees</p>
                </div>
              </div>

              {/* Badges */}
              <div className="flex flex-wrap gap-1.5">
                {child.attendanceRate >= 90 ? (
                  <span className="flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                    <CheckCircle size={9} /> Good attendance
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    <AlertCircle size={9} /> Needs attention
                  </span>
                )}
              </div>

              <Link href={`/children/${child.studentId}`}>
                <button type="button" className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1e3a5f] border border-[#1e3a5f]/20 rounded-lg py-2 hover:bg-[#1e3a5f]/5 transition-colors">
                  View Details <ArrowRight size={12} />
                </button>
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No children linked"
          sub="Your account has no children linked. Please contact the school administration."
          icon={<Users size={40} />}
        />
      )}
    </div>
  );
}
