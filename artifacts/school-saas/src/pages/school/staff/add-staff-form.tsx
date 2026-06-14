import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, User, Phone, Briefcase, Save, RefreshCw } from "lucide-react";

const DESIGNATIONS = [
  "Director", "Principal", "Vice Principal", "Head Teacher",
  "Teacher", "Librarian", "Lab Assistant", "Accountant",
  "Clerk", "Security Guard", "Peon",
];
const DEPARTMENTS = [
  "Administration", "Teaching", "Science", "Mathematics",
  "Languages", "Arts", "Physical Education", "Library",
  "Accounts", "IT", "Support Staff",
];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const RELATIONS = ["Father", "Mother", "Spouse", "Sibling", "Friend", "Other"];
const EMPLOYMENT_TYPES = ["Permanent", "Contractual", "Visiting", "Probationary", "Part-Time"];
const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Cheque"];

export interface StaffFullFormData {
  // Basic
  firstName: string;
  lastName: string;
  employeeId: string;
  role: string;
  status: string;
  email: string;
  // Personal
  cnicNumber: string;
  cnicExpiry: string;
  fatherName: string;
  motherName: string;
  maritalStatus: string;
  nationality: string;
  birthPlace: string;
  religion: string;
  gender: string;
  bloodGroup: string;
  qualification: string;
  dateOfBirth: string;
  writingHand: string;
  salary: string;
  caste: string;
  disability: string;
  tags: string;
  // Contact
  landlinePhone: string;
  mobileNumber: string;
  whatsappNumber: string;
  currentAddress: string;
  permanentAddress: string;
  postalCode: string;
  // Emergency
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactMobile: string;
  emergencyContactRelation: string;
  emergencyContactAddress: string;
  // Professional
  joiningDate: string;
  employmentType: string;
  department: string;
  designation: string;
  paymentMethod: string;
  bankName: string;
  bankBranch: string;
  bankAccountNumber: string;
  socialSecurityNo: string;
  eobiNo: string;
  taxNumber: string;
  activeTaxPayer: string;
}

export const EMPTY_STAFF_FORM: StaffFullFormData = {
  firstName: "", lastName: "", employeeId: "", role: "teacher", status: "active", email: "",
  cnicNumber: "", cnicExpiry: "", fatherName: "", motherName: "",
  maritalStatus: "none", nationality: "Pakistan", birthPlace: "", religion: "Islam",
  gender: "Male", bloodGroup: "none", qualification: "", dateOfBirth: "", writingHand: "none",
  salary: "", caste: "", disability: "", tags: "",
  landlinePhone: "", mobileNumber: "", whatsappNumber: "", currentAddress: "",
  permanentAddress: "", postalCode: "",
  emergencyContactName: "", emergencyContactPhone: "", emergencyContactMobile: "",
  emergencyContactRelation: "none", emergencyContactAddress: "",
  joiningDate: new Date().toISOString().slice(0, 10),
  employmentType: "none", department: "none", designation: "none",
  paymentMethod: "none", bankName: "", bankBranch: "", bankAccountNumber: "",
  socialSecurityNo: "", eobiNo: "", taxNumber: "", activeTaxPayer: "none",
};

interface SectionHeaderProps {
  color: string;
  icon: React.ReactNode;
  label: string;
}
function SectionHeader({ color, icon, label }: SectionHeaderProps) {
  return (
    <div
      className="flex items-center justify-center gap-2 py-3 text-white font-semibold text-sm tracking-wide"
      style={{ backgroundColor: color }}
    >
      {icon}
      {label}
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-medium text-gray-600">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </Label>
      {children}
    </div>
  );
}

interface AddStaffFormProps {
  initialData?: Partial<StaffFullFormData>;
  isEditing?: boolean;
  onClose: () => void;
  onSubmit: (data: StaffFullFormData) => Promise<void>;
  isSubmitting?: boolean;
  onRegenerateId?: () => string;
}

export default function AddStaffForm({ initialData, isEditing, onClose, onSubmit, isSubmitting, onRegenerateId }: AddStaffFormProps) {
  const [form, setForm] = useState<StaffFullFormData>({ ...EMPTY_STAFF_FORM, ...initialData });

  function set(key: keyof StaffFullFormData, value: string) {
    setForm((p) => ({ ...p, [key]: value }));
  }

  function sel(key: keyof StaffFullFormData) {
    return (v: string) => set(key, v);
  }

  async function handleSave() {
    await onSubmit(form);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between bg-green-500 px-6 py-3 flex-shrink-0">
        <h2 className="text-white font-semibold text-base">
          {isEditing ? "Edit Staff Member" : "Add New Staff"}
        </h2>
        <button onClick={onClose} className="text-white hover:text-green-100 transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        {/* ── PERSONAL INFORMATION ── */}
        <SectionHeader color="#1e3a5f" icon={<User size={15} />} label="PERSONAL INFORMATION" />
        <div className="p-5 grid grid-cols-4 gap-4">
          <Field label="Name" required>
            <div className="flex gap-2">
              <Input
                placeholder="First Name"
                value={form.firstName}
                onChange={(e) => set("firstName", e.target.value)}
                className="text-sm"
              />
              <Input
                placeholder="Last Name"
                value={form.lastName}
                onChange={(e) => set("lastName", e.target.value)}
                className="text-sm"
              />
            </div>
          </Field>
          <Field label="C.N.I.C #">
            <Input placeholder="C.N.I.C #" value={form.cnicNumber} onChange={(e) => set("cnicNumber", e.target.value)} className="text-sm" />
          </Field>
          <Field label="C.N.I.C # Expiry">
            <Input type="date" value={form.cnicExpiry} onChange={(e) => set("cnicExpiry", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Father Name">
            <Input placeholder="Father Name" value={form.fatherName} onChange={(e) => set("fatherName", e.target.value)} className="text-sm" />
          </Field>

          <Field label="Mother Name">
            <Input placeholder="Mother Name" value={form.motherName} onChange={(e) => set("motherName", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Marital Status">
            <Select value={form.maritalStatus} onValueChange={sel("maritalStatus")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select an option" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select an option</SelectItem>
                <SelectItem value="Single">Single</SelectItem>
                <SelectItem value="Married">Married</SelectItem>
                <SelectItem value="Divorced">Divorced</SelectItem>
                <SelectItem value="Widowed">Widowed</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Nationality">
            <Select value={form.nationality} onValueChange={sel("nationality")}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Pakistan">Pakistan</SelectItem>
                <SelectItem value="Afghanistan">Afghanistan</SelectItem>
                <SelectItem value="India">India</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Birth Place">
            <Input placeholder="Birth Place" value={form.birthPlace} onChange={(e) => set("birthPlace", e.target.value)} className="text-sm" />
          </Field>

          <Field label="Religion">
            <Select value={form.religion} onValueChange={sel("religion")}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Islam">Islam</SelectItem>
                <SelectItem value="Christianity">Christianity</SelectItem>
                <SelectItem value="Hinduism">Hinduism</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Gender">
            <Select value={form.gender} onValueChange={sel("gender")}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Male">Male</SelectItem>
                <SelectItem value="Female">Female</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Blood Group">
            <Select value={form.bloodGroup} onValueChange={sel("bloodGroup")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select Group" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select Group</SelectItem>
                {BLOOD_GROUPS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Qualification">
            <Input placeholder="Qualification" value={form.qualification} onChange={(e) => set("qualification", e.target.value)} className="text-sm" />
          </Field>

          <Field label="Date of Birth">
            <Input type="date" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Writing Hand">
            <Select value={form.writingHand} onValueChange={sel("writingHand")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select an option" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select an option</SelectItem>
                <SelectItem value="Right">Right</SelectItem>
                <SelectItem value="Left">Left</SelectItem>
                <SelectItem value="Both">Both</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Basic Salary" required>
            <Input
              type="number"
              placeholder="15520"
              value={form.salary}
              onChange={(e) => set("salary", e.target.value)}
              className="text-sm"
            />
          </Field>
          <Field label="Caste (Race)">
            <Input placeholder="Enter Caste" value={form.caste} onChange={(e) => set("caste", e.target.value)} className="text-sm" />
          </Field>

          <Field label="Disability (if any)">
            <Input placeholder="Any Disability" value={form.disability} onChange={(e) => set("disability", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Tags">
            <Input placeholder="Tags" value={form.tags} onChange={(e) => set("tags", e.target.value)} className="text-sm col-span-3" />
          </Field>
        </div>

        {/* ── CONTACT INFORMATION ── */}
        <SectionHeader color="#22c55e" icon={<Phone size={15} />} label="CONTACT INFORMATION" />
        <div className="p-5 grid grid-cols-4 gap-4">
          <Field label="Phone (Landline)">
            <Input placeholder="Phone Number" value={form.landlinePhone} onChange={(e) => set("landlinePhone", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Mobile Number" required>
            <Input placeholder="Mobile Number" value={form.mobileNumber} onChange={(e) => set("mobileNumber", e.target.value)} className="text-sm" />
          </Field>
          <Field label="WhatsApp Number">
            <Input placeholder="WhatsApp No." value={form.whatsappNumber} onChange={(e) => set("whatsappNumber", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Email Address">
            <Input type="email" placeholder="Email Address" value={form.email} onChange={(e) => set("email", e.target.value)} className="text-sm" />
          </Field>

          <div className="col-span-2">
            <Field label="Current Address">
              <Input placeholder="Enter current address" value={form.currentAddress} onChange={(e) => set("currentAddress", e.target.value)} className="text-sm" />
            </Field>
          </div>
          <div className="col-span-1">
            <Field label="Permanent Address">
              <Input placeholder="Enter permanent address" value={form.permanentAddress} onChange={(e) => set("permanentAddress", e.target.value)} className="text-sm" />
            </Field>
          </div>
          <Field label="Postal Code">
            <Input placeholder="Enter postal code" value={form.postalCode} onChange={(e) => set("postalCode", e.target.value)} className="text-sm" />
          </Field>
        </div>

        {/* ── EMERGENCY CONTACT INFORMATION ── */}
        <SectionHeader color="#f97316" icon={<Phone size={15} />} label="EMERGENCY CONTACT INFORMATION" />
        <div className="p-5 grid grid-cols-4 gap-4">
          <Field label="Contact Name">
            <Input placeholder="Contact Name" value={form.emergencyContactName} onChange={(e) => set("emergencyContactName", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Phone (Landline)">
            <Input placeholder="Phone Number" value={form.emergencyContactPhone} onChange={(e) => set("emergencyContactPhone", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Mobile Number">
            <Input placeholder="Mobile Number" value={form.emergencyContactMobile} onChange={(e) => set("emergencyContactMobile", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Relation">
            <Select value={form.emergencyContactRelation} onValueChange={sel("emergencyContactRelation")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select Relation" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select Relation</SelectItem>
                {RELATIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>

          <div className="col-span-4">
            <Field label="Address">
              <Input placeholder="Enter contact address" value={form.emergencyContactAddress} onChange={(e) => set("emergencyContactAddress", e.target.value)} className="text-sm" />
            </Field>
          </div>
        </div>

        {/* ── PROFESSIONAL INFORMATION ── */}
        <SectionHeader color="#dc2626" icon={<Briefcase size={15} />} label="PROFESSIONAL INFORMATION" />
        <div className="p-5 grid grid-cols-4 gap-4">
          <Field label="Employee ID">
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Input
                  value={form.employeeId}
                  onChange={(e) => set("employeeId", e.target.value)}
                  className="text-sm pr-16 font-mono"
                  placeholder="EMP-0001"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                  AUTO
                </span>
              </div>
              {!isEditing && onRegenerateId && (
                <button
                  type="button"
                  title="Regenerate ID"
                  onClick={() => set("employeeId", onRegenerateId())}
                  className="shrink-0 h-9 w-9 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-100 text-gray-500 transition-colors"
                >
                  <RefreshCw size={13} />
                </button>
              )}
            </div>
          </Field>
          <Field label="Joining Date">
            <Input type="date" value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Employment Type">
            <Select value={form.employmentType} onValueChange={sel("employmentType")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select Type</SelectItem>
                {EMPLOYMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Department">
            <Select value={form.department} onValueChange={sel("department")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select Department</SelectItem>
                {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Designation">
            <Select value={form.designation} onValueChange={sel("designation")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select Designation" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select Designation</SelectItem>
                {DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Payment Method">
            <Select value={form.paymentMethod} onValueChange={sel("paymentMethod")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select</SelectItem>
                {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Bank Name">
            <Input placeholder="Bank Name" value={form.bankName} onChange={(e) => set("bankName", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Bank Branch">
            <Input placeholder="Bank Branch" value={form.bankBranch} onChange={(e) => set("bankBranch", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Account Number">
            <Input placeholder="Bank Account Number" value={form.bankAccountNumber} onChange={(e) => set("bankAccountNumber", e.target.value)} className="text-sm" />
          </Field>

          <Field label="Social Security No#">
            <Input placeholder="Social Security Number" value={form.socialSecurityNo} onChange={(e) => set("socialSecurityNo", e.target.value)} className="text-sm" />
          </Field>
          <Field label="EOBI No#">
            <Input placeholder="EOBI Number" value={form.eobiNo} onChange={(e) => set("eobiNo", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Tax Number">
            <Input placeholder="Tax Number" value={form.taxNumber} onChange={(e) => set("taxNumber", e.target.value)} className="text-sm" />
          </Field>
          <Field label="Active Tax Payer">
            <Select value={form.activeTaxPayer} onValueChange={sel("activeTaxPayer")}>
              <SelectTrigger className="text-sm"><SelectValue placeholder="Select an option" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select an option</SelectItem>
                <SelectItem value="Yes">Yes</SelectItem>
                <SelectItem value="No">No</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        {/* Bottom padding */}
        <div className="h-6" />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-3 px-6 py-4 border-t bg-white flex-shrink-0">
        <Button variant="ghost" onClick={onClose} className="text-blue-500 hover:text-blue-600">
          Close
        </Button>
        <Button
          onClick={handleSave}
          disabled={!form.firstName || !form.lastName || isSubmitting}
          className="bg-green-500 hover:bg-green-600 text-white gap-2"
        >
          <Save size={15} />
          Save
        </Button>
      </div>
    </div>
  );
}
