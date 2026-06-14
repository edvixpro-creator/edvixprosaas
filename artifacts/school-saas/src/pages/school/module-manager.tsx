import { useState, useEffect } from "react";
import { Redirect } from "wouter";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useModuleVisibility, MODULE_DEFAULTS, MODULE_VISIBILITY_QUERY_KEY } from "@/contexts/module-visibility-context";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, School, CheckSquare, GraduationCap, BookOpen, Calendar,
  MessageSquare, Megaphone, Receipt, Users, BarChart2, CircleDollarSign,
  Save, Layers, Loader2, Settings2, TrendingUp, Zap,
} from "lucide-react";

interface ModuleDef {
  key: string;
  label: string;
  description: string;
  icon: React.ElementType;
  alwaysOn?: boolean;
}

const ADMIN_MODULES: ModuleDef[] = [
  { key: "summary_stats", label: "Summary Stats", description: "Total students, staff, fees collected and attendance cards at top of dashboard", icon: BarChart2 },
  { key: "attendance_ring", label: "Attendance Overview", description: "Live attendance donut charts and today's attendance stats", icon: CheckSquare },
  { key: "fee_summary", label: "Fee Summary", description: "Outstanding fees, recent collections and defaulter quick-view", icon: CircleDollarSign },
  { key: "exam_timeline", label: "Exam Timeline", description: "Upcoming exams and assessment schedule widget", icon: Calendar },
  { key: "quick_actions", label: "Quick Actions", description: "Shortcut buttons for common admin tasks on the dashboard", icon: Zap },
];

const TEACHER_MODULES: ModuleDef[] = [
  { key: "classes", label: "My Classes", description: "View and manage classes assigned to the teacher", icon: School },
  { key: "attendance", label: "Mark Attendance", description: "Take daily class attendance", icon: CheckSquare },
  { key: "grades", label: "Grade Entry", description: "Enter and manage student exam grades", icon: GraduationCap },
  { key: "curriculum", label: "Curriculum", description: "View lesson plans, maps and curriculum resources", icon: BookOpen },
  { key: "timetable", label: "My Timetable", description: "Personal weekly timetable view", icon: Calendar },
  { key: "messages", label: "Messages", description: "Internal messaging system", icon: MessageSquare },
  { key: "announcements", label: "Announcements", description: "View school-wide announcements and notices", icon: Megaphone },
  { key: "performance_tests", label: "Performance Tests", description: "View and enter marks for performance tests", icon: TrendingUp },
  { key: "date_sheet", label: "Date Sheet", description: "View exam date sheet and schedule", icon: Calendar },
  { key: "exam_results", label: "Exam Results", description: "View and enter student exam results", icon: GraduationCap },
  { key: "payroll_view", label: "Payroll View", description: "View own salary slips and payroll details", icon: Receipt },
  { key: "fee_view", label: "Fee View", description: "View student fee status for own classes", icon: CircleDollarSign },
  { key: "student_profiles", label: "Student Profiles", description: "View student profiles in assigned classes", icon: Users },
  { key: "leave_requests", label: "Leave Requests", description: "Submit and track leave applications", icon: Settings2 },
  { key: "ptm", label: "PTM", description: "View parent-teacher meeting schedule", icon: MessageSquare },
];

const STUDENT_MODULES: ModuleDef[] = [
  { key: "timetable", label: "Timetable", description: "Personal class schedule for the week", icon: Calendar },
  { key: "attendance", label: "Attendance", description: "Personal attendance history and heatmap", icon: CheckSquare },
  { key: "grades", label: "Grades", description: "View exam results and report cards", icon: GraduationCap },
  { key: "fees", label: "Fees", description: "View fee challans, outstanding balance and payment history", icon: Receipt },
  { key: "messages", label: "Messages", description: "Internal messaging system", icon: MessageSquare },
  { key: "announcements", label: "Announcements", description: "School-wide announcements and notices", icon: Megaphone },
  { key: "performance", label: "Performance Tests", description: "View own performance test results and analysis", icon: TrendingUp },
  { key: "date_sheet", label: "Date Sheet", description: "View exam date sheet and schedule", icon: Calendar },
  { key: "certificates", label: "Certificates", description: "Download character and completion certificates", icon: Layers },
];

const PARENT_MODULES: ModuleDef[] = [
  { key: "children", label: "My Children", description: "View attendance, grades and profile of each child", icon: Users },
  { key: "fee_payments", label: "Fee Payments", description: "View and pay outstanding fee invoices", icon: Receipt },
  { key: "messages", label: "Messages", description: "Internal messaging system", icon: MessageSquare },
  { key: "announcements", label: "Announcements", description: "School-wide announcements and notices", icon: Megaphone },
  { key: "attendance_view", label: "Attendance View", description: "View child's daily attendance records", icon: CheckSquare },
  { key: "performance_view", label: "Performance Tests", description: "View child's performance test results", icon: TrendingUp },
  { key: "date_sheet", label: "Date Sheet", description: "View exam schedule for child's class", icon: Calendar },
  { key: "timetable", label: "Timetable", description: "View child's class timetable", icon: Calendar },
  { key: "ptm", label: "PTM", description: "View parent-teacher meeting schedule and bookings", icon: MessageSquare },
];

type RoleKey = "admin" | "teacher" | "student" | "parent";

type PendingUpdates = Record<RoleKey, Record<string, boolean>>;

function buildInitial(visibility: Record<string, Record<string, boolean>>): PendingUpdates {
  return {
    admin:   { ...MODULE_DEFAULTS.admin,   ...(visibility.admin   ?? {}) },
    teacher: { ...MODULE_DEFAULTS.teacher, ...(visibility.teacher ?? {}) },
    student: { ...MODULE_DEFAULTS.student, ...(visibility.student ?? {}) },
    parent:  { ...MODULE_DEFAULTS.parent,  ...(visibility.parent  ?? {}) },
  };
}

function ModuleCard({ mod, enabled, onChange }: { mod: ModuleDef; enabled: boolean; onChange: (v: boolean) => void }) {
  const Icon = mod.icon;
  return (
    <div className={`relative flex items-start gap-4 p-4 rounded-xl border transition-all ${
      enabled ? "bg-white border-border" : "bg-gray-50 border-gray-200 opacity-70"
    }`}>
      <div className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${
        enabled ? "bg-[#1e3a5f]/10 text-[#1e3a5f]" : "bg-gray-200 text-gray-400"
      }`}>
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-sm text-foreground">{mod.label}</p>
          {!enabled && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Disabled</Badge>}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{mod.description}</p>
      </div>
      <Switch
        checked={enabled}
        onCheckedChange={onChange}
        className="shrink-0 mt-0.5"
      />
    </div>
  );
}

export default function ModuleManagerPage() {
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { visibility, isLoading: ctxLoading } = useModuleVisibility();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pending, setPending] = useState<PendingUpdates>(() => buildInitial(visibility));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ctxLoading) setPending(buildInitial(visibility));
  }, [visibility, ctxLoading]);

  if (me && me.activeRole !== "school_admin") return <Redirect to="/dashboard" />;

  function toggle(role: RoleKey, key: string, val: boolean) {
    setPending((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: val },
    }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const updates: { role: string; moduleKey: string; enabled: boolean }[] = [];
      for (const role of Object.keys(pending) as RoleKey[]) {
        for (const [moduleKey, enabled] of Object.entries(pending[role])) {
          updates.push({ role, moduleKey, enabled });
        }
      }
      const res = await fetch("/api/modules/visibility", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      if (!res.ok) throw new Error(await res.text());
      queryClient.invalidateQueries({ queryKey: MODULE_VISIBILITY_QUERY_KEY });
      toast({ title: "Module settings saved successfully" });
    } catch {
      toast({ title: "Failed to save module settings", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (ctxLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin text-muted-foreground" size={32} />
      </div>
    );
  }

  const tabs: { value: RoleKey; label: string; icon: React.ElementType; modules: ModuleDef[]; desc: string }[] = [
    { value: "admin",   label: "Admin Dashboard", icon: LayoutDashboard, modules: ADMIN_MODULES,   desc: "Choose which widgets appear on the school admin dashboard." },
    { value: "teacher", label: "Teacher",          icon: School,          modules: TEACHER_MODULES, desc: "Choose which sections are visible in the teacher portal sidebar and dashboard." },
    { value: "student", label: "Student",          icon: GraduationCap,   modules: STUDENT_MODULES, desc: "Choose which sections are visible in the student portal sidebar and dashboard." },
    { value: "parent",  label: "Parent",           icon: Users,           modules: PARENT_MODULES,  desc: "Choose which sections are visible in the parent portal sidebar and dashboard." },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Module Manager</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Control which modules and dashboard widgets are visible for each portal role.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </div>

      <Tabs defaultValue="admin">
        <TabsList className="grid w-full grid-cols-4">
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="gap-1.5 text-xs">
              <t.icon size={13} />
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((t) => {
          const enabledCount = t.modules.filter((m) => pending[t.value][m.key] !== false).length;
          return (
            <TabsContent key={t.value} value={t.value} className="mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <t.icon size={16} />
                        {t.label} Modules
                      </CardTitle>
                      <CardDescription className="mt-1">{t.desc}</CardDescription>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {enabledCount} / {t.modules.length} enabled
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
                    {t.modules.map((mod) => (
                      <ModuleCard
                        key={mod.key}
                        mod={mod}
                        enabled={pending[t.value][mod.key] !== false}
                        onChange={(val) => toggle(t.value, mod.key, val)}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} size="lg" className="gap-2">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {saving ? "Saving…" : "Save All Changes"}
        </Button>
      </div>
    </div>
  );
}
