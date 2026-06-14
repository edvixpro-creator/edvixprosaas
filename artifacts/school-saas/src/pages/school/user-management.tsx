import React, { useState, useEffect, useRef, useMemo } from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Shield, Users, Key, ClipboardList, Lock, Link2, Bot,
  Plus, Pencil, Trash2, Check, X, Search, RefreshCw,
  ChevronDown, ChevronUp, Eye, EyeOff, Send, Globe, AlertTriangle,
  UserCheck, UserX, BadgeCheck, Download, Activity,
  TrendingUp, ShieldCheck, UserCog, Zap,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

// ─── i18n (Urdu / English) ────────────────────────────────────────────────────
const T: Record<string, Record<string, string>> = {
  en: {
    title: "User Management",
    subtitle: "Manage users, roles, permissions, security & activity",
    users: "Users", roles: "Roles", permissions: "Permissions",
    activityLogs: "Activity Logs", security: "Security",
    parentLinks: "Parent–Student Links", aiAssistant: "AI Assistant",
    searchPlaceholder: "Search by email or name…",
    addRole: "Add Role", editRole: "Edit Role", deleteRole: "Delete Role",
    roleName: "Role Name", roleDesc: "Description", roleColor: "Color",
    save: "Save", cancel: "Cancel", delete: "Delete", confirm: "Confirm",
    module: "Module", view: "View", create: "Create", edit: "Edit", del: "Delete",
    action: "Action", user: "User", date: "Date", ipAddress: "IP Address",
    active: "Active", inactive: "Inactive", suspended: "Suspended",
    role: "Role", status: "Status", email: "Email", name: "Name",
    deactivate: "Deactivate", activate: "Activate", removeUser: "Remove",
    linkedStudent: "Linked Student", link: "Link", unlink: "Unlink",
    twoFA: "Two-Factor Authentication",
    twoFADesc: "2FA is managed via Clerk. Admins can require 2FA for all school staff from Clerk Dashboard.",
    sessionMgmt: "Session Management",
    sessionDesc: "Active sessions are managed by Clerk. Users can revoke sessions from their account settings.",
    loginHistory: "Login History",
    loginHistoryDesc: "Login events are captured in Activity Logs. Filter by 'Authentication' module to view sign-in history.",
    passwordPolicy: "Password Policy",
    passwordPolicyDesc: "Password strength and reset policies are configured in Clerk Dashboard under 'Security' settings.",
    aiGreeting: "Hello! I'm your EdvixPro User Management assistant. Ask me anything about users, roles, permissions, or security.",
    aiPlaceholder: "Ask anything about user management…",
    send: "Send", typeMessage: "Type a message…",
    noLogs: "No activity logs yet.", noUsers: "No users found.", noRoles: "No roles yet.",
    createFirstRole: "Create your first custom role",
    admissionNo: "Adm#", changeRole: "Change Role",
    exportLogs: "Export CSV",
  },
  ur: {
    title: "صارف مینجمنٹ",
    subtitle: "صارفین، کردار، اجازتیں، سیکیورٹی اور سرگرمیاں منظم کریں",
    users: "صارفین", roles: "کردار", permissions: "اجازتیں",
    activityLogs: "سرگرمی لاگ", security: "سیکیورٹی",
    parentLinks: "والدین-طالب علم لنک", aiAssistant: "AI معاون",
    searchPlaceholder: "ای میل یا نام سے تلاش کریں…",
    addRole: "کردار شامل کریں", editRole: "کردار ترمیم", deleteRole: "کردار حذف",
    roleName: "کردار کا نام", roleDesc: "تفصیل", roleColor: "رنگ",
    save: "محفوظ", cancel: "منسوخ", delete: "حذف", confirm: "تصدیق",
    module: "ماڈیول", view: "دیکھیں", create: "بنائیں", edit: "ترمیم", del: "حذف",
    action: "عمل", user: "صارف", date: "تاریخ", ipAddress: "IP پتہ",
    active: "فعال", inactive: "غیر فعال", suspended: "معطل",
    role: "کردار", status: "حالت", email: "ای میل", name: "نام",
    deactivate: "غیر فعال کریں", activate: "فعال کریں", removeUser: "ہٹائیں",
    linkedStudent: "مربوط طالب علم", link: "لنک", unlink: "لنک ہٹائیں",
    twoFA: "دو عنصری تصدیق",
    twoFADesc: "2FA Clerk کے ذریعے منظم ہوتی ہے۔ ایڈمن Clerk Dashboard سے تمام عملے کے لیے 2FA لازمی کر سکتے ہیں۔",
    sessionMgmt: "سیشن مینجمنٹ",
    sessionDesc: "فعال سیشنز Clerk کے ذریعے منظم ہیں۔ صارفین اپنی اکاؤنٹ سیٹنگز سے سیشن منسوخ کر سکتے ہیں۔",
    loginHistory: "لاگن تاریخ",
    loginHistoryDesc: "لاگن واقعات سرگرمی لاگ میں محفوظ ہیں۔ 'Authentication' ماڈیول سے فلٹر کریں۔",
    passwordPolicy: "پاس ورڈ پالیسی",
    passwordPolicyDesc: "پاس ورڈ کی طاقت اور ری سیٹ پالیسیاں Clerk Dashboard کی 'Security' سیٹنگز میں ترتیب دی جاتی ہیں۔",
    aiGreeting: "السلام علیکم! میں EdvixPro صارف مینجمنٹ کا معاون ہوں۔ صارفین، کردار، اجازتوں یا سیکیورٹی کے بارے میں کچھ بھی پوچھیں۔",
    aiPlaceholder: "صارف مینجمنٹ کے بارے میں کچھ پوچھیں…",
    send: "بھیجیں", typeMessage: "پیغام لکھیں…",
    noLogs: "ابھی تک کوئی سرگرمی لاگ نہیں۔", noUsers: "کوئی صارف نہیں ملا۔", noRoles: "ابھی تک کوئی کردار نہیں۔",
    createFirstRole: "اپنا پہلا کردار بنائیں",
    admissionNo: "داخلہ#", changeRole: "کردار بدلیں",
    exportLogs: "CSV ڈاؤنلوڈ",
  },
};

const MODULES = [
  "Front Desk",
  "Students", "Staff", "Classes",
  "Attendance", "Fees",
  "Exams", "Curriculum", "Performance Tests",
  "Timetable", "Date Sheet",
  "Payroll", "Accounting",
  "PTM", "Circulars",
  "Messages", "Announcements",
  "User Management", "Settings",
];

const ROLE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#f97316", "#ec4899"];

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function apiFetch(path: string, opts?: RequestInit) {
  return fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts?.headers ?? {}) },
    credentials: "include",
  });
}

// ─── Role Status Badge ────────────────────────────────────────────────────────
function StatusBadge({ status, lang }: { status: string; lang: "en" | "ur" }) {
  const t = T[lang];
  const map: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    inactive: "bg-slate-100 text-slate-600 border-slate-200",
    suspended: "bg-red-100 text-red-700 border-red-200",
  };
  const labelMap: Record<string, string> = {
    active: t.active, inactive: t.inactive, suspended: t.suspended,
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${map[status] ?? "bg-slate-100 text-slate-600 border-slate-200"}`}>
      {labelMap[status] ?? status}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  const map: Record<string, string> = {
    school_admin: "bg-violet-100 text-violet-700",
    teacher: "bg-blue-100 text-blue-700",
    parent: "bg-amber-100 text-amber-700",
    student: "bg-emerald-100 text-emerald-700",
    staff: "bg-slate-100 text-slate-700",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${map[role] ?? "bg-indigo-100 text-indigo-700"}`}>
      {role.replace(/_/g, " ")}
    </span>
  );
}

// ─── Widgets ─────────────────────────────────────────────────────────────────
interface WidgetStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  customRoles: number;
  todayLogs: number;
  parentLinks: number;
  adminCount: number;
  teacherCount: number;
}

function useWidgetStats() {
  const [stats, setStats] = useState<WidgetStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes, logsRes, linksRes] = await Promise.all([
        apiFetch("/api/user-management/users"),
        apiFetch("/api/user-management/roles"),
        apiFetch("/api/user-management/activity-logs?limit=200"),
        apiFetch("/api/user-management/parent-links"),
      ]);
      const [users, roles, logs, links] = await Promise.all([
        usersRes.ok ? usersRes.json() : [],
        rolesRes.ok ? rolesRes.json() : [],
        logsRes.ok ? logsRes.json() : [],
        linksRes.ok ? linksRes.json() : [],
      ]);
      const today = new Date().toDateString();
      setStats({
        totalUsers: users.length,
        activeUsers: users.filter((u: any) => u.status === "active").length,
        suspendedUsers: users.filter((u: any) => u.status === "suspended").length,
        customRoles: roles.length,
        todayLogs: logs.filter((l: any) => new Date(l.createdAt).toDateString() === today).length,
        parentLinks: links.filter((l: any) => !!l.linkedStudentId).length,
        adminCount: users.filter((u: any) => u.role === "school_admin").length,
        teacherCount: users.filter((u: any) => u.role === "teacher").length,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  return { stats, loading, reload: load };
}

function WidgetRow({ lang, onTabChange }: { lang: "en" | "ur"; onTabChange: (tab: string) => void }) {
  const { stats, loading } = useWidgetStats();

  const widgets = [
    {
      label: lang === "ur" ? "کل صارفین" : "Total Users",
      value: stats?.totalUsers ?? 0,
      sub: lang === "ur" ? `${stats?.activeUsers ?? 0} فعال` : `${stats?.activeUsers ?? 0} active`,
      icon: Users,
      gradient: "from-violet-500 to-indigo-600",
      bg: "bg-violet-50",
      border: "border-violet-100",
      tab: "users",
      trend: stats && stats.totalUsers > 0 ? `+${stats.totalUsers}` : "—",
    },
    {
      label: lang === "ur" ? "منتظمین" : "Admins & Teachers",
      value: (stats?.adminCount ?? 0) + (stats?.teacherCount ?? 0),
      sub: lang === "ur" ? `${stats?.adminCount ?? 0} ایڈمن · ${stats?.teacherCount ?? 0} استاد` : `${stats?.adminCount ?? 0} admins · ${stats?.teacherCount ?? 0} teachers`,
      icon: UserCog,
      gradient: "from-blue-500 to-cyan-500",
      bg: "bg-blue-50",
      border: "border-blue-100",
      tab: "users",
      trend: null,
    },
    {
      label: lang === "ur" ? "معطل صارفین" : "Suspended",
      value: stats?.suspendedUsers ?? 0,
      sub: lang === "ur" ? "معطل اکاؤنٹس" : "Suspended accounts",
      icon: UserX,
      gradient: stats?.suspendedUsers ? "from-red-500 to-rose-600" : "from-slate-400 to-slate-500",
      bg: stats?.suspendedUsers ? "bg-red-50" : "bg-slate-50",
      border: stats?.suspendedUsers ? "border-red-100" : "border-slate-100",
      tab: "users",
      trend: null,
    },
    {
      label: lang === "ur" ? "اپنی مرضی کے کردار" : "Custom Roles",
      value: stats?.customRoles ?? 0,
      sub: lang === "ur" ? "اسکول کے کردار" : "School-defined roles",
      icon: Key,
      gradient: "from-amber-500 to-orange-500",
      bg: "bg-amber-50",
      border: "border-amber-100",
      tab: "roles",
      trend: null,
    },
    {
      label: lang === "ur" ? "آج کی سرگرمی" : "Today's Activity",
      value: stats?.todayLogs ?? 0,
      sub: lang === "ur" ? "آج کے واقعات" : "Events logged today",
      icon: Zap,
      gradient: "from-emerald-500 to-teal-500",
      bg: "bg-emerald-50",
      border: "border-emerald-100",
      tab: "logs",
      trend: null,
    },
    {
      label: lang === "ur" ? "والدین لنکس" : "Parent Links",
      value: stats?.parentLinks ?? 0,
      sub: lang === "ur" ? "طالب علموں سے جڑے" : "Linked to students",
      icon: Link2,
      gradient: "from-pink-500 to-rose-500",
      bg: "bg-pink-50",
      border: "border-pink-100",
      tab: "parent-links",
      trend: null,
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {widgets.map((w) => {
        const Icon = w.icon;
        return (
          <button
            key={w.label}
            onClick={() => onTabChange(w.tab)}
            className={`group text-left rounded-2xl border p-4 ${w.bg} ${w.border} hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${w.gradient} flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}>
                <Icon className="w-4 h-4 text-white" />
              </div>
              {w.trend && (
                <span className="text-xs font-medium text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                  {w.trend}
                </span>
              )}
            </div>
            <div className="space-y-0.5">
              {loading ? (
                <div className="h-7 w-10 bg-slate-200 rounded animate-pulse" />
              ) : (
                <p className="text-2xl font-extrabold text-slate-800 leading-none">{w.value}</p>
              )}
              <p className="text-xs font-semibold text-slate-600">{w.label}</p>
              <p className="text-xs text-slate-400 leading-tight">{w.sub}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function UserManagementPage() {
  const [lang, setLang] = useState<"en" | "ur">("en");
  const t = T[lang];
  const [activeTab, setActiveTab] = useState("users");
  const { toast } = useToast();

  const tabs = [
    { id: "users", label: t.users, icon: Users },
    { id: "roles", label: t.roles, icon: Key },
    { id: "permissions", label: t.permissions, icon: Shield },
    { id: "logs", label: t.activityLogs, icon: Activity },
    { id: "security", label: t.security, icon: Lock },
    { id: "parent-links", label: t.parentLinks, icon: Link2 },
    { id: "ai", label: t.aiAssistant, icon: Bot },
  ];

  return (
    <div className={`space-y-6 ${lang === "ur" ? "font-[Arial]" : ""}`} dir={lang === "ur" ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">{t.title}</h1>
            <p className="text-sm text-slate-500">{t.subtitle}</p>
          </div>
        </div>
        <button
          onClick={() => setLang(lang === "en" ? "ur" : "en")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
        >
          <Globe className="w-4 h-4" />
          {lang === "en" ? "اردو" : "English"}
        </button>
      </div>

      {/* Widgets */}
      <WidgetRow lang={lang} onTabChange={setActiveTab} />

      {/* Tab Pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                active
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-transparent shadow-md"
                  : "bg-white text-slate-600 border-slate-200 hover:border-violet-300 hover:text-violet-600"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "users" && <UsersTab t={t} lang={lang} toast={toast} />}
      {activeTab === "roles" && <RolesTab t={t} lang={lang} toast={toast} />}
      {activeTab === "permissions" && <PermissionsTab t={t} lang={lang} toast={toast} />}
      {activeTab === "logs" && <ActivityLogsTab t={t} lang={lang} />}
      {activeTab === "security" && <SecurityTab t={t} lang={lang} />}
      {activeTab === "parent-links" && <ParentLinksTab t={t} lang={lang} toast={toast} />}
      {activeTab === "ai" && <AIAssistantTab t={t} lang={lang} />}
    </div>
  );
}

// ─── Users Tab ────────────────────────────────────────────────────────────────
function UsersTab({ t, lang, toast }: any) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/user-management/users");
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter(
      (u) =>
        u.email?.toLowerCase().includes(q) ||
        u.firstName?.toLowerCase().includes(q) ||
        u.lastName?.toLowerCase().includes(q),
    );
  }, [users, search]);

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      const res = await apiFetch(`/api/user-management/users/${id}`, {
        method: "PUT",
        body: JSON.stringify({ role: editRole, status: editStatus }),
      });
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === id ? { ...u, role: editRole, status: editStatus } : u));
        setEditingId(null);
        toast({ title: "Saved", description: "User updated." });
      } else {
        toast({ title: "Error", description: "Could not save.", variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async (id: string, email: string) => {
    if (!confirm(`Remove ${email} from this school?`)) return;
    const res = await apiFetch(`/api/user-management/users/${id}`, { method: "DELETE" });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== id));
      toast({ title: "Removed", description: `${email} removed.` });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            className="pl-9 w-72"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button onClick={load} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
          <RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
              <th className="px-4 py-3 text-left font-semibold">#</th>
              <th className="px-4 py-3 text-left font-semibold">{t.name}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.email}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.role}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.status}</th>
              <th className="px-4 py-3 text-left font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-12 text-slate-400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-slate-400">{t.noUsers}</td></tr>
            ) : (
              filtered.map((u, i) => (
                <tr key={u.id} className="border-b border-slate-50 hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 text-slate-400">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-slate-700">
                    {u.firstName || u.lastName
                      ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()
                      : <span className="text-slate-400 italic">No name</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    {editingId === u.id ? (
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="border border-slate-300 rounded-md px-2 py-1 text-sm"
                      >
                        {["school_admin", "teacher", "parent", "student", "staff"].map((r) => (
                          <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
                        ))}
                      </select>
                    ) : (
                      <RoleBadge role={u.role} />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editingId === u.id ? (
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="border border-slate-300 rounded-md px-2 py-1 text-sm"
                      >
                        {["active", "inactive", "suspended"].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <StatusBadge status={u.status} lang={lang} />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {editingId === u.id ? (
                        <>
                          <button
                            onClick={() => saveEdit(u.id)}
                            disabled={saving}
                            className="p-1.5 rounded-md bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => { setEditingId(u.id); setEditRole(u.role); setEditStatus(u.status); }}
                            className="p-1.5 rounded-md bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors"
                            title={t.edit}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => removeUser(u.id, u.email)}
                            className="p-1.5 rounded-md bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                            title={t.removeUser}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="px-6 py-3 border-t border-slate-100 text-xs text-slate-400">
        {filtered.length} of {users.length} users
      </div>
    </div>
  );
}

// ─── Roles Tab ────────────────────────────────────────────────────────────────
function RolesTab({ t, lang, toast }: any) {
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [form, setForm] = useState({ name: "", description: "", color: "#6366f1" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/user-management/roles");
      if (res.ok) setRoles(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditingRole(null);
    setForm({ name: "", description: "", color: "#6366f1" });
    setShowForm(true);
  };

  const openEdit = (role: any) => {
    setEditingRole(role);
    setForm({ name: role.name, description: role.description ?? "", color: role.color ?? "#6366f1" });
    setShowForm(true);
  };

  const saveRole = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const url = editingRole
        ? `/api/user-management/roles/${editingRole.id}`
        : "/api/user-management/roles";
      const res = await apiFetch(url, {
        method: editingRole ? "PUT" : "POST",
        body: JSON.stringify(form),
      });
      if (res.ok) {
        await load();
        setShowForm(false);
        toast({ title: editingRole ? "Role updated" : "Role created" });
      } else {
        toast({ title: "Error", variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteRole = async (id: string) => {
    if (!confirm("Delete this role? This action cannot be undone.")) return;
    await apiFetch(`/api/user-management/roles/${id}`, { method: "DELETE" });
    setRoles((prev) => prev.filter((r) => r.id !== id));
    toast({ title: "Role deleted" });
  };

  const systemRoles = [
    { name: "School Admin", color: "#6366f1", description: "Full access to all school modules" },
    { name: "Teacher", color: "#10b981", description: "Access to classes, attendance, grades" },
    { name: "Parent", color: "#f59e0b", description: "View children's records and fees" },
    { name: "Student", color: "#06b6d4", description: "View own timetable, grades, fees" },
  ];

  return (
    <div className="space-y-5">
      {/* System Roles */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <h3 className="font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <BadgeCheck className="w-4 h-4 text-violet-500" /> System Roles
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {systemRoles.map((r) => (
            <div key={r.name} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/60">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: r.color + "22" }}>
                <Shield className="w-4 h-4" style={{ color: r.color }} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700">{r.name}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-tight">{r.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Roles */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-700">Custom Roles</h3>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium hover:opacity-90 transition-opacity shadow-sm"
          >
            <Plus className="w-4 h-4" /> {t.addRole}
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400">Loading…</div>
        ) : roles.length === 0 ? (
          <div className="py-14 flex flex-col items-center gap-3 text-slate-400">
            <Key className="w-10 h-10 opacity-30" />
            <p>{t.noRoles}</p>
            <button onClick={openCreate} className="text-sm text-violet-600 hover:underline">{t.createFirstRole}</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            {roles.map((role) => (
              <div key={role.id} className="flex items-start gap-3 p-4 rounded-xl border border-slate-100 hover:border-violet-200 transition-colors group">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: (role.color ?? "#6366f1") + "22" }}
                >
                  <Key className="w-4 h-4" style={{ color: role.color ?? "#6366f1" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-700 text-sm truncate">{role.name}</p>
                  {role.description && (
                    <p className="text-xs text-slate-500 mt-0.5 leading-tight line-clamp-2">{role.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(role)} className="p-1 rounded-md hover:bg-blue-100 text-blue-600">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteRole(role.id)} className="p-1 rounded-md hover:bg-red-100 text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Role Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-800 mb-5">
              {editingRole ? t.editRole : t.addRole}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{t.roleName} *</label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Lab Assistant"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{t.roleDesc}</label>
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief description of this role"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{t.roleColor}</label>
                <div className="flex items-center gap-2">
                  {ROLE_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setForm({ ...form, color: c })}
                      className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                      style={{
                        backgroundColor: c,
                        borderColor: form.color === c ? "#1e293b" : "transparent",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                {t.cancel}
              </button>
              <button
                onClick={saveRole}
                disabled={saving || !form.name.trim()}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50 hover:opacity-90"
              >
                {saving ? "Saving…" : t.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Portal Access Section ────────────────────────────────────────────────────
interface PortalModuleDef { key: string; label: string; desc: string; isDefault: boolean; }

const PORTAL_MODULE_DEFS: Record<string, PortalModuleDef[]> = {
  teacher: [
    { key: "classes",          label: "My Classes",        desc: "Classes assigned to the teacher",               isDefault: true },
    { key: "attendance",       label: "Mark Attendance",   desc: "Take daily class attendance",                   isDefault: true },
    { key: "grades",           label: "Grade Entry",       desc: "Enter and manage student exam grades",          isDefault: true },
    { key: "curriculum",       label: "Curriculum",        desc: "Lesson plans, maps and curriculum resources",   isDefault: true },
    { key: "timetable",        label: "Timetable",         desc: "Personal weekly timetable view",                isDefault: true },
    { key: "messages",         label: "Messages",          desc: "Internal messaging system",                     isDefault: true },
    { key: "announcements",    label: "Announcements",     desc: "School-wide announcements and notices",         isDefault: true },
    { key: "performance_tests",label: "Performance Tests", desc: "View and enter marks for performance tests",    isDefault: false },
    { key: "date_sheet",       label: "Date Sheet",        desc: "View exam date sheet and schedule",             isDefault: false },
    { key: "exam_results",     label: "Exam Results",      desc: "View and enter student exam results",           isDefault: false },
    { key: "payroll_view",     label: "Payroll View",      desc: "View own salary slips and payroll details",     isDefault: false },
    { key: "fee_view",         label: "Fee View",          desc: "View student fee status for own classes",       isDefault: false },
    { key: "student_profiles", label: "Student Profiles",  desc: "View student profiles in assigned classes",     isDefault: false },
    { key: "leave_requests",   label: "Leave Requests",    desc: "Submit and track leave applications",           isDefault: false },
    { key: "ptm",              label: "PTM",               desc: "View parent-teacher meeting schedule",          isDefault: false },
    { key: "add_test",         label: "Add Test",          desc: "Create and manage performance tests",           isDefault: false },
  ],
  student: [
    { key: "timetable",     label: "Timetable",         desc: "Personal class schedule for the week",          isDefault: true },
    { key: "attendance",    label: "Attendance",        desc: "Personal attendance history and heatmap",       isDefault: true },
    { key: "grades",        label: "Grades",            desc: "View exam results and report cards",            isDefault: true },
    { key: "fees",          label: "Fees",              desc: "View fee challans and payment history",         isDefault: true },
    { key: "messages",      label: "Messages",          desc: "Internal messaging system",                     isDefault: true },
    { key: "announcements", label: "Announcements",     desc: "School-wide announcements and notices",         isDefault: true },
    { key: "performance",   label: "Performance Tests", desc: "View own performance test results",             isDefault: false },
    { key: "date_sheet",    label: "Date Sheet",        desc: "View exam date sheet and schedule",             isDefault: false },
    { key: "certificates",  label: "Certificates",      desc: "Download certificates",                        isDefault: false },
  ],
  parent: [
    { key: "children",         label: "My Children",       desc: "View attendance, grades and profile of each child", isDefault: true },
    { key: "fee_payments",     label: "Fee Payments",      desc: "View and pay outstanding fee invoices",             isDefault: true },
    { key: "messages",         label: "Messages",          desc: "Internal messaging system",                         isDefault: true },
    { key: "announcements",    label: "Announcements",     desc: "School-wide announcements and notices",             isDefault: true },
    { key: "attendance_view",  label: "Attendance View",   desc: "View child's daily attendance records",             isDefault: false },
    { key: "performance_view", label: "Performance Tests", desc: "View child's performance test results",             isDefault: false },
    { key: "date_sheet",       label: "Date Sheet",        desc: "View exam schedule for child's class",              isDefault: false },
    { key: "timetable",        label: "Timetable",         desc: "View child's class timetable",                      isDefault: false },
    { key: "ptm",              label: "PTM",               desc: "View parent-teacher meeting schedule",              isDefault: false },
  ],
};

const PORTAL_TABS = [
  { role: "teacher" as const, label: "Teacher Portal", emoji: "📚" },
  { role: "student" as const, label: "Student Portal", emoji: "🎓" },
  { role: "parent"  as const, label: "Parent Portal",  emoji: "👨‍👩‍👦" },
];

function PortalAccessSection({ toast }: { toast: any }) {
  const [activeRole, setActiveRole] = useState<"teacher" | "student" | "parent">("teacher");
  const [saving, setSaving] = useState(false);
  const [localToggles, setLocalToggles] = useState<Record<string, Record<string, boolean>>>({});

  const { data: visData, refetch } = useQuery<{ visibility: Record<string, Record<string, boolean>> }>({
    queryKey: ["modules-visibility-portal"],
    queryFn: () => apiFetch("/api/modules/visibility").then(r => r.json()),
  });

  useEffect(() => {
    if (!visData) return;
    const merged: Record<string, Record<string, boolean>> = {};
    for (const roleKey of ["teacher", "student", "parent"] as const) {
      merged[roleKey] = {};
      for (const mod of PORTAL_MODULE_DEFS[roleKey]) {
        merged[roleKey][mod.key] = visData.visibility?.[roleKey]?.[mod.key] ?? mod.isDefault;
      }
    }
    setLocalToggles(merged);
  }, [visData]);

  const toggle = (role: string, key: string) =>
    setLocalToggles(prev => ({ ...prev, [role]: { ...prev[role], [key]: !prev[role]?.[key] } }));

  const save = async () => {
    setSaving(true);
    const updates: { role: string; moduleKey: string; enabled: boolean }[] = [];
    for (const roleKey of ["teacher", "student", "parent"] as const) {
      for (const mod of PORTAL_MODULE_DEFS[roleKey]) {
        updates.push({ role: roleKey, moduleKey: mod.key, enabled: localToggles[roleKey]?.[mod.key] ?? mod.isDefault });
      }
    }
    const res = await apiFetch("/api/modules/visibility", { method: "PATCH", body: JSON.stringify({ updates }) });
    setSaving(false);
    if (res.ok) { refetch(); toast({ title: "Portal access saved" }); }
    else toast({ title: "Failed to save portal access", variant: "destructive" });
  };

  const mods = PORTAL_MODULE_DEFS[activeRole] ?? [];
  const onCount = mods.filter(m => localToggles[activeRole]?.[m.key] ?? m.isDefault).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden mt-6">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-semibold text-slate-700">Portal Access</h3>
          <p className="text-xs text-slate-400 mt-0.5">Control which modules each portal role can see</p>
        </div>
        <button onClick={save} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50">
          <Check className="w-4 h-4" /> {saving ? "Saving…" : "Save Access"}
        </button>
      </div>

      <div className="flex border-b border-slate-100 px-4 pt-2 gap-1">
        {PORTAL_TABS.map(tab => (
          <button key={tab.role} onClick={() => setActiveRole(tab.role)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeRole === tab.role ? "bg-white border border-b-white border-slate-200 text-violet-700 -mb-px" : "text-slate-500 hover:text-slate-700"}`}>
            {tab.emoji} {tab.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs text-slate-500"><span className="font-semibold text-slate-700">{onCount}</span> / {mods.length} modules enabled</p>
          <button onClick={() => {
            const all = mods.every(m => localToggles[activeRole]?.[m.key] ?? m.isDefault);
            setLocalToggles(prev => ({ ...prev, [activeRole]: Object.fromEntries(mods.map(m => [m.key, !all])) }));
          }} className="text-xs px-2 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50">
            {mods.every(m => localToggles[activeRole]?.[m.key] ?? m.isDefault) ? "Disable All" : "Enable All"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {mods.map(mod => {
            const enabled = localToggles[activeRole]?.[mod.key] ?? mod.isDefault;
            return (
              <div key={mod.key} onClick={() => toggle(activeRole, mod.key)}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${enabled ? "bg-white border-violet-200 shadow-sm" : "bg-slate-50 border-slate-100 opacity-60"}`}>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm ${enabled ? "bg-violet-100 text-violet-600" : "bg-slate-200 text-slate-400"}`}>
                  {mod.label.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 truncate">{mod.label}</p>
                  <p className="text-[11px] text-slate-400 truncate">{mod.desc}</p>
                </div>
                <div className={`w-9 h-5 rounded-full transition-colors shrink-0 relative ${enabled ? "bg-violet-600" : "bg-slate-300"}`}>
                  <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${enabled ? "translate-x-4" : "translate-x-0.5"}`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Permissions Tab ──────────────────────────────────────────────────────────
function PermissionsTab({ t, lang, toast }: any) {
  const [roles, setRoles] = useState<any[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [perms, setPerms] = useState<Record<string, { canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean }>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/user-management/roles")
      .then((r) => r.json())
      .then(setRoles);
  }, []);

  useEffect(() => {
    if (!selectedRoleId) return;
    setLoading(true);
    apiFetch(`/api/user-management/roles/${selectedRoleId}/permissions`)
      .then((r) => r.json())
      .then((data: any[]) => {
        const map: Record<string, any> = {};
        for (const p of data) {
          map[p.module] = { canView: p.canView, canCreate: p.canCreate, canEdit: p.canEdit, canDelete: p.canDelete };
        }
        for (const mod of MODULES) {
          if (!map[mod]) map[mod] = { canView: false, canCreate: false, canEdit: false, canDelete: false };
        }
        setPerms(map);
      })
      .finally(() => setLoading(false));
  }, [selectedRoleId]);

  const FIELDS = ["canView", "canCreate", "canEdit", "canDelete"] as const;

  const toggle = (mod: string, field: string) => {
    setPerms((prev) => ({
      ...prev,
      [mod]: { ...prev[mod], [field]: !(prev[mod] as any)[field] },
    }));
  };

  const isAllChecked = (field: string) =>
    MODULES.every((mod) => (perms[mod] as any)?.[field] === true);

  const isAllGlobalChecked = () =>
    FIELDS.every((f) => isAllChecked(f));

  const toggleAll = (field: string) => {
    const allOn = isAllChecked(field);
    setPerms((prev) => {
      const next = { ...prev };
      for (const mod of MODULES) {
        next[mod] = { ...next[mod], [field]: !allOn };
      }
      return next;
    });
  };

  const toggleAllGlobal = () => {
    const allOn = isAllGlobalChecked();
    setPerms((prev) => {
      const next = { ...prev };
      for (const mod of MODULES) {
        next[mod] = { canView: !allOn, canCreate: !allOn, canEdit: !allOn, canDelete: !allOn };
      }
      return next;
    });
  };

  const isRowAllChecked = (mod: string) =>
    FIELDS.every((f) => (perms[mod] as any)?.[f] === true);

  const toggleRow = (mod: string) => {
    const allOn = isRowAllChecked(mod);
    setPerms((prev) => ({
      ...prev,
      [mod]: { canView: !allOn, canCreate: !allOn, canEdit: !allOn, canDelete: !allOn },
    }));
  };

  const savePerms = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    const permissions = MODULES.map((mod) => ({
      module: mod,
      canView: perms[mod]?.canView ?? false,
      canCreate: perms[mod]?.canCreate ?? false,
      canEdit: perms[mod]?.canEdit ?? false,
      canDelete: perms[mod]?.canDelete ?? false,
    }));
    const res = await apiFetch(`/api/user-management/roles/${selectedRoleId}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissions }),
    });
    setSaving(false);
    if (res.ok) {
      toast({ title: "Permissions saved" });
    } else {
      toast({ title: "Error saving permissions", variant: "destructive" });
    }
  };

  const COL_FIELDS = [
    { field: "canView",   label: t.view },
    { field: "canCreate", label: t.create },
    { field: "canEdit",   label: t.edit },
    { field: "canDelete", label: t.del },
  ];

  const CheckBtn = ({ checked, onClick }: { checked: boolean; onClick: () => void }) => (
    <button
      onClick={onClick}
      className={`w-7 h-7 rounded-md flex items-center justify-center mx-auto transition-all ${
        checked
          ? "bg-emerald-100 text-emerald-600 hover:bg-emerald-200"
          : "bg-slate-100 text-slate-300 hover:bg-slate-200"
      }`}
    >
      <Check className="w-4 h-4" />
    </button>
  );

  return (
    <>
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-slate-700">Custom Role Permissions</h3>
          <select
            value={selectedRoleId ?? ""}
            onChange={(e) => setSelectedRoleId(e.target.value || null)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
          >
            <option value="">Select custom role…</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        {selectedRoleId && (
          <button
            onClick={savePerms}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50"
          >
            <Check className="w-4 h-4" /> {saving ? "Saving…" : t.save}
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 px-6 pb-2 pt-0">Configure what each custom role can do across modules</p>
      {!selectedRoleId ? (
        <div className="py-6 flex flex-col items-center gap-3 text-slate-400">
          <Shield className="w-10 h-10 opacity-30" />
          <p>Select a custom role to configure module-wise permissions</p>
          {roles.length === 0 && <p className="text-sm text-amber-600">Create a custom role first from the Roles tab</p>}
        </div>
      ) : loading ? (
        <div className="py-12 text-center text-slate-400">Loading…</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm table-fixed">
            <colgroup>
              <col className="w-48" />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-24" />
            </colgroup>
            <thead>
              {/* Column title row */}
              <tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
                <th className="px-4 py-3 text-left font-semibold">{t.module}</th>
                {COL_FIELDS.map(({ field, label }) => (
                  <th key={field} className="py-3 text-center font-semibold">{label}</th>
                ))}
                <th className="py-3 text-center font-semibold text-violet-300">All</th>
              </tr>
              {/* Select-All row */}
              <tr className="bg-slate-100 border-b border-slate-200">
                <td className="px-4 py-2">
                  <button
                    onClick={toggleAllGlobal}
                    title={isAllGlobalChecked() ? "Deselect all permissions" : "Select all permissions"}
                    className={`flex items-center gap-2 group transition-all`}
                  >
                    <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 border-2 transition-all ${
                      isAllGlobalChecked()
                        ? "bg-violet-600 border-violet-600 text-white"
                        : "bg-white border-slate-300 text-slate-300 group-hover:border-violet-400 group-hover:text-violet-400"
                    }`}>
                      <Check className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Select All
                    </span>
                  </button>
                </td>
                {COL_FIELDS.map(({ field }) => {
                  const allOn = isAllChecked(field);
                  return (
                    <td key={field} className="py-2">
                      <button
                        onClick={() => toggleAll(field)}
                        title={allOn ? "Deselect all" : "Select all"}
                        className={`w-7 h-7 rounded-md flex items-center justify-center mx-auto transition-all border-2 ${
                          allOn
                            ? "bg-violet-600 border-violet-600 text-white hover:bg-violet-700"
                            : "bg-white border-slate-300 text-slate-300 hover:border-violet-400 hover:text-violet-400"
                        }`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </td>
                  );
                })}
                <td className="py-2" />
              </tr>
            </thead>
            <tbody>
              {MODULES.map((mod, i) => (
                <tr
                  key={mod}
                  className={`border-b border-slate-50 hover:bg-violet-50/30 transition-colors ${
                    i % 2 === 0 ? "bg-white" : "bg-slate-50/40"
                  }`}
                >
                  <td className="px-4 py-2.5 font-medium text-slate-700">{mod}</td>
                  {COL_FIELDS.map(({ field }) => (
                    <td key={field} className="py-2.5">
                      <CheckBtn
                        checked={(perms[mod] as any)?.[field] ?? false}
                        onClick={() => toggle(mod, field)}
                      />
                    </td>
                  ))}
                  <td className="py-2.5">
                    <button
                      onClick={() => toggleRow(mod)}
                      title={isRowAllChecked(mod) ? "Deselect all for this module" : "Select all for this module"}
                      className={`w-7 h-7 rounded-md flex items-center justify-center mx-auto transition-all border-2 ${
                        isRowAllChecked(mod)
                          ? "bg-emerald-500 border-emerald-500 text-white hover:bg-emerald-600"
                          : "bg-white border-slate-300 text-slate-300 hover:border-emerald-400 hover:text-emerald-400"
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
    <PortalAccessSection toast={toast} />
    </>
  );
}


// ─── Activity Logs Tab ────────────────────────────────────────────────────────
function ActivityLogsTab({ t, lang }: any) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modFilter, setModFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/user-management/activity-logs?limit=200");
      if (res.ok) setLogs(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      const matchMod = modFilter === "all" || l.module === modFilter;
      const q = search.toLowerCase();
      const matchQ = !q || l.action?.toLowerCase().includes(q) || l.userEmail?.toLowerCase().includes(q) || l.userName?.toLowerCase().includes(q);
      return matchMod && matchQ;
    });
  }, [logs, search, modFilter]);

  const uniqueModules = useMemo(() => [...new Set(logs.map((l) => l.module).filter(Boolean))], [logs]);

  const exportCsv = () => {
    const rows = [["User", "Email", "Action", "Module", "Details", "IP", "Date"]];
    for (const l of filtered) {
      rows.push([l.userName ?? "", l.userEmail ?? "", l.action, l.module ?? "", l.details ?? "", l.ipAddress ?? "", new Date(l.createdAt).toLocaleString()]);
    }
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `activity-logs-${Date.now()}.csv`;
    a.click();
  };

  const moduleColors: Record<string, string> = {
    "User Management": "bg-violet-100 text-violet-700",
    "Role Management": "bg-indigo-100 text-indigo-700",
    "Permission Management": "bg-blue-100 text-blue-700",
    "Authentication": "bg-amber-100 text-amber-700",
    "Parent-Student Linking": "bg-emerald-100 text-emerald-700",
    "General": "bg-slate-100 text-slate-600",
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              className="pl-9 w-56"
              placeholder="Search logs…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={modFilter}
            onChange={(e) => setModFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
          >
            <option value="all">All Modules</option>
            {uniqueModules.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">{filtered.length} entries</span>
          <button
            onClick={exportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> {t.exportLogs}
          </button>
          <button onClick={load} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50">
            <RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
              <th className="px-4 py-3 text-left font-semibold">{t.user}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.action}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.module}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.ipAddress}</th>
              <th className="px-4 py-3 text-left font-semibold">{t.date}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="text-center py-12 text-slate-400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-slate-400">{t.noLogs}</td></tr>
            ) : (
              filtered.map((log) => (
                <tr key={log.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-slate-700 text-sm">{log.userName || "—"}</p>
                      <p className="text-xs text-slate-400">{log.userEmail || "—"}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{log.action}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${moduleColors[log.module] ?? "bg-slate-100 text-slate-600"}`}>
                      {log.module ?? "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 font-mono text-xs">{log.ipAddress || "—"}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                    {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Security Tab ─────────────────────────────────────────────────────────────
function SecurityTab({ t, lang }: any) {
  const items = [
    {
      icon: Lock,
      title: t.twoFA,
      desc: t.twoFADesc,
      color: "from-violet-500 to-indigo-500",
      bg: "bg-violet-50 border-violet-100",
      link: "https://dashboard.clerk.com",
    },
    {
      icon: Activity,
      title: t.sessionMgmt,
      desc: t.sessionDesc,
      color: "from-blue-500 to-cyan-500",
      bg: "bg-blue-50 border-blue-100",
      link: null,
    },
    {
      icon: ClipboardList,
      title: t.loginHistory,
      desc: t.loginHistoryDesc,
      color: "from-emerald-500 to-teal-500",
      bg: "bg-emerald-50 border-emerald-100",
      link: null,
    },
    {
      icon: Key,
      title: t.passwordPolicy,
      desc: t.passwordPolicyDesc,
      color: "from-amber-500 to-orange-500",
      bg: "bg-amber-50 border-amber-100",
      link: "https://dashboard.clerk.com",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className={`rounded-2xl border p-5 ${item.bg}`}>
              <div className="flex items-start gap-4">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-800 mb-1">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  {item.link && (
                    <a href={item.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-violet-600 hover:underline">
                      Open Clerk Dashboard →
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Security checklist */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <h3 className="font-semibold text-slate-700 mb-4">Security Checklist</h3>
        <div className="space-y-2.5">
          {[
            { label: "Clerk authentication configured", ok: true },
            { label: "HTTPS enforced via proxy", ok: true },
            { label: "Role-based access control enabled", ok: true },
            { label: "Activity logging active", ok: true },
            { label: "Custom 2FA policy (configure in Clerk)", ok: false },
            { label: "IP allowlist (configure in Clerk)", ok: false },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${item.ok ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"}`}>
                {item.ok ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              </div>
              <span className={`text-sm ${item.ok ? "text-slate-700" : "text-amber-700"}`}>{item.label}</span>
              {!item.ok && <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Action needed</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Parent Links Tab ─────────────────────────────────────────────────────────
function ParentLinksTab({ t, lang, toast }: any) {
  const [links, setLinks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [addingToId, setAddingToId] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [students, setStudents] = useState<any[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/user-management/parent-links");
      if (res.ok) setLinks(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    apiFetch("/api/students").then(r => r.ok ? r.json() : []).then((data) => {
      setStudents(Array.isArray(data) ? data : (data.students ?? []));
    }).catch(() => {});
  }, []);

  const addStudent = async (membershipId: string, studentId: string) => {
    setActionLoading(studentId);
    const res = await apiFetch(`/api/user-management/parent-links/${membershipId}/students`, {
      method: "POST",
      body: JSON.stringify({ studentId }),
    });
    setActionLoading(null);
    if (res.ok) {
      await load();
      setStudentSearch("");
      toast({ title: "Student linked" });
    } else {
      toast({ title: "Error linking student", variant: "destructive" });
    }
  };

  const removeStudent = async (membershipId: string, studentId: string) => {
    setActionLoading(studentId);
    const res = await apiFetch(`/api/user-management/parent-links/${membershipId}/students/${studentId}`, {
      method: "DELETE",
    });
    setActionLoading(null);
    if (res.ok) {
      await load();
      toast({ title: "Student unlinked" });
    } else {
      toast({ title: "Error unlinking student", variant: "destructive" });
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return links.filter((l) =>
      l.email?.toLowerCase().includes(q) ||
      (l.linkedStudents ?? []).some((s: any) =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.admissionNo?.toLowerCase().includes(q)
      )
    );
  }, [links, search]);

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
        <h3 className="font-semibold text-slate-700 flex items-center gap-2">
          <Link2 className="w-4 h-4 text-violet-500" /> Parent Accounts & Linked Students
        </h3>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input className="pl-9 w-56" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button onClick={load} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50">
            <RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
              <th className="px-4 py-3 text-left font-semibold w-8">#</th>
              <th className="px-4 py-3 text-left font-semibold">Parent Email</th>
              <th className="px-4 py-3 text-left font-semibold w-28">{t.status}</th>
              <th className="px-4 py-3 text-left font-semibold">Linked Students</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="text-center py-12 text-slate-400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-12 text-slate-400">
                  {links.length === 0 ? "No parent accounts found." : "No results match your search."}
                </td>
              </tr>
            ) : (
              filtered.map((link, i) => {
                const linkedStudents: any[] = link.linkedStudents ?? [];
                const alreadyLinkedIds = new Set(linkedStudents.map((s: any) => s.studentId));
                const isAdding = addingToId === link.id;

                return (
                  <tr key={link.id} className="border-b border-slate-50 hover:bg-slate-50/30 transition-colors align-top">
                    <td className="px-4 py-3 text-slate-400">{i + 1}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{link.email}</td>
                    <td className="px-4 py-3"><StatusBadge status={link.status} lang={lang} /></td>
                    <td className="px-4 py-3">
                      {/* Linked student pills */}
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {linkedStudents.length === 0 && !isAdding && (
                          <span className="text-slate-400 italic text-xs">No students linked yet</span>
                        )}
                        {linkedStudents.map((s: any) => (
                          <span key={s.studentId} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-medium">
                            {s.firstName} {s.lastName}
                            <span className="text-violet-400">· {s.admissionNo}</span>
                            <button
                              onClick={() => removeStudent(link.id, s.studentId)}
                              disabled={actionLoading === s.studentId}
                              className="ml-0.5 text-violet-300 hover:text-red-500 transition-colors disabled:opacity-50"
                              title="Remove link"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>

                      {/* Add student picker */}
                      {isAdding ? (
                        <div className="w-64">
                          <div className="flex items-center gap-1.5 border border-violet-300 rounded-lg px-2.5 py-1.5 bg-white ring-2 ring-violet-100">
                            <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <input
                              className="flex-1 text-xs outline-none bg-transparent text-slate-700 placeholder:text-slate-400 min-w-0"
                              placeholder="Search student by name…"
                              value={studentSearch}
                              onChange={(e) => setStudentSearch(e.target.value)}
                              autoFocus
                            />
                            <button
                              onClick={() => { setAddingToId(null); setStudentSearch(""); }}
                              className="text-slate-400 hover:text-red-400 flex-shrink-0"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="mt-1 border border-slate-200 rounded-xl shadow-md bg-white max-h-44 overflow-y-auto">
                            {(() => {
                              const q = studentSearch.toLowerCase();
                              const results = students
                                .filter(s =>
                                  !alreadyLinkedIds.has(s.id) && (
                                    !q ||
                                    `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
                                    (s.admissionNo ?? "").toLowerCase().includes(q)
                                  )
                                ).slice(0, 20);
                              return results.length === 0 ? (
                                <p className="px-3 py-3 text-xs text-slate-400 text-center">
                                  {students.length === 0 ? "Loading…" : "No more students to link"}
                                </p>
                              ) : results.map((s) => (
                                <button
                                  key={s.id}
                                  onClick={() => addStudent(link.id, s.id)}
                                  disabled={actionLoading === s.id}
                                  className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50 transition-colors border-b border-slate-50 last:border-0 text-slate-700 disabled:opacity-50"
                                >
                                  <span className="font-medium">{s.firstName} {s.lastName}</span>
                                  <span className="ml-2 text-slate-400">{s.admissionNo}</span>
                                </button>
                              ));
                            })()}
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setAddingToId(link.id); setStudentSearch(""); }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-100 text-violet-700 text-xs font-medium hover:bg-violet-200 transition-colors"
                        >
                          <Link2 className="w-3 h-3" /> Add Student
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="px-6 py-3 border-t border-slate-100 text-xs text-slate-400">
        {filtered.length} parent accounts
      </div>
    </div>
  );
}

// ─── AI Assistant Tab ─────────────────────────────────────────────────────────
function AIAssistantTab({ t, lang }: any) {
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([
    { role: "assistant", content: t.aiGreeting },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const newMessages = [...messages, { role: "user" as const, content: text }];
    setMessages(newMessages);
    setLoading(true);
    try {
      const res = await apiFetch("/api/user-management/ai-assist", {
        method: "POST",
        body: JSON.stringify({ messages: newMessages }),
      });
      const data = await res.json();
      setMessages([...newMessages, { role: "assistant", content: data.reply ?? "Sorry, I could not respond." }]);
    } catch {
      setMessages([...newMessages, { role: "assistant", content: "An error occurred. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = lang === "en"
    ? ["How do I invite a new teacher?", "What is the difference between roles and permissions?", "How do I link a parent to a student?", "How to view login history?"]
    : ["نئے استاد کو کیسے مدعو کریں؟", "کردار اور اجازتوں میں کیا فرق ہے؟", "والدین کو طالب علم سے کیسے جوڑیں؟", "لاگن تاریخ کیسے دیکھیں؟"];

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm flex flex-col" style={{ height: "600px" }}>
      {/* Chat Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-sm">
          <Bot className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="font-semibold text-slate-800 text-sm">{t.aiAssistant}</p>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-slate-500">Powered by Gemini</span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5 text-white" />
              </div>
            )}
            <div
              className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white rounded-tr-sm"
                  : "bg-slate-100 text-slate-700 rounded-tl-sm"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center mr-2 flex-shrink-0">
              <Bot className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-slate-100">
              <div className="flex gap-1.5 items-center h-4">
                <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      {messages.length <= 1 && (
        <div className="px-4 py-2 border-t border-slate-50 flex gap-2 flex-wrap">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              onClick={() => { setInput(prompt); }}
              className="text-xs px-3 py-1.5 rounded-full border border-violet-200 text-violet-700 hover:bg-violet-50 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="px-4 py-3 border-t border-slate-100 flex items-center gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
          placeholder={t.aiPlaceholder}
          disabled={loading}
          className="flex-1"
          dir={lang === "ur" ? "rtl" : "ltr"}
        />
        <button
          onClick={send}
          disabled={!input.trim() || loading}
          className="p-2 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:opacity-90 transition-opacity disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
