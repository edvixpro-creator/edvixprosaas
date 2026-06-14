import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Pencil, RefreshCw, Upload, FileText, Image, Video, Mail, Layout, ExternalLink, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  { value: "document",       label: "Document",        icon: FileText },
  { value: "banner",         label: "Banner / Image",  icon: Image },
  { value: "video",          label: "Video",           icon: Video },
  { value: "email_template", label: "Email Template",  icon: Mail },
  { value: "template",       label: "Template",        icon: Layout },
];

const CAT_COLORS: Record<string, string> = {
  document:       "bg-blue-100 text-blue-700",
  banner:         "bg-purple-100 text-purple-700",
  video:          "bg-red-100 text-red-700",
  email_template: "bg-green-100 text-green-700",
  template:       "bg-orange-100 text-orange-700",
};

function CatIcon({ cat }: { cat: string }) {
  const found = CATEGORIES.find(c => c.value === cat);
  const Icon = found?.icon ?? FileText;
  return <Icon size={14} />;
}

const EMPTY_FORM = { title: "", description: "", category: "document", fileUrl: "", fileName: "", isActive: true };

export default function ResourcesTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showForm, setShowForm]   = useState(false);
  const [editing, setEditing]     = useState<any>(null);
  const [form, setForm]           = useState({ ...EMPTY_FORM });
  const [saving, setSaving]       = useState(false);
  const [uploading, setUploading] = useState(false);
  const [catFilter, setCatFilter] = useState("all");

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/marketing-resources", { cache: "no-store" });
      if (!r.ok) { toast({ title: "Failed to load resources", variant: "destructive" }); return; }
      setResources(await r.json());
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      // Step 1: Request presigned URL
      const urlRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await urlRes.json();

      // Step 2: Upload file directly to GCS
      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!uploadRes.ok) throw new Error("Upload failed");

      // Step 3: Store the serving path
      const fileUrl = `/api/storage${objectPath}`;
      setForm(f => ({ ...f, fileUrl, fileName: file.name }));
      toast({ title: "File uploaded", description: file.name });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function openAdd() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setShowForm(true);
  }

  function openEdit(r: any) {
    setEditing(r);
    setForm({ title: r.title, description: r.description ?? "", category: r.category, fileUrl: r.fileUrl ?? "", fileName: r.fileName ?? "", isActive: r.isActive });
    setShowForm(true);
  }

  async function save() {
    if (!form.title) { toast({ title: "Title is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = { ...form, fileUrl: form.fileUrl || null, fileName: form.fileName || null };
      const r = editing
        ? await fetch(`/api/marketing-resources/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/marketing-resources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!r.ok) { const e = await r.json(); toast({ title: e.error || "Failed", variant: "destructive" }); return; }
      toast({ title: editing ? "Resource updated" : "Resource added" });
      setShowForm(false);
      await load();
    } catch { toast({ title: "Failed", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function deleteResource(id: string) {
    if (!confirm("Delete this resource? Affiliates will no longer see it.")) return;
    await fetch(`/api/marketing-resources/${id}`, { method: "DELETE" });
    toast({ title: "Deleted" });
    await load();
  }

  async function toggleActive(r: any) {
    await fetch(`/api/marketing-resources/${r.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !r.isActive }),
    });
    await load();
  }

  const filtered = resources.filter(r => catFilter === "all" || r.category === catFilter);

  return (
    <div className="space-y-4 mt-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2">
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-40 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} /></Button>
        </div>
        <Button size="sm" className="bg-[#1e3a5f] text-white" onClick={openAdd}>
          <Plus size={13} className="mr-1" /> Add Resource
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {CATEGORIES.map(cat => {
          const count = resources.filter(r => r.category === cat.value && r.isActive).length;
          return (
            <Card key={cat.value} className="cursor-pointer hover:shadow-sm" onClick={() => setCatFilter(cat.value)}>
              <CardContent className="p-3 flex items-center gap-2">
                <div className={`p-1.5 rounded ${CAT_COLORS[cat.value]}`}><CatIcon cat={cat.value} /></div>
                <div>
                  <p className="text-[11px] text-muted-foreground">{cat.label}</p>
                  <p className="text-sm font-bold">{count}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-14 text-center text-sm text-muted-foreground">
          No resources yet — click "Add Resource" to upload your first one.
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(r => (
            <Card key={r.id} className={`hover:shadow-sm transition-shadow ${!r.isActive ? "opacity-60" : ""}`}>
              <CardContent className="p-3 flex items-center gap-3">
                <div className={`p-2 rounded-lg shrink-0 ${CAT_COLORS[r.category] ?? "bg-gray-100"}`}>
                  <CatIcon cat={r.category} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold truncate">{r.title}</p>
                    <Badge className={`${CAT_COLORS[r.category] ?? "bg-gray-100"} border-0 text-[10px] capitalize`}>
                      {CATEGORIES.find(c => c.value === r.category)?.label ?? r.category}
                    </Badge>
                    {!r.isActive && <Badge variant="outline" className="text-[10px] text-gray-500 border-gray-200">Hidden</Badge>}
                  </div>
                  {r.description && <p className="text-[11px] text-muted-foreground truncate mt-0.5">{r.description}</p>}
                  <div className="flex items-center gap-3 mt-0.5">
                    {r.fileName && <span className="text-[11px] text-muted-foreground">{r.fileName}</span>}
                    <span className="text-[10px] text-muted-foreground">{new Date(r.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <Label className="text-[11px] text-muted-foreground">Active</Label>
                    <Switch checked={r.isActive} onCheckedChange={() => toggleActive(r)} className="scale-75" />
                  </div>
                  {r.fileUrl && (
                    <Button size="sm" variant="outline" className="h-7 w-7 p-0" asChild>
                      <a href={r.fileUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /></a>
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0" onClick={() => openEdit(r)}><Pencil size={12} /></Button>
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-red-500 border-red-200" onClick={() => deleteResource(r.id)}><Trash2 size={12} /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Resource" : "Add Marketing Resource"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Title *</Label>
              <Input className="h-8 text-sm" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. EdvixPro School Brochure" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea className="text-sm min-h-[60px] resize-none" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Brief description for affiliates…" />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">File Upload</Label>
              <div className="flex gap-2">
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect}
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.webp,.mp4,.zip,.txt" />
                <Button type="button" size="sm" variant="outline" className="flex-1 h-8 text-xs" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  {uploading ? <><Loader2 size={12} className="mr-1 animate-spin" />Uploading…</> : <><Upload size={12} className="mr-1" />Choose File</>}
                </Button>
              </div>
              {form.fileName && (
                <p className="text-[11px] text-muted-foreground bg-green-50 border border-green-200 rounded p-2 flex items-center gap-1">
                  <FileText size={11} className="text-green-600" />{form.fileName}
                </p>
              )}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">— or paste a URL —</Label>
                <Input className="h-8 text-sm" placeholder="https://…" value={form.fileUrl} onChange={e => setForm(f => ({ ...f, fileUrl: e.target.value, fileName: f.fileName || e.target.value.split("/").pop() || "" }))} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
              <Label className="text-xs">Visible to affiliates</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button className="bg-[#1e3a5f] text-white" onClick={save} disabled={saving || uploading}>
              {saving ? "Saving…" : editing ? "Update" : "Add Resource"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
