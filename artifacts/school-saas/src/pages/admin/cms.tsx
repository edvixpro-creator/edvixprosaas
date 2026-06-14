import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { RichMarkdownEditor } from "@/components/cms/RichMarkdownEditor";
import {
  FileText, Plus, Search, Globe, Archive, Edit2, Trash2, Eye,
  Megaphone, BookOpen, Star, Layout, Newspaper,
  EyeOff, Calendar, Tag, User, Clock, Filter, Image as ImageIcon,
  Settings, ChevronRight, BarChart2,
  History, Copy, RotateCcw, X, Folder,
  HelpCircle, Navigation, ArrowUp, ArrowDown,
  Download, Upload, AlertCircle, CheckCircle2,
  LayoutList, LayoutGrid, ArrowUpDown, ChevronUp, ChevronDown,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

type CmsType = "post" | "article" | "announcement" | "testimonial" | "page" | "faq" | "nav";
type CmsStatus = "draft" | "published" | "archived" | "scheduled";

interface CmsItem {
  id: string;
  type: CmsType;
  title: string;
  slug: string;
  body: string;
  excerpt: string;
  status: CmsStatus;
  author: string;
  tags: string;
  coverImageUrl: string | null;
  publishedAt: string | null;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  canonicalUrl: string;
  isFeatured: boolean;
  scheduledAt: string | null;
  sortOrder: number;
  viewCount: number;
  categoryId: string | null;
  createdAt: string;
  updatedAt: string;
  snippet?: string;
  snippetQuery?: string;
}

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
}

interface Media {
  id: string;
  title: string;
  url: string;
  mimeType: string | null;
  createdAt: string;
}

interface Revision {
  id: string;
  contentId: string;
  snapshot: string;
  createdAt: string;
  createdBy: string | null;
}

interface NavLink { label: string; url: string; }

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_META: Record<CmsType, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  post:         { label: "Blog Post",    icon: Newspaper,   color: "text-blue-700",   bg: "bg-blue-100" },
  article:      { label: "Help Article", icon: BookOpen,    color: "text-purple-700", bg: "bg-purple-100" },
  announcement: { label: "Announcement", icon: Megaphone,   color: "text-amber-700",  bg: "bg-amber-100" },
  testimonial:  { label: "Testimonial",  icon: Star,        color: "text-pink-700",   bg: "bg-pink-100" },
  page:         { label: "Page",         icon: Layout,      color: "text-green-700",  bg: "bg-green-100" },
  faq:          { label: "FAQ",          icon: HelpCircle,  color: "text-teal-700",   bg: "bg-teal-100" },
  nav:          { label: "Navigation",   icon: Navigation,  color: "text-indigo-700", bg: "bg-indigo-100" },
};

const STATUS_META: Record<CmsStatus, { label: string; color: string }> = {
  draft:     { label: "Draft",     color: "bg-gray-100 text-gray-700" },
  published: { label: "Published", color: "bg-green-100 text-green-700" },
  archived:  { label: "Archived",  color: "bg-yellow-100 text-yellow-700" },
  scheduled: { label: "Scheduled", color: "bg-blue-100 text-blue-700" },
};

const SIDEBAR_SECTIONS = [
  { id: "content",   label: "Content",       icon: FileText },
  { id: "media",     label: "Media Library", icon: ImageIcon },
  { id: "categories", label: "Categories",   icon: Folder },
  { id: "navigation", label: "Navigation",   icon: Navigation },
  { id: "settings",  label: "Settings",      icon: Settings },
] as const;
type SidebarSection = typeof SIDEBAR_SECTIONS[number]["id"];

const EMPTY_FORM = {
  type: "post" as CmsType,
  title: "",
  body: "",
  excerpt: "",
  author: "",
  tags: "",
  coverImageUrl: "",
  metaTitle: "",
  metaDescription: "",
  ogImageUrl: "",
  canonicalUrl: "",
  isFeatured: false,
  scheduledAt: "",
  sortOrder: 0,
  categoryId: "",
  status: "draft" as CmsStatus,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query || !text) return <span>{text}</span>;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, idx)}
      <mark className="bg-yellow-200 text-yellow-900 rounded px-0.5 not-italic font-medium">
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </span>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function StatsRow({ items }: { items: CmsItem[] }) {
  const counts = {
    total: items.length,
    published: items.filter((i) => i.status === "published").length,
    draft: items.filter((i) => i.status === "draft").length,
    archived: items.filter((i) => i.status === "archived").length,
    scheduled: items.filter((i) => i.status === "scheduled").length,
  };
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
      {[
        { label: "Total",     value: counts.total,     icon: FileText,     color: "#1e3a5f" },
        { label: "Published", value: counts.published,  icon: Globe,        color: "#16a34a" },
        { label: "Drafts",    value: counts.draft,      icon: Edit2,        color: "#d97706" },
        { label: "Scheduled", value: counts.scheduled,  icon: Calendar,     color: "#2563eb" },
        { label: "Archived",  value: counts.archived,   icon: Archive,      color: "#6b7280" },
      ].map((s) => (
        <div key={s.label} className="bg-white rounded-xl border shadow-sm p-3 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${s.color}18` }}>
            <s.icon size={15} style={{ color: s.color }} />
          </div>
          <div>
            <p className="text-xl font-bold leading-none">{s.value}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── FAQ Editor ───────────────────────────────────────────────────────────────

function FaqEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  let parsed: { question: string; answer: string } = { question: "", answer: "" };
  try { parsed = JSON.parse(value) || parsed; } catch {}

  function update(field: "question" | "answer", v: string) {
    onChange(JSON.stringify({ ...parsed, [field]: v }));
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>Question <span className="text-red-500">*</span></Label>
        <Input
          placeholder="What is the question?"
          value={parsed.question}
          onChange={(e) => update("question", e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label>Answer <span className="text-red-500">*</span></Label>
        <Textarea
          placeholder="Write the answer here…"
          value={parsed.answer}
          onChange={(e) => update("answer", e.target.value)}
          rows={6}
          className="resize-y"
        />
      </div>
    </div>
  );
}

// ─── Nav Editor ───────────────────────────────────────────────────────────────

function NavLinkEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  let links: NavLink[] = [];
  try { links = JSON.parse(value) || []; } catch {}

  function update(updated: NavLink[]) {
    onChange(JSON.stringify(updated));
  }

  function addLink() {
    update([...links, { label: "", url: "" }]);
  }

  function removeLink(idx: number) {
    update(links.filter((_, i) => i !== idx));
  }

  function setLink(idx: number, field: keyof NavLink, val: string) {
    update(links.map((l, i) => i === idx ? { ...l, [field]: val } : l));
  }

  function moveLink(idx: number, dir: -1 | 1) {
    const next = [...links];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    update(next);
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Define navigation links (label + URL). Use arrows to reorder. Stored as structured JSON.</p>
      <div className="space-y-2">
        {links.map((link, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            {/* Reorder controls */}
            <div className="flex flex-col gap-0 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveLink(idx, -1)}
                className="h-4 w-5 flex items-center justify-center rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-20 disabled:cursor-not-allowed"
                title="Move up"
              >
                <ArrowUp size={10} />
              </button>
              <button
                type="button"
                disabled={idx === links.length - 1}
                onClick={() => moveLink(idx, 1)}
                className="h-4 w-5 flex items-center justify-center rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-20 disabled:cursor-not-allowed"
                title="Move down"
              >
                <ArrowDown size={10} />
              </button>
            </div>
            <Input
              placeholder="Label"
              value={link.label}
              onChange={(e) => setLink(idx, "label", e.target.value)}
              className="flex-1"
            />
            <Input
              placeholder="https://…"
              value={link.url}
              onChange={(e) => setLink(idx, "url", e.target.value)}
              className="flex-1"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-red-400 hover:text-red-600 hover:bg-red-50 shrink-0"
              onClick={() => removeLink(idx)}
            >
              <X size={13} />
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addLink}>
        <Plus size={13} /> Add Link
      </Button>
    </div>
  );
}

// ─── Media Picker Dialog ──────────────────────────────────────────────────────

function MediaPickerDialog({
  open,
  onOpenChange,
  media,
  onPick,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  media: Media[];
  onPick: (url: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon size={16} className="text-[#1e3a5f]" /> Pick from Media Library
          </DialogTitle>
        </DialogHeader>
        {media.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">No media yet. Add some in the Media Library section.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto py-1">
            {media.map((m) => (
              <button
                key={m.id}
                type="button"
                className="group relative rounded-lg overflow-hidden border hover:border-blue-400 transition-colors"
                onClick={() => { onPick(m.url); onOpenChange(false); }}
              >
                <img
                  src={m.url}
                  alt={m.title}
                  className="w-full h-20 object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='80'%3E%3Crect fill='%23f3f4f6' width='100' height='80'/%3E%3Ctext x='50' y='45' text-anchor='middle' fill='%239ca3af' font-size='10'%3EURL%3C/text%3E%3C/svg%3E"; }}
                />
                <p className="text-[10px] text-center p-1 truncate text-muted-foreground">{m.title}</p>
              </button>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Revision Drawer ──────────────────────────────────────────────────────────

function RevisionDrawer({
  open,
  onOpenChange,
  contentId,
  onRestored,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  contentId: string | null;
  onRestored: () => void;
}) {
  const { toast } = useToast();
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => {
    if (open && contentId) {
      setLoading(true);
      fetch(`/api/cms/content/${contentId}/revisions`)
        .then((r) => r.json())
        .then((d) => setRevisions(Array.isArray(d) ? d : []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [open, contentId]);

  async function restore(revisionId: string) {
    if (!contentId) return;
    setRestoring(revisionId);
    try {
      const r = await fetch(`/api/cms/content/${contentId}/revisions/restore/${revisionId}`, { method: "POST" });
      if (!r.ok) throw new Error(await r.text());
      toast({ title: "Revision restored" });
      onRestored();
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Restore failed", description: String(err), variant: "destructive" });
    }
    setRestoring(null);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-80 sm:w-96">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History size={16} /> Version History
          </SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-2 overflow-y-auto max-h-[calc(100vh-120px)]">
          {loading ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
            </div>
          ) : revisions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No revisions yet. Revisions are created when you save changes.</p>
          ) : (
            revisions.map((rev) => {
              let snap: { title?: string; status?: string } = {};
              try { snap = JSON.parse(rev.snapshot); } catch {}
              return (
                <div key={rev.id} className="bg-gray-50 rounded-xl border p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{snap.title || "Untitled"}</p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Clock size={10} /> {timeAgo(rev.createdAt)}
                        {rev.createdBy && <> · {rev.createdBy}</>}
                      </p>
                    </div>
                    {snap.status && (
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${STATUS_META[snap.status as CmsStatus]?.color || ""}`}>
                        {STATUS_META[snap.status as CmsStatus]?.label || snap.status}
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 w-full gap-1 text-xs"
                    disabled={restoring === rev.id}
                    onClick={() => restore(rev.id)}
                  >
                    <RotateCcw size={11} />
                    {restoring === rev.id ? "Restoring…" : "Restore this version"}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Categories Panel ────────────────────────────────────────────────────────

function CategoriesPanel() {
  const { toast } = useToast();
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/cms/categories");
      if (r.ok) setCats(await r.json());
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add() {
    if (!newName.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setAdding(true);
    try {
      const r = await fetch("/api/cms/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() || undefined }),
      });
      if (!r.ok) throw new Error(await r.text());
      setNewName("");
      setNewDesc("");
      toast({ title: "Category created" });
      load();
    } catch (err) {
      toast({ title: "Failed", description: String(err), variant: "destructive" });
    }
    setAdding(false);
  }

  async function del(id: string, name: string) {
    if (!confirm(`Delete category "${name}"?`)) return;
    try {
      await fetch(`/api/cms/categories/${id}`, { method: "DELETE" });
      toast({ title: "Deleted" });
      load();
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Categories</h2>
          <p className="text-sm text-muted-foreground">Organise your content with named categories</p>
        </div>
      </div>

      {/* Add form */}
      <div className="bg-white rounded-xl border p-4 space-y-3">
        <p className="text-sm font-medium">Add Category</p>
        <div className="flex gap-2">
          <Input
            placeholder="Category name…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          />
          <Input
            placeholder="Description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <Button onClick={add} disabled={adding} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white shrink-0">
            <Plus size={14} />
          </Button>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : cats.length === 0 ? (
        <div className="bg-white rounded-xl border py-12 text-center">
          <Folder size={32} className="mx-auto mb-2 text-gray-300" />
          <p className="text-sm text-muted-foreground">No categories yet</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border divide-y overflow-hidden">
          {cats.map((cat) => (
            <div key={cat.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 group">
              <div className="w-7 h-7 rounded-lg bg-[#1e3a5f]/10 flex items-center justify-center shrink-0">
                <Folder size={13} className="text-[#1e3a5f]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{cat.name}</p>
                <p className="text-[11px] text-muted-foreground font-mono">/{cat.slug}</p>
              </div>
              {cat.description && <p className="text-xs text-muted-foreground hidden sm:block">{cat.description}</p>}
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100"
                onClick={() => del(cat.id, cat.name)}
              >
                <Trash2 size={13} />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Media Library Panel ──────────────────────────────────────────────────────

function MediaLibraryPanel() {
  const { toast } = useToast();
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/cms/media");
      if (r.ok) setMedia(await r.json());
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function add() {
    if (!newUrl.trim()) return;
    setAdding(true);
    try {
      const r = await fetch("/api/cms/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), url: newUrl.trim() }),
      });
      if (r.ok) {
        setNewTitle(""); setNewUrl(""); setAddOpen(false);
        toast({ title: "Media added" });
        load();
      }
    } catch {}
    setAdding(false);
  }

  async function del(id: string) {
    if (!confirm("Delete this media item?")) return;
    try {
      await fetch(`/api/cms/media/${id}`, { method: "DELETE" });
      toast({ title: "Deleted" });
      load();
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Media Library</h2>
          <p className="text-sm text-muted-foreground">Manage images and files for your content</p>
        </div>
        <Button onClick={() => setAddOpen(true)} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-2">
          <Plus size={16} /> Add Media
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
          {[1,2,3,4,5].map(i => <Skeleton key={i} className="aspect-square rounded-xl" />)}
        </div>
      ) : media.length === 0 ? (
        <div className="bg-white rounded-xl border py-24 text-center">
          <ImageIcon size={48} className="mx-auto mb-4 text-gray-200" />
          <p className="text-gray-400">Library is empty</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
          {media.map((m) => (
            <div key={m.id} className="group relative bg-white rounded-xl border overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <img
                src={m.url}
                alt={m.title}
                className="w-full aspect-square object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23f3f4f6' width='100' height='100'/%3E%3Ctext x='50' y='55' text-anchor='middle' fill='%239ca3af' font-size='10'%3EInvalid URL%3C/text%3E%3C/svg%3E"; }}
              />
              <div className="p-2">
                <p className="text-xs font-medium truncate">{m.title}</p>
                <p className="text-[10px] text-muted-foreground truncate">{m.url}</p>
              </div>
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-7 w-7 p-0 rounded-full shadow-lg"
                  onClick={() => del(m.id)}
                >
                  <Trash2 size={12} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Media Item</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input placeholder="Descriptive title…" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>URL <span className="text-red-500">*</span></Label>
              <Input placeholder="https://…" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} />
              <p className="text-[10px] text-muted-foreground">Provide a direct link to the image/file.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={add} disabled={adding || !newUrl.trim()} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white">
              {adding ? "Adding…" : "Add to Library"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── CSV Column Mapping Dialog ────────────────────────────────────────────────

const TARGET_FIELDS: { field: string; label: string; required?: boolean }[] = [
  { field: "title",           label: "Title",            required: true },
  { field: "type",            label: "Type" },
  { field: "status",          label: "Status" },
  { field: "body",            label: "Body / Content" },
  { field: "excerpt",         label: "Excerpt" },
  { field: "author",          label: "Author" },
  { field: "tags",            label: "Tags" },
  { field: "id",              label: "ID (for updates)" },
  { field: "categoryId",      label: "Category ID" },
  { field: "coverImageUrl",   label: "Cover Image URL" },
  { field: "metaTitle",       label: "Meta Title" },
  { field: "metaDescription", label: "Meta Description" },
  { field: "ogImageUrl",      label: "OG Image URL" },
  { field: "canonicalUrl",    label: "Canonical URL" },
  { field: "isFeatured",      label: "Is Featured" },
  { field: "sortOrder",       label: "Sort Order" },
];

function normalizeColName(s: string) {
  return s.toLowerCase().replace(/[\s_\-]+/g, "");
}

const FIELD_ALIASES: Record<string, string> = {
  "posttitle":        "title",
  "headline":         "title",
  "name":             "title",
  "content":          "body",
  "text":             "body",
  "bodycontent":      "body",
  "description":      "excerpt",
  "summary":          "excerpt",
  "posttype":         "type",
  "contenttype":      "type",
  "publishstatus":    "status",
  "state":            "status",
  "writtenby":        "author",
  "writer":           "author",
  "keywords":         "tags",
  "categories":       "categoryId",
  "category":         "categoryId",
  "featured":         "isFeatured",
  "isfeatured":       "isFeatured",
  "order":            "sortOrder",
  "sort":             "sortOrder",
  "coverimage":       "coverImageUrl",
  "thumbnail":        "coverImageUrl",
  "image":            "coverImageUrl",
  "coverimageurl":    "coverImageUrl",
  "ogimage":          "ogImageUrl",
  "ogimageurl":       "ogImageUrl",
  "canonical":        "canonicalUrl",
  "canonicalurl":     "canonicalUrl",
  "metatitle":        "metaTitle",
  "seotitle":         "metaTitle",
  "metadescription":  "metaDescription",
  "seodescription":   "metaDescription",
  "categoryid":       "categoryId",
};

function autoDetectMapping(sourceHeaders: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  for (const src of sourceHeaders) {
    const norm = normalizeColName(src);
    let matched = "";
    const exact = TARGET_FIELDS.find(f => normalizeColName(f.field) === norm || normalizeColName(f.label) === norm);
    if (exact && !used.has(exact.field)) {
      matched = exact.field;
    } else if (FIELD_ALIASES[norm] && !used.has(FIELD_ALIASES[norm])) {
      matched = FIELD_ALIASES[norm];
    }
    if (matched) {
      mapping[src] = matched;
      used.add(matched);
    } else {
      mapping[src] = "skip";
    }
  }
  return mapping;
}

function CsvColumnMappingDialog({
  open,
  sourceHeaders,
  mapping,
  onMappingChange,
  onProceed,
  onCancel,
}: {
  open: boolean;
  sourceHeaders: string[];
  mapping: Record<string, string>;
  onMappingChange: (m: Record<string, string>) => void;
  onProceed: () => void;
  onCancel: () => void;
}) {
  const usedTargets = Object.values(mapping).filter(v => v !== "skip");
  const titleMapped = Object.values(mapping).includes("title");

  function setField(src: string, val: string) {
    onMappingChange({ ...mapping, [src]: val });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCancel(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload size={16} className="text-[#1e3a5f]" /> Map CSV Columns
          </DialogTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Your file has {sourceHeaders.length} column{sourceHeaders.length !== 1 ? "s" : ""}. Match each one to an import field, or mark it as <span className="font-medium">Skip</span> to ignore it.
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-1 space-y-2 py-1">
          {/* Header row */}
          <div className="grid grid-cols-2 gap-2 px-1 pb-1 border-b">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">CSV Column (from file)</p>
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Map to field</p>
          </div>

          {sourceHeaders.map((src) => {
            const val = mapping[src] ?? "skip";
            return (
              <div key={src} className="grid grid-cols-2 gap-2 items-center">
                <div className="bg-gray-50 border rounded-lg px-3 py-2 min-w-0">
                  <p className="text-xs font-mono truncate text-gray-700" title={src}>{src}</p>
                </div>
                <Select value={val} onValueChange={(v) => setField(src, v)}>
                  <SelectTrigger className={`h-9 text-xs ${val === "skip" ? "text-muted-foreground" : "text-foreground font-medium"}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skip" className="text-muted-foreground text-xs">— Skip this column —</SelectItem>
                    {TARGET_FIELDS.map((f) => {
                      const alreadyUsed = usedTargets.filter(v => v === f.field).length > 1
                        || (usedTargets.includes(f.field) && mapping[src] !== f.field);
                      return (
                        <SelectItem
                          key={f.field}
                          value={f.field}
                          disabled={alreadyUsed}
                          className="text-xs"
                        >
                          {f.label}{f.required ? " *" : ""}{alreadyUsed ? " (already mapped)" : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </div>

        {!titleMapped && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700 mt-1">
            <AlertCircle size={13} className="shrink-0 mt-0.5 text-amber-500" />
            <span><span className="font-semibold">Title</span> is required — map at least one column to Title to proceed.</span>
          </div>
        )}

        <DialogFooter className="gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button
            size="sm"
            className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1.5"
            disabled={!titleMapped}
            onClick={onProceed}
          >
            <Upload size={13} /> Proceed with Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function AdminCmsPage() {
  const { toast } = useToast();
  const { data: me } = useGetMe();
  const [section, setSection] = useState<SidebarSection>("content");

  // Filter / Search
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"updated" | "views" | "order" | "title">("updated");

  // Items State
  const [items, setItems] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Revision / History
  const [revDrawerOpen, setRevDrawerOpen] = useState(false);
  const [revContentId, setRevContentId] = useState<string | null>(null);

  // Media Picker Dialog (inside form)
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [mediaPickerTarget, setMediaPickerTarget] = useState<string | null>(null);

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Import / Export
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [duplicateStrategy, setDuplicateStrategy] = useState<"overwrite" | "skip" | "always-create">("overwrite");
  // Upload phase (0-100) before SSE kicks in; null when not uploading
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [importProgress, setImportProgress] = useState<{
    current: number;
    total: number;
    created: number;
    updated: number;
    errors: { row: number; message: string }[];
  } | null>(null);
  const [importResult, setImportResult] = useState<{
    created: number;
    updatedById: number;
    updatedBySlug: number;
    skipped: number;
    errors: { row: number; message: string }[];
  } | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const importedCsvRef = useRef<{ headers: string[]; rows: string[][] } | null>(null);

  // Column-mapping dialog
  const [csvMappingOpen, setCsvMappingOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState("");
  const [csvSourceHeaders, setCsvSourceHeaders] = useState<string[]>([]);
  const [csvColumnMapping, setCsvColumnMapping] = useState<Record<string, string>>({});

  // Categories
  const [categories, setCategories] = useState<Category[]>([]);

  // Media (shared for picker)
  const [media, setMedia] = useState<Media[]>([]);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (categoryFilter !== "all") params.set("categoryId", categoryFilter);
      if (search.trim()) params.set("q", search.trim());
      if (sortMode === "views") params.set("sort", "views");
      if (sortMode === "order") params.set("sort", "sort_order");
      if (sortMode === "title") params.set("sort", "title");
      const r = await fetch(`/api/cms/content?${params}`);
      if (r.ok) setItems(await r.json());
    } catch {}
    setLoading(false);
  }, [typeFilter, statusFilter, categoryFilter, search, sortMode]);

  const fetchCats = useCallback(async () => {
    try {
      const r = await fetch("/api/cms/categories");
      if (r.ok) setCategories(await r.json());
    } catch {}
  }, []);

  const fetchMedia = useCallback(async () => {
    try {
      const r = await fetch("/api/cms/media");
      if (r.ok) setMedia(await r.json());
    } catch {}
  }, []);

  useEffect(() => {
    if (section === "content") fetchItems();
    if (section === "categories") fetchCats();
    if (section === "media") fetchMedia();
  }, [section, fetchItems, fetchCats, fetchMedia]);

  // Bulk Actions
  async function handleBulkAction(action: "publish" | "archive" | "delete") {
    if (selectedIds.size === 0) return;
    if (action === "delete" && !confirm(`Delete ${selectedIds.size} items?`)) return;
    setActionLoading(action);
    try {
      const r = await fetch(`/api/cms/content/bulk/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (r.ok) {
        toast({ title: `Bulk ${action} successful` });
        setSelectedIds(new Set());
        fetchItems();
      }
    } catch {}
    setActionLoading(null);
  }

  // Export content
  async function handleExport() {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const r = await fetch(`/api/cms/content/export?${params}`);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cms-export-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: "Export failed", description: String(err), variant: "destructive" });
    }
    setExporting(false);
  }

  async function handleDownloadTemplate() {
    try {
      const r = await fetch("/api/cms/content/import-template");
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cms-import-template.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Template downloaded" });
    } catch (err) {
      toast({ title: "Download failed", description: String(err), variant: "destructive" });
    }
  }

  // ── Failed-rows CSV download ────────────────────────────────────────────────
  function downloadFailedRows() {
    const cached = importedCsvRef.current;
    const result = importResult;
    if (!cached || !result || result.errors.length === 0) return;

    const { headers, rows } = cached;

    const csvEscape = (v: string) => {
      if (v.includes(",") || v.includes('"') || v.includes("\n")) {
        return `"${v.replace(/"/g, '""')}"`;
      }
      return v;
    };

    const outHeaders = [...headers, "error"];
    const lines: string[] = [outHeaders.map(csvEscape).join(",")];

    result.errors.forEach(({ row, message }) => {
      const dataRowIndex = row - 2; // row number is 1-indexed accounting for header
      const rowData = rows[dataRowIndex] ?? [];
      // Pad to header length in case row is short
      const padded = Array.from({ length: headers.length }, (_, i) => rowData[i] ?? "");
      lines.push([...padded.map(csvEscape), csvEscape(message)].join(","));
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cms-import-failed-rows.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ── Import ─────────────────────────────────────────────────────────────────
  // Minimal client-side CSV header parser (first row only)
  function parseFirstCsvRow(text: string): string[] {
    const cols: string[] = [];
    let col = "";
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { col += '"'; i++; } else { inQ = false; } }
        else { col += ch; }
      } else {
        if (ch === '"') { inQ = true; }
        else if (ch === ",") { cols.push(col); col = ""; }
        else if (ch === "\n" || ch === "\r") break;
        else { col += ch; }
      }
    }
    cols.push(col);
    return cols.map(c => c.trim()).filter((_, i, arr) => i === 0 || arr[i] !== "" || i < arr.length - 1);
  }

  // RFC4180-compliant full CSV parser — handles multiline quoted cells, CRLF, doubled-quote escapes.
  // Returns an array of rows, each row being an array of cell strings (no trimming of data).
  function parseFullCsv(text: string): string[][] {
    const rows: string[][] = [];
    let cell = "";
    let row: string[] = [];
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else { inQuotes = false; }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell); cell = "";
        } else if (ch === "\n" || ch === "\r") {
          if (ch === "\r" && text[i + 1] === "\n") i++;
          row.push(cell); cell = "";
          rows.push(row); row = [];
        } else {
          cell += ch;
        }
      }
    }
    // Flush last cell/row
    row.push(cell);
    if (row.some((c) => c !== "")) rows.push(row);
    return rows;
  }

  // Escape a single CSV cell value (RFC4180)
  function csvEscapeCell(val: string): string {
    if (val.includes('"') || val.includes(",") || val.includes("\n") || val.includes("\r")) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  }

  // Build a transformed CSV using the user's column mapping.
  // Uses a full RFC4180 parser so multiline quoted cells (e.g. body content) are preserved exactly.
  function applyColumnMapping(rawCsv: string, mapping: Record<string, string>): string {
    const allRows = parseFullCsv(rawCsv);
    if (allRows.length < 2) return rawCsv;

    // Header row — trim header names only (not data) for matching
    const origHeaders = allRows[0].map(h => h.trim());

    // Build ordered list of (targetField, srcColIndex) for non-skipped columns
    const mappedCols: { field: string; srcIdx: number }[] = [];
    origHeaders.forEach((h, idx) => {
      const target = mapping[h];
      if (target && target !== "skip") {
        mappedCols.push({ field: target, srcIdx: idx });
      }
    });

    if (mappedCols.length === 0) return rawCsv;

    const outputRows: string[] = [];
    // New header row with target field names
    outputRows.push(mappedCols.map(c => csvEscapeCell(c.field)).join(","));

    // Data rows — preserve cell values exactly, no trimming
    for (let r = 1; r < allRows.length; r++) {
      const cells = allRows[r];
      outputRows.push(mappedCols.map(c => csvEscapeCell(cells[c.srcIdx] ?? "")).join(","));
    }

    return outputRows.join("\n");
  }

  // Core SSE import runner — called after column mapping is confirmed.
  // Sends the transformed CSV as multipart/form-data via XHR to avoid main-thread freeze on large files,
  // and streams SSE progress events from xhr.responseText without a second request.
  async function runCsvImport(transformedCsv: string) {
    setImporting(true);
    setUploadPct(0);
    setImportProgress(null);
    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `/api/cms/content/import?duplicateStrategy=${duplicateStrategy}`);

        // ── Upload phase ────────────────────────────────────────────────────
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setUploadPct(Math.round((e.loaded / e.total) * 100));
        };
        xhr.upload.onload = () => setUploadPct(100);

        // ── SSE streaming phase (response) ──────────────────────────────────
        let processedLength = 0;
        let sseBuffer = "";

        const parseEvents = (chunk: string) => {
          sseBuffer += chunk;
          const parts = sseBuffer.split("\n\n");
          sseBuffer = parts.pop() ?? "";
          for (const part of parts) {
            const lines2 = part.split("\n");
            let event = "message";
            let dataStr = "";
            for (const line of lines2) {
              if (line.startsWith("event: ")) event = line.slice(7).trim();
              else if (line.startsWith("data: ")) dataStr = line.slice(6);
            }
            if (!dataStr) continue;
            try {
              const payload = JSON.parse(dataStr);
              if (event === "start") {
                setUploadPct(null);
                setImportProgress({ current: 0, total: payload.total, created: 0, updated: 0, errors: [] });
              } else if (event === "progress") {
                setImportProgress({ current: payload.current, total: payload.total, created: payload.created, updated: payload.updated, errors: payload.errors });
              } else if (event === "done") {
                setImportProgress(null);
                setImportResult({ created: payload.created, updatedById: payload.updatedById ?? 0, updatedBySlug: payload.updatedBySlug ?? 0, skipped: payload.skipped ?? 0, errors: payload.errors });
                fetchItems();
                resolve();
              } else if (event === "cancelled") {
                setImportProgress(null);
                toast({
                  title: "Import cancelled",
                  description: `Stopped after ${payload.current} of ${payload.total} rows — ${payload.created} created, ${payload.updated} updated.`,
                });
                fetchItems();
                resolve();
              } else if (event === "error") {
                setImportProgress(null);
                setUploadPct(null);
                toast({ title: "Import failed", description: payload.message || "Unknown error", variant: "destructive" });
                reject(new Error(payload.message));
              }
            } catch { /* ignore malformed events */ }
          }
        xhr.onprogress = () => {
          const chunk = xhr.responseText.substring(processedLength);
          processedLength = xhr.responseText.length;
          parseEvents(chunk);
        };

        xhr.onload = () => {
          const chunk = xhr.responseText.substring(processedLength);
          if (chunk) parseEvents(chunk);
          if (sseBuffer.trim()) parseEvents("\n\n");
          if (xhr.status >= 400) {
            try {
              const data = JSON.parse(xhr.responseText);
              toast({ title: "Import failed", description: data.error || "Unknown error", variant: "destructive" });
            } catch {
              toast({ title: "Import failed", description: `Server returned ${xhr.status}`, variant: "destructive" });
            }
            setUploadPct(null);
            reject(new Error("Upload failed"));
          } else {
            resolve();
          }
        };

        xhr.onerror = () => {
          setUploadPct(null);
          toast({ title: "Upload failed", description: "Network error", variant: "destructive" });
          reject(new Error("Network error"));
        };

        xhr.onabort = () => {
          setImportProgress(null);
          setUploadPct(null);
          resolve();
        };

        // Convert the transformed CSV string to a Blob for FormData upload
        const blob = new Blob([transformedCsv], { type: "text/csv" });
        const fd = new FormData();
        fd.append("file", blob, "import.csv");
        xhr.send(fd);
      });
    } catch {
      // already toasted
    } finally {
      setImporting(false);
      setUploadPct(null);
    }
    setImporting(false);
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const text = await file.text();
      const allRows = parseFullCsv(text);
      if (allRows.length >= 2) {
        importedCsvRef.current = { headers: allRows[0], rows: allRows.slice(1) };
      }
      const headers = parseFirstCsvRow(text.split(/\r?\n/)[0] ?? "");
      if (headers.length === 0) {
        toast({ title: "Import failed", description: "Could not detect any columns in the CSV.", variant: "destructive" });
        return;
      }
      setCsvRawText(text);
      setCsvSourceHeaders(headers);
      setCsvColumnMapping(autoDetectMapping(headers));
      setCsvMappingOpen(true);
    } catch (err) {
      toast({ title: "Import failed", description: String(err), variant: "destructive" });
    }
  }

  function handleMappingProceed() {
    setCsvMappingOpen(false);
    const transformed = applyColumnMapping(csvRawText, csvColumnMapping);
    runCsvImport(transformed);
  }

  // Single Item CRUD
  function openNew() {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setFormOpen(true);
  }

  // ─── Content Section ───────────────────────────────────────────────────────
  const ContentSection = (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {section === "navigation" ? "Navigation Content" : "All Content"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {section === "navigation"
              ? "Manage header/footer navigation link sets"
              : "Blog posts, articles, announcements, testimonials, pages, FAQs"}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={importFileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-sm"
            onClick={handleDownloadTemplate}
            title="Download a blank CSV template with all supported columns and an example row"
          >
            <Download size={13} />
            Download Template
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-sm"
            onClick={() => setImportDialogOpen(true)}
            disabled={importing}
          >
            <Upload size={13} />
            {importing ? "Importing…" : "Import CSV"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-sm"
            onClick={handleExport}
            disabled={exporting}
            title="Export current filter selection as CSV"
          >
            <Download size={13} />
            {exporting ? "Exporting…" : "Export CSV"}
          </Button>
          <Button onClick={openNew} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1.5 h-8 text-sm">
            <Plus size={14} /> New Content
          </Button>
        </div>
      </div>
    </div>
  );

  async function openEdit(item: CmsItem) {
    setEditingId(item.id);
    setFormData({
      type: item.type,
      title: item.title,
      body: item.body,
      excerpt: item.excerpt,
      author: item.author,
      tags: item.tags,
      coverImageUrl: item.coverImageUrl || "",
      metaTitle: item.metaTitle,
      metaDescription: item.metaDescription,
      ogImageUrl: item.ogImageUrl,
      canonicalUrl: item.canonicalUrl,
      isFeatured: item.isFeatured,
      scheduledAt: item.scheduledAt || "",
      sortOrder: item.sortOrder,
      categoryId: item.categoryId || "",
      status: item.status,
    });
    setFormOpen(true);
  }

  async function handleSave() {
    if (!formData.title.trim()) { toast({ title: "Title is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const url = editingId ? `/api/cms/content/${editingId}` : "/api/cms/content";
      const method = editingId ? "PATCH" : "POST";
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (r.ok) {
        toast({ title: editingId ? "Changes saved" : "Content created" });
        setFormOpen(false);
        fetchItems();
      } else {
        throw new Error(await r.text());
      }
    } catch (err) {
      toast({ title: "Save failed", description: String(err), variant: "destructive" });
    }
    setSaving(false);
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return;
    try {
      const r = await fetch(`/api/cms/content/${id}`, { method: "DELETE" });
      if (r.ok) {
        toast({ title: "Deleted" });
        fetchItems();
      }
    } catch {}
  }

  function handleImagePick(url: string) {
    if (!mediaPickerTarget) return;
    setFormData((prev) => ({ ...prev, [mediaPickerTarget]: url }));
    setMediaPickerTarget(null);
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col sm:flex-row">
      {/* Sidebar */}
      <aside className="w-full sm:w-64 bg-white border-b sm:border-b-0 sm:border-r shrink-0 flex flex-col">
        <div className="p-6 border-b flex items-center gap-3">
          <div className="w-9 h-9 bg-[#1e3a5f] rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-900/10">
            <Layout size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#1e3a5f] leading-none">CMS</h1>
            <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider font-semibold">Content Engine</p>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {SIDEBAR_SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                section === s.id ? "bg-[#1e3a5f] text-white shadow-md shadow-blue-900/10" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <s.icon size={18} className={section === s.id ? "text-white" : "text-gray-400"} />
              {s.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t bg-gray-50/50">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs">
              {me?.name?.slice(0, 1) || "A"}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{me?.name || "Admin User"}</p>
              <p className="text-[10px] text-muted-foreground truncate">Platform Owner</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-8">
        {section === "content" && (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Header / Stats */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold tracking-tight text-[#1e3a5f]">Content Management</h2>
                <p className="text-sm text-muted-foreground">Draft, schedule and publish your platform content</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExport}
                  disabled={exporting}
                  className="gap-2 rounded-xl h-10 px-4 border-gray-200"
                >
                  <Download size={16} /> Export CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 rounded-xl h-10 px-4 border-gray-200"
                  onClick={() => setImportDialogOpen(true)}
                  disabled={importing}
                >
                  <Upload size={16} />
                  {importing ? "Importing…" : "Import CSV"}
                </Button>
                <Button
                  onClick={openNew}
                  className="gap-2 rounded-xl h-10 px-4 bg-[#1e3a5f] hover:bg-[#162d4a] text-white shadow-lg shadow-blue-900/10"
                >
                  <Plus size={18} /> New Content
                </Button>
              </div>
            </div>

            <StatsRow items={items} />

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl border shadow-sm p-3 flex flex-col lg:flex-row gap-3">
              <div className="flex-1 relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
                <Input
                  placeholder="Search by title, body, or tags…"
                  className="pl-10 h-10 bg-gray-50 border-none rounded-xl focus-visible:ring-1 focus-visible:ring-blue-500/30"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-[130px] h-10 rounded-xl bg-gray-50 border-none">
                    <div className="flex items-center gap-2"><Filter size={14} className="text-gray-400" /><SelectValue placeholder="Type" /></div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-xl">
                    <SelectItem value="all">All Types</SelectItem>
                    {Object.entries(TYPE_META).map(([id, m]) => <SelectItem key={id} value={id}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[130px] h-10 rounded-xl bg-gray-50 border-none">
                    <div className="flex items-center gap-2"><Circle size={8} className="text-gray-400 fill-current" /><SelectValue placeholder="Status" /></div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-xl">
                    <SelectItem value="all">All Status</SelectItem>
                    {Object.entries(STATUS_META).map(([id, m]) => <SelectItem key={id} value={id}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[140px] h-10 rounded-xl bg-gray-50 border-none">
                    <div className="flex items-center gap-2"><Folder size={14} className="text-gray-400" /><SelectValue placeholder="Category" /></div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-xl">
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>

                <div className="w-px h-6 bg-gray-100 mx-1 hidden lg:block" />

                <Select value={sortMode} onValueChange={(v: any) => setSortMode(v)}>
                  <SelectTrigger className="w-[140px] h-10 rounded-xl bg-gray-50 border-none">
                    <div className="flex items-center gap-2"><BarChart2 size={14} className="text-gray-400" /><SelectValue placeholder="Sort" /></div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-xl">
                    <SelectItem value="updated">Recently Updated</SelectItem>
                    <SelectItem value="views">Most Viewed</SelectItem>
                    <SelectItem value="order">Manual Order</SelectItem>
                    <SelectItem value="title">Alphabetical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Content List */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-48 rounded-2xl border" />)}
              </div>
            ) : items.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed py-24 text-center">
                <FileText size={48} className="mx-auto mb-4 text-gray-200" />
                <h3 className="text-lg font-semibold text-gray-900">No content found</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-xs mx-auto">Adjust your filters or create a new content item to get started.</p>
                <Button onClick={openNew} variant="outline" className="mt-6 rounded-xl">Create your first post</Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((item) => {
                  const meta = TYPE_META[item.type];
                  return (
                    <div
                      key={item.id}
                      className={`group relative bg-white rounded-2xl border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col ${
                        selectedIds.has(item.id) ? "ring-2 ring-blue-500" : ""
                      }`}
                    >
                      {/* Image / Icon Header */}
                      <div className="relative h-40 bg-gray-100 overflow-hidden shrink-0">
                        {item.coverImageUrl ? (
                          <img src={item.coverImageUrl} alt={item.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className={`w-full h-full flex items-center justify-center ${meta.bg}`}>
                            <meta.icon size={48} className={`opacity-20 ${meta.color}`} />
                          </div>
                        )}
                        <div className="absolute top-3 left-3 flex gap-2">
                          <Badge className={`rounded-lg border-none ${meta.bg} ${meta.color}`}>{meta.label}</Badge>
                          <Badge className={`rounded-lg border-none ${STATUS_META[item.status].color}`}>{STATUS_META[item.status].label}</Badge>
                        </div>
                        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Checkbox
                            checked={selectedIds.has(item.id)}
                            onCheckedChange={(v) => {
                              const next = new Set(selectedIds);
                              if (v) next.add(item.id); else next.delete(item.id);
                              setSelectedIds(next);
                            }}
                            className="bg-white/90 data-[state=checked]:bg-blue-500 border-none shadow-lg"
                          />
                        </div>
                        {item.isFeatured && (
                          <div className="absolute bottom-3 left-3 bg-pink-500 text-white p-1 rounded-lg shadow-lg">
                            <Star size={14} fill="currentColor" />
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="p-4 flex-1 flex flex-col min-w-0">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-[#1e3a5f] leading-snug group-hover:text-blue-600 transition-colors line-clamp-2 min-h-[3rem]">
                            <HighlightText text={item.title} query={search} />
                          </h3>
                          {item.snippet ? (
                            <p className="text-xs text-muted-foreground mt-2 line-clamp-3 italic bg-gray-50 p-2 rounded-lg border border-gray-100">
                              <HighlightText text={item.snippet} query={search} />
                            </p>
                          ) : item.excerpt ? (
                            <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{item.excerpt}</p>
                          ) : null}
                        </div>

                        {/* Footer info */}
                        <div className="mt-4 pt-4 border-t flex items-center justify-between">
                          <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                            <div className="flex items-center gap-1.5"><Clock size={12} /> {timeAgo(item.updatedAt)}</div>
                            <div className="flex items-center gap-1.5"><Eye size={12} /> {item.viewCount}</div>
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg hover:bg-gray-100"
                              onClick={() => { setRevContentId(item.id); setRevDrawerOpen(true); }}
                              title="Version History"
                            >
                              <History size={14} className="text-gray-500" />
                            </Button>
                            <Button
                              variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg hover:bg-gray-100"
                              onClick={() => openEdit(item)}
                              title="Edit"
                            >
                              <Edit2 size={14} className="text-gray-500" />
                            </Button>
                            <Button
                              variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg hover:bg-red-50 hover:text-red-600"
                              onClick={() => handleDelete(item.id, item.title)}
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Import UI area */}
            <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-[#1e3a5f]">Bulk Actions & Tools</h3>
                  <p className="text-sm text-muted-foreground">Manage your content database via CSV or template</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    className="gap-2 rounded-xl border-gray-200"
                    onClick={handleDownloadTemplate}
                  >
                    <Download size={16} /> Template
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-2 rounded-xl border-gray-200"
                    onClick={() => importFileRef.current?.click()}
                    disabled={importing}
                  >
                    {importing ? <Spinner size={16} /> : <Upload size={16} />}
                    Import CSV
                  </Button>
                  <input
                    type="file"
                    ref={importFileRef}
                    className="hidden"
                    accept=".csv"
                    onChange={handleImportFile}
                  />
                </div>
              </div>

              {selectedIds.size > 0 && (
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-center justify-between animate-in fade-in slide-in-from-bottom-1">
                  <p className="text-sm font-medium text-blue-700">
                    <span className="font-bold">{selectedIds.size}</span> item{selectedIds.size !== 1 ? "s" : ""} selected
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm" variant="ghost" className="text-blue-700 hover:bg-blue-100 h-8 rounded-lg"
                      onClick={() => setSelectedIds(new Set())}
                    >
                      Deselect All
                    </Button>
                    <div className="w-px h-4 bg-blue-200 mx-1" />
                    <Button
                      size="sm" className="bg-white text-[#1e3a5f] hover:bg-blue-100 h-8 rounded-lg shadow-sm border border-blue-100"
                      disabled={actionLoading !== null}
                      onClick={() => handleBulkAction("publish")}
                    >
                      {actionLoading === "publish" ? "…" : "Publish"}
                    </Button>
                    <Button
                      size="sm" className="bg-white text-[#1e3a5f] hover:bg-blue-100 h-8 rounded-lg shadow-sm border border-blue-100"
                      disabled={actionLoading !== null}
                      onClick={() => handleBulkAction("archive")}
                    >
                      {actionLoading === "archive" ? "…" : "Archive"}
                    </Button>
                    <Button
                      size="sm" className="bg-red-500 text-white hover:bg-red-600 h-8 rounded-lg shadow-sm border-none"
                      disabled={actionLoading !== null}
                      onClick={() => handleBulkAction("delete")}
                    >
                      {actionLoading === "delete" ? "…" : "Delete"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {section === "categories" && <CategoriesPanel />}
        {section === "media" && <MediaLibraryPanel />}
        {section === "navigation" && (
          <div className="max-w-3xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Navigation Builder</h2>
                <p className="text-sm text-muted-foreground">Manage your menus as structured content items of type "nav"</p>
              </div>
              <Button
                className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white"
                onClick={() => {
                  setEditingId(null);
                  setFormData({ ...EMPTY_FORM, type: "nav" });
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> Create New Menu
              </Button>
            </div>
            {/* Show only 'nav' items in a simplified list */}
            {loading ? <Skeleton className="h-32 rounded-xl" /> : (
              <div className="bg-white rounded-xl border divide-y overflow-hidden">
                {items.filter(i => i.type === "nav").map(item => (
                  <div key={item.id} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-700 shrink-0">
                        <Navigation size={14} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-[10px] text-muted-foreground uppercase font-semibold">Slug: {item.slug}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-8 rounded-lg">Edit Menu</Button>
                  </div>
                ))}
                {items.filter(i => i.type === "nav").length === 0 && (
                  <div className="py-12 text-center text-muted-foreground text-sm">No navigation menus created yet.</div>
                )}
              </div>
            )}
          </div>
        )}
        {section === "settings" && (
          <div className="max-w-2xl bg-white rounded-xl border p-8 shadow-sm space-y-8">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">CMS Engine Settings</h2>
              <p className="text-sm text-muted-foreground">Configure global defaults and editor preferences</p>
            </div>

            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Automatic Backups</p>
                  <p className="text-[11px] text-muted-foreground">Automatically create snapshots when saving content</p>
                </div>
                <Switch checked disabled />
              </div>
              <div className="flex items-center justify-between pb-4 border-b">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Enhanced Caching</p>
                  <p className="text-[11px] text-muted-foreground">Optimize delivery of public content via global CDN</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Markdown Live Preview</p>
                  <p className="text-[11px] text-muted-foreground">See rendered output in real-time as you type</p>
                </div>
                <Switch defaultChecked />
              </div>
            </div>

            <div className="pt-4">
              <Button variant="outline" className="w-full text-red-500 hover:text-red-600 hover:bg-red-50 border-red-100">Reset CMS Engine Defaults</Button>
            </div>
          </div>
        )}
      </main>

      {/* Item Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl border-none shadow-2xl">
          <div className="bg-[#1e3a5f] text-white p-6 shrink-0 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                <Edit2 size={20} />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold">{editingId ? "Edit Content" : "Create New Content"}</DialogTitle>
                <p className="text-blue-200 text-xs mt-0.5 font-medium">Drafting for your audience</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setFormOpen(false)} className="text-white hover:bg-white/10 h-9 px-3">Discard</Button>
              <Button onClick={handleSave} disabled={saving} className="bg-white text-[#1e3a5f] hover:bg-blue-50 h-9 px-6 font-bold shadow-lg shadow-white/5">
                {saving ? "Saving…" : (editingId ? "Save Changes" : "Create Item")}
              </Button>
            </div>
          </div>

          <div className="flex-1 flex overflow-hidden bg-[#f8fafc]">
            {/* Left Col: Main Body */}
            <div className="flex-1 overflow-y-auto p-6 lg:p-10 border-r custom-scrollbar">
              <div className="max-w-3xl mx-auto space-y-8">
                {/* Type Selection */}
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 p-1 bg-gray-100 rounded-xl">
                  {Object.entries(TYPE_META).map(([id, m]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFormData({ ...formData, type: id as any })}
                      className={`flex flex-col items-center justify-center py-2.5 rounded-lg transition-all ${
                        formData.type === id ? "bg-white shadow-sm text-[#1e3a5f]" : "text-gray-500 hover:bg-white/50"
                      }`}
                    >
                      <m.icon size={18} className={formData.type === id ? m.color : "text-gray-400"} />
                      <span className="text-[9px] font-bold mt-1 uppercase tracking-tight">{m.label.split(" ")[0]}</span>
                    </button>
                  ))}
                </div>

                {/* Primary Fields */}
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Title <span className="text-red-500">*</span></Label>
                    <Input
                      placeholder="Enter a compelling title…"
                      className="text-lg font-bold h-12 border-none shadow-sm focus-visible:ring-1 focus-visible:ring-[#1e3a5f]/20 rounded-xl px-4"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>

                  {formData.type === "faq" ? (
                    <FaqEditor value={formData.body} onChange={(v) => setFormData({ ...formData, body: v })} />
                  ) : formData.type === "nav" ? (
                    <NavLinkEditor value={formData.body} onChange={(v) => setFormData({ ...formData, body: v })} />
                  ) : (
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Main Content</Label>
                      <div className="bg-white rounded-2xl shadow-sm border overflow-hidden min-h-[400px] flex flex-col">
                        <RichMarkdownEditor
                          content={formData.body}
                          onChange={(v) => setFormData({ ...formData, body: v })}
                          placeholder="Tell your story using markdown…"
                        />
                      </div>
                    </div>
                  )}

                  {formData.type !== "faq" && formData.type !== "nav" && (
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Excerpt / Summary</Label>
                      <Textarea
                        placeholder="Write a brief summary for previews…"
                        className="resize-none h-24 border-none shadow-sm focus-visible:ring-1 focus-visible:ring-[#1e3a5f]/20 rounded-xl p-4 bg-white"
                        value={formData.excerpt}
                        onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Col: Settings */}
            <aside className="w-80 bg-white border-l overflow-y-auto p-6 shrink-0 custom-scrollbar">
              <div className="space-y-8">
                {/* Publishing Info */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Category</Label>
                    <Select value={formData.categoryId} onValueChange={(v) => setFormData({ ...formData, categoryId: v })}>
                      <SelectTrigger className="h-10 rounded-xl bg-gray-50 border-none">
                        <SelectValue placeholder="Select Category" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-none shadow-xl">
                        <SelectItem value="none">None</SelectItem>
                        {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Author</Label>
                    <Input
                      placeholder="Writer's name…"
                      className="h-10 rounded-xl bg-gray-50 border-none"
                      value={formData.author}
                      onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Tags</Label>
                    <Input
                      placeholder="Separate with commas…"
                      className="h-10 rounded-xl bg-gray-50 border-none"
                      value={formData.tags}
                      onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    />
                  </div>

                  <div className="flex items-center justify-between py-2 px-1">
                    <div className="space-y-0.5">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Featured</Label>
                      <p className="text-[10px] text-muted-foreground italic">Highlight on landing page</p>
                    </div>
                    <Switch
                      checked={formData.isFeatured}
                      onCheckedChange={(v) => setFormData({ ...formData, isFeatured: v })}
                    />
                  </div>
                </div>

                {/* Media */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Cover Image URL</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://…"
                        className="h-10 rounded-xl bg-gray-50 border-none flex-1 text-xs"
                        value={formData.coverImageUrl}
                        onChange={(e) => setFormData({ ...formData, coverImageUrl: e.target.value })}
                      />
                      <Button
                        type="button" variant="outline" size="sm" className="h-10 w-10 p-0 rounded-xl shrink-0"
                        onClick={() => { setMediaPickerTarget("coverImageUrl"); setMediaPickerOpen(true); }}
                      >
                        <ImageIcon size={16} />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* SEO */}
                <div className="space-y-4 pt-4 border-t">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">SEO & Meta Tags</p>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold">Meta Title</Label>
                    <Input
                      className="h-9 rounded-xl bg-gray-50 border-none text-xs"
                      value={formData.metaTitle}
                      onChange={(e) => setFormData({ ...formData, metaTitle: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold">Meta Description</Label>
                    <Textarea
                      className="h-20 rounded-xl bg-gray-50 border-none text-xs resize-none p-3"
                      value={formData.metaDescription}
                      onChange={(e) => setFormData({ ...formData, metaDescription: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </DialogContent>
      </Dialog>

      {/* Media Picker */}
      <MediaPickerDialog
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        media={media}
        onPick={handleImagePick}
      />

      {/* Revision Drawer */}
      <RevisionDrawer
        open={revDrawerOpen}
        onOpenChange={setRevDrawerOpen}
        contentId={revContentId}
        onRestored={fetchItems}
      />

      {/* Pre-import Options Dialog — user picks duplicate strategy, then triggers file picker */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload size={16} className="text-[#1e3a5f]" /> Import CSV
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">When a title already exists</Label>
              <div className="space-y-2">
                {([
                  { value: "overwrite", label: "Overwrite (update matched by slug)", desc: "Updates the existing item with the same title slug." },
                  { value: "skip", label: "Skip duplicates", desc: "Leaves existing items untouched; only inserts truly new ones." },
                  { value: "always-create", label: "Always create", desc: "Inserts every row as a new item, even if a duplicate exists." },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDuplicateStrategy(opt.value)}
                    className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors ${duplicateStrategy === opt.value ? "border-[#1e3a5f] bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
                  >
                    <p className={`text-sm font-medium ${duplicateStrategy === opt.value ? "text-[#1e3a5f]" : "text-gray-800"}`}>{opt.label}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportDialogOpen(false)}>Cancel</Button>
            <Button size="sm" className="gap-1.5" onClick={() => { setImportDialogOpen(false); importFileRef.current?.click(); }}>
              <Upload size={13} /> Choose File &amp; Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Column Mapping Dialog — shown after file is chosen, before upload begins */}
      <CsvColumnMappingDialog
        open={csvMappingOpen}
        sourceHeaders={csvSourceHeaders}
        mapping={csvColumnMapping}
        onMappingChange={setCsvColumnMapping}
        onProceed={handleMappingProceed}
        onCancel={() => setCsvMappingOpen(false)}
      />
      {/* Import Progress Dialog — shown during upload, preparing, and row-processing phases */}
      <Dialog open={importing || uploadPct !== null || importProgress !== null} onOpenChange={() => {}}>
        <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload size={16} className="text-[#1e3a5f]" />
              {uploadPct !== null ? "Uploading CSV…" : "Importing CSV…"}
            </DialogTitle>
          </DialogHeader>

          {/* Phase 1: Upload phase — show before SSE starts */}
          {uploadPct !== null && (
            <div className="space-y-4 py-1">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Uploading file…</span>
                  <span className="font-semibold text-[#1e3a5f]">{uploadPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300 bg-[#1e3a5f]"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground text-center">Row processing will begin once the upload completes.</p>
            </div>
          )}

          {/* Phase 2: Preparing phase — file read + HTTP request before first SSE event */}
          {importing && !importProgress && uploadPct === null && (
            <div className="space-y-3 py-1">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Preparing import…</span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-[#1e3a5f] animate-[indeterminate_1.4s_ease-in-out_infinite]" style={{ width: "40%" }} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Reading file and connecting to server…</p>
            </div>
          )}

          {/* Phase 3: Row-processing phase — SSE progress events */}
          {importProgress && (
            <div className="space-y-4 py-1">
              {/* Progress bar — indeterminate when total is unknown (total=0) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {importProgress.current} row{importProgress.current !== 1 ? "s" : ""} processed
                  </span>
                  {importProgress.total > 0 && (
                    <span className="font-semibold text-[#1e3a5f]">{Math.round((importProgress.current / importProgress.total) * 100)}%</span>
                  )}
                  {importProgress.total === 0 && (
                    <span className="font-semibold text-[#1e3a5f] text-xs">processing…</span>
                  )}
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  {importProgress.total > 0 ? (
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-[#1e3a5f]"
                      style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                    />
                  ) : (
                    <div className="h-full rounded-full bg-[#1e3a5f] animate-pulse" style={{ width: "100%" }} />
                  )}
                </div>
              </div>

              {/* Live counters */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-green-50 border border-green-200 rounded-lg p-2.5 text-center">
                  <p className="text-lg font-bold text-green-700">{importProgress.created}</p>
                  <p className="text-[11px] text-green-600">Created</p>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 text-center">
                  <p className="text-lg font-bold text-blue-700">{importProgress.updated}</p>
                  <p className="text-[11px] text-blue-600">Updated</p>
                </div>
                <div className={`rounded-lg p-2.5 text-center border ${importProgress.errors.length > 0 ? "bg-red-50 border-red-200" : "bg-gray-50 border-gray-200"}`}>
                  <p className={`text-lg font-bold ${importProgress.errors.length > 0 ? "text-red-700" : "text-gray-500"}`}>{importProgress.errors.length}</p>
                  <p className={`text-[11px] ${importProgress.errors.length > 0 ? "text-red-600" : "text-gray-400"}`}>Errors</p>
                </div>
              </div>
              {/* Live error list */}
              {importProgress.errors.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Row Errors (so far)</p>
                  <div className="border rounded-xl divide-y overflow-hidden max-h-36 overflow-y-auto">
                    {importProgress.errors.map((err, i) => (
                      <div key={i} className="flex items-start gap-2.5 px-3 py-2 bg-red-50/50">
                        <AlertCircle size={13} className="text-red-500 shrink-0 mt-0.5" />
                        <span className="text-xs">
                          <span className="font-semibold text-red-700">Row {err.row}:</span>{" "}
                          <span className="text-gray-700">{err.message}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Import Results Dialog */}
      <Dialog open={importResult !== null} onOpenChange={(v) => { if (!v) setImportResult(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload size={16} className="text-[#1e3a5f]" /> Import Results
            </DialogTitle>
          </DialogHeader>
          {importResult && (
            <div className="flex-1 overflow-y-auto space-y-4 py-1">
              {/* Summary */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-green-50 border border-green-200 rounded-xl p-3 flex flex-col gap-0.5">
                  <p className="text-lg font-bold leading-none text-green-700">{importResult.created}</p>
                  <p className="text-[11px] text-green-600">created (new)</p>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex flex-col gap-0.5">
                  <p className="text-lg font-bold leading-none text-blue-700">{importResult.updatedById + importResult.updatedBySlug}</p>
                  <p className="text-[11px] text-blue-600">
                    updated
                    {importResult.updatedBySlug > 0 && (
                      <> · {importResult.updatedBySlug} by slug</>
                    )}
                  </p>
                </div>
                <div className={`rounded-xl p-3 flex flex-col gap-0.5 border ${importResult.errors.length > 0 ? "bg-red-50 border-red-200" : "bg-gray-50 border-gray-200"}`}>
                  <p className={`text-lg font-bold leading-none ${importResult.errors.length > 0 ? "text-red-700" : "text-gray-500"}`}>{importResult.errors.length}</p>
                  <p className={`text-[11px] ${importResult.errors.length > 0 ? "text-red-600" : "text-gray-400"}`}>
                    {importResult.errors.length === 1 ? "row error" : "row errors"}
                  </p>
                </div>
              </div>
              {importResult.skipped > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 flex items-center gap-2.5">
                  <AlertCircle size={15} className="text-yellow-600 shrink-0" />
                  <p className="text-sm text-yellow-800">
                    <span className="font-semibold">{importResult.skipped}</span> {importResult.skipped === 1 ? "row" : "rows"} skipped — title already exists (matched by slug)
                  </p>
                </div>
              )}
              {/* Errors */}
              {importResult.errors.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Row Errors</p>
                  <div className="border rounded-xl divide-y overflow-hidden">
                    {importResult.errors.map((err, i) => (
                      <div key={i} className="flex items-start gap-2.5 px-3 py-2 bg-red-50/50">
                        <AlertCircle size={13} className="text-red-500 shrink-0 mt-0.5" />
                        <span className="text-xs">
                          <span className="font-semibold text-red-700">Row {err.row}:</span>{" "}
                          <span className="text-gray-700">{err.message}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {importResult.errors.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-2">All rows imported successfully.</p>
              )}
            </div>
          )}
          <DialogFooter className="flex-row justify-between sm:justify-between gap-2">
            {importResult && importResult.errors.length > 0 ? (
              <Button variant="outline" className="gap-1.5 text-red-700 border-red-200 hover:bg-red-50" onClick={downloadFailedRows}>
                <Download size={14} /> Download failed rows
              </Button>
            ) : (
              <span />
            )}
            <Button variant="outline" onClick={() => setImportResult(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Circle({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function Spinner({ size = 16, className = "" }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      width={size}
      height={size}
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      ></circle>
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      ></path>
    </svg>
  );
}
