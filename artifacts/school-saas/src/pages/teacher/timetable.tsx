import { useGetTimetable, getGetTimetableQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "lucide-react";
import { WeekCalendar, EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function TeacherTimetablePage() {
  const { isEnabled } = useModuleVisibility();
  const { data: entries, isLoading } = useGetTimetable(
    {},
    { query: { queryKey: getGetTimetableQueryKey({}) } },
  );
  if (!isEnabled("teacher", "timetable")) return <ModuleDisabledPage />;

  const today = new Date().getDay();
  const activeDays = DAYS.filter((_, i) => (entries ?? []).some((e) => e.dayOfWeek === i));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Timetable</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Weekly class schedule</p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : entries && entries.length > 0 ? (
        <div className="space-y-6">
          {/* Summary row */}
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {DAYS.map((day, idx) => {
              const count = (entries ?? []).filter((e) => e.dayOfWeek === idx).length;
              if (count === 0) return null;
              const isToday = idx === today;
              return (
                <div
                  key={day}
                  className={`rounded-xl border p-3 text-center ${isToday ? "border-[#1e3a5f] bg-[#1e3a5f] text-white" : "bg-white"}`}
                >
                  <p className={`text-xs font-bold uppercase tracking-wider ${isToday ? "text-white/80" : "text-muted-foreground"}`}>
                    {day.slice(0, 3)}
                  </p>
                  <p className={`text-2xl font-bold mt-1 ${isToday ? "text-white" : "text-foreground"}`}>{count}</p>
                  <p className={`text-[10px] mt-0.5 ${isToday ? "text-white/70" : "text-muted-foreground"}`}>
                    {count === 1 ? "class" : "classes"}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Week grid */}
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <WeekCalendar entries={entries as any} showClass />
          </div>
        </div>
      ) : (
        <EmptyState
          title="No timetable assigned"
          sub="Your weekly schedule has not been set up yet. Contact the administrator."
          icon={<Calendar size={40} />}
        />
      )}
    </div>
  );
}
