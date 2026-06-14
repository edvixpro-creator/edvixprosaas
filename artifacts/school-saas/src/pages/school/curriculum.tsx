import { useState } from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  LayoutDashboard, Layers, BookOpen, FileText,
  ClipboardList, BookMarked, BarChart2, Sparkles, ChevronRight, CalendarDays,
  GraduationCap,
} from "lucide-react";
import CurriculumOverview  from "./curriculum/overview";
import SessionTermsPage    from "./curriculum/session-terms";
import CurriculumMapsPage  from "./curriculum/maps";
import ChaptersPage        from "./curriculum/chapters";
import LessonPlansPage     from "./curriculum/lesson-plans";
import SyllabusTrackerPage from "./curriculum/tracker";
import ResourcesPage       from "./curriculum/resources";
import CurriculumReportsPage from "./curriculum/reports";
import AICurriculumAssistant from "./curriculum/ai-assistant";
import SubjectsPage        from "./curriculum/subjects";

interface CurriculumMap { id: string; title: string; subjectName?: string; className?: string; totalPeriods: number; completedPeriods: number; status: string; }

const NAV = [
  {
    group: "OVERVIEW",
    items: [{ id: "overview", label: "Dashboard", Icon: LayoutDashboard }],
  },
  {
    group: "PLANNING",
    items: [
      { id: "session-terms", label: "Session & Terms",       Icon: CalendarDays    },
      { id: "subjects",      label: "Subjects",              Icon: GraduationCap   },
      { id: "maps",          label: "Curriculum Maps",       Icon: Layers          },
      { id: "chapters",      label: "Chapters & Topics",     Icon: BookOpen        },
      { id: "lesson-plans",  label: "Lesson Plans",          Icon: FileText        },
    ],
  },
  {
    group: "TRACKING",
    items: [
      { id: "tracker",       label: "Syllabus Tracker",      Icon: ClipboardList },
      { id: "resources",     label: "Resource Library",      Icon: BookMarked    },
    ],
  },
  {
    group: "INSIGHTS",
    items: [
      { id: "reports",       label: "Reports & Analytics",   Icon: BarChart2  },
      { id: "ai-assistant",  label: "AI Assistant",          Icon: Sparkles   },
    ],
  },
];

const CURRICULUM_ROLE_MAP: Record<string, [string, string]> = {
  teacher: ["teacher", "curriculum"],
};

export default function CurriculumPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const [section, setSection] = useState("overview");
  const [drillMap, setDrillMap] = useState<CurriculumMap | null>(null);

  const check = CURRICULUM_ROLE_MAP[me?.activeRole ?? ""];
  if (check && !isEnabled(check[0], check[1])) return <ModuleDisabledPage />;

  const navigate = (s: string) => {
    if (s !== "chapters") setDrillMap(null);
    setSection(s);
  };

  const handleDrillIntoMap = (map: CurriculumMap) => {
    setDrillMap(map);
    setSection("chapters");
  };

  function renderContent() {
    switch (section) {
      case "overview":      return <CurriculumOverview onNavigate={navigate} />;
      case "session-terms": return <SessionTermsPage />;
      case "maps":          return <CurriculumMapsPage onDrill={handleDrillIntoMap} />;
      case "chapters":
        return drillMap
          ? <ChaptersPage map={drillMap} onBack={() => navigate("maps")} />
          : <div className="p-6 text-center text-gray-400">
              <BookOpen size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">Select a curriculum map first</p>
              <button
                className="mt-2 text-sm text-indigo-600 hover:underline"
                onClick={() => navigate("maps")}
              >
                Go to Curriculum Maps →
              </button>
            </div>;
      case "subjects":      return <SubjectsPage />;
      case "lesson-plans":  return <LessonPlansPage />;
      case "tracker":       return <SyllabusTrackerPage />;
      case "resources":     return <ResourcesPage />;
      case "reports":       return <CurriculumReportsPage />;
      case "ai-assistant":  return <AICurriculumAssistant />;
      default:              return <CurriculumOverview onNavigate={navigate} />;
    }
  }

  return (
    <div className="flex h-full min-h-0">
      {/* Sidebar */}
      <aside className="w-52 shrink-0 border-r border-gray-100 bg-gray-50/50 flex flex-col py-3 overflow-y-auto">
        {NAV.map(group => (
          <div key={group.group} className="mb-3">
            <p className="px-3 mb-1 text-[9px] font-semibold tracking-wider text-gray-400 uppercase">{group.group}</p>
            {group.items.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg mx-1 transition-colors ${
                  section === id
                    ? "bg-indigo-600 text-white font-medium"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
                style={{ width: "calc(100% - 8px)" }}
              >
                <Icon size={15} />
                <span className="truncate">{label}</span>
                {section === "chapters" && drillMap && id === "chapters" && (
                  <ChevronRight size={10} className="ml-auto opacity-60" />
                )}
              </button>
            ))}
          </div>
        ))}

        {/* Drill breadcrumb */}
        {drillMap && section === "chapters" && (
          <div className="mx-3 mt-2 p-2 bg-indigo-50 rounded-lg border border-indigo-100">
            <p className="text-[10px] text-indigo-500 font-medium mb-0.5">SELECTED MAP</p>
            <p className="text-xs text-indigo-800 font-medium truncate">{drillMap.title}</p>
            {drillMap.subjectName && <p className="text-[10px] text-indigo-600">{drillMap.subjectName}</p>}
          </div>
        )}
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-y-auto">
        {renderContent()}
      </main>
    </div>
  );
}
