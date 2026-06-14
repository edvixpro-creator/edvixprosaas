import { useState, useMemo } from "react";
import {
  useListStaff,
  useUpdateStaff,
  useDeleteStaff,
  getListStaffQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  Printer,
  Mail,
  Pencil,
  Trash2,
  Phone,
  RotateCcw,
} from "lucide-react";
import AddStaffForm, { type StaffFullFormData } from "./add-staff-form";

const STATUS_BADGES: Record<string, { label: string; bg: string }> = {
  disabled:    { label: "DISABLED",    bg: "#f97316" },
  expelled:    { label: "EXPELLED",    bg: "#ef4444" },
  transferred: { label: "TRANSFERRED", bg: "#3b82f6" },
  retired:     { label: "RETIRED",     bg: "#14b8a6" },
  left:        { label: "LEFT",        bg: "#ec4899" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "all",         label: "All" },
  { value: "disabled",    label: "Disabled" },
  { value: "expelled",    label: "Expelled" },
  { value: "transferred", label: "Transferred" },
  { value: "retired",     label: "Retired" },
  { value: "left",        label: "Left" },
];

const DESIGNATIONS = [
  "Director", "Principal", "Vice Principal", "Head Teacher",
  "Teacher", "Librarian", "Lab Assistant", "Accountant",
  "Clerk", "Security Guard", "Peon",
];

export default function OldStaffPage() {
  const queryClient = useQueryClient();

  const { data: staff, isLoading } = useListStaff({
    query: { queryKey: getListStaffQueryKey() },
  });

  const updateStaff = useUpdateStaff();
  const deleteStaff = useDeleteStaff();

  const [search, setSearch]                       = useState("");
  const [filterStatus, setFilterStatus]           = useState("all");
  const [filterDesignation, setFilterDesignation] = useState("all");
  const [advSearchOpen, setAdvSearchOpen]         = useState(false);

  const [formOpen, setFormOpen]   = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit]   = useState<Partial<StaffFullFormData>>({});
  const [deleteId, setDeleteId]   = useState<string | null>(null);

  /* ── filter only non-active staff ── */
  const oldStaff = useMemo(() => {
    return (staff ?? []).filter((s) => {
      const status = s.status ?? "active";
      const isOld = status !== "active" && status !== "";
      const matchStatus = filterStatus === "all" || status === filterStatus;
      const matchSearch = !search || `${s.firstName} ${s.lastName}`.toLowerCase().includes(search.toLowerCase());
      const matchDesignation = filterDesignation === "all" || (s.designation ?? s.title ?? "").toLowerCase().includes(filterDesignation.toLowerCase());
      return isOld && matchStatus && matchSearch && matchDesignation;
    });
  }, [staff, search, filterStatus, filterDesignation]);

  /* ── open edit ── */
  function openEdit(s: NonNullable<typeof staff>[0]) {
    setFormInit({
      firstName: s.firstName,
      lastName:  s.lastName,
      employeeId: s.employeeId ?? "",
      designation: s.designation ?? s.title ?? "",
      mobileNumber: s.mobileNumber ?? s.phone ?? "",
      whatsappNumber: s.whatsappNumber ?? "",
      landlinePhone: s.landlinePhone ?? "",
      salary: s.salary ?? "",
      email:  s.email  ?? "",
      role:   s.role,
      status: s.status ?? "left",
      cnicNumber: s.cnicNumber ?? "",
      cnicExpiry: s.cnicExpiry ?? "",
      fatherName: s.fatherName ?? "",
      motherName: s.motherName ?? "",
      maritalStatus: s.maritalStatus ?? "none",
      nationality: s.nationality ?? "Pakistan",
      birthPlace: s.birthPlace ?? "",
      religion: s.religion ?? "Islam",
      gender: s.gender ?? "Male",
      bloodGroup: s.bloodGroup ?? "none",
      qualification: s.qualification ?? "",
      dateOfBirth: s.dateOfBirth ?? "",
      writingHand: s.writingHand ?? "none",
      caste: s.caste ?? "",
      disability: s.disability ?? "",
      tags: s.tags ?? "",
      currentAddress: s.currentAddress ?? "",
      permanentAddress: s.permanentAddress ?? "",
      postalCode: s.postalCode ?? "",
      emergencyContactName: s.emergencyContactName ?? "",
      emergencyContactPhone: s.emergencyContactPhone ?? "",
      emergencyContactMobile: s.emergencyContactMobile ?? "",
      emergencyContactRelation: s.emergencyContactRelation ?? "none",
      emergencyContactAddress: s.emergencyContactAddress ?? "",
      joiningDate: s.joinedAt ? new Date(s.joinedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      employmentType: s.employmentType ?? "none",
      department: s.department ?? "none",
      paymentMethod: s.paymentMethod ?? "none",
      bankName: s.bankName ?? "",
      bankBranch: s.bankBranch ?? "",
      bankAccountNumber: s.bankAccountNumber ?? "",
      socialSecurityNo: s.socialSecurityNo ?? "",
      eobiNo: s.eobiNo ?? "",
      taxNumber: s.taxNumber ?? "",
      activeTaxPayer: s.activeTaxPayer ?? "none",
    });
    setEditingId(s.id);
    setFormOpen(true);
  }

  /* ── submit edit ── */
  async function handleSubmit(form: StaffFullFormData) {
    if (!editingId) return;
    const sentinel = (v: string) => (v === "none" || v === "" ? null : v);
    await updateStaff.mutateAsync({
      staffId: editingId,
      data: {
        firstName: form.firstName,
        lastName:  form.lastName,
        email:     sentinel(form.email),
        phone:     sentinel(form.mobileNumber),
        employeeId: sentinel(form.employeeId),
        designation: sentinel(form.designation),
        salary:    sentinel(form.salary),
        status:    form.status || "left",
        role:      (form.role as "school_admin" | "teacher") ?? "teacher",
        mobileNumber: sentinel(form.mobileNumber),
        whatsappNumber: sentinel(form.whatsappNumber),
        landlinePhone: sentinel(form.landlinePhone),
        cnicNumber: sentinel(form.cnicNumber),
        cnicExpiry: sentinel(form.cnicExpiry),
        fatherName: sentinel(form.fatherName),
        motherName: sentinel(form.motherName),
        maritalStatus: sentinel(form.maritalStatus),
        nationality: sentinel(form.nationality),
        birthPlace: sentinel(form.birthPlace),
        religion:  sentinel(form.religion),
        gender:    sentinel(form.gender),
        bloodGroup: sentinel(form.bloodGroup),
        qualification: sentinel(form.qualification),
        dateOfBirth: sentinel(form.dateOfBirth),
        writingHand: sentinel(form.writingHand),
        caste:     sentinel(form.caste),
        disability: sentinel(form.disability),
        tags:      sentinel(form.tags),
        currentAddress: sentinel(form.currentAddress),
        permanentAddress: sentinel(form.permanentAddress),
        postalCode: sentinel(form.postalCode),
        emergencyContactName: sentinel(form.emergencyContactName),
        emergencyContactPhone: sentinel(form.emergencyContactPhone),
        emergencyContactMobile: sentinel(form.emergencyContactMobile),
        emergencyContactRelation: sentinel(form.emergencyContactRelation),
        emergencyContactAddress: sentinel(form.emergencyContactAddress),
        employmentType: sentinel(form.employmentType),
        department: sentinel(form.department),
        paymentMethod: sentinel(form.paymentMethod),
        bankName: sentinel(form.bankName),
        bankBranch: sentinel(form.bankBranch),
        bankAccountNumber: sentinel(form.bankAccountNumber),
        socialSecurityNo: sentinel(form.socialSecurityNo),
        eobiNo: sentinel(form.eobiNo),
        taxNumber: sentinel(form.taxNumber),
        activeTaxPayer: sentinel(form.activeTaxPayer),
      },
    });
    await queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    setFormOpen(false);
  }

  /* ── reinstate to active ── */
  async function handleReinstate(staffId: string) {
    await updateStaff.mutateAsync({
      staffId,
      data: { status: "active" } as Parameters<typeof updateStaff.mutateAsync>[0]["data"],
    });
    await queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
  }

  /* ── delete ── */
  async function handleDelete() {
    if (!deleteId) return;
    await deleteStaff.mutateAsync({ staffId: deleteId });
    await queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    setDeleteId(null);
  }

  return (
    <>
      <div className="space-y-4">
        {/* Search Panel */}
        <div className="bg-white border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Status filter */}
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44 bg-white">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Designation filter */}
            <Select value={filterDesignation} onValueChange={setFilterDesignation}>
              <SelectTrigger className="w-48 bg-white">
                <SelectValue placeholder="Select an option" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Designations</SelectItem>
                {DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>

            <div className="flex-1 min-w-[200px] relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-white" />
            </div>

            <Button className="bg-green-500 hover:bg-green-600 text-white gap-2">
              <Search size={15} /> Search
            </Button>
            <Button variant="outline" onClick={() => setAdvSearchOpen((p) => !p)} className="border-teal-500 text-teal-600 hover:bg-teal-50 gap-2">
              <SlidersHorizontal size={15} /> Advance Search
            </Button>
          </div>

          {advSearchOpen && (
            <div className="border-t pt-3 mt-2 flex items-end gap-4">
              <Button variant="outline" size="sm" onClick={() => { setFilterStatus("all"); setFilterDesignation("all"); setSearch(""); }} className="text-gray-500">
                Reset Filters
              </Button>
            </div>
          )}

          <p className="text-sm text-gray-600">
            There are <span className="text-red-500 font-semibold">{oldStaff.length}</span> former staff members in the records
          </p>
        </div>

        {/* Table */}
        {isLoading ? (
          <Skeleton className="h-64 rounded-lg" />
        ) : (
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#1e2a4a] text-white">
                  <th className="w-10 px-3 py-3 text-left"><input type="checkbox" className="rounded" /></th>
                  <th className="px-3 py-3 text-left font-semibold">Sr.</th>
                  <th className="px-3 py-3 text-left font-semibold">Name</th>
                  <th className="px-3 py-3 text-left font-semibold">Comp.</th>
                  <th className="px-3 py-3 text-left font-semibold">Designation</th>
                  <th className="px-3 py-3 text-left font-semibold">WhatsApp</th>
                  <th className="px-3 py-3 text-left font-semibold">Salary</th>
                  <th className="px-3 py-3 text-left font-semibold">Status</th>
                  <th className="px-3 py-3 text-left font-semibold">Options</th>
                </tr>
              </thead>
              <tbody>
                {oldStaff.map((member, idx) => {
                  const initials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();
                  const status = member.status ?? "left";
                  const badge = STATUS_BADGES[status] ?? { label: status.toUpperCase(), bg: "#6b7280" };
                  const phone = member.whatsappNumber ?? member.mobileNumber ?? member.phone;
                  return (
                    <tr key={member.id} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                      <td className="px-3 py-2.5"><input type="checkbox" className="rounded" /></td>
                      <td className="px-3 py-2.5 text-gray-600">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          {member.photoUrl ? (
                            <img src={member.photoUrl} alt={member.firstName} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-semibold text-xs flex-shrink-0">
                              {initials}
                            </div>
                          )}
                          <span className="text-blue-600 hover:underline cursor-pointer font-medium">
                            {member.firstName} {member.lastName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-gray-700">{member.employeeId ?? "-"}</td>
                      <td className="px-3 py-2.5 text-gray-700">{member.designation ?? member.title ?? "-"}</td>
                      <td className="px-3 py-2.5">
                        {phone ? (
                          <div className="flex items-center gap-1 text-gray-700">
                            <Phone size={13} className="text-green-500" />{phone}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-gray-700">
                        {member.salary ? Number(member.salary).toLocaleString() : "-"}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className="inline-flex items-center px-2.5 py-1 rounded text-white text-xs font-semibold"
                          style={{ backgroundColor: badge.bg }}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1">
                          <button className="flex items-center gap-1 bg-orange-400 hover:bg-orange-500 text-white text-xs font-semibold px-2 py-1 rounded transition-colors">
                            <Printer size={11} /> Print
                          </button>
                          <button
                            onClick={() => handleReinstate(member.id)}
                            title="Reinstate to Active"
                            className="p-1.5 hover:bg-gray-100 rounded text-green-500 transition-colors"
                          >
                            <RotateCcw size={14} />
                          </button>
                          <button
                            onClick={() => openEdit(member)}
                            className="p-1.5 hover:bg-gray-100 rounded text-gray-500 transition-colors"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteId(member.id)}
                            className="p-1.5 hover:bg-gray-100 rounded text-red-400 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {oldStaff.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-gray-400">
                      No former staff members found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full-page Edit Form */}
      {formOpen && (
        <AddStaffForm
          initialData={formInit}
          isEditing
          onClose={() => setFormOpen(false)}
          onSubmit={handleSubmit}
          isSubmitting={updateStaff.isPending}
        />
      )}

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm p-0 overflow-hidden">
          <DialogHeader className="bg-red-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold">Confirm Delete</DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to permanently delete this staff record? This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
              <Button onClick={handleDelete} disabled={deleteStaff.isPending} className="bg-red-500 hover:bg-red-600 text-white">
                Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
