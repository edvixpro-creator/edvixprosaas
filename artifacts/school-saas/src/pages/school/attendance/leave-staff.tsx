import { useState, useMemo } from "react";
import { Plus, Search, Filter, CheckCircle2, XCircle, Clock, FileText, User, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useListStaff, getListStaffQueryKey } from "@workspace/api-client-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const LEAVE_TYPES = ["Annual Leave", "Sick Leave", "Casual Leave", "Maternity Leave", "Unpaid Leave", "Other"];
type LeaveStatus = "pending" | "approved" | "rejected";

type LeaveRequest = {
  id: string;
  staffId: string;
  staffName: string;
  type: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  appliedAt: string;
  reviewNote?: string;
};

const DEMO: LeaveRequest[] = [
  { id:"1", staffId:"s1", staffName:"Ali Hassan",   type:"Sick Leave",   fromDate:"2026-06-02", toDate:"2026-06-03", reason:"Fever and flu",        status:"approved", appliedAt:"2026-06-01" },
  { id:"2", staffId:"s2", staffName:"Sara Khan",    type:"Annual Leave",  fromDate:"2026-06-10", toDate:"2026-06-14", reason:"Family vacation",      status:"pending",  appliedAt:"2026-06-05" },
  { id:"3", staffId:"s3", staffName:"Umar Farooq",  type:"Casual Leave",  fromDate:"2026-06-07", toDate:"2026-06-07", reason:"Personal errand",      status:"rejected", appliedAt:"2026-06-06", reviewNote:"Insufficient notice" },
  { id:"4", staffId:"s4", staffName:"Aisha Malik",  type:"Sick Leave",    fromDate:"2026-06-09", toDate:"2026-06-09", reason:"Doctor appointment",   status:"pending",  appliedAt:"2026-06-08" },
];

const STATUS_CFG: Record<LeaveStatus, { label: string; color: string; bg: string; icon: typeof Clock }> = {
  pending:  { label:"Pending",  color:"text-yellow-700", bg:"bg-yellow-50 border-yellow-200",  icon:Clock },
  approved: { label:"Approved", color:"text-green-700",  bg:"bg-green-50 border-green-200",    icon:CheckCircle2 },
  rejected: { label:"Rejected", color:"text-red-700",    bg:"bg-red-50 border-red-200",        icon:XCircle },
};

const days = (a: string, b: string) => {
  const diff = new Date(b).getTime() - new Date(a).getTime();
  return Math.max(1, Math.round(diff / 86400000) + 1);
};

type Tab = "requests" | "apply";

export default function StaffLeavePage() {
  const { toast } = useToast();
  const [tab, setTab]             = useState<Tab>("requests");
  const [search, setSearch]       = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType]     = useState("all");
  const [requests, setRequests]   = useState<LeaveRequest[]>(DEMO);
  const [reviewId, setReviewId]   = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [applyForm, setApplyForm] = useState({
    staffId: "", type: LEAVE_TYPES[0], fromDate: "", toDate: "", reason: "",
  });

  const { data: staffList } = useListStaff({ query: { queryKey: getListStaffQueryKey() } });

  const filtered = useMemo(() => requests.filter(r => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (filterType   !== "all" && r.type   !== filterType)   return false;
    if (search && !r.staffName.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [requests, filterStatus, filterType, search]);

  const reviewingRequest = reviewId ? requests.find(r => r.id === reviewId) : null;

  const setStatus = (id: string, status: LeaveStatus) => {
    setRequests(rs => rs.map(r => r.id === id ? { ...r, status, reviewNote } : r));
    setReviewId(null); setReviewNote("");
    toast({ title: `Leave ${status}`, description: `The leave request has been ${status}.` });
  };

  const handleApply = () => {
    if (!applyForm.staffId || !applyForm.fromDate || !applyForm.toDate || !applyForm.reason) {
      toast({ title: "Please fill all fields", variant: "destructive" }); return;
    }
    const member = staffList?.find(s => s.id === applyForm.staffId);
    const newReq: LeaveRequest = {
      id: Date.now().toString(),
      staffId: applyForm.staffId,
      staffName: member ? `${member.firstName} ${member.lastName}` : "Unknown",
      type: applyForm.type,
      fromDate: applyForm.fromDate,
      toDate: applyForm.toDate,
      reason: applyForm.reason,
      status: "pending",
      appliedAt: new Date().toISOString().slice(0, 10),
    };
    setRequests(rs => [newReq, ...rs]);
    setApplyForm({ staffId:"", type:LEAVE_TYPES[0], fromDate:"", toDate:"", reason:"" });
    setTab("requests");
    toast({ title: "Leave applied", description: "The leave request has been submitted for review." });
  };

  const pendingCount  = requests.filter(r => r.status === "pending").length;
  const approvedCount = requests.filter(r => r.status === "approved").length;
  const rejectedCount = requests.filter(r => r.status === "rejected").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Leave Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage leave requests and applications</p>
        </div>
        <Button onClick={() => setTab("apply")} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus size={15} /> Apply Leave
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label:"Pending",  value:pendingCount,  bg:"bg-yellow-500", light:"bg-yellow-50", text:"text-yellow-700" },
          { label:"Approved", value:approvedCount, bg:"bg-green-500",  light:"bg-green-50",  text:"text-green-700" },
          { label:"Rejected", value:rejectedCount, bg:"bg-red-500",    light:"bg-red-50",    text:"text-red-700" },
        ].map(({ label, value, bg, light, text }) => (
          <div key={label} className={`${light} rounded-2xl border border-transparent p-5 flex items-center gap-4`}>
            <div className={`${bg} w-12 h-12 rounded-xl flex items-center justify-center shrink-0`}>
              <span className="text-white text-xl font-bold">{value}</span>
            </div>
            <div>
              <div className={`text-lg font-bold ${text}`}>{value}</div>
              <div className="text-sm text-gray-600">{label} Requests</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {(["requests","apply"] as Tab[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${tab===t ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-900"}`}>
            {t === "requests" ? `Leave Requests (${requests.length})` : "Apply Leave"}
          </button>
        ))}
      </div>

      {/* Requests tab */}
      {tab === "requests" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          {/* Filters */}
          <div className="p-4 border-b border-gray-100 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search staff name…" value={search}
                onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {LEAVE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          <div className="divide-y divide-gray-50">
            {filtered.length === 0 && (
              <div className="py-12 text-center text-gray-400">No leave requests found.</div>
            )}
            {filtered.map(r => {
              const cfg = STATUS_CFG[r.status];
              const Icon = cfg.icon;
              const d = days(r.fromDate, r.toDate);
              return (
                <div key={r.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {r.staffName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0,2)}
                  </div>
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-800">{r.staffName}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color}`}>
                        <Icon size={11} className="inline mr-1" />{cfg.label}
                      </span>
                    </div>
                    <div className="text-sm text-gray-500 mt-0.5">
                      {r.type} · {r.fromDate} → {r.toDate}
                      <span className="ml-2 font-semibold text-gray-700">({d} day{d!==1?"s":""})</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5 truncate">{r.reason}</div>
                    {r.reviewNote && (
                      <div className="text-xs text-red-500 mt-0.5">Review note: {r.reviewNote}</div>
                    )}
                  </div>
                  {/* Applied date */}
                  <div className="text-xs text-gray-400 text-right shrink-0">
                    <div>Applied</div>
                    <div className="font-medium text-gray-600">{r.appliedAt}</div>
                  </div>
                  {/* Actions for pending */}
                  {r.status === "pending" && (
                    <div className="flex gap-2 shrink-0">
                      <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white gap-1"
                        onClick={() => { setReviewId(r.id); }}>
                        <CheckCircle2 size={13} /> Review
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Apply tab */}
      {tab === "apply" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 max-w-2xl space-y-5">
          <h2 className="font-semibold text-gray-800 flex items-center gap-2"><FileText size={16} className="text-blue-500" /> New Leave Application</h2>
          <div className="space-y-4">
            <div>
              <Label>Staff Member</Label>
              <Select value={applyForm.staffId} onValueChange={v => setApplyForm(f => ({ ...f, staffId: v }))}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select staff member" /></SelectTrigger>
                <SelectContent>
                  {staffList?.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Leave Type</Label>
              <Select value={applyForm.type} onValueChange={v => setApplyForm(f => ({ ...f, type: v }))}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>{LEAVE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>From Date</Label>
                <Input type="date" className="mt-1.5" value={applyForm.fromDate}
                  onChange={e => setApplyForm(f => ({ ...f, fromDate: e.target.value }))} />
              </div>
              <div>
                <Label>To Date</Label>
                <Input type="date" className="mt-1.5" value={applyForm.toDate}
                  onChange={e => setApplyForm(f => ({ ...f, toDate: e.target.value }))} />
              </div>
            </div>
            {applyForm.fromDate && applyForm.toDate && applyForm.fromDate <= applyForm.toDate && (
              <p className="text-sm text-blue-600 font-medium">
                Duration: {days(applyForm.fromDate, applyForm.toDate)} day(s)
              </p>
            )}
            <div>
              <Label>Reason</Label>
              <textarea value={applyForm.reason}
                onChange={e => setApplyForm(f => ({ ...f, reason: e.target.value }))}
                placeholder="Reason for leave request…"
                className="mt-1.5 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
                rows={3} />
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={handleApply} className="bg-blue-600 hover:bg-blue-700 text-white">Submit Application</Button>
              <Button variant="outline" onClick={() => setTab("requests")}>Cancel</Button>
            </div>
          </div>
        </div>
      )}

      {/* Review dialog */}
      <Dialog open={!!reviewId} onOpenChange={() => { setReviewId(null); setReviewNote(""); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Leave Request</DialogTitle>
          </DialogHeader>
          {reviewingRequest && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-2">
                <div><span className="text-gray-500">Staff:</span> <span className="font-semibold">{reviewingRequest.staffName}</span></div>
                <div><span className="text-gray-500">Type:</span> {reviewingRequest.type}</div>
                <div><span className="text-gray-500">Period:</span> {reviewingRequest.fromDate} → {reviewingRequest.toDate} ({days(reviewingRequest.fromDate, reviewingRequest.toDate)} days)</div>
                <div><span className="text-gray-500">Reason:</span> {reviewingRequest.reason}</div>
              </div>
              <div>
                <Label>Review Note (optional)</Label>
                <Input placeholder="Add a note for the staff member…" value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)} className="mt-1.5" />
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white gap-1.5"
                  onClick={() => setStatus(reviewId!, "approved")}>
                  <CheckCircle2 size={14} /> Approve
                </Button>
                <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white gap-1.5"
                  onClick={() => setStatus(reviewId!, "rejected")}>
                  <XCircle size={14} /> Reject
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
