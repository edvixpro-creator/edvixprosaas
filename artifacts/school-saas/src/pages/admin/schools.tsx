import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  useListSchools, getListSchoolsQueryKey,
  useCreateSchool, useUpdateSchool, useDeleteSchool,
  useListPlans, getListPlansQueryKey,
  useSetContext, getGetMeQueryKey,
  SetContextInputViewAsRole,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  School, Plus, Pencil, Trash2, LogIn, Search, Filter,
  Users, UserCheck, MapPin, Phone, Mail, Calendar,
  CheckCircle2, Clock, AlertCircle, XCircle, Globe,
  Building2, BadgeCheck, ChevronDown,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_OPTIONS = ["all", "trial", "active", "past_due", "suspended"] as const;
type StatusFilter = typeof STATUS_OPTIONS[number];

function statusMeta(status: string) {
  const map: Record<string, { label: string; color: string; icon: React.ElementType; bg: string }> = {
    active:    { label: "Active",    color: "text-emerald-700", icon: CheckCircle2, bg: "bg-emerald-50 border-emerald-200" },
    trial:     { label: "Trial",     color: "text-amber-700",   icon: Clock,        bg: "bg-amber-50 border-amber-200" },
    past_due:  { label: "Past Due",  color: "text-orange-700",  icon: AlertCircle,  bg: "bg-orange-50 border-orange-200" },
    suspended: { label: "Suspended", color: "text-red-700",     icon: XCircle,      bg: "bg-red-50 border-red-200" },
  };
  return map[status] ?? { label: status, color: "text-gray-700", icon: Building2, bg: "bg-gray-50 border-gray-200" };
}

function StatusBadge({ status }: { status: string }) {
  const { label, color, icon: Icon, bg } = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${color} ${bg}`}>
      <Icon size={10} />
      {label}
    </span>
  );
}

function StatCard({ label, value, color, icon: Icon }: { label: string; value: number; color: string; icon: React.ElementType }) {
  return (
    <Card className="border shadow-sm">
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon size={18} className="text-white" />
        </div>
        <div>
          <div className="text-2xl font-bold">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

type SchoolForm = {
  name: string; adminEmail: string; address: string;
  phone: string; email: string; planId: string; selfPayEnabled: boolean;
  subscriptionStatus: "trial" | "active" | "past_due" | "suspended";
};
const emptyCreate: SchoolForm = { name: "", adminEmail: "", address: "", phone: "", email: "", planId: "", selfPayEnabled: false, subscriptionStatus: "trial" };

type EditForm = {
  name: string; address: string; phone: string; email: string;
  logoUrl: string; selfPayEnabled: boolean;
  subscriptionStatus: "trial" | "active" | "past_due" | "suspended";
  planId: string;
};

export default function SchoolsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: schools = [], isLoading } = useListSchools({ query: { queryKey: getListSchoolsQueryKey() } });
  const { data: plans = [] } = useListPlans({ query: { queryKey: getListPlansQueryKey() } });

  const invalidate = () => qc.invalidateQueries({ queryKey: getListSchoolsQueryKey() });

  const createSchool = useCreateSchool({
    mutation: {
      onSuccess: () => {
        invalidate();
        setCreateOpen(false);
        setCreateForm({ ...emptyCreate });
        toast({ title: "School created successfully" });
      },
      onError: (e: any) => toast({ title: "Failed to create school", description: e?.message, variant: "destructive" }),
    },
  });

  const updateSchool = useUpdateSchool({
    mutation: {
      onSuccess: () => {
        invalidate();
        setEditTarget(null);
        toast({ title: "School updated" });
      },
      onError: (e: any) => toast({ title: "Failed to update school", description: e?.message, variant: "destructive" }),
    },
  });

  const deleteSchool = useDeleteSchool({
    mutation: {
      onSuccess: () => {
        invalidate();
        setDeleteTarget(null);
        toast({ title: "School deleted" });
      },
      onError: (e: any) => toast({ title: "Failed to delete school", description: e?.message, variant: "destructive" }),
    },
  });

  const setContext = useSetContext({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetMeQueryKey() });
        toast({ title: "Switched to school admin view" });
        setLocation("/dashboard");
      },
    },
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<SchoolForm>({ ...emptyCreate });
  const [editTarget, setEditTarget] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = schools;
    if (statusFilter !== "all") list = list.filter((s) => s.subscriptionStatus === statusFilter);
    if (search.trim()) list = list.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()) || (s.adminEmail ?? "").toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [schools, statusFilter, search]);

  const stats = useMemo(() => ({
    total:     schools.length,
    active:    schools.filter((s) => s.subscriptionStatus === "active").length,
    trial:     schools.filter((s) => s.subscriptionStatus === "trial").length,
    suspended: schools.filter((s) => s.subscriptionStatus === "suspended").length,
  }), [schools]);

  function openEdit(school: typeof schools[0]) {
    setEditForm({
      name: school.name,
      address: school.address ?? "",
      phone: school.phone ?? "",
      email: school.email ?? "",
      logoUrl: school.logoUrl ?? "",
      selfPayEnabled: school.selfPayEnabled ?? false,
      subscriptionStatus: school.subscriptionStatus as EditForm["subscriptionStatus"],
      planId: school.planId ?? "",
    });
    setEditTarget(school.id);
  }

  function saveCreate() {
    createSchool.mutate({
      data: {
        name: createForm.name,
        adminEmail: createForm.adminEmail,
        address: createForm.address || null,
        phone: createForm.phone || null,
        email: createForm.email || null,
        planId: createForm.planId || null,
        selfPayEnabled: createForm.selfPayEnabled,
        subscriptionStatus: createForm.subscriptionStatus,
      },
    });
  }

  function saveEdit() {
    if (!editTarget || !editForm) return;
    updateSchool.mutate({
      schoolId: editTarget,
      data: {
        name: editForm.name,
        address: editForm.address || null,
        phone: editForm.phone || null,
        email: editForm.email || null,
        logoUrl: editForm.logoUrl || null,
        selfPayEnabled: editForm.selfPayEnabled,
        subscriptionStatus: editForm.subscriptionStatus,
        planId: editForm.planId || null,
      },
    });
  }

  function enterSchool(schoolId: string) {
    setContext.mutate({
      data: {
        activeSchoolId: schoolId,
        viewAsRole: SetContextInputViewAsRole.school_admin,
        viewAsMemberId: null,
      },
    });
  }

  const detailSchool = detailTarget ? schools.find((s) => s.id === detailTarget) : null;
  const deleteSchoolName = deleteTarget ? schools.find((s) => s.id === deleteTarget)?.name ?? "" : "";

  const fmt = (d: string | Date) => new Date(d).toLocaleDateString();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-indigo-100">
            <School size={22} className="text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">School Management</h1>
            <p className="text-sm text-muted-foreground">Create, configure, and manage all schools on the platform</p>
          </div>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="gap-2 bg-indigo-600 hover:bg-indigo-700"
        >
          <Plus size={16} /> Add School
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Schools"      value={stats.total}     color="bg-indigo-500" icon={Building2} />
        <StatCard label="Active"             value={stats.active}    color="bg-emerald-500" icon={CheckCircle2} />
        <StatCard label="Trial"              value={stats.trial}     color="bg-amber-500" icon={Clock} />
        <StatCard label="Suspended"          value={stats.suspended} color="bg-red-500" icon={XCircle} />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or admin email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-muted-foreground" />
          <div className="flex gap-1.5 flex-wrap">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  statusFilter === s
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {s === "all" ? "All" : s === "past_due" ? "Past Due" : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
        </div>
      ) : (
        <div className="border rounded-xl overflow-hidden shadow-sm bg-white">
          <Table>
            <TableHeader className="bg-gray-50">
              <TableRow>
                <TableHead className="font-semibold">School</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="font-semibold">Plan</TableHead>
                <TableHead className="font-semibold">Monthly</TableHead>
                <TableHead className="font-semibold">Students</TableHead>
                <TableHead className="font-semibold">Staff</TableHead>
                <TableHead className="font-semibold">Admin</TableHead>
                <TableHead className="font-semibold">Joined</TableHead>
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <AnimatePresence>
                {filtered.map((school, i) => {
                  const planName = plans.find((p) => p.id === school.planId)?.name;
                  return (
                    <motion.tr
                      key={school.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="hover:bg-gray-50/70 border-b last:border-0"
                    >
                      <TableCell>
                        <button
                          className="text-left group"
                          onClick={() => setDetailTarget(school.id)}
                        >
                          <div className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors">
                            {school.name}
                          </div>
                          {school.address && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                              <MapPin size={9} />
                              <span className="truncate max-w-[180px]">{school.address}</span>
                            </div>
                          )}
                        </button>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={school.subscriptionStatus ?? "trial"}
                          onValueChange={(v) =>
                            updateSchool.mutate({
                              schoolId: school.id,
                              data: { subscriptionStatus: v as EditForm["subscriptionStatus"] },
                            })
                          }
                        >
                          <SelectTrigger className="w-auto h-7 border-0 shadow-none bg-transparent p-0 gap-1 focus:ring-0 [&>svg]:opacity-50">
                            <StatusBadge status={school.subscriptionStatus ?? "trial"} />
                          </SelectTrigger>
                          <SelectContent>
                            {(["trial", "active", "past_due", "suspended"] as const).map((st) => (
                              <SelectItem key={st} value={st} className="text-xs">
                                <StatusBadge status={st} />
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {planName ? (
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-xs font-medium">{planName}</span>
                        ) : (
                          <span className="text-gray-400 text-xs">No plan</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-mono">
                        <span className="text-[9px] text-muted-foreground align-super mr-0.5">PKR</span>
                        {(school.monthlyPrice ?? 0).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <Users size={12} className="text-muted-foreground" />
                          {school.studentCount ?? 0}
                          <span className="text-[10px] text-muted-foreground">/ {school.maxStudents}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <UserCheck size={12} className="text-muted-foreground" />
                          {school.staffCount ?? 0}
                          <span className="text-[10px] text-muted-foreground">/ {school.maxStaff}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {school.adminEmail ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {fmt(school.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm" variant="ghost"
                            className="h-7 w-7 p-0 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
                            title="Enter as school admin"
                            onClick={() => enterSchool(school.id)}
                          >
                            <LogIn size={13} />
                          </Button>
                          <Button
                            size="sm" variant="ghost"
                            className="h-7 w-7 p-0 hover:bg-gray-100"
                            title="Edit school"
                            onClick={() => openEdit(school)}
                          >
                            <Pencil size={13} />
                          </Button>
                          <Button
                            size="sm" variant="ghost"
                            className="h-7 w-7 p-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                            title="Delete school"
                            onClick={() => setDeleteTarget(school.id)}
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-16 text-muted-foreground">
                    <Building2 size={36} className="mx-auto mb-3 opacity-20" />
                    <p className="text-sm">No schools found</p>
                    {statusFilter !== "all" || search ? (
                      <button className="text-xs text-indigo-600 mt-1 hover:underline" onClick={() => { setSearch(""); setStatusFilter("all"); }}>
                        Clear filters
                      </button>
                    ) : (
                      <button className="text-xs text-indigo-600 mt-1 hover:underline" onClick={() => setCreateOpen(true)}>
                        Add your first school
                      </button>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ── CREATE DIALOG ── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <School size={18} className="text-indigo-600" /> Create New School
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>School Name <span className="text-red-500">*</span></Label>
                <Input
                  placeholder="e.g. Greenwood High School"
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Admin Email <span className="text-red-500">*</span></Label>
                <Input
                  type="email"
                  placeholder="admin@school.edu"
                  value={createForm.adminEmail}
                  onChange={(e) => setCreateForm((f) => ({ ...f, adminEmail: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">A school admin membership will be created for this email.</p>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Address</Label>
                <Input
                  placeholder="123 School Street, City"
                  value={createForm.address}
                  onChange={(e) => setCreateForm((f) => ({ ...f, address: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  placeholder="+1 555 0100"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>School Email</Label>
                <Input
                  type="email"
                  placeholder="office@school.edu"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Subscription Plan</Label>
                <Select
                  value={createForm.planId || "none"}
                  onValueChange={(v) => {
                    const planId = v === "none" ? "" : v;
                    setCreateForm((f) => ({
                      ...f,
                      planId,
                      subscriptionStatus: planId ? "active" : "trial",
                    }));
                  }}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="No plan (trial)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No plan (trial)</SelectItem>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name} — PKR {p.monthlyPrice?.toLocaleString()}/mo</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Initial Status</Label>
                <Select
                  value={createForm.subscriptionStatus}
                  onValueChange={(v) => setCreateForm((f) => ({ ...f, subscriptionStatus: v as SchoolForm["subscriptionStatus"] }))}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trial">Trial</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="past_due">Past Due</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <Switch
                  checked={createForm.selfPayEnabled}
                  onCheckedChange={(v) => setCreateForm((f) => ({ ...f, selfPayEnabled: v }))}
                />
                <Label className="cursor-pointer">Online Self-Payment</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              onClick={saveCreate}
              disabled={!createForm.name.trim() || !createForm.adminEmail.trim() || createSchool.isPending}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {createSchool.isPending ? "Creating…" : "Create School"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── EDIT DIALOG ── */}
      <Dialog open={!!editTarget} onOpenChange={(o) => { if (!o) setEditTarget(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil size={16} className="text-indigo-600" /> Edit School
            </DialogTitle>
          </DialogHeader>
          {editForm && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label>School Name</Label>
                  <Input value={editForm.name} onChange={(e) => setEditForm((f) => f && ({ ...f, name: e.target.value }))} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Address</Label>
                  <Input placeholder="123 School Street" value={editForm.address} onChange={(e) => setEditForm((f) => f && ({ ...f, address: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input placeholder="+1 555 0100" value={editForm.phone} onChange={(e) => setEditForm((f) => f && ({ ...f, phone: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" placeholder="office@school.edu" value={editForm.email} onChange={(e) => setEditForm((f) => f && ({ ...f, email: e.target.value }))} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Logo URL</Label>
                  <Input placeholder="https://…/logo.png" value={editForm.logoUrl} onChange={(e) => setEditForm((f) => f && ({ ...f, logoUrl: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={editForm.subscriptionStatus} onValueChange={(v) => setEditForm((f) => f && ({ ...f, subscriptionStatus: v as EditForm["subscriptionStatus"] }))}>
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["trial", "active", "past_due", "suspended"] as const).map((st) => (
                        <SelectItem key={st} value={st}>{st.replace("_", " ").replace(/^\w/, (c) => c.toUpperCase())}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Subscription Plan</Label>
                  <Select value={editForm.planId || "none"} onValueChange={(v) => setEditForm((f) => f && ({ ...f, planId: v === "none" ? "" : v }))}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="No plan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No plan</SelectItem>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 flex items-center gap-3 pt-1">
                  <Switch checked={editForm.selfPayEnabled} onCheckedChange={(v) => setEditForm((f) => f && ({ ...f, selfPayEnabled: v }))} />
                  <Label>Online Self-Payment</Label>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={updateSchool.isPending} className="bg-indigo-600 hover:bg-indigo-700">
              {updateSchool.isPending ? "Saving…" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── DELETE CONFIRM ── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete School</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deleteSchoolName}</strong>? This will permanently remove the school and all its memberships. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => deleteTarget && deleteSchool.mutate({ schoolId: deleteTarget })}
              disabled={deleteSchool.isPending}
            >
              {deleteSchool.isPending ? "Deleting…" : "Delete School"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── DETAIL DRAWER ── */}
      <Sheet open={!!detailTarget} onOpenChange={(o) => { if (!o) setDetailTarget(null); }}>
        <SheetContent className="w-[420px] sm:max-w-[420px] overflow-y-auto">
          {detailSchool && (
            <>
              <SheetHeader className="pb-4 border-b">
                <SheetTitle className="flex items-center gap-2">
                  <Building2 size={18} className="text-indigo-600" />
                  {detailSchool.name}
                </SheetTitle>
                <StatusBadge status={detailSchool.subscriptionStatus ?? "trial"} />
              </SheetHeader>

              <div className="py-5 space-y-5">
                {/* Plan & Pricing */}
                <div className="rounded-lg border p-4 space-y-3 bg-gray-50/50">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Subscription</p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground text-xs">Plan</p>
                      <p className="font-medium">{plans.find((p) => p.id === detailSchool.planId)?.name ?? "No plan"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Monthly Price</p>
                      <p className="font-medium font-mono">PKR {(detailSchool.monthlyPrice ?? 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Max Students</p>
                      <p className="font-medium">{detailSchool.maxStudents}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Max Staff</p>
                      <p className="font-medium">{detailSchool.maxStaff}</p>
                    </div>
                    {detailSchool.currentPeriodEnd && (
                      <div className="col-span-2">
                        <p className="text-muted-foreground text-xs">Period End</p>
                        <p className="font-medium">{fmt(detailSchool.currentPeriodEnd)}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Contact */}
                <div className="rounded-lg border p-4 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Contact & Info</p>
                  <div className="space-y-2 text-sm">
                    {detailSchool.address && (
                      <div className="flex items-start gap-2">
                        <MapPin size={13} className="text-muted-foreground mt-0.5 shrink-0" />
                        <span>{detailSchool.address}</span>
                      </div>
                    )}
                    {detailSchool.phone && (
                      <div className="flex items-center gap-2">
                        <Phone size={13} className="text-muted-foreground shrink-0" />
                        <span>{detailSchool.phone}</span>
                      </div>
                    )}
                    {detailSchool.email && (
                      <div className="flex items-center gap-2">
                        <Mail size={13} className="text-muted-foreground shrink-0" />
                        <span>{detailSchool.email}</span>
                      </div>
                    )}
                    {detailSchool.adminEmail && (
                      <div className="flex items-center gap-2">
                        <BadgeCheck size={13} className="text-indigo-500 shrink-0" />
                        <span className="text-xs text-muted-foreground">Admin: </span>
                        <span className="text-xs">{detailSchool.adminEmail}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Calendar size={13} className="text-muted-foreground shrink-0" />
                      <span className="text-xs text-muted-foreground">Joined {fmt(detailSchool.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Capacity */}
                <div className="rounded-lg border p-4 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Capacity Usage</p>
                  <div className="space-y-3 text-sm">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-muted-foreground text-xs">Students</span>
                        <span className="text-xs font-medium">{detailSchool.studentCount} / {detailSchool.maxStudents}</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all"
                          style={{ width: `${Math.min(100, ((detailSchool.studentCount ?? 0) / detailSchool.maxStudents) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-muted-foreground text-xs">Staff</span>
                        <span className="text-xs font-medium">{detailSchool.staffCount} / {detailSchool.maxStaff}</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${Math.min(100, ((detailSchool.staffCount ?? 0) / detailSchool.maxStaff) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Self Pay */}
                {detailSchool.selfPayEnabled && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700">
                    <Globe size={12} />
                    Online self-payment is enabled for this school
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-2">
                  <Button
                    className="flex-1 gap-2 bg-indigo-600 hover:bg-indigo-700"
                    onClick={() => { setDetailTarget(null); enterSchool(detailSchool.id); }}
                  >
                    <LogIn size={14} /> Enter as Admin
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => { setDetailTarget(null); openEdit(detailSchool); }}
                  >
                    <Pencil size={14} /> Edit
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
