import { useState, useMemo } from "react";
import { Plus, Search, CheckCircle2, XCircle, Clock, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useListClasses, getListClassesQueryKey } from "@workspace/api-client-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const LEAVE_TYPES = ["Sick Leave", "Family Emergency", "Medical Appointment", "Travel", "Other"];
type LeaveStatus = "pending" | "approved" | "rejected";

type LeaveRequest = {
  id: string;
  studentName: string;
  admissionNo: string;
  className: string;
  type: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  appliedAt: string;
  reviewNote?: string;
  guardianName?: string;
};

const DEMO: LeaveRequest[] = [
  { id:"1", studentName:"Zaid Ahmed",    admissionNo:"2024-001", className:"Grade 8-A", type:"Sick Leave",        fromDate:"2026-06-02", toDate:"2026-06-03", reason:"High fever",              status:"approved", appliedAt:"2026-06-01", guardianName:"Ahmed Khan" },
  { id:"2", studentName:"Nadia Bashir",  admissionNo:"2024-042", className:"Grade 7-B", type:"Medical Appointment",fromDate:"2026-06-10", toDate:"2026-06-10", reason:"Dental checkup",          status:"pending",  appliedAt:"2026-06-08", guardianName:"Bashir Hussain" },
  { id:"3", studentName:"Hamza Tariq",   admissionNo:"2024-015", className:"Grade 9-A", type:"Family Emergency",  fromDate:"2026-06-07", toDate:"2026-06-09", reason:"Grandmother hospitalised", status:"approved", appliedAt:"2026-06-06", guardianName:"Tariq Mehmood" },
  { id:"4", studentName:"Fatima Shah",   admissionNo:"2024-088", className:"Grade 6-C", type:"Travel",            fromDate:"2026-06-12", toDate:"2026-06-14", reason:"Family trip",              status:"rejected", appliedAt:"2026-06-09", guardianName:"Shah Jahan", reviewNote:"Academic exam period" },
];

const STATUS_CFG: Record<LeaveStatus, { label: string; color: string; bg: string; icon: typeof Clock }> = {
  pending:  { label:"Pending",  color:"text-yellow-700", bg:"bg-yellow-50 border-yellow-200", icon:Clock },
  approved: { label:"Approved", color:"text-green-700",  bg:"bg-green-50 border-green-200",   icon:CheckCircle2 },
  rejected: { label:"Rejected", color:"text-red-700",    bg:"bg-red-50 border-red-200",        icon:XCircle },
};

const days = (a: string, b: string) => Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1);

type Tab = "requests" | "apply";

export default function StudentLeavePage() {
  const { toast } = useToast();
  const [tab, setTab]             = useState<Tab>("requests");
  const [search, setSearch]       = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [requests, setRequests]   = useState<LeaveRequest[]>(DEMO);
  const [reviewId, setReviewId]   = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [applyForm, setApplyForm] = useState({
    studentName:"", admissionNo:"", className:"", guardianName:"",
    type:LEAVE_TYPES[0], fromDate:"", toDate:"", reason:"",
  });

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const filtered = useMemo(() => requests.filter(r => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (search && !r.studentName.toLowerCase().includes(search.toLowerCase()) && !r.admissionNo.includes(search)) return false;
    return true;
  }), [requests, filterStatus, search]);

  const reviewingRequest = reviewId ? requests.find(r => r.id === reviewId) : null;

  const setStatus = (id: string, status: LeaveStatus) => {
    setRequests(rs => rs.map(r => r.id === id ? { ...r, status, reviewNote } : r));
    setReviewId(null); setReviewNote("");
    toast({ title: `Leave ${status}`, description: `The leave request has been ${status}.` });
  };

  const handleApply = () => {
    if (!applyForm.studentName || !applyForm.fromDate || !applyForm.toDate || !applyForm.reason) {
      toast({ title:"Please fill all required fields", variant:"destructive" }); return;
    }
    setRequests(rs => [{
      id:Date.now().toString(), studentName:applyForm.studentName, admissionNo:applyForm.admissionNo,
      className:applyForm.className, type:applyForm.type, fromDate:applyForm.fromDate, toDate:applyForm.toDate,
      reason:applyForm.reason, status:"pending", appliedAt:new Date().toISOString().slice(0,10),
      guardianName:applyForm.guardianName,
    }, ...rs]);
    setApplyForm({ studentName:"", admissionNo:"", className:"", guardianName:"", type:LEAVE_TYPES[0], fromDate:"", toDate:"", reason:"" });
    setTab("requests");
    toast({ title:"Leave applied", description:"The leave request has been submitted." });
  };

  const pendingCount  = requests.filter(r => r.status === "pending").length;
  const approvedCount = requests.filter(r => r.status === "approved").length;
  const rejectedCount = requests.filter(r => r.status === "rejected").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Leave Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">Review and manage student leave applications</p>
        </div>
        <Button onClick={() => setTab("apply")} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus size={15} /> New Application
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label:"Pending",  value:pendingCount,  bg:"bg-yellow-500", light:"bg-yellow-50", text:"text-yellow-700" },
          { label:"Approved", value:approvedCount, bg:"bg-green-500",  light:"bg-green-50",  text:"text-green-700" },
          { label:"Rejected", value:rejectedCount, bg:"bg-red-500",    light:"bg-red-50",    text:"text-red-700" },
        ].map(({ label, value, bg, light, text }) => (
          <div key={label} className={`${light} rounded-2xl p-5 flex items-center gap-4`}>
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

      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {(["requests","apply"] as Tab[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${tab===t ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-900"}`}>
            {t === "requests" ? `Leave Requests (${requests.length})` : "New Application"}
          </button>
        ))}
      </div>

      {tab === "requests" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="p-4 border-b border-gray-100 flex gap-3">
            <div className="relative flex-1 min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search student name or admission no…" value={search}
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
          </div>
          <div className="divide-y divide-gray-50">
            {filtered.length === 0 && <div className="py-12 text-center text-gray-400">No leave requests found.</div>}
            {filtered.map(r => {
              const cfg = STATUS_CFG[r.status]; const Icon = cfg.icon;
              const d = days(r.fromDate, r.toDate);
              return (
                <div key={r.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {r.studentName.split(" ").map(n=>n[0]).join("").slice(0,2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-800">{r.studentName}</span>
                      <span className="text-xs text-gray-400">{r.admissionNo}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color}`}>
                        <Icon size={11} className="inline mr-1" />{cfg.label}
                      </span>
                    </div>
                    <div className="text-sm text-gray-500 mt-0.5">
                      {r.className} · {r.type} · {r.fromDate} → {r.toDate}
                      <span className="ml-2 font-semibold text-gray-700">({d} day{d!==1?"s":""})</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">{r.reason}{r.guardianName && ` · Guardian: ${r.guardianName}`}</div>
                    {r.reviewNote && <div className="text-xs text-red-500 mt-0.5">Note: {r.reviewNote}</div>}
                  </div>
                  <div className="text-xs text-gray-400 text-right shrink-0">
                    <div>Applied</div>
                    <div className="font-medium text-gray-600">{r.appliedAt}</div>
                  </div>
                  {r.status === "pending" && (
                    <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white gap-1 shrink-0"
                      onClick={() => setReviewId(r.id)}>
                      <CheckCircle2 size={13} /> Review
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "apply" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 max-w-2xl space-y-5">
          <h2 className="font-semibold text-gray-800 flex items-center gap-2"><FileText size={16} className="text-blue-500" /> Student Leave Application</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Student Name *</Label>
              <Input placeholder="Full name" className="mt-1.5" value={applyForm.studentName}
                onChange={e => setApplyForm(f=>({...f,studentName:e.target.value}))} />
            </div>
            <div>
              <Label>Admission No</Label>
              <Input placeholder="2024-001" className="mt-1.5" value={applyForm.admissionNo}
                onChange={e => setApplyForm(f=>({...f,admissionNo:e.target.value}))} />
            </div>
            <div>
              <Label>Class</Label>
              <Select value={applyForm.className} onValueChange={v => setApplyForm(f=>({...f,className:v}))}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes?.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Guardian Name</Label>
              <Input placeholder="Parent/Guardian" className="mt-1.5" value={applyForm.guardianName}
                onChange={e => setApplyForm(f=>({...f,guardianName:e.target.value}))} />
            </div>
          </div>
          <div>
            <Label>Leave Type</Label>
            <Select value={applyForm.type} onValueChange={v => setApplyForm(f=>({...f,type:v}))}>
              <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>{LEAVE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>From *</Label><Input type="date" className="mt-1.5" value={applyForm.fromDate} onChange={e=>setApplyForm(f=>({...f,fromDate:e.target.value}))} /></div>
            <div><Label>To *</Label><Input type="date" className="mt-1.5" value={applyForm.toDate} onChange={e=>setApplyForm(f=>({...f,toDate:e.target.value}))} /></div>
          </div>
          {applyForm.fromDate && applyForm.toDate && applyForm.fromDate <= applyForm.toDate && (
            <p className="text-sm text-blue-600 font-medium">Duration: {days(applyForm.fromDate, applyForm.toDate)} day(s)</p>
          )}
          <div>
            <Label>Reason *</Label>
            <textarea rows={3} placeholder="Reason for leave…" value={applyForm.reason}
              onChange={e => setApplyForm(f=>({...f,reason:e.target.value}))}
              className="mt-1.5 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400" />
          </div>
          <div className="flex gap-3 pt-1">
            <Button onClick={handleApply} className="bg-blue-600 hover:bg-blue-700 text-white">Submit</Button>
            <Button variant="outline" onClick={() => setTab("requests")}>Cancel</Button>
          </div>
        </div>
      )}

      <Dialog open={!!reviewId} onOpenChange={() => { setReviewId(null); setReviewNote(""); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Review Leave Request</DialogTitle></DialogHeader>
          {reviewingRequest && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-2">
                <div><span className="text-gray-500">Student:</span> <span className="font-semibold">{reviewingRequest.studentName}</span> <span className="text-gray-400 ml-1">({reviewingRequest.admissionNo})</span></div>
                <div><span className="text-gray-500">Class:</span> {reviewingRequest.className}</div>
                <div><span className="text-gray-500">Type:</span> {reviewingRequest.type}</div>
                <div><span className="text-gray-500">Period:</span> {reviewingRequest.fromDate} → {reviewingRequest.toDate} ({days(reviewingRequest.fromDate, reviewingRequest.toDate)} days)</div>
                <div><span className="text-gray-500">Reason:</span> {reviewingRequest.reason}</div>
              </div>
              <div>
                <Label>Review Note (optional)</Label>
                <Input placeholder="Add a note…" value={reviewNote} onChange={e=>setReviewNote(e.target.value)} className="mt-1.5" />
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
