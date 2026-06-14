import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Save, Plus, Trash2, CheckCircle2, X, Pencil,
  Building2, BadgeCheck, Layers, Users, CalendarCheck, Clock4,
  ClipboardList, BarChart2, FileText, Bell, ShieldCheck, UserCog, LogOut, Bot,
} from "lucide-react";

// ─── Shared primitives ───────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${checked ? "bg-[#1e3a5f]" : "bg-gray-200"}`}>
      <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg transition-transform duration-200 ${checked ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}

function FL({ children }: { children: React.ReactNode }) {
  return <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-1.5">{children}</label>;
}

function SCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm p-5 ${className}`}>{children}</div>;
}

function EditableList({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [val, setVal] = useState("");
  const add = () => { const t = val.trim(); if (t) { onChange([...items, t]); setVal(""); } };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5 min-h-[28px]">
        {items.map((item, i) => (
          <span key={i} className="flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-1 rounded-lg text-xs font-medium">
            {item}
            <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="hover:text-red-500 ml-0.5"><X size={10} /></button>
          </span>
        ))}
        {items.length === 0 && <span className="text-xs text-muted-foreground italic">None added yet</span>}
      </div>
      <div className="flex gap-2">
        <Input value={val} onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder || "Type and press Enter or +"} className="h-8 text-sm bg-gray-50" />
        <Button type="button" size="sm" onClick={add} className="h-8 px-2.5 bg-[#1e3a5f] hover:bg-[#162d4a]"><Plus size={14} /></Button>
      </div>
    </div>
  );
}

function SaveBar({ isPending, saved, onClick }: { isPending: boolean; saved: boolean; onClick: () => void }) {
  return (
    <div className="flex justify-end pt-2">
      <Button onClick={onClick} disabled={isPending}
        className={`gap-2 px-6 transition-all ${saved ? "bg-green-600 hover:bg-green-600" : "bg-[#1e3a5f] hover:bg-[#162d4a]"}`}>
        {saved ? <CheckCircle2 size={15} /> : <Save size={15} />}
        {isPending ? "Saving…" : saved ? "Saved!" : "Save Changes"}
      </Button>
    </div>
  );
}

function useSettings<T extends object>(section: string, defaults: T) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [data, setData] = useState<T>(defaults);
  const [saved, setSaved] = useState(false);

  const { data: loaded } = useQuery<Partial<T>>({
    queryKey: ["hr-settings", section],
    queryFn: async () => {
      const res = await fetch(`/api/hr-settings/${section}`);
      return res.ok ? res.json() : {};
    },
  });

  useEffect(() => {
    if (loaded && typeof loaded === "object" && Object.keys(loaded).length > 0)
      setData((prev) => ({ ...prev, ...loaded }));
  }, [loaded]);

  const mut = useMutation({
    mutationFn: async (d: T) => {
      const res = await fetch(`/api/hr-settings/${section}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hr-settings", section] });
      setSaved(true); setTimeout(() => setSaved(false), 2000);
      toast({ title: "Settings saved" });
    },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  function set<K extends keyof T>(key: K, val: T[K]) { setData((p) => ({ ...p, [key]: val })); }
  function save() { mut.mutate(data); }
  return { data, set, setData, save, isPending: mut.isPending, saved };
}

// ─── Section metadata ────────────────────────────────────────────────────────

const META: Record<string, { title: string; desc: string; Icon: React.ElementType; iconBg: string; iconColor: string }> = {
  organization:     { title: "Organization Settings",    desc: "School information, working hours and office timings",        Icon: Building2,  iconBg: "bg-blue-100",    iconColor: "text-blue-600" },
  designations:     { title: "Employee Designations",    desc: "Job titles, levels and reporting structure",                  Icon: BadgeCheck, iconBg: "bg-violet-100",  iconColor: "text-violet-600" },
  departments:      { title: "Departments Management",   desc: "Create and manage school departments",                        Icon: Layers,     iconBg: "bg-indigo-100",  iconColor: "text-indigo-600" },
  "employee-types": { title: "Employee Types",           desc: "Configure employment categories and their labels",            Icon: Users,      iconBg: "bg-cyan-100",    iconColor: "text-cyan-600" },
  leave:            { title: "Leave Settings",           desc: "Leave types, quotas, carry-forward and approval rules",      Icon: CalendarCheck, iconBg: "bg-teal-100", iconColor: "text-teal-600" },
  attendance:       { title: "Attendance Settings",      desc: "Method, grace periods, half-day and overtime rules",         Icon: Clock4,     iconBg: "bg-orange-100",  iconColor: "text-orange-600" },
  recruitment:      { title: "Recruitment Settings",     desc: "Interview stages, applicant statuses and vacancy categories", Icon: ClipboardList, iconBg: "bg-sky-100", iconColor: "text-sky-600" },
  performance:      { title: "Performance Settings",     desc: "KPI config, rating scales and review frequency",             Icon: BarChart2,  iconBg: "bg-yellow-100",  iconColor: "text-yellow-600" },
  documents:        { title: "Document Settings",        desc: "Required docs, expiry alerts and verification",              Icon: FileText,   iconBg: "bg-rose-100",    iconColor: "text-rose-600" },
  notifications:    { title: "Notification Settings",   desc: "Email, SMS, WhatsApp and HR alert preferences",              Icon: Bell,       iconBg: "bg-amber-100",   iconColor: "text-amber-600" },
  permissions:      { title: "User Roles & Permissions", desc: "Access control matrix for each HR role",                     Icon: ShieldCheck, iconBg: "bg-slate-100",  iconColor: "text-slate-600" },
  "employee-id":    { title: "Employee ID Settings",     desc: "Auto code generation, card templates and barcodes",          Icon: UserCog,    iconBg: "bg-purple-100",  iconColor: "text-purple-600" },
  separation:       { title: "Separation & Exit",        desc: "Notice period, clearance checklist and settlement rules",    Icon: LogOut,     iconBg: "bg-red-100",     iconColor: "text-red-600" },
  "ai-hr":          { title: "AI HR Assistant",          desc: "AI-powered HR tools and language settings",                  Icon: Bot,        iconBg: "bg-fuchsia-100", iconColor: "text-fuchsia-600" },
};

// ─── 1. Organization ─────────────────────────────────────────────────────────

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function OrganizationSection() {
  const { data, set, save, isPending, saved } = useSettings("organization", {
    schoolName: "", branchName: "", address: "", phone: "", email: "",
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    startTime: "08:00", endTime: "17:00", hrPolicySummary: "",
  });
  return (
    <div className="space-y-4 max-w-2xl">
      <div className="grid grid-cols-2 gap-4">
        <div><FL>School / Company Name</FL><Input value={data.schoolName} onChange={(e) => set("schoolName", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
        <div><FL>Branch / Campus Name</FL><Input value={data.branchName} onChange={(e) => set("branchName", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
        <div><FL>Phone</FL><Input value={data.phone} onChange={(e) => set("phone", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
        <div><FL>Email</FL><Input type="email" value={data.email} onChange={(e) => set("email", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
        <div className="col-span-2"><FL>Address</FL><Input value={data.address} onChange={(e) => set("address", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
      </div>
      <SCard>
        <p className="text-sm font-semibold mb-3">Working Days</p>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((d) => {
            const active = data.workingDays.includes(d);
            return (
              <button key={d} onClick={() => set("workingDays", active ? data.workingDays.filter((x: string) => x !== d) : [...data.workingDays, d])}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border-2 transition-all ${active ? "bg-[#1e3a5f] text-white border-[#1e3a5f]" : "bg-white text-gray-500 border-gray-200 hover:border-gray-300"}`}>
                {d.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </SCard>
      <div className="grid grid-cols-2 gap-4">
        <div><FL>Office Start Time</FL><Input type="time" value={data.startTime} onChange={(e) => set("startTime", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
        <div><FL>Office End Time</FL><Input type="time" value={data.endTime} onChange={(e) => set("endTime", e.target.value)} className="h-9 text-sm bg-gray-50" /></div>
      </div>
      <div>
        <FL>HR Policy Summary</FL>
        <textarea value={data.hrPolicySummary} onChange={(e) => set("hrPolicySummary", e.target.value)} rows={4}
          placeholder="Summarize key HR policies for your organization…"
          className="w-full border border-gray-200 rounded-xl p-3 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20 resize-none" />
      </div>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 2 & 3. CRUD sections (Designations / Departments) ──────────────────────

type CrudRow = Record<string, string | number>;
type ColDef = { key: string; label: string; type?: "text" | "number" | "select"; options?: string[] };

function CrudSection({ section, cols, rowDefaults, emptyMsg }: {
  section: string; cols: ColDef[]; rowDefaults: CrudRow; emptyMsg: string;
}) {
  const { data, setData, save, isPending, saved } = useSettings<{ items: CrudRow[] }>(section, { items: [] });
  const items: CrudRow[] = (data as any).items ?? [];
  const [form, setForm] = useState<CrudRow>({ ...rowDefaults });
  const [editId, setEditId] = useState<string | null>(null);

  function setF(k: string, v: string | number) { setForm((p) => ({ ...p, [k]: v })); }

  function commit() {
    if (!String(form[cols[0].key]).trim()) return;
    if (editId) {
      setData({ items: items.map((r) => String(r._cid) === editId ? { ...form, _cid: editId } : r) } as any);
      setEditId(null);
    } else {
      setData({ items: [...items, { ...form, _cid: Date.now().toString() }] } as any);
    }
    setForm({ ...rowDefaults });
  }

  function startEdit(row: CrudRow) { setForm({ ...row }); setEditId(String(row._cid)); }
  function remove(cid: string) { setData({ items: items.filter((r) => String(r._cid) !== cid) } as any); }

  return (
    <div className="space-y-4 max-w-3xl">
      <SCard className="p-0 overflow-hidden">
        {items.length === 0
          ? <p className="text-sm text-muted-foreground text-center py-8">{emptyMsg}</p>
          : (
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-gray-50/80">
                {cols.map((c) => <th key={c.key} className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase">{c.label}</th>)}
                <th className="w-16" />
              </tr></thead>
              <tbody>
                {items.map((row) => (
                  <tr key={String(row._cid)} className="border-b last:border-0 hover:bg-gray-50/60 transition-colors">
                    {cols.map((c) => <td key={c.key} className="py-2.5 px-4">{String(row[c.key] ?? "—")}</td>)}
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button onClick={() => startEdit(row)} className="text-gray-400 hover:text-blue-600 mr-2 transition-colors"><Pencil size={13} /></button>
                      <button onClick={() => remove(String(row._cid))} className="text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </SCard>

      <SCard>
        <p className="text-sm font-semibold mb-3">{editId ? "Edit Entry" : "Add New"}</p>
        <div className="grid grid-cols-2 gap-3 mb-3">
          {cols.map((c) => (
            <div key={c.key}>
              <FL>{c.label}</FL>
              {c.type === "select" && c.options
                ? <Select value={String(form[c.key] ?? "")} onValueChange={(v) => setF(c.key, v)}>
                    <SelectTrigger className="h-9 text-sm bg-gray-50"><SelectValue /></SelectTrigger>
                    <SelectContent>{c.options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                : <Input value={String(form[c.key] ?? "")} type={c.type === "number" ? "number" : "text"}
                    onChange={(e) => setF(c.key, c.type === "number" ? Number(e.target.value) : e.target.value)}
                    className="h-9 text-sm bg-gray-50" />
              }
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Button onClick={commit} size="sm" className="bg-[#1e3a5f] hover:bg-[#162d4a] gap-1.5">
            <Plus size={13} />{editId ? "Update" : "Add"}
          </Button>
          {editId && <Button onClick={() => { setEditId(null); setForm({ ...rowDefaults }); }} variant="outline" size="sm">Cancel</Button>}
        </div>
      </SCard>

      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

function DesignationsSection() {
  return <CrudSection section="designations"
    cols={[{ key: "name", label: "Designation Title" }, { key: "department", label: "Department" }, { key: "level", label: "Level", type: "number" }, { key: "reportsTo", label: "Reports To" }]}
    rowDefaults={{ name: "", department: "", level: 1, reportsTo: "" }}
    emptyMsg="No designations yet. Add your first designation below." />;
}

function DepartmentsSection() {
  return <CrudSection section="departments"
    cols={[{ key: "name", label: "Department Name" }, { key: "code", label: "Code" }, { key: "headName", label: "Department Head" }]}
    rowDefaults={{ name: "", code: "", headName: "" }}
    emptyMsg="No departments yet. Add your first department below." />;
}

// ─── 4. Employee Types ───────────────────────────────────────────────────────

const EMP_TYPE_DEFAULTS = [
  { key: "permanent", label: "Permanent Staff", enabled: true },
  { key: "contract",  label: "Contract Staff",  enabled: true },
  { key: "visiting",  label: "Visiting Staff",  enabled: true },
  { key: "parttime",  label: "Part-Time Staff", enabled: true },
  { key: "intern",    label: "Interns",         enabled: true },
];

function EmployeeTypesSection() {
  const { data, setData, save, isPending, saved } = useSettings("employee-types", { types: EMP_TYPE_DEFAULTS });
  const types = (data as any).types ?? EMP_TYPE_DEFAULTS;

  function update(i: number, field: "label" | "enabled", val: string | boolean) {
    setData({ types: types.map((t: any, idx: number) => idx === i ? { ...t, [field]: val } : t) } as any);
  }

  return (
    <div className="space-y-3 max-w-lg">
      {types.map((t: any, i: number) => (
        <SCard key={t.key} className="flex items-center gap-4 py-3.5">
          <Toggle checked={t.enabled} onChange={(v) => update(i, "enabled", v)} />
          <div className="flex-1">
            <FL>Type Label</FL>
            <Input value={t.label} onChange={(e) => update(i, "label", e.target.value)}
              className={`h-8 text-sm bg-gray-50 ${!t.enabled ? "opacity-50" : ""}`} disabled={!t.enabled} />
          </div>
        </SCard>
      ))}
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 5. Leave Settings ───────────────────────────────────────────────────────

const LEAVE_DEFAULTS = [
  { key: "casual",    label: "Casual Leave",    enabled: true, quota: 12, carryForward: false, approvalRequired: true },
  { key: "sick",      label: "Sick Leave",      enabled: true, quota: 10, carryForward: false, approvalRequired: false },
  { key: "annual",    label: "Annual Leave",    enabled: true, quota: 21, carryForward: true,  approvalRequired: true },
  { key: "maternity", label: "Maternity Leave", enabled: true, quota: 90, carryForward: false, approvalRequired: true },
  { key: "paternity", label: "Paternity Leave", enabled: true, quota: 14, carryForward: false, approvalRequired: true },
];

function LeaveSection() {
  const { data, setData, save, isPending, saved } = useSettings("leave", { types: LEAVE_DEFAULTS });
  const types = (data as any).types ?? LEAVE_DEFAULTS;
  function upd(i: number, field: string, val: unknown) {
    setData({ types: types.map((t: any, idx: number) => idx === i ? { ...t, [field]: val } : t) } as any);
  }
  return (
    <div className="space-y-4 max-w-3xl">
      {types.map((t: any, i: number) => (
        <SCard key={t.key} className={!t.enabled ? "opacity-60" : ""}>
          <div className="flex items-center justify-between mb-4">
            <p className="font-semibold text-sm">{t.label}</p>
            <Toggle checked={t.enabled} onChange={(v) => upd(i, "enabled", v)} />
          </div>
          <div className={`grid grid-cols-3 gap-4 ${!t.enabled ? "pointer-events-none" : ""}`}>
            <div>
              <FL>Quota (days / year)</FL>
              <Input type="number" min={0} value={t.quota} onChange={(e) => upd(i, "quota", Number(e.target.value))} className="h-9 text-sm bg-gray-50" />
            </div>
            <div className="flex items-center gap-2.5 pt-5">
              <Toggle checked={t.carryForward} onChange={(v) => upd(i, "carryForward", v)} />
              <span className="text-sm">Carry Forward</span>
            </div>
            <div className="flex items-center gap-2.5 pt-5">
              <Toggle checked={t.approvalRequired} onChange={(v) => upd(i, "approvalRequired", v)} />
              <span className="text-sm">Approval Required</span>
            </div>
          </div>
        </SCard>
      ))}
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 6. Attendance Settings ──────────────────────────────────────────────────

function AttendanceSection() {
  const { data, set, save, isPending, saved } = useSettings("attendance", {
    method: "manual", lateGraceMinutes: 15, earlyGraceMinutes: 10,
    halfDayThresholdHours: 4, overtimeEnabled: false, biometricDeviceId: "",
  });
  return (
    <div className="space-y-4 max-w-2xl">
      <SCard>
        <p className="text-sm font-semibold mb-3">Attendance Method</p>
        <Select value={data.method} onValueChange={(v) => set("method", v)}>
          <SelectTrigger className="h-9 text-sm bg-gray-50 max-w-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="manual">Manual Register</SelectItem>
            <SelectItem value="biometric">Biometric Device</SelectItem>
            <SelectItem value="rfid">RFID Card</SelectItem>
            <SelectItem value="app">Mobile App</SelectItem>
          </SelectContent>
        </Select>
        {data.method === "biometric" && (
          <div className="mt-3 max-w-xs">
            <FL>Biometric Device ID</FL>
            <Input value={data.biometricDeviceId} onChange={(e) => set("biometricDeviceId", e.target.value)} placeholder="e.g. ZK-9500-001" className="h-9 text-sm bg-gray-50" />
          </div>
        )}
      </SCard>
      <SCard>
        <p className="text-sm font-semibold mb-3">Time Rules</p>
        <div className="grid grid-cols-3 gap-4">
          <div><FL>Late Grace (mins)</FL><Input type="number" min={0} value={data.lateGraceMinutes} onChange={(e) => set("lateGraceMinutes", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></div>
          <div><FL>Early Departure Grace (mins)</FL><Input type="number" min={0} value={data.earlyGraceMinutes} onChange={(e) => set("earlyGraceMinutes", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></div>
          <div><FL>Half Day Threshold (hrs)</FL><Input type="number" min={1} max={8} value={data.halfDayThresholdHours} onChange={(e) => set("halfDayThresholdHours", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></div>
        </div>
      </SCard>
      <SCard>
        <div className="flex items-center justify-between">
          <div><p className="text-sm font-medium">Overtime Tracking</p><p className="text-xs text-muted-foreground mt-0.5">Track and record overtime hours for payroll</p></div>
          <Toggle checked={data.overtimeEnabled} onChange={(v) => set("overtimeEnabled", v)} />
        </div>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 7. Recruitment Settings ─────────────────────────────────────────────────

function RecruitmentSection() {
  const { data, set, save, isPending, saved } = useSettings("recruitment", {
    interviewStages: ["Application Review", "Initial Interview", "Technical Test", "Final Interview", "Offer"],
    applicantStatuses: ["Applied", "Shortlisted", "Interviewed", "Selected", "Rejected", "On Hold"],
    vacancyCategories: ["Teaching", "Administrative", "Support Staff", "Management"],
    hiringApprovalRequired: true,
  });
  return (
    <div className="space-y-4 max-w-2xl">
      <SCard><p className="text-sm font-semibold mb-3">Interview Stages</p>
        <EditableList items={data.interviewStages} onChange={(v) => set("interviewStages", v)} placeholder="Add stage (e.g. Technical Test)…" /></SCard>
      <SCard><p className="text-sm font-semibold mb-3">Applicant Statuses</p>
        <EditableList items={data.applicantStatuses} onChange={(v) => set("applicantStatuses", v)} placeholder="Add status (e.g. Shortlisted)…" /></SCard>
      <SCard><p className="text-sm font-semibold mb-3">Vacancy Categories</p>
        <EditableList items={data.vacancyCategories} onChange={(v) => set("vacancyCategories", v)} placeholder="Add category (e.g. IT Staff)…" /></SCard>
      <SCard>
        <div className="flex items-center justify-between">
          <div><p className="text-sm font-medium">Hiring Approval Required</p><p className="text-xs text-muted-foreground mt-0.5">Require management sign-off before sending an offer</p></div>
          <Toggle checked={data.hiringApprovalRequired} onChange={(v) => set("hiringApprovalRequired", v)} />
        </div>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 8. Performance Settings ─────────────────────────────────────────────────

function PerformanceSection() {
  const { data, set, setData, save, isPending, saved } = useSettings("performance", {
    ratingScale: "1-5", reviewFrequency: "annual",
    kpiEnabled: true, selfAssessmentEnabled: true,
    ratingLabels: ["Poor", "Below Average", "Average", "Good", "Excellent"],
  });
  return (
    <div className="space-y-4 max-w-2xl">
      <SCard>
        <div className="grid grid-cols-2 gap-4">
          <div><FL>Rating Scale</FL>
            <Select value={data.ratingScale} onValueChange={(v) => set("ratingScale", v)}>
              <SelectTrigger className="h-9 text-sm bg-gray-50"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1-5">1 – 5 Stars</SelectItem>
                <SelectItem value="1-10">1 – 10 Scale</SelectItem>
                <SelectItem value="A-F">A – F Grades</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><FL>Review Frequency</FL>
            <Select value={data.reviewFrequency} onValueChange={(v) => set("reviewFrequency", v)}>
              <SelectTrigger className="h-9 text-sm bg-gray-50"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="quarterly">Quarterly</SelectItem>
                <SelectItem value="biannual">Bi-Annual</SelectItem>
                <SelectItem value="annual">Annual</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </SCard>
      <div className="grid grid-cols-2 gap-4">
        {[
          { key: "kpiEnabled", label: "KPI Tracking", desc: "Measure employees against key performance indicators" },
          { key: "selfAssessmentEnabled", label: "Self Assessment", desc: "Allow employees to submit self-evaluation" },
        ].map((item) => (
          <SCard key={item.key}>
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-medium">{item.label}</p><p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p></div>
              <Toggle checked={!!(data as any)[item.key]} onChange={(v) => set(item.key as any, v)} />
            </div>
          </SCard>
        ))}
      </div>
      <SCard>
        <p className="text-sm font-semibold mb-3">Rating Labels</p>
        <div className="grid grid-cols-5 gap-2">
          {data.ratingLabels.map((label: string, i: number) => (
            <div key={i}>
              <FL>Level {i + 1}</FL>
              <Input value={label} onChange={(e) => {
                const arr = [...data.ratingLabels]; arr[i] = e.target.value;
                setData((p) => ({ ...p, ratingLabels: arr }));
              }} className="h-8 text-sm bg-gray-50 text-center" />
            </div>
          ))}
        </div>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 9. Document Settings ────────────────────────────────────────────────────

function DocumentsSection() {
  const { data, set, save, isPending, saved } = useSettings("documents", {
    requiredDocs: ["CNIC / National ID", "Academic Certificates", "Experience Letter", "Medical Fitness Certificate", "Police Character Certificate", "2 Passport Photos"],
    expiryAlertDays: 30, verificationRequired: true,
  });
  return (
    <div className="space-y-4 max-w-2xl">
      <SCard><p className="text-sm font-semibold mb-3">Required Employee Documents</p>
        <EditableList items={data.requiredDocs} onChange={(v) => set("requiredDocs", v)} placeholder="Add document (e.g. Driving License)…" /></SCard>
      <SCard>
        <div className="grid grid-cols-2 gap-4 items-end">
          <div><FL>Expiry Alert (days before)</FL><Input type="number" min={1} value={data.expiryAlertDays} onChange={(e) => set("expiryAlertDays", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></div>
          <div className="flex items-center gap-3 pb-0.5">
            <Toggle checked={data.verificationRequired} onChange={(v) => set("verificationRequired", v)} />
            <span className="text-sm font-medium">Verification Required</span>
          </div>
        </div>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 10. Notification Settings ───────────────────────────────────────────────

const NOTIF_ITEMS = [
  { key: "emailEnabled",      label: "Email Notifications",    desc: "Send notifications via email" },
  { key: "smsEnabled",        label: "SMS Notifications",      desc: "Send alerts via SMS" },
  { key: "whatsappEnabled",   label: "WhatsApp Notifications", desc: "Send messages via WhatsApp" },
  { key: "salarySlipAlert",   label: "Salary Slip Alert",      desc: "Notify staff when salary slip is ready" },
  { key: "leaveApprovalAlert",label: "Leave Approval Alert",   desc: "Notify manager when leave is requested" },
  { key: "attendanceAlert",   label: "Daily Attendance Alert", desc: "Send attendance summary each day" },
  { key: "birthdayAlert",     label: "Birthday Alert",         desc: "Notify HR of upcoming staff birthdays" },
];

function NotificationsSection() {
  const { data, set, save, isPending, saved } = useSettings("notifications", {
    emailEnabled: true, smsEnabled: false, whatsappEnabled: false,
    salarySlipAlert: true, leaveApprovalAlert: true, attendanceAlert: false, birthdayAlert: true,
    contractExpiryDays: 30,
  });
  return (
    <div className="space-y-3 max-w-xl">
      {NOTIF_ITEMS.map((item) => (
        <SCard key={item.key}>
          <div className="flex items-center justify-between">
            <div><p className="text-sm font-medium">{item.label}</p><p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p></div>
            <Toggle checked={!!(data as any)[item.key]} onChange={(v) => set(item.key as any, v)} />
          </div>
        </SCard>
      ))}
      <SCard>
        <FL>Contract Expiry Alert (days before)</FL>
        <Input type="number" min={1} value={data.contractExpiryDays} onChange={(e) => set("contractExpiryDays", Number(e.target.value))} className="h-9 text-sm bg-gray-50 max-w-xs" />
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 11. Permissions Matrix ──────────────────────────────────────────────────

const P_ROLES = [
  { key: "hrManager",   label: "HR Manager" },
  { key: "principal",   label: "Principal" },
  { key: "accounts",    label: "Accounts" },
  { key: "selfService", label: "Self-Service" },
];
const P_ACTIONS = [
  { key: "viewStaff",        label: "View Staff" },
  { key: "editStaff",        label: "Edit Staff" },
  { key: "viewPayroll",      label: "View Payroll" },
  { key: "editPayroll",      label: "Edit Payroll" },
  { key: "viewAttendance",   label: "View Att." },
  { key: "editAttendance",   label: "Edit Att." },
  { key: "approveLeave",     label: "Approve Leave" },
  { key: "viewReports",      label: "View Reports" },
];
const P_DEFAULTS = {
  hrManager:   { viewStaff: true,  editStaff: true,  viewPayroll: true,  editPayroll: true,  viewAttendance: true,  editAttendance: true,  approveLeave: true,  viewReports: true },
  principal:   { viewStaff: true,  editStaff: false, viewPayroll: false, editPayroll: false, viewAttendance: true,  editAttendance: false, approveLeave: true,  viewReports: true },
  accounts:    { viewStaff: false, editStaff: false, viewPayroll: true,  editPayroll: true,  viewAttendance: false, editAttendance: false, approveLeave: false, viewReports: true },
  selfService: { viewStaff: false, editStaff: false, viewPayroll: false, editPayroll: false, viewAttendance: false, editAttendance: false, approveLeave: false, viewReports: false },
};

function PermissionsSection() {
  const { data, setData, save, isPending, saved } = useSettings("permissions", P_DEFAULTS);
  function toggle(role: string, action: string) {
    setData({ ...data, [role]: { ...(data as any)[role], [action]: !((data as any)[role]?.[action]) } });
  }
  return (
    <div className="space-y-4 max-w-4xl">
      <SCard className="p-0 overflow-hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b bg-gray-50">
            <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground uppercase w-32">Role</th>
            {P_ACTIONS.map((a) => <th key={a.key} className="text-center py-3 px-2 text-xs font-semibold text-muted-foreground uppercase">{a.label}</th>)}
          </tr></thead>
          <tbody>
            {P_ROLES.map((role, ri) => (
              <tr key={role.key} className={`border-b last:border-0 ${ri % 2 ? "bg-gray-50/40" : ""}`}>
                <td className="py-3 px-4 font-medium text-sm">{role.label}</td>
                {P_ACTIONS.map((action) => {
                  const checked = !!(data as any)[role.key]?.[action.key];
                  return (
                    <td key={action.key} className="py-3 px-2 text-center">
                      <button onClick={() => toggle(role.key, action.key)}
                        className={`w-5 h-5 rounded border-2 flex items-center justify-center mx-auto transition-colors ${checked ? "bg-[#1e3a5f] border-[#1e3a5f] text-white" : "border-gray-300 hover:border-gray-400"}`}>
                        {checked && <svg viewBox="0 0 10 8" className="w-3 h-2.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 4l2.5 2.5L9 1" /></svg>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 12. Employee ID Settings ────────────────────────────────────────────────

function EmployeeIdSection() {
  const { data, set, save, isPending, saved } = useSettings("employee-id", {
    prefix: "EMP", padding: 4, startNumber: 1, cardTemplate: "standard",
    barcodeEnabled: false, qrCodeEnabled: true,
  });
  const preview = `${data.prefix || "EMP"}-${String(data.startNumber).padStart(Number(data.padding), "0")}`;
  return (
    <div className="space-y-4 max-w-2xl">
      <SCard>
        <p className="text-sm font-semibold mb-3">Employee Code Format</p>
        <div className="grid grid-cols-3 gap-4 mb-3">
          <div><FL>Prefix</FL><Input value={data.prefix} onChange={(e) => set("prefix", e.target.value.toUpperCase())} maxLength={6} className="h-9 text-sm bg-gray-50" /></div>
          <div><FL>Padding (digits)</FL>
            <Select value={String(data.padding)} onValueChange={(v) => set("padding", Number(v))}>
              <SelectTrigger className="h-9 text-sm bg-gray-50"><SelectValue /></SelectTrigger>
              <SelectContent>{[2,3,4,5,6].map((n) => <SelectItem key={n} value={String(n)}>{n} digits</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><FL>Starting Number</FL><Input type="number" min={1} value={data.startNumber} onChange={(e) => set("startNumber", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></div>
        </div>
        <div className="bg-gray-50 rounded-xl px-4 py-2.5 text-sm border border-gray-200">
          Preview: <span className="font-mono font-bold text-[#1e3a5f] ml-1">{preview}</span>
        </div>
      </SCard>
      <SCard>
        <p className="text-sm font-semibold mb-3">Card Template</p>
        <Select value={data.cardTemplate} onValueChange={(v) => set("cardTemplate", v)}>
          <SelectTrigger className="h-9 text-sm bg-gray-50 max-w-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="standard">Standard</SelectItem>
            <SelectItem value="photo">Photo ID Card</SelectItem>
            <SelectItem value="minimal">Minimal</SelectItem>
            <SelectItem value="branded">School Branded</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex gap-6 mt-4">
          {[{ key: "barcodeEnabled", label: "Barcode", desc: "Include barcode on card" }, { key: "qrCodeEnabled", label: "QR Code", desc: "Include QR code on card" }].map((item) => (
            <div key={item.key} className="flex items-center gap-2.5">
              <Toggle checked={!!(data as any)[item.key]} onChange={(v) => set(item.key as any, v)} />
              <div><p className="text-sm font-medium">{item.label}</p><p className="text-xs text-muted-foreground">{item.desc}</p></div>
            </div>
          ))}
        </div>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 13. Separation & Exit ───────────────────────────────────────────────────

function SeparationSection() {
  const { data, set, save, isPending, saved } = useSettings("separation", {
    noticePeriodDays: 30,
    clearanceItems: ["Library Clearance", "IT Assets Return", "Keys Return", "Finance Clearance", "HR Clearance", "Admin Clearance"],
    finalSettlementDays: 45, certificateTemplate: "standard",
  });
  return (
    <div className="space-y-4 max-w-2xl">
      <div className="grid grid-cols-2 gap-4">
        <SCard><FL>Notice Period (days)</FL><Input type="number" min={0} value={data.noticePeriodDays} onChange={(e) => set("noticePeriodDays", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></SCard>
        <SCard><FL>Final Settlement Deadline (days)</FL><Input type="number" min={0} value={data.finalSettlementDays} onChange={(e) => set("finalSettlementDays", Number(e.target.value))} className="h-9 text-sm bg-gray-50" /></SCard>
      </div>
      <SCard><p className="text-sm font-semibold mb-3">Clearance Checklist Items</p>
        <EditableList items={data.clearanceItems} onChange={(v) => set("clearanceItems", v)} placeholder="Add clearance item…" /></SCard>
      <SCard>
        <FL>Experience Certificate Template</FL>
        <Select value={data.certificateTemplate} onValueChange={(v) => set("certificateTemplate", v)}>
          <SelectTrigger className="h-9 text-sm bg-gray-50 max-w-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="standard">Standard</SelectItem>
            <SelectItem value="formal">Formal / Official</SelectItem>
            <SelectItem value="brief">Brief</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── 14. AI HR Assistant ─────────────────────────────────────────────────────

const AI_ITEMS = [
  { key: "aiScreeningEnabled",       label: "AI Recruitment Screening",       desc: "Auto-screen applicants using AI based on job requirements" },
  { key: "aiJobDescEnabled",         label: "AI Job Description Generator",   desc: "Generate job descriptions from a few keywords" },
  { key: "aiPerformanceReviewEnabled", label: "AI Performance Review Generator", desc: "Produce draft reviews from attendance and KPI data" },
  { key: "aiPolicyGeneratorEnabled", label: "AI HR Policy Generator",         desc: "Generate custom HR policy documents using AI" },
];

function AiHrSection() {
  const { data, set, save, isPending, saved } = useSettings("ai-hr", {
    aiScreeningEnabled: false, aiJobDescEnabled: true,
    aiPerformanceReviewEnabled: false, aiPolicyGeneratorEnabled: true,
    language: "english", urduEnabled: false,
  });
  return (
    <div className="space-y-3 max-w-xl">
      {AI_ITEMS.map((item) => (
        <SCard key={item.key}>
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-sm font-medium">{item.label}</p><p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.desc}</p></div>
            <Toggle checked={!!(data as any)[item.key]} onChange={(v) => set(item.key as any, v)} />
          </div>
        </SCard>
      ))}
      <SCard>
        <div className="grid grid-cols-2 gap-4">
          <div><FL>Primary Language</FL>
            <Select value={data.language} onValueChange={(v) => set("language", v)}>
              <SelectTrigger className="h-9 text-sm bg-gray-50"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="english">English</SelectItem>
                <SelectItem value="urdu">Urdu</SelectItem>
                <SelectItem value="bilingual">Bilingual (English + Urdu)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2.5 pt-5">
            <Toggle checked={data.urduEnabled} onChange={(v) => set("urduEnabled", v)} />
            <span className="text-sm">Urdu Content Support</span>
          </div>
        </div>
      </SCard>
      <SaveBar isPending={isPending} saved={saved} onClick={save} />
    </div>
  );
}

// ─── Dispatcher ───────────────────────────────────────────────────────────────

const RENDER: Record<string, () => JSX.Element> = {
  organization:     () => <OrganizationSection />,
  designations:     () => <DesignationsSection />,
  departments:      () => <DepartmentsSection />,
  "employee-types": () => <EmployeeTypesSection />,
  leave:            () => <LeaveSection />,
  attendance:       () => <AttendanceSection />,
  recruitment:      () => <RecruitmentSection />,
  performance:      () => <PerformanceSection />,
  documents:        () => <DocumentsSection />,
  notifications:    () => <NotificationsSection />,
  permissions:      () => <PermissionsSection />,
  "employee-id":    () => <EmployeeIdSection />,
  separation:       () => <SeparationSection />,
  "ai-hr":          () => <AiHrSection />,
};

export default function HRSettingSectionPage({ section }: { section: string }) {
  const [, setLocation] = useLocation();
  const meta = META[section];
  if (!meta) return <p className="text-muted-foreground text-sm p-8">Section not found.</p>;
  const { Icon, iconBg, iconColor, title, desc } = meta;
  const renderFn = RENDER[section];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setLocation("/staff/settings")}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft size={14} /> HR Settings
        </button>
        <span className="text-muted-foreground text-sm">/</span>
        <div className="flex items-center gap-2.5">
          <div className={`p-2 rounded-xl ${iconBg}`}><Icon size={16} className={iconColor} /></div>
          <div>
            <h1 className="text-lg font-bold leading-tight">{title}</h1>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </div>
        </div>
      </div>
      {renderFn ? renderFn() : <p className="text-sm text-muted-foreground">Coming soon…</p>}
    </div>
  );
}
