import { useGetStudentAttendance, getGetStudentAttendanceQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckSquare } from "lucide-react";
import { AttendanceHeatmap, StatCard, EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

export default function StudentAttendancePage() {
  const { isEnabled } = useModuleVisibility();
  const { data: records, isLoading } = useGetStudentAttendance({
    query: { queryKey: getGetStudentAttendanceQueryKey() },
  });
  if (!isEnabled("student", "attendance")) return <ModuleDisabledPage />;

  const present = records?.filter(r => r.status === "present" || r.status === "late").length ?? 0;
  const absent = records?.filter(r => r.status === "absent").length ?? 0;
  const excused = records?.filter(r => r.status === "excused").length ?? 0;
  const total = records?.length ?? 0;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  const rateColor = rate >= 90 ? "#22c55e" : rate >= 75 ? "#f59e0b" : "#ef4444";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Attendance</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Daily attendance record and heatmap</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Attendance Rate" value={`${rate}%`}
              sub={rate >= 90 ? "Excellent" : rate >= 75 ? "Needs attention" : "Below threshold"}
              icon={<CheckSquare size={20} />} accent={rateColor} />
            <StatCard title="Days Present" value={present} sub="Including late"
              icon={<CheckSquare size={20} />} accent="#22c55e" />
            <StatCard title="Days Absent" value={absent} sub="Unexcused absences"
              icon={<CheckSquare size={20} />} accent="#ef4444" />
            <StatCard title="Excused" value={excused} sub="Approved absences"
              icon={<CheckSquare size={20} />} accent="#3b82f6" />
          </div>

          {/* Heatmap */}
          {records && records.length > 0 ? (
            <div className="bg-white rounded-2xl border shadow-sm p-5">
              <h2 className="text-base font-bold mb-4">Attendance Calendar</h2>
              <AttendanceHeatmap records={records.map(r => ({ date: r.date, status: r.status }))} />
            </div>
          ) : (
            <EmptyState
              title="No attendance records"
              sub="No attendance data has been recorded for you yet."
              icon={<CheckSquare size={40} />}
            />
          )}

          {/* Recent records table */}
          {records && records.length > 0 && (
            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b">
                <h2 className="text-base font-bold">Recent Records</h2>
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {[...records].reverse().slice(0, 30).map((r, idx) => {
                  const statusColors: Record<string, string> = {
                    present: "bg-green-100 text-green-700",
                    absent: "bg-red-100 text-red-700",
                    late: "bg-yellow-100 text-yellow-700",
                    excused: "bg-blue-100 text-blue-700",
                    unmarked: "bg-gray-100 text-gray-500",
                  };
                  return (
                    <div key={idx} className="flex items-center justify-between px-5 py-2.5">
                      <div>
                        <p className="text-sm font-medium">{new Date(r.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</p>
                        <p className="text-xs text-muted-foreground">{r.className ?? "—"}</p>
                      </div>
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${statusColors[r.status] ?? "bg-gray-100 text-gray-500"}`}>
                        {r.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
