import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Link2, FileText, Video, Image, Search, BookMarked, ExternalLink } from "lucide-react";

interface Resource {
  id: string; title: string; titleUrdu: string | null; type: string; url: string | null;
  description: string | null; language: string; tags: string | null;
  isSharedWithStudents: boolean; isSharedWithParents: boolean; createdAt: string;
}

const TYPES = [
  { value: "link",      label: "Link",      icon: Link2 },
  { value: "document",  label: "Document",  icon: FileText },
  { value: "video",     label: "Video",     icon: Video },
  { value: "image",     label: "Image",     icon: Image },
  { value: "activity",  label: "Activity",  icon: BookMarked },
  { value: "worksheet", label: "Worksheet", icon: FileText },
];
const LANGUAGES = [
  { value: "english", label: "English" },
  { value: "urdu",    label: "اردو (Urdu)" },
  { value: "both",    label: "Both" },
];

const TYPE_COLOR: Record<string, string> = {
  link: "bg-blue-100 text-blue-700", document: "bg-amber-100 text-amber-700",
  video: "bg-red-100 text-red-700", image: "bg-green-100 text-green-700",
  activity: "bg-purple-100 text-purple-700", worksheet: "bg-orange-100 text-orange-700",
};

const EMPTY = { title: "", titleUrdu: "", type: "link", url: "", description: "", language: "english", tags: "", isSharedWithStudents: false, isSharedWithParents: false };

export default function ResourcesPage() {
  const { toast } = useToast();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("");
  const [filterLang, setFilterLang] = useState("");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);

  const load = () => {
    const params = new URLSearchParams();
    if (filterType) params.set("type", filterType);
    if (filterLang) params.set("language", filterLang);
    fetch(`/api/curriculum/resources?${params}`)
      .then(r => r.json()).then(setResources).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [filterType, filterLang]);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setDialogOpen(true); };
  const openEdit   = (r: Resource) => { setEditing(r); setForm(r); setDialogOpen(true); };
  const f = (k: string, v: unknown) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!form.title) { toast({ variant: "destructive", title: "Title required" }); return; }
    setSaving(true);
    const url    = editing ? `/api/curriculum/resources/${editing.id}` : "/api/curriculum/resources";
    const method = editing ? "PUT" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    load(); setDialogOpen(false);
    toast({ title: editing ? "Resource updated" : "Resource added" });
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/curriculum/resources/${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null); load(); toast({ title: "Deleted" });
  };

  const filtered = resources.filter(r =>
    !search || r.title.toLowerCase().includes(search.toLowerCase()) ||
    (r.description || "").toLowerCase().includes(search.toLowerCase()) ||
    (r.tags || "").toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="p-6 space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Resource Library</h2>
          <p className="text-sm text-gray-500">Manage teaching materials, links, and documents</p>
        </div>
        <Button onClick={openCreate} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
          <Plus size={16} /> Add Resource
        </Button>
      </div>

      {/* Search & Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search resources…" className="pl-8 h-8 text-xs" />
        </div>
        <Select value={filterType || "__all"} onValueChange={v => setFilterType(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Types</SelectItem>
            {TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterLang || "__all"} onValueChange={v => setFilterLang(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="Language" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Languages</SelectItem>
            {LANGUAGES.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-14 border-2 border-dashed border-gray-200 rounded-xl">
          <BookMarked size={36} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No resources found</p>
          <Button onClick={openCreate} variant="outline" size="sm" className="mt-3 gap-1.5">
            <Plus size={14} /> Add Resource
          </Button>
        </div>
      )}

      <div className="grid gap-2">
        {filtered.map(r => {
          const TypeIcon = TYPES.find(t => t.value === r.type)?.icon || Link2;
          return (
            <Card key={r.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-3">
                <div className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${TYPE_COLOR[r.type] || "bg-gray-100 text-gray-600"}`}>
                    <TypeIcon size={15} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
                      {r.titleUrdu && <span className="text-xs text-gray-500" dir="rtl">{r.titleUrdu}</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <Badge className={`text-[10px] ${TYPE_COLOR[r.type] || ""}`}>{r.type}</Badge>
                      <span className="text-[10px] text-gray-400">{LANGUAGES.find(l => l.value === r.language)?.label}</span>
                      {r.isSharedWithStudents && <Badge className="text-[10px] bg-green-100 text-green-700">Students</Badge>}
                      {r.isSharedWithParents && <Badge className="text-[10px] bg-teal-100 text-teal-700">Parents</Badge>}
                      {r.tags && r.tags.split(",").slice(0, 3).map(tag => (
                        <span key={tag} className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{tag.trim()}</span>
                      ))}
                    </div>
                    {r.description && <p className="text-xs text-gray-500 truncate mt-0.5">{r.description}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {r.url && (
                      <a href={r.url} target="_blank" rel="noreferrer">
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <ExternalLink size={13} className="text-indigo-400" />
                        </Button>
                      </a>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}>
                      <Pencil size={13} className="text-gray-400" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteTarget(r)}>
                      <Trash2 size={13} className="text-red-400" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit Resource" : "Add Resource"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Title (English) *</Label>
              <Input value={String(form.title || "")} onChange={e => f("title", e.target.value)} placeholder="Resource title" />
            </div>
            <div>
              <Label className="text-xs">عنوان (Urdu)</Label>
              <Input value={String(form.titleUrdu || "")} onChange={e => f("titleUrdu", e.target.value)} dir="rtl" className="text-right" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Type</Label>
                <Select value={String(form.type || "link")} onValueChange={v => f("type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Language</Label>
                <Select value={String(form.language || "english")} onValueChange={v => f("language", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{LANGUAGES.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">URL / Link</Label>
              <Input value={String(form.url || "")} onChange={e => f("url", e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <Label className="text-xs">Description</Label>
              <Textarea value={String(form.description || "")} onChange={e => f("description", e.target.value)} rows={2} />
            </div>
            <div>
              <Label className="text-xs">Tags (comma-separated)</Label>
              <Input value={String(form.tags || "")} onChange={e => f("tags", e.target.value)} placeholder="math, grade5, chapter3" />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={Boolean(form.isSharedWithStudents)} onCheckedChange={v => f("isSharedWithStudents", v)} />
                <Label className="text-xs">Share with Students</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={Boolean(form.isSharedWithParents)} onCheckedChange={v => f("isSharedWithParents", v)} />
                <Label className="text-xs">Share with Parents</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700">
              {saving ? "Saving…" : editing ? "Update" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={o => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete resource?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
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
