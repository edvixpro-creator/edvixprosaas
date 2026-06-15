import { useState, useRef } from "react";
import type { Student, StudentInput } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GraduationCap,
  User,
  Upload,
  Save,
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  Hash,
  Calendar,
  CreditCard,
  X,
} from "lucide-react";

const GENDER_OPTIONS = ["Male", "Female", "Other"];
const RELATION_OPTIONS = ["Father", "Mother", "Brother", "Sister", "Uncle", "Aunt", "Grandparent", "Guardian", "Other"];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const RELIGIONS = ["Islam", "Christianity", "Hinduism", "Sikhism", "Other"];

function SectionHeading({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <div className={`flex items-center gap-2 text-sm font-semibold uppercase tracking-wide ${color} mb-3`}>
      {icon}
      {label}
    </div>
  );
}

export interface StudentFullFormProps {
  initial: Student;
  classes: { id: string; name: string }[];
  sections: { id: string; name: string; classId: string }[];
  onSave: (data: StudentInput) => void;
  onCancel: () => void;
  saving: boolean;
}

export function StudentFullEditForm({ initial, classes, sections, onSave, onCancel, saving }: StudentFullFormProps) {
  const [form, setForm] = useState({
    admissionNo: initial.admissionNo ?? "",
    classRollNo: (initial as any).classRollNo ?? "",
    classId: initial.classId ?? "",
    sectionId: (initial as any).sectionId ?? "",
    admissionDate: initial.enrolledAt ? initial.enrolledAt.slice(0, 10) : "",
    discount: "",
    studentName: `${initial.firstName} ${initial.lastName}`.trim(),
    fatherName: initial.guardianName ?? "",
    fatherCnic: initial.fatherCnic ?? "",
    familyNo: "",
    fatherMobile: initial.guardianPhone ?? "",
    fatherQualification: "",
    fatherOccupation: "",
    guardianMobile: initial.guardianPhone ?? "",
    whatsapp: "",
    dateOfBirth: initial.dateOfBirth ?? "",
    studentCnic: "",
    casteRace: "",
    gender: initial.gender ?? "Male",
    currentAddress: "",
    motherName: "",
    motherCnic: "",
    motherMobile: "",
    motherQualification: "",
    guardianName: initial.guardianName ?? "",
    guardianRelation: "",
    emergencyRelation: "",
    emergencyContact: "",
    emergencyPhone: "",
    emergencyMobile: "",
    emergencyAddress: "",
    utmSource: "",
    admissionFormNo: "",
    serialNo: "",
    previousClass: "",
    previousSchool: "",
    region: "",
    bloodGroup: "",
    studentMobile: "",
    birthPlace: "",
    religion: "",
    nationality: "",
    permanentAddress: "",
    email: initial.email ?? "",
    photoUrl: initial.photoUrl ?? "",
  });

  const [otherOpen, setOtherOpen] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initial.photoUrl ?? null);
  const photoRef = useRef<HTMLInputElement>(null);

  const f = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [key]: e.target.value }));

  const nameParts = form.studentName.trim().split(/\s+/);
  const firstName = nameParts[0] ?? initial.firstName;
  const lastName = nameParts.slice(1).join(" ") || initial.lastName;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      firstName,
      lastName,
      admissionNo: form.admissionNo || null,
      classRollNo: form.classRollNo || null,
      classId: form.classId || null,
      sectionId: form.sectionId || null,
      gender: form.gender || null,
      dateOfBirth: form.dateOfBirth || null,
      email: form.email || null,
      guardianName: form.fatherName || form.guardianName || null,
      guardianPhone: form.guardianMobile || form.fatherMobile || null,
      guardianEmail: null,
      fatherCnic: form.fatherCnic || null,
      photoUrl: photoPreview || form.photoUrl || null,
      status: initial.status,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-0">
      {/* Top meta row */}
      <div className="bg-white border rounded-lg p-4 mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-gray-700">
            Editing: <span className="text-blue-600">{initial.firstName} {initial.lastName}</span>
          </p>
          <p className="text-xs text-muted-foreground">Admission No: {initial.admissionNo}</p>
        </div>

        {/* Upload / preview photo */}
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-3 min-w-[220px] space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
            <Upload size={11} /> Student Photo
          </p>
          {photoPreview ? (
            <div className="flex items-center gap-2">
              <img src={photoPreview} alt="Preview" className="h-16 w-16 object-cover rounded border" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-red-400"
                onClick={() => { setPhotoPreview(null); setForm((p) => ({ ...p, photoUrl: "" })); }}
              >
                <X size={14} />
              </Button>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Select image or paste URL below</p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => photoRef.current?.click()}>
                  Choose file
                </Button>
              </div>
            </>
          )}
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setPhotoPreview(URL.createObjectURL(file));
            }}
          />
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Photo URL</Label>
            <Input
              placeholder="https://..."
              value={form.photoUrl}
              className="text-xs h-7"
              onChange={(e) => { setForm((p) => ({ ...p, photoUrl: e.target.value })); setPhotoPreview(e.target.value || null); }}
            />
          </div>
        </div>
      </div>

      {/* Academic Data */}
      <div className="bg-white border rounded-lg p-5 mb-4">
        <SectionHeading icon={<GraduationCap size={15} />} label="Academic Data" color="text-teal-600" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">
              Admission / GR No <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input value={form.admissionNo} onChange={f("admissionNo")} className="pl-7" required />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class Roll No</Label>
            <div className="relative">
              <Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="e.g. 01" value={form.classRollNo} onChange={f("classRollNo")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class</Label>
            <Select value={form.classId} onValueChange={(v) => setForm((p) => ({ ...p, classId: v, sectionId: "" }))}>
              <SelectTrigger><SelectValue placeholder="Select Class" /></SelectTrigger>
              <SelectContent>
                {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Section</Label>
            <Select value={form.sectionId} onValueChange={(v) => setForm((p) => ({ ...p, sectionId: v }))}>
              <SelectTrigger><SelectValue placeholder="Select Section" /></SelectTrigger>
              <SelectContent>
                {sections.filter(s => s.classId === form.classId).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Admission Date</Label>
            <div className="relative">
              <Calendar size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input type="date" value={form.admissionDate} onChange={f("admissionDate")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Discount (if any)</Label>
            <Input placeholder="Enter Discount Amount" value={form.discount} onChange={f("discount")} />
          </div>
        </div>
      </div>

      {/* Student & Father Information */}
      <div className="bg-white border rounded-lg p-5 mb-4">
        <SectionHeading icon={<User size={15} />} label="Student & Father Information" color="text-teal-600" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Select Family</Label>
            <Input placeholder="Search a family by name or family number" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Father C.N.I.C #</Label>
            <div className="relative">
              <CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Father C.N.I.C #" value={form.fatherCnic} onChange={f("fatherCnic")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Family No</Label>
            <Input placeholder="Family No" value={form.familyNo} onChange={f("familyNo")} />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Student Name <span className="text-red-500">*</span></Label>
            <div className="relative">
              <User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Enter Student Name" value={form.studentName} onChange={f("studentName")} className="pl-7" required />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Father Name</Label>
            <div className="relative">
              <User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Enter Father Name" value={form.fatherName} onChange={f("fatherName")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Father Mobile</Label>
            <div className="relative">
              <Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Enter Father Mobile" value={form.fatherMobile} onChange={f("fatherMobile")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Father Qualification</Label>
            <div className="relative">
              <GraduationCap size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Enter Father Qualification" value={form.fatherQualification} onChange={f("fatherQualification")} className="pl-7" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Father Occupation</Label>
            <Select value={form.fatherOccupation} onValueChange={(v) => setForm((p) => ({ ...p, fatherOccupation: v }))}>
              <SelectTrigger><SelectValue placeholder="Select Occupation" /></SelectTrigger>
              <SelectContent>
                {["Business", "Government Employee", "Private Employee", "Teacher", "Doctor", "Engineer", "Farmer", "Other"].map((o) => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Guardian Mobile</Label>
            <div className="relative">
              <Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Father Mobile" value={form.guardianMobile} onChange={f("guardianMobile")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">WhatsApp Number</Label>
            <div className="relative">
              <Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Enter WhatsApp Number" value={form.whatsapp} onChange={f("whatsapp")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Date Of Birth</Label>
            <div className="relative">
              <Calendar size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input type="date" value={form.dateOfBirth} onChange={f("dateOfBirth")} className="pl-7" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Student C.N.I.C #</Label>
            <div className="relative">
              <CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="xxxxxxxxxxx" value={form.studentCnic} onChange={f("studentCnic")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Caste / Race</Label>
            <div className="relative">
              <Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Caste / Race" value={form.casteRace} onChange={f("casteRace")} className="pl-7" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gender</Label>
            <Select value={form.gender} onValueChange={(v) => setForm((p) => ({ ...p, gender: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {GENDER_OPTIONS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1" />

          <div className="space-y-1 sm:col-span-4">
            <Label className="text-xs text-muted-foreground">Current Address</Label>
            <div className="relative">
              <MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input placeholder="Enter Current Address" value={form.currentAddress} onChange={f("currentAddress")} className="pl-7" />
            </div>
          </div>
        </div>
      </div>

      {/* Other Details (collapsible) */}
      <div className="bg-white border rounded-lg overflow-hidden mb-4">
        <button
          type="button"
          className="w-full flex items-center justify-between bg-[#5a44c8] hover:bg-[#4b37b5] px-5 py-3 text-white transition-colors"
          onClick={() => setOtherOpen((o) => !o)}
        >
          <span className="font-semibold text-sm">Student Other Details</span>
          <div className="flex items-center gap-2 text-sm text-white/80">
            {otherOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            Toggle Details
          </div>
        </button>

        {otherOpen && (
          <div className="p-5 space-y-6">
            {/* Mother Information */}
            <div>
              <SectionHeading icon={<User size={14} />} label="Mother Information" color="text-orange-500" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mother Name</Label>
                  <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Mother Name" value={form.motherName} onChange={f("motherName")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mother C.N.I.C #</Label>
                  <div className="relative"><CreditCard size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Mother C.N.I.C #" value={form.motherCnic} onChange={f("motherCnic")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mother Mobile</Label>
                  <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Enter Mother Mobile" value={form.motherMobile} onChange={f("motherMobile")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mother Qualification</Label>
                  <div className="relative"><GraduationCap size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Enter Mother Qualification" value={form.motherQualification} onChange={f("motherQualification")} className="pl-7" /></div>
                </div>
              </div>
            </div>

            {/* Guardian Information */}
            <div>
              <SectionHeading icon={<User size={14} />} label="Guardian Information" color="text-red-500" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs text-muted-foreground">Guardian Name</Label>
                  <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Enter Guardian Name" value={form.guardianName} onChange={f("guardianName")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Relation</Label>
                  <Select value={form.guardianRelation} onValueChange={(v) => setForm((p) => ({ ...p, guardianRelation: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Relation" /></SelectTrigger>
                    <SelectContent>{RELATION_OPTIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Emergency Contact */}
            <div>
              <SectionHeading icon={<Phone size={14} />} label="Emergency Contact Information" color="text-red-500" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Relation</Label>
                  <Select value={form.emergencyRelation} onValueChange={(v) => setForm((p) => ({ ...p, emergencyRelation: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Relation" /></SelectTrigger>
                    <SelectContent>{RELATION_OPTIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Contact Name</Label>
                  <div className="relative"><User size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Contact Name" value={form.emergencyContact} onChange={f("emergencyContact")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Phone (Landline)</Label>
                  <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Phone Number" value={form.emergencyPhone} onChange={f("emergencyPhone")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Mobile Number</Label>
                  <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Mobile Number" value={form.emergencyMobile} onChange={f("emergencyMobile")} className="pl-7" /></div>
                </div>
                <div className="space-y-1 sm:col-span-4">
                  <Label className="text-xs text-muted-foreground">Address</Label>
                  <div className="relative"><MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Enter contact address" value={form.emergencyAddress} onChange={f("emergencyAddress")} className="pl-7" /></div>
                </div>
              </div>
            </div>

            {/* Other Information */}
            <div>
              <SectionHeading icon={<Hash size={14} />} label="Other Information" color="text-teal-600" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">UTM Source</Label>
                  <Select value={form.utmSource} onValueChange={(v) => setForm((p) => ({ ...p, utmSource: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Source" /></SelectTrigger>
                    <SelectContent>{["Walk-in", "Referral", "Social Media", "Website", "Other"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Admission Form Number</Label>
                  <div className="relative"><Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Admission Form No" value={form.admissionFormNo} onChange={f("admissionFormNo")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Register Serial No</Label>
                  <div className="relative"><Hash size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Serial Number" value={form.serialNo} onChange={f("serialNo")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Previous Class</Label>
                  <div className="relative"><GraduationCap size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Class Name" value={form.previousClass} onChange={f("previousClass")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Previous School</Label>
                  <Select value={form.previousSchool} onValueChange={(v) => setForm((p) => ({ ...p, previousSchool: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select an option" /></SelectTrigger>
                    <SelectContent><SelectItem value="other">Other</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Region</Label>
                  <Select value={form.region} onValueChange={(v) => setForm((p) => ({ ...p, region: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Region" /></SelectTrigger>
                    <SelectContent>{["North", "South", "East", "West", "Central"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Blood Group</Label>
                  <Select value={form.bloodGroup} onValueChange={(v) => setForm((p) => ({ ...p, bloodGroup: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select an option" /></SelectTrigger>
                    <SelectContent>{BLOOD_GROUPS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Student Mobile</Label>
                  <div className="relative"><Phone size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Student Mobile Number" value={form.studentMobile} onChange={f("studentMobile")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Birth Place</Label>
                  <div className="relative"><MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Birth Place" value={form.birthPlace} onChange={f("birthPlace")} className="pl-7" /></div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Religion</Label>
                  <Select value={form.religion} onValueChange={(v) => setForm((p) => ({ ...p, religion: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Religion" /></SelectTrigger>
                    <SelectContent>{RELIGIONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Nationality</Label>
                  <Select value={form.nationality} onValueChange={(v) => setForm((p) => ({ ...p, nationality: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Nationality" /></SelectTrigger>
                    <SelectContent>{["Pakistani", "Afghan", "Indian", "Other"].map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <Input type="email" placeholder="Student Email" value={form.email} onChange={f("email")} />
                </div>
                <div className="space-y-1 sm:col-span-4">
                  <Label className="text-xs text-muted-foreground">Permanent Address</Label>
                  <div className="relative"><MapPin size={13} className="absolute left-2.5 top-2.5 text-muted-foreground" /><Input placeholder="Permanent Address" value={form.permanentAddress} onChange={f("permanentAddress")} className="pl-7" /></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Form actions */}
      <div className="flex justify-end gap-3 pt-2 pb-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving} className="bg-[#1e3a5f] hover:bg-[#162d4a] text-white gap-2">
          <Save size={14} />
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
