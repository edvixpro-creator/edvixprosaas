import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, ExternalLink, FileText, Image, Video, Mail, Layout, Search, RefreshCw } from "lucide-react";

const CATEGORIES = [
  { value: "document",       label: "Document",        icon: FileText,  color: "text-blue-600",   bg: "bg-blue-50",   badge: "bg-blue-100 text-blue-700" },
  { value: "banner",         label: "Banner / Image",  icon: Image,     color: "text-purple-600", bg: "bg-purple-50", badge: "bg-purple-100 text-purple-700" },
  { value: "video",          label: "Video",           icon: Video,     color: "text-red-600",    bg: "bg-red-50",    badge: "bg-red-100 text-red-700" },
  { value: "email_template", label: "Email Template",  icon: Mail,      color: "text-green-600",  bg: "bg-green-50",  badge: "bg-green-100 text-green-700" },
  { value: "template",       label: "Template",        icon: Layout,    color: "text-orange-600", bg: "bg-orange-50", badge: "bg-orange-100 text-orange-700" },
];

function getCat(value: string) {
  return CATEGORIES.find(c => c.value === value) ?? { label: value, icon: FileText, color: "text-gray-600", bg: "bg-gray-50", badge: "bg-gray-100 text-gray-700" };
}

async function downloadResource(resource: any) {
  if (!resource.fileUrl) return;
  try {
    const res = await fetch(resource.fileUrl);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = resource.fileName || resource.title;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    window.open(resource.fileUrl, "_blank");
  }
}

export default function Resources() {
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState("");
  const [catFilter, setCatFilter] = useState("all");

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/affiliate/me/resources");
      if (r.ok) setResources(await r.json());
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const filtered = resources.filter(r =>
    (catFilter === "all" || r.category === catFilter) &&
    (r.title.toLowerCase().includes(search.toLowerCase()) || (r.description ?? "").toLowerCase().includes(search.toLowerCase()))
  );

  const counts = CATEGORIES.map(c => ({ ...c, count: resources.filter(r => r.category === c.value).length }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketing Resources</h1>
          <p className="text-muted-foreground">Download banners, documents, and templates to promote EdvixPro.</p>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="mr-2 h-4 w-4" /> Refresh
        </Button>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setCatFilter("all")}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border ${catFilter === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted"}`}
        >
          All ({resources.length})
        </button>
        {counts.filter(c => c.count > 0).map(c => {
          const Icon = c.icon;
          return (
            <button key={c.value} onClick={() => setCatFilter(c.value)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors border flex items-center gap-1.5 ${catFilter === c.value ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted"}`}
            >
              <Icon size={12} />{c.label} ({c.count})
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search resources…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-40 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {resources.length === 0 ? "No resources available yet. Check back soon." : "No resources match your search."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(r => {
            const cat = getCat(r.category);
            const Icon = cat.icon;
            return (
              <Card key={r.id} className="hover:shadow-md transition-shadow flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <div className={`p-2.5 rounded-lg shrink-0 ${cat.bg}`}>
                      <Icon size={20} className={cat.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-sm font-semibold leading-snug">{r.title}</CardTitle>
                      <Badge className={`${cat.badge} border-0 text-[10px] mt-1 capitalize`}>{cat.label}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 flex flex-col flex-1">
                  {r.description && (
                    <CardDescription className="text-xs mb-3 flex-1">{r.description}</CardDescription>
                  )}
                  {r.fileName && (
                    <p className="text-[11px] text-muted-foreground mb-3 flex items-center gap-1">
                      <FileText size={11} />{r.fileName}
                    </p>
                  )}
                  <div className="flex gap-2 mt-auto pt-2">
                    {r.fileUrl ? (
                      <>
                        <Button size="sm" className="flex-1 h-8 text-xs" onClick={() => downloadResource(r)}>
                          <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                        </Button>
                        <Button size="sm" variant="outline" className="h-8 w-8 p-0" asChild>
                          <a href={r.fileUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={13} />
                          </a>
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="outline" className="flex-1 h-8 text-xs" disabled>
                        No file attached
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
