import { useEffect, useState } from "react";
import { useListClasses, useListSubjects } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Pencil, Trash2, CheckCircle, XCircle, Send,
  FileText, Calendar, Clock, BookOpen, Eye, Printer,
} from "lucide-react";
import { RichEditor } from "@/components/rich-editor";

// ── Unescape JSON-stringified text (\\n → \n, \" → ", strip wrapping quotes) ─
function unescape(text: string | null | undefined): string {
  if (!text) return "";
  let s = text.trim();
  // Strip wrapping double-quotes if the whole value was JSON.stringify'd
  if (s.startsWith('"') && s.endsWith('"')) {
    try { s = JSON.parse(s); } catch { /* leave as-is */ }
  }
  // Replace literal \\n sequences with real newlines
  s = s.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\t/g, "\t");
  return s;
}

// ── Inline markdown: **bold**, *italic* ───────────────────────────────────────
function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0; let k = 0;
  for (const m of text.matchAll(regex)) {
    if (m.index! > last) parts.push(<span key={k++}>{text.slice(last, m.index)}</span>);
    if (m[1] !== undefined) parts.push(<strong key={k++} className="font-semibold text-gray-900">{m[1]}</strong>);
    else if (m[2] !== undefined) parts.push(<em key={k++} className="italic text-gray-500">{m[2]}</em>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push(<span key={k++}>{text.slice(last)}</span>);
  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

// ── Block markdown renderer ───────────────────────────────────────────────────
function MarkdownContent({ text }: { text: string }) {
  if (!text?.trim()) return null;
  const lines = text.split("\n");
  const nodes: React.ReactNode[] = [];
  let k = 0; let i = 0;

  const UL_RE  = /^(\s*)([-*•○■])\s+(.*)/;
  const OL_RE  = /^(\s*)(\d+)\.\s+(.*)/;
  const isListLine = (l: string) => UL_RE.test(l) || OL_RE.test(l);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (isListLine(line)) {
      // Collect a run of list lines
      const items: { indent: number; ordered: boolean; num?: number; content: string }[] = [];
      while (i < lines.length && (isListLine(lines[i]) || (!lines[i].trim() && i + 1 < lines.length && isListLine(lines[i + 1])))) {
        const l = lines[i];
        if (!l.trim()) { i++; continue; }
        const om = l.match(OL_RE);
        const um = l.match(UL_RE);
        if (om) items.push({ indent: om[1].length, ordered: true, num: parseInt(om[2]), content: om[3] });
        else if (um) items.push({ indent: um[1].length, ordered: false, content: um[3] });
        i++;
      }

      // Render as nested list
      const renderItems = (its: typeof items, baseIndent: number, depth: number): React.ReactNode => {
        const result: React.ReactNode[] = []; let j = 0;
        while (j < its.length) {
          const it = its[j];
          if (it.indent < baseIndent) break;
          if (it.indent > baseIndent) { j++; continue; } // skip deeper items — handled by parent
          // Collect children (deeper indent)
          const children: typeof items = [];
          let jj = j + 1;
          while (jj < its.length && its[jj].indent > baseIndent) { children.push(its[jj]); jj++; }
          const childNode = children.length > 0 ? renderItems(children, children[0].indent, depth + 1) : null;
          const bullet = depth === 0 ? "list-disc" : depth === 1 ? "list-[circle]" : "list-[square]";
          result.push(
            <li key={j} className={`text-gray-600 ml-${depth === 0 ? 0 : 4}`}>
              {renderInline(it.content)}
              {childNode && <ul className={`${bullet} ml-4 mt-1 space-y-1`}>{childNode}</ul>}
            </li>
          );
          j = jj;
        }
        return result;
      };

      const baseIndent = items[0]?.indent ?? 0;
      const topItems = items.filter(it => it.indent === baseIndent);
      const isOrdered = topItems[0]?.ordered;
      const ListTag = isOrdered ? "ol" : "ul";
      const listCls = isOrdered
        ? "list-decimal list-outside ml-5 space-y-1.5"
        : "list-disc list-outside ml-5 space-y-1.5";
      nodes.push(
        <ListTag key={k++} className={listCls}>
          {renderItems(items, baseIndent, 0)}
        </ListTag>
      );
      continue;
    }

    nodes.push(<p key={k++} className="text-gray-600 text-sm leading-relaxed">{renderInline(line.trim())}</p>);
    i++;
  }

  return <div className="space-y-2 text-sm">{nodes}</div>;
}

// ── Section card matching the screenshot layout ───────────────────────────────
function SectionCard({ title, minutes, children }: { title: string; minutes?: number | null; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-2">
        <p className="font-bold text-gray-900 text-base">{title}</p>
        {minutes != null && (
          <span className="flex items-center gap-1 text-sm text-gray-500">
            <Clock size={14} />{String(minutes).padStart(2, "0")} Minutes
          </span>
        )}
      </div>
      <div className="border border-gray-200 rounded-lg p-4 bg-white">
        {children}
      </div>
    </div>
  );
}

// ── Print lesson plan in a new window ────────────────────────────────────────
async function printLessonPlan(plan: LessonPlan) {
  // Fetch school info for header
  let schoolName = "";
  let schoolAddress = "";
  try {
    const sr = await fetch("/api/schools");
    if (sr.ok) {
      const list = await sr.json();
      const s = Array.isArray(list) ? list[0] : list;
      if (s) { schoolName = s.name ?? ""; schoolAddress = s.address ?? ""; }
    }
  } catch { /* ignore */ }

  const u = (t: string | null | undefined) => {
    if (!t) return "";
    let s = t.trim();
    if (s.startsWith('"') && s.endsWith('"')) { try { s = JSON.parse(s); } catch { /* */ } }
    return s.replace(/\\n/g, "\n").replace(/\\"/g, '"');
  };

  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const inlineMd = (t: string) =>
    t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
     .replace(/\*([^*]+)\*/g, "<em>$1</em>");

  const mdToHtml = (raw: string): string => {
    if (!raw.trim()) return "";
    const UL = /^(\s*)([-*•○■])\s+(.*)/;
    const OL = /^(\s*)(\d+)\.\s+(.*)/;
    const lines = raw.split("\n");
    let html = ""; let inList = false; let listTag = "ul";
    for (const line of lines) {
      if (!line.trim()) { if (inList) { html += `</${listTag}>`; inList = false; } html += "<br>"; continue; }
      const um = line.match(UL); const om = line.match(OL);
      const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
      if (um || om) {
        const tag = om ? "ol" : "ul";
        if (!inList) { html += `<${tag} style="margin:4px 0 4px ${8 + indent * 4}px;padding:0;list-style:${om ? "decimal" : "disc"}">`;  inList = true; listTag = tag; }
        const content = om ? om[3] : um![3];
        html += `<li style="margin:3px 0;color:#4b5563;font-size:13px">${inlineMd(content)}</li>`;
      } else {
        if (inList) { html += `</${listTag}>`; inList = false; }
        html += `<p style="margin:4px 0;color:#4b5563;font-size:13px">${inlineMd(line.trim())}</p>`;
      }
    }
    if (inList) html += `</${listTag}>`;
    return html;
  };

  const GOLD = "#d97706";
  const divider = `<div style="border-top:2.5px solid ${GOLD};margin:12px 0"></div>`;

  const section = (title: string, content: string, minutes?: number | null) => {
    if (!content.trim()) return "";
    return `
      <div style="margin-bottom:20px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <strong style="font-size:15px;color:#111">${title}</strong>
          ${minutes != null ? `<span style="font-size:12px;color:#6b7280">&#9202; ${String(minutes).padStart(2,"0")} Minutes</span>` : ""}
        </div>
        <div style="border:1px solid #e5e7eb;border-radius:8px;padding:14px 16px;background:#fff">
          ${content.trimStart().startsWith("<") ? content : mdToHtml(content)}
        </div>
      </div>`;
  };

  // Parse activities into sections
  const actText = u(plan.activities);
  const headerRe = /^#{1,3}\s+(.+?)(?:\s*[|:]\s*(\d+)\s*[Mm]in(?:utes?)?)?:?\s*$/;
  const actLines = actText.split("\n");
  let actSectionsHtml = "";
  let current: { title: string; minutes: number | null; lines: string[] } | null = null;
  const flush = () => {
    if (current) actSectionsHtml += section(current.title, current.lines.join("\n"), current.minutes);
    current = null;
  };
  for (const line of actLines) {
    if (/^#{1,3}\s+/.test(line)) {
      flush();
      const m = line.replace(/^#+\s*/, "").match(headerRe);
      const title = (m?.[1] ?? line.replace(/^#+\s*/, "")).trim();
      const minutes = m?.[2] ? parseInt(m[2]) : null;
      current = { title, minutes, lines: [] };
    } else {
      if (!current) current = { title: "", minutes: null, lines: [] };
      current.lines.push(line);
    }
  }
  flush();

  let mats: string[] = [];
  try { mats = JSON.parse(plan.materials ?? "[]").filter(Boolean); } catch { mats = []; }

  const suggestion = (() => { const s = u(plan.notes); return s && s !== "undefined" && s !== "null" ? s : ""; })();

  const unitNo = plan.chapterSequence != null ? String(plan.chapterSequence).padStart(2, "0") : "";

  const metaRow = (l1: string, v1: string, l2: string, v2: string) =>
    `<tr>
      <td style="padding:5px 0;width:50%;font-size:13px;vertical-align:top">
        <strong>${esc(l1)} :</strong> ${esc(v1)}
      </td>
      <td style="padding:5px 0;font-size:13px;vertical-align:top">
        <strong>${esc(l2)} :</strong> ${esc(v2)}
      </td>
    </tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(plan.title)}</title>
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;margin:0;padding:28px 36px;color:#111}
    @media print{body{padding:12px 20px} .no-print{display:none}}
    table{border-collapse:collapse}
  </style></head><body>

  ${divider}

  ${schoolName ? `<p style="margin:0 0 5px;font-size:13px"><strong>School Name :</strong> ${esc(schoolName)}</p>` : ""}
  ${schoolAddress ? `<p style="margin:0;font-size:13px"><strong>Address :</strong> ${esc(schoolAddress)}</p>` : ""}

  ${divider}

  <table style="width:100%;margin-bottom:4px">
    ${metaRow("Class Name",    plan.className   ?? "", "Subject Name", plan.subjectName ?? "")}
    ${metaRow("Topic Name",    plan.topicName   ?? "", "Unit No",      unitNo)}
    ${metaRow("Time Duration", plan.duration ? String(plan.duration) : "", "Unit Name", plan.chapterName ?? "")}
  </table>

  ${divider}

  ${section("Student Learning Objective", u(plan.objectives))}
  ${u(plan.objectivesUrdu) ? `<div style="margin-bottom:20px"><strong style="font-size:15px">مقاصد (Urdu Objectives)</strong><div style="border:1px solid #e5e7eb;border-radius:8px;padding:14px 16px;margin-top:6px;direction:rtl;text-align:right;color:#4b5563;font-size:13px">${u(plan.objectivesUrdu)}</div></div>` : ""}
  ${section("Previous Knowledge / Recap", u(plan.previousKnowledge))}
  ${actSectionsHtml || section("Teaching Activities", actText)}
  ${mats.length ? section("Materials & Resources", mats.map(m => `- ${m}`).join("\n")) : ""}
  ${section("Assessment", u(plan.assessment))}
  ${section("Homework", u(plan.homework))}
  ${section("Differentiation Notes", u(plan.differentiationNotes))}
  ${suggestion ? `<div style="margin-bottom:20px"><strong style="font-size:15px">Suggestion</strong><div style="border:1px solid #e5e7eb;border-radius:8px;padding:14px 16px;margin-top:6px;color:#4b5563;font-size:13px;white-space:pre-wrap">${suggestion}</div></div>` : ""}
  <script>window.onload=()=>{window.print();}<\/script>
  </body></html>`;

  const w = window.open("", "_blank");
  if (w) { w.document.write(html); w.document.close(); }
}

// ── Render content: HTML (rich editor output) or legacy markdown ──────────────
function RenderContent({ text }: { text: string }) {
  if (!text?.trim()) return null;
  const t = unescape(text);
  if (t.trimStart().startsWith("<")) {
    return <div className="rich-content" dangerouslySetInnerHTML={{ __html: t }} />;
  }
  return <MarkdownContent text={t} />;
}

// ── Parse activities field into titled sections ───────────────────────────────
interface Section { title: string; minutes: number | null; content: string; }
function parseSections(text: string): Section[] {
  if (!text?.trim()) return [];
  // Match headers like: ## Title | 10 Minutes  OR  ## Title (10 min)  OR  **Title** | 10 min
  const headerRe = /^(?:#{1,3}\s+|\*\*)?(.+?)(?:\*\*)?\s*(?:[|:]\s*(\d+)\s*[Mm]in(?:utes?)?|\((\d+)\s*[Mm]in(?:utes?)?\))?:?\s*$/;
  const lines = text.split("\n");
  const sections: Section[] = [];
  let current: Section | null = null;

  for (const line of lines) {
    const isHeader = line.match(/^#{1,3}\s+/) || // ## heading
      line.match(/^\*\*.+\*\*\s*[|:]\s*\d+\s*[Mm]in/); // **Title** | N min
    if (isHeader) {
      if (current) sections.push(current);
      const m = line.replace(/^#+\s*/, "").match(headerRe);
      const title = (m?.[1] ?? line.replace(/^#+\s*/, "").replace(/\*\*/g, "")).trim();
      const minutes = m?.[2] ? parseInt(m[2]) : m?.[3] ? parseInt(m[3]) : null;
      current = { title, minutes, content: "" };
    } else {
      if (!current) current = { title: "", minutes: null, content: "" };
      current.content += (current.content ? "\n" : "") + line;
    }
  }
  if (current) sections.push(current);
  return sections.filter(s => s.content.trim() || s.title);
}

interface LessonPlan {
  id: string; title: string; date: string; startTime: string | null; endTime: string | null;
  duration: number | null; classId: string; subjectId: string; teacherId: string;
  curriculumId: string | null; topicId: string | null;
  objectives: string | null; objectivesUrdu: string | null; previousKnowledge: string | null;
  activities: string | null; materials: string | null; assessment: string | null;
  homework: string | null; differentiationNotes: string | null; notes: string | null;
  language: string; status: string; reviewerNotes: string | null;
  className?: string; subjectName?: string; teacherName?: string;
  chapterId?: string | null; chapterName?: string | null; chapterSequence?: number | null;
  topicName?: string | null;
}
interface MapRow     { id: string; title: string; classId: string; subjectId: string; }
interface ChapterRow { id: string; title: string; sequence: number; }
interface TopicRow   { id: string; title: string; chapterId: string; }

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  draft:     { label: "Draft",     cls: "bg-gray-100 text-gray-700" },
  submitted: { label: "Submitted", cls: "bg-blue-100 text-blue-700" },
  approved:  { label: "Approved",  cls: "bg-green-100 text-green-700" },
  rejected:  { label: "Rejected",  cls: "bg-red-100 text-red-700" },
};
const LANGUAGES = [
  { value: "english", label: "English" },
  { value: "urdu",    label: "اردو (Urdu)" },
  { value: "both",    label: "English & Urdu" },
];

const EMPTY_FORM = {
  title: "", date: new Date().toISOString().slice(0, 10),
  startTime: "", endTime: "", duration: 45,
  classId: "", subjectId: "",
  curriculumId: "", chapterId: "", topicId: "",
  objectives: "", objectivesUrdu: "",
  previousKnowledge: "", assessment: "",
  homework: "", differentiationNotes: "", notes: "",
  language: "english",
};

export default function LessonPlansPage() {
  const { toast } = useToast();
  const { data: classes = [] } = useListClasses();
  const { data: subjects = [] } = useListSubjects();

  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [filterClass, setFilterClass] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editing, setEditing] = useState<LessonPlan | null>(null);
  const [viewing, setViewing] = useState<LessonPlan | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>(EMPTY_FORM);
  const [materials, setMaterials] = useState<string[]>([""]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LessonPlan | null>(null);
  const [rejectTarget, setRejectTarget] = useState<LessonPlan | null>(null);
  const [rejectNotes, setRejectNotes] = useState("");

  // ── Curriculum map / chapter / topic cascading state ─────────────────────
  const [maps, setMaps]         = useState<MapRow[]>([]);
  const [chapters, setChapters] = useState<ChapterRow[]>([]);
  const [topics, setTopics]     = useState<TopicRow[]>([]);

  useEffect(() => {
    fetch("/api/curriculum/maps").then(r => r.json()).then(setMaps).catch(() => {});
  }, []);

  // When curriculumId changes in form, load chapters
  useEffect(() => {
    const cid = form.curriculumId as string;
    if (!cid) { setChapters([]); setTopics([]); return; }
    fetch(`/api/curriculum/maps/${cid}/chapters`)
      .then(r => r.json())
      .then((data: { chapters?: ChapterRow[] } | ChapterRow[]) => {
        const rows = Array.isArray(data) ? data : (data.chapters ?? []);
        setChapters(rows);
      })
      .catch(() => setChapters([]));
  }, [form.curriculumId]);

  // When chapterId changes in form, load topics
  useEffect(() => {
    const chid = form.chapterId as string;
    if (!chid) { setTopics([]); return; }
    fetch(`/api/curriculum/chapters/${chid}/topics`)
      .then(r => r.json())
      .then((data: { topics?: TopicRow[] } | TopicRow[]) => {
        const rows = Array.isArray(data) ? data : (data.topics ?? []);
        setTopics(rows);
      })
      .catch(() => setTopics([]));
  }, [form.chapterId]);

  const load = () => {
    const params = new URLSearchParams();
    if (filterClass)   params.set("classId", filterClass);
    if (filterSubject) params.set("subjectId", filterSubject);
    if (activeTab !== "all") params.set("status", activeTab);
    fetch(`/api/curriculum/lesson-plans?${params}`)
      .then(r => r.json()).then(setPlans).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filterClass, filterSubject, activeTab]);

  const f = (k: string, v: unknown) => setForm(p => ({ ...p, [k]: v }));

  // Filtered maps by currently selected class+subject
  const filteredMaps = maps.filter(m =>
    (!form.classId   || m.classId   === form.classId) &&
    (!form.subjectId || m.subjectId === form.subjectId)
  );

  const selectedChapter = chapters.find(c => c.id === (form.chapterId as string)) ?? null;

  const openCreate = () => {
    setEditing(null); setForm(EMPTY_FORM); setMaterials([""]); setChapters([]); setTopics([]); setDialogOpen(true);
  };
  const openEdit = (p: LessonPlan) => {
    setEditing(p);
    setForm({ ...p, chapterId: p.chapterId ?? "" });
    try { setMaterials(JSON.parse(p.materials || "[]")); } catch { setMaterials([""]); }
    setDialogOpen(true);
  };
  const openView = (p: LessonPlan) => { setViewing(p); setViewOpen(true); };

  const handleSave = async () => {
    if (!form.title || !form.classId || !form.subjectId || !form.date) {
      toast({ variant: "destructive", title: "Fill required fields" }); return;
    }
    setSaving(true);
    try {
      const body = { ...form, materials: materials.filter(Boolean) };
      const url    = editing ? `/api/curriculum/lesson-plans/${editing.id}` : "/api/curriculum/lesson-plans";
      const method = editing ? "PUT" : "POST";
      await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      load(); setDialogOpen(false);
      toast({ title: editing ? "Lesson plan updated" : "Lesson plan created" });
    } finally { setSaving(false); }
  };

  const handleSubmit = async (p: LessonPlan) => {
    await fetch(`/api/curriculum/lesson-plans/${p.id}/submit`, { method: "POST" });
    load(); toast({ title: "Submitted for approval" });
  };
  const handleApprove = async (p: LessonPlan) => {
    await fetch(`/api/curriculum/lesson-plans/${p.id}/approve`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reviewerNotes: "" }),
    });
    load(); toast({ title: "Lesson plan approved" });
  };
  const handleReject = async () => {
    if (!rejectTarget) return;
    await fetch(`/api/curriculum/lesson-plans/${rejectTarget.id}/reject`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reviewerNotes: rejectNotes }),
    });
    setRejectTarget(null); setRejectNotes("");
    load(); toast({ title: "Lesson plan rejected" });
  };
  const handleDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/curriculum/lesson-plans/${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null); load(); toast({ title: "Deleted" });
  };

  const addMaterial = () => setMaterials(p => [...p, ""]);
  const updateMaterial = (i: number, v: string) => setMaterials(p => p.map((m, idx) => idx === i ? v : m));
  const removeMaterial = (i: number) => setMaterials(p => p.filter((_, idx) => idx !== i));

  if (loading) return <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;

  const pending = plans.filter(p => p.status === "submitted");

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Lesson Plans</h2>
          <p className="text-sm text-gray-500">Create, manage, and approve lesson plans</p>
        </div>
        <Button onClick={openCreate} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
          <Plus size={16} /> New Lesson Plan
        </Button>
      </div>

      {pending.length > 0 && (
        <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">
          <Send size={14} />
          <span>{pending.length} lesson plan{pending.length > 1 ? "s" : ""} pending approval</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Select value={filterClass || "__all"} onValueChange={v => setFilterClass(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Classes</SelectItem>
            {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterSubject || "__all"} onValueChange={v => setFilterSubject(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="All Subjects" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Subjects</SelectItem>
            {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-8">
          <TabsTrigger value="all" className="text-xs h-7 px-3">All</TabsTrigger>
          <TabsTrigger value="draft" className="text-xs h-7 px-3">Draft</TabsTrigger>
          <TabsTrigger value="submitted" className="text-xs h-7 px-3">Pending</TabsTrigger>
          <TabsTrigger value="approved" className="text-xs h-7 px-3">Approved</TabsTrigger>
          <TabsTrigger value="rejected" className="text-xs h-7 px-3">Rejected</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-3">
          {plans.length === 0 && (
            <div className="text-center py-14 border-2 border-dashed border-gray-200 rounded-xl">
              <FileText size={36} className="text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">No lesson plans yet</p>
              <Button onClick={openCreate} variant="outline" size="sm" className="mt-3 gap-1.5">
                <Plus size={14} /> Create Lesson Plan
              </Button>
            </div>
          )}
          <div className="space-y-2">
            {plans.map(p => (
              <Card key={p.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => openView(p)}>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-gray-900 text-sm truncate">{p.title}</h3>
                        <Badge className={`text-[10px] shrink-0 ${STATUS_BADGE[p.status]?.cls || ""}`}>
                          {STATUS_BADGE[p.status]?.label}
                        </Badge>
                        <Badge className="text-[10px] bg-gray-100 text-gray-600 shrink-0">
                          {LANGUAGES.find(l => l.value === p.language)?.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                        <span className="flex items-center gap-1"><Calendar size={10} />{p.date}</span>
                        {p.duration && <span className="flex items-center gap-1"><Clock size={10} />{p.duration} min</span>}
                        <span className="flex items-center gap-1"><BookOpen size={10} />{p.subjectName}</span>
                        <span>{p.className}</span>
                        {p.teacherName && <span className="text-gray-400">· {p.teacherName}</span>}
                      </div>
                      {p.status === "rejected" && p.reviewerNotes && (
                        <p className="text-xs text-red-500 mt-1 truncate">Note: {p.reviewerNotes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openView(p)}>
                        <Eye size={13} className="text-gray-400" />
                      </Button>
                      {p.status === "draft" && (
                        <>
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-600 hover:bg-blue-50"
                            onClick={() => handleSubmit(p)}>
                            <Send size={12} className="mr-1" /> Submit
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(p)}>
                            <Pencil size={13} className="text-gray-400" />
                          </Button>
                        </>
                      )}
                      {p.status === "submitted" && (
                        <>
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-green-600 hover:bg-green-50"
                            onClick={() => handleApprove(p)}>
                            <CheckCircle size={12} className="mr-1" /> Approve
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-red-600 hover:bg-red-50"
                            onClick={() => { setRejectTarget(p); setRejectNotes(""); }}>
                            <XCircle size={12} className="mr-1" /> Reject
                          </Button>
                        </>
                      )}
                      {(p.status === "draft" || p.status === "rejected") && (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteTarget(p)}>
                          <Trash2 size={13} className="text-red-400" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] p-0 flex flex-col overflow-hidden [&>button:last-child]:text-white [&>button:last-child]:opacity-90 [&>button:last-child]:hover:bg-sky-600 [&>button:last-child]:rounded">
          {/* Sky-blue header */}
          <div className="flex items-center gap-2 px-6 py-4 bg-sky-500 text-white shrink-0">
            <FileText size={17} className="shrink-0" />
            <h2 className="font-semibold text-base leading-tight">
              {editing ? "Edit Lesson Plan" : "Upload lesson plan for classwork"}
            </h2>
          </div>

          <div className="flex flex-1 overflow-hidden">
            {/* ── LEFT SIDEBAR ─────────────────────────────────── */}
            <div className="w-52 shrink-0 bg-sky-50 border-r border-sky-100 flex flex-col gap-3 p-4 overflow-y-auto">
              <div>
                <p className="text-xs font-medium text-sky-700 mb-1">Unit number</p>
                <div className="bg-white border border-sky-200 rounded px-3 py-2 text-sm font-mono text-gray-700">
                  {selectedChapter ? String(selectedChapter.sequence).padStart(2, "0") : "—"}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-sky-700 mb-1">Unit name</p>
                <div className="bg-white border border-sky-200 rounded px-3 py-2 text-sm text-gray-700 min-h-[36px]">
                  {selectedChapter?.title || "—"}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-sky-700 mb-1">Total lesson plans</p>
                <div className="bg-white border border-sky-200 rounded px-3 py-2">
                  <span className="text-sm font-semibold text-sky-700">
                    {form.chapterId ? plans.filter(p => p.chapterId === form.chapterId).length : plans.length}
                  </span>
                </div>
              </div>

              <div className="border-t border-sky-200 pt-3 space-y-3">
                <div>
                  <p className="text-xs font-medium text-sky-700 mb-1">Curriculum Map</p>
                  <Select
                    value={String(form.curriculumId || "__none")}
                    onValueChange={v => { f("curriculumId", v === "__none" ? "" : v); f("chapterId", ""); f("topicId", ""); }}
                  >
                    <SelectTrigger className="h-8 text-xs bg-white"><SelectValue placeholder="Select Map" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">— None —</SelectItem>
                      {filteredMaps.map(m => <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {chapters.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-sky-700 mb-1">Unit / Chapter</p>
                    <Select
                      value={String(form.chapterId || "__none")}
                      onValueChange={v => { f("chapterId", v === "__none" ? "" : v); f("topicId", ""); }}
                    >
                      <SelectTrigger className="h-8 text-xs bg-white"><SelectValue placeholder="Select Unit" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">— None —</SelectItem>
                        {chapters.map(c => <SelectItem key={c.id} value={c.id}>Unit {c.sequence}: {c.title}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {topics.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-sky-700 mb-1">Topic</p>
                    <Select
                      value={String(form.topicId || "__none")}
                      onValueChange={v => f("topicId", v === "__none" ? "" : v)}
                    >
                      <SelectTrigger className="h-8 text-xs bg-white"><SelectValue placeholder="Select Topic" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">— None —</SelectItem>
                        {topics.map(t => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="border-t border-sky-200 pt-3 space-y-3">
                <div>
                  <p className="text-xs font-medium text-sky-700 mb-1">Date *</p>
                  <Input type="date" className="h-8 text-xs bg-white" value={String(form.date || "")} onChange={e => f("date", e.target.value)} />
                </div>
                <div>
                  <p className="text-xs font-medium text-sky-700 mb-1">Start Time</p>
                  <Input type="time" className="h-8 text-xs bg-white" value={String(form.startTime || "")} onChange={e => f("startTime", e.target.value)} />
                </div>
                <div>
                  <p className="text-xs font-medium text-sky-700 mb-1">End Time</p>
                  <Input type="time" className="h-8 text-xs bg-white" value={String(form.endTime || "")} onChange={e => f("endTime", e.target.value)} />
                </div>
                <div>
                  <p className="text-xs font-medium text-sky-700 mb-1">Language</p>
                  <Select value={String(form.language || "english")} onValueChange={v => f("language", v)}>
                    <SelectTrigger className="h-8 text-xs bg-white"><SelectValue /></SelectTrigger>
                    <SelectContent>{LANGUAGES.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* ── RIGHT PANEL ──────────────────────────────────── */}
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="px-6 py-2.5 border-b bg-white shrink-0">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Work field of lesson plans</p>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Row 1: Grade | Subject | Unit no | Unit name */}
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <Label className="text-xs">Grade</Label>
                    <Select
                      value={String(form.classId || "")}
                      onValueChange={v => { f("classId", v); f("curriculumId", ""); f("chapterId", ""); f("topicId", ""); }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select Class" /></SelectTrigger>
                      <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Subject</Label>
                    <Select
                      value={String(form.subjectId || "")}
                      onValueChange={v => { f("subjectId", v); f("curriculumId", ""); f("chapterId", ""); f("topicId", ""); }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select Subject" /></SelectTrigger>
                      <SelectContent>{subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs"><span className="text-red-500">Unit no *</span></Label>
                    <Input
                      readOnly
                      className="bg-gray-50 text-gray-500 cursor-default"
                      value={selectedChapter ? String(selectedChapter.sequence).padStart(2, "0") : ""}
                      placeholder="—"
                    />
                  </div>
                  <div>
                    <Label className="text-xs"><span className="text-red-500">Unit name *</span></Label>
                    <Input
                      readOnly
                      className="bg-gray-50 text-gray-500 cursor-default"
                      value={selectedChapter?.title || ""}
                      placeholder="—"
                    />
                  </div>
                </div>

                {/* Row 2: Time duration | Lesson plan topic */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs"><span className="text-red-500">Time duration *</span> (minutes)</Label>
                    <Input
                      type="number" min={1}
                      placeholder="Enter time duration"
                      value={form.duration ? String(form.duration) : ""}
                      onChange={e => f("duration", e.target.value ? Number(e.target.value) : null)}
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-red-500">Lesson plan topic *</Label>
                    <Input
                      placeholder="Enter lesson plan topic"
                      value={String(form.title || "")}
                      onChange={e => f("title", e.target.value)}
                    />
                  </div>
                </div>

                {/* Rich editor sections */}
                {([
                  { label: "Student learning objective", field: "objectives", dir: "ltr" },
                  { label: "مقاصد (Urdu Objectives)", field: "objectivesUrdu", dir: "rtl" },
                  { label: "Previous knowledge / Recap", field: "previousKnowledge", dir: "ltr" },
                  { label: "Teaching activities & methods", field: "activities", dir: "ltr" },
                ] as { label: string; field: string; dir: "ltr" | "rtl" }[]).map(({ label, field, dir }) => (
                  <div key={field}>
                    <Label className="text-xs font-medium text-gray-600">{label}</Label>
                    <div className="mt-1.5">
                      <RichEditor
                        key={`${editing?.id ?? "new"}-${dialogOpen}-${field}`}
                        value={String(form[field] || "")}
                        onChange={v => f(field, v)}
                        placeholder={`Enter ${label.toLowerCase()}...`}
                        dir={dir}
                      />
                    </div>
                  </div>
                ))}

                {/* Materials & Resources */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-xs font-medium text-gray-600">Materials &amp; Resources</Label>
                    <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={addMaterial}><Plus size={11} /> Add</Button>
                  </div>
                  {materials.map((m, i) => (
                    <div key={i} className="flex gap-2 mb-2">
                      <Input value={m} onChange={e => updateMaterial(i, e.target.value)} placeholder={`Resource ${i + 1}`} className="text-xs" />
                      {materials.length > 1 && (
                        <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => removeMaterial(i)}>
                          <Trash2 size={12} className="text-red-400" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {([
                  { label: "Assessment strategy", field: "assessment" },
                  { label: "Homework", field: "homework" },
                  { label: "Differentiation notes", field: "differentiationNotes" },
                ] as { label: string; field: string }[]).map(({ label, field }) => (
                  <div key={field}>
                    <Label className="text-xs font-medium text-gray-600">{label}</Label>
                    <div className="mt-1.5">
                      <RichEditor
                        key={`${editing?.id ?? "new"}-${dialogOpen}-${field}`}
                        value={String(form[field] || "")}
                        onChange={v => f(field, v)}
                        placeholder={`Enter ${label.toLowerCase()}...`}
                        minHeight={90}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t bg-white shrink-0">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={saving} className="bg-sky-500 hover:bg-sky-600 text-white">
                  {saving ? "Saving…" : editing ? "Update" : "Save"}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          {viewing && (() => {
            const actSections = parseSections(unescape(viewing.activities));
            const rawSuggestion = unescape(viewing.notes);

            const suggestion = rawSuggestion && rawSuggestion !== "undefined" && rawSuggestion !== "null"
              ? rawSuggestion : null;
            return (
              <div className="py-2">
                {/* Title + Print button */}
                <div className="flex items-start justify-between gap-3 mb-1">
                  <h1 className="text-2xl font-bold text-cyan-500">{viewing.title}</h1>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0 gap-1.5 text-gray-600 hover:text-indigo-600 hover:border-indigo-300"
                    onClick={() => printLessonPlan(viewing)}
                  >
                    <Printer size={14} /> Print
                  </Button>
                </div>

                {/* Meta bar */}
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500 mb-4 pb-3 border-b border-gray-100">
                  <span className="flex items-center gap-1"><BookOpen size={11} />{viewing.subjectName}</span>
                  <span>{viewing.className}</span>
                  <span className="flex items-center gap-1"><Calendar size={11} />{viewing.date}</span>
                  {viewing.duration && <span className="flex items-center gap-1"><Clock size={11} />{viewing.duration} min total</span>}
                  {viewing.teacherName && <span>{viewing.teacherName}</span>}
                  <Badge className={`text-[10px] ${STATUS_BADGE[viewing.status]?.cls || ""}`}>
                    {STATUS_BADGE[viewing.status]?.label}
                  </Badge>
                </div>

                {/* Unit + Topic row */}
                {(viewing.chapterName || viewing.topicName) ? (
                  <div className="flex flex-wrap items-center gap-2 text-sm mb-5 p-3 bg-indigo-50 border border-indigo-100 rounded-lg">
                    {viewing.chapterName && (
                      <span className="font-semibold text-indigo-700">
                        Unit {viewing.chapterSequence != null ? String(viewing.chapterSequence).padStart(2, "0") : ""}: {viewing.chapterName}
                      </span>
                    )}
                    {viewing.chapterName && viewing.topicName && (
                      <span className="text-indigo-300">›</span>
                    )}
                    {viewing.topicName && (
                      <span className="text-indigo-600">{viewing.topicName}</span>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic mb-5">
                    No curriculum unit linked — edit this plan and select a Curriculum Map, Unit, and Topic to link it.
                  </p>
                )}

                {/* Student Learning Objectives */}
                {viewing.objectives && (
                  <SectionCard title="Student learning objective" minutes={null}>
                    <RenderContent text={unescape(viewing.objectives)} />
                  </SectionCard>
                )}

                {/* Urdu objectives */}
                {viewing.objectivesUrdu && (
                  <SectionCard title="مقاصد (Urdu Objectives)" minutes={null}>
                    <p className="text-gray-600 text-sm text-right" dir="rtl">{unescape(viewing.objectivesUrdu)}</p>
                  </SectionCard>
                )}

                {/* Previous Knowledge */}
                {viewing.previousKnowledge && (
                  <SectionCard title="Previous Knowledge / Recap" minutes={null}>
                    <RenderContent text={unescape(viewing.previousKnowledge)} />
                  </SectionCard>
                )}

                {/* Activities — parsed into sections if structured, else single block */}
                {actSections.length > 1
                  ? actSections.map((s, idx) => (
                      <SectionCard key={idx} title={s.title || "Activities"} minutes={s.minutes}>
                        <RenderContent text={s.content} />
                      </SectionCard>
                    ))
                  : viewing.activities && (
                      <SectionCard title="Teaching Activities" minutes={null}>
                        <RenderContent text={unescape(viewing.activities)} />
                      </SectionCard>
                    )
                }

                {/* Materials & Resources */}
                {(() => {
                  let mats: string[] = [];
                  try { mats = JSON.parse(viewing.materials ?? "[]"); } catch { mats = []; }
                  mats = mats.filter(Boolean);
                  return mats.length > 0 ? (
                    <SectionCard title="Materials & Resources" minutes={null}>
                      <ul className="list-disc list-outside ml-5 space-y-1.5">
                        {mats.map((m, i) => (
                          <li key={i} className="text-gray-600 text-sm">{m}</li>
                        ))}
                      </ul>
                    </SectionCard>
                  ) : null;
                })()}

                {/* Assessment */}
                {viewing.assessment && (
                  <SectionCard title="Assessment" minutes={null}>
                    <RenderContent text={unescape(viewing.assessment)} />
                  </SectionCard>
                )}

                {/* Homework */}
                {viewing.homework && (
                  <SectionCard title="Homework" minutes={null}>
                    <RenderContent text={unescape(viewing.homework)} />
                  </SectionCard>
                )}

                {/* Differentiation Notes */}
                {viewing.differentiationNotes && (
                  <SectionCard title="Differentiation Notes" minutes={null}>
                    <RenderContent text={unescape(viewing.differentiationNotes)} />
                  </SectionCard>
                )}

                {/* Suggestion / Notes */}
                {suggestion && (
                  <div className="mb-5">
                    <p className="font-bold text-gray-900 text-base mb-2">Suggestion</p>
                    <textarea
                      readOnly
                      value={suggestion}
                      rows={4}
                      className="w-full border border-gray-200 rounded-lg p-3 text-sm text-gray-600 bg-white resize-none focus:outline-none"
                    />
                  </div>
                )}

                {/* Rejection reason */}
                {viewing.status === "rejected" && viewing.reviewerNotes && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg mt-2">
                    <p className="text-xs font-semibold text-red-600 mb-1">REJECTION REASON</p>
                    <p className="text-red-700 text-sm">{viewing.reviewerNotes}</p>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={!!rejectTarget} onOpenChange={o => !o && setRejectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Reject Lesson Plan</DialogTitle></DialogHeader>
          <div className="py-2">
            <Label className="text-xs">Reason for rejection (optional)</Label>
            <Textarea value={rejectNotes} onChange={e => setRejectNotes(e.target.value)} rows={3} placeholder="Provide feedback for the teacher…" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={handleReject}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={o => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete lesson plan?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
