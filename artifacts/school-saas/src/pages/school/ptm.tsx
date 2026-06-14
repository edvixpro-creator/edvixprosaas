import { useState, useEffect, useMemo, useRef } from "react";
import {
  CalendarCheck, Plus, X, Trash2, Clock, Users, Edit3, AlertCircle,
  CheckCircle2, XCircle, Calendar, BarChart3, ClipboardList, BookMarked,
  Sparkles, RefreshCw, Search, ChevronDown, ChevronRight, UserCheck,
  MessageSquare, Flag, Bell, Download, User, GraduationCap, School,
  Zap, FileText, Send, Languages, Bot, TrendingUp, Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const api = (path: string, opts?: RequestInit) =>
  fetch(`${BASE}${path}`, { ...opts, headers: { "Content-Type": "application/json", ...(opts?.headers ?? {}) }, credentials: "include" });

// ── PTM Type Config ───────────────────────────────────────────────────────────
const PTM_TYPES: Record<string, { label: string; group: string; color: string; icon: any }> = {
  individual_single:          { label: "Single Student",     group: "Individual", color: "bg-violet-100 text-violet-700",  icon: User },
  individual_parent_request:  { label: "Parent Request",     group: "Individual", color: "bg-blue-100 text-blue-700",     icon: Users },
  individual_teacher_request: { label: "Teacher Request",    group: "Individual", color: "bg-indigo-100 text-indigo-700", icon: UserCheck },
  individual_principal:       { label: "Principal Meeting",  group: "Individual", color: "bg-purple-100 text-purple-700", icon: School },
  individual_counseling:      { label: "Counseling Session", group: "Individual", color: "bg-pink-100 text-pink-700",     icon: MessageSquare },
  class_full:                 { label: "Full Class PTM",     group: "Class",      color: "bg-emerald-100 text-emerald-700", icon: Users },
  class_section:              { label: "Section-wise PTM",   group: "Class",      color: "bg-teal-100 text-teal-700",    icon: ClipboardList },
  class_grade:                { label: "Grade-wise PTM",     group: "Class",      color: "bg-cyan-100 text-cyan-700",    icon: TrendingUp },
  class_subject:              { label: "Subject-specific",   group: "Class",      color: "bg-orange-100 text-orange-700",icon: BookMarked },
  class_exam_result:          { label: "Exam Result PTM",    group: "Class",      color: "bg-red-100 text-red-700",      icon: GraduationCap },
};

const SESSION_STATUS: Record<string, { label: string; color: string }> = {
  draft:       { label: "Draft",       color: "bg-slate-100 text-slate-600" },
  scheduled:   { label: "Scheduled",   color: "bg-blue-100 text-blue-700" },
  in_progress: { label: "In Progress", color: "bg-amber-100 text-amber-700" },
  completed:   { label: "Completed",   color: "bg-emerald-100 text-emerald-700" },
  cancelled:   { label: "Cancelled",   color: "bg-red-100 text-red-600" },
};

const MEETING_STATUS: Record<string, { label: string; color: string; icon: any }> = {
  scheduled:   { label: "Scheduled",   color: "bg-blue-100 text-blue-700",       icon: Clock },
  confirmed:   { label: "Confirmed",   color: "bg-violet-100 text-violet-700",   icon: CheckCircle2 },
  in_progress: { label: "In Progress", color: "bg-amber-100 text-amber-700",     icon: Zap },
  completed:   { label: "Completed",   color: "bg-emerald-100 text-emerald-700", icon: CheckCircle2 },
  cancelled:   { label: "Cancelled",   color: "bg-red-100 text-red-600",         icon: XCircle },
  no_show:     { label: "No Show",     color: "bg-slate-100 text-slate-500",     icon: AlertCircle },
};

function Pill({ status, map }: { status: string; map: Record<string, any> }) {
  const cfg = map[status] ?? { label: status, color: "bg-slate-100 text-slate-500" };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg.color}`}>
      {Icon && <Icon className="w-3 h-3" />}{cfg.label}
    </span>
  );
}

function TypeBadge({ type }: { type: string }) {
  const cfg = PTM_TYPES[type] ?? { label: type, color: "bg-slate-100 text-slate-500", icon: Calendar };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium ${cfg.color}`}>
      <Icon className="w-3 h-3" />{cfg.label}
    </span>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PTMPage() {
  const { toast } = useToast();
  const [tab, setTab]     = useState("dashboard");
  const [stats, setStats] = useState<any>(null);
  const loadStats = () => api("/api/ptm/stats").then(r => r.ok ? r.json() : null).then(d => d && setStats(d));
  useEffect(() => { loadStats(); }, []);

  const TABS = [
    { id: "dashboard", label: "Dashboard",    icon: BarChart3 },
    { id: "schedule",  label: "Schedule",     icon: Calendar },
    { id: "meetings",  label: "Meetings",     icon: ClipboardList },
    { id: "followups", label: "Follow-Ups",   icon: Flag },
    { id: "ai",        label: "AI Assistant", icon: Bot },
    { id: "reports",   label: "Reports",      icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/20 to-purple-50/20">
      {/* Hero */}
      <div className="bg-gradient-to-r from-indigo-800 via-violet-700 to-purple-700 px-6 py-7">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Parent-Teacher Meetings</h1>
              <p className="text-indigo-200 text-sm">Schedule · Track · Collaborate · Improve</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              { label: "Sessions",     value: stats?.totalSessions     ?? "—" },
              { label: "Today",        value: stats?.todayMeetings      ?? "—" },
              { label: "Upcoming",     value: stats?.upcomingSessions   ?? "—" },
              { label: "Completed",    value: stats?.completedMeetings  ?? "—" },
              { label: "Confirmed",    value: stats?.confirmedParents   ?? "—" },
              { label: "Absent",       value: stats?.absentParents      ?? "—" },
              { label: "Follow-Ups",   value: stats?.followUpCases      ?? "—" },
              { label: "Attend. Rate", value: stats?.attendanceRate != null ? `${stats.attendanceRate}%` : "—" },
            ].map(({ label, value }) => (
              <div key={label} className="bg-white/10 backdrop-blur rounded-xl px-3 py-2.5 text-center">
                <p className="text-xl font-bold text-white">{value}</p>
                <p className="text-xs text-white/60 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-0.5 overflow-x-auto">
            {TABS.map(t => {
              const Icon = t.icon;
              return (
                <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-1.5 px-4 py-3.5 text-sm font-medium whitespace-nowrap border-b-2 transition-all ${tab === t.id ? "border-violet-600 text-violet-700" : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-200"}`}>
                  <Icon className="w-4 h-4" />{t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {tab === "dashboard" && <DashboardTab stats={stats} onNavigate={setTab} onRefresh={loadStats} toast={toast} />}
        {tab === "schedule"  && <ScheduleTab  toast={toast} onRefresh={loadStats} />}
        {tab === "meetings"  && <MeetingsTab  toast={toast} onRefresh={loadStats} />}
        {tab === "followups" && <FollowUpsTab toast={toast} onRefresh={loadStats} />}
        {tab === "ai"        && <AITab        toast={toast} />}
        {tab === "reports"   && <ReportsTab   />}
      </div>
    </div>
  );
}

// ── Dashboard Tab ─────────────────────────────────────────────────────────────
function DashboardTab({ stats, onNavigate, onRefresh, toast }: any) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [seeding, setSeeding] = useState(false);

  const loadData = () => {
    api("/api/ptm/sessions").then(r => r.ok ? r.json() : []).then(setSessions);
    api("/api/ptm/meetings?followUp=1").then(r => r.ok ? r.json() : []).then(setFollowUps);
  };
  useEffect(() => { loadData(); }, []);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await api("/api/ptm/seed-demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Seed failed", description: data.error, variant: "destructive" }); return; }
      if (data.message) { toast({ title: "Already seeded", description: data.message }); return; }
      toast({ title: "Demo data loaded!", description: `${data.sessions} sessions · ${data.slots} slots · ${data.meetings} meetings created.` });
      loadData();
      onRefresh();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSeeding(false);
    }
  };

  const today    = new Date().toISOString().slice(0, 10);
  const upcoming = sessions.filter(s => s.date >= today && s.status !== "cancelled").slice(0, 6);

  const ACTIONS = [
    { icon: Plus,          label: "New PTM Session",  color: "from-violet-600 to-indigo-600", tab: "schedule" },
    { icon: ClipboardList, label: "Manage Meetings",  color: "from-blue-600 to-cyan-600",     tab: "meetings" },
    { icon: Flag,          label: "Follow-Ups",       color: "from-amber-500 to-orange-500",  tab: "followups" },
    { icon: Bot,           label: "AI Assistant",     color: "from-emerald-600 to-teal-600",  tab: "ai" },
    { icon: FileText,      label: "Reports",          color: "from-rose-500 to-pink-500",     tab: "reports" },
    { icon: BarChart3,     label: "Analytics",        color: "from-slate-600 to-slate-700",   tab: "reports" },
  ];

  return (
    <div className="space-y-6">
      {/* Load Demo Data banner — shown when no sessions yet */}
      {sessions.length === 0 && (
        <div className="bg-gradient-to-r from-violet-50 to-indigo-50 border border-violet-100 rounded-2xl px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4 text-violet-600" />
            </div>
            <div>
              <p className="font-semibold text-slate-700 text-sm">No PTM data yet</p>
              <p className="text-xs text-slate-400">Load demo sessions, slots, meetings &amp; parent records to explore the module.</p>
            </div>
          </div>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap flex-shrink-0"
          >
            {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {seeding ? "Loading…" : "Load Demo Data"}
          </button>
        </div>
      )}

      {/* PTM Type breakdown */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <User className="w-4 h-4 text-violet-500" />
            <p className="font-semibold text-slate-700">Individual PTMs</p>
          </div>
          <p className="text-4xl font-bold text-violet-600">{stats?.individualPTMs ?? 0}</p>
          <p className="text-xs text-slate-400 mt-1">Single, Request, Counseling…</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-emerald-500" />
            <p className="font-semibold text-slate-700">Class PTMs</p>
          </div>
          <p className="text-4xl font-bold text-emerald-600">{stats?.classPTMs ?? 0}</p>
          <p className="text-xs text-slate-400 mt-1">Full class, Section, Subject…</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <Flag className="w-4 h-4 text-amber-500" />
            <p className="font-semibold text-slate-700">Follow-Up Cases</p>
          </div>
          <p className="text-4xl font-bold text-amber-600">{stats?.followUpCases ?? 0}</p>
          <p className="text-xs text-slate-400 mt-1">Pending action items</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
        {ACTIONS.map(({ icon: Icon, label, color, tab }) => (
          <button key={tab + label} onClick={() => onNavigate(tab)} className={`flex flex-col items-center gap-2 p-4 rounded-2xl bg-gradient-to-br ${color} text-white shadow-sm hover:shadow-md hover:scale-[1.02] transition-all`}>
            <Icon className="w-5 h-5" />
            <span className="text-xs font-semibold text-center leading-tight">{label}</span>
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Upcoming Sessions */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-700 flex items-center gap-2"><Calendar className="w-4 h-4 text-violet-500" />Upcoming Sessions</h3>
            <button onClick={() => onNavigate("schedule")} className="text-xs text-violet-600 hover:underline">View all</button>
          </div>
          {upcoming.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">No upcoming sessions</div>
          ) : (
            <div className="divide-y divide-slate-50">
              {upcoming.map(s => (
                <div key={s.id} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50/50">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-100 to-indigo-100 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-4 h-4 text-violet-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-700 text-sm truncate">{s.title}</p>
                    <p className="text-xs text-slate-400">{s.date}{s.venue ? ` · ${s.venue}` : ""}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <TypeBadge type={s.ptmType} />
                    <Pill status={s.status} map={SESSION_STATUS} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Follow-Up Cases */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-700 flex items-center gap-2"><Flag className="w-4 h-4 text-amber-500" />Follow-Up Cases</h3>
            <button onClick={() => onNavigate("followups")} className="text-xs text-violet-600 hover:underline">View all</button>
          </div>
          {followUps.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">No pending follow-ups</div>
          ) : (
            <div className="divide-y divide-slate-50">
              {followUps.slice(0, 5).map(m => (
                <div key={m.id} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50/50">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                    <Flag className="w-3.5 h-3.5 text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-700 text-sm">{m.student ? `${m.student.firstName} ${m.student.lastName}` : "Student"}</p>
                    <p className="text-xs text-slate-400 truncate">{m.actionItems ? m.actionItems.slice(0, 60) + "…" : "Action required"}</p>
                  </div>
                  {m.followUpDate && <span className="text-xs text-amber-600 font-medium whitespace-nowrap">{m.followUpDate}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Schedule Tab ──────────────────────────────────────────────────────────────
function ScheduleTab({ toast, onRefresh }: any) {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing]   = useState<any>(null);
  const [saving, setSaving]     = useState(false);
  const [form, setForm] = useState({ title: "", ptmType: "individual_single", date: "", venue: "", onlineLink: "", description: "", slotDuration: 15 });
  const [showSlots, setShowSlots] = useState<string | null>(null);
  const [staff, setStaff]       = useState<any[]>([]);
  const [slots, setSlots]       = useState<any[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [gen, setGen]           = useState({ staffId: "", startTime: "08:00", endTime: "12:00" });

  const load = () => {
    setLoading(true);
    api("/api/ptm/sessions").then(r => r.ok ? r.json() : []).then(d => { setSessions(d); setLoading(false); });
  };
  useEffect(() => { load(); api("/api/staff").then(r => r.ok ? r.json() : []).then(d => setStaff(Array.isArray(d) ? d : d.staff ?? [])); }, []);

  const openSlots = (sessionId: string) => {
    setShowSlots(sessionId); setSlotsLoading(true);
    api(`/api/ptm/sessions/${sessionId}/slots`).then(r => r.ok ? r.json() : []).then(d => { setSlots(d); setSlotsLoading(false); });
  };

  const save = async () => {
    if (!form.title || !form.date) return toast({ title: "Title and date required", variant: "destructive" });
    setSaving(true);
    const res = editing
      ? await api(`/api/ptm/sessions/${editing.id}`, { method: "PUT", body: JSON.stringify(form) })
      : await api("/api/ptm/sessions", { method: "POST", body: JSON.stringify(form) });
    setSaving(false);
    if (res.ok) { load(); onRefresh(); setShowForm(false); toast({ title: editing ? "Session updated" : "Session created" }); }
    else toast({ title: "Error", variant: "destructive" });
  };

  const updateStatus = async (id: string, status: string) => {
    const res = await api(`/api/ptm/sessions/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
    if (res.ok) { load(); onRefresh(); toast({ title: `Marked as ${status}` }); }
  };

  const del = async (id: string) => {
    if (!confirm("Delete this session and all its data?")) return;
    const res = await api(`/api/ptm/sessions/${id}`, { method: "DELETE" });
    if (res.ok) { load(); onRefresh(); if (showSlots === id) setShowSlots(null); toast({ title: "Deleted" }); }
  };

  const generateSlots = async (sessionId: string) => {
    if (!gen.staffId) return toast({ title: "Select a teacher", variant: "destructive" });
    const sess = sessions.find(s => s.id === sessionId);
    const res = await api(`/api/ptm/sessions/${sessionId}/slots/bulk`, {
      method: "POST", body: JSON.stringify({ staffId: gen.staffId, startTime: gen.startTime, endTime: gen.endTime, duration: sess?.slotDuration ?? 15 }),
    });
    if (res.ok) { const data = await res.json(); openSlots(sessionId); toast({ title: `${data.length} slots generated` }); }
    else toast({ title: "Error generating slots", variant: "destructive" });
  };

  const deleteSlot = async (slotId: string) => {
    const res = await api(`/api/ptm/slots/${slotId}`, { method: "DELETE" });
    if (res.ok) setSlots(prev => prev.filter(s => s.id !== slotId));
  };

  const filtered = useMemo(() => {
    let list = sessions;
    if (typeFilter) list = list.filter(s => s.ptmType === typeFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(s => s.title.toLowerCase().includes(q) || s.venue?.toLowerCase().includes(q)); }
    return list;
  }, [sessions, search, typeFilter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm w-56 outline-none focus:ring-2 focus:ring-violet-200 bg-white" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 bg-white" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <optgroup label="Individual PTM">
              {Object.entries(PTM_TYPES).filter(([, v]) => v.group === "Individual").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </optgroup>
            <optgroup label="Class PTM">
              {Object.entries(PTM_TYPES).filter(([, v]) => v.group === "Class").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </optgroup>
          </select>
          <button onClick={load} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 bg-white"><RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? "animate-spin" : ""}`} /></button>
        </div>
        <button onClick={() => { setEditing(null); setForm({ title: "", ptmType: "individual_single", date: "", venue: "", onlineLink: "", description: "", slotDuration: 15 }); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium hover:shadow-md transition-all">
          <Plus className="w-4 h-4" /> New Session
        </button>
      </div>

      {/* Session Create/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="font-semibold text-slate-800 text-lg">{editing ? "Edit Session" : "New PTM Session"}</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">PTM Type *</label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {Object.entries(PTM_TYPES).map(([k, v]) => {
                    const Icon = v.icon;
                    return (
                      <button key={k} type="button" onClick={() => setForm(f => ({ ...f, ptmType: k }))}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-sm transition-all ${form.ptmType === k ? "border-violet-400 bg-violet-50 text-violet-700" : "border-slate-200 hover:border-slate-300"}`}>
                        <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="text-xs font-medium">{v.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Title *</label>
                <input className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" placeholder="e.g. Term 2 PTM 2026" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                  <input type="date" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Slot Duration (min)</label>
                  <select className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={form.slotDuration} onChange={e => setForm(f => ({ ...f, slotDuration: Number(e.target.value) }))}>
                    {[5, 10, 15, 20, 30, 45, 60].map(d => <option key={d} value={d}>{d} min</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Venue</label>
                <input className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" placeholder="Main Hall, Room 4…" value={form.venue} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Online Meeting Link</label>
                <input className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" placeholder="https://meet.google.com/…" value={form.onlineLink} onChange={e => setForm(f => ({ ...f, onlineLink: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <textarea className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 resize-none" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2 sticky bottom-0 bg-white">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">Cancel</button>
              <button onClick={save} disabled={saving} className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50">
                {saving ? "Saving…" : editing ? "Save Changes" : "Create Session"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sessions grid */}
      {loading ? (
        <div className="py-16 text-center text-slate-400">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm py-16 text-center text-slate-400">
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No sessions found</p>
          <p className="text-sm mt-1">Create your first PTM session to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(s => (
            <div key={s.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 flex items-center gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <TypeBadge type={s.ptmType} />
                    <Pill status={s.status} map={SESSION_STATUS} />
                  </div>
                  <h4 className="font-semibold text-slate-800">{s.title}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{s.date}{s.venue ? ` · ${s.venue}` : ""}{s.onlineLink ? ` · Online` : ""}</p>
                </div>
                <div className="flex items-center gap-4 text-center">
                  <div><p className="text-lg font-bold text-slate-700">{s.slotCount}</p><p className="text-xs text-slate-400">Slots</p></div>
                  <div><p className="text-lg font-bold text-slate-700">{s.meetingCount}</p><p className="text-xs text-slate-400">Meetings</p></div>
                  <div><p className="text-lg font-bold text-emerald-600">{s.completedCount}</p><p className="text-xs text-slate-400">Done</p></div>
                </div>
                <div className="flex items-center gap-1.5">
                  {s.status === "draft"       && <button onClick={() => updateStatus(s.id, "scheduled")}   className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-700 text-xs font-medium hover:bg-blue-200">Publish</button>}
                  {s.status === "scheduled"   && <button onClick={() => updateStatus(s.id, "in_progress")} className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-700 text-xs font-medium hover:bg-amber-200">Start</button>}
                  {s.status === "in_progress" && <button onClick={() => updateStatus(s.id, "completed")}   className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-medium hover:bg-emerald-200">Complete</button>}
                  <button onClick={() => openSlots(showSlots === s.id ? null as any : s.id)} className="px-2.5 py-1 rounded-lg bg-violet-100 text-violet-700 text-xs font-medium hover:bg-violet-200 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Slots {showSlots === s.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>
                  <button onClick={() => { setEditing(s); setForm({ title: s.title, ptmType: s.ptmType, date: s.date, venue: s.venue ?? "", onlineLink: s.onlineLink ?? "", description: s.description ?? "", slotDuration: s.slotDuration }); setShowForm(true); }} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"><Edit3 className="w-3.5 h-3.5" /></button>
                  <button onClick={() => del(s.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>

              {/* Slot panel */}
              {showSlots === s.id && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <select className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white outline-none" value={gen.staffId} onChange={e => setGen(g => ({ ...g, staffId: e.target.value }))}>
                      <option value="">Select teacher…</option>
                      {staff.map(t => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}{t.designation ? ` (${t.designation})` : t.department ? ` · ${t.department}` : ""}</option>)}
                    </select>
                    <input type="time" className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white outline-none" value={gen.startTime} onChange={e => setGen(g => ({ ...g, startTime: e.target.value }))} />
                    <span className="text-xs text-slate-400">to</span>
                    <input type="time" className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white outline-none" value={gen.endTime} onChange={e => setGen(g => ({ ...g, endTime: e.target.value }))} />
                    <button onClick={() => generateSlots(s.id)} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-700">
                      <Sparkles className="w-3 h-3" /> Generate
                    </button>
                  </div>
                  {slotsLoading ? <p className="text-xs text-slate-400">Loading…</p> : slots.length === 0 ? (
                    <p className="text-xs text-slate-400">No slots yet — use the generator above</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {slots.map(sl => (
                        <div key={sl.id} className={`group flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${sl.isBooked ? "bg-violet-50 border-violet-200 text-violet-700" : "bg-white border-slate-200 text-slate-600"}`}>
                          <span>{sl.staff?.firstName} {sl.staff?.lastName?.[0]}.</span>
                          <span className="text-slate-400">·</span>
                          <span>{sl.startTime}</span>
                          {sl.isBooked ? <span className="w-1.5 h-1.5 rounded-full bg-violet-500 ml-0.5" /> : <button onClick={() => deleteSlot(sl.id)} className="ml-1 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100"><X className="w-3 h-3" /></button>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Meetings Tab ──────────────────────────────────────────────────────────────
function MeetingsTab({ toast, onRefresh }: any) {
  const [meetings, setMeetings]   = useState<any[]>([]);
  const [sessions, setSessions]   = useState<any[]>([]);
  const [students, setStudents]   = useState<any[]>([]);
  const [staff, setStaff]         = useState<any[]>([]);
  const [freeSlots, setFreeSlots] = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [sessionFilter, setSessionFilter] = useState("");
  const [statusFilter, setStatusFilter]   = useState("");
  const [search, setSearch]       = useState("");
  const [expanded, setExpanded]   = useState<string | null>(null);
  const [showForm, setShowForm]   = useState(false);
  const [saving, setSaving]       = useState(false);
  const [mForm, setMForm]         = useState<any>({ sessionId: "", slotId: "", studentId: "", staffId: "", scheduledTime: "", attendees: [{ name: "", email: "", phone: "", relationship: "father" }] });
  const [editNotes, setEditNotes] = useState<string | null>(null);
  const [notesForm, setNotesForm] = useState<any>({});
  const [savingNotes, setSavingNotes] = useState(false);

  const load = () => {
    setLoading(true);
    const qs = sessionFilter ? `?sessionId=${sessionFilter}` : "";
    api(`/api/ptm/meetings${qs}`).then(r => r.ok ? r.json() : []).then(d => { setMeetings(d); setLoading(false); });
  };

  useEffect(() => {
    api("/api/ptm/sessions").then(r => r.ok ? r.json() : []).then(setSessions);
    api("/api/students").then(r => r.ok ? r.json() : []).then(d => setStudents(Array.isArray(d) ? d : d.students ?? []));
    api("/api/staff").then(r => r.ok ? r.json() : []).then(d => setStaff(Array.isArray(d) ? d : d.staff ?? []));
    load();
  }, []);

  useEffect(() => { load(); }, [sessionFilter]);

  useEffect(() => {
    if (!mForm.sessionId) { setFreeSlots([]); return; }
    api(`/api/ptm/sessions/${mForm.sessionId}/slots`).then(r => r.ok ? r.json() : []).then(d => setFreeSlots(d.filter((sl: any) => !sl.isBooked)));
  }, [mForm.sessionId]);

  const saveMeeting = async () => {
    if (!mForm.sessionId) return toast({ title: "Select a session", variant: "destructive" });
    setSaving(true);
    const body = { ...mForm, attendees: mForm.attendees.filter((a: any) => a.name.trim()) };
    const res = await api("/api/ptm/meetings", { method: "POST", body: JSON.stringify(body) });
    setSaving(false);
    if (res.ok) { load(); onRefresh(); setShowForm(false); toast({ title: "Meeting scheduled" }); }
    else toast({ title: "Error", variant: "destructive" });
  };

  const updateStatus = async (id: string, status: string) => {
    const res = await api(`/api/ptm/meetings/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
    if (res.ok) { load(); onRefresh(); }
  };

  const updateAttendance = async (id: string, field: string, value: string) => {
    const res = await api(`/api/ptm/meetings/${id}`, { method: "PUT", body: JSON.stringify({ [field]: value }) });
    if (res.ok) { setMeetings(prev => prev.map(m => m.id === id ? { ...m, [field]: value } : m)); onRefresh(); }
  };

  const saveNotes = async (id: string) => {
    setSavingNotes(true);
    const res = await api(`/api/ptm/meetings/${id}`, { method: "PUT", body: JSON.stringify(notesForm) });
    setSavingNotes(false);
    if (res.ok) { load(); setEditNotes(null); toast({ title: "Notes saved" }); }
  };

  const del = async (id: string) => {
    if (!confirm("Delete this meeting?")) return;
    const res = await api(`/api/ptm/meetings/${id}`, { method: "DELETE" });
    if (res.ok) { load(); onRefresh(); toast({ title: "Deleted" }); }
  };

  const filtered = useMemo(() => {
    let list = meetings;
    if (statusFilter) list = list.filter(m => m.status === statusFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(m => `${m.student?.firstName ?? ""} ${m.student?.lastName ?? ""}`.toLowerCase().includes(q) || `${m.teacher?.firstName ?? ""} ${m.teacher?.lastName ?? ""}`.toLowerCase().includes(q) || m.attendees?.some((a: any) => a.name.toLowerCase().includes(q))); }
    return list;
  }, [meetings, statusFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input className="pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm w-52 outline-none focus:ring-2 focus:ring-violet-200 bg-white" placeholder="Search student / teacher…" value={search} onChange={e => setSearch(e.target.value)} /></div>
          <select className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 bg-white" value={sessionFilter} onChange={e => setSessionFilter(e.target.value)}><option value="">All Sessions</option>{sessions.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select>
          <select className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">All Statuses</option>{Object.entries(MEETING_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <button onClick={load} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 bg-white"><RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? "animate-spin" : ""}`} /></button>
        </div>
        <button onClick={() => { setMForm({ sessionId: "", slotId: "", studentId: "", staffId: "", scheduledTime: "", attendees: [{ name: "", email: "", phone: "", relationship: "father" }] }); setShowForm(true); }} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium hover:shadow-md transition-all"><Plus className="w-4 h-4" /> Schedule Meeting</button>
      </div>

      {/* New Meeting Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-semibold text-slate-800 text-lg">Schedule Meeting</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Session *</label>
                  <select className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={mForm.sessionId} onChange={e => setMForm((f: any) => ({ ...f, sessionId: e.target.value, slotId: "" }))}>
                    <option value="">Select session…</option>{sessions.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Time Slot</label>
                  <select className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={mForm.slotId} onChange={e => setMForm((f: any) => ({ ...f, slotId: e.target.value }))}>
                    <option value="">No slot / manual time</option>{freeSlots.map(sl => <option key={sl.id} value={sl.id}>{sl.startTime}–{sl.endTime} · {sl.staff?.firstName} {sl.staff?.lastName}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Student</label>
                  <select className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={mForm.studentId} onChange={e => setMForm((f: any) => ({ ...f, studentId: e.target.value }))}>
                    <option value="">Select student…</option>{students.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName} · {s.admissionNo}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Teacher</label>
                  <select className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={mForm.staffId} onChange={e => setMForm((f: any) => ({ ...f, staffId: e.target.value }))}>
                    <option value="">Select teacher…</option>{staff.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}{s.designation ? ` (${s.designation})` : s.department ? ` · ${s.department}` : ""}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Scheduled Time (if no slot)</label>
                <input type="time" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200" value={mForm.scheduledTime} onChange={e => setMForm((f: any) => ({ ...f, scheduledTime: e.target.value }))} />
              </div>
              {/* Attendees */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-slate-700">Guardian / Parent Attendees</label>
                  <button type="button" onClick={() => setMForm((f: any) => ({ ...f, attendees: [...f.attendees, { name: "", email: "", phone: "", relationship: "mother" }] }))} className="text-xs text-violet-600 hover:underline flex items-center gap-1"><Plus className="w-3 h-3" /> Add</button>
                </div>
                {mForm.attendees.map((a: any, i: number) => (
                  <div key={i} className="grid grid-cols-4 gap-2 mb-2">
                    <input className="col-span-2 border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-violet-200" placeholder="Name" value={a.name} onChange={e => { const arr = [...mForm.attendees]; arr[i] = { ...arr[i], name: e.target.value }; setMForm((f: any) => ({ ...f, attendees: arr })); }} />
                    <select className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none" value={a.relationship} onChange={e => { const arr = [...mForm.attendees]; arr[i] = { ...arr[i], relationship: e.target.value }; setMForm((f: any) => ({ ...f, attendees: arr })); }}>
                      {["father","mother","guardian","uncle","aunt","sibling","other"].map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                    </select>
                    <input className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-violet-200" placeholder="Phone" value={a.phone} onChange={e => { const arr = [...mForm.attendees]; arr[i] = { ...arr[i], phone: e.target.value }; setMForm((f: any) => ({ ...f, attendees: arr })); }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2 sticky bottom-0 bg-white">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">Cancel</button>
              <button onClick={saveMeeting} disabled={saving} className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50">{saving ? "Saving…" : "Schedule Meeting"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Meetings list */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
              <th className="px-4 py-3.5 text-left font-semibold w-6"></th>
              <th className="px-4 py-3.5 text-left font-semibold">Student</th>
              <th className="px-4 py-3.5 text-left font-semibold">Teacher</th>
              <th className="px-4 py-3.5 text-left font-semibold">Time</th>
              <th className="px-4 py-3.5 text-left font-semibold">Guardians</th>
              <th className="px-4 py-3.5 text-left font-semibold">Parent</th>
              <th className="px-4 py-3.5 text-left font-semibold">Status</th>
              <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="text-center py-12 text-slate-400">Loading…</td></tr>
            : filtered.length === 0 ? <tr><td colSpan={8} className="text-center py-12 text-slate-400">No meetings found</td></tr>
            : filtered.map((m, i) => (
              <>
                <tr key={m.id} className={`border-b border-slate-50 hover:bg-violet-50/20 cursor-pointer ${i % 2 !== 0 ? "bg-slate-50/30" : ""}`} onClick={() => setExpanded(expanded === m.id ? null : m.id)}>
                  <td className="px-4 py-3"><ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${expanded === m.id ? "rotate-90" : ""}`} /></td>
                  <td className="px-4 py-3">
                    {m.student ? <><p className="font-medium text-slate-700">{m.student.firstName} {m.student.lastName}</p><p className="text-xs text-slate-400">{m.student.admissionNo}</p></> : <span className="text-slate-300 text-xs italic">—</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-sm">{m.teacher ? `${m.teacher.firstName} ${m.teacher.lastName}` : <span className="text-slate-300 text-xs italic">—</span>}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{m.scheduledTime || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(m.attendees ?? []).slice(0, 2).map((a: any, j: number) => (
                        <span key={j} className={`text-xs px-1.5 py-0.5 rounded ${a.attended ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{a.name.split(" ")[0]}</span>
                      ))}
                      {m.attendees?.length > 2 && <span className="text-xs text-slate-400">+{m.attendees.length - 2}</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select className="text-xs border border-slate-200 rounded-lg px-1.5 py-1 outline-none bg-white" value={m.parentAttended} onChange={e => { e.stopPropagation(); updateAttendance(m.id, "parentAttended", e.target.value); }} onClick={e => e.stopPropagation()}>
                      <option value="unknown">Unknown</option><option value="yes">Present</option><option value="no">Absent</option>
                    </select>
                  </td>
                  <td className="px-4 py-3"><Pill status={m.status} map={MEETING_STATUS} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                      {m.status === "scheduled"   && <button onClick={() => updateStatus(m.id, "confirmed")}   className="px-2 py-0.5 rounded text-xs bg-violet-100 text-violet-700 hover:bg-violet-200 font-medium">Confirm</button>}
                      {m.status === "confirmed"   && <button onClick={() => updateStatus(m.id, "completed")}   className="px-2 py-0.5 rounded text-xs bg-emerald-100 text-emerald-700 hover:bg-emerald-200 font-medium">Done</button>}
                      {(m.status === "scheduled" || m.status === "confirmed") && <button onClick={() => updateStatus(m.id, "no_show")} className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 font-medium">No Show</button>}
                      <button onClick={() => { setEditNotes(m.id); setNotesForm({ meetingNotes: m.meetingNotes ?? "", discussionPoints: m.discussionPoints ?? "", teacherFeedback: m.teacherFeedback ?? "", parentFeedback: m.parentFeedback ?? "", actionItems: m.actionItems ?? "", improvementPlan: m.improvementPlan ?? "", followUpRequired: m.followUpRequired, followUpDate: m.followUpDate ?? "", followUpNotes: m.followUpNotes ?? "" }); }} className="p-1 rounded text-violet-500 hover:bg-violet-50"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => del(m.id)} className="p-1 rounded text-red-400 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
                {expanded === m.id && (
                  <tr key={m.id + "_exp"} className="bg-indigo-50/30">
                    <td colSpan={8} className="px-6 py-4">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                        {[["Meeting Notes", m.meetingNotes], ["Discussion Points", m.discussionPoints], ["Teacher Feedback", m.teacherFeedback], ["Parent Feedback", m.parentFeedback], ["Action Items", m.actionItems], ["Improvement Plan", m.improvementPlan]].map(([label, val]) => val && (
                          <div key={label as string}>
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">{label as string}</p>
                            <p className="text-slate-700 text-xs leading-relaxed whitespace-pre-wrap">{val as string}</p>
                          </div>
                        ))}
                        {m.followUpRequired && <div>
                          <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">Follow-Up Required</p>
                          <p className="text-slate-700 text-xs">{m.followUpDate ? `Due: ${m.followUpDate}` : "Date TBD"}</p>
                          {m.followUpNotes && <p className="text-slate-500 text-xs mt-0.5">{m.followUpNotes}</p>}
                        </div>}
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
        <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-400">{filtered.length} meeting{filtered.length !== 1 ? "s" : ""}</div>
      </div>

      {/* Notes Edit Modal */}
      {editNotes && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-semibold text-slate-800 text-lg">Meeting Notes & Feedback</h3>
              <button onClick={() => setEditNotes(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-6 py-5 grid grid-cols-2 gap-4">
              {[
                { key: "meetingNotes",    label: "Meeting Notes",     rows: 3 },
                { key: "discussionPoints",label: "Discussion Points",  rows: 3 },
                { key: "teacherFeedback", label: "Teacher Feedback",   rows: 3 },
                { key: "parentFeedback",  label: "Parent Feedback",    rows: 3 },
                { key: "actionItems",     label: "Action Items",       rows: 3 },
                { key: "improvementPlan", label: "Improvement Plan",   rows: 3 },
              ].map(({ key, label, rows }) => (
                <div key={key} className="col-span-1">
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">{label}</label>
                  <textarea rows={rows} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 resize-none" value={notesForm[key] ?? ""} onChange={e => setNotesForm((f: any) => ({ ...f, [key]: e.target.value }))} />
                </div>
              ))}
              <div className="col-span-2 flex items-center gap-4 bg-amber-50 rounded-xl px-4 py-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="rounded" checked={notesForm.followUpRequired ?? false} onChange={e => setNotesForm((f: any) => ({ ...f, followUpRequired: e.target.checked }))} />
                  <span className="text-sm font-medium text-amber-700">Follow-up required</span>
                </label>
                {notesForm.followUpRequired && (
                  <input type="date" className="border border-amber-200 rounded-lg px-3 py-1.5 text-sm outline-none bg-white" value={notesForm.followUpDate ?? ""} onChange={e => setNotesForm((f: any) => ({ ...f, followUpDate: e.target.value }))} />
                )}
              </div>
              {notesForm.followUpRequired && (
                <div className="col-span-2">
                  <textarea rows={2} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 resize-none" placeholder="Follow-up notes…" value={notesForm.followUpNotes ?? ""} onChange={e => setNotesForm((f: any) => ({ ...f, followUpNotes: e.target.value }))} />
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2 sticky bottom-0 bg-white">
              <button onClick={() => setEditNotes(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600">Cancel</button>
              <button onClick={() => saveNotes(editNotes)} disabled={savingNotes} className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-50">{savingNotes ? "Saving…" : "Save Notes"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Follow-Ups Tab ────────────────────────────────────────────────────────────
function FollowUpsTab({ toast, onRefresh }: any) {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading]   = useState(true);

  const load = () => {
    setLoading(true);
    api("/api/ptm/meetings?followUp=1").then(r => r.ok ? r.json() : []).then(d => { setMeetings(d); setLoading(false); });
  };
  useEffect(() => { load(); }, []);

  const markResolved = async (id: string) => {
    const res = await api(`/api/ptm/meetings/${id}`, { method: "PUT", body: JSON.stringify({ followUpRequired: false }) });
    if (res.ok) { load(); onRefresh(); toast({ title: "Follow-up resolved" }); }
  };

  const overdue  = meetings.filter(m => m.followUpDate && m.followUpDate < new Date().toISOString().slice(0, 10));
  const upcoming = meetings.filter(m => !m.followUpDate || m.followUpDate >= new Date().toISOString().slice(0, 10));

  return (
    <div className="space-y-6">
      {loading ? <div className="py-16 text-center text-slate-400">Loading…</div> : meetings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm py-16 text-center text-slate-400">
          <Flag className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No follow-up cases</p>
          <p className="text-sm mt-1">All meetings are resolved</p>
        </div>
      ) : (
        <>
          {overdue.length > 0 && (
            <div>
              <h3 className="font-semibold text-red-600 mb-3 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> Overdue ({overdue.length})</h3>
              <div className="space-y-3">
                {overdue.map(m => <FollowUpCard key={m.id} m={m} onResolve={markResolved} overdue />)}
              </div>
            </div>
          )}
          {upcoming.length > 0 && (
            <div>
              <h3 className="font-semibold text-slate-700 mb-3 flex items-center gap-2"><Flag className="w-4 h-4 text-amber-500" /> Pending Follow-Ups ({upcoming.length})</h3>
              <div className="space-y-3">
                {upcoming.map(m => <FollowUpCard key={m.id} m={m} onResolve={markResolved} />)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function FollowUpCard({ m, onResolve, overdue }: any) {
  return (
    <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden ${overdue ? "border-red-200" : "border-slate-100"}`}>
      <div className={`px-5 py-3 border-b flex items-center justify-between ${overdue ? "bg-red-50 border-red-100" : "bg-amber-50/50 border-slate-100"}`}>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${overdue ? "bg-red-100" : "bg-amber-100"}`}>
            <Flag className={`w-4 h-4 ${overdue ? "text-red-600" : "text-amber-600"}`} />
          </div>
          <div>
            <p className="font-semibold text-slate-700">{m.student ? `${m.student.firstName} ${m.student.lastName}` : "Student"}</p>
            <p className="text-xs text-slate-400">Teacher: {m.teacher ? `${m.teacher.firstName} ${m.teacher.lastName}` : "—"}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {m.followUpDate && <span className={`text-sm font-semibold ${overdue ? "text-red-600" : "text-amber-600"}`}>Due: {m.followUpDate}</span>}
          <button onClick={() => onResolve(m.id)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
          </button>
        </div>
      </div>
      <div className="px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        {m.actionItems     && <div><p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Action Items</p><p className="text-slate-700 text-xs leading-relaxed">{m.actionItems}</p></div>}
        {m.improvementPlan && <div><p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Improvement Plan</p><p className="text-slate-700 text-xs leading-relaxed">{m.improvementPlan}</p></div>}
        {m.followUpNotes   && <div><p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Notes</p><p className="text-slate-700 text-xs leading-relaxed">{m.followUpNotes}</p></div>}
      </div>
    </div>
  );
}

// ── AI Assistant Tab ──────────────────────────────────────────────────────────
function AITab({ toast }: any) {
  const [type, setType]           = useState("agenda");
  const [lang, setLang]           = useState("english");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedStaffId, setSelectedStaffId]     = useState("");
  const [result, setResult]       = useState("");
  const [loading, setLoading]     = useState(false);
  const [meetings, setMeetings]   = useState<any[]>([]);
  const [meetingId, setMeetingId] = useState("");
  const [students, setStudents]   = useState<any[]>([]);
  const [staff, setStaff]         = useState<any[]>([]);

  useEffect(() => {
    api("/api/ptm/meetings").then(r => r.ok ? r.json() : []).then(setMeetings);
    api("/api/students").then(r => r.ok ? r.json() : []).then(d => setStudents(Array.isArray(d) ? d : d.students ?? []));
    api("/api/staff").then(r => r.ok ? r.json() : []).then(d => setStaff(Array.isArray(d) ? d : d.staff ?? []));
  }, []);

  const selectedStudent = students.find(s => s.id === selectedStudentId);
  const selectedStaff   = staff.find(s => s.id === selectedStaffId);

  const generate = async () => {
    setLoading(true); setResult("");
    const studentName = selectedStudent ? `${selectedStudent.firstName} ${selectedStudent.lastName}` : "";
    const teacherName = selectedStaff   ? `${selectedStaff.firstName} ${selectedStaff.lastName}`     : "";
    const subject     = selectedStaff?.designation ?? selectedStaff?.department ?? "";
    const body = { type, language: lang, meetingId: meetingId || undefined, studentName, teacherName, subject };
    const res = await api("/api/ptm/ai/generate", { method: "POST", body: JSON.stringify(body) });
    setLoading(false);
    if (res.ok) { const d = await res.json(); setResult(d.text); }
    else { toast({ title: "AI generation failed. Check GEMINI_API_KEY.", variant: "destructive" }); }
  };

  const AI_TYPES = [
    { id: "agenda",      label: "Meeting Agenda",        icon: ClipboardList, desc: "Auto-generate a professional PTM agenda" },
    { id: "summary",     label: "Student Summary",       icon: User,           desc: "Performance summary for the meeting" },
    { id: "remarks",     label: "Teacher Remarks",       icon: MessageSquare,  desc: "Professional teacher remarks for the student" },
    { id: "feedback",    label: "Parent Feedback",       icon: Users,          desc: "Parent feedback template" },
    { id: "improvement", label: "Improvement Plan",      icon: TrendingUp,     desc: "Detailed student improvement plan" },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-2">
          <Bot className="w-6 h-6" />
          <h2 className="text-xl font-bold">AI PTM Assistant</h2>
        </div>
        <p className="text-indigo-200 text-sm">Generate meeting agendas, student performance summaries, teacher remarks, and improvement plans instantly using AI.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Left — Config */}
        <div className="md:col-span-1 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <h3 className="font-semibold text-slate-700 mb-4">Generate</h3>

            {/* Type selection */}
            <div className="space-y-2 mb-4">
              {AI_TYPES.map(t => (
                <button key={t.id} onClick={() => setType(t.id)} className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${type === t.id ? "border-violet-400 bg-violet-50" : "border-slate-100 hover:border-slate-200"}`}>
                  <t.icon className={`w-4 h-4 flex-shrink-0 ${type === t.id ? "text-violet-600" : "text-slate-400"}`} />
                  <div>
                    <p className={`text-sm font-medium ${type === t.id ? "text-violet-700" : "text-slate-700"}`}>{t.label}</p>
                    <p className="text-xs text-slate-400">{t.desc}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Language */}
            <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl mb-4">
              <Languages className="w-4 h-4 text-slate-400" />
              <select className="flex-1 bg-transparent text-sm outline-none" value={lang} onChange={e => setLang(e.target.value)}>
                <option value="english">English</option>
                <option value="urdu">اردو (Urdu)</option>
              </select>
            </div>

            {/* Context */}
            <div className="space-y-2">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1.5">From existing meeting</p>
                <select className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 bg-white" value={meetingId} onChange={e => { setMeetingId(e.target.value); if (e.target.value) { setSelectedStudentId(""); setSelectedStaffId(""); } }}>
                  <option value="">— select a meeting —</option>
                  {meetings.map(m => <option key={m.id} value={m.id}>{m.student ? `${m.student.firstName} ${m.student.lastName}` : "Student"} · {m.teacher ? `${m.teacher.firstName} ${m.teacher.lastName}` : "Teacher"}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs text-slate-400 font-medium">OR</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1.5">Select from database</p>
                <div className="space-y-2">
                  <select
                    className={`w-full border rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 bg-white ${meetingId ? "opacity-40 cursor-not-allowed" : "border-slate-200"}`}
                    disabled={!!meetingId}
                    value={selectedStudentId}
                    onChange={e => setSelectedStudentId(e.target.value)}
                  >
                    <option value="">Select student…</option>
                    {students.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}{s.admissionNo ? ` (${s.admissionNo})` : ""}
                      </option>
                    ))}
                  </select>
                  <select
                    className={`w-full border rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 bg-white ${meetingId ? "opacity-40 cursor-not-allowed" : "border-slate-200"}`}
                    disabled={!!meetingId}
                    value={selectedStaffId}
                    onChange={e => setSelectedStaffId(e.target.value)}
                  >
                    <option value="">Select teacher…</option>
                    {staff.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}{s.designation ? ` — ${s.designation}` : s.department ? ` — ${s.department}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                {/* Live preview of selected context */}
                {(selectedStudent || selectedStaff) && !meetingId && (
                  <div className="mt-2 px-3 py-2 bg-violet-50 rounded-xl border border-violet-100 text-xs space-y-0.5">
                    {selectedStudent && <p className="text-violet-700"><span className="font-semibold">Student:</span> {selectedStudent.firstName} {selectedStudent.lastName}</p>}
                    {selectedStaff   && <p className="text-violet-700"><span className="font-semibold">Teacher:</span> {selectedStaff.firstName} {selectedStaff.lastName}{selectedStaff.designation ? ` · ${selectedStaff.designation}` : selectedStaff.department ? ` · ${selectedStaff.department}` : ""}</p>}
                  </div>
                )}
              </div>
            </div>

            <button onClick={generate} disabled={loading} className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-medium text-sm hover:shadow-md disabled:opacity-50 transition-all">
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? "Generating…" : "Generate with AI"}
            </button>
          </div>
        </div>

        {/* Right — Output */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm h-full min-h-64 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-700 flex items-center gap-2"><Sparkles className="w-4 h-4 text-violet-500" /> AI Output</h3>
              {result && (
                <button onClick={() => { navigator.clipboard.writeText(result); toast({ title: "Copied to clipboard" }); }} className="text-xs text-violet-600 hover:underline flex items-center gap-1">
                  <Download className="w-3 h-3" /> Copy
                </button>
              )}
            </div>
            <div className="flex-1 p-5 overflow-y-auto">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3">
                  <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-violet-500 animate-pulse" />
                  </div>
                  <p className="text-sm">AI is generating your content…</p>
                </div>
              ) : result ? (
                <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-wrap leading-relaxed text-sm">{result}</div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-300 gap-3 py-10">
                  <Bot className="w-12 h-12 opacity-40" />
                  <p className="text-sm">Configure and click "Generate with AI" to get started</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Reports Tab ───────────────────────────────────────────────────────────────
function ReportsTab() {
  const [type, setType]   = useState("summary");
  const [data, setData]   = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = (t: string) => {
    setType(t); setLoading(true);
    api(`/api/ptm/reports?type=${t}`).then(r => r.ok ? r.json() : null).then(d => { setData(d); setLoading(false); });
  };
  useEffect(() => { load("summary"); }, []);

  const REPORT_TYPES = [
    { id: "summary",      label: "Summary Report",       icon: BarChart3 },
    { id: "class-wise",   label: "Class-wise Report",    icon: School },
    { id: "teacher-wise", label: "Teacher-wise Report",  icon: UserCheck },
  ];

  return (
    <div className="space-y-5">
      <div className="flex gap-2 flex-wrap">
        {REPORT_TYPES.map(r => (
          <button key={r.id} onClick={() => load(r.id)} className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-all ${type === r.id ? "border-violet-400 bg-violet-50 text-violet-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
            <r.icon className="w-4 h-4" />{r.label}
          </button>
        ))}
      </div>

      {loading ? <div className="py-16 text-center text-slate-400">Loading…</div> : !data ? null : (
        <>
          {type === "summary" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Total Sessions",   value: data.sessions,        color: "text-indigo-600" },
                  { label: "Total Meetings",   value: data.meetings,        color: "text-slate-700" },
                  { label: "Completed",        value: data.completed,       color: "text-emerald-600" },
                  { label: "Parent Present",   value: data.parentPresent,   color: "text-blue-600" },
                  { label: "Parent Absent",    value: data.parentAbsent,    color: "text-red-500" },
                  { label: "Follow-Ups",       value: data.followUps,       color: "text-amber-600" },
                  { label: "With Notes",       value: data.withNotes,       color: "text-slate-600" },
                  { label: "With Action Plan", value: data.withActionItems, color: "text-violet-600" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 text-center">
                    <p className={`text-3xl font-bold ${color}`}>{value}</p>
                    <p className="text-xs text-slate-500 mt-1">{label}</p>
                  </div>
                ))}
              </div>
              {data.meetings > 0 && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                  <h3 className="font-semibold text-slate-700 mb-4">Parent Attendance Overview</h3>
                  <div className="flex items-center gap-6">
                    <div className="text-5xl font-bold text-violet-600">{data.meetings > 0 ? Math.round((data.parentPresent / data.meetings) * 100) : 0}%</div>
                    <div className="flex-1">
                      <div className="h-5 bg-slate-100 rounded-full overflow-hidden flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${(data.parentPresent / data.meetings) * 100}%` }} />
                        <div className="bg-red-400 h-full"     style={{ width: `${(data.parentAbsent  / data.meetings) * 100}%` }} />
                      </div>
                      <div className="flex gap-4 mt-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Present ({data.parentPresent})</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Absent ({data.parentAbsent})</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {type === "class-wise" && Array.isArray(data) && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
                  <th className="px-5 py-3.5 text-left font-semibold">Session</th>
                  <th className="px-5 py-3.5 text-left font-semibold">Type</th>
                  <th className="px-5 py-3.5 text-left font-semibold">Date</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Total</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Completed</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Present</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Follow-Ups</th>
                </tr></thead>
                <tbody>
                  {data.length === 0 ? <tr><td colSpan={7} className="text-center py-10 text-slate-400">No data</td></tr>
                    : data.map((r: any, i: number) => (
                    <tr key={i} className={`border-b border-slate-50 ${i % 2 ? "bg-slate-50/30" : ""}`}>
                      <td className="px-5 py-3 font-medium text-slate-700">{r.sessionTitle}</td>
                      <td className="px-5 py-3"><TypeBadge type={r.ptmType} /></td>
                      <td className="px-5 py-3 text-slate-500 text-xs">{r.date}</td>
                      <td className="px-5 py-3 text-center font-semibold text-slate-700">{r.total}</td>
                      <td className="px-5 py-3 text-center text-emerald-600 font-semibold">{r.completed}</td>
                      <td className="px-5 py-3 text-center text-blue-600 font-semibold">{r.parentPresent}</td>
                      <td className="px-5 py-3 text-center text-amber-600 font-semibold">{r.followUps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {type === "teacher-wise" && Array.isArray(data) && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
                  <th className="px-5 py-3.5 text-left font-semibold">Teacher</th>
                  <th className="px-5 py-3.5 text-left font-semibold">Subject</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Total</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Completed</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Parent Present</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Follow-Ups</th>
                  <th className="px-5 py-3.5 text-center font-semibold">Rate</th>
                </tr></thead>
                <tbody>
                  {data.length === 0 ? <tr><td colSpan={7} className="text-center py-10 text-slate-400">No data</td></tr>
                    : data.map((r: any, i: number) => (
                    <tr key={i} className={`border-b border-slate-50 ${i % 2 ? "bg-slate-50/30" : ""}`}>
                      <td className="px-5 py-3 font-medium text-slate-700">{r.teacherName}</td>
                      <td className="px-5 py-3 text-slate-500 text-xs">{r.department || "—"}</td>
                      <td className="px-5 py-3 text-center text-slate-700 font-semibold">{r.total}</td>
                      <td className="px-5 py-3 text-center text-emerald-600 font-semibold">{r.completed}</td>
                      <td className="px-5 py-3 text-center text-blue-600 font-semibold">{r.parentPresent}</td>
                      <td className="px-5 py-3 text-center text-amber-600 font-semibold">{r.followUps}</td>
                      <td className="px-5 py-3 text-center"><span className="font-bold text-violet-600">{r.total > 0 ? Math.round((r.parentPresent / r.total) * 100) : 0}%</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
