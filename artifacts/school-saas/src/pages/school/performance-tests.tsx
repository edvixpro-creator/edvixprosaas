import { useState } from "react";
import {
  LayoutDashboard, BarChart2, FileText, MessageSquare,
  TrendingUp, AlertCircle, Shield, Users, Send, Share2, ChevronRight, Activity,
} from "lucide-react";
import OverviewPage from "./performance/overview";
import MarksPage from "./performance/marks";
import RemarksPage from "./performance/remarks";
import OverallPage from "./performance/overall";
import MissingPage from "./performance/missing";
import PermissionsPage from "./performance/permissions";
import StudentSummaryPage from "./performance/student-summary";
import SendResultsPage from "./performance/send-results";
import SendOverallPage from "./performance/send-overall";
import StudentAnalysisPage from "./performance/student-analysis";

const NAV = [
  {
    group: "OVERVIEW",
    items: [
      { id: "overview", label: "Performance Overview", Icon: LayoutDashboard },
      { id: "analysis", label: "Performance Analysis", Icon: BarChart2 },
    ],
  },
  {
    group: "MARKS & RESULTS",
    items: [
      { id: "marks",   label: "Performance Marks",   Icon: FileText },
      { id: "remarks", label: "Performance Remarks", Icon: MessageSquare },
      { id: "overall", label: "Overall Performance", Icon: TrendingUp },
    ],
  },
  {
    group: "REPORTS",
    items: [
      { id: "missing",  label: "Missing Tests",    Icon: AlertCircle },
      { id: "summary",  label: "Students Summary", Icon: Users },
    ],
  },
  {
    group: "NOTIFICATIONS",
    items: [
      { id: "send-results", label: "Send Test Results",    Icon: Send },
      { id: "send-overall", label: "Send Overall Results", Icon: Share2 },
    ],
  },
  {
    group: "SETTINGS",
    items: [
      { id: "permissions", label: "Permissions", Icon: Shield },
    ],
  },
];

export default function PerformanceTestsPage() {
  const [section, setSection] = useState("overview");
  const [analysisStudentId, setAnalysisStudentId] = useState<string | null>(null);

  function navigateToAnalysis(studentId: string) {
    setAnalysisStudentId(studentId);
    setSection("analysis");
  }

  function renderContent() {
    if (section === "overview")      return <OverviewPage onNavigate={setSection} />;
    if (section === "marks")         return <MarksPage />;
    if (section === "remarks")       return <RemarksPage />;
    if (section === "analysis")      return <StudentAnalysisPage initialStudentId={analysisStudentId ?? undefined} />;
    if (section === "overall")       return <OverallPage onNavigateToAnalysis={navigateToAnalysis} />;
    if (section === "missing")       return <MissingPage />;
    if (section === "permissions")   return <PermissionsPage />;
    if (section === "summary")       return <StudentSummaryPage />;
    if (section === "send-results")      return <SendResultsPage />;
    if (section === "send-overall")      return <SendOverallPage />;
    return null;
  }

  const activeLabel = NAV.flatMap(g => g.items).find(i => i.id === section)?.label ?? "";

  return (
    <div className="flex h-full min-h-0" style={{ minHeight: "calc(100vh - 80px)" }}>
      <aside className="w-56 bg-white border-r border-gray-200 flex-shrink-0 overflow-y-auto">
        <div className="px-4 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-[#1e3a5f]" />
            <p className="text-xs font-bold text-[#1e3a5f] uppercase tracking-widest">Performance Tests</p>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">SchoolSphere ERP</p>
        </div>

        <nav className="p-2 space-y-3">
          {NAV.map(({ group, items }) => (
            <div key={group}>
              <p className="px-2 text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1">{group}</p>
              {items.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setSection(id)}
                  className={`w-full flex items-center gap-2 px-2 py-2 rounded-lg text-left transition-all ${
                    section === id
                      ? "bg-[#1e3a5f] text-white font-medium shadow-sm"
                      : "text-gray-600 hover:bg-gray-100 hover:text-[#1e3a5f]"
                  }`}
                >
                  <Icon size={14} className="shrink-0" />
                  <span className="truncate text-xs">{label}</span>
                  {section === id && <ChevronRight size={11} className="ml-auto shrink-0" />}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="mx-3 my-4 p-3 bg-gradient-to-br from-[#1e3a5f] to-[#2a5298] rounded-xl text-white text-center">
          <p className="text-[9px] font-semibold uppercase tracking-wide opacity-80 mb-1">Performance Tests</p>
          <p className="text-[10px] opacity-90">Track student performance across all tests & subjects</p>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-4">
          <span className="text-[#1e3a5f] font-medium">Performance Tests</span>
          <ChevronRight size={11} />
          <span className="font-medium text-gray-700">{activeLabel}</span>
        </div>
        {renderContent()}
      </main>
    </div>
  );
}
