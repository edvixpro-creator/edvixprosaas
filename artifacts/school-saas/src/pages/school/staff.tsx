import { useState } from "react";
import { useLocation } from "wouter";
import {
  Building2, Users, Layers, UserCog, CalendarCheck, Clock4,
  DollarSign, ClipboardList, BarChart2, FileText, Bell,
  ShieldCheck, BadgeCheck, LogOut, Bot, ChevronRight, Settings2, Search
} from "lucide-react";
import { Input } from "@/components/ui/input";

const HR_SECTIONS = [
  {
    id: "organization",
    title: "Organization Settings",
    icon: Building2,
    color: "bg-blue-50",
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    accent: "#2563eb",
    items: ["Company / School Information", "Branch / Campus Management", "HR Policy Settings", "Working Days Configuration", "Office Timings"],
  },
  {
    id: "designations",
    title: "Employee Designations",
    icon: BadgeCheck,
    color: "bg-violet-50",
    iconBg: "bg-violet-100",
    iconColor: "text-violet-600",
    accent: "#7c3aed",
    items: ["Create Designations", "Department-wise Designations", "Hierarchy Levels", "Reporting Structure"],
  },
  {
    id: "departments",
    title: "Departments Management",
    icon: Layers,
    color: "bg-indigo-50",
    iconBg: "bg-indigo-100",
    iconColor: "text-indigo-600",
    accent: "#4338ca",
    items: ["Add / Edit Departments", "Department Heads Assignment", "Department Codes"],
  },
  {
    id: "employee-types",
    title: "Employee Types",
    icon: Users,
    color: "bg-cyan-50",
    iconBg: "bg-cyan-100",
    iconColor: "text-cyan-600",
    accent: "#0891b2",
    items: ["Permanent Staff", "Contract Staff", "Visiting Staff", "Part-Time Staff", "Interns"],
  },
  {
    id: "leave",
    title: "Leave Settings",
    icon: CalendarCheck,
    color: "bg-teal-50",
    iconBg: "bg-teal-100",
    iconColor: "text-teal-600",
    accent: "#0d9488",
    items: ["Casual Leave", "Sick Leave", "Annual Leave", "Maternity / Paternity Leave", "Leave Quota Rules", "Leave Approval Workflow"],
  },
  {
    id: "attendance",
    title: "Attendance Settings",
    icon: Clock4,
    color: "bg-orange-50",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    accent: "#ea580c",
    items: ["Attendance Methods", "Late Arrival Rules", "Early Departure Rules", "Half Day Rules", "Overtime Settings", "Biometric Integration"],
  },
  {
    id: "payroll",
    title: "Payroll Settings",
    icon: DollarSign,
    color: "bg-green-50",
    iconBg: "bg-green-100",
    iconColor: "text-green-600",
    accent: "#16a34a",
    items: ["Salary Components", "Allowances Setup", "Deductions Setup", "Tax Settings", "Overtime Rates", "Full / Partial Salary Hold", "Salary Release Settings"],
    href: "/payroll?tab=policy",
  },
  {
    id: "recruitment",
    title: "Recruitment Settings",
    icon: ClipboardList,
    color: "bg-sky-50",
    iconBg: "bg-sky-100",
    iconColor: "text-sky-600",
    accent: "#0284c7",
    items: ["Vacancy Categories", "Interview Stages", "Applicant Statuses", "Hiring Workflow"],
  },
  {
    id: "performance",
    title: "Performance Settings",
    icon: BarChart2,
    color: "bg-yellow-50",
    iconBg: "bg-yellow-100",
    iconColor: "text-yellow-600",
    accent: "#ca8a04",
    items: ["KPI Configuration", "Appraisal Templates", "Performance Rating Scales"],
  },
  {
    id: "documents",
    title: "Document Settings",
    icon: FileText,
    color: "bg-rose-50",
    iconBg: "bg-rose-100",
    iconColor: "text-rose-600",
    accent: "#e11d48",
    items: ["Required Employee Documents", "Document Expiry Alerts", "Verification Status"],
  },
  {
    id: "notifications",
    title: "Notification Settings",
    icon: Bell,
    color: "bg-amber-50",
    iconBg: "bg-amber-100",
    iconColor: "text-amber-600",
    accent: "#d97706",
    items: ["Email Notifications", "SMS Notifications", "WhatsApp Notifications", "HR Alerts & Reminders"],
  },
  {
    id: "permissions",
    title: "User Roles & Permissions",
    icon: ShieldCheck,
    color: "bg-slate-50",
    iconBg: "bg-slate-100",
    iconColor: "text-slate-600",
    accent: "#475569",
    items: ["HR Manager Permissions", "Principal Permissions", "Accounts Permissions", "Employee Self-Service Permissions"],
  },
  {
    id: "employee-id",
    title: "Employee ID Settings",
    icon: UserCog,
    color: "bg-purple-50",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    accent: "#9333ea",
    items: ["Auto Employee Code Generation", "Employee Card Templates", "Barcode / QR Code Settings"],
  },
  {
    id: "separation",
    title: "Separation & Exit Settings",
    icon: LogOut,
    color: "bg-red-50",
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    accent: "#dc2626",
    items: ["Resignation Workflow", "Clearance Process", "Final Settlement Rules", "Experience Certificate Templates"],
  },
  {
    id: "ai-hr",
    title: "AI HR Assistant",
    icon: Bot,
    color: "bg-fuchsia-50",
    iconBg: "bg-fuchsia-100",
    iconColor: "text-fuchsia-600",
    accent: "#a21caf",
    items: ["AI Recruitment Screening", "AI Job Description Generator", "AI Performance Review Generator", "AI HR Policy Generator", "Urdu & English Support"],
    badge: "AI",
  },
];

export default function HRSettingsPage() {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");

  const filtered = search.trim()
    ? HR_SECTIONS.filter(
        (s) =>
          s.title.toLowerCase().includes(search.toLowerCase()) ||
          s.items.some((item) => item.toLowerCase().includes(search.toLowerCase()))
      )
    : HR_SECTIONS;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#1e3a5f]">
            <Settings2 className="text-white" size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold">HR Settings</h1>
            <p className="text-sm text-muted-foreground">Manage all human resource policies, rules and configurations</p>
          </div>
        </div>
        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settings…"
            className="pl-9 h-9 text-sm bg-white"
          />
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-16 text-muted-foreground text-sm">No settings found for "{search}"</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((section) => {
          const Icon = section.icon;
          return (
            <button
              key={section.id}
              onClick={() => setLocation(section.href ?? `/staff/settings/${section.id}`)}
              className="group text-left rounded-2xl border border-gray-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 overflow-hidden"
            >
              <div
                className={`px-4 py-3.5 flex items-center justify-between ${section.color}`}
                style={{ borderBottom: `2px solid ${section.accent}20` }}
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${section.iconBg}`}>
                    <Icon size={16} className={section.iconColor} />
                  </div>
                  <span className="text-sm font-semibold">{section.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  {section.badge && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-fuchsia-200 text-fuchsia-700 tracking-wide">
                      {section.badge}
                    </span>
                  )}
                  <ChevronRight
                    size={15}
                    className="text-muted-foreground group-hover:translate-x-0.5 transition-transform"
                  />
                </div>
              </div>

              <div className="px-4 py-3">
                <ul className="space-y-1.5">
                  {section.items.slice(0, 4).map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: section.accent }}
                      />
                      {item}
                    </li>
                  ))}
                  {section.items.length > 4 && (
                    <li className="text-xs text-muted-foreground italic pl-3.5">
                      +{section.items.length - 4} more…
                    </li>
                  )}
                </ul>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
