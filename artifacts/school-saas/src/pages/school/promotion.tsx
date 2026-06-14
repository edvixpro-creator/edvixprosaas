import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Users, History, BarChart2, ChevronRight,
  ArrowRight, RefreshCw, Search, CheckCircle2, XCircle,
  AlertCircle, Minus, ArrowUpRight, LogOut, RotateCcw,
  Download, Eye, TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

// ── Types ────────────────────────────────────────────────────────────────────
interface ClassInfo { id: string; name: string; section?: string; academicYear?: string; studentCount: number; }
interface StudentInfo { id: string; firstName: string; lastName: string; admissionNo: string; gender?: string; guardianName?: string; }
interface PromotionBatch { id: string; fromAcademicYear: string; toAcademicYear: string; fromClass?: ClassInfo; toClass?: ClassInfo; totalStudents: number; promotedCount: number; failedCount: number; createdAt: string; promotedBy?: string; notes?: string; }
interface BatchItem { id: string; student?: StudentInfo; promotionStatus: string; rollNo?: string; remarks?: string; }

// ── Status config ─────────────────────────────────────────────────────────────
const STATUSES = [
  { value: "promoted",    label: "Promoted",              icon: CheckCircle2,  color: "text-green-600",  bg: "bg-green-50",    badge: "bg-green-100 text-green-700" },
  { value: "failed",      label: "Failed",                icon: XCircle,       color: "text-red-600",    bg: "bg-red-50",      badge: "bg-red-100 text-red-700" },
  { value: "conditional", label: "Conditional",           icon: AlertCircle,   color: "text-yellow-600", bg: "bg-yellow-50",   badge: "bg-yellow-100 text-yellow-700" },
  { value: "repeater",    label: "Repeater",              icon: RotateCcw,     color: "text-orange-600", bg: "bg-orange-50",   badge: "bg-orange-100 text-orange-700" },
  { value: "transfer_out",label: "Transfer Out",          icon: ArrowUpRight,  color: "text-blue-600",   bg: "bg-blue-50",     badge: "bg-blue-100 text-blue-700" },
  { value: "left_school", label: "Left School",           icon: LogOut,        color: "text-gray-600",   bg: "bg-gray-50",     badge: "bg-gray-100 text-gray-700" },
];
function statusCfg(v: string) { return STATUSES.find(s => s.value === v) ?? STATUSES[0]; }

// ── NAV ───────────────────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard", label: "Dashboard",  icon: LayoutDashboard },
  { id: "promote",   label: "Promote Students", icon: ArrowRight },
  { id: "history",   label: "History",    icon: History },
  { id: "reports",   label: "Reports",    icon: BarChart2 },
];

// ────────────────────────────────────────────────────────────────────────────
// DASHBOARD
// ────────────────────────────────────────────────────────────────────────────
function DashboardPage({ onPromote }: { onPromote: () => void }) {
  const [stats, setStats] = useState<any>(null);
  const [batches, setBatches] = useState<PromotionBatch[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [s, h] = await Promise.all([
      fetch("/api/promotion/stats").then(r => r.json()),
      fetch("/api/promotion/history").then(r => r.json()),
    ]);
    setStats(s);
    setBatches(Array.isArray(h) ? h.slice(0, 5) : []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const statCards = [
    { label: "Total Active Students", value: stats?.totalActive ?? 0, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Total Promotions Run",  value: stats?.batchCount ?? 0,  icon: History, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Students Promoted",     value: stats?.totalPromoted ?? 0, icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50" },
    { label: "Failed / Held Back",    value: stats?.totalFailed ?? 0,   icon: XCircle, color: "text-red-600", bg: "bg-red-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Promotion Dashboard</h2>
          <p className="text-sm text-muted-foreground">Overview of student promotions across all sessions.</p>
        </div>
        <Button className="bg-[#1e3a5f] text-white" onClick={onPromote}>
          <ArrowRight size={14} className="mr-2" /> Promote Students
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(c => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2.5 rounded-lg shrink-0 ${c.bg}`}>
                <c.icon size={18} className={c.color} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                {loading ? <Skeleton className="h-6 w-12 mt-1" /> : <p className="text-2xl font-bold">{c.value}</p>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Recent Promotions</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10" />)}</div>
          ) : batches.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-10">No promotion batches yet.</p>
          ) : (
            <div className="divide-y">
              {batches.map(b => (
                <div key={b.id} className="px-4 py-3 flex items-center gap-3 hover:bg-muted/30">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {b.fromClass?.name ?? "—"} → {b.toClass?.name ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {b.fromAcademicYear} → {b.toAcademicYear} &nbsp;·&nbsp; {new Date(b.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Badge className="bg-green-100 text-green-700 border-0 text-xs">{b.promotedCount} promoted</Badge>
                    {b.failedCount > 0 && <Badge className="bg-red-100 text-red-700 border-0 text-xs">{b.failedCount} failed</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// PROMOTE WIZARD
// ────────────────────────────────────────────────────────────────────────────
interface StudentRow extends StudentInfo { promotionStatus: string; rollNo: string; remarks: string; }

function PromotePage() {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  // Form state
  const [fromAcadYear, setFromAcadYear] = useState("");
  const [toAcadYear,   setToAcadYear]   = useState("");
  const [fromClassId,  setFromClassId]  = useState("");
  const [toClassId,    setToClassId]    = useState("");
  const [notes,        setNotes]        = useState("");
  const [selected,     setSelected]     = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch("/api/promotion/classes")
      .then(r => r.json())
      .then(setClasses)
      .catch(() => {});
  }, []);

  async function loadStudents(cid: string) {
    setLoadingStudents(true);
    try {
      const r = await fetch(`/api/promotion/students?classId=${cid}`);
      const data: StudentInfo[] = await r.json();
      setStudents(data.map(s => ({ ...s, promotionStatus: "promoted", rollNo: "", remarks: "" })));
      setSelected(new Set(data.map(s => s.id)));
    } finally { setLoadingStudents(false); }
  }

  const filteredStudents = useMemo(() => {
    if (!search) return students;
    const q = search.toLowerCase();
    return students.filter(s => `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q));
  }, [students, search]);

  const selectedStudents = students.filter(s => selected.has(s.id));
  const allSelected = students.length > 0 && students.every(s => selected.has(s.id));

  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(students.map(s => s.id)));
  }
  function toggleOne(id: string) {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  }
  function updateRow(id: string, field: keyof StudentRow, val: string) {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, [field]: val } : s));
  }

  async function executePromotion() {
    if (!fromClassId || !toClassId) { toast({ title: "Select both classes", variant: "destructive" }); return; }
    if (selectedStudents.length === 0) { toast({ title: "Select at least one student", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch("/api/promotion/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromAcademicYear: fromAcadYear,
          toAcademicYear: toAcadYear,
          fromClassId,
          toClassId,
          notes,
          students: selectedStudents.map(s => ({
            studentId: s.id,
            promotionStatus: s.promotionStatus,
            rollNo: s.rollNo || undefined,
            remarks: s.remarks || undefined,
          })),
        }),
      });
      if (!r.ok) { const e = await r.json(); toast({ title: e.error ?? "Failed", variant: "destructive" }); return; }
      const res = await r.json();
      toast({ title: `Promotion complete — ${res.promoted} promoted, ${res.failed} other` });
      // Reset
      setStep(1); setFromClassId(""); setToClassId(""); setStudents([]); setSelected(new Set()); setNotes("");
    } catch { toast({ title: "Promotion failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  const acadYears = useMemo(() => {
    const years = new Set<string>();
    classes.forEach(c => { if (c.academicYear) years.add(c.academicYear); });
    return Array.from(years).sort().reverse();
  }, [classes]);

  const STEPS = ["Session & Class", "Select Students", "Set Statuses", "Confirm"];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Promote Students</h2>
        <p className="text-sm text-muted-foreground">Move students from one class/session to another in bulk.</p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-0">
        {STEPS.map((label, i) => (
          <div key={i} className="flex items-center">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${step === i + 1 ? "bg-[#1e3a5f] text-white" : step > i + 1 ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
              <span className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] font-bold ${step === i + 1 ? "bg-white text-[#1e3a5f]" : step > i + 1 ? "bg-green-500 text-white" : "bg-muted-foreground/30 text-muted-foreground"}`}>
                {step > i + 1 ? "✓" : i + 1}
              </span>
              {label}
            </div>
            {i < STEPS.length - 1 && <ChevronRight size={14} className="text-muted-foreground mx-1" />}
          </div>
        ))}
      </div>

      {/* ── Step 1 ── */}
      {step === 1 && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">From Academic Year</Label>
                <Input className="h-8 text-sm" placeholder="e.g. 2024-2025" value={fromAcadYear} onChange={e => setFromAcadYear(e.target.value)} list="years-from" />
                <datalist id="years-from">{acadYears.map(y => <option key={y} value={y} />)}</datalist>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">To Academic Year</Label>
                <Input className="h-8 text-sm" placeholder="e.g. 2025-2026" value={toAcadYear} onChange={e => setToAcadYear(e.target.value)} list="years-to" />
                <datalist id="years-to">{acadYears.map(y => <option key={y} value={y} />)}</datalist>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">Current Class (From) *</Label>
                <Select value={fromClassId} onValueChange={v => { setFromClassId(v); setStudents([]); setSelected(new Set()); }}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select class…" /></SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}{c.section ? ` (${c.section})` : ""} — {c.studentCount} students
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Promote To Class *</Label>
                <Select value={toClassId} onValueChange={setToClassId}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select class…" /></SelectTrigger>
                  <SelectContent>
                    {classes.filter(c => c.id !== fromClassId).map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}{c.section ? ` (${c.section})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes (optional)</Label>
              <Textarea className="text-sm min-h-[60px] resize-none" placeholder="Any notes for this promotion batch…" value={notes} onChange={e => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end pt-2">
              <Button className="bg-[#1e3a5f] text-white" disabled={!fromClassId || !toClassId}
                onClick={() => { loadStudents(fromClassId); setStep(2); }}>
                Next: Select Students <ChevronRight size={14} className="ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Step 2 ── */}
      {step === 2 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input className="pl-8 h-8 text-sm" placeholder="Search students…" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} id="sel-all" />
                <Label htmlFor="sel-all" className="text-xs cursor-pointer">Select All ({students.length})</Label>
              </div>
            </div>

            {loadingStudents ? (
              <div className="space-y-2">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-10" />)}</div>
            ) : filteredStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No students found in this class.</p>
            ) : (
              <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
                {filteredStudents.map(s => (
                  <div key={s.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/30 ${selected.has(s.id) ? "bg-blue-50/50" : ""}`}>
                    <Checkbox checked={selected.has(s.id)} onCheckedChange={() => toggleOne(s.id)} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{s.firstName} {s.lastName}</p>
                      <p className="text-xs text-muted-foreground">{s.admissionNo}{s.guardianName ? ` · ${s.guardianName}` : ""}</p>
                    </div>
                    {s.gender && <Badge variant="outline" className="text-[10px] capitalize">{s.gender}</Badge>}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <span className="text-xs text-muted-foreground">{selected.size} of {students.length} selected</span>
              <Button className="bg-[#1e3a5f] text-white" disabled={selected.size === 0} onClick={() => setStep(3)}>
                Next: Set Statuses <ChevronRight size={14} className="ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Step 3 ── */}
      {step === 3 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-xs text-muted-foreground">Set promotion status and optional roll number/remarks for each selected student.</p>
            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {selectedStudents.map(s => {
                const cfg = statusCfg(s.promotionStatus);
                const Icon = cfg.icon;
                return (
                  <div key={s.id} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded ${cfg.bg}`}><Icon size={13} className={cfg.color} /></div>
                      <p className="text-sm font-medium flex-1">{s.firstName} {s.lastName}</p>
                      <span className="text-xs text-muted-foreground">{s.admissionNo}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Select value={s.promotionStatus} onValueChange={v => updateRow(s.id, "promotionStatus", v)}>
                        <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>{STATUSES.map(st => <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>)}</SelectContent>
                      </Select>
                      <Input className="h-7 text-xs" placeholder="Roll No. (optional)" value={s.rollNo} onChange={e => updateRow(s.id, "rollNo", e.target.value)} />
                      <Input className="h-7 text-xs" placeholder="Remarks (optional)" value={s.remarks} onChange={e => updateRow(s.id, "remarks", e.target.value)} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-2 border-t">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button className="bg-[#1e3a5f] text-white" onClick={() => setStep(4)}>
                Review & Confirm <ChevronRight size={14} className="ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Step 4 ── */}
      {step === 4 && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {STATUSES.map(st => {
                const cnt = selectedStudents.filter(s => s.promotionStatus === st.value).length;
                if (cnt === 0) return null;
                const Icon = st.icon;
                return (
                  <div key={st.value} className={`p-3 rounded-lg ${st.bg} flex items-center gap-2`}>
                    <Icon size={16} className={st.color} />
                    <div>
                      <p className="text-xs text-muted-foreground">{st.label}</p>
                      <p className="text-lg font-bold">{cnt}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border rounded-lg p-3 text-sm space-y-1 bg-muted/30">
              <div className="flex justify-between"><span className="text-muted-foreground">From Class</span><span className="font-medium">{classes.find(c => c.id === fromClassId)?.name ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">To Class</span><span className="font-medium">{classes.find(c => c.id === toClassId)?.name ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Session</span><span className="font-medium">{fromAcadYear || "—"} → {toAcadYear || "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Total Students</span><span className="font-bold">{selectedStudents.length}</span></div>
            </div>

            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
              ⚠ This will update the class assignment for promoted/conditional students and mark left/transfer students as withdrawn. This action cannot be undone automatically.
            </p>

            <div className="flex items-center justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button className="bg-[#1e3a5f] text-white" onClick={executePromotion} disabled={saving}>
                {saving ? "Processing…" : `Confirm & Promote ${selectedStudents.length} Students`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// HISTORY
// ────────────────────────────────────────────────────────────────────────────
function HistoryPage() {
  const [batches, setBatches] = useState<PromotionBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewBatch, setViewBatch] = useState<PromotionBatch | null>(null);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  useEffect(() => {
    fetch("/api/promotion/history")
      .then(r => r.json())
      .then(d => { setBatches(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  async function openBatch(b: PromotionBatch) {
    setViewBatch(b);
    setLoadingItems(true);
    const r = await fetch(`/api/promotion/history/${b.id}/items`);
    setItems(await r.json());
    setLoadingItems(false);
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Promotion History</h2>
        <p className="text-sm text-muted-foreground">All past promotion batches for this school.</p>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16" />)}</div>
      ) : batches.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">No promotion batches yet.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {batches.map(b => (
            <Card key={b.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-2.5 rounded-lg bg-blue-50 shrink-0"><History size={16} className="text-blue-600" /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{b.fromClass?.name ?? "—"} → {b.toClass?.name ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">{b.fromAcademicYear} → {b.toAcademicYear} &nbsp;·&nbsp; {new Date(b.createdAt).toLocaleString()}{b.promotedBy ? ` · ${b.promotedBy}` : ""}</p>
                  {b.notes && <p className="text-xs text-muted-foreground italic mt-0.5">"{b.notes}"</p>}
                </div>
                <div className="flex gap-2 items-center shrink-0">
                  <Badge className="bg-green-100 text-green-700 border-0">{b.promotedCount} promoted</Badge>
                  {b.failedCount > 0 && <Badge className="bg-red-100 text-red-700 border-0">{b.failedCount} other</Badge>}
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openBatch(b)}>
                    <Eye size={12} className="mr-1" /> View
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!viewBatch} onOpenChange={() => setViewBatch(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">
              Batch: {viewBatch?.fromClass?.name} → {viewBatch?.toClass?.name} &nbsp;
              <span className="text-muted-foreground font-normal">({new Date(viewBatch?.createdAt ?? "").toLocaleDateString()})</span>
            </DialogTitle>
          </DialogHeader>
          {loadingItems ? (
            <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-10" />)}</div>
          ) : (
            <div className="space-y-1.5">
              {items.map(item => {
                const cfg = statusCfg(item.promotionStatus);
                const Icon = cfg.icon;
                return (
                  <div key={item.id} className="flex items-center gap-3 border rounded-lg px-3 py-2">
                    <Icon size={14} className={cfg.color} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{item.student ? `${item.student.firstName} ${item.student.lastName}` : "—"}</p>
                      <p className="text-xs text-muted-foreground">{item.student?.admissionNo}{item.rollNo ? ` · Roll: ${item.rollNo}` : ""}{item.remarks ? ` · ${item.remarks}` : ""}</p>
                    </div>
                    <Badge className={`${cfg.badge} border-0 text-[10px]`}>{cfg.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// REPORTS
// ────────────────────────────────────────────────────────────────────────────
function ReportsPage() {
  const [batches, setBatches] = useState<PromotionBatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/promotion/history")
      .then(r => r.json())
      .then(d => { setBatches(Array.isArray(d) ? d : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const totalPromoted   = batches.reduce((a, b) => a + b.promotedCount, 0);
  const totalFailed     = batches.reduce((a, b) => a + b.failedCount, 0);
  const totalProcessed  = batches.reduce((a, b) => a + b.totalStudents, 0);
  const promotionRate   = totalProcessed > 0 ? Math.round((totalPromoted / totalProcessed) * 100) : 0;

  const classSummary = useMemo(() => {
    const map: Record<string, { name: string; batches: number; promoted: number; failed: number }> = {};
    batches.forEach(b => {
      const key = b.fromClass?.id ?? b.fromClassId ?? "?";
      const name = b.fromClass?.name ?? "Unknown";
      if (!map[key]) map[key] = { name, batches: 0, promoted: 0, failed: 0 };
      map[key].batches++;
      map[key].promoted += b.promotedCount;
      map[key].failed   += b.failedCount;
    });
    return Object.values(map).sort((a, b) => b.promoted - a.promoted);
  }, [batches]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Promotion Reports</h2>
        <p className="text-sm text-muted-foreground">Aggregated statistics across all promotion batches.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Processed",  value: totalProcessed,  color: "text-blue-600",   bg: "bg-blue-50" },
          { label: "Total Promoted",   value: totalPromoted,   color: "text-green-600",  bg: "bg-green-50" },
          { label: "Failed / Other",   value: totalFailed,     color: "text-red-600",    bg: "bg-red-50" },
          { label: "Promotion Rate",   value: `${promotionRate}%`, color: "text-purple-600", bg: "bg-purple-50" },
        ].map(c => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2.5 rounded-lg ${c.bg}`}><TrendingUp size={16} className={c.color} /></div>
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                {loading ? <Skeleton className="h-6 w-12 mt-1" /> : <p className="text-2xl font-bold">{c.value}</p>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Class-wise Summary</CardTitle></CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10" />)}</div>
          ) : classSummary.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No data yet.</p>
          ) : (
            <div className="divide-y">
              {classSummary.map((row, i) => {
                const rate = row.promoted + row.failed > 0 ? Math.round((row.promoted / (row.promoted + row.failed)) * 100) : 0;
                return (
                  <div key={i} className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.batches} batch{row.batches !== 1 ? "es" : ""}</p>
                    </div>
                    <div className="flex gap-2 items-center">
                      <Badge className="bg-green-100 text-green-700 border-0 text-xs">{row.promoted} promoted</Badge>
                      {row.failed > 0 && <Badge className="bg-red-100 text-red-700 border-0 text-xs">{row.failed} other</Badge>}
                      <span className="text-xs text-muted-foreground w-12 text-right">{rate}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// HUB
// ────────────────────────────────────────────────────────────────────────────
export default function PromotionPage() {
  const [section, setSection] = useState("dashboard");

  function renderContent() {
    switch (section) {
      case "dashboard": return <DashboardPage onPromote={() => setSection("promote")} />;
      case "promote":   return <PromotePage />;
      case "history":   return <HistoryPage />;
      case "reports":   return <ReportsPage />;
      default:          return null;
    }
  }

  return (
    <div className="flex min-h-full gap-0">
      {/* Sidebar */}
      <aside className="w-52 shrink-0 border-r bg-muted/20 hidden md:block">
        <div className="p-4 border-b">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Promotion</h3>
        </div>
        <nav className="p-2 space-y-0.5">
          {NAV.map(item => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button key={item.id} onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left ${active ? "bg-[#1e3a5f] text-white font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                <Icon size={15} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile tab bar */}
      <div className="md:hidden w-full absolute top-0 left-0 border-b bg-background z-10 flex overflow-x-auto">
        {NAV.map(item => (
          <button key={item.id} onClick={() => setSection(item.id)}
            className={`flex-1 min-w-max px-3 py-2 text-xs font-medium border-b-2 transition-colors ${section === item.id ? "border-[#1e3a5f] text-[#1e3a5f]" : "border-transparent text-muted-foreground"}`}>
            {item.label}
          </button>
        ))}
      </div>

      {/* Main */}
      <main className="flex-1 min-w-0 p-6 overflow-y-auto">
        {renderContent()}
      </main>
    </div>
  );
}
