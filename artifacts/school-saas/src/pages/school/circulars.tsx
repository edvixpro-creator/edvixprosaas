import React, { useState, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListCirculars,
  useCreateCircular,
  useUpdateCircular,
  useDeleteCircular,
  useGenerateCircular,
  useListCircularAuditLogs,
  useCreateCircularAuditLog,
  getListCircularsQueryKey,
  getListCircularAuditLogsQueryKey,
  type Circular,
  type CircularAuditLog,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sparkles,
  Plus,
  FileText,
  History,
  LayoutDashboard,
  Wand2,
  Loader2,
  Printer,
  Download,
  Share2,
  Trash2,
  Edit3,
  CheckCircle2,
  Clock,
  Globe,
  BookOpen,
  RefreshCw,
  Copy,
  ShieldCheck,
  ChevronRight,
  Search,
  AlignLeft,
  Languages,
  Megaphone,
  ScrollText,
  TrendingUp,
} from "lucide-react";

const CATEGORIES = [
  { value: "general", label: "General Announcement" },
  { value: "fee_reminder", label: "Fee Reminder" },
  { value: "exam_notice", label: "Examination Notice" },
  { value: "holiday", label: "Holiday Announcement" },
  { value: "ptm", label: "Parent-Teacher Meeting" },
  { value: "event", label: "Event Invitation" },
  { value: "sports", label: "Sports Event" },
  { value: "emergency", label: "Urgent Notice" },
  { value: "transport", label: "Transport Notice" },
  { value: "admission", label: "Admission Notice" },
  { value: "result", label: "Result Announcement" },
  { value: "custom", label: "Custom Category" },
];

const AUDIENCES = [
  { value: "all", label: "All — Parents, Students & Staff" },
  { value: "parents", label: "Parents / Guardians Only" },
  { value: "students", label: "Students Only" },
  { value: "staff", label: "All Staff Members" },
  { value: "teachers", label: "Teaching Staff Only" },
];

const LANGUAGES = [
  { value: "english", label: "English" },
  { value: "urdu", label: "اردو (Urdu)" },
  { value: "bilingual", label: "Bilingual (English + Urdu)" },
];

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-zinc-500/20 text-zinc-300 border-zinc-500/30",
  published: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  archived: "bg-zinc-600/20 text-zinc-400 border-zinc-600/30",
};

const AI_TOOLS = [
  { id: "rewrite", icon: RefreshCw, label: "Rewrite", desc: "Rephrase with fresh wording" },
  { id: "formal", icon: ShieldCheck, label: "Make Formal", desc: "Official language & tone" },
  { id: "short", icon: AlignLeft, label: "Shorten", desc: "Concise summary version" },
  { id: "translate_urdu", icon: Languages, label: "Translate → Urdu", desc: "Convert to Urdu text" },
  { id: "translate_english", icon: Globe, label: "Translate → English", desc: "Convert to English text" },
];

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function categoryLabel(cat: string) {
  return CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

// ── Print Dialog ──────────────────────────────────────────────────────────────
function PrintDialog({
  circular,
  open,
  onClose,
}: {
  circular: Circular;
  open: boolean;
  onClose: () => void;
}) {
  const [layout, setLayout] = useState<"1" | "2" | "4">("1");
  const isRtl = circular.language === "urdu";

  const handlePrint = () => {
    const win = window.open("", "_blank");
    if (!win) return;
    const copies = parseInt(layout);
    const block = `
      <div style="border:1px solid #ccc;padding:32px;page-break-inside:avoid;${isRtl ? "direction:rtl;font-family:serif;" : ""}">
        <div style="text-align:center;border-bottom:2px solid #333;padding-bottom:12px;margin-bottom:16px;">
          <h2 style="margin:0;font-size:18px;font-weight:700;">SCHOOL CIRCULAR</h2>
          <div style="font-size:11px;color:#555;margin-top:4px;">Ref: ${circular.referenceNo} &nbsp;|&nbsp; Date: ${circular.circularDate ?? fmt(circular.createdAt)}</div>
        </div>
        <h3 style="font-size:15px;font-weight:700;margin:0 0 14px;">${circular.title}</h3>
        <pre style="white-space:pre-wrap;font-family:inherit;font-size:12px;line-height:1.7;">${circular.content}</pre>
        <div style="margin-top:32px;border-top:1px solid #ccc;padding-top:12px;text-align:right;font-size:11px;color:#555;">
          Principal's Signature: _______________
        </div>
      </div>`;

    const grid =
      copies === 1
        ? block
        : `<div style="display:grid;grid-template-columns:repeat(${copies === 4 ? 2 : 2},1fr);gap:16px;">${Array(copies).fill(block).join("")}</div>`;

    win.document.write(`<html><head><title>Print Circular</title>
      <style>body{margin:20px;font-family:Arial,sans-serif;} @media print{body{margin:0;}}</style>
      </head><body>${grid}<script>window.onload=()=>{window.print();window.close();}<\/script></body></html>`);
    win.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-4 h-4" /> Print Circular
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-xs text-zinc-400 mb-2 block">Layout</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["1", "2", "4"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLayout(l)}
                  className={`py-3 rounded-lg border text-sm font-medium transition-all ${
                    layout === l
                      ? "border-violet-500 bg-violet-500/10 text-violet-300"
                      : "border-zinc-700 text-zinc-400 hover:border-zinc-500"
                  }`}
                >
                  {l} per page
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-lg bg-zinc-800/60 border border-zinc-700 p-3">
            <p className="text-xs text-zinc-400">
              <span className="font-semibold text-zinc-200">{circular.referenceNo}</span>
              {" — "}{circular.title}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handlePrint} className="gap-2">
            <Printer className="w-4 h-4" /> Print Now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Editor Modal ──────────────────────────────────────────────────────────────
function CircularEditorModal({
  circular,
  open,
  onClose,
  onSaved,
}: {
  circular?: Circular;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(circular?.title ?? "");
  const [content, setContent] = useState(circular?.content ?? "");
  const [category, setCategory] = useState(circular?.category ?? "general");
  const [language, setLanguage] = useState(circular?.language ?? "english");
  const [audience, setAudience] = useState(circular?.audience ?? "all");
  const [status, setStatus] = useState(circular?.status ?? "draft");
  const [circularDate, setCircularDate] = useState(circular?.circularDate ?? "");
  const isRtl = language === "urdu";

  const create = useCreateCircular();
  const update = useUpdateCircular();
  const saving = create.isPending || update.isPending;

  const handleSave = async () => {
    const payload = { title, content, category, language, audience, status, circularDate: circularDate || null };
    if (circular) {
      await update.mutateAsync({ circularId: circular.id, data: payload });
    } else {
      await create.mutateAsync({ data: payload });
    }
    qc.invalidateQueries({ queryKey: getListCircularsQueryKey() });
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit3 className="w-4 h-4" />
            {circular ? "Edit Circular" : "New Circular"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-zinc-400 mb-1 block">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value} className="text-xs">{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-zinc-400 mb-1 block">Audience</Label>
              <Select value={audience} onValueChange={setAudience}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIENCES.map((a) => (
                    <SelectItem key={a.value} value={a.value} className="text-xs">{a.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-zinc-400 mb-1 block">Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.value} value={l.value} className="text-xs">{l.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-zinc-400 mb-1 block">Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-8 text-sm"
                placeholder="Circular title"
                dir={isRtl ? "rtl" : "ltr"}
              />
            </div>
            <div>
              <Label className="text-xs text-zinc-400 mb-1 block">Date</Label>
              <Input
                type="date"
                value={circularDate}
                onChange={(e) => setCircularDate(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs text-zinc-400 mb-1 block">Content</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className={`min-h-[280px] text-sm leading-relaxed font-mono ${isRtl ? "text-right" : ""}`}
              dir={isRtl ? "rtl" : "ltr"}
              placeholder="Circular content..."
            />
          </div>

          <div>
            <Label className="text-xs text-zinc-400 mb-1 block">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft" className="text-xs">Draft</SelectItem>
                <SelectItem value="published" className="text-xs">Published</SelectItem>
                <SelectItem value="archived" className="text-xs">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !title.trim()} className="gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {saving ? "Saving…" : "Save Circular"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Dashboard Tab ─────────────────────────────────────────────────────────────
function DashboardTab({ circulars }: { circulars: Circular[] }) {
  const total = circulars.length;
  const published = circulars.filter((c) => c.status === "published").length;
  const drafts = circulars.filter((c) => c.status === "draft").length;
  const aiGen = circulars.filter((c) => c.isAiGenerated).length;
  const recent = [...circulars].slice(0, 8);

  const byCat = useMemo(() => {
    const m: Record<string, number> = {};
    circulars.forEach((c) => { m[c.category] = (m[c.category] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [circulars]);

  const stats = [
    { label: "Total Circulars", value: total, icon: ScrollText, color: "text-violet-400", bg: "bg-violet-500/10" },
    { label: "Published", value: published, icon: Megaphone, color: "text-emerald-400", bg: "bg-emerald-500/10" },
    { label: "Drafts", value: drafts, icon: Clock, color: "text-amber-400", bg: "bg-amber-500/10" },
    { label: "AI Generated", value: aiGen, icon: Sparkles, color: "text-sky-400", bg: "bg-sky-500/10" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label} className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                <s.icon className={`w-5 h-5 ${s.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{s.value}</p>
                <p className="text-xs text-zinc-500">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <Card className="bg-zinc-900 border-zinc-800 h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
                <History className="w-4 h-4" /> Recent Circulars
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {recent.length === 0 ? (
                <div className="py-8 text-center text-zinc-500 text-sm">No circulars yet</div>
              ) : (
                <div className="divide-y divide-zinc-800">
                  {recent.map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-5 py-3 hover:bg-zinc-800/40 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${c.status === "published" ? "bg-emerald-400" : c.status === "archived" ? "bg-zinc-500" : "bg-amber-400"}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-200 truncate">{c.title}</p>
                          <p className="text-xs text-zinc-500">{c.referenceNo} · {categoryLabel(c.category)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                        {c.isAiGenerated && (
                          <Sparkles className="w-3 h-3 text-violet-400" />
                        )}
                        <span className="text-xs text-zinc-500">{fmt(c.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="bg-zinc-900 border-zinc-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" /> By Category
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {byCat.length === 0 ? (
                <p className="text-xs text-zinc-500">No data yet</p>
              ) : (
                byCat.map(([cat, count]) => (
                  <div key={cat} className="flex items-center justify-between">
                    <span className="text-xs text-zinc-400 truncate">{categoryLabel(cat)}</span>
                    <span className="text-xs font-semibold text-violet-400 ml-2">{count}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-400" /> AI Usage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <p className="text-3xl font-bold text-violet-400">{total ? Math.round((aiGen / total) * 100) : 0}%</p>
                <p className="text-xs text-zinc-500 mt-1">circulars AI-generated</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ── Generate Tab ──────────────────────────────────────────────────────────────
function GenerateTab({ onCreated }: { onCreated: () => void }) {
  const qc = useQueryClient();
  const auditLog = useCreateCircularAuditLog();

  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState("general");
  const [audience, setAudience] = useState("all");
  const [language, setLanguage] = useState("english");

  const [generatedTitle, setGeneratedTitle] = useState("");
  const [content, setContent] = useState("");
  const [toolLoading, setToolLoading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedRef, setSavedRef] = useState<string | null>(null);

  const generate = useGenerateCircular();
  const createCircular = useCreateCircular();
  const isRtl = language === "urdu";

  const [topicError, setTopicError] = useState(false);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setTopicError(true);
      setTimeout(() => setTopicError(false), 2000);
      return;
    }
    setTopicError(false);
    try {
      const res = await generate.mutateAsync({
        data: { topic, category, audience, language },
      });
      setGeneratedTitle(res.title);
      setContent(res.content);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAiTool = async (style: string) => {
    if (!content.trim()) return;
    setToolLoading(style);
    try {
      const res = await generate.mutateAsync({
        data: { topic: topic || "existing content", category, audience, language, style, existingContent: content },
      });
      setGeneratedTitle(res.title || generatedTitle);
      setContent(res.content);
    } catch (e) {
      console.error(e);
    } finally {
      setToolLoading(null);
    }
  };

  const handleSave = async (status: "draft" | "published") => {
    if (!generatedTitle.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const res = await createCircular.mutateAsync({
        data: {
          title: generatedTitle,
          content,
          category,
          language,
          audience,
          status,
          isAiGenerated: true,
          circularDate: new Date().toISOString().split("T")[0],
        },
      });
      await auditLog.mutateAsync({
        data: { circularId: res.id, circularTitle: res.title, action: "create", details: `Created via AI Generator (${status})` },
      });
      qc.invalidateQueries({ queryKey: getListCircularsQueryKey() });
      qc.invalidateQueries({ queryKey: getListCircularAuditLogsQueryKey() });
      setSavedRef(res.referenceNo);
      onCreated();
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
  };

  return (
    <div className="space-y-4">
      {/* ── Controls bar ── */}
      <Card className="border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col gap-3">
            {/* Topic row */}
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <Label className="text-xs text-zinc-500 mb-1 block">Topic / Subject</Label>
                <Input
                  value={topic}
                  onChange={(e) => { setTopic(e.target.value); setTopicError(false); }}
                  placeholder="e.g. Fee due reminder for March 2026, Annual exam schedule…"
                  className={`text-sm h-9 ${topicError ? "border-red-400 focus-visible:ring-red-400" : ""}`}
                />
                {topicError && <p className="text-xs text-red-500 mt-1">Please enter a topic</p>}
              </div>
              <div className="pt-5">
                <Button
                  onClick={handleGenerate}
                  disabled={generate.isPending}
                  className="gap-2 bg-violet-600 hover:bg-violet-700 text-white h-9 px-5 whitespace-nowrap"
                >
                  {generate.isPending && !toolLoading
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <Sparkles className="w-4 h-4" />}
                  {generate.isPending && !toolLoading ? "Generating…" : "Generate Circular"}
                </Button>
              </div>
            </div>

            {/* Options row */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-zinc-500 mb-1 block">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value} className="text-xs">{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-zinc-500 mb-1 block">Audience</Label>
                <Select value={audience} onValueChange={setAudience}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {AUDIENCES.map((a) => (
                      <SelectItem key={a.value} value={a.value} className="text-xs">{a.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-zinc-500 mb-1 block">Language</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((l) => (
                      <SelectItem key={l.value} value={l.value} className="text-xs">{l.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Editor + AI Tools ── */}
      {content ? (
        <div className="grid grid-cols-5 gap-4">
          {/* Editor */}
          <div className="col-span-4">
            <Card className="border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <CardHeader className="pb-2 pt-4 flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                  <FileText className="w-4 h-4" /> Editor
                  {isRtl && <span className="text-xs bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300 border border-violet-200 dark:border-violet-500/30 rounded px-1.5 py-0.5">RTL</span>}
                </CardTitle>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1" onClick={handleCopy}>
                  <Copy className="w-3 h-3" /> Copy
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 pb-4">
                {savedRef && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    Saved as <span className="font-semibold">{savedRef}</span> — check History tab
                  </div>
                )}
                <div>
                  <Label className="text-xs text-zinc-500 mb-1 block">Title</Label>
                  <Input
                    value={generatedTitle}
                    onChange={(e) => setGeneratedTitle(e.target.value)}
                    className="text-sm h-9"
                    dir={isRtl ? "rtl" : "ltr"}
                  />
                </div>
                <div>
                  <Label className="text-xs text-zinc-500 mb-1 block">Content</Label>
                  <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className={`min-h-[380px] text-sm leading-relaxed font-mono resize-none ${isRtl ? "text-right" : ""}`}
                    dir={isRtl ? "rtl" : "ltr"}
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button onClick={() => handleSave("draft")} disabled={saving} variant="outline" className="gap-2 flex-1">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                    Save Draft
                  </Button>
                  <Button onClick={() => handleSave("published")} disabled={saving} className="gap-2 flex-1 bg-emerald-600 hover:bg-emerald-700 text-white">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Megaphone className="w-4 h-4" />}
                    Publish
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* AI Tools sidebar */}
          <div className="col-span-1">
            <Card className="border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
                  <Wand2 className="w-3.5 h-3.5 text-amber-500" /> AI Tools
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 pb-4">
                {AI_TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    onClick={() => handleAiTool(tool.id)}
                    disabled={!!toolLoading}
                    className="w-full flex items-center gap-2 p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-violet-300 dark:hover:border-zinc-500 hover:bg-violet-50 dark:hover:bg-zinc-800/60 transition-all text-left disabled:opacity-50"
                  >
                    {toolLoading === tool.id
                      ? <Loader2 className="w-3.5 h-3.5 text-violet-500 animate-spin flex-shrink-0" />
                      : <tool.icon className="w-3.5 h-3.5 text-violet-500 flex-shrink-0" />}
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">{tool.label}</span>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Card className="border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <CardContent className="py-16 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-violet-100 dark:bg-violet-500/10 flex items-center justify-center mb-4">
              <Sparkles className="w-7 h-7 text-violet-500 dark:text-violet-400" />
            </div>
            <p className="text-zinc-500 dark:text-zinc-400 text-sm font-medium">Type a topic above and click <span className="text-violet-600 font-semibold">Generate Circular</span></p>
            <p className="text-zinc-400 dark:text-zinc-600 text-xs mt-1">AI will instantly write a full professional circular</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── History Tab ───────────────────────────────────────────────────────────────
function HistoryTab({ circulars, onRefresh }: { circulars: Circular[]; onRefresh: () => void }) {
  const qc = useQueryClient();
  const auditLog = useCreateCircularAuditLog();
  const deleteCircular = useDeleteCircular();

  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [printTarget, setPrintTarget] = useState<Circular | null>(null);
  const [editTarget, setEditTarget] = useState<Circular | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Circular | null>(null);

  const filtered = useMemo(() => {
    return circulars.filter((c) => {
      if (filterCat && c.category !== filterCat) return false;
      if (filterStatus && c.status !== filterStatus) return false;
      if (search) {
        const q = search.toLowerCase();
        return c.title.toLowerCase().includes(q) || c.referenceNo.toLowerCase().includes(q);
      }
      return true;
    });
  }, [circulars, filterCat, filterStatus, search]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteCircular.mutateAsync({ circularId: deleteTarget.id });
    await auditLog.mutateAsync({
      data: { circularId: deleteTarget.id, circularTitle: deleteTarget.title, action: "delete", details: "Deleted from History" },
    });
    qc.invalidateQueries({ queryKey: getListCircularsQueryKey() });
    qc.invalidateQueries({ queryKey: getListCircularAuditLogsQueryKey() });
    setDeleteTarget(null);
    onRefresh();
  };

  const handlePrint = async (c: Circular) => {
    setPrintTarget(c);
    await auditLog.mutateAsync({
      data: { circularId: c.id, circularTitle: c.title, action: "print", details: "Printed from History" },
    });
    qc.invalidateQueries({ queryKey: getListCircularAuditLogsQueryKey() });
  };

  const handleShare = async (c: Circular) => {
    const text = `${c.title}\n\nRef: ${c.referenceNo}\n\n${c.content}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: c.title, text });
      } else {
        await navigator.clipboard.writeText(text);
      }
    } catch { /* ignore */ }
    await auditLog.mutateAsync({
      data: { circularId: c.id, circularTitle: c.title, action: "share", details: "Shared / Copied to clipboard" },
    });
    qc.invalidateQueries({ queryKey: getListCircularAuditLogsQueryKey() });
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or ref no…"
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Select value={filterCat || "_all"} onValueChange={(v) => setFilterCat(v === "_all" ? "" : v)}>
          <SelectTrigger className="h-8 w-44 text-xs">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all" className="text-xs">All Categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c.value} value={c.value} className="text-xs">{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterStatus || "_all"} onValueChange={(v) => setFilterStatus(v === "_all" ? "" : v)}>
          <SelectTrigger className="h-8 w-36 text-xs">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all" className="text-xs">All Status</SelectItem>
            <SelectItem value="draft" className="text-xs">Draft</SelectItem>
            <SelectItem value="published" className="text-xs">Published</SelectItem>
            <SelectItem value="archived" className="text-xs">Archived</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-xs text-zinc-500">{filtered.length} records</span>
      </div>

      {/* Table */}
      <Card className="bg-zinc-900 border-zinc-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-32">Ref No.</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500">Title</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-36">Category</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-24">Language</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-24">Status</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-24">Date</th>
                <th className="text-right px-4 py-2.5 text-xs font-semibold text-zinc-500 w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-zinc-500 text-xs">
                    No circulars found
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="px-4 py-2.5">
                      <span className="text-xs font-mono text-violet-400">{c.referenceNo}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {c.isAiGenerated && <Sparkles className="w-3 h-3 text-violet-400 flex-shrink-0" />}
                        <span className="text-zinc-200 text-sm font-medium truncate max-w-[280px]">{c.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs text-zinc-400">{categoryLabel(c.category)}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs text-zinc-400 capitalize">{c.language}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium capitalize ${STATUS_COLORS[c.status] ?? ""}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs text-zinc-500">{fmt(c.circularDate ?? c.createdAt)}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          title="Edit"
                          onClick={() => setEditTarget(c)}
                        >
                          <Edit3 className="w-3.5 h-3.5 text-zinc-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          title="Print"
                          onClick={() => handlePrint(c)}
                        >
                          <Printer className="w-3.5 h-3.5 text-zinc-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          title="Share / Copy"
                          onClick={() => handleShare(c)}
                        >
                          <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                          title="Delete"
                          onClick={() => setDeleteTarget(c)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {printTarget && (
        <PrintDialog
          circular={printTarget}
          open={!!printTarget}
          onClose={() => setPrintTarget(null)}
        />
      )}

      {editTarget && (
        <CircularEditorModal
          circular={editTarget}
          open={!!editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => { qc.invalidateQueries({ queryKey: getListCircularsQueryKey() }); onRefresh(); }}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Circular?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-semibold">{deleteTarget?.title}</span>. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── Audit Log Tab ─────────────────────────────────────────────────────────────
function AuditTab({ logs }: { logs: CircularAuditLog[] }) {
  const ACTION_ICONS: Record<string, React.ReactNode> = {
    create: <Plus className="w-3.5 h-3.5 text-emerald-400" />,
    edit: <Edit3 className="w-3.5 h-3.5 text-amber-400" />,
    delete: <Trash2 className="w-3.5 h-3.5 text-red-400" />,
    print: <Printer className="w-3.5 h-3.5 text-sky-400" />,
    share: <Share2 className="w-3.5 h-3.5 text-violet-400" />,
    download: <Download className="w-3.5 h-3.5 text-blue-400" />,
  };

  return (
    <Card className="bg-zinc-900 border-zinc-800 overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-violet-400" /> Audit Log
          <span className="ml-auto text-xs text-zinc-500 font-normal">{logs.length} entries</span>
        </CardTitle>
      </CardHeader>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800">
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-36">Date & Time</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 w-24">Action</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500">Circular</th>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-zinc-500">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-10 text-zinc-500 text-xs">
                  No audit entries yet
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="px-4 py-2.5 text-xs text-zinc-500 font-mono whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString("en-PK", {
                      day: "2-digit", month: "short", year: "numeric",
                      hour: "2-digit", minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {ACTION_ICONS[l.action] ?? <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
                      <span className="text-xs font-medium capitalize text-zinc-300">{l.action}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-zinc-400 max-w-[200px] truncate">
                    {l.circularTitle ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-zinc-500">{l.details ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
type Tab = "dashboard" | "generate" | "history" | "audit";

export default function CircularsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("generate");
  const [showEditor, setShowEditor] = useState(false);
  const qc = useQueryClient();

  const { data: circulars = [], refetch: refetchCirculars } = useListCirculars({
    query: { queryKey: getListCircularsQueryKey() },
  });
  const { data: logs = [], refetch: refetchLogs } = useListCircularAuditLogs({
    query: { queryKey: getListCircularAuditLogsQueryKey() },
  });

  const handleRefresh = () => {
    qc.invalidateQueries({ queryKey: getListCircularsQueryKey() });
    qc.invalidateQueries({ queryKey: getListCircularAuditLogsQueryKey() });
  };

  const TABS: { id: Tab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "generate", label: "Generate", icon: Sparkles },
    { id: "history", label: "History", icon: History, badge: circulars.length || undefined },
    { id: "audit", label: "Audit Log", icon: ShieldCheck, badge: logs.length || undefined },
  ];

  return (
    <div className="p-6 space-y-5 min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <div className="w-8 h-8 rounded-xl bg-violet-500/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-violet-400" />
            </div>
            <h1 className="text-xl font-bold text-white">Circulars AI</h1>
          </div>
          <p className="text-sm text-zinc-500 ml-10">Generate & manage school circulars with AI assistance</p>
        </div>
        <Button
          onClick={() => setShowEditor(true)}
          className="gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200"
        >
          <Plus className="w-4 h-4" /> New Circular
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-all -mb-px ${
              activeTab === t.id
                ? "border-violet-500 text-violet-300"
                : "border-transparent text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
            {t.badge !== undefined && t.badge > 0 && (
              <span className="ml-0.5 text-xs bg-zinc-700 text-zinc-400 rounded-full px-1.5 py-0.5 leading-none">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div>
        {activeTab === "dashboard" && <DashboardTab circulars={circulars} />}
        {activeTab === "generate" && (
          <GenerateTab
            onCreated={() => {
              handleRefresh();
            }}
          />
        )}
        {activeTab === "history" && (
          <HistoryTab circulars={circulars} onRefresh={handleRefresh} />
        )}
        {activeTab === "audit" && <AuditTab logs={logs} />}
      </div>

      {showEditor && (
        <CircularEditorModal
          open={showEditor}
          onClose={() => setShowEditor(false)}
          onSaved={handleRefresh}
        />
      )}
    </div>
  );
}
