import { useState, useMemo } from "react";
import {
  useListJobPostings,
  useCreateJobPosting,
  useUpdateJobPosting,
  useDeleteJobPosting,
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
import { Plus, Search, SlidersHorizontal, Pencil, Trash2, ChevronDown, Briefcase } from "lucide-react";

const DEPARTMENTS = ["Administration","Teaching","Science","Mathematics","Languages","Arts","Physical Education","Library","Accounts","IT","Support Staff"];
const DESIGNATIONS = ["Director","Principal","Vice Principal","Head Teacher","Teacher","Librarian","Lab Assistant","Accountant","Clerk","Security Guard","Peon"];
const EMP_TYPES = ["Permanent","Contractual","Visiting","Probationary","Part-Time"];

const STATUS_CONFIG: Record<string, { label: string; bg: string }> = {
  open:   { label: "OPEN",   bg: "#22c55e" },
  closed: { label: "CLOSED", bg: "#ef4444" },
  draft:  { label: "DRAFT",  bg: "#f59e0b" },
};

interface JobForm {
  title: string; department: string; designation: string;
  description: string; requirements: string;
  status: string; deadline: string; vacancies: string;
  employmentType: string; salaryFrom: string; salaryTo: string;
}
const EMPTY: JobForm = {
  title:"", department:"none", designation:"none",
  description:"", requirements:"",
  status:"open", deadline:"", vacancies:"1",
  employmentType:"none", salaryFrom:"", salaryTo:"",
};

export default function JobPostingsPage() {
  const qc = useQueryClient();
  const { data: jobs, isLoading } = useListJobPostings({ query: { queryKey: getListJobPostingsQueryKey() } });
  const create = useCreateJobPosting();
  const update = useUpdateJobPosting();
  const remove = useDeleteJobPosting();

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [advOpen, setAdvOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<JobForm>(EMPTY);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => (jobs ?? []).filter(j => {
    const matchStatus = filterStatus === "all" || j.status === filterStatus;
    const matchSearch = !search || j.title.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  }), [jobs, search, filterStatus]);

  function set<K extends keyof JobForm>(k: K, v: string) { setForm(p => ({ ...p, [k]: v })); }

  function openAdd() { setForm(EMPTY); setEditingId(null); setDialogOpen(true); }
  function openEdit(j: NonNullable<typeof jobs>[0]) {
    setForm({
      title: j.title, department: j.department ?? "none", designation: j.designation ?? "none",
      description: j.description ?? "", requirements: j.requirements ?? "",
      status: j.status, deadline: j.deadline ?? "", vacancies: String(j.vacancies),
      employmentType: j.employmentType ?? "none", salaryFrom: j.salaryFrom ?? "", salaryTo: j.salaryTo ?? "",
    });
    setEditingId(j.id); setDialogOpen(true);
  }

  const sentinel = (v: string) => (v === "none" || v === "" ? null : v);

  async function handleSubmit() {
    const payload = {
      title: form.title,
      department: sentinel(form.department), designation: sentinel(form.designation),
      description: sentinel(form.description), requirements: sentinel(form.requirements),
      status: form.status, deadline: sentinel(form.deadline),
      vacancies: parseInt(form.vacancies) || 1,
      employmentType: sentinel(form.employmentType),
      salaryFrom: sentinel(form.salaryFrom), salaryTo: sentinel(form.salaryTo),
    };
    if (editingId) await update.mutateAsync({ jobPostingId: editingId, data: payload });
    else await create.mutateAsync({ data: payload });
    await qc.invalidateQueries({ queryKey: getListJobPostingsQueryKey() });
    setDialogOpen(false);
  }

  async function handleStatusChange(id: string, status: string) {
    await update.mutateAsync({ jobPostingId: id, data: { status } as Parameters<typeof update.mutateAsync>[0]["data"] });
    await qc.invalidateQueries({ queryKey: getListJobPostingsQueryKey() });
  }

  async function handleDelete() {
    if (!deleteId) return;
    await remove.mutateAsync({ jobPostingId: deleteId });
    await qc.invalidateQueries({ queryKey: getListJobPostingsQueryKey() });
    setDeleteId(null);
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button onClick={openAdd} className="bg-red-500 hover:bg-red-600 text-white gap-2">
            <Plus size={16} /> Post New Job
          </Button>
        </div>

        <div className="bg-white border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex-1 min-w-[200px] relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search job title…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button className="bg-green-500 hover:bg-green-600 text-white gap-1"><Search size={15} /> Search</Button>
            <Button variant="outline" onClick={() => setAdvOpen(p => !p)} className="border-teal-500 text-teal-600 hover:bg-teal-50 gap-1">
              <SlidersHorizontal size={15} /> Advance Search
            </Button>
          </div>
          {advOpen && (
            <div className="border-t pt-3 flex gap-3">
              <Button variant="outline" size="sm" onClick={() => { setFilterStatus("all"); setSearch(""); }} className="text-gray-500">Reset</Button>
            </div>
          )}
          <p className="text-sm text-gray-600">
            <span className="text-red-500 font-semibold">{filtered.length}</span> job posting{filtered.length !== 1 ? "s" : ""} found
          </p>
        </div>

        {isLoading ? <Skeleton className="h-64 rounded-lg" /> : (
          <div className="rounded-lg overflow-hidden border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#1e2a4a] text-white">
                  <th className="px-3 py-3 text-left font-semibold">Sr.</th>
                  <th className="px-3 py-3 text-left font-semibold">Job Title</th>
                  <th className="px-3 py-3 text-left font-semibold">Department</th>
                  <th className="px-3 py-3 text-left font-semibold">Designation</th>
                  <th className="px-3 py-3 text-left font-semibold">Type</th>
                  <th className="px-3 py-3 text-left font-semibold">Vacancies</th>
                  <th className="px-3 py-3 text-left font-semibold">Deadline</th>
                  <th className="px-3 py-3 text-left font-semibold">Salary Range</th>
                  <th className="px-3 py-3 text-left font-semibold">Status</th>
                  <th className="px-3 py-3 text-left font-semibold">Options</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((j, idx) => {
                  const badge = STATUS_CONFIG[j.status] ?? { label: j.status.toUpperCase(), bg: "#6b7280" };
                  return (
                    <tr key={j.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-3 py-2.5 text-gray-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-blue-600">{j.title}</td>
                      <td className="px-3 py-2.5 text-gray-600">{j.department ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{j.designation ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">{j.employmentType ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-700 text-center">{j.vacancies}</td>
                      <td className="px-3 py-2.5 text-gray-600">{j.deadline ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-600">
                        {j.salaryFrom || j.salaryTo ? `${j.salaryFrom ?? "?"} – ${j.salaryTo ?? "?"}` : "-"}
                      </td>
                      <td className="px-3 py-2.5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="flex items-center gap-1 text-white text-xs font-semibold px-2.5 py-1 rounded" style={{ backgroundColor: badge.bg }}>
                              {badge.label} <ChevronDown size={11} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-32">
                            {["open","closed","draft"].filter(s => s !== j.status).map(s => (
                              <DropdownMenuItem key={s} onClick={() => handleStatusChange(j.id, s)} className="cursor-pointer capitalize">{s}</DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(j)} className="p-1.5 hover:bg-gray-100 rounded text-gray-500"><Pencil size={14} /></button>
                          <button onClick={() => setDeleteId(j.id)} className="p-1.5 hover:bg-gray-100 rounded text-red-400"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-10 text-center text-gray-400">No job postings found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="bg-green-500 px-6 py-4 flex-shrink-0">
            <DialogTitle className="text-white font-semibold flex items-center gap-2">
              <Briefcase size={18} /> {editingId ? "Edit Job Posting" : "Post New Job"}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label className="text-sm font-medium">Job Title *</Label>
                <Input value={form.title} onChange={e => set("title", e.target.value)} placeholder="e.g. Mathematics Teacher" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Department</Label>
                <Select value={form.department} onValueChange={v => set("department", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select Department" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Designation</Label>
                <Select value={form.designation} onValueChange={v => set("designation", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select Designation" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {DESIGNATIONS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Employment Type</Label>
                <Select value={form.employmentType} onValueChange={v => set("employmentType", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select Type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {EMP_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Vacancies</Label>
                <Input type="number" min="1" value={form.vacancies} onChange={e => set("vacancies", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Salary From</Label>
                <Input value={form.salaryFrom} onChange={e => set("salaryFrom", e.target.value)} placeholder="e.g. 25000" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Salary To</Label>
                <Input value={form.salaryTo} onChange={e => set("salaryTo", e.target.value)} placeholder="e.g. 45000" className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Application Deadline</Label>
                <Input type="date" value={form.deadline} onChange={e => set("deadline", e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label className="text-sm font-medium">Status</Label>
                <Select value={form.status} onValueChange={v => set("status", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Job Description</Label>
                <Textarea value={form.description} onChange={e => set("description", e.target.value)} placeholder="Describe the role, responsibilities…" rows={3} className="mt-1 resize-none" />
              </div>
              <div className="col-span-2">
                <Label className="text-sm font-medium">Requirements</Label>
                <Textarea value={form.requirements} onChange={e => set("requirements", e.target.value)} placeholder="Qualifications, experience, skills…" rows={3} className="mt-1 resize-none" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 px-6 py-4 border-t flex-shrink-0">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!form.title || create.isPending || update.isPending} className="bg-green-500 hover:bg-green-600 text-white">
              {editingId ? "Update" : "Post Job"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm p-0 overflow-hidden">
          <DialogHeader className="bg-red-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold">Delete Job Posting</DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">This will permanently delete the job posting and cannot be undone.</p>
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
