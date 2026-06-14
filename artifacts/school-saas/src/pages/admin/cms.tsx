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
  const [newUrl, setNewUrl] = useState("");
  const [newTitle, setNewTitle] = useState("");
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
    if (!newUrl.trim()) { toast({ title: "URL is required", variant: "destructive" }); return; }
    setAdding(true);
    try {
      const r = await fetch("/api/cms/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: newUrl.trim(), title: newTitle.trim() || newUrl.trim() }),
      });
      if (!r.ok) throw new Error(await r.text());
      setNewUrl(""); setNewTitle("");
      setAddOpen(false);
      toast({ title: "Media added" });
      load();
    } catch (err) {
      toast({ title: "Failed", description: String(err), variant: "destructive" });
    }
    setAdding(false);
  }

  async function del(id: string) {
    if (!confirm("Delete this media entry?")) return;
    await fetch(`/api/cms/media/${id}`, { method: "DELETE" });
    toast({ title: "Deleted" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Media Library</h2>
          <p className="text-sm text-muted-foreground">Store image URLs for use in your content</p>
        </div>
        <Button onClick={() => setAddOpen(true)} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1.5">
          <Plus size={14} /> Add Media
        </Button>
      </div>

      {/* Add dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Media</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Image URL <span className="text-red-500">*</span></Label>
              <Input placeholder="https://…" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input placeholder="Descriptive title…" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            </div>
            {newUrl && (
              <img
                src={newUrl}
                alt="Preview"
                className="w-full h-32 object-cover rounded-lg border"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={add} disabled={adding} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white">
              {adding ? "Adding…" : "Add Media"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-36 rounded-xl" />)}
        </div>
      ) : media.length === 0 ? (
        <div className="bg-white rounded-xl border py-16 text-center">
          <ImageIcon size={36} className="mx-auto mb-2 text-gray-300" />
          <p className="text-sm text-muted-foreground">No media yet. Add an image URL to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {media.map((m) => (
            <div key={m.id} className="group relative bg-white rounded-xl border overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <img
                src={m.url}
                alt={m.title}
                className="w-full h-28 object-cover"
                onError={(e) => {
                  const el = e.target as HTMLImageElement;
                  el.style.display = "none";
                  el.parentElement!.querySelector(".img-fallback")?.removeAttribute("hidden");
                }}
              />
              <div className="img-fallback hidden h-28 bg-gray-100 flex items-center justify-center">
                <ImageIcon size={24} className="text-gray-300" />
              </div>
              <div className="p-2 space-y-1.5">
                <p className="text-xs font-medium truncate">{m.title}</p>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-6 flex-1 text-[10px] gap-1 px-1"
                    onClick={() => { navigator.clipboard.writeText(m.url); }}
                    title="Copy URL"
                  >
                    <Copy size={10} /> Copy URL
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                    onClick={() => del(m.id)}
                  >
                    <Trash2 size={11} />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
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

// ─── Settings Panel ───────────────────────────────────────────────────────────

function SettingsPanel() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">CMS Settings</h2>
        <p className="text-sm text-muted-foreground">Platform-level content settings</p>
      </div>
      <div className="bg-white rounded-xl border p-6 text-center py-16">
        <Settings size={36} className="mx-auto mb-2 text-gray-300" />
        <p className="text-sm text-muted-foreground">Advanced settings coming soon</p>
      </div>
    </div>
  );
}

// ─── Main CMS Page ────────────────────────────────────────────────────────────

export default function CMSPage() {
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { toast } = useToast();

  const [section, setSection] = useState<SidebarSection>("content");

  // Content state
  const [items, setItems] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [tagFilter, setTagFilter] = useState("");
  const [sortMode, setSortMode] = useState<"recent" | "views" | "order" | "title">("recent");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [tableSort, setTableSort] = useState<{ col: "title" | "updatedAt" | "viewCount" | "sortOrder"; dir: "asc" | "desc" }>({ col: "updatedAt", dir: "desc" });

  // Selection / bulk
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  // Edit dialog
  const [editItem, setEditItem] = useState<CmsItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [dialogTab, setDialogTab] = useState("content");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

  // Revision drawer
  const [revDrawerOpen, setRevDrawerOpen] = useState(false);
  const [revContentId, setRevContentId] = useState<string | null>(null);

  // Action state
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Import / Export
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [duplicateStrategy, setDuplicateStrategy] = useState<"overwrite" | "skip" | "always-create">("overwrite");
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

  useEffect(() => { fetchItems(); }, [fetchItems]);

  useEffect(() => {
    fetch("/api/cms/categories").then(r => r.ok ? r.json() : []).then(d => setCategories(Array.isArray(d) ? d : [])).catch(() => {});
    fetch("/api/cms/media").then(r => r.ok ? r.json() : []).then(d => setMedia(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  // For Navigation section, auto-set type filter
  useEffect(() => {
    if (section === "navigation") setTypeFilter("nav");
    else if (typeFilter === "nav") setTypeFilter("all");
  }, [section]);

  if (!me?.isPlatformOwner) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-muted-foreground">
        <FileText size={40} className="mb-3 opacity-30" />
        <p className="font-medium">Platform Owner access required</p>
      </div>
    );
  }

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (featuredOnly && !i.isFeatured) return false;
      if (tagFilter) {
        const tags = (i.tags || "").split(",").map(t => t.trim().toLowerCase()).filter(Boolean);
        if (!tags.includes(tagFilter.toLowerCase())) return false;
      }
      return true;
    });
  }, [items, featuredOnly, tagFilter]);

  // ── Tag cloud (from all loaded items) ──────────────────────────────────────
  const tagCloud = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (!item.tags) continue;
      for (const tag of item.tags.split(",").map(t => t.trim()).filter(Boolean)) {
        counts[tag] = (counts[tag] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 24);
  }, [items]);

  // ── Table-view sorted list ─────────────────────────────────────────────────
  const tableSorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let va: string | number, vb: string | number;
      if (tableSort.col === "title") { va = a.title.toLowerCase(); vb = b.title.toLowerCase(); }
      else if (tableSort.col === "viewCount") { va = a.viewCount; vb = b.viewCount; }
      else if (tableSort.col === "sortOrder") { va = a.sortOrder; vb = b.sortOrder; }
      else { va = new Date(a.updatedAt).getTime(); vb = new Date(b.updatedAt).getTime(); }
      if (va < vb) return tableSort.dir === "asc" ? -1 : 1;
      if (va > vb) return tableSort.dir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filtered, tableSort]);

  // ── Dialog helpers ─────────────────────────────────────────────────────────
  function openCreate() {
    setEditItem(null);
    const defaultType = section === "navigation" ? "nav" : "post";
    setForm({ ...EMPTY_FORM, type: defaultType });
    setDialogTab("content");
    setDialogOpen(true);
  }

  function openEdit(item: CmsItem) {
    setEditItem(item);
    setForm({
      type: item.type,
      title: item.title,
      body: item.body,
      excerpt: item.excerpt,
      author: item.author,
      tags: item.tags,
      coverImageUrl: item.coverImageUrl ?? "",
      metaTitle: item.metaTitle,
      metaDescription: item.metaDescription,
      ogImageUrl: item.ogImageUrl,
      canonicalUrl: item.canonicalUrl,
      isFeatured: item.isFeatured,
      scheduledAt: item.scheduledAt ? new Date(item.scheduledAt).toISOString().slice(0, 16) : "",
      sortOrder: item.sortOrder,
      categoryId: item.categoryId ?? "",
      status: item.status,
    });
    setDialogTab("content");
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.title.trim()) { toast({ title: "Title is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = {
        ...form,
        categoryId: form.categoryId || null,
        scheduledAt: form.scheduledAt || null,
      };
      const url = editItem ? `/api/cms/content/${editItem.id}` : "/api/cms/content";
      const method = editItem ? "PATCH" : "POST";
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) throw new Error(await r.text());
      setDialogOpen(false);
      toast({ title: editItem ? "Content updated" : "Content created" });
      fetchItems();
    } catch (err) {
      toast({ title: "Save failed", description: String(err), variant: "destructive" });
    }
    setSaving(false);
  }

  // ── Row actions ────────────────────────────────────────────────────────────
  async function handleAction(id: string, action: "publish" | "unpublish" | "archive" | "delete") {
    setActionLoading(id + action);
    try {
      let r: Response;
      if (action === "delete") {
        r = await fetch(`/api/cms/content/${id}`, { method: "DELETE" });
      } else {
        r = await fetch(`/api/cms/content/${id}/${action}`, { method: "POST" });
      }
      if (!r.ok) throw new Error(await r.text());
      toast({ title: action === "delete" ? "Deleted" : `Content ${action}ed` });
      fetchItems();
    } catch (err) {
      toast({ title: "Action failed", description: String(err), variant: "destructive" });
    }
    setActionLoading(null);
  }

  // ── Bulk actions ───────────────────────────────────────────────────────────
  async function handleBulk(action: "publish" | "archive" | "delete") {
    if (selected.size === 0) return;
    if (action === "delete" && !confirm(`Delete ${selected.size} items? This cannot be undone.`)) return;
    setBulkLoading(true);
    try {
      const r = await fetch(`/api/cms/content/bulk/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      if (!r.ok) throw new Error(await r.text());
      setSelected(new Set());
      toast({ title: `Bulk ${action} done` });
      fetchItems();
    } catch (err) {
      toast({ title: "Bulk action failed", description: String(err), variant: "destructive" });
    }
    setBulkLoading(false);
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map(i => i.id)));
  }

  // ── Insert image into editor ───────────────────────────────────────────────
  function handleImagePick(url: string) {
    const md = `![image](${url})`;
    setForm((f) => ({ ...f, body: f.body + (f.body ? "\n" : "") + md }));
  }

  // ── Export ─────────────────────────────────────────────────────────────────
  async function handleExport() {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const r = await fetch(`/api/cms/content/export?${params}`);
      if (!r.ok) throw new Error(await r.text());
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cms-export.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Export downloaded" });
    } catch (err) {
      toast({ title: "Export failed", description: String(err), variant: "destructive" });
    }
    setExporting(false);
  }

  // ── Download Template ───────────────────────────────────────────────────────
  async function handleDownloadTemplate() {
    try {
      const r = await fetch("/api/cms/content/import-template");
      if (!r.ok) throw new Error(await r.text());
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

  // Core SSE import runner — called after column mapping is confirmed
  async function runCsvImport(transformedCsv: string) {
    setImporting(true);
    setImportProgress(null);
    try {
      const r = await fetch(`/api/cms/content/import?duplicateStrategy=${duplicateStrategy}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: transformedCsv }),
      });

      const contentType = r.headers.get("content-type") ?? "";
      if (!contentType.includes("text/event-stream")) {
        const data = await r.json();
        toast({ title: "Import failed", description: data.error || "Unknown error", variant: "destructive" });
        setImporting(false);
        return;
      }

      const reader = r.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const parseEvents = (chunk: string) => {
        buffer += chunk;
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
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
              setImportProgress({ current: 0, total: payload.total, created: 0, updated: 0, errors: [] });
            } else if (event === "progress") {
              setImportProgress({ current: payload.current, total: payload.total, created: payload.created, updated: payload.updated, errors: payload.errors });
            } else if (event === "done") {
              setImportProgress(null);
              setImportResult({ created: payload.created, updatedById: payload.updatedById ?? 0, updatedBySlug: payload.updatedBySlug ?? 0, skipped: payload.skipped ?? 0, errors: payload.errors });
              fetchItems();
            } else if (event === "error") {
              setImportProgress(null);
              toast({ title: "Import failed", description: payload.message || "Unknown error", variant: "destructive" });
            }
          } catch {
            // ignore malformed events
          }
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        parseEvents(decoder.decode(value, { stream: true }));
      }
      // Flush any remaining buffer
      if (buffer.trim()) parseEvents("\n\n");
    } catch (err) {
      setImportProgress(null);
      toast({ title: "Import failed", description: String(err), variant: "destructive" });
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
          <Button onClick={openCreate} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-1.5 h-8 text-sm">
            <Plus size={14} /> New Content
          </Button>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : <StatsRow items={items} />}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-40">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search content…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
          {search && (
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              onClick={() => setSearch("")}
            >
              <X size={12} />
            </button>
          )}
        </div>
        {section !== "navigation" && (
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-8 w-36 text-sm">
              <Filter size={12} className="mr-1.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="post">Blog Posts</SelectItem>
              <SelectItem value="article">Help Articles</SelectItem>
              <SelectItem value="announcement">Announcements</SelectItem>
              <SelectItem value="testimonial">Testimonials</SelectItem>
              <SelectItem value="page">Pages</SelectItem>
              <SelectItem value="faq">FAQs</SelectItem>
              <SelectItem value="nav">Navigation</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-8 w-32 text-sm"><SelectValue placeholder="All Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        {categories.length > 0 && (
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="h-8 w-36 text-sm"><SelectValue placeholder="All Categories" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {viewMode === "cards" && (
          <Select value={sortMode} onValueChange={(v) => setSortMode(v as typeof sortMode)}>
            <SelectTrigger className="h-8 w-36 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Recently Updated</SelectItem>
              <SelectItem value="views">Top Views</SelectItem>
              <SelectItem value="order">Sort Order</SelectItem>
              <SelectItem value="title">Title A–Z</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Button
          variant={featuredOnly ? "default" : "outline"}
          size="sm"
          className={`h-8 gap-1.5 text-xs shrink-0 ${featuredOnly ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-500" : ""}`}
          onClick={() => setFeaturedOnly(f => !f)}
          title="Featured only"
        >
          <Star size={12} className={featuredOnly ? "fill-white" : ""} />
          Featured
        </Button>
        <div className="flex items-center border rounded-lg overflow-hidden h-8 shrink-0">
          <button
            className={`px-2 h-full flex items-center gap-1 text-xs transition-colors ${viewMode === "cards" ? "bg-[#1e3a5f] text-white" : "text-muted-foreground hover:bg-gray-100"}`}
            onClick={() => setViewMode("cards")}
            title="Card view"
          >
            <LayoutGrid size={13} />
          </button>
          <button
            className={`px-2 h-full flex items-center gap-1 text-xs transition-colors ${viewMode === "table" ? "bg-[#1e3a5f] text-white" : "text-muted-foreground hover:bg-gray-100"}`}
            onClick={() => setViewMode("table")}
            title="Table view"
          >
            <LayoutList size={13} />
          </button>
        </div>
      </div>

      {/* Active filter chips */}
      {(tagFilter || (categoryFilter !== "all") || featuredOnly) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {tagFilter && (
            <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 text-[11px] font-medium px-2 py-0.5 rounded-full">
              <Tag size={9} /> #{tagFilter}
              <button className="ml-0.5 hover:text-blue-900" onClick={() => setTagFilter("")}><X size={9} /></button>
            </span>
          )}
          {categoryFilter !== "all" && (
            <span className="inline-flex items-center gap-1 bg-purple-100 text-purple-700 text-[11px] font-medium px-2 py-0.5 rounded-full">
              <Folder size={9} /> {categories.find(c => c.id === categoryFilter)?.name ?? "Category"}
              <button className="ml-0.5 hover:text-purple-900" onClick={() => setCategoryFilter("all")}><X size={9} /></button>
            </span>
          )}
          {featuredOnly && (
            <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-[11px] font-medium px-2 py-0.5 rounded-full">
              <Star size={9} /> Featured only
              <button className="ml-0.5 hover:text-amber-900" onClick={() => setFeaturedOnly(false)}><X size={9} /></button>
            </span>
          )}
        </div>
      )}

      {/* Tag cloud */}
      {tagCloud.length > 0 && !search && (
        <div className="bg-white rounded-xl border p-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Tags</p>
          <div className="flex flex-wrap gap-1.5">
            {tagCloud.map(([tag, count]) => (
              <button
                key={tag}
                onClick={() => setTagFilter(tagFilter === tag ? "" : tag)}
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border transition-colors ${
                  tagFilter === tag
                    ? "bg-[#1e3a5f] text-white border-[#1e3a5f]"
                    : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-gray-800"
                }`}
              >
                #{tag}
                <span className={`text-[10px] ${tagFilter === tag ? "text-white/70" : "text-muted-foreground"}`}>{count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="bg-[#1e3a5f] text-white rounded-xl px-4 py-2.5 flex items-center gap-3 shadow-lg">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <div className="flex-1" />
          <Button
            size="sm"
            variant="secondary"
            className="h-7 gap-1 text-xs"
            disabled={bulkLoading}
            onClick={() => handleBulk("publish")}
          >
            <Globe size={12} /> Publish All
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 gap-1 text-xs"
            disabled={bulkLoading}
            onClick={() => handleBulk("archive")}
          >
            <Archive size={12} /> Archive All
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="h-7 gap-1 text-xs"
            disabled={bulkLoading}
            onClick={() => handleBulk("delete")}
          >
            <Trash2 size={12} /> Delete All
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 p-0 text-white hover:bg-white/20"
            onClick={() => setSelected(new Set())}
          >
            <X size={12} />
          </Button>
        </div>
      )}

      {/* Content list */}
      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="border rounded-xl py-16 text-center bg-white">
          <FileText size={36} className="mx-auto mb-2 text-gray-300" />
          <p className="font-medium text-muted-foreground">No content found</p>
          <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={openCreate}>
            <Plus size={13} /> Create Content
          </Button>
        </div>
      ) : viewMode === "table" ? (
        /* ── Table view ── */
        <div className="bg-white rounded-xl border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-[11px] text-muted-foreground uppercase tracking-wide">
                  <th className="w-8 px-3 py-2.5">
                    <Checkbox
                      checked={selected.size > 0 && selected.size === filtered.length}
                      onCheckedChange={toggleSelectAll}
                    />
                  </th>
                  <th className="px-3 py-2.5 text-left">
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                      onClick={() => setTableSort(s => ({ col: "title", dir: s.col === "title" ? (s.dir === "asc" ? "desc" : "asc") : "asc" }))}
                    >
                      Title
                      {tableSort.col === "title"
                        ? (tableSort.dir === "asc" ? <ChevronUp size={11} /> : <ChevronDown size={11} />)
                        : <ArrowUpDown size={11} className="opacity-40" />}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-left hidden sm:table-cell">Status / Type</th>
                  <th className="px-3 py-2.5 text-left hidden lg:table-cell">Tags</th>
                  <th className="px-3 py-2.5 text-right">
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors ml-auto"
                      onClick={() => setTableSort(s => ({ col: "viewCount", dir: s.col === "viewCount" ? (s.dir === "asc" ? "desc" : "asc") : "desc" }))}
                    >
                      Views
                      {tableSort.col === "viewCount"
                        ? (tableSort.dir === "asc" ? <ChevronUp size={11} /> : <ChevronDown size={11} />)
                        : <ArrowUpDown size={11} className="opacity-40" />}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right hidden md:table-cell">
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors ml-auto"
                      onClick={() => setTableSort(s => ({ col: "updatedAt", dir: s.col === "updatedAt" ? (s.dir === "asc" ? "desc" : "asc") : "desc" }))}
                    >
                      Updated
                      {tableSort.col === "updatedAt"
                        ? (tableSort.dir === "asc" ? <ChevronUp size={11} /> : <ChevronDown size={11} />)
                        : <ArrowUpDown size={11} className="opacity-40" />}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right hidden lg:table-cell">
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors ml-auto"
                      onClick={() => setTableSort(s => ({ col: "sortOrder", dir: s.col === "sortOrder" ? (s.dir === "asc" ? "desc" : "asc") : "asc" }))}
                    >
                      Order
                      {tableSort.col === "sortOrder"
                        ? (tableSort.dir === "asc" ? <ChevronUp size={11} /> : <ChevronDown size={11} />)
                        : <ArrowUpDown size={11} className="opacity-40" />}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {tableSorted.map((item) => {
                  const tm = TYPE_META[item.type] || TYPE_META.post;
                  const sm = STATUS_META[item.status] || STATUS_META.draft;
                  const TypeIcon = tm.icon;
                  const isSelected = selected.has(item.id);
                  return (
                    <tr key={item.id} className={`group hover:bg-gray-50 transition-colors ${isSelected ? "bg-blue-50/40" : ""}`}>
                      <td className="px-3 py-2">
                        <Checkbox checked={isSelected} onCheckedChange={() => toggleSelect(item.id)} />
                      </td>
                      <td className="px-3 py-2 max-w-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${tm.bg}`}>
                            <TypeIcon size={11} className={tm.color} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <p className="font-medium text-xs truncate max-w-[180px]">
                                {search.trim()
                                  ? <HighlightText text={item.title} query={search.trim()} />
                                  : item.title}
                              </p>
                              {item.isFeatured && <Star size={10} className="text-amber-500 shrink-0" fill="currentColor" />}
                            </div>
                            <p className="text-[10px] font-mono text-gray-400 truncate">/{item.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 hidden sm:table-cell">
                        <div className="flex flex-col gap-0.5">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full w-fit ${sm.color}`}>{sm.label}</span>
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full w-fit ${tm.bg} ${tm.color}`}>{tm.label}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 hidden lg:table-cell">
                        {item.tags ? (
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {item.tags.split(",").slice(0, 3).map(t => t.trim()).filter(Boolean).map(tag => (
                              <button
                                key={tag}
                                onClick={() => setTagFilter(tagFilter === tag ? "" : tag)}
                                className={`text-[10px] px-1.5 py-0.5 rounded-full border transition-colors ${tagFilter === tag ? "bg-[#1e3a5f] text-white border-[#1e3a5f]" : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"}`}
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        ) : <span className="text-gray-300 text-[10px]">—</span>}
                      </td>
                      <td className="px-3 py-2 text-right text-xs text-muted-foreground">
                        {item.viewCount > 0 ? <span className="text-blue-600 font-medium">{item.viewCount}</span> : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-[11px] text-muted-foreground hidden md:table-cell whitespace-nowrap">
                        {timeAgo(item.updatedAt)}
                      </td>
                      <td className="px-3 py-2 text-right text-xs text-muted-foreground hidden lg:table-cell">
                        {item.sortOrder}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-0.5 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button size="sm" variant="ghost" className="h-6 w-6 p-0" title="Edit" onClick={() => openEdit(item)}>
                            <Edit2 size={11} />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-6 w-6 p-0" title="History" onClick={() => { setRevContentId(item.id); setRevDrawerOpen(true); }}>
                            <History size={11} />
                          </Button>
                          {item.status === "draft" && (
                            <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-green-600 hover:bg-green-50" title="Publish"
                              disabled={actionLoading === item.id + "publish"} onClick={() => handleAction(item.id, "publish")}>
                              <Globe size={11} />
                            </Button>
                          )}
                          {item.status === "published" && (
                            <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-amber-600 hover:bg-amber-50" title="Unpublish"
                              disabled={actionLoading === item.id + "unpublish"} onClick={() => handleAction(item.id, "unpublish")}>
                              <EyeOff size={11} />
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-red-400 hover:text-red-600 hover:bg-red-50" title="Delete"
                            disabled={actionLoading === item.id + "delete"}
                            onClick={() => { if (confirm(`Delete "${item.title}"?`)) handleAction(item.id, "delete"); }}>
                            <Trash2 size={11} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-3 py-2 border-t bg-gray-50 text-[11px] text-muted-foreground">
            {filtered.length} item{filtered.length !== 1 ? "s" : ""}
          </div>
        </div>
      ) : (
        /* ── Card view ── */
        <div className="space-y-2">
          {/* Select all row */}
          <div className="flex items-center gap-2 px-1">
            <Checkbox
              checked={selected.size > 0 && selected.size === filtered.length}
              onCheckedChange={toggleSelectAll}
            />
            <span className="text-xs text-muted-foreground">Select all ({filtered.length})</span>
          </div>
          {filtered.map((item) => {
            const tm = TYPE_META[item.type] || TYPE_META.post;
            const sm = STATUS_META[item.status] || STATUS_META.draft;
            const TypeIcon = tm.icon;
            const isSelected = selected.has(item.id);
            return (
              <div
                key={item.id}
                className={`bg-white rounded-xl border shadow-sm p-3 flex items-start gap-3 hover:shadow-md transition-shadow group ${isSelected ? "border-[#1e3a5f]/40 bg-blue-50/30" : ""}`}
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => toggleSelect(item.id)}
                  className="mt-0.5 shrink-0"
                />
                <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${tm.bg}`}>
                  <TypeIcon size={15} className={tm.color} />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-semibold text-sm text-foreground truncate">
                          {search.trim()
                            ? <HighlightText text={item.title} query={search.trim()} />
                            : item.title}
                        </h3>
                        {item.isFeatured && <Star size={11} className="text-amber-500 shrink-0" fill="currentColor" />}
                      </div>
                      {/* Highlighted body snippet */}
                      {search.trim() && item.snippet ? (
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 italic">
                          <HighlightText text={item.snippet} query={item.snippetQuery ?? search.trim()} />
                        </p>
                      ) : item.excerpt ? (
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{item.excerpt}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${sm.color}`}>{sm.label}</span>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${tm.bg} ${tm.color}`}>{tm.label}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-muted-foreground">
                    {item.author && <span className="flex items-center gap-0.5"><User size={9} /> {item.author}</span>}
                    {item.tags && (
                      <span className="flex items-center gap-0.5 flex-wrap">
                        <Tag size={9} />
                        {item.tags.split(",").slice(0, 3).map(t => t.trim()).filter(Boolean).map(tag => (
                          <button
                            key={tag}
                            onClick={() => setTagFilter(tagFilter === tag ? "" : tag)}
                            className={`underline-offset-2 hover:underline ${tagFilter === tag ? "font-semibold text-[#1e3a5f]" : ""}`}
                          >
                            #{tag}
                          </button>
                        ))}
                      </span>
                    )}
                    {item.viewCount > 0 && (
                      <span className="flex items-center gap-0.5 text-blue-600">
                        <BarChart2 size={9} /> {item.viewCount} views
                      </span>
                    )}
                    {item.scheduledAt && item.status === "scheduled" && (
                      <span className="flex items-center gap-0.5 text-blue-600">
                        <Calendar size={9} /> Scheduled {timeAgo(item.scheduledAt)}
                      </span>
                    )}
                    {item.publishedAt && item.status === "published" && (
                      <span className="flex items-center gap-0.5 text-green-600">
                        <Globe size={9} /> {timeAgo(item.publishedAt)}
                      </span>
                    )}
                    <span className="flex items-center gap-0.5"><Clock size={9} /> {timeAgo(item.updatedAt)}</span>
                    <span className="font-mono text-gray-400">/{item.slug}</span>
                  </div>
                </div>
                {/* Actions */}
                <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    size="sm" variant="ghost"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    title="Edit"
                    onClick={() => openEdit(item)}
                  >
                    <Edit2 size={13} />
                  </Button>
                  <Button
                    size="sm" variant="ghost"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    title="Version History"
                    onClick={() => { setRevContentId(item.id); setRevDrawerOpen(true); }}
                  >
                    <History size={13} />
                  </Button>
                  {item.status === "draft" && (
                    <Button size="sm" variant="ghost"
                      className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                      title="Publish" disabled={actionLoading === item.id + "publish"}
                      onClick={() => handleAction(item.id, "publish")}
                    >
                      <Globe size={13} />
                    </Button>
                  )}
                  {item.status === "published" && (
                    <Button size="sm" variant="ghost"
                      className="h-7 w-7 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                      title="Unpublish" disabled={actionLoading === item.id + "unpublish"}
                      onClick={() => handleAction(item.id, "unpublish")}
                    >
                      <EyeOff size={13} />
                    </Button>
                  )}
                  {item.status !== "archived" && (
                    <Button size="sm" variant="ghost"
                      className="h-7 w-7 p-0 text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                      title="Archive" disabled={actionLoading === item.id + "archive"}
                      onClick={() => handleAction(item.id, "archive")}
                    >
                      <Archive size={13} />
                    </Button>
                  )}
                  <Button size="sm" variant="ghost"
                    className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                    title="Delete" disabled={actionLoading === item.id + "delete"}
                    onClick={() => { if (confirm(`Delete "${item.title}"? This cannot be undone.`)) handleAction(item.id, "delete"); }}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex gap-0 h-full">
      {/* Sidebar */}
      <div className="w-52 shrink-0 border-r bg-gray-50/50 flex flex-col py-3 pr-2 space-y-0.5">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-3 pb-2">
          CMS
        </p>
        {SIDEBAR_SECTIONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors w-full text-left ${
              section === id
                ? "bg-[#1e3a5f] text-white shadow-sm"
                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            }`}
          >
            <Icon size={15} className="shrink-0" />
            {label}
            {section === id && <ChevronRight size={13} className="ml-auto" />}
          </button>
        ))}
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0 overflow-y-auto px-6 py-5">
        {(section === "content" || section === "navigation") && ContentSection}
        {section === "media" && <MediaLibraryPanel />}
        {section === "categories" && <CategoriesPanel />}
        {section === "settings" && <SettingsPanel />}
      </div>

      {/* Edit / Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Content" : "New Content"}</DialogTitle>
          </DialogHeader>
          <Tabs value={dialogTab} onValueChange={setDialogTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="content">Content</TabsTrigger>
              <TabsTrigger value="seo">SEO</TabsTrigger>
              <TabsTrigger value="publish">Publish</TabsTrigger>
            </TabsList>

            {/* ── Content Tab ── */}
            <TabsContent value="content" className="space-y-4 mt-0">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as CmsType }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="post">Blog Post</SelectItem>
                      <SelectItem value="article">Help Article</SelectItem>
                      <SelectItem value="announcement">Announcement</SelectItem>
                      <SelectItem value="testimonial">Testimonial</SelectItem>
                      <SelectItem value="page">Page</SelectItem>
                      <SelectItem value="faq">FAQ</SelectItem>
                      <SelectItem value="nav">Navigation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Author</Label>
                  <Input
                    placeholder="Author name"
                    value={form.author}
                    onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Title <span className="text-red-500">*</span></Label>
                <Input
                  placeholder="Enter a compelling title…"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>

              {form.type !== "faq" && form.type !== "nav" && (
                <div className="space-y-1.5">
                  <Label>Excerpt / Summary</Label>
                  <Textarea
                    placeholder="Short description shown in listings…"
                    value={form.excerpt}
                    onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                    rows={2}
                    className="resize-none"
                  />
                </div>
              )}

              {/* Body / Content — conditional by type */}
              {form.type === "faq" ? (
                <FaqEditor
                  value={form.body}
                  onChange={(v) => setForm((f) => ({ ...f, body: v }))}
                />
              ) : form.type === "nav" ? (
                <NavLinkEditor
                  value={form.body}
                  onChange={(v) => setForm((f) => ({ ...f, body: v }))}
                />
              ) : (
                <div className="space-y-1.5">
                  <Label>Body / Content</Label>
                  <RichMarkdownEditor
                    value={form.body}
                    onChange={(v) => setForm((f) => ({ ...f, body: v }))}
                    onInsertImageRequest={() => setMediaPickerOpen(true)}
                    minHeight={280}
                  />
                </div>
              )}

              {form.type !== "faq" && form.type !== "nav" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Tags</Label>
                    <Input
                      placeholder="e.g. features, update, tips"
                      value={form.tags}
                      onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
                    />
                    <p className="text-[11px] text-muted-foreground">Comma-separated</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Cover Image URL</Label>
                    <Input
                      placeholder="https://…"
                      value={form.coverImageUrl}
                      onChange={(e) => setForm((f) => ({ ...f, coverImageUrl: e.target.value }))}
                    />
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ── SEO Tab ── */}
            <TabsContent value="seo" className="space-y-4 mt-0">
              <div className="space-y-1.5">
                <Label>Meta Title</Label>
                <Input
                  placeholder="Page title for search engines (50–60 chars)"
                  value={form.metaTitle}
                  onChange={(e) => setForm((f) => ({ ...f, metaTitle: e.target.value }))}
                />
                <p className="text-[11px] text-muted-foreground">{form.metaTitle.length}/60 characters</p>
              </div>
              <div className="space-y-1.5">
                <Label>Meta Description</Label>
                <Textarea
                  placeholder="Short description for search results (150–160 chars)"
                  value={form.metaDescription}
                  onChange={(e) => setForm((f) => ({ ...f, metaDescription: e.target.value }))}
                  rows={3}
                  className="resize-none"
                />
                <p className="text-[11px] text-muted-foreground">{form.metaDescription.length}/160 characters</p>
              </div>
              <div className="space-y-1.5">
                <Label>OG Image URL</Label>
                <Input
                  placeholder="https://… (Open Graph social preview image)"
                  value={form.ogImageUrl}
                  onChange={(e) => setForm((f) => ({ ...f, ogImageUrl: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Canonical URL</Label>
                <Input
                  placeholder="https://… (optional, for duplicate content)"
                  value={form.canonicalUrl}
                  onChange={(e) => setForm((f) => ({ ...f, canonicalUrl: e.target.value }))}
                />
              </div>
              {/* Preview card */}
              <div className="rounded-xl border bg-gray-50 p-4 space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Search Preview</p>
                <p className="text-sm font-medium text-blue-700 truncate">{form.metaTitle || form.title || "Page Title"}</p>
                <p className="text-[11px] text-green-700 truncate">https://yoursite.com/{form.canonicalUrl || "…"}</p>
                <p className="text-xs text-muted-foreground line-clamp-2">{form.metaDescription || "No description set."}</p>
              </div>
            </TabsContent>

            {/* ── Publish Tab ── */}
            <TabsContent value="publish" className="space-y-4 mt-0">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as CmsStatus }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                      <SelectItem value="scheduled">Scheduled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select
                    value={form.categoryId || "none"}
                    onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v === "none" ? "" : v }))}
                  >
                    <SelectTrigger><SelectValue placeholder="No category" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No category</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Schedule At</Label>
                <Input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value, status: e.target.value ? "scheduled" : f.status }))}
                />
                <p className="text-[11px] text-muted-foreground">Set a future date/time to auto-publish. Clears to remove schedule.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Sort Order</Label>
                  <Input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) }))}
                    placeholder="0"
                  />
                  <p className="text-[11px] text-muted-foreground">Lower = higher priority</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Featured</Label>
                  <div className="flex items-center gap-2 pt-2">
                    <Switch
                      checked={form.isFeatured}
                      onCheckedChange={(v) => setForm((f) => ({ ...f, isFeatured: v }))}
                    />
                    <span className="text-sm text-muted-foreground">{form.isFeatured ? "Featured ★" : "Not featured"}</span>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button
              className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving…" : editItem ? "Save Changes" : "Create Draft"}
            </Button>
          </DialogFooter>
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
      {/* Import Progress Dialog — shown as soon as import kicks off */}
      <Dialog open={importing || importProgress !== null} onOpenChange={() => {}}>
        <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload size={16} className="text-[#1e3a5f]" /> Importing CSV…
            </DialogTitle>
          </DialogHeader>

          {/* ── Indeterminate phase: file read + HTTP request before first SSE event ── */}
          {importing && !importProgress && (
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

          {/* ── Determinate phase: SSE events are flowing ── */}
          {importProgress && (
            <div className="space-y-4 py-1">
              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {importProgress.current} of {importProgress.total} rows processed
                  </span>
                  <span className="font-semibold text-[#1e3a5f]">
                    {importProgress.total > 0 ? Math.round((importProgress.current / importProgress.total) * 100) : 0}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300 bg-[#1e3a5f]"
                    style={{ width: importProgress.total > 0 ? `${(importProgress.current / importProgress.total) * 100}%` : "0%" }}
                  />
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
