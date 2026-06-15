import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation } from "wouter";
import AIAssistant from "@/components/AIAssistant";
import { UserButton } from "@clerk/react";
import { useGetMe, getGetMeQueryKey, useSetContext, useListSchools, getListSchoolsQueryKey, SetContextInputViewAsRole, type SetContextInput, useGetSchoolSubscription, getGetSchoolSubscriptionQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/contexts/theme-context";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent
} from "@/components/ui/sidebar";
import {
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  LayoutDashboard,
  Users,
  School,
  Receipt,
  GraduationCap,
  Calendar,
  MessageSquare,
  Megaphone,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  UserCheck,
  BookOpen,
  UserX,
  UserMinus,
  BookMarked,
  PieChart,
  Award,
  IdCard,
  Settings,
  Rocket,
  FileText,
  ClipboardList,
  CalendarCheck,
  ClipboardCheck,
  List,
  LayoutGrid,
  CircleDollarSign,
  Lock,
  Printer,
  PlusCircle,
  Mail,
  Smartphone,
  FilePen,
  BarChart2,
  CalendarDays,
  Phone,
  MapPin,
  Bell,
  Layers,
  AlertTriangle,
  Tag,
  Sparkles,
  RotateCcw,
  Wallet,
  TrendingDown,
  Share2,
  Bot,
  Zap,
  CreditCard,
  User,
  Shield,
  PiggyBank,
  Package,
  ArrowRight,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";


const PORTAL_ROLES_WITH_NOTIFICATIONS = ["student", "parent", "teacher"];
const PORTAL_ROLES = ["student", "parent", "teacher"];

function ModulesUpdatedBanner() {
  const { showModulesUpdatedNotice, dismissModulesUpdatedNotice } = useModuleVisibility();
  if (!showModulesUpdatedNotice) return null;
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg mb-4 text-sm text-blue-800">
      <Bell className="w-4 h-4 shrink-0 text-blue-500" />
      <span className="flex-1">Some modules have been updated by your school admin.</span>
      <button
        onClick={dismissModulesUpdatedNotice}
        className="shrink-0 text-blue-500 hover:text-blue-700 transition-colors font-medium"
        aria-label="Dismiss"
      >
        Dismiss
      </button>
    </div>
  );
}

type NotifItem = {
  id: string;
  type: "announcement" | "activity";
  title: string;
  body: string;
  audience: string;
  channel: string | null;
  createdAt: string;
  isRead: boolean;
};

function timeAgoShort(dateStr: string | Date) {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function NotificationBell({ me }: { me: any }) {
  const isPortalRole = PORTAL_ROLES_WITH_NOTIFICATIONS.includes(me.activeRole ?? "");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const { data: countData } = useQuery<{ unread: number }>({
    queryKey: ["portal-notification-count", me.activeRole, me.activeSchoolId],
    queryFn: async () => {
      const r = await fetch("/api/portal/notification-count");
      if (!r.ok) return { unread: 0 };
      return r.json();
    },
    enabled: isPortalRole && !!me.activeSchoolId,
    refetchInterval: 60_000,
  });

  const { data: listData, refetch: refetchList, isFetching } = useQuery<{ items: NotifItem[] }>({
    queryKey: ["portal-notifications-list", me.activeRole, me.activeSchoolId],
    queryFn: async () => {
      const r = await fetch("/api/portal/notifications");
      if (!r.ok) return { items: [] };
      return r.json();
    },
    enabled: false,
    staleTime: 0,
  });

  useEffect(() => {
    if (open && isPortalRole && me.activeSchoolId) {
      refetchList();
    }
  }, [open, isPortalRole, me.activeSchoolId]);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const unread = countData?.unread ?? 0;
  const items = listData?.items ?? [];

  const invalidateAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["portal-notification-count"] });
    queryClient.invalidateQueries({ queryKey: ["portal-notifications-list"] });
    queryClient.invalidateQueries({ queryKey: ["portal-notification-read-ids"] });
  }, [queryClient]);

  const markAnnouncementRead = useCallback(async (id: string) => {
    try {
      await fetch(`/api/portal/notifications/${id}/read`, { method: "POST" });
      invalidateAll();
    } catch {}
  }, [invalidateAll]);

  const markActivityRead = useCallback(async (logId: string) => {
    try {
      await fetch(`/api/portal/notifications/activity/${logId}/read`, { method: "POST" });
      invalidateAll();
    } catch {}
  }, [invalidateAll]);

  const handleItemClick = useCallback(async (item: NotifItem) => {
    if (!item.isRead) {
      if (item.type === "announcement") {
        await markAnnouncementRead(item.id);
      } else {
        const logId = item.id.replace(/^log-/, "");
        await markActivityRead(logId);
      }
    }
    setOpen(false);
    navigate("/announcements");
  }, [markAnnouncementRead, markActivityRead, navigate]);

  const markAllRead = useCallback(async () => {
    const unread = items.filter((i) => !i.isRead);
    if (!unread.length) return;
    await Promise.allSettled(
      unread.map((i) => {
        if (i.type === "announcement") {
          return fetch(`/api/portal/notifications/${i.id}/read`, { method: "POST" });
        } else {
          const logId = i.id.replace(/^log-/, "");
          return fetch(`/api/portal/notifications/activity/${logId}/read`, { method: "POST" });
        }
      }),
    );
    invalidateAll();
  }, [items, invalidateAll]);

  if (!isPortalRole) {
    return (
      <Link href="/announcements">
        <button className="relative p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="Announcements">
          <Bell className="w-5 h-5" />
        </button>
      </Link>
    );
  }

  return (
    <div ref={dropdownRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        title="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white leading-none">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 z-50 rounded-2xl border border-gray-200 bg-white shadow-xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50/60">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1e3a5f]" />
              <span className="text-sm font-semibold text-gray-900">Notifications</span>
              {unread > 0 && (
                <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-red-500 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs text-[#1e3a5f] font-medium hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {isFetching && items.length === 0 ? (
              <div className="py-8 flex flex-col items-center gap-2 text-sm text-muted-foreground">
                <span className="w-5 h-5 border-2 border-gray-300 border-t-[#1e3a5f] rounded-full animate-spin" />
                <span>Loading…</span>
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 flex flex-col items-center gap-2 text-sm text-muted-foreground">
                <Bell className="w-8 h-8 text-gray-300" />
                <span>No notifications yet</span>
              </div>
            ) : (
              items.map((item) => {
                const isActivity = item.type === "activity";
                const ChannelIcon = item.channel === "sms" ? Smartphone : Mail;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${!item.isRead ? "bg-[#1e3a5f]/[0.03]" : ""}`}
                  >
                    <div className="flex items-start gap-2.5">
                      {isActivity ? (
                        <span className={`mt-0.5 shrink-0 w-5 h-5 rounded-full flex items-center justify-center ${item.channel === "sms" ? "bg-green-100" : "bg-blue-100"}`}>
                          <ChannelIcon className={`w-3 h-3 ${item.channel === "sms" ? "text-green-600" : "text-blue-600"}`} />
                        </span>
                      ) : (
                        <span className={`mt-1.5 shrink-0 w-2 h-2 rounded-full ${!item.isRead ? "bg-[#1e3a5f]" : "bg-transparent"}`} />
                      )}
                      <div className="flex-1 min-w-0">
                        {isActivity ? (
                          <>
                            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide leading-none mb-0.5">
                              {item.channel === "sms" ? "SMS" : "Email"} delivered
                            </p>
                            <p className="text-sm font-medium text-gray-800 truncate">
                              {item.body}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className={`text-sm leading-snug truncate ${!item.isRead ? "font-semibold text-gray-900" : "font-medium text-gray-700"}`}>
                              {item.title}
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2 leading-relaxed">
                              {item.body}
                            </p>
                          </>
                        )}
                        <p className="text-[11px] text-gray-400 mt-1">
                          {timeAgoShort(item.createdAt)}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-2.5">
            <Link href="/announcements" onClick={() => setOpen(false)}>
              <span className="text-xs font-medium text-[#1e3a5f] hover:underline cursor-pointer">
                View all announcements →
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function UnpaidInvoiceWarning({ schoolId }: { schoolId: string }) {
  const { data: sub } = useGetSchoolSubscription({ query: { queryKey: getGetSchoolSubscriptionQueryKey(), retry: false } });
  const unpaidCount = (sub?.invoices ?? []).filter((i) => i.status === "unpaid").length;
  if (!unpaidCount) return null;
  return (
    <div className="relative group" title={`${unpaidCount} unpaid invoice${unpaidCount > 1 ? "s" : ""} — payment required`}>
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 cursor-default">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
        </span>
        <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
        <span className="text-xs font-semibold text-amber-200">
          {unpaidCount} Unpaid Invoice{unpaidCount > 1 ? "s" : ""}
        </span>
      </div>
      {/* Tooltip */}
      <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 hidden group-hover:block z-50 w-52">
        <div className="bg-gray-900 text-white text-xs rounded-lg px-3 py-2 shadow-xl">
          <p className="font-semibold text-amber-400 mb-0.5">Payment Required</p>
          <p className="text-gray-300">{unpaidCount} invoice{unpaidCount > 1 ? "s are" : " is"} pending payment. Contact platform admin or visit the Subscription page.</p>
        </div>
      </div>
    </div>
  );
}

function LiveClock() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const day = days[now.getDay()];
  const dd = String(now.getDate()).padStart(2, "0");
  const mon = months[now.getMonth()];
  const yyyy = now.getFullYear();

  let hours = now.getHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");

  return (
    <span className="text-sm font-medium tracking-wide text-white/90 tabular-nums">
      {day} {dd}-{mon}-{yyyy} &nbsp;{hh}:{mm}:{ss} {ampm}
    </span>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const [location] = useLocation();
  const { headerColor, sidebarColor } = useTheme();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Skeleton className="w-16 h-16 rounded-full" />
      </div>
    );
  }

  if (!me) return null;

  return (
    <SidebarProvider>
      {/* Inject sidebar color override */}
      <style>{`[data-sidebar="sidebar"] { background-color: ${sidebarColor} !important; }`}</style>

      <div className="flex min-h-screen w-full">
        <AppSidebar me={me} location={location} />
        <main className="flex-1 flex flex-col min-w-0">
          <header
            className="flex h-14 items-center gap-4 px-4 border-b"
            style={{ backgroundColor: headerColor, borderBottomColor: "rgba(255,255,255,0.08)" }}
          >
            <SidebarTrigger className="text-white/80 hover:text-white hover:bg-white/10" />
            <LiveClock />
            <div className="flex-1" />
            {me.activeSchoolId && <UnpaidInvoiceWarning schoolId={me.activeSchoolId} />}
            <ContextSwitcher me={me} />
            <div className="flex items-center gap-2">
              <NotificationBell me={me} />
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-default select-none">
                <CalendarDays className="w-4 h-4" />
                <span className="text-sm font-medium">{new Date().getFullYear()}</span>
              </div>
            </div>
            <UserButton />
          </header>
          <div className="flex-1 p-6 overflow-auto bg-[#F5F6FA]">
            {PORTAL_ROLES.includes(me.activeRole ?? "") && <ModulesUpdatedBanner />}
            {children}
          </div>
        </main>
      </div>

      <AIAssistant role={me.activeRole ?? undefined} />
    </SidebarProvider>
  );
}

function ContextSwitcher({ me }: { me: any }) {
  const setContext = useSetContext();
  const queryClient = useQueryClient();
  const { data: schools } = useListSchools({
    query: {
      enabled: !!me.isPlatformOwner,
      queryKey: getListSchoolsQueryKey(),
    },
  });

  const hasMemberships = me.memberships && me.memberships.length > 0;
  if (!me.isPlatformOwner && (!me.memberships || me.memberships.length <= 1)) {
    return null;
  }

  const apply = (data: SetContextInput) => {
    setContext.mutate(
      { data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
      },
    );
  };

  const PORTAL_ROLES: { role: SetContextInputViewAsRole; label: string; emoji: string }[] = [
    { role: SetContextInputViewAsRole.school_admin, label: "School Admin", emoji: "🏫" },
    { role: SetContextInputViewAsRole.teacher,      label: "Teacher",      emoji: "📚" },
    { role: SetContextInputViewAsRole.parent,       label: "Parent",       emoji: "👨‍👩‍👦" },
    { role: SetContextInputViewAsRole.student,      label: "Student",      emoji: "🎓" },
  ];

  const handleValueChange = (value: string) => {
    if (value === "owner") {
      apply({ activeSchoolId: null, viewAsRole: null, viewAsMemberId: null });
      return;
    }
    if (value.startsWith("school:")) {
      const parts = value.slice("school:".length).split(":");
      const schoolId = parts[0];
      const role = (parts[1] ?? "school_admin") as SetContextInputViewAsRole;
      apply({ activeSchoolId: schoolId, viewAsRole: role, viewAsMemberId: null });
      return;
    }
    const membership = me.memberships?.find((m: any) => m.id === value);
    if (membership) {
      apply({ activeSchoolId: membership.schoolId, viewAsRole: membership.role as SetContextInputViewAsRole, viewAsMemberId: membership.id });
    }
  };

  let currentValue = "";
  if (me.isPlatformOwner && !me.activeSchoolId) {
    currentValue = "owner";
  } else if (me.isPlatformOwner && me.activeSchoolId) {
    currentValue = `school:${me.activeSchoolId}:${me.activeRole ?? "school_admin"}`;
  } else {
    currentValue = me.memberships?.find((m: any) => m.schoolId === me.activeSchoolId && m.role === me.activeRole)?.id || "";
  }

  return (
    <div className="w-64">
      <Select value={currentValue} onValueChange={handleValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Select portal..." />
        </SelectTrigger>
        <SelectContent>
          {me.isPlatformOwner && (
            <SelectItem value="owner">
              ⚙️ Platform Owner
            </SelectItem>
          )}
          {me.isPlatformOwner && schools?.map((s) => (
            <React.Fragment key={s.id}>
              <div className="px-2 pt-2 pb-0.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                {s.name}
              </div>
              {PORTAL_ROLES.map(({ role, label, emoji }) => (
                <SelectItem key={`${s.id}:${role}`} value={`school:${s.id}:${role}`}>
                  {emoji} {label}
                </SelectItem>
              ))}
            </React.Fragment>
          ))}
          {hasMemberships &&
            me.memberships.map((m: any) => (
              <SelectItem key={m.id} value={m.id}>
                {m.schoolName} ({m.role.replace("_", " ")})
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function AppSidebar({ me, location }: { me: any; location: string }) {
  const role = me.activeRole || (me.isPlatformOwner ? 'platform_owner' : null);
  const { logoUrl: customLogoUrl } = useTheme();

  const navItems = {
    platform_owner: [
      { title: "Dashboard", url: "/portal", icon: LayoutDashboard },
      { title: "Schools", url: "/schools", icon: School },
      { title: "Subscriptions", url: "/subscriptions", icon: Layers },
      { title: "Affiliates", url: "/affiliates", icon: Share2 },
    ],
    school_admin: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Front Desk", url: "/front-desk", icon: ClipboardList },
      {
        title: "Students",
        icon: Users,
        children: [
          { title: "Student Dashboard", url: "/students/dashboard", icon: BarChart2 },
          { title: "Active Students", url: "/students/active", icon: UserCheck },
          { title: "Family List", url: "/students/families", icon: Users },
          { title: "Admission Register", url: "/students/admissions", icon: BookOpen },
          { title: "Withdrawal Register", url: "/students/withdrawals", icon: UserX },
          { title: "Old Students", url: "/students/old", icon: UserMinus },
          { title: "Extra Coaching", url: "/students/extra-coaching", icon: BookMarked },
          { title: "Student Reports", url: "/students/reports", icon: PieChart },
          { title: "Student Certificates", url: "/students/certificates", icon: Award },
          { title: "Student Cards", url: "/students/cards", icon: IdCard },
          { title: "Promote Students", url: "/students/promotion", icon: ArrowRight },
        ],
      },
      {
        title: "HR / Staff",
        icon: Users,
        children: [
          { title: "HR Dashboard", url: "/staff/hr-dashboard", icon: BarChart2 },
          { title: "Active Staff", url: "/staff/active", icon: UserCheck },
          { title: "Old Staff", url: "/staff/old", icon: UserMinus },
          { title: "Staff Reports", url: "/staff/reports", icon: PieChart },
          { title: "Staff Certificates", url: "/staff/certificates", icon: Award },
          { title: "Staff Cards", url: "/staff/cards", icon: IdCard },
          {
            title: "Recruitment",
            icon: Rocket,
            children: [
              { title: "Job Postings", url: "/staff/recruitment/jobs", icon: FileText },
              { title: "Applications", url: "/staff/recruitment/applications", icon: ClipboardList },
              { title: "Interviews", url: "/staff/recruitment/interviews", icon: CalendarCheck },
            ],
          },
          { title: "Staff Assessment", url: "/staff/assessments", icon: ClipboardCheck },
          { title: "HR Setting", url: "/staff/settings", icon: Settings },
        ],
      },
      {
        title: "Classes",
        icon: School,
        children: [
          { title: "Class List", url: "/classes/list", icon: School },
          { title: "Sections", url: "/classes/sections", icon: List },
          { title: "Groups", url: "/classes/groups", icon: LayoutGrid },
          { title: "Reports", url: "/classes/reports", icon: PieChart },
        ],
      },
      {
        title: "Attendance",
        icon: CheckSquare,
        children: [
          { title: "Staff Attendance", url: "/attendance/staff", icon: UserCheck },
          { title: "Student Attendance", url: "/attendance/student", icon: GraduationCap },
          {
            title: "Leave Requests",
            icon: UserX,
            children: [
              { title: "Staff Leave", url: "/attendance/leave/staff", icon: FileText },
              { title: "Student Leave", url: "/attendance/leave/student", icon: ClipboardList },
            ],
          },
          { title: "Attendance Reports", url: "/attendance/reports", icon: PieChart },
          { title: "Attendance Settings", url: "/attendance/settings", icon: Settings },
        ],
      },
      {
        title: "Fee",
        icon: CircleDollarSign,
        children: [
          { title: "Dashboard", url: "/fees", icon: CircleDollarSign },
          { title: "Fee Heads", url: "/fees/fee-heads", icon: Package },
          { title: "Fee Structure Setup", url: "/fees/structures", icon: Settings },
          { title: "Class-wise Fee Plans", url: "/fees/plans", icon: BookOpen },
          { title: "Student Fee Profiles", url: "/fees/student-profiles", icon: User },
          { title: "Fee Generation", url: "/fees/generate", icon: Zap },
          { title: "Challan Management", url: "/fees/challan", icon: FileText },
          { title: "Challan Settings", url: "/fees/challan-settings", icon: Printer },
          { title: "Receipt Management", url: "/fees/receipts", icon: Receipt },
          { title: "Online Payments", url: "/fees/online-payments", icon: CreditCard },
          { title: "Advance Fee Collection", url: "/fees/advance", icon: Wallet },
          { title: "Family-wise Fees", url: "/fees/family", icon: Users },
          { title: "Security Deposits", url: "/fees/security-deposits", icon: PiggyBank },
          { title: "Concession & Scholarship", url: "/fees/concessions", icon: Tag },
          { title: "Fine Management", url: "/fees/fines", icon: AlertTriangle },
          { title: "Defaulter Tracking", url: "/fees/defaulters", icon: Shield },
          { title: "Refund Management", url: "/fees/refunds", icon: RotateCcw },
          { title: "Collection Reports", url: "/fees/collection-reports", icon: BarChart2 },
          { title: "Outstanding Reports", url: "/fees/outstanding", icon: TrendingDown },
          { title: "Notifications", url: "/fees/notifications", icon: Bell },
          { title: "AI Fee Reminders", url: "/fees/ai-reminders", icon: Sparkles },
          { title: "AI Defaulter Follow-up", url: "/fees/ai-followup", icon: Bot },
          { title: "Audit Logs", url: "/fees/audit", icon: ClipboardList },
        ],
      },
      { title: "Examination", url: "/exams", icon: GraduationCap },
      { title: "Curriculum", url: "/curriculum", icon: BookOpen },
      { title: "Performance Tests", url: "/performance-tests", icon: BarChart2 },
      { title: "Timetable", url: "/timetable", icon: Calendar },
      { title: "Date Sheet", url: "/date-sheet", icon: CalendarDays },
      { title: "Payroll", url: "/payroll", icon: CircleDollarSign },
      { title: "Accounting", url: "/accounting", icon: BarChart2 },
      { title: "PTM", url: "/ptm", icon: CalendarCheck },
      { title: "Circulars AI", url: "/circulars", icon: Sparkles },
      { title: "User Management", url: "/user-management", icon: Shield },
      { title: "Campus Setting", url: "/campus-setting", icon: Settings },
      { title: "Module Manager", url: "/module-manager", icon: Layers },
      { title: "Messages", url: "/messages", icon: MessageSquare },
      { title: "Announcements", url: "/announcements", icon: Megaphone },
      { title: "Subscription", url: "/subscription", icon: Receipt },
    ],
    teacher: [
      { title: "Dashboard", url: "/portal", icon: LayoutDashboard },
      { title: "My Classes", url: "/teacher/classes", icon: School, moduleKey: "classes" },
      { title: "Mark Attendance", url: "/teacher/attendance", icon: CheckSquare, moduleKey: "attendance" },
      { title: "Grade Entry", url: "/teacher/grades", icon: GraduationCap, moduleKey: "grades" },
      { title: "Curriculum", url: "/curriculum", icon: BookOpen, moduleKey: "curriculum" },
      { title: "My Timetable", url: "/teacher/timetable", icon: Calendar, moduleKey: "timetable" },
      { title: "Messages", url: "/messages", icon: MessageSquare, moduleKey: "messages" },
      { title: "Announcements", url: "/announcements", icon: Megaphone, moduleKey: "announcements" },
    ],
    student: [
      { title: "Dashboard", url: "/portal", icon: LayoutDashboard },
      { title: "Timetable", url: "/my-timetable", icon: Calendar, moduleKey: "timetable" },
      { title: "Attendance", url: "/my-attendance", icon: CheckSquare, moduleKey: "attendance" },
      { title: "Grades", url: "/my-grades", icon: GraduationCap, moduleKey: "grades" },
      { title: "Fees", url: "/my-fees", icon: Receipt, moduleKey: "fees" },
      { title: "Messages", url: "/messages", icon: MessageSquare, moduleKey: "messages" },
      { title: "Announcements", url: "/announcements", icon: Megaphone, moduleKey: "announcements" },
    ],
    parent: [
      { title: "Dashboard", url: "/portal", icon: LayoutDashboard },
      { title: "My Children", url: "/children", icon: Users, moduleKey: "children" },
      { title: "Fee Payments", url: "/fee-payments", icon: Receipt, moduleKey: "fee_payments" },
      { title: "Messages", url: "/messages", icon: MessageSquare, moduleKey: "messages" },
      { title: "Announcements", url: "/announcements", icon: Megaphone, moduleKey: "announcements" },
    ]
  };

  const { isEnabled } = useModuleVisibility();
  const rawItems = role ? navItems[role as keyof typeof navItems] || [] : [];
  const items = rawItems.filter((item) => !("moduleKey" in item) || isEnabled(role!, (item as any).moduleKey));

  const schoolName    = me.activeSchoolName    ?? null;
  const schoolAddress = me.activeSchoolAddress ?? null;
  const schoolPhone   = me.activeSchoolPhone   ?? null;
  const schoolLogoUrl = customLogoUrl || me.activeSchoolLogoUrl || null;
  const sessionYear   = new Date().getFullYear();

  return (
    <Sidebar>
      <SidebarHeader className="p-0">
        {/* Software name bar */}
        <div className="px-4 py-2.5 border-b border-sidebar-border flex items-baseline gap-1.5">
          <span className="text-base font-black tracking-wider text-sidebar-foreground uppercase">
            EdvixPro
          </span>
          <span className="text-[10px] font-medium text-sidebar-foreground/50 tracking-normal normal-case">
            v{localStorage.getItem("edvixpro_app_version") ?? "1.1.0"}
          </span>
        </div>

        {/* School info card */}
        {schoolName && (
          <div className="px-4 py-3 border-b border-sidebar-border space-y-2">
            <div className="flex items-start gap-3">
              {/* Logo */}
              <div className="shrink-0 w-12 h-10 flex items-center justify-center">
                {schoolLogoUrl ? (
                  <img src={schoolLogoUrl} alt={schoolName} className="max-w-full max-h-full object-contain" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-sidebar-accent flex items-center justify-center border border-sidebar-border">
                    <School size={18} className="text-sidebar-foreground/70" />
                  </div>
                )}
              </div>
              {/* Info */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-sidebar-foreground leading-tight truncate">
                  {schoolName}
                </p>
                {schoolAddress && (
                  <p className="flex items-center gap-1 text-xs text-sidebar-foreground/60 truncate">
                    <MapPin size={10} className="shrink-0" />
                    {schoolAddress}
                  </p>
                )}
                {schoolPhone && (
                  <p className="flex items-center gap-1 text-xs text-sidebar-foreground/60">
                    <Phone size={10} className="shrink-0" />
                    {schoolPhone}
                  </p>
                )}
              </div>
            </div>
            {/* Session indicator */}
            <div className="flex items-center gap-1.5 text-xs text-sidebar-foreground/70">
              <span className="inline-block w-2 h-2 rounded-full bg-green-400 shrink-0" />
              working session: {sessionYear}
            </div>
          </div>
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            {role === "school_admin" ? "Main Menu (School)" :
             role === "teacher"      ? "Teacher Menu" :
             role === "student"      ? "Student Menu" :
             role === "parent"       ? "Parent Menu" : "Menu"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) =>
                "children" in item && item.children ? (
                  <CollapsibleNavGroup key={item.title} item={item} location={location} />
                ) : (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={location === item.url || location.startsWith(item.url + '/')}>
                      <Link href={item.url}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ),
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="px-4 py-3 text-xs text-sidebar-foreground/40 border-t border-sidebar-border">
        EdvixPro &copy; {new Date().getFullYear()}
      </SidebarFooter>
    </Sidebar>
  );
}

type NavLeaf = { title: string; url: string; icon: any; children?: undefined };
type NavSubGroup = { title: string; icon: any; children: NavLeaf[] };
type NavChild = NavLeaf | NavSubGroup;

function isSubGroup(child: NavChild): child is NavSubGroup {
  return "children" in child && Array.isArray((child as NavSubGroup).children);
}

function anyActive(children: NavChild[], location: string): boolean {
  return children.some((c) =>
    isSubGroup(c)
      ? anyActive(c.children, location)
      : location === c.url || location.startsWith(c.url + "/"),
  );
}

function CollapsibleNavGroup({
  item,
  location,
}: {
  item: { title: string; icon: any; children: NavChild[] };
  location: string;
}) {
  const active = anyActive(item.children, location);

  return (
    <Collapsible defaultOpen={active} className="group/collapsible">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton isActive={active}>
            <item.icon />
            <span>{item.title}</span>
            <ChevronDown className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-180" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {item.children.map((child) =>
              isSubGroup(child) ? (
                <NestedCollapsibleItem key={child.title} item={child} location={location} />
              ) : (
                <SidebarMenuSubItem key={child.title}>
                  <SidebarMenuSubButton
                    asChild
                    isActive={location === child.url || location.startsWith(child.url + "/")}
                  >
                    <Link href={child.url}>
                      <child.icon />
                      <span>{child.title}</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ),
            )}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

function NestedCollapsibleItem({
  item,
  location,
}: {
  item: NavSubGroup;
  location: string;
}) {
  const active = item.children.some(
    (c) => location === c.url || location.startsWith(c.url + "/"),
  );

  return (
    <SidebarMenuSubItem>
      <Collapsible defaultOpen={active} className="group/nested w-full">
        <CollapsibleTrigger asChild>
          <SidebarMenuSubButton isActive={active} className="w-full">
            <item.icon />
            <span>{item.title}</span>
            <ChevronRight className="ml-auto transition-transform group-data-[state=open]/nested:rotate-90" />
          </SidebarMenuSubButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {item.children.map((child) => (
              <SidebarMenuSubItem key={child.title}>
                <SidebarMenuSubButton
                  asChild
                  isActive={location === child.url || location.startsWith(child.url + "/")}
                >
                  <Link href={child.url}>
                    <child.icon />
                    <span>{child.title}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuSubItem>
  );
}
