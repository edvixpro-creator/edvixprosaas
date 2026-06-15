import { useState, useMemo } from "react";
import {
  useListStudents,
  getListStudentsQueryKey,
  useGetCampusSetting,
  getGetCampusSettingQueryKey,
} from "@workspace/api-client-react";
import type { Student } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "@/contexts/theme-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Printer,
  Palette,
  CreditCard,
  LayoutTemplate,
  GraduationCap,
  Phone,
  MapPin,
  Mail,
} from "lucide-react";
import { formatDate } from "./student-status";

/* ── Persistence ──────────────────────────────────────────── */
const LS_KEY = "student_card_design_v2";

const COLOR_PRESETS = [
  { label: "Navy",    from: "#1e3a5f", to: "#0f2544" },
  { label: "Emerald", from: "#065f46", to: "#022c22" },
  { label: "Crimson", from: "#7f1d1d", to: "#450a0a" },
  { label: "Purple",  from: "#4c1d95", to: "#2e1065" },
  { label: "Teal",    from: "#134e4a", to: "#042f2e" },
  { label: "Slate",   from: "#1e293b", to: "#0f172a" },
  { label: "Amber",   from: "#92400e", to: "#451a03" },
  { label: "Rose",    from: "#881337", to: "#4c0519" },
  { label: "Indigo",  from: "#312e81", to: "#1e1b4b" },
  { label: "Cyan",    from: "#164e63", to: "#083344" },
  { label: "Stone",   from: "#292524", to: "#1c1917" },
  { label: "Sky",     from: "#0c4a6e", to: "#082f49" },
];

interface CardDesign {
  colorFrom: string;
  colorTo: string;
  cardTitle: string;
  showLogo: boolean;
  showSchoolName: boolean;
  showAdmissionNo: boolean;
  showClass: boolean;
  showSection: boolean;
  showDOB: boolean;
  showGuardian: boolean;
  showGuardianPhone: boolean;
  showAcademicYear: boolean;
  showBackLogo: boolean;
  showAddress: boolean;
  showSchoolPhone: boolean;
  showSchoolEmail: boolean;
  showMotto: boolean;
  showPrincipalLine: boolean;
  customBackText: string;
  backLayout: "rules" | "contact" | "both";
}

const DEFAULT: CardDesign = {
  colorFrom: "#1e3a5f",
  colorTo: "#0f2544",
  cardTitle: "Student Identity Card",
  showLogo: true,
  showSchoolName: true,
  showAdmissionNo: true,
  showClass: true,
  showSection: false,
  showDOB: true,
  showGuardian: false,
  showGuardianPhone: false,
  showAcademicYear: true,
  showBackLogo: true,
  showAddress: true,
  showSchoolPhone: true,
  showSchoolEmail: true,
  showMotto: true,
  showPrincipalLine: true,
  customBackText: "This card is the property of the school. If found, please return to the nearest school office.",
  backLayout: "both",
};

function loadDesign(): CardDesign {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT;
}
function saveDesign(d: CardDesign) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {}
}

/* ── Card front component ─────────────────────────────────── */
function CardFront({
  student,
  design,
  schoolName,
  logoUrl,
  academicYear,
  scale = 1,
}: {
  student: Student | null;
  design: CardDesign;
  schoolName: string;
  logoUrl: string;
  academicYear: string;
  scale?: number;
}) {
  const initials = student
    ? `${student.firstName[0] ?? ""}${student.lastName[0] ?? ""}`.toUpperCase()
    : "ST";

  return (
    <div
      className="rounded-xl overflow-hidden shadow-lg shrink-0 select-none"
      style={{
        width: 340 * scale,
        height: 214 * scale,
        fontSize: 12 * scale,
        background: "#fff",
        border: "1px solid #e2e8f0",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3"
        style={{
          background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`,
          height: 50 * scale,
          padding: `${8 * scale}px ${12 * scale}px`,
        }}
      >
        {design.showLogo && logoUrl && (
          <img
            src={logoUrl}
            alt=""
            className="rounded object-contain shrink-0"
            style={{ width: 28 * scale, height: 28 * scale }}
          />
        )}
        {design.showLogo && !logoUrl && (
          <div
            className="rounded flex items-center justify-center bg-white/20 text-white font-bold shrink-0"
            style={{ width: 28 * scale, height: 28 * scale, fontSize: 11 * scale }}
          >
            <GraduationCap style={{ width: 16 * scale, height: 16 * scale }} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          {design.showSchoolName && (
            <p
              className="text-white font-bold truncate leading-tight"
              style={{ fontSize: 10 * scale }}
            >
              {schoolName || "School Name"}
            </p>
          )}
          <p
            className="text-white/80 truncate leading-tight"
            style={{ fontSize: 8.5 * scale }}
          >
            {design.cardTitle}
          </p>
        </div>
      </div>

      {/* Body */}
      <div
        className="flex gap-3 bg-white"
        style={{ padding: `${10 * scale}px ${12 * scale}px`, minHeight: 130 * scale }}
      >
        {/* Photo / initials */}
        <div
          className="shrink-0 rounded-lg flex items-center justify-center font-bold text-white"
          style={{
            width: 64 * scale,
            height: 80 * scale,
            background: `linear-gradient(135deg, ${design.colorFrom}cc, ${design.colorTo}cc)`,
            fontSize: 18 * scale,
          }}
        >
          {student?.photoUrl ? (
            <img
              src={student.photoUrl}
              alt=""
              className="w-full h-full object-cover rounded-lg"
            />
          ) : (
            initials
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
          <p
            className="font-bold text-slate-800 leading-tight truncate"
            style={{ fontSize: 11.5 * scale }}
          >
            {student ? `${student.firstName} ${student.lastName}` : "Student Name"}
          </p>

          {design.showAdmissionNo && (
            <InfoRow scale={scale} label="Adm. No" value={student?.admissionNo ?? "ADM-0001"} color={design.colorFrom} />
          )}
          {design.showClass && (
            <InfoRow scale={scale} label="Class" value={student?.className ?? "Class 1"} color={design.colorFrom} />
          )}
          {design.showSection && (
            <InfoRow scale={scale} label="Section" value="A" color={design.colorFrom} />
          )}
          {design.showDOB && (
            <InfoRow scale={scale} label="DOB" value={formatDate(student?.dateOfBirth) ?? "01 Jan 2010"} color={design.colorFrom} />
          )}
          {design.showGuardian && (
            <InfoRow scale={scale} label="Father" value={student?.guardianName ?? "Guardian Name"} color={design.colorFrom} />
          )}
          {design.showGuardianPhone && (
            <InfoRow scale={scale} label="Phone" value={student?.guardianPhone ?? "030X-XXXXXXX"} color={design.colorFrom} />
          )}
        </div>
      </div>

      {/* Footer */}
      <div
        className="flex items-center justify-between px-3"
        style={{
          background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`,
          height: 24 * scale,
          padding: `${4 * scale}px ${12 * scale}px`,
        }}
      >
        {design.showAcademicYear && (
          <p className="text-white/80 font-medium" style={{ fontSize: 8 * scale }}>
            Academic Year: {academicYear || new Date().getFullYear()}
          </p>
        )}
        <p className="text-white/60 ml-auto" style={{ fontSize: 7.5 * scale }}>
          SchoolSphere
        </p>
      </div>
    </div>
  );
}

function InfoRow({ scale, label, value, color }: { scale: number; label: string; value: string; color: string }) {
  return (
    <div className="flex items-baseline gap-1 leading-tight">
      <span className="font-semibold shrink-0" style={{ fontSize: 8 * scale, color, minWidth: 42 * scale }}>
        {label}:
      </span>
      <span className="text-slate-600 truncate" style={{ fontSize: 8.5 * scale }}>
        {value}
      </span>
    </div>
  );
}

/* ── Card back component ──────────────────────────────────── */
function CardBack({
  design,
  schoolName,
  logoUrl,
  address,
  phone,
  email,
  motto,
  principalName,
  scale = 1,
}: {
  design: CardDesign;
  schoolName: string;
  logoUrl: string;
  address: string;
  phone: string;
  email: string;
  motto: string;
  principalName: string;
  scale?: number;
}) {
  return (
    <div
      className="rounded-xl overflow-hidden shadow-lg shrink-0 select-none"
      style={{
        width: 340 * scale,
        height: 214 * scale,
        fontSize: 12 * scale,
        background: "#fff",
        border: "1px solid #e2e8f0",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-center gap-2"
        style={{
          background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`,
          height: 44 * scale,
          padding: `${8 * scale}px ${12 * scale}px`,
        }}
      >
        {design.showBackLogo && logoUrl && (
          <img
            src={logoUrl}
            alt=""
            className="rounded object-contain"
            style={{ width: 22 * scale, height: 22 * scale }}
          />
        )}
        <p
          className="text-white font-bold truncate"
          style={{ fontSize: 10.5 * scale }}
        >
          {schoolName || "School Name"}
        </p>
      </div>

      {/* Body */}
      <div
        className="flex flex-col gap-1 bg-white flex-1"
        style={{ padding: `${8 * scale}px ${12 * scale}px` }}
      >
        {(design.backLayout === "contact" || design.backLayout === "both") && (
          <div className="space-y-0.5">
            {design.showAddress && address && (
              <BackInfoRow scale={scale} icon="📍" value={address} color={design.colorFrom} />
            )}
            {design.showSchoolPhone && phone && (
              <BackInfoRow scale={scale} icon="📞" value={phone} color={design.colorFrom} />
            )}
            {design.showSchoolEmail && email && (
              <BackInfoRow scale={scale} icon="✉️" value={email} color={design.colorFrom} />
            )}
            {design.showMotto && motto && (
              <p
                className="italic text-slate-500 mt-1"
                style={{ fontSize: 8 * scale }}
              >
                "{motto}"
              </p>
            )}
          </div>
        )}

        {(design.backLayout === "rules" || design.backLayout === "both") && design.customBackText && (
          <div
            className="rounded mt-1"
            style={{
              background: `${design.colorFrom}0d`,
              borderLeft: `2.5px solid ${design.colorFrom}`,
              padding: `${4 * scale}px ${6 * scale}px`,
            }}
          >
            <p
              className="text-slate-600 leading-relaxed"
              style={{ fontSize: 7.5 * scale }}
            >
              {design.customBackText}
            </p>
          </div>
        )}

        {design.showPrincipalLine && (
          <div
            className="flex items-center justify-between mt-auto pt-1"
            style={{ borderTop: `1px dashed #e2e8f0`, marginTop: 4 * scale }}
          >
            <div style={{ textAlign: "center" }}>
              <div style={{ borderTop: `1px solid ${design.colorFrom}`, width: 80 * scale, marginBottom: 2 * scale }} />
              <p className="text-slate-500" style={{ fontSize: 7 * scale }}>
                {principalName ? `${principalName}` : "Principal"}
              </p>
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ borderTop: `1px solid ${design.colorFrom}`, width: 80 * scale, marginBottom: 2 * scale }} />
              <p className="text-slate-500" style={{ fontSize: 7 * scale }}>
                Student Signature
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BackInfoRow({ scale, icon, value, color }: { scale: number; icon: string; value: string; color: string }) {
  return (
    <div className="flex items-start gap-1">
      <span style={{ fontSize: 8 * scale }}>{icon}</span>
      <p className="text-slate-600 leading-tight" style={{ fontSize: 8.5 * scale }}>
        {value}
      </p>
    </div>
  );
}

/* ── Toggle row helper ────────────────────────────────────── */
function ToggleRow({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
      <Label htmlFor={id} className="text-sm text-slate-600 cursor-pointer">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/* ── Main page ────────────────────────────────────────────── */
export default function StudentCardsPage() {
  const { logoUrl: themeLogo } = useTheme();
  const [design, setDesign] = useState<CardDesign>(loadDesign);

  const { data: students, isLoading } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: campusSetting } = useGetCampusSetting({
    query: { queryKey: getGetCampusSettingQueryKey() },
  });

  const active = useMemo(() => (students ?? []).filter((s) => s.status === "active"), [students]);
  const sampleStudent = active[0] ?? null;

  const schoolName  = campusSetting?.name ?? "School Name";
  const logoUrl     = campusSetting?.logoUrl ?? themeLogo ?? "";
  const address     = campusSetting?.address ?? "";
  const phone       = campusSetting?.phone ?? "";
  const email       = campusSetting?.email ?? "";
  const motto       = campusSetting?.motto ?? "";
  const principalName = campusSetting?.principalName ?? "";
  const academicYear  = campusSetting?.academicYear ?? `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

  function patch(partial: Partial<CardDesign>) {
    setDesign((prev) => {
      const next = { ...prev, ...partial };
      saveDesign(next);
      return next;
    });
  }

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />;

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">Student Card Manager</h1>
          <p className="text-sm text-slate-500 mt-0.5">Design and print student identity cards with your school's theme</p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-800 hover:to-slate-900 shadow-sm transition-all"
        >
          <Printer size={15} />
          Print All Cards
        </button>
      </div>

      {/* Designer + Preview */}
      <Tabs defaultValue="front" className="print:hidden">
        <TabsList className="bg-slate-100 rounded-xl p-1 gap-1">
          <TabsTrigger value="front" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-1.5 px-4">
            <CreditCard size={14} /> Front Design
          </TabsTrigger>
          <TabsTrigger value="back" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-1.5 px-4">
            <LayoutTemplate size={14} /> Back Design
          </TabsTrigger>
          <TabsTrigger value="preview" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-1.5 px-4">
            <Palette size={14} /> Preview All ({active.length})
          </TabsTrigger>
        </TabsList>

        {/* ── Front Design ────────────────────────────── */}
        <TabsContent value="front" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
            {/* Settings panel */}
            <div className="space-y-4">
              {/* Color theme */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Theme Color</p>
                <div className="grid grid-cols-6 gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.label}
                      title={c.label}
                      onClick={() => patch({ colorFrom: c.from, colorTo: c.to })}
                      className="w-8 h-8 rounded-lg transition-all hover:scale-110"
                      style={{
                        background: `linear-gradient(135deg, ${c.from}, ${c.to})`,
                        outline: design.colorFrom === c.from ? `2.5px solid #3b82f6` : "2px solid transparent",
                        outlineOffset: 2,
                      }}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <Label className="text-[11px] text-slate-400 uppercase tracking-wide mb-1 block">From</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={design.colorFrom}
                        onChange={(e) => patch({ colorFrom: e.target.value })}
                        className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5"
                      />
                      <Input
                        value={design.colorFrom}
                        onChange={(e) => patch({ colorFrom: e.target.value })}
                        className="h-8 text-xs font-mono rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-400 uppercase tracking-wide mb-1 block">To</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={design.colorTo}
                        onChange={(e) => patch({ colorTo: e.target.value })}
                        className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5"
                      />
                      <Input
                        value={design.colorTo}
                        onChange={(e) => patch({ colorTo: e.target.value })}
                        className="h-8 text-xs font-mono rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Header */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-2 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Card Header</p>
                <div className="space-y-1">
                  <Label className="text-sm text-slate-600">Card Title</Label>
                  <Input
                    value={design.cardTitle}
                    onChange={(e) => patch({ cardTitle: e.target.value })}
                    className="h-8 text-sm rounded-lg"
                    placeholder="Student Identity Card"
                  />
                </div>
                <ToggleRow id="showLogo" label="Show School Logo" checked={design.showLogo} onChange={(v) => patch({ showLogo: v })} />
                <ToggleRow id="showSchoolName" label="Show School Name" checked={design.showSchoolName} onChange={(v) => patch({ showSchoolName: v })} />
              </div>

              {/* Fields */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Student Fields</p>
                <ToggleRow id="showAdmissionNo"   label="Admission No"    checked={design.showAdmissionNo}   onChange={(v) => patch({ showAdmissionNo: v })} />
                <ToggleRow id="showClass"         label="Class"           checked={design.showClass}         onChange={(v) => patch({ showClass: v })} />
                <ToggleRow id="showSection"       label="Section"         checked={design.showSection}       onChange={(v) => patch({ showSection: v })} />
                <ToggleRow id="showDOB"           label="Date of Birth"   checked={design.showDOB}           onChange={(v) => patch({ showDOB: v })} />
                <ToggleRow id="showGuardian"      label="Father / Guardian" checked={design.showGuardian}    onChange={(v) => patch({ showGuardian: v })} />
                <ToggleRow id="showGuardianPhone" label="Guardian Phone"  checked={design.showGuardianPhone} onChange={(v) => patch({ showGuardianPhone: v })} />
                <ToggleRow id="showAcademicYear"  label="Academic Year"   checked={design.showAcademicYear}  onChange={(v) => patch({ showAcademicYear: v })} />
              </div>
            </div>

            {/* Live preview */}
            <div className="flex flex-col items-center gap-6">
              <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 w-full flex flex-col items-center gap-4">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Card Front Preview</p>
                <CardFront
                  student={sampleStudent}
                  design={design}
                  schoolName={schoolName}
                  logoUrl={logoUrl}
                  academicYear={academicYear}
                  scale={1.3}
                />
                {!sampleStudent && (
                  <p className="text-xs text-slate-400">No active students — showing placeholder data</p>
                )}
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 w-full text-center">
                <p className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-600">{active.length}</span> active students will be printed ·
                  Cards are credit-card sized (85.6 × 54 mm)
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── Back Design ─────────────────────────────── */}
        <TabsContent value="back" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
            {/* Settings panel */}
            <div className="space-y-4">
              {/* Layout */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Back Layout</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "contact", label: "Contact Only" },
                    { value: "rules",   label: "Rules Only" },
                    { value: "both",    label: "Both" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => patch({ backLayout: opt.value as CardDesign["backLayout"] })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        design.backLayout === opt.value
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-slate-200 text-slate-500 hover:border-slate-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* School contact */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">School Contact Info</p>
                <ToggleRow id="showBackLogo"     label="Show Logo"         checked={design.showBackLogo}     onChange={(v) => patch({ showBackLogo: v })} />
                <ToggleRow id="showAddress"      label="Show Address"      checked={design.showAddress}      onChange={(v) => patch({ showAddress: v })} />
                <ToggleRow id="showSchoolPhone"  label="Show Phone"        checked={design.showSchoolPhone}  onChange={(v) => patch({ showSchoolPhone: v })} />
                <ToggleRow id="showSchoolEmail"  label="Show Email"        checked={design.showSchoolEmail}  onChange={(v) => patch({ showSchoolEmail: v })} />
                <ToggleRow id="showMotto"        label="Show Motto"        checked={design.showMotto}        onChange={(v) => patch({ showMotto: v })} />
                <ToggleRow id="showPrincipalLine" label="Principal Signature Line" checked={design.showPrincipalLine} onChange={(v) => patch({ showPrincipalLine: v })} />
              </div>

              {/* Custom text */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Rules / Custom Text</p>
                <Textarea
                  value={design.customBackText}
                  onChange={(e) => patch({ customBackText: e.target.value })}
                  className="text-sm rounded-lg resize-none"
                  rows={4}
                  placeholder="Enter card rules or any custom text..."
                />
              </div>
            </div>

            {/* Live preview */}
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 flex flex-col items-center gap-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Card Back Preview</p>
              <CardBack
                design={design}
                schoolName={schoolName}
                logoUrl={logoUrl}
                address={address}
                phone={phone}
                email={email}
                motto={motto}
                principalName={principalName}
                scale={1.3}
              />
              {!address && !phone && !email && (
                <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                  School contact info not set — update Campus Settings to populate these fields.
                </p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── Preview All ─────────────────────────────── */}
        <TabsContent value="preview" className="mt-4">
          {active.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-20 text-center text-slate-400">
              No active students found.
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-500">
                Showing front side for all <span className="font-semibold text-slate-700">{active.length}</span> active students.
                Click <strong>Print All Cards</strong> to print.
              </p>
              <div className="flex flex-wrap gap-4">
                {active.map((s) => (
                  <CardFront
                    key={s.id}
                    student={s}
                    design={design}
                    schoolName={schoolName}
                    logoUrl={logoUrl}
                    academicYear={academicYear}
                    scale={0.88}
                  />
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Print layout (hidden on screen) ─────────────────── */}
      <div className="hidden print:block">
        <style>{`
          @page { size: A4; margin: 10mm; }
          @media print {
            body * { visibility: hidden; }
            .print-area, .print-area * { visibility: visible; }
            .print-area { position: absolute; top: 0; left: 0; }
          }
        `}</style>
        <div className="print-area">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8mm", padding: "4mm" }}>
            {active.map((s) => (
              <div key={s.id} style={{ pageBreakInside: "avoid", display: "flex", flexDirection: "column", gap: "2mm" }}>
                <CardFront
                  student={s}
                  design={design}
                  schoolName={schoolName}
                  logoUrl={logoUrl}
                  academicYear={academicYear}
                  scale={0.88}
                />
                <CardBack
                  design={design}
                  schoolName={schoolName}
                  logoUrl={logoUrl}
                  address={address}
                  phone={phone}
                  email={email}
                  motto={motto}
                  principalName={principalName}
                  scale={0.88}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
