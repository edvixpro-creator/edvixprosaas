import { useState, useMemo } from "react";
import {
  useListInterviews,
  useListJobPostings,
  useCreateInterview,
  useUpdateInterview,
  useDeleteInterview,
  getListInterviewsQueryKey,
  getListJobPostingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Search, SlidersHorizontal, Pencil, Trash2, ChevronDown, Video } from "lucide-react";

const INTERVIEW_TYPES = ["in-person", "online", "phone"];
const STATUS_CONFIG: Record<string, { label: string; bg: string }> = {
  scheduled:  { label: "SCHEDULED",  bg: "#3b82f6" },
  completed:  { label: "COMPLETED",  bg: "#22c55e" },
  cancelled:  { label: "CANCELLED",  bg: "#6b7280" },
  "no-show":  { label: "NO-SHOW",    bg: "#f97316" },
};
const RESULT_CONFIG: Record<string, { label: string; color: string }> = {
  pending: { label: "Pending", color: "#f59e0b" },
  passed:  { label: "Passed",  color: "#22c55e" },
  failed:  { label: "Failed",  color: "#ef4444" },
};

interface IvForm {
  jobPostingId: string; applicantName: string; jobTitle: string;
  interviewDate: string; interviewTime: string; interviewType: string;
  interviewers: string; venue: string; status: string; result: string; notes: string;
}
const EMPTY: IvForm = {
  jobPostingId:"none", applicantName:"", jobTitle:"",
  interviewDate:"", interviewTime:"", interviewType:"in-person",
  interviewers:"", venue:"", status:"scheduled", result:"pending", notes:"",
};

export default function InterviewsPage() {
  const qc = useQueryClient();
  const { data: interviews, isLoading } = useListInterviews(undefined, { query: { queryKey: getListInterviewsQueryKey() } });
  const { data: jobs } = useListJobPostings({ query: { queryKey: getListJobPostingsQueryKey() } });
  const create = useCreateInterview();
  const update = useUpdateInterview();
  const remove = useDeleteInterview();

  const [search, setSearch]         = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterResult, setFilterResult] = useState("all");
  const [advOpen, setAdvOpen]       = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [form, setForm]             = useState<IvForm>(EMPTY);
  const [deleteId, setDeleteId]     = useState<string | null>(null);

  const filtered = useMemo(() => (interviews ?? []).filter(iv => {
    const matchStatus = filterStatus === "all" || iv.status === filterStatus;
    const matchResult = filterResult === "all" || iv.result === filterResult;
    const matchSearch = !search || iv.applicantName.toLowerCase().includes(search.toLowerCase()) || (iv.jobTitle ?? "").toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchResult && matchSearch;
  }), [interviews, search, filterStatus, filterResult]);

  function set<K extends keyof IvForm>(k: K, v: string) { setForm(p => ({ ...p, [k]: v })); }
  const sentinel = (v: string) => (v === "none" || v === "" ? null : v);

  function openAdd() { setForm(EMPTY); setEditingId(null); setDialogOpen(true); }
  function openEdit(iv: NonNullable<typeof interviews>[0]) {
    setForm({
      jobPostingId: iv.jobPostingId ?? "none",
      applicantName: iv.applicantName, jobTitle: iv.jobTitle ?? "",
      interviewDate: iv.interviewDate ?? "", interviewTime: iv.interviewTime ?? "",
      interviewType: iv.interviewType, interviewers: iv.interviewers ?? "",
      venue: iv.venue ?? "", status: iv.status, result: iv.result, notes: iv.notes ?? "",
    });
    setEditingId(iv.id); setDialogOpen(true);
  }

  async function handleSubmit() {
    const payload = {
      jobPostingId: sentinel(form.jobPostingId),
      applicantName: form.applicantName, jobTitle: sentinel(form.jobTitle),
      interviewDate: sentinel(form.interviewDate), interviewTime: sentinel(form.interviewTime),
      interviewType: form.interviewType, interviewers: sentinel(form.interviewers),
      venue: sentinel(form.venue), status: form.status, result: form.result,
      notes: sentinel(form.notes),
    };
    if (editingId) await update.mutateAsync({ interviewId: editingId, data: payload });
    else await create.mutateAsync({ data: payload });
    await qc.invalidateQueries({ queryKey: getListInterviewsQueryKey() });
    setDialogOpen(false);
  }

  async function handleStatusChange(id: string, status: string) {
    await update.mutateAsync({ interviewId: id, data: { status } as Parameters<typeof update.mutateAsync>[0]["data"] });
    await qc.invalidateQueries({ queryKey: getListInterviewsQueryKey() });
  }

  async function handleDelete() {
    if (!deleteId) return;
    await remove.mutateAsync({ interviewId: deleteId });
    await qc.invalidateQueries({ queryKey: getListInterviewsQueryKey() });
    setDeleteId(null);
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex gap-2">
          <Button onClick={openAdd} className="bg-red-500 hover:bg-red-600 text-white gap-2">
            <Plus size={16} /> Schedule Interview
          </Button>
        </div>

        <div className="bg-white border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterResult} onValueChange={setFilterResult}>
              <SelectTrigger className="w-36 bg-white"><SelectValue placeholder="All Results" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Results</SelectItem>
                {Object.entries(RESULT_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex-1 min-w-[200px] relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search applicant or job…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button className="bg-green-500 hover:bg-green-600 text-white gap-1"><Search size={15} /> Search</Button>
            <Button variant="outline" onClick={() => setAdvOpen(p => !p)} className="border-teal-500 text-teal-600 hover:bg-teal-50 gap-1">
              <SlidersHorizontal size={15} /> Advance Search
            </Button>
          </div>
          {advOpen && (
            <div className="border-t pt-3 flex gap-3">
              <Button variant="outline" size="sm" onClick={() => { setFilterStatus("all"); setFilterResult("all"); setSearch(""); }} className="text-gray-500">Reset</Button>
            </div>
          )}
          <p className="text-sm text-gray-600">
            <span className="text-red-500 font-semibold">{filtered.length}</span> interview{filtered.length !== 1 ? "s" : ""} found
          </p>
        </div>

        {isLoading ? <Skeleton className="h-64 rounded-lg" /> : (
          <div className="rounded-lg overflow-hidden border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#1e2a4a] text-white">
                  <th className="px-3 py-3 text-left font-semibold">Sr.</th>
                  <th className="px-3 py-3 text-left font-semibold">Applicant</th>
                  <th className="px-3 py-3 text-left font-semibold">Job Title</th>
                  <th className="px-3 py-3 text-left font-semibold">Date & Time</th>
                  <th className="px-3 py-3 text-left font-semibold">Type</th>
                  <th className="px-3 py-3 text-left font-semibold">Venue / Link</th>
                  <th className="px-3 py-3 text-left font-semibold">Interviewers</th>
                  <th className="px-3 py-3 text-left font-semibold">Result</th>
                  <th className="px-3 py-3 text-left font-semibold">Status</th>
                  <th className="px-3 py-3 text-left font-semibold">Options</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((iv, idx) => {
                  const badge  = STATUS_CONFIG[iv.status]  ?? { label: iv.status.toUpperCase(),  bg: "#6b7280" };
                  const result = RESULT_CONFIG[iv.result]  ?? { label: iv.result,  color: "#6b7280" };
                  return (
                    <tr key={iv.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-3 py-2.5 text-gray-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-blue-600">{iv.applicantName}</td>
                      <td className="px-3 py-2.5 text-gray-600">{iv.jobTitle ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">
                        <div>{iv.interviewDate ?? "-"}</div>
                        {iv.interviewTime && <div className="text-xs text-gray-400">{iv.interviewTime}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="capitalize text-gray-600">{iv.interviewType}</span>
                      </td>
                      <td className="px-3 py-2.5 text-gray-600 max-w-[120px] truncate">{iv.venue ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{iv.interviewers ?? "-"}</td>
                      <td className="px-3 py-2.5">
                        <span className="text-xs font-semibold" style={{ color: result.color }}>{result.label}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="flex items-center gap-1 text-white text-xs font-semibold px-2.5 py-1 rounded" style={{ backgroundColor: badge.bg }}>
                              {badge.label} <ChevronDown size={11} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-36">
                            {Object.entries(STATUS_CONFIG).filter(([v]) => v !== iv.status).map(([v, c]) => (
                              <DropdownMenuItem key={v} onClick={() => handleStatusChange(iv.id, v)} className="cursor-pointer gap-2">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.bg }} />
                                {c.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(iv)} className="p-1.5 hover:bg-gray-100 rounded text-gray-500"><Pencil size={14} /></button>
                          <button onClick={() => setDeleteId(iv.id)} className="p-1.5 hover:bg-gray-100 rounded text-red-400"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-10 text-center text-gray-400">No interviews scheduled</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="bg-green-500 px-6 py-4 flex-shrink-0">
            <DialogTitle className="text-white font-semibold flex items-center gap-2">
              <Video size={18} /> {editingId ? "Edit Interview" : "Schedule Interview"}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label className="text-sm font-medium">Applied For (Job)</Label>
                <Select value={form.jobPostingId} onValueChange={v => { set("jobPostingId", v); const j = (jobs ?? []).find(j => j.id === v); if (j) set("jobTitle", j.title); }}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select a job posting" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None / Walk-in</SelectItem>
                    {(jobs ?? []).map(j => <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Applicant Name *</Label>
                <Input value={form.applicantName} onChange={e => set("applicantName", e.target.value)} placeholder="Full name" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Job Title</Label>
                <Input value={form.jobTitle} onChange={e => set("jobTitle", e.target.value)} placeholder="Position being interviewed for" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Interview Date</Label>
                <Input type="date" value={form.interviewDate} onChange={e => set("interviewDate", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Interview Time</Label>
                <Input type="time" value={form.interviewTime} onChange={e => set("interviewTime", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Interview Type</Label>
                <Select value={form.interviewType} onValueChange={v => set("interviewType", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {INTERVIEW_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Venue / Link</Label>
                <Input value={form.venue} onChange={e => set("venue", e.target.value)} placeholder="Room, address or meeting URL" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Interviewers</Label>
                <Input value={form.interviewers} onChange={e => set("interviewers", e.target.value)} placeholder="e.g. Ahmed Khan, Sara Ali" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Status</Label>
                <Select value={form.status} onValueChange={v => set("status", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Result</Label>
                <Select value={form.result} onValueChange={v => set("result", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(RESULT_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Notes</Label>
                <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Interview notes, feedback…" rows={3} className="mt-1 resize-none" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 px-6 py-4 border-t flex-shrink-0">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!form.applicantName || create.isPending || update.isPending} className="bg-green-500 hover:bg-green-600 text-white">
              {editingId ? "Update" : "Schedule"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm p-0 overflow-hidden">
          <DialogHeader className="bg-red-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold">Delete Interview</DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">Permanently delete this interview record? This cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
              <Button onClick={handleDelete} disabled={remove.isPending} className="bg-red-500 hover:bg-red-600 text-white">Delete</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
