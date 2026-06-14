import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, RefreshCw, Building2, Phone, Mail, MapPin, User, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_COLORS: Record<string, string> = {
  new:            "bg-gray-100 text-gray-700",
  contacted:      "bg-blue-100 text-blue-700",
  demo_scheduled: "bg-purple-100 text-purple-700",
  proposal_sent:  "bg-orange-100 text-orange-700",
  converted:      "bg-green-100 text-green-700",
  lost:           "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<string, string> = {
  new:            "New",
  contacted:      "Contacted",
  demo_scheduled: "Demo Scheduled",
  proposal_sent:  "Proposal Sent",
  converted:      "Converted",
  lost:           "Lost",
};

export default function LeadsTab({ onNavigate: _ }: { onNavigate: (t: string) => void }) {
  const { toast } = useToast();
  const [leads, setLeads]     = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusF, setStatusF] = useState("all");
  const [affF, setAffF]       = useState("all");

  async function load() {
    setLoading(true);
    try {
      const r = await fetch("/api/affiliates/leads", { cache: "no-store" });
      if (!r.ok) { toast({ title: "Failed to load leads", variant: "destructive" }); return; }
      setLeads(await r.json());
    } catch { toast({ title: "Failed to load", variant: "destructive" }); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function updateStatus(id: string, status: string) {
    try {
      const r = await fetch(`/api/affiliates/leads/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!r.ok) throw new Error();
      toast({ title: `Lead marked as ${STATUS_LABELS[status] ?? status}` });
      await load();
    } catch { toast({ title: "Failed to update", variant: "destructive" }); }
  }

  const uniqueAffiliates = Array.from(new Map(leads.map(l => [l.affiliateId, l.affiliateName])).entries());

  const filtered = leads.filter(l =>
    (statusF === "all" || l.status === statusF) &&
    (affF    === "all" || l.affiliateId === affF) &&
    (
      l.schoolName?.toLowerCase().includes(search.toLowerCase()) ||
      l.contactPerson?.toLowerCase().includes(search.toLowerCase()) ||
      l.city?.toLowerCase().includes(search.toLowerCase()) ||
      l.affiliateName?.toLowerCase().includes(search.toLowerCase())
    )
  );

  const counts = {
    total:     leads.length,
    converted: leads.filter(l => l.status === "converted").length,
    new:       leads.filter(l => l.status === "new").length,
    pipeline:  leads.filter(l => ["contacted","demo_scheduled","proposal_sent"].includes(l.status)).length,
  };

  return (
    <div className="space-y-4 mt-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Leads",   value: counts.total,     color: "text-[#1e3a5f]", bg: "bg-blue-50" },
          { label: "New",           value: counts.new,       color: "text-gray-700",  bg: "bg-gray-50" },
          { label: "In Pipeline",   value: counts.pipeline,  color: "text-purple-600",bg: "bg-purple-50" },
          { label: "Converted",     value: counts.converted, color: "text-green-600", bg: "bg-green-50" },
        ].map(({ label, value, color, bg }) => (
          <Card key={label}><CardContent className={`p-4 ${bg}`}>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </CardContent></Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 justify-between">
        <div className="flex gap-2 flex-1 min-w-0 flex-wrap">
          <div className="relative flex-1 max-w-xs min-w-[160px]">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8 h-8 text-xs" placeholder="Search school, contact, city…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={statusF} onValueChange={setStatusF}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={affF} onValueChange={setAffF}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Affiliates</SelectItem>
              {uniqueAffiliates.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" variant="outline" onClick={load}><RefreshCw size={13} /></Button>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-14 text-center text-sm text-muted-foreground">
          No leads found{search || statusF !== "all" ? " matching your filters" : " — affiliates haven't added any leads yet"}
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(l => (
            <Card key={l.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-3">
                <div className="flex items-start gap-3">
                  <div className="bg-blue-50 p-2 rounded-lg shrink-0 mt-0.5">
                    <Building2 size={15} className="text-[#1e3a5f]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold">{l.schoolName}</p>
                      <Badge className={`${STATUS_COLORS[l.status] ?? "bg-gray-100 text-gray-600"} border-0 text-[10px]`}>
                        {STATUS_LABELS[l.status] ?? l.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                      {l.contactPerson && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><User size={10} />{l.contactPerson}</span>}
                      {l.phone         && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Phone size={10} />{l.phone}</span>}
                      {l.email         && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Mail size={10} />{l.email}</span>}
                      {l.city          && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><MapPin size={10} />{l.city}</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[11px] text-blue-700 font-medium">by {l.affiliateName}</span>
                      <span className="text-[10px] text-muted-foreground">{new Date(l.createdAt).toLocaleDateString()}</span>
                      {l.notes && <span className="text-[10px] text-muted-foreground italic truncate max-w-[200px]">{l.notes}</span>}
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col gap-1 items-end">
                    {l.status !== "converted" && l.status !== "lost" && (
                      <Button size="sm" variant="outline" className="h-7 text-[11px] text-green-700 border-green-200 hover:bg-green-50"
                        onClick={() => updateStatus(l.id, "converted")}>
                        <CheckCircle2 size={11} className="mr-1" />Mark Converted
                      </Button>
                    )}
                    <Select value={l.status} onValueChange={(v) => updateStatus(l.id, v)}>
                      <SelectTrigger className="h-6 text-[11px] w-36 border-dashed"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(STATUS_LABELS).map(([v, label]) => <SelectItem key={v} value={v} className="text-xs">{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
