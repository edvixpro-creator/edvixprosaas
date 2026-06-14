import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Staff } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Search, User, Banknote, TrendingUp, Shield, CreditCard,
  Calendar, Phone, Mail, MapPin, Building2, Clock, UserCheck, Plus,
  ChevronRight, Briefcase, BarChart3, CheckCircle2, XCircle, AlertCircle,
} from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

const fmt = (n?: number | null) => "Rs " + Math.round(n ?? 0).toLocaleString("en-PK");
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function monthLabel(m: string) {
  const [y, mo] = m.split("-");
  return `${MONTHS[parseInt(mo) - 1]} ${y}`;
}
function yearsOfService(joinedAt?: string | null) {
  if (!joinedAt) return "—";
  const diff = (Date.now() - new Date(joinedAt).getTime()) / (1000 * 60 * 60 * 24 * 365);
  if (diff < 1) return `${Math.round(diff * 12)} months`;
  return `${diff.toFixed(1)} years`;
}

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700",
  reviewed: "bg-blue-100 text-blue-700",
  approved: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
};

interface Props { staff: Staff[] }

const ACCENT_PALETTES = [
  ["#1e3a5f", "#2563eb", "#10b981", "#f59e0b"],
  ["#7c3aed", "#2563eb", "#0ea5e9", "#f59e0b"],
  ["#0f766e", "#2563eb", "#8b5cf6", "#f43f5e"],
  ["#b45309", "#1e3a5f", "#10b981", "#6366f1"],
  ["#be123c", "#1e3a5f", "#0891b2", "#65a30d"],
];

// ── Staff List ────────────────────────────────────────────────────────────────
function StaffList({ staff, onSelect }: { staff: Staff[]; onSelect: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return staff.filter(
      (s: any) =>
        !q ||
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        (s.designation ?? "").toLowerCase().includes(q) ||
        (s.department ?? "").toLowerCase().includes(q) ||
        (s.employeeId ?? "").toLowerCase().includes(q)
    );
  }, [staff, search]);

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
        <Input
          placeholder="Search by name, designation, department..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {filtered.map((s: any, idx: number) => {
          const initials = `${s.firstName?.[0] ?? ""}${s.lastName?.[0] ?? ""}`.toUpperCase();
          const palette = ACCENT_PALETTES[idx % ACCENT_PALETTES.length];
          const headerColor = palette[0];
          const isActive = (s.status ?? "active") === "active";
          return (
            <button
              key={s.id}
              onClick={() => onSelect(s.id)}
              className="group relative flex flex-col bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md hover:-translate-y-0.5 transition-all text-left w-full"
            >
              {/* Colored header */}
              <div className="relative h-20 flex items-center justify-center" style={{ backgroundColor: headerColor }}>
                <div
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <ChevronRight size={13} className="text-white" />
                </div>
              </div>

              {/* Avatar — straddles header/body */}
              <div className="relative flex justify-center" style={{ marginTop: "-28px" }}>
                {s.photoUrl ? (
                  <img
                    src={s.photoUrl}
                    alt={`${s.firstName} ${s.lastName}`}
                    className="w-14 h-14 rounded-full border-4 border-white object-cover shadow-sm"
                  />
                ) : (
                  <div
                    className="w-14 h-14 rounded-full border-4 border-white flex items-center justify-center text-white font-bold text-base shadow-sm"
                    style={{ backgroundColor: headerColor }}
                  >
                    {initials || <User size={20} />}
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="flex flex-col items-center px-3 pt-2 pb-3 flex-1">
                <p className="font-bold text-sm text-gray-900 text-center leading-tight mt-1 line-clamp-2">
                  {s.firstName} {s.lastName}
                </p>
                <div className="w-8 border-t border-gray-200 my-1.5" />
                <p className="text-xs text-gray-500 text-center line-clamp-1">{s.designation || s.department || "—"}</p>
                <p className="text-xs text-gray-400 text-center line-clamp-1 mt-0.5">{s.department ?? ""}</p>
                <div className="mt-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${isActive ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-50 text-gray-500 border-gray-200"}`}>
                    {isActive ? "Active" : (s.status ?? "Active")}
                  </span>
                </div>
              </div>

              {/* Accent bar */}
              <div className="flex h-1.5 w-full">
                {palette.map((color, i) => (
                  <div key={i} className="flex-1" style={{ backgroundColor: color }} />
                ))}
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            <User size={40} className="mx-auto mb-2 opacity-30" />
            <p>No staff found matching "{search}"</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Add Increment Dialog ──────────────────────────────────────────────────────
function AddIncrementDialog({
  open, onClose, staffId, currentSalary, onSuccess,
}: {
  open: boolean; onClose: () => void; staffId: string; currentSalary: number; onSuccess: () => void;
}) {
  const { toast } = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    incrementDate: today,
    incrementType: "fixed" as "fixed" | "percentage",
    incrementValue: "",
    reason: "",
    approvedBy: "",
    remarks: "",
  });

  const newSalary = useMemo(() => {
    const val = parseFloat(form.incrementValue) || 0;
    if (form.incrementType === "fixed") return currentSalary + val;
    return currentSalary + (currentSalary * val) / 100;
  }, [form.incrementValue, form.incrementType, currentSalary]);

  const mut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/staff-profiles/${staffId}/increments`, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          incrementValue: parseFloat(form.incrementValue) || 0,
          previousSalary: currentSalary,
          newSalary,
        }),
      }),
    onSuccess: () => {
      toast({ title: "Increment added", description: `New salary: ${fmt(newSalary)}` });
      onSuccess();
      onClose();
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp size={18} className="text-[#1e3a5f]" /> Add Salary Increment
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Increment Date</Label>
              <Input type="date" value={form.incrementDate} onChange={(e) => set("incrementDate", e.target.value)} />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.incrementType} onValueChange={(v) => set("incrementType", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed Amount</SelectItem>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Previous Salary</Label>
              <Input value={fmt(currentSalary)} disabled className="bg-gray-50" />
            </div>
            <div>
              <Label>{form.incrementType === "percentage" ? "Increment %" : "Increment Amount"}</Label>
              <Input
                type="number"
                placeholder={form.incrementType === "percentage" ? "e.g. 10" : "e.g. 5000"}
                value={form.incrementValue}
                onChange={(e) => set("incrementValue", e.target.value)}
              />
            </div>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
            <p className="text-xs text-green-700">New Salary</p>
            <p className="text-xl font-bold text-green-800">{fmt(newSalary)}</p>
          </div>
          <div>
            <Label>Reason</Label>
            <Input placeholder="e.g. Annual increment, promotion..." value={form.reason} onChange={(e) => set("reason", e.target.value)} />
          </div>
          <div>
            <Label>Approved By</Label>
            <Input placeholder="Principal / HR Manager" value={form.approvedBy} onChange={(e) => set("approvedBy", e.target.value)} />
          </div>
          <div>
            <Label>Remarks</Label>
            <Textarea rows={2} placeholder="Additional remarks..." value={form.remarks} onChange={(e) => set("remarks", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => mut.mutate()} disabled={mut.isPending || !form.incrementValue} className="bg-[#1e3a5f] hover:bg-[#162d4a]">
            {mut.isPending ? "Saving…" : "Add Increment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Staff Profile Detail ──────────────────────────────────────────────────────
function StaffProfileDetail({ staffId, allStaff, onBack }: { staffId: string; allStaff: Staff[]; onBack: () => void }) {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [incrementOpen, setIncrementOpen] = useState(false);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["staff-profile", staffId],
    queryFn: () => apiFetch(`/api/staff-profiles/${staffId}`),
  });
  const { data: payments = [] } = useQuery({
    queryKey: ["staff-payments", staffId],
    queryFn: () => apiFetch(`/api/staff-profiles/${staffId}/payment-history`),
  });
  const { data: increments = [] } = useQuery({
    queryKey: ["staff-increments", staffId],
    queryFn: () => apiFetch(`/api/staff-profiles/${staffId}/increments`),
  });
  const { data: attSummary } = useQuery({
    queryKey: ["staff-att-summary", staffId],
    queryFn: () => apiFetch(`/api/staff-profiles/${staffId}/attendance-summary`),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-4 gap-3">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      </div>
    );
  }

  const s = profile ?? {};
  const ss = s.salaryStructure ?? {};
  const fullName = `${s.firstName ?? ""} ${s.lastName ?? ""}`.trim();
  const initials = `${s.firstName?.[0] ?? ""}${s.lastName?.[0] ?? ""}`.toUpperCase();
  const gross = (ss.basicSalary ?? 0) + (ss.houseRent ?? 0) + (ss.medicalAllowance ?? 0) + (ss.conveyanceAllowance ?? 0) + (ss.specialAllowance ?? 0) + (ss.otherAllowance ?? 0);
  const totalDeductions = (ss.incomeTax ?? 0) + (ss.providentFund ?? 0) + (ss.eobiContribution ?? 0) + (ss.otherDeduction ?? 0);
  const net = gross - totalDeductions;
  const lastPaid = (payments as any[]).find((p: any) => p.status === "paid");

  const StatCard = ({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) => (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`p-2 rounded-lg ${color}`}>{icon}</div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="font-bold text-sm">{value}</p>
        </div>
      </CardContent>
    </Card>
  );

  const InfoRow = ({ label, value }: { label: string; value?: string | null }) => (
    <div className="flex gap-2 py-2 border-b last:border-0">
      <span className="text-sm text-muted-foreground w-40 shrink-0">{label}</span>
      <span className="text-sm font-medium">{value ?? "—"}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Back */}
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-[#1e3a5f] transition-colors">
        <ArrowLeft size={15} /> Back to Staff Profiles
      </button>

      {/* Profile Header */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col sm:flex-row items-start gap-4">
            <div className="w-20 h-20 rounded-full bg-[#1e3a5f] flex items-center justify-center text-white font-bold text-2xl shrink-0">
              {initials || <User size={32} />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-xl font-bold text-gray-900">{fullName}</h2>
                <Badge className={`capitalize ${s.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                  {s.status ?? "active"}
                </Badge>
              </div>
              <p className="text-muted-foreground text-sm">{s.designation ?? "—"} {s.department ? `· ${s.department}` : ""}</p>
              <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
                {s.employeeId && <span className="flex items-center gap-1"><Briefcase size={13} /> {s.employeeId}</span>}
                {s.mobileNumber && <span className="flex items-center gap-1"><Phone size={13} /> {s.mobileNumber}</span>}
                {s.email && <span className="flex items-center gap-1"><Mail size={13} /> {s.email}</span>}
                {s.joinedAt && <span className="flex items-center gap-1"><Clock size={13} /> {yearsOfService(s.joinedAt)} service</span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button size="sm" variant="outline" onClick={() => setActiveTab("increments")}>
                <TrendingUp size={14} className="mr-1" /> Add Increment
              </Button>
              <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#162d4a]" onClick={() => setActiveTab("payments")}>
                <Banknote size={14} className="mr-1" /> View Payslips
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={<Banknote size={16} className="text-white" />} label="Current Basic Salary" value={fmt(ss.basicSalary)} color="bg-[#1e3a5f]" />
        <StatCard icon={<CheckCircle2 size={16} className="text-white" />} label="Last Net Paid" value={lastPaid ? fmt(lastPaid.netSalary) : "—"} color="bg-green-600" />
        <StatCard icon={<Shield size={16} className="text-white" />} label="Security Hold" value={fmt(s.holdBalance)} color="bg-amber-500" />
        <StatCard icon={<CreditCard size={16} className="text-white" />} label="Loan Balance" value={fmt(s.loanBalance)} color="bg-rose-500" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted p-1">
          {[
            { value: "overview", label: "Overview", icon: <BarChart3 size={12} /> },
            { value: "personal", label: "Personal", icon: <User size={12} /> },
            { value: "employment", label: "Employment", icon: <Briefcase size={12} /> },
            { value: "salary", label: "Salary", icon: <Banknote size={12} /> },
            { value: "increments", label: "Increments", icon: <TrendingUp size={12} /> },
            { value: "payments", label: "Payments", icon: <CheckCircle2 size={12} /> },
            { value: "hold-loans", label: "Hold & Loans", icon: <Shield size={12} /> },
            { value: "attendance", label: "Attendance", icon: <Calendar size={12} /> },
          ].map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="flex items-center gap-1.5 text-xs">
              {t.icon} {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ── Overview ── */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            {[
              { label: "Gross Salary", value: fmt(gross), color: "border-l-[#1e3a5f]" },
              { label: "Net Salary", value: fmt(net), color: "border-l-green-600" },
              { label: "Total Increments", value: `${s.incrementCount ?? (increments as any[]).length}`, color: "border-l-blue-500" },
              { label: "Active Deductions", value: fmt(totalDeductions), color: "border-l-red-500" },
              { label: "Years of Service", value: yearsOfService(s.joinedAt), color: "border-l-purple-500" },
              { label: "Loan Balance", value: fmt(s.loanBalance), color: "border-l-rose-500" },
              { label: "Hold Balance", value: fmt(s.holdBalance), color: "border-l-amber-500" },
              { label: "Last Payment", value: lastPaid ? monthLabel(lastPaid.month) : "—", color: "border-l-gray-400" },
              { label: "Attendance Rate", value: attSummary ? `${attSummary.attendanceRate}%` : "—", color: "border-l-teal-500" },
              { label: "Payment Method", value: ss.paymentMethod ?? s.paymentMethod ?? "Cash", color: "border-l-indigo-500" },
            ].map((w) => (
              <Card key={w.label} className={`border-l-4 ${w.color}`}>
                <CardContent className="p-3">
                  <p className="text-xs text-muted-foreground">{w.label}</p>
                  <p className="font-bold text-sm mt-0.5">{w.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ── Personal ── */}
        <TabsContent value="personal" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><User size={15} /> Personal Information</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                <div>
                  <InfoRow label="Full Name" value={fullName} />
                  <InfoRow label="Father/Spouse Name" value={s.fatherName} />
                  <InfoRow label="CNIC Number" value={s.cnicNumber} />
                  <InfoRow label="Date of Birth" value={s.dateOfBirth} />
                  <InfoRow label="Gender" value={s.gender} />
                  <InfoRow label="Marital Status" value={s.maritalStatus} />
                  <InfoRow label="Blood Group" value={s.bloodGroup} />
                  <InfoRow label="Religion" value={s.religion} />
                  <InfoRow label="Nationality" value={s.nationality} />
                </div>
                <div>
                  <InfoRow label="Mobile Number" value={s.mobileNumber} />
                  <InfoRow label="WhatsApp" value={s.whatsappNumber} />
                  <InfoRow label="Email" value={s.email} />
                  <InfoRow label="Phone" value={s.phone} />
                  <InfoRow label="Current Address" value={s.currentAddress} />
                  <InfoRow label="Permanent Address" value={s.permanentAddress} />
                  <InfoRow label="Postal Code" value={s.postalCode} />
                </div>
              </div>
              <div className="mt-4 pt-4 border-t">
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-1"><AlertCircle size={13} /> Emergency Contact</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                  <InfoRow label="Name" value={s.emergencyContactName} />
                  <InfoRow label="Phone" value={s.emergencyContactPhone} />
                  <InfoRow label="Relation" value={s.emergencyContactRelation} />
                  <InfoRow label="Address" value={s.emergencyContactAddress} />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Employment ── */}
        <TabsContent value="employment" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Briefcase size={15} /> Employment Information</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                <div>
                  <InfoRow label="Employee ID" value={s.employeeId} />
                  <InfoRow label="Designation" value={s.designation} />
                  <InfoRow label="Department" value={s.department} />
                  <InfoRow label="Role" value={s.role} />
                  <InfoRow label="Qualification" value={s.qualification} />
                  <InfoRow label="Employment Type" value={s.employmentType} />
                  <InfoRow label="Status" value={s.status} />
                </div>
                <div>
                  <InfoRow label="Joining Date" value={s.joinedAt ? new Date(s.joinedAt).toLocaleDateString("en-PK") : null} />
                  <InfoRow label="Years of Service" value={yearsOfService(s.joinedAt)} />
                  <InfoRow label="CNIC Expiry" value={s.cnicExpiry} />
                  <InfoRow label="Disability" value={s.disability} />
                  <InfoRow label="Writing Hand" value={s.writingHand} />
                  <InfoRow label="Tags" value={s.tags} />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Salary Structure ── */}
        <TabsContent value="salary" className="mt-4">
          {!ss.id ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Banknote size={40} className="mx-auto mb-2 opacity-30" />
                <p>No salary structure defined for this employee.</p>
                <p className="text-xs mt-1">Go to Salary Structure tab to add one.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle className="text-sm">💰 Earnings</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>Component</TableHead><TableHead className="text-right">Amount</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        { label: "Basic Salary", val: ss.basicSalary },
                        { label: "House Rent", val: ss.houseRent },
                        { label: "Medical Allowance", val: ss.medicalAllowance },
                        { label: "Conveyance Allowance", val: ss.conveyanceAllowance },
                        { label: "Special Allowance", val: ss.specialAllowance },
                        { label: "Other Allowance", val: ss.otherAllowance },
                      ].map((r) => (
                        <TableRow key={r.label}>
                          <TableCell className="text-sm">{r.label}</TableCell>
                          <TableCell className="text-right text-sm font-medium">{fmt(r.val)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-green-50 font-bold">
                        <TableCell>Gross Salary</TableCell>
                        <TableCell className="text-right text-green-700">{fmt(gross)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">➖ Deductions</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>Component</TableHead><TableHead className="text-right">Amount</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        { label: "Income Tax", val: ss.incomeTax },
                        { label: "Provident Fund", val: ss.providentFund },
                        { label: "EOBI Contribution", val: ss.eobiContribution },
                        { label: "Other Deduction", val: ss.otherDeduction },
                      ].map((r) => (
                        <TableRow key={r.label}>
                          <TableCell className="text-sm">{r.label}</TableCell>
                          <TableCell className="text-right text-sm font-medium text-red-600">{fmt(r.val)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-red-50 font-bold">
                        <TableCell>Total Deductions</TableCell>
                        <TableCell className="text-right text-red-700">{fmt(totalDeductions)}</TableCell>
                      </TableRow>
                      <TableRow className="bg-[#1e3a5f] text-white font-bold">
                        <TableCell className="text-white">Net Salary</TableCell>
                        <TableCell className="text-right text-white">{fmt(net)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                  <div className="mt-4 pt-3 border-t text-xs text-muted-foreground space-y-1">
                    <p>Effective From: <strong>{ss.effectiveFrom ?? "—"}</strong></p>
                    <p>Payment Method: <strong>{s.paymentMethod ?? "Cash"}</strong></p>
                    {s.bankName && <p>Bank: <strong>{s.bankName} — {s.bankAccountNumber ?? "—"}</strong></p>}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* ── Increments ── */}
        <TabsContent value="increments" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2"><TrendingUp size={15} /> Increment History</CardTitle>
                <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#162d4a]" onClick={() => setIncrementOpen(true)}>
                  <Plus size={14} className="mr-1" /> Add Increment
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(increments as any[]).length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <TrendingUp size={36} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No increments recorded yet.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Previous Salary</TableHead>
                      <TableHead>Increment</TableHead>
                      <TableHead>New Salary</TableHead>
                      <TableHead>Approved By</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(increments as any[]).map((inc: any) => (
                      <TableRow key={inc.id}>
                        <TableCell className="text-sm">{inc.incrementDate}</TableCell>
                        <TableCell className="text-sm">{fmt(inc.previousSalary)}</TableCell>
                        <TableCell>
                          <span className="text-green-700 font-medium text-sm">
                            +{inc.incrementType === "percentage" ? `${inc.incrementValue}%` : fmt(inc.incrementValue)}
                          </span>
                        </TableCell>
                        <TableCell className="font-bold text-sm">{fmt(inc.newSalary)}</TableCell>
                        <TableCell className="text-sm">{inc.approvedBy ?? "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{inc.reason ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <AddIncrementDialog
            open={incrementOpen}
            onClose={() => setIncrementOpen(false)}
            staffId={staffId}
            currentSalary={ss.basicSalary ?? 0}
            onSuccess={() => {
              qc.invalidateQueries({ queryKey: ["staff-increments", staffId] });
              qc.invalidateQueries({ queryKey: ["staff-profile", staffId] });
            }}
          />
        </TabsContent>

        {/* ── Payment History ── */}
        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><CheckCircle2 size={15} /> Salary Payment History</CardTitle></CardHeader>
            <CardContent>
              {(payments as any[]).length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Banknote size={36} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No payments recorded yet.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead>Basic</TableHead>
                      <TableHead>Allowances</TableHead>
                      <TableHead>Gross</TableHead>
                      <TableHead>Deductions</TableHead>
                      <TableHead>Net Salary</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Paid On</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(payments as any[]).map((p: any) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium text-sm">{monthLabel(p.month)}</TableCell>
                        <TableCell className="text-sm">{fmt(p.basicSalary)}</TableCell>
                        <TableCell className="text-sm">{fmt(p.allowances)}</TableCell>
                        <TableCell className="text-sm">{fmt(p.grossSalary || (p.basicSalary + p.allowances))}</TableCell>
                        <TableCell className="text-sm text-red-600">{fmt(p.deductions)}</TableCell>
                        <TableCell className="font-bold text-sm">{fmt(p.netSalary)}</TableCell>
                        <TableCell>
                          <Badge className={`text-xs capitalize ${STATUS_COLORS[p.status] ?? STATUS_COLORS.draft}`}>{p.status}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {p.paidAt ? new Date(p.paidAt).toLocaleDateString("en-PK") : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Hold & Loans ── */}
        <TabsContent value="hold-loans" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><Shield size={15} /> Security Hold</CardTitle>
              </CardHeader>
              <CardContent>
                {s.holdBalance > 0 ? (
                  <div className="space-y-3">
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center">
                      <p className="text-xs text-amber-700 mb-1">Total Hold Balance</p>
                      <p className="text-2xl font-bold text-amber-800">{fmt(s.holdBalance)}</p>
                    </div>
                    <p className="text-xs text-muted-foreground text-center">Manage security holds from the Security Holds tab in payroll.</p>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Shield size={32} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No active security hold</p>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><CreditCard size={15} /> Loans & Advances</CardTitle>
              </CardHeader>
              <CardContent>
                {s.loanBalance > 0 ? (
                  <div className="space-y-3">
                    <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 text-center">
                      <p className="text-xs text-rose-700 mb-1">Total Loan Balance</p>
                      <p className="text-2xl font-bold text-rose-800">{fmt(s.loanBalance)}</p>
                    </div>
                    <p className="text-xs text-muted-foreground text-center">Manage loans from the Loans & Advances tab in payroll.</p>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <CreditCard size={32} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No active loans</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Attendance ── */}
        <TabsContent value="attendance" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Calendar size={15} /> Attendance Summary (Last 90 Days)</CardTitle></CardHeader>
            <CardContent>
              {!attSummary ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Calendar size={36} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No attendance data available.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {[
                      { label: "Present", value: attSummary.present, color: "bg-green-50 border-green-200 text-green-700", icon: <CheckCircle2 size={18} className="text-green-600" /> },
                      { label: "Absent", value: attSummary.absent, color: "bg-red-50 border-red-200 text-red-700", icon: <XCircle size={18} className="text-red-600" /> },
                      { label: "Late", value: attSummary.late, color: "bg-amber-50 border-amber-200 text-amber-700", icon: <AlertCircle size={18} className="text-amber-600" /> },
                      { label: "On Leave", value: attSummary.leave, color: "bg-blue-50 border-blue-200 text-blue-700", icon: <UserCheck size={18} className="text-blue-600" /> },
                      { label: "Half Day", value: attSummary.halfday, color: "bg-purple-50 border-purple-200 text-purple-700", icon: <Clock size={18} className="text-purple-600" /> },
                      { label: "Total Days", value: attSummary.totalDays, color: "bg-gray-50 border-gray-200 text-gray-700", icon: <Calendar size={18} className="text-gray-600" /> },
                    ].map((stat) => (
                      <div key={stat.label} className={`border rounded-xl p-3 text-center ${stat.color}`}>
                        <div className="flex justify-center mb-1">{stat.icon}</div>
                        <p className="text-2xl font-bold">{stat.value}</p>
                        <p className="text-xs">{stat.label}</p>
                      </div>
                    ))}
                  </div>
                  <div className="bg-[#1e3a5f] text-white rounded-xl p-4 text-center">
                    <p className="text-sm opacity-80">Attendance Rate</p>
                    <p className="text-4xl font-bold">{attSummary.attendanceRate}%</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Main Export ───────────────────────────────────────────────────────────────
export default function StaffProfiles({ staff }: Props) {
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  if (selectedStaffId) {
    return (
      <StaffProfileDetail
        staffId={selectedStaffId}
        allStaff={staff}
        onBack={() => setSelectedStaffId(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Staff Profiles</h2>
          <p className="text-muted-foreground text-sm">{staff.length} employee{staff.length !== 1 ? "s" : ""} · Click any profile to view complete details</p>
        </div>
      </div>
      <StaffList staff={staff} onSelect={setSelectedStaffId} />
    </div>
  );
}
