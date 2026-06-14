import { useState } from "react";
import {
  LayoutDashboard, Users, UserPlus, MessageSquare, ChevronRight,
} from "lucide-react";
import DashboardPage from "./front-desk/dashboard";
import VisitorsPage from "./front-desk/visitors";
import InquiriesPage from "./front-desk/inquiries";
import ComplaintsPage from "./front-desk/complaints";

const NAV = [
  {
    group: "OVERVIEW",
    items: [{ id: "dashboard", label: "Dashboard", Icon: LayoutDashboard }],
  },
  {
    group: "VISITORS",
    items: [{ id: "visitors", label: "Visitor Register", Icon: Users }],
  },
  {
    group: "ADMISSIONS",
    items: [{ id: "inquiries", label: "Admission Inquiries", Icon: UserPlus }],
  },
  {
    group: "COMPLAINTS",
    items: [{ id: "complaints", label: "Complaints", Icon: MessageSquare }],
  },
];

export default function FrontDeskPage() {
  const [section, setSection] = useState("dashboard");

  function renderContent() {
    if (section === "dashboard") return <DashboardPage onNavigate={setSection} />;
    if (section === "visitors") return <VisitorsPage />;
    if (section === "inquiries") return <InquiriesPage />;
    if (section === "complaints") return <ComplaintsPage />;
    return null;
  }

  const activeLabel = NAV.flatMap(g => g.items).find(i => i.id === section)?.label ?? "";

  return (
    <div className="flex h-full min-h-0" style={{ minHeight: "calc(100vh - 80px)" }}>
      {/* Sidebar */}
      <aside className="w-52 bg-white border-r border-gray-200 flex-shrink-0 overflow-y-auto">
        <div className="px-4 py-4 border-b border-gray-100">
          <p className="text-xs font-bold text-[#1e3a5f] uppercase tracking-widest">Front Desk</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">EdvixPro ERP</p>
        </div>
        <nav className="p-2 space-y-3">
          {NAV.map(({ group, items }) => (
            <div key={group}>
              <p className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-widest">{group}</p>
              {items.map(({ id, label, Icon }) => {
                const active = section === id;
                return (
                  <button key={id} onClick={() => setSection(id)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors"
                    style={{ background: active ? "#eff6ff" : "transparent", color: active ? "#1e3a5f" : "#374151", fontWeight: active ? 700 : 500, fontSize: 13 }}>
                    <Icon size={15} style={{ color: active ? "#1e3a5f" : "#9ca3af", flexShrink: 0 }} />
                    <span className="flex-1 truncate">{label}</span>
                    {active && <ChevronRight size={13} style={{ color: "#1e3a5f", flexShrink: 0 }} />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <div className="px-5 py-3 border-b border-gray-200 bg-white flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Front Desk</span>
          <ChevronRight size={12} className="text-muted-foreground" />
          <span className="text-xs font-semibold text-[#1e3a5f]">{activeLabel}</span>
        </div>
        {renderContent()}
      </main>
    </div>
  );
}
