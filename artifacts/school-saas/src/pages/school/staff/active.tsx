import { useState, useMemo } from "react";
import {
  useListStaff,
  useCreateStaff,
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
  UserPlus,
  Upload,
  MessageSquare,
  Search,
  SlidersHorizontal,
  ChevronDown,
  Printer,
  Mail,
  Pencil,
  Trash2,
  Phone,
} from "lucide-react";
import { useLocation } from "wouter";
import AddStaffForm, { EMPTY_STAFF_FORM, type StaffFullFormData } from "./add-staff-form";

const DESIGNATIONS = [
  "Director", "Principal", "Vice Principal", "Head Teacher",
  "Teacher", "Librarian", "Lab Assistant", "Accountant",
  "Clerk", "Security Guard", "Peon",
];

const STATUS_OPTIONS = [
  { value: "active",      label: "Active",     color: "#22c55e" },
  { value: "disabled",    label: "Disable",    color: "#f97316" },
  { value: "expelled",    label: "Expel Now",  color: "#ef4444" },
  { value: "transferred", label: "Transfer",   color: "#3b82f6" },
  { value: "retired",     label: "Retire",     color: "#14b8a6" },
  { value: "left",        label: "Mark Left",  color: "#ec4899" },
];

export default function ActiveStaffPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: staff, isLoading } = useListStaff({
    query: { queryKey: getListStaffQueryKey() },
  });

  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();
  const deleteStaff = useDeleteStaff();

  const [search, setSearch]                     = useState("");
  const [filterDesignation, setFilterDesignation] = useState("all");
  const [advSearchOpen, setAdvSearchOpen]       = useState(false);
  const [advRole, setAdvRole]                   = useState("all");

  const [formOpen, setFormOpen]     = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [formInit, setFormInit]     = useState<Partial<StaffFullFormData>>({});
  const [deleteId, setDeleteId]     = useState<string | null>(null);

  /* ── filter only active staff ── */
  const activeStaff = useMemo(() => {
    return (staff ?? []).filter((s) => {
      const matchStatus      = !s.status || s.status === "active" || s.status === "";
      const matchSearch      = !search || `${s.firstName} ${s.lastName}`.toLowerCase().includes(search.toLowerCase());
      const matchDesignation = filterDesignation === "all" || (s.designation ?? s.title ?? "").toLowerCase().includes(filterDesignation.toLowerCase());
      const matchRole        = advRole === "all" || s.role === advRole;
      return matchStatus && matchSearch && matchDesignation && matchRole;
    });
  }, [staff, search, filterDesignation, advRole]);

  /* ── auto-generate employee ID ── */
  function generateEmployeeId() {
    const existing = (staff ?? [])
      .map(s => s.employeeId ?? "")
      .filter(Boolean);
    let max = 0;
    for (const id of existing) {
      const num = parseInt(id.replace(/\D/g, ""), 10);
      if (!isNaN(num) && num > max) max = num;
    }
    return `EMP-${String(max + 1).padStart(4, "0")}`;
  }

  /* ── open add ── */
  function openAdd() {
    setFormInit({ employeeId: generateEmployeeId() });
    setEditingId(null);
    setFormOpen(true);
  }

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
      status: s.status ?? "active",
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

  /* ── submit (create / update) ── */
  async function handleSubmit(form: StaffFullFormData) {
    const sentinel = (v: string) => (v === "none" || v === "" ? null : v);
    const payload = {
      firstName:   form.firstName,
      lastName:    form.lastName,
      email:       sentinel(form.email),
      phone:       sentinel(form.mobileNumber),
      employeeId:  sentinel(form.employeeId),
      designation: sentinel(form.designation),
      salary:      sentinel(form.salary),
      status:      form.status || "active",
      role:        (form.role as "school_admin" | "teacher") ?? "teacher",
      mobileNumber: sentinel(form.mobileNumber),
      whatsappNumber: sentinel(form.whatsappNumber),
      landlinePhone: sentinel(form.landlinePhone),
      cnicNumber:  sentinel(form.cnicNumber),
      cnicExpiry:  sentinel(form.cnicExpiry),
      fatherName:  sentinel(form.fatherName),
      motherName:  sentinel(form.motherName),
      maritalStatus: sentinel(form.maritalStatus),
      nationality: sentinel(form.nationality),
      birthPlace:  sentinel(form.birthPlace),
      religion:    sentinel(form.religion),
      gender:      sentinel(form.gender),
      bloodGroup:  sentinel(form.bloodGroup),
      qualification: sentinel(form.qualification),
      dateOfBirth: sentinel(form.dateOfBirth),
      writingHand: sentinel(form.writingHand),
      caste:       sentinel(form.caste),
      disability:  sentinel(form.disability),
      tags:        sentinel(form.tags),
      currentAddress:   sentinel(form.currentAddress),
      permanentAddress: sentinel(form.permanentAddress),
      postalCode:       sentinel(form.postalCode),
      emergencyContactName:     sentinel(form.emergencyContactName),
      emergencyContactPhone:    sentinel(form.emergencyContactPhone),
      emergencyContactMobile:   sentinel(form.emergencyContactMobile),
      emergencyContactRelation: sentinel(form.emergencyContactRelation),
      emergencyContactAddress:  sentinel(form.emergencyContactAddress),
      employmentType:   sentinel(form.employmentType),
      department:       sentinel(form.department),
      paymentMethod:    sentinel(form.paymentMethod),
      bankName:         sentinel(form.bankName),
      bankBranch:       sentinel(form.bankBranch),
      bankAccountNumber: sentinel(form.bankAccountNumber),
      socialSecurityNo: sentinel(form.socialSecurityNo),
      eobiNo:           sentinel(form.eobiNo),
      taxNumber:        sentinel(form.taxNumber),
      activeTaxPayer:   sentinel(form.activeTaxPayer),
    };

    if (editingId) {
      await updateStaff.mutateAsync({ staffId: editingId, data: payload });
    } else {
      await createStaff.mutateAsync({ data: payload });
    }
    await queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    setFormOpen(false);
  }

  /* ── status change inline ── */
  async function handleStatusChange(staffId: string, newStatus: string) {
    await updateStaff.mutateAsync({
      staffId,
      data: { status: newStatus } as Parameters<typeof updateStaff.mutateAsync>[0]["data"],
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
        {/* Top Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button onClick={openAdd} className="bg-red-500 hover:bg-red-600 text-white font-semibold gap-2">
            <UserPlus size={16} /> Add New Staff
          </Button>
          <Button className="bg-blue-500 hover:bg-blue-600 text-white font-semibold gap-2">
            <Upload size={16} /> Import Data
          </Button>
          <Button className="bg-green-500 hover:bg-green-600 text-white font-semibold gap-2">
            <MessageSquare size={16} /> Send SMS
          </Button>
        </div>

        {/* Search Panel */}
        <div className="bg-white border rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={filterDesignation} onValueChange={setFilterDesignation}>
              <SelectTrigger className="w-52 bg-white">
                <SelectValue placeholder="Select an option" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Designations</SelectItem>
                {DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>

            <div className="flex-1 min-w-[220px] relative">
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
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Role</label>
                <Select value={advRole} onValueChange={setAdvRole}>
                  <SelectTrigger className="bg-white w-40">
                    <SelectValue placeholder="All Roles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="school_admin">Admin</SelectItem>
                    <SelectItem value="teacher">Teacher</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="sm" onClick={() => setAdvRole("all")} className="text-gray-500">
                Reset Filters
              </Button>
            </div>
          )}

          <p className="text-sm text-gray-600">
            There are <span className="text-red-500 font-semibold">{activeStaff.length}</span> staff members registered in the staff data bank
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
                {activeStaff.map((member, idx) => {
                  const initials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();
                  const currentStatus = member.status ?? "active";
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
                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-semibold text-xs flex-shrink-0">
                              {initials}
                            </div>
                          )}
                          <span
                            onClick={() => setLocation(`/staff/profile/${member.id}`)}
                            className="text-blue-600 hover:underline cursor-pointer font-medium"
                          >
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
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="flex items-center gap-1 bg-green-500 hover:bg-green-600 text-white text-xs font-semibold px-2.5 py-1 rounded transition-colors">
                              {currentStatus.toUpperCase()} <ChevronDown size={12} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-36">
                            {STATUS_OPTIONS.filter((s) => s.value !== "active").map((opt) => (
                              <DropdownMenuItem key={opt.value} onClick={() => handleStatusChange(member.id, opt.value)} className="gap-2 cursor-pointer">
                                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: opt.color }} />
                                {opt.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1">
                          <button className="flex items-center gap-1 bg-orange-400 hover:bg-orange-500 text-white text-xs font-semibold px-2 py-1 rounded transition-colors">
                            <Printer size={11} /> Print
                          </button>
                          <button className="p-1.5 hover:bg-gray-100 rounded text-gray-500 transition-colors">
                            <Mail size={14} />
                          </button>
                          <button onClick={() => openEdit(member)} className="p-1.5 hover:bg-gray-100 rounded text-gray-500 transition-colors">
                            <Pencil size={14} />
                          </button>
                          <button onClick={() => setDeleteId(member.id)} className="p-1.5 hover:bg-gray-100 rounded text-red-400 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {activeStaff.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-gray-400">
                      No active staff members found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full-page Add / Edit Form */}
      {formOpen && (
        <AddStaffForm
          initialData={formInit}
          isEditing={!!editingId}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSubmit}
          isSubmitting={createStaff.isPending || updateStaff.isPending}
          onRegenerateId={generateEmployeeId}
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
              Are you sure you want to delete this staff member? This action cannot be undone.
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
