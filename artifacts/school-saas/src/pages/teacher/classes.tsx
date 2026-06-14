import { useGetTeacherClasses, getGetTeacherClassesQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, BookOpen, School, ClipboardCheck, PenLine } from "lucide-react";
import { EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import { Link } from "wouter";

const ACCENT_COLORS = [
  { bg: "#1e3a5f", light: "#1e3a5f1a" },
  { bg: "#0f766e", light: "#0f766e1a" },
  { bg: "#7c3aed", light: "#7c3aed1a" },
  { bg: "#b45309", light: "#b453091a" },
  { bg: "#be185d", light: "#be185d1a" },
  { bg: "#065f46", light: "#065f461a" },
];

export default function TeacherClassesPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: classes, isLoading } = useGetTeacherClasses({
    query: { queryKey: getGetTeacherClassesQueryKey() },
  });
  if (!isEnabled("teacher", "classes")) return <ModuleDisabledPage />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Classes</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {isLoading ? "Loading…" : `${classes?.length ?? 0} class${(classes?.length ?? 0) !== 1 ? "es" : ""} assigned`}
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-56 rounded-2xl" />)}
        </div>
      ) : classes && classes.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c, idx) => {
            const color = ACCENT_COLORS[idx % ACCENT_COLORS.length];
            return (
              <div key={c.id} className="bg-white rounded-2xl border shadow-sm p-5 space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: color.light }}
                  >
                    <School size={18} style={{ color: color.bg }} />
                  </div>
                  <span
                    className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                    style={{ background: color.light, color: color.bg }}
                  >
                    Grade {c.gradeLevel ?? "—"}
                  </span>
                </div>

                {/* Name */}
                <div>
                  <p className="font-bold text-base text-foreground leading-tight">{c.name}</p>
                  {c.section && (
                    <p className="text-xs text-muted-foreground mt-0.5">Section {c.section}</p>
                  )}
                  {c.classTeacherName && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Class Teacher: <span className="font-medium text-foreground">{c.classTeacherName}</span>
                    </p>
                  )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-gray-50 p-3 text-center">
                    <p className="text-xl font-bold text-foreground">{c.studentCount}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5 flex items-center justify-center gap-1">
                      <Users size={10} /> Students
                    </p>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-3 text-center">
                    <p className="text-xl font-bold text-foreground truncate text-sm">{c.academicYear ?? "—"}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5 flex items-center justify-center gap-1">
                      <BookOpen size={10} /> Year
                    </p>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link href={`/teacher/attendance?classId=${c.id}`}>
                    <button
                      type="button"
                      className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-2 rounded-lg border transition-colors"
                      style={{ color: "#0f766e", borderColor: "#0f766e40", background: "#0f766e0d" }}
                    >
                      <ClipboardCheck size={13} /> Mark Attendance
                    </button>
                  </Link>
                  <Link href={`/teacher/grades?classId=${c.id}`}>
                    <button
                      type="button"
                      className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-2 rounded-lg border transition-colors"
                      style={{ color: "#7c3aed", borderColor: "#7c3aed40", background: "#7c3aed0d" }}
                    >
                      <PenLine size={13} /> Enter Grades
                    </button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No classes assigned"
          sub="You have not been assigned as class teacher or subject teacher in any class yet."
          icon={<School size={40} />}
        />
      )}
    </div>
  );
}
