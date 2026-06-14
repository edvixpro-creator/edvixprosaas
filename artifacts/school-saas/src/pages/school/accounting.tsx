import { useState } from "react";
import {
  LayoutDashboard, BookOpen, Landmark, FileText, BarChart3,
  Target, History, ChevronRight,
} from "lucide-react";
import DashboardPage  from "./accounting/dashboard";
import CoaPage        from "./accounting/coa";
import BanksPage      from "./accounting/banks";
import VouchersPage   from "./accounting/vouchers";
import ReportsPage    from "./accounting/reports";
import BudgetPage     from "./accounting/budget";
import AuditPage      from "./accounting/audit";

const NAV = [
  {
    group: "OVERVIEW",
    items: [{ id: "dashboard", label: "Dashboard", Icon: LayoutDashboard }],
  },
  {
    group: "LEDGER",
    items: [
      { id: "coa",   label: "Chart of Accounts",   Icon: BookOpen  },
      { id: "banks", label: "Bank & Cash Accounts", Icon: Landmark  },
    ],
  },
  {
    group: "TRANSACTIONS",
    items: [{ id: "vouchers", label: "Vouchers", Icon: FileText }],
  },
  {
    group: "REPORTS",
    items: [
      { id: "trial-balance",  label: "Trial Balance",  Icon: BarChart3 },
      { id: "general-ledger", label: "General Ledger", Icon: BarChart3 },
      { id: "profit-loss",    label: "Profit & Loss",  Icon: BarChart3 },
      { id: "balance-sheet",  label: "Balance Sheet",  Icon: BarChart3 },
      { id: "cash-flow",      label: "Cash Flow",      Icon: BarChart3 },
    ],
  },
  {
    group: "PLANNING",
    items: [{ id: "budget", label: "Budget Management", Icon: Target }],
  },
  {
    group: "ADMINISTRATION",
    items: [{ id: "audit", label: "Audit Trail", Icon: History }],
  },
];

const REPORT_TABS = ["trial-balance","general-ledger","profit-loss","balance-sheet","cash-flow"];

export default function AccountingPage() {
  const [section, setSection] = useState("dashboard");

  function renderContent() {
    if (section === "dashboard")  return <DashboardPage onNavigate={setSection} />;
    if (section === "coa")        return <CoaPage />;
    if (section === "banks")      return <BanksPage />;
    if (section === "vouchers")   return <VouchersPage />;
    if (REPORT_TABS.includes(section)) return <ReportsPage initialTab={section} />;
    if (section === "budget")     return <BudgetPage />;
    if (section === "audit")      return <AuditPage />;
    return null;
  }

  const activeLabel = NAV.flatMap((g) => g.items).find((i) => i.id === section)?.label || "";

  return (
    <div className="flex h-full min-h-0" style={{ minHeight: "calc(100vh - 80px)" }}>
      {/* Sidebar */}
      <aside className="w-52 bg-white border-r border-gray-200 flex-shrink-0 overflow-y-auto">
        {/* Header */}
        <div className="px-4 py-4 border-b border-gray-100">
          <p className="text-xs font-bold text-[#1e3a5f] uppercase tracking-widest">Accounting</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">EdvixPro ERP</p>
        </div>

        {/* Nav */}
        <nav className="p-2 space-y-3">
          {NAV.map(({ group, items }) => (
            <div key={group}>
              <p className="px-2 text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1">{group}</p>
              {items.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setSection(id)}
                  className={`w-full flex items-center gap-2 px-2 py-2 rounded-lg text-left text-sm transition-all ${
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

        {/* Footer */}
        <div className="mx-3 my-4 p-3 bg-gradient-to-br from-[#1e3a5f] to-[#2a5298] rounded-xl text-white text-center">
          <p className="text-[9px] font-semibold uppercase tracking-wide opacity-80 mb-1">Double-Entry</p>
          <p className="text-[10px] opacity-90">All transactions follow accrual accounting standards</p>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-4">
          <span className="text-[#1e3a5f] font-medium">Accounting</span>
          <ChevronRight size={11} />
          <span className="font-medium text-gray-700">{activeLabel}</span>
        </div>

        {renderContent()}
      </main>
    </div>
  );
}
