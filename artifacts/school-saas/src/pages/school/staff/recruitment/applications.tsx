import { useState, useMemo } from "react";
import {
  useListApplications,
  useListJobPostings,
  useCreateApplication,
  useUpdateApplication,
  useDeleteApplication,
  getListApplicationsQueryKey,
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
import { Plus, Search, SlidersHorizontal, Pencil, Trash2, ChevronDown, CalendarCheck } from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; bg: string }> = {
  pending:     { label: "PENDING",     bg: "#f59e0b" },
  shortlisted: { label: "SHORTLISTED", bg: "#3b82f6" },
  interview:   { label: "INTERVIEW",   bg: "#8b5cf6" },
  rejected:    { label: "REJECTED",    bg: "#ef4444" },
  hired:       { label: "HIRED",       bg: "#22c55e" },
};

interface AppForm {
  jobPostingId: string; applicantName: string; email: string;
  phone: string; qualification: string; experience: string;
  coverLetter: string; status: string; notes: string;
}
const EMPTY: AppForm = {
  jobPostingId:"none", applicantName:"", email:"", phone:"",
  qualification:"", experience:"", coverLetter:"", status:"pending", notes:"",
};

export default function ApplicationsPage() {
  const qc = useQueryClient();
  const { data: apps, isLoading } = useListApplications(undefined, { query: { queryKey: getListApplicationsQueryKey() } });
  const { data: jobs } = useListJobPostings({ query: { queryKey: getListJobPostingsQueryKey() } });
  const create = useCreateApplication();
  const update = useUpdateApplication();
  const remove = useDeleteApplication();

  const [search, setSearch]         = useState("");
  const [filterJob, setFilterJob]   = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [advOpen, setAdvOpen]       = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [form, setForm]             = useState<AppForm>(EMPTY);
  const [deleteId, setDeleteId]     = useState<string | null>(null);

  const jobMap = useMemo(() => Object.fromEntries((jobs ?? []).map(j => [j.id, j.title])), [jobs]);

  const filtered = useMemo(() => (apps ?? []).filter(a => {
    const matchJob    = filterJob === "all" || a.jobPostingId === filterJob;
    const matchStatus = filterStatus === "all" || a.status === filterStatus;
    const matchSearch = !search || a.applicantName.toLowerCase().includes(search.toLowerCase());
    return matchJob && matchStatus && matchSearch;
  }), [apps, search, filterJob, filterStatus]);

  function set<K extends keyof AppForm>(k: K, v: string) { setForm(p => ({ ...p, [k]: v })); }
  const sentinel = (v: string) => (v === "none" || v === "" ? null : v);

  function openAdd() { setForm(EMPTY); setEditingId(null); setDialogOpen(true); }
  function openEdit(a: NonNullable<typeof apps>[0]) {
    setForm({
      jobPostingId: a.jobPostingId ?? "none",
      applicantName: a.applicantName, email: a.email ?? "",
      phone: a.phone ?? "", qualification: a.qualification ?? "",
      experience: a.experience ?? "", coverLetter: a.coverLetter ?? "",
      status: a.status, notes: a.notes ?? "",
    });
    setEditingId(a.id); setDialogOpen(true);
  }

  async function handleSubmit() {
    const payload = {
      jobPostingId: sentinel(form.jobPostingId),
      applicantName: form.applicantName,
      email: sentinel(form.email), phone: sentinel(form.phone),
      qualification: sentinel(form.qualification), experience: sentinel(form.experience),
      coverLetter: sentinel(form.coverLetter), status: form.status,
      notes: sentinel(form.notes),
    };
    if (editingId) await update.mutateAsync({ applicationId: editingId, data: payload });
    else await create.mutateAsync({ data: payload });
    await qc.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
    setDialogOpen(false);
  }

  async function handleStatusChange(id: string, status: string) {
    await update.mutateAsync({ applicationId: id, data: { status } as Parameters<typeof update.mutateAsync>[0]["data"] });
    await qc.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
  }

  async function handleDelete() {
    if (!deleteId) return;
    await remove.mutateAsync({ applicationId: deleteId });
    await qc.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
    setDeleteId(null);
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex gap-2">
          <Button onClick={openAdd} className="bg-red-500 hover:bg-red-600 text-white gap-2">
            <Plus size={16} /> Add Application
          </Button>
        </div>

        <div className="bg-white border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={filterJob} onValueChange={setFilterJob}>
              <SelectTrigger className="w-52 bg-white"><SelectValue placeholder="All Jobs" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Jobs</SelectItem>
                {(jobs ?? []).map(j => <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex-1 min-w-[200px] relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search applicant…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button className="bg-green-500 hover:bg-green-600 text-white gap-1"><Search size={15} /> Search</Button>
            <Button variant="outline" onClick={() => setAdvOpen(p => !p)} className="border-teal-500 text-teal-600 hover:bg-teal-50 gap-1">
              <SlidersHorizontal size={15} /> Advance Search
            </Button>
          </div>
          {advOpen && (
            <div className="border-t pt-3 flex gap-3">
              <Button variant="outline" size="sm" onClick={() => { setFilterJob("all"); setFilterStatus("all"); setSearch(""); }} className="text-gray-500">Reset</Button>
            </div>
          )}
          <p className="text-sm text-gray-600">
            <span className="text-red-500 font-semibold">{filtered.length}</span> application{filtered.length !== 1 ? "s" : ""} found
          </p>
        </div>

        {isLoading ? <Skeleton className="h-64 rounded-lg" /> : (
          <div className="rounded-lg overflow-hidden border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#1e2a4a] text-white">
                  <th className="px-3 py-3 text-left font-semibold">Sr.</th>
                  <th className="px-3 py-3 text-left font-semibold">Applicant</th>
                  <th className="px-3 py-3 text-left font-semibold">Applied For</th>
                  <th className="px-3 py-3 text-left font-semibold">Phone</th>
                  <th className="px-3 py-3 text-left font-semibold">Qualification</th>
                  <th className="px-3 py-3 text-left font-semibold">Experience</th>
                  <th className="px-3 py-3 text-left font-semibold">Applied On</th>
                  <th className="px-3 py-3 text-left font-semibold">Status</th>
                  <th className="px-3 py-3 text-left font-semibold">Options</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a, idx) => {
                  const badge = STATUS_CONFIG[a.status] ?? { label: a.status.toUpperCase(), bg: "#6b7280" };
                  return (
                    <tr key={a.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-3 py-2.5 text-gray-500">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div>
                          <div className="font-medium text-blue-600">{a.applicantName}</div>
                          {a.email && <div className="text-xs text-gray-400">{a.email}</div>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-gray-600">{a.jobPostingId ? (jobMap[a.jobPostingId] ?? "-") : "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{a.phone ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{a.qualification ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{a.experience ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-500 text-xs">{new Date(a.appliedAt).toLocaleDateString()}</td>
                      <td className="px-3 py-2.5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="flex items-center gap-1 text-white text-xs font-semibold px-2.5 py-1 rounded" style={{ backgroundColor: badge.bg }}>
                              {badge.label} <ChevronDown size={11} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-36">
                            {Object.entries(STATUS_CONFIG).filter(([v]) => v !== a.status).map(([v, c]) => (
                              <DropdownMenuItem key={v} onClick={() => handleStatusChange(a.id, v)} className="cursor-pointer gap-2">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.bg }} />
                                {c.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(a)} className="p-1.5 hover:bg-gray-100 rounded text-gray-500"><Pencil size={14} /></button>
                          <button onClick={() => setDeleteId(a.id)} className="p-1.5 hover:bg-gray-100 rounded text-red-400"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-400">No applications found</td></tr>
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
              <CalendarCheck size={18} /> {editingId ? "Edit Application" : "Add Application"}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label className="text-sm font-medium">Applied For (Job)</Label>
                <Select value={form.jobPostingId} onValueChange={v => set("jobPostingId", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select a job posting" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None / Walk-in</SelectItem>
                    {(jobs ?? []).filter(j => j.status === "open").map(j => <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Applicant Name *</Label>
                <Input value={form.applicantName} onChange={e => set("applicantName", e.target.value)} placeholder="Full name" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Email</Label>
                <Input type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="email@example.com" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Phone</Label>
                <Input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="03XX XXXXXXX" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Qualification</Label>
                <Input value={form.qualification} onChange={e => set("qualification", e.target.value)} placeholder="e.g. M.Ed, B.Sc" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Experience</Label>
                <Input value={form.experience} onChange={e => set("experience", e.target.value)} placeholder="e.g. 3 years" className="mt-1" />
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
              <div className="col-span-2">
                <Label className="text-sm font-medium">Cover Letter / Notes</Label>
                <Textarea value={form.coverLetter} onChange={e => set("coverLetter", e.target.value)} placeholder="Applicant's cover letter or any notes…" rows={3} className="mt-1 resize-none" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 px-6 py-4 border-t flex-shrink-0">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!form.applicantName || create.isPending || update.isPending} className="bg-green-500 hover:bg-green-600 text-white">
              {editingId ? "Update" : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm p-0 overflow-hidden">
          <DialogHeader className="bg-red-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold">Delete Application</DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">Permanently delete this application? This cannot be undone.</p>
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
