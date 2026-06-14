import { useState, useEffect, useCallback } from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  FileText, Plus, Search, Globe, Archive, Edit2, Trash2, Eye,
  Megaphone, BookOpen, Star, Layout, Newspaper, CheckCircle,
  EyeOff, MoreVertical, Calendar, Tag, User, Clock, Filter,
} from "lucide-react";

type CmsType = "post" | "article" | "announcement" | "testimonial" | "page";
type CmsStatus = "draft" | "published" | "archived";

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
  createdAt: string;
  updatedAt: string;
}

const TYPE_META: Record<CmsType, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  post:         { label: "Blog Post",     icon: Newspaper,   color: "text-blue-700",   bg: "bg-blue-100" },
  article:      { label: "Help Article",  icon: BookOpen,    color: "text-purple-700", bg: "bg-purple-100" },
  announcement: { label: "Announcement",  icon: Megaphone,   color: "text-amber-700",  bg: "bg-amber-100" },
  testimonial:  { label: "Testimonial",   icon: Star,        color: "text-pink-700",   bg: "bg-pink-100" },
  page:         { label: "Page",          icon: Layout,      color: "text-green-700",  bg: "bg-green-100" },
};

const STATUS_META: Record<CmsStatus, { label: string; color: string }> = {
  draft:     { label: "Draft",     color: "bg-gray-100 text-gray-700" },
  published: { label: "Published", color: "bg-green-100 text-green-700" },
  archived:  { label: "Archived",  color: "bg-yellow-100 text-yellow-700" },
};

const ALL_TYPES: { value: string; label: string }[] = [
  { value: "all", label: "All Types" },
  { value: "post", label: "Blog Posts" },
  { value: "article", label: "Help Articles" },
  { value: "announcement", label: "Announcements" },
  { value: "testimonial", label: "Testimonials" },
  { value: "page", label: "Pages" },
];

const EMPTY_FORM = { type: "post" as CmsType, title: "", body: "", excerpt: "", author: "", tags: "", coverImageUrl: "" };

function timeAgo(date: string) {
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function StatsRow({ items }: { items: CmsItem[] }) {
  const counts = {
    total: items.length,
    published: items.filter((i) => i.status === "published").length,
    draft: items.filter((i) => i.status === "draft").length,
    byType: Object.fromEntries(
      Object.keys(TYPE_META).map((k) => [k, items.filter((i) => i.type === k).length])
    ),
  };
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {[
        { label: "Total Items", value: counts.total, icon: FileText, color: "#1e3a5f" },
        { label: "Published", value: counts.published, icon: Globe, color: "#16a34a" },
        { label: "Drafts", value: counts.draft, icon: Edit2, color: "#d97706" },
        { label: "Archived", value: counts.total - counts.published - counts.draft, icon: Archive, color: "#6b7280" },
      ].map((s) => (
        <div key={s.label} className="bg-white rounded-2xl border shadow-sm p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${s.color}18` }}>
            <s.icon size={18} style={{ color: s.color }} />
          </div>
          <div>
            <p className="text-2xl font-bold leading-none">{s.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CMSPage() {
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { toast } = useToast();

  const [items, setItems] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editItem, setEditItem] = useState<CmsItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [previewItem, setPreviewItem] = useState<CmsItem | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const r = await fetch(`/api/cms/content?${params}`);
      if (r.ok) setItems(await r.json());
    } catch {}
    setLoading(false);
  }, [typeFilter, statusFilter, search]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  if (!me?.isPlatformOwner) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-muted-foreground">
        <FileText size={40} className="mb-3 opacity-30" />
        <p className="font-medium">Platform Owner access required</p>
      </div>
    );
  }

  function openCreate() {
    setEditItem(null);
    setForm(EMPTY_FORM);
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
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.title.trim()) { toast({ title: "Title is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const url = editItem ? `/api/cms/content/${editItem.id}` : "/api/cms/content";
      const method = editItem ? "PATCH" : "POST";
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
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

  const filtered = items.filter((i) => {
    const q = search.toLowerCase();
    return !q || i.title.toLowerCase().includes(q) || i.body.toLowerCase().includes(q) || i.tags?.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <FileText size={22} className="text-[#1e3a5f]" /> Content Management
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage blog posts, help articles, announcements, testimonials, and pages</p>
        </div>
        <Button onClick={openCreate} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-2">
          <Plus size={15} /> New Content
        </Button>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
      ) : (
        <StatsRow items={items} />
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search content…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-9 w-44">
            <Filter size={13} className="mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALL_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-36">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content grid */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border rounded-2xl py-20 text-center bg-white">
          <FileText size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="font-medium text-muted-foreground">No content found</p>
          <p className="text-sm text-muted-foreground mt-1">Create your first piece of content to get started.</p>
          <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={openCreate}>
            <Plus size={13} /> Create Content
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const tm = TYPE_META[item.type] || TYPE_META.post;
            const sm = STATUS_META[item.status] || STATUS_META.draft;
            const TypeIcon = tm.icon;
            return (
              <div key={item.id} className="bg-white rounded-2xl border shadow-sm p-4 flex items-start gap-4 hover:shadow-md transition-shadow group">
                {/* Type icon */}
                <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${tm.bg}`}>
                  <TypeIcon size={18} className={tm.color} />
                </div>

                {/* Main content */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-foreground truncate">{item.title}</h3>
                      {item.excerpt && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.excerpt}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${sm.color}`}>
                        {sm.label}
                      </span>
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${tm.bg} ${tm.color}`}>
                        {tm.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    {item.author && (
                      <span className="flex items-center gap-0.5">
                        <User size={10} /> {item.author}
                      </span>
                    )}
                    {item.tags && (
                      <span className="flex items-center gap-0.5">
                        <Tag size={10} /> {item.tags.split(",").slice(0, 3).map(t => t.trim()).join(", ")}
                      </span>
                    )}
                    {item.publishedAt && item.status === "published" && (
                      <span className="flex items-center gap-0.5 text-green-600">
                        <Globe size={10} /> Published {timeAgo(item.publishedAt)}
                      </span>
                    )}
                    <span className="flex items-center gap-0.5">
                      <Clock size={10} /> Updated {timeAgo(item.updatedAt)}
                    </span>
                    <span className="font-mono text-gray-400">/{item.slug}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    title="Preview"
                    onClick={() => setPreviewItem(item)}
                  >
                    <Eye size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    title="Edit"
                    onClick={() => openEdit(item)}
                  >
                    <Edit2 size={14} />
                  </Button>
                  {item.status === "draft" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                      title="Publish"
                      disabled={actionLoading === item.id + "publish"}
                      onClick={() => handleAction(item.id, "publish")}
                    >
                      <Globe size={14} />
                    </Button>
                  )}
                  {item.status === "published" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                      title="Unpublish"
                      disabled={actionLoading === item.id + "unpublish"}
                      onClick={() => handleAction(item.id, "unpublish")}
                    >
                      <EyeOff size={14} />
                    </Button>
                  )}
                  {item.status !== "archived" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                      title="Archive"
                      disabled={actionLoading === item.id + "archive"}
                      onClick={() => handleAction(item.id, "archive")}
                    >
                      <Archive size={14} />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                    title="Delete"
                    disabled={actionLoading === item.id + "delete"}
                    onClick={() => {
                      if (confirm(`Delete "${item.title}"? This cannot be undone.`)) {
                        handleAction(item.id, "delete");
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Content" : "New Content"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as CmsType }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="post">Blog Post</SelectItem>
                    <SelectItem value="article">Help Article</SelectItem>
                    <SelectItem value="announcement">Announcement</SelectItem>
                    <SelectItem value="testimonial">Testimonial</SelectItem>
                    <SelectItem value="page">Page</SelectItem>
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

            <div className="space-y-1.5">
              <Label>Excerpt / Summary</Label>
              <Textarea
                placeholder="Short description shown in listings and previews…"
                value={form.excerpt}
                onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                rows={2}
                className="resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Body / Content</Label>
              <Textarea
                placeholder="Write your content here. Markdown is supported…"
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                rows={10}
                className="font-mono text-sm resize-y"
              />
            </div>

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
          </div>
          <DialogFooter className="gap-2">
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

      {/* Preview Dialog */}
      <Dialog open={!!previewItem} onOpenChange={() => setPreviewItem(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye size={16} className="text-[#1e3a5f]" /> Preview
            </DialogTitle>
          </DialogHeader>
          {previewItem && (() => {
            const tm = TYPE_META[previewItem.type];
            const sm = STATUS_META[previewItem.status];
            const TypeIcon = tm.icon;
            return (
              <div className="space-y-4">
                {previewItem.coverImageUrl && (
                  <img
                    src={previewItem.coverImageUrl}
                    alt={previewItem.title}
                    className="w-full h-48 object-cover rounded-xl"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${tm.bg} ${tm.color}`}>
                    <TypeIcon size={11} /> {tm.label}
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${sm.color}`}>{sm.label}</span>
                  {previewItem.tags && previewItem.tags.split(",").map((t) => (
                    <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{t.trim()}</span>
                  ))}
                </div>
                <div>
                  <h2 className="text-xl font-bold">{previewItem.title}</h2>
                  {previewItem.author && (
                    <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1">
                      <User size={12} /> By {previewItem.author}
                      {previewItem.publishedAt && (
                        <> · <Calendar size={12} /> {new Date(previewItem.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</>
                      )}
                    </p>
                  )}
                </div>
                {previewItem.excerpt && (
                  <p className="text-sm text-muted-foreground border-l-4 border-[#1e3a5f]/20 pl-3 italic">{previewItem.excerpt}</p>
                )}
                {previewItem.body && (
                  <div className="prose prose-sm max-w-none">
                    <pre className="whitespace-pre-wrap text-sm font-sans text-foreground leading-relaxed bg-gray-50 rounded-xl p-4">
                      {previewItem.body}
                    </pre>
                  </div>
                )}
                <div className="text-xs text-muted-foreground border-t pt-3 flex gap-4">
                  <span>Slug: <code className="font-mono">/{previewItem.slug}</code></span>
                  <span>Created: {timeAgo(previewItem.createdAt)}</span>
                  <span>Updated: {timeAgo(previewItem.updatedAt)}</span>
                </div>
              </div>
            );
          })()}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => { if (previewItem) { setPreviewItem(null); openEdit(previewItem); } }}>
              <Edit2 size={13} className="mr-1" /> Edit
            </Button>
            {previewItem?.status === "draft" && (
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={() => { if (previewItem) { handleAction(previewItem.id, "publish"); setPreviewItem(null); } }}
              >
                <Globe size={13} className="mr-1" /> Publish
              </Button>
            )}
            {previewItem?.status === "published" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => { if (previewItem) { handleAction(previewItem.id, "unpublish"); setPreviewItem(null); } }}
              >
                <EyeOff size={13} className="mr-1" /> Unpublish
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
