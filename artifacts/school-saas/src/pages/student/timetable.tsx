import { useGetStudentTimetable, getGetStudentTimetableQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "lucide-react";
import { WeekCalendar, EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function StudentTimetablePage() {
  const { isEnabled } = useModuleVisibility();
  const { data: entries, isLoading } = useGetStudentTimetable({
    query: { queryKey: getGetStudentTimetableQueryKey() },
  });
  if (!isEnabled("student", "timetable")) return <ModuleDisabledPage />;

  const today = new Date().getDay();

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
        <div className="space-y-5">
          {/* Day summary pills */}
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day, idx) => {
              const count = (entries ?? []).filter((e) => e.dayOfWeek === idx).length;
              if (count === 0) return null;
              const isToday = idx === today;
              return (
                <div
                  key={day}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold border ${isToday ? "bg-[#1e3a5f] text-white border-[#1e3a5f]" : "bg-white text-foreground border-gray-200"}`}
                >
                  {day.slice(0, 3)} · {count} {count === 1 ? "class" : "classes"}
                  {isToday && <span className="ml-1 text-xs text-white/70">• Today</span>}
                </div>
              );
            })}
          </div>

          {/* Full week calendar */}
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <WeekCalendar entries={entries as any} showTeacher />
          </div>
        </div>
      ) : (
        <EmptyState
          title="No timetable"
          sub="Your class schedule has not been assigned yet."
          icon={<Calendar size={40} />}
        />
      )}
    </div>
  );
}
