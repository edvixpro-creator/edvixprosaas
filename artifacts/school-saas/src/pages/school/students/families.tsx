import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListGuardians,
  getListGuardiansQueryKey,
  useListStudents,
  getListStudentsQueryKey,
  useListFeeInvoices,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Users,
  MessageSquare,
  Filter,
  Search,
  Mail,
  Pencil,
  UserRound,
  MoreVertical,
  ChevronDown,
  KeyRound,
  Copy,
  Check,
  Phone,
  CreditCard,
  GraduationCap,
  Loader2,
  X,
  Trash2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import type { Guardian } from "@workspace/api-client-react";

/* ── Login Popover ─────────────────────────────────────── */
function LoginPopover({ cnic, name }: { cnic?: string | null; name: string }) {
  const [copied, setCopied] = useState<"user" | "pass" | null>(null);
  const username = cnic?.trim() || "—";
  const password = "parent123";
  const copy = (text: string, field: "user" | "pass") => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(field);
      setTimeout(() => setCopied(null), 1500);
    });
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all" title="Login details">
          <KeyRound size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3 rounded-2xl shadow-lg">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">App Login — {name}</p>
        <div className="space-y-2">
          <div className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">Username (CNIC)</p>
              <p className="text-sm font-mono font-semibold text-slate-700">{username}</p>
            </div>
            <button onClick={() => copy(username, "user")} className="text-slate-400 hover:text-indigo-500 transition-colors">
              {copied === "user" ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            </button>
          </div>
          <div className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">Password</p>
              <p className="text-sm font-mono font-semibold text-slate-700">{password}</p>
            </div>
            <button onClick={() => copy(password, "pass")} className="text-slate-400 hover:text-indigo-500 transition-colors">
              {copied === "pass" ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            </button>
          </div>
        </div>
        <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">
          Default password is <span className="font-semibold text-slate-600">parent123</span>. Advise parents to change after first login.
        </p>
      </PopoverContent>
    </Popover>
  );
}

/* ── Edit Dialog ───────────────────────────────────────── */
function EditGuardianDialog({
  guardian,
  onClose,
  onSaved,
}: {
  guardian: Guardian;
  onClose: () => void;
  onSaved: (updated: Guardian) => void;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: guardian.firstName,
    lastName: guardian.lastName,
    email: guardian.email ?? "",
    phone: guardian.phone ?? "",
    cnic: guardian.cnic ?? "",
    relation: guardian.relation ?? "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast({ title: "First and last name are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/guardians/${guardian.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          cnic: form.cnic.trim() || null,
          relation: form.relation.trim() || null,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const updated = await res.json();
      toast({ title: "Guardian updated." });
      onSaved(updated);
    } catch {
      toast({ title: "Failed to save.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Edit Guardian</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">First Name <span className="text-red-500">*</span></Label>
            <Input value={form.firstName} onChange={set("firstName")} className="rounded-xl border-slate-200 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Last Name <span className="text-red-500">*</span></Label>
            <Input value={form.lastName} onChange={set("lastName")} className="rounded-xl border-slate-200 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Phone</Label>
            <Input value={form.phone} onChange={set("phone")} placeholder="+92 300 0000000" className="rounded-xl border-slate-200 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">CNIC</Label>
            <Input value={form.cnic} onChange={set("cnic")} placeholder="42101-1234567-1" className="rounded-xl border-slate-200 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Email</Label>
            <Input type="email" value={form.email} onChange={set("email")} placeholder="email@example.com" className="rounded-xl border-slate-200 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Relation</Label>
            <Input value={form.relation} onChange={set("relation")} placeholder="Father / Mother..." className="rounded-xl border-slate-200 text-sm" />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 disabled:opacity-60 transition-all"
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            Save Changes
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Profile Dialog ────────────────────────────────────── */
function ProfileDialog({
  guardian,
  students,
  feeMap,
  onClose,
}: {
  guardian: Guardian;
  students: { id: string; firstName: string; lastName: string; className?: string | null; admissionNo?: string | null; guardianPhone?: string | null }[];
  feeMap: Record<string, number>;
  onClose: () => void;
}) {
  const myStudents = students.filter(
    (s) => s.guardianPhone && guardian.phone && s.guardianPhone === guardian.phone,
  );
  const totalFee = myStudents.reduce((sum, s) => sum + (feeMap[s.id] ?? 0), 0);
  const initials = `${guardian.firstName[0] ?? ""}${guardian.lastName[0] ?? ""}`.toUpperCase();
  const familyLabel = guardian.familyNumber != null ? `F-${String(guardian.familyNumber).padStart(4, "0")}` : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl max-w-lg p-0 overflow-hidden gap-0">
        {/* Hero header */}
        <div className="bg-gradient-to-br from-slate-800 to-slate-900 px-6 pt-6 pb-5 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X size={14} />
          </button>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-400 to-blue-500 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-blue-900/30 shrink-0">
              {initials}
            </div>
            <div>
              <h2 className="text-white text-lg font-bold leading-tight">
                {guardian.firstName} {guardian.lastName}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                {familyLabel && (
                  <span className="inline-flex items-center gap-1 bg-teal-500/20 text-teal-300 text-[11px] font-semibold px-2 py-0.5 rounded-full">
                    <GraduationCap size={10} />
                    {familyLabel}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 bg-white/10 text-white/70 text-[11px] font-semibold px-2 py-0.5 rounded-full">
                  <Users size={10} />
                  {myStudents.length} {myStudents.length === 1 ? "child" : "children"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Contact info */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: <Phone size={13} className="text-blue-500" />, label: "Phone", value: guardian.phone ?? "—", bg: "bg-blue-50" },
              { icon: <CreditCard size={13} className="text-violet-500" />, label: "CNIC", value: guardian.cnic ?? "—", bg: "bg-violet-50" },
              { icon: <Mail size={13} className="text-amber-500" />, label: "Email", value: guardian.email ?? "—", bg: "bg-amber-50" },
              { icon: <UserRound size={13} className="text-rose-500" />, label: "Relation", value: guardian.relation ?? "—", bg: "bg-rose-50" },
            ].map(({ icon, label, value, bg }) => (
              <div key={label} className={`${bg} rounded-xl px-3 py-2.5 flex items-start gap-2.5`}>
                <div className="mt-0.5 shrink-0">{icon}</div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">{label}</p>
                  <p className="text-sm font-semibold text-slate-700 truncate">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Children table */}
          {myStudents.length > 0 ? (
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Enrolled Children</p>
              <div className="rounded-xl border border-slate-100 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left px-3 py-2 text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Student</th>
                      <th className="text-left px-3 py-2 text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Class</th>
                      <th className="text-left px-3 py-2 text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Adm. No</th>
                      <th className="text-right px-3 py-2 text-[11px] text-slate-400 font-semibold uppercase tracking-wide">Fee</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myStudents.map((s) => (
                      <tr key={s.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-slate-200 to-slate-300 flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0">
                              {s.firstName[0]}{s.lastName[0]}
                            </span>
                            <span className="font-medium text-slate-700">{s.firstName} {s.lastName}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500 text-[13px]">{s.className ?? "—"}</td>
                        <td className="px-3 py-2.5 text-slate-500 text-[13px] font-mono">{s.admissionNo ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right text-[13px] font-semibold text-slate-700">
                          {feeMap[s.id] != null
                            ? `Rs. ${Math.round(feeMap[s.id]).toLocaleString("en-PK")}`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Total fee row */}
              {myStudents.length >= 1 && (
                <div className="mt-2 flex items-center justify-between bg-slate-800 rounded-xl px-4 py-2.5">
                  <span className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Total Family Fee</span>
                  <span className="text-sm font-bold text-white">
                    Rs. {Math.round(totalFee).toLocaleString("en-PK")}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-6 text-slate-400 text-sm bg-slate-50 rounded-xl">
              No active students linked to this guardian.
            </div>
          )}

          {/* Close */}
          <div className="flex justify-end pt-1">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Main Page ─────────────────────────────────────────── */
export default function FamilyListPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [searchOption, setSearchOption] = useState("");
  const [view, setView] = useState<"active" | "old">("active");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [advSearchOpen, setAdvSearchOpen] = useState(false);
  const [editGuardian, setEditGuardian] = useState<Guardian | null>(null);
  const [profileGuardian, setProfileGuardian] = useState<Guardian | null>(null);
  const [deleteGuardianId, setDeleteGuardianId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { data: guardians, isLoading } = useListGuardians({
    query: { queryKey: getListGuardiansQueryKey() },
  });
  const { data: students = [] } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: allInvoices = [] } = useListFeeInvoices({});

  /* decided fee per student */
  const studentFeeMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const inv of allInvoices) {
      map[inv.studentId] = (map[inv.studentId] ?? 0) + inv.amount - (inv.concessionAmount ?? 0);
    }
    return map;
  }, [allInvoices]);

  /* combined decided fee per guardian phone */
  const guardianFeeMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of students) {
      if (!s.guardianPhone) continue;
      const fee = studentFeeMap[s.id] ?? 0;
      map[s.guardianPhone] = (map[s.guardianPhone] ?? 0) + fee;
    }
    return map;
  }, [students, studentFeeMap]);

  /* actual student count per guardian phone (from live students list) */
  const guardianStudentCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of students) {
      if (!s.guardianPhone) continue;
      map[s.guardianPhone] = (map[s.guardianPhone] ?? 0) + 1;
    }
    return map;
  }, [students]);

  const filtered = (guardians ?? []).filter((g) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    const name = `${g.firstName} ${g.lastName}`.toLowerCase();
    if (searchOption === "name") return name.includes(term);
    if (searchOption === "phone") return (g.phone ?? "").includes(term);
    if (searchOption === "cnic") return (g.cnic ?? "").includes(term);
    return name.includes(term) || (g.phone ?? "").includes(term) || (g.cnic ?? "").includes(term);
  });

  const allChecked = filtered.length > 0 && selected.size === filtered.length;
  const toggleAll = (checked: boolean) =>
    setSelected(checked ? new Set(filtered.map((g) => g.id)) : new Set());
  const toggleOne = (id: string, checked: boolean) => {
    const next = new Set(selected);
    checked ? next.add(id) : next.delete(id);
    setSelected(next);
  };

  const handleSaved = (updated: Guardian) => {
    queryClient.invalidateQueries({ queryKey: getListGuardiansQueryKey() });
    setEditGuardian(null);
  };

  const handleDeleteGuardian = async () => {
    if (!deleteGuardianId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/guardians/${deleteGuardianId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      queryClient.invalidateQueries({ queryKey: getListGuardiansQueryKey() });
      toast({ title: "Guardian removed successfully." });
      setDeleteGuardianId(null);
    } catch {
      toast({ title: "Could not remove guardian", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Edit dialog */}
      {editGuardian && (
        <EditGuardianDialog
          guardian={editGuardian}
          onClose={() => setEditGuardian(null)}
          onSaved={handleSaved}
        />
      )}
      {/* Profile dialog */}
      {profileGuardian && (
        <ProfileDialog
          guardian={profileGuardian}
          students={students}
          feeMap={studentFeeMap}
          onClose={() => setProfileGuardian(null)}
        />
      )}

      {/* Top action buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setView("active")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${
              view === "active"
                ? "bg-gradient-to-r from-rose-600 to-red-700"
                : "bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700"
            }`}
          >
            <Users size={14} /> Active Families
          </button>
          <button
            onClick={() => setView("old")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all ${
              view === "old"
                ? "bg-gradient-to-r from-blue-700 to-indigo-800"
                : "bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
            }`}
          >
            <Users size={14} /> Old Families
          </button>
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-sm transition-all">
            <MessageSquare size={14} /> Send SMS
          </button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-sm transition-all">
              <MoreVertical size={14} /> More <ChevronDown size={13} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl shadow-lg w-40">
            <DropdownMenuItem>Export CSV</DropdownMenuItem>
            <DropdownMenuItem>Print List</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Search card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 bg-gradient-to-r from-slate-700 to-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide">
              {view === "active" ? "Active Families" : "Old Families"}
            </h2>
            {!isLoading && (
              <p className="text-[11px] text-slate-300 mt-0.5">
                <span className="font-semibold text-white">{filtered.length}</span> families found
              </p>
            )}
          </div>
          <Users size={18} className="text-slate-400" />
        </div>
        <div className="px-5 py-3 flex flex-wrap gap-2 items-center border-b border-slate-50">
          <Select value={searchOption} onValueChange={setSearchOption}>
            <SelectTrigger className="w-44 h-9 text-sm rounded-xl border-slate-200">
              <SelectValue placeholder="Select an option" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">By Name</SelectItem>
              <SelectItem value="phone">By Phone</SelectItem>
              <SelectItem value="cnic">By CNIC</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative">
            <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
            <Input
              placeholder="Search text..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 w-56 h-9 text-sm rounded-xl border-slate-200"
            />
          </div>
          <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-sm transition-all">
            <Search size={13} /> Search
          </button>
          <button
            onClick={() => setAdvSearchOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              advSearchOpen ? "bg-teal-50 border-teal-400 text-teal-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Filter size={13} /> Advance Search
          </button>
        </div>
        {advSearchOpen && (
          <div className="px-5 py-3 bg-slate-50/60 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Name</Label>
              <Input placeholder="Family name..." className="h-8 text-sm rounded-xl border-slate-200" />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Phone</Label>
              <Input placeholder="Mobile number..." className="h-8 text-sm rounded-xl border-slate-200" />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">CNIC</Label>
              <Input placeholder="CNIC number..." className="h-8 text-sm rounded-xl border-slate-200" />
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (
        <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-700 hover:to-slate-800">
                <TableHead className="text-white w-10">
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(c) => toggleAll(!!c)}
                    className="border-white data-[state=checked]:bg-white data-[state=checked]:text-slate-800"
                  />
                </TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider w-12">Sr.</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider w-16">Family No.</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Family Name</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">C.N.I.C #</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Mobile</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">WhatsApp</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Students</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">T.Fee</TableHead>
                <TableHead className="text-slate-300 font-semibold text-xs uppercase tracking-wider">Options</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((guardian, idx) => {
                const fee = guardian.phone ? (guardianFeeMap[guardian.phone] ?? null) : null;
                return (
                  <TableRow
                    key={guardian.id}
                    className={`border-b border-slate-50 transition-colors hover:bg-blue-50/40 ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}`}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selected.has(guardian.id)}
                        onCheckedChange={(c) => toggleOne(guardian.id, !!c)}
                      />
                    </TableCell>
                    <TableCell className="text-slate-400 text-sm">{idx + 1}</TableCell>
                    <TableCell className="text-sm font-medium">{guardian.familyNumber ?? idx + 1}</TableCell>
                    <TableCell className="font-semibold text-slate-700">
                      {guardian.firstName} {guardian.lastName}
                    </TableCell>
                    <TableCell className="text-sm font-mono text-slate-600">{guardian.cnic ?? "—"}</TableCell>
                    <TableCell className="text-sm">{guardian.phone ?? "—"}</TableCell>
                    <TableCell className="text-sm">{guardian.phone ?? "—"}</TableCell>
                    <TableCell className="text-sm">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                        {guardian.phone ? (guardianStudentCountMap[guardian.phone] ?? 0) : 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm font-semibold text-slate-700">
                      {fee != null
                        ? `Rs. ${Math.round(fee).toLocaleString("en-PK")}`
                        : <span className="text-slate-300">—</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {/* 1. Login */}
                        <LoginPopover cnic={guardian.cnic} name={`${guardian.firstName} ${guardian.lastName}`} />
                        {/* 2. Email */}
                        <button
                          title="Send email"
                          onClick={() => {
                            const addr = guardian.email;
                            if (addr) window.open(`mailto:${addr}?subject=Regarding your child's education`);
                            else toast({ title: "No email on file.", variant: "destructive" });
                          }}
                          className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all"
                        >
                          <Mail size={13} />
                        </button>
                        {/* 3. Edit */}
                        <button
                          title="Edit guardian"
                          onClick={() => setEditGuardian(guardian)}
                          className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-all"
                        >
                          <Pencil size={13} />
                        </button>
                        {/* 4. Profile */}
                        <button
                          title="View profile"
                          onClick={() => setProfileGuardian(guardian)}
                          className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition-all"
                        >
                          <UserRound size={13} />
                        </button>
                        {/* 5. Remove */}
                        <button
                          title="Remove guardian"
                          onClick={() => setDeleteGuardianId(guardian.id)}
                          className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                        >
                          <Trash2 size={13} />
                        </button>
                        {/* 5. More */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
                              <MoreVertical size={13} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 rounded-xl shadow-lg">
                            <DropdownMenuItem onClick={() => setProfileGuardian(guardian)}>
                              <UserRound size={13} className="mr-2 text-slate-400" /> View Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                const addr = guardian.email;
                                if (addr) window.open(`mailto:${addr}`);
                                else toast({ title: "No email on file.", variant: "destructive" });
                              }}
                            >
                              <Mail size={13} className="mr-2 text-slate-400" /> Send Email
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                if (guardian.phone)
                                  window.open(`https://wa.me/${guardian.phone.replace(/\D/g, "")}`);
                                else toast({ title: "No phone on file.", variant: "destructive" });
                              }}
                            >
                              <MessageSquare size={13} className="mr-2 text-slate-400" /> WhatsApp
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-14 text-slate-400">
                    {search ? `No families found matching "${search}"` : "No families found"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
      {/* Delete confirmation */}
      <AlertDialog open={!!deleteGuardianId} onOpenChange={(open) => { if (!open) setDeleteGuardianId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Guardian?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the guardian and unlink them from all students. Students themselves will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={handleDeleteGuardian}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? "Removing…" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
