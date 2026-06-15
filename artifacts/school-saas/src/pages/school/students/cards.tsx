import { useState, useMemo, useRef } from "react";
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
import { Slider } from "@/components/ui/slider";
import {
  Printer,
  Palette,
  CreditCard,
  LayoutTemplate,
  GraduationCap,
  Trash2,
  RectangleHorizontal,
  RectangleVertical,
  Upload,
  Check,
  Plus,
  X,
} from "lucide-react";
import { formatDate } from "./student-status";

/* ── Storage keys ─────────────────────────────────────────── */
const LS_KEY            = "student_card_design_v3";
const LS_BG_LS_KEY      = "student_card_bg_landscape_v3";
const LS_BG_PT_KEY      = "student_card_bg_portrait_v3";
const LS_CUSTOM_CLR_KEY = "student_card_custom_colors_v3";

/* ── Custom color persistence ─────────────────────────────── */
interface ColorSwatch { from: string; to: string; }
function loadCustomColors(): ColorSwatch[] {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_CLR_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}
function saveCustomColors(c: ColorSwatch[]) {
  try { localStorage.setItem(LS_CUSTOM_CLR_KEY, JSON.stringify(c)); } catch {}
}

/* ── Color presets ────────────────────────────────────────── */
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

/* ── Types ────────────────────────────────────────────────── */
type Orientation = "landscape" | "portrait";
type BgTarget    = "front" | "back" | "both";
type BackLayout  = "rules" | "contact" | "both";

interface CardDesign {
  orientation: Orientation;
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
  backLayout: BackLayout;
  bgOpacity: number;
  bgTarget: BgTarget;
}

const DEFAULT: CardDesign = {
  orientation: "landscape",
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
  bgOpacity: 18,
  bgTarget: "both",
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
function loadBgLandscape(): string {
  try { return localStorage.getItem(LS_BG_LS_KEY) ?? ""; } catch { return ""; }
}
function loadBgPortrait(): string {
  try { return localStorage.getItem(LS_BG_PT_KEY) ?? ""; } catch { return ""; }
}
function saveBgLandscape(v: string) {
  try { localStorage.setItem(LS_BG_LS_KEY, v); } catch {}
}
function saveBgPortrait(v: string) {
  try { localStorage.setItem(LS_BG_PT_KEY, v); } catch {}
}

/* ── Shared card dimensions ───────────────────────────────── */
function cardDims(orientation: Orientation, scale: number) {
  if (orientation === "portrait") {
    return { W: 214 * scale, H: 340 * scale };
  }
  return { W: 340 * scale, H: 214 * scale };
}

/* ── Helper components ────────────────────────────────────── */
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

function BackInfoRow({ scale, icon, value }: { scale: number; icon: string; value: string }) {
  return (
    <div className="flex items-start gap-1">
      <span style={{ fontSize: 8.5 * scale }}>{icon}</span>
      <p className="text-slate-600 leading-tight" style={{ fontSize: 8.5 * scale }}>{value}</p>
    </div>
  );
}

function ToggleRow({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
      <Label htmlFor={id} className="text-sm text-slate-600 cursor-pointer">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/* ── Card Front ───────────────────────────────────────────── */
function CardFront({
  student, design, schoolName, logoUrl, academicYear, bgImage, scale = 1,
}: {
  student: Student | null;
  design: CardDesign;
  schoolName: string;
  logoUrl: string;
  academicYear: string;
  bgImage: string;
  scale?: number;
}) {
  const { W, H } = cardDims(design.orientation, scale);
  const isPortrait = design.orientation === "portrait";
  const showBg = bgImage && (design.bgTarget === "front" || design.bgTarget === "both");
  const initials = student
    ? `${student.firstName[0] ?? ""}${student.lastName[0] ?? ""}`.toUpperCase()
    : "ST";

  if (isPortrait) {
    const headerH   = 56 * scale;
    const footerH   = 26 * scale;
    const photoSize = 72 * scale;

    return (
      <div
        className="rounded-xl overflow-hidden shadow-lg shrink-0 select-none relative"
        style={{ width: W, height: H, fontSize: 12 * scale, border: "1px solid #e2e8f0", background: "#fff" }}
      >
        {showBg && (
          <img src={bgImage} alt="" className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            style={{ opacity: design.bgOpacity / 100 }} />
        )}
        {/* Header */}
        <div className="relative flex flex-col items-center justify-center gap-0.5"
          style={{ background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`, height: headerH, padding: `${6 * scale}px ${10 * scale}px` }}>
          <div className="flex items-center gap-1.5">
            {design.showLogo && (logoUrl
              ? <img src={logoUrl} alt="" className="rounded object-contain shrink-0" style={{ width: 20 * scale, height: 20 * scale }} />
              : <div className="rounded flex items-center justify-center bg-white/20" style={{ width: 20 * scale, height: 20 * scale }}>
                  <GraduationCap style={{ width: 13 * scale, height: 13 * scale, color: "#fff" }} />
                </div>
            )}
            {design.showSchoolName && (
              <p className="text-white font-bold truncate leading-tight" style={{ fontSize: 10 * scale }}>
                {schoolName || "School Name"}
              </p>
            )}
          </div>
          <p className="text-white/75 leading-tight" style={{ fontSize: 8 * scale }}>{design.cardTitle}</p>
        </div>

        {/* Body */}
        <div className="relative flex flex-col items-center" style={{ padding: `${10 * scale}px ${10 * scale}px ${8 * scale}px` }}>
          <div className="rounded-xl flex items-center justify-center font-bold text-white shrink-0 overflow-hidden"
            style={{ width: photoSize, height: photoSize * 1.25, background: `linear-gradient(135deg, ${design.colorFrom}cc, ${design.colorTo}cc)`, fontSize: 22 * scale, marginBottom: 7 * scale }}>
            {student?.photoUrl
              ? <img src={student.photoUrl} alt="" className="w-full h-full object-cover" />
              : initials}
          </div>
          <p className="font-bold text-slate-800 text-center leading-tight" style={{ fontSize: 12 * scale, marginBottom: 5 * scale }}>
            {student ? `${student.firstName} ${student.lastName}` : "Student Name"}
          </p>
          <div className="w-full space-y-0.5">
            {design.showAdmissionNo && <InfoRow scale={scale} label="Adm. No" value={student?.admissionNo ?? "ADM-0001"} color={design.colorFrom} />}
            {design.showClass       && <InfoRow scale={scale} label="Class"   value={student?.className ?? "Class 1"} color={design.colorFrom} />}
            {design.showSection     && <InfoRow scale={scale} label="Section" value="A" color={design.colorFrom} />}
            {design.showDOB         && <InfoRow scale={scale} label="DOB"     value={formatDate(student?.dateOfBirth) ?? "01 Jan 2010"} color={design.colorFrom} />}
            {design.showGuardian    && <InfoRow scale={scale} label="Father"  value={student?.guardianName ?? "Guardian"} color={design.colorFrom} />}
            {design.showGuardianPhone && <InfoRow scale={scale} label="Phone" value={student?.guardianPhone ?? "030X-XXXXXXX"} color={design.colorFrom} />}
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between"
          style={{ background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`, height: footerH, padding: `${4 * scale}px ${10 * scale}px` }}>
          {design.showAcademicYear && (
            <p className="text-white/80" style={{ fontSize: 7.5 * scale }}>AY: {academicYear || new Date().getFullYear()}</p>
          )}
          <p className="text-white/50 ml-auto" style={{ fontSize: 7 * scale }}>EdvixPro</p>
        </div>
      </div>
    );
  }

  /* Landscape */
  const headerH = 50 * scale;
  const footerH = 24 * scale;
  return (
    <div
      className="rounded-xl overflow-hidden shadow-lg shrink-0 select-none relative"
      style={{ width: W, height: H, fontSize: 12 * scale, border: "1px solid #e2e8f0", background: "#fff" }}
    >
      {showBg && (
        <img src={bgImage} alt="" className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ opacity: design.bgOpacity / 100 }} />
      )}
      {/* Header */}
      <div className="relative flex items-center gap-2"
        style={{ background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`, height: headerH, padding: `${8 * scale}px ${12 * scale}px` }}>
        {design.showLogo && (logoUrl
          ? <img src={logoUrl} alt="" className="rounded object-contain shrink-0" style={{ width: 28 * scale, height: 28 * scale }} />
          : <div className="rounded flex items-center justify-center bg-white/20 shrink-0" style={{ width: 28 * scale, height: 28 * scale }}>
              <GraduationCap style={{ width: 16 * scale, height: 16 * scale, color: "#fff" }} />
            </div>
        )}
        <div className="flex-1 min-w-0">
          {design.showSchoolName && (
            <p className="text-white font-bold truncate leading-tight" style={{ fontSize: 10 * scale }}>
              {schoolName || "School Name"}
            </p>
          )}
          <p className="text-white/80 truncate leading-tight" style={{ fontSize: 8.5 * scale }}>{design.cardTitle}</p>
        </div>
      </div>

      {/* Body */}
      <div className="relative flex gap-3"
        style={{ padding: `${10 * scale}px ${12 * scale}px`, height: (H - headerH - footerH) }}>
        <div className="shrink-0 rounded-lg flex items-center justify-center font-bold text-white overflow-hidden"
          style={{ width: 64 * scale, height: 80 * scale, background: `linear-gradient(135deg, ${design.colorFrom}cc, ${design.colorTo}cc)`, fontSize: 18 * scale }}>
          {student?.photoUrl
            ? <img src={student.photoUrl} alt="" className="w-full h-full object-cover" />
            : initials}
        </div>
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
          <p className="font-bold text-slate-800 leading-tight truncate" style={{ fontSize: 11.5 * scale }}>
            {student ? `${student.firstName} ${student.lastName}` : "Student Name"}
          </p>
          {design.showAdmissionNo && <InfoRow scale={scale} label="Adm. No" value={student?.admissionNo ?? "ADM-0001"} color={design.colorFrom} />}
          {design.showClass       && <InfoRow scale={scale} label="Class"   value={student?.className ?? "Class 1"}    color={design.colorFrom} />}
          {design.showSection     && <InfoRow scale={scale} label="Section" value="A"                                  color={design.colorFrom} />}
          {design.showDOB         && <InfoRow scale={scale} label="DOB"     value={formatDate(student?.dateOfBirth) ?? "01 Jan 2010"} color={design.colorFrom} />}
          {design.showGuardian    && <InfoRow scale={scale} label="Father"  value={student?.guardianName ?? "Guardian"}  color={design.colorFrom} />}
          {design.showGuardianPhone && <InfoRow scale={scale} label="Phone" value={student?.guardianPhone ?? "030X-XXXXXXX"} color={design.colorFrom} />}
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between"
        style={{ background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`, height: footerH, padding: `${4 * scale}px ${12 * scale}px` }}>
        {design.showAcademicYear && (
          <p className="text-white/80 font-medium" style={{ fontSize: 8 * scale }}>
            Academic Year: {academicYear || new Date().getFullYear()}
          </p>
        )}
        <p className="text-white/60 ml-auto" style={{ fontSize: 7.5 * scale }}>EdvixPro</p>
      </div>
    </div>
  );
}

/* ── Card Back ────────────────────────────────────────────── */
function CardBack({
  design, schoolName, logoUrl, address, phone, email, motto, principalName, bgImage, scale = 1,
}: {
  design: CardDesign;
  schoolName: string;
  logoUrl: string;
  address: string;
  phone: string;
  email: string;
  motto: string;
  principalName: string;
  bgImage: string;
  scale?: number;
}) {
  const { W, H } = cardDims(design.orientation, scale);
  const isPortrait = design.orientation === "portrait";
  const showBg = bgImage && (design.bgTarget === "back" || design.bgTarget === "both");
  const headerH = isPortrait ? 56 * scale : 44 * scale;

  return (
    <div
      className="rounded-xl overflow-hidden shadow-lg shrink-0 select-none relative"
      style={{ width: W, height: H, fontSize: 12 * scale, border: "1px solid #e2e8f0", background: "#fff" }}
    >
      {showBg && (
        <img src={bgImage} alt="" className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ opacity: design.bgOpacity / 100 }} />
      )}
      {/* Header */}
      <div className="relative flex items-center justify-center gap-2"
        style={{ background: `linear-gradient(135deg, ${design.colorFrom}, ${design.colorTo})`, height: headerH, padding: `${8 * scale}px ${12 * scale}px` }}>
        {design.showBackLogo && (logoUrl
          ? <img src={logoUrl} alt="" className="rounded object-contain" style={{ width: 22 * scale, height: 22 * scale }} />
          : null
        )}
        <p className="text-white font-bold truncate" style={{ fontSize: 10.5 * scale }}>
          {schoolName || "School Name"}
        </p>
      </div>

      {/* Body */}
      <div className="relative flex flex-col gap-1"
        style={{ padding: `${8 * scale}px ${12 * scale}px`, height: H - headerH }}>

        {(design.backLayout === "contact" || design.backLayout === "both") && (
          <div className="space-y-0.5">
            {design.showAddress      && address && <BackInfoRow scale={scale} icon="📍" value={address} />}
            {design.showSchoolPhone  && phone   && <BackInfoRow scale={scale} icon="📞" value={phone}   />}
            {design.showSchoolEmail  && email   && <BackInfoRow scale={scale} icon="✉️" value={email}   />}
            {design.showMotto        && motto   && (
              <p className="italic text-slate-400 mt-0.5" style={{ fontSize: 7.5 * scale }}>"{motto}"</p>
            )}
          </div>
        )}

        {(design.backLayout === "rules" || design.backLayout === "both") && design.customBackText && (
          <div className="rounded mt-1"
            style={{ background: `${design.colorFrom}0d`, borderLeft: `2.5px solid ${design.colorFrom}`, padding: `${4 * scale}px ${6 * scale}px` }}>
            <p className="text-slate-600 leading-relaxed" style={{ fontSize: 7.5 * scale }}>
              {design.customBackText}
            </p>
          </div>
        )}

        {design.showPrincipalLine && (
          <div className="flex items-end justify-between mt-auto"
            style={{ borderTop: `1px dashed #e2e8f0`, paddingTop: 4 * scale }}>
            <div className="text-center">
              <div style={{ borderTop: `1px solid ${design.colorFrom}`, width: 80 * scale, marginBottom: 2 * scale }} />
              <p className="text-slate-500" style={{ fontSize: 7 * scale }}>{principalName || "Principal"}</p>
            </div>
            <div className="text-center">
              <div style={{ borderTop: `1px solid ${design.colorFrom}`, width: 80 * scale, marginBottom: 2 * scale }} />
              <p className="text-slate-500" style={{ fontSize: 7 * scale }}>Student Signature</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Single orientation bg upload slot ───────────────────── */
function BgSlot({
  label, icon, image, onUpload, onClear,
}: {
  label: string;
  icon: React.ReactNode;
  image: string;
  onUpload: (b64: string) => void;
  onClear: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onUpload(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        {icon}
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
      </div>
      {image ? (
        <div className="relative rounded-xl overflow-hidden border border-slate-100 h-16">
          <img src={image} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 flex items-center justify-end p-1.5">
            <button
              onClick={onClear}
              className="rounded-lg bg-black/50 hover:bg-red-600 text-white p-1 transition-colors"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => fileRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-xl py-3 text-xs text-slate-400 hover:border-blue-300 hover:text-blue-500 transition-colors"
        >
          <Upload size={13} /> Upload
        </button>
      )}
      {image && (
        <button
          onClick={() => fileRef.current?.click()}
          className="w-full flex items-center justify-center gap-1.5 text-xs text-blue-500 hover:text-blue-700 transition-colors"
        >
          <Upload size={12} /> Replace
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
}

/* ── Background uploader panel ────────────────────────────── */
function BgUploadPanel({
  bgLandscape, bgPortrait, design,
  onUploadLandscape, onClearLandscape,
  onUploadPortrait, onClearPortrait,
  onPatch,
}: {
  bgLandscape: string;
  bgPortrait: string;
  design: CardDesign;
  onUploadLandscape: (b64: string) => void;
  onClearLandscape: () => void;
  onUploadPortrait: (b64: string) => void;
  onClearPortrait: () => void;
  onPatch: (p: Partial<CardDesign>) => void;
}) {
  const hasAny = bgLandscape || bgPortrait;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-3">
      <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Background Images</p>

      <div className="grid grid-cols-2 gap-3">
        <BgSlot
          label="Landscape"
          icon={<RectangleHorizontal size={13} className="text-slate-400" />}
          image={bgLandscape}
          onUpload={onUploadLandscape}
          onClear={onClearLandscape}
        />
        <BgSlot
          label="Portrait"
          icon={<RectangleVertical size={13} className="text-slate-400" />}
          image={bgPortrait}
          onUpload={onUploadPortrait}
          onClear={onClearPortrait}
        />
      </div>

      {hasAny && (
        <>
          <div>
            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1.5">Apply to</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["front", "back", "both"] as BgTarget[]).map((t) => (
                <button key={t} onClick={() => onPatch({ bgTarget: t })}
                  className={`py-1.5 rounded-lg text-xs font-semibold border transition-all capitalize ${
                    design.bgTarget === t
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <p className="text-[11px] text-slate-400 uppercase tracking-wide">Opacity</p>
              <span className="text-xs font-mono text-slate-500">{design.bgOpacity}%</span>
            </div>
            <Slider
              min={5} max={100} step={1}
              value={[design.bgOpacity]}
              onValueChange={([v]) => onPatch({ bgOpacity: v })}
              className="w-full"
            />
          </div>
        </>
      )}

      {!hasAny && (
        <p className="text-xs text-slate-400 text-center pb-1">
          PNG, JPG, or WebP · each orientation has its own image
        </p>
      )}
    </div>
  );
}

/* ── Main page ────────────────────────────────────────────── */
export default function StudentCardsPage() {
  const { logoUrl: themeLogo } = useTheme();
  const [design, setDesign]           = useState<CardDesign>(loadDesign);
  const [bgLandscape, setBgLandscape] = useState<string>(loadBgLandscape);
  const [bgPortrait,  setBgPortrait]  = useState<string>(loadBgPortrait);
  const [customColors, setCustomColors] = useState<ColorSwatch[]>(loadCustomColors);
  const [addingColor, setAddingColor]   = useState(false);
  const [newFrom, setNewFrom] = useState("#2563eb");
  const [newTo,   setNewTo]   = useState("#1e3a8a");

  const { data: students, isLoading } = useListStudents(
    {}, { query: { queryKey: getListStudentsQueryKey({}) } },
  );
  const { data: campusSetting } = useGetCampusSetting({
    query: { queryKey: getGetCampusSettingQueryKey() },
  });

  const active        = useMemo(() => (students ?? []).filter((s) => s.status === "active"), [students]);
  const sampleStudent = active[0] ?? null;

  const schoolName    = campusSetting?.name         ?? "School Name";
  const logoUrl       = campusSetting?.logoUrl       ?? themeLogo ?? "";
  const address       = campusSetting?.address       ?? "";
  const phone         = campusSetting?.phone         ?? "";
  const email         = campusSetting?.email         ?? "";
  const motto         = campusSetting?.motto         ?? "";
  const principalName = campusSetting?.principalName ?? "";
  const academicYear  = campusSetting?.academicYear  ?? `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

  function patch(partial: Partial<CardDesign>) {
    setDesign((prev) => {
      const next = { ...prev, ...partial };
      saveDesign(next);
      return next;
    });
  }

  function handleBgUploadLandscape(b64: string) { setBgLandscape(b64); saveBgLandscape(b64); }
  function handleBgClearLandscape()              { setBgLandscape(""); saveBgLandscape(""); }
  function handleBgUploadPortrait(b64: string)   { setBgPortrait(b64);  saveBgPortrait(b64); }
  function handleBgClearPortrait()               { setBgPortrait("");   saveBgPortrait(""); }

  function handleAddCustomColor() {
    const next = [...customColors, { from: newFrom, to: newTo }];
    setCustomColors(next);
    saveCustomColors(next);
    patch({ colorFrom: newFrom, colorTo: newTo });
    setAddingColor(false);
    setNewFrom("#2563eb");
    setNewTo("#1e3a8a");
  }
  function handleRemoveCustomColor(idx: number) {
    const next = customColors.filter((_, i) => i !== idx);
    setCustomColors(next);
    saveCustomColors(next);
  }

  const activeBg      = design.orientation === "portrait" ? bgPortrait : bgLandscape;
  const sharedCardProps = { schoolName, logoUrl, academicYear, bgImage: activeBg };
  const sharedBackProps = { schoolName, logoUrl, address, phone, email, motto, principalName, bgImage: activeBg };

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

      {/* Designer */}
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

        {/* ── Front Design ───────────────────────────── */}
        <TabsContent value="front" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
            <div className="space-y-4">
              {/* Orientation */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Card Orientation</p>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { value: "landscape" as Orientation, label: "Landscape", Icon: RectangleHorizontal },
                    { value: "portrait"  as Orientation, label: "Portrait",  Icon: RectangleVertical  },
                  ] as const).map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      onClick={() => patch({ orientation: value })}
                      className={`flex flex-col items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all ${
                        design.orientation === value
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-slate-200 text-slate-500 hover:border-slate-300"
                      }`}
                    >
                      <Icon size={22} />
                      <span className="text-xs font-semibold">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme color */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Theme Color</p>

                {/* Preset swatches */}
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide mb-1.5">Presets</p>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((c) => {
                      const selected = design.colorFrom === c.from && design.colorTo === c.to;
                      return (
                        <button
                          key={c.label}
                          title={c.label}
                          onClick={() => patch({ colorFrom: c.from, colorTo: c.to })}
                          className="w-8 h-8 rounded-lg transition-all hover:scale-110 relative flex items-center justify-center shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${c.from}, ${c.to})`,
                            outline: selected ? "2.5px solid #3b82f6" : "2px solid transparent",
                            outlineOffset: 2,
                          }}
                        >
                          {selected && <Check size={13} className="text-white drop-shadow" strokeWidth={3} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom swatches */}
                {(customColors.length > 0 || addingColor) && (
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase tracking-wide mb-1.5">Custom</p>
                    <div className="flex flex-wrap gap-2">
                      {customColors.map((c, idx) => {
                        const selected = design.colorFrom === c.from && design.colorTo === c.to;
                        return (
                          <div key={idx} className="relative group shrink-0">
                            <button
                              title="Custom color"
                              onClick={() => patch({ colorFrom: c.from, colorTo: c.to })}
                              className="w-8 h-8 rounded-lg transition-all hover:scale-110 relative flex items-center justify-center"
                              style={{
                                background: `linear-gradient(135deg, ${c.from}, ${c.to})`,
                                outline: selected ? "2.5px solid #3b82f6" : "2px solid transparent",
                                outlineOffset: 2,
                              }}
                            >
                              {selected && <Check size={13} className="text-white drop-shadow" strokeWidth={3} />}
                            </button>
                            <button
                              onClick={() => handleRemoveCustomColor(idx)}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 hover:bg-red-600 rounded-full text-white hidden group-hover:flex items-center justify-center transition-all shadow"
                              title="Remove color"
                            >
                              <X size={9} strokeWidth={3} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Add color form */}
                {addingColor ? (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-wide">New Color</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-[10px] text-slate-400 uppercase tracking-wide mb-1 block">From</Label>
                        <div className="flex items-center gap-1.5">
                          <input type="color" value={newFrom} onChange={(e) => setNewFrom(e.target.value)}
                            className="w-7 h-7 rounded-lg border border-slate-200 cursor-pointer p-0.5 shrink-0" />
                          <Input value={newFrom} onChange={(e) => setNewFrom(e.target.value)}
                            className="h-7 text-[11px] font-mono rounded-lg" />
                        </div>
                      </div>
                      <div>
                        <Label className="text-[10px] text-slate-400 uppercase tracking-wide mb-1 block">To</Label>
                        <div className="flex items-center gap-1.5">
                          <input type="color" value={newTo} onChange={(e) => setNewTo(e.target.value)}
                            className="w-7 h-7 rounded-lg border border-slate-200 cursor-pointer p-0.5 shrink-0" />
                          <Input value={newTo} onChange={(e) => setNewTo(e.target.value)}
                            className="h-7 text-[11px] font-mono rounded-lg" />
                        </div>
                      </div>
                    </div>
                    {/* Live mini-preview */}
                    <div className="h-6 rounded-lg w-full" style={{ background: `linear-gradient(135deg, ${newFrom}, ${newTo})` }} />
                    <div className="flex gap-2 pt-0.5">
                      <button
                        onClick={handleAddCustomColor}
                        className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-blue-500 hover:bg-blue-600 text-white transition-colors"
                      >
                        Add Color
                      </button>
                      <button
                        onClick={() => setAddingColor(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setAddingColor(true)}
                    className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-xl py-2 text-xs font-semibold text-slate-400 hover:border-blue-300 hover:text-blue-500 transition-colors"
                  >
                    <Plus size={13} /> Add Custom Color
                  </button>
                )}

                {/* Active color fine-tune */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                  {[
                    { key: "colorFrom" as const, label: "Active From", val: design.colorFrom },
                    { key: "colorTo"   as const, label: "Active To",   val: design.colorTo   },
                  ].map(({ key, label, val }) => (
                    <div key={key}>
                      <Label className="text-[11px] text-slate-400 uppercase tracking-wide mb-1 block">{label}</Label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={val} onChange={(e) => patch({ [key]: e.target.value })}
                          className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5" />
                        <Input value={val} onChange={(e) => patch({ [key]: e.target.value })}
                          className="h-8 text-xs font-mono rounded-lg" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Background */}
              <BgUploadPanel
                bgLandscape={bgLandscape}
                bgPortrait={bgPortrait}
                design={design}
                onUploadLandscape={handleBgUploadLandscape}
                onClearLandscape={handleBgClearLandscape}
                onUploadPortrait={handleBgUploadPortrait}
                onClearPortrait={handleBgClearPortrait}
                onPatch={patch}
              />

              {/* Card header */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-2 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Card Header</p>
                <div className="space-y-1">
                  <Label className="text-sm text-slate-600">Card Title</Label>
                  <Input value={design.cardTitle} onChange={(e) => patch({ cardTitle: e.target.value })}
                    className="h-8 text-sm rounded-lg" placeholder="Student Identity Card" />
                </div>
                <ToggleRow id="showLogo"       label="Show School Logo" checked={design.showLogo}       onChange={(v) => patch({ showLogo: v })} />
                <ToggleRow id="showSchoolName" label="Show School Name" checked={design.showSchoolName} onChange={(v) => patch({ showSchoolName: v })} />
              </div>

              {/* Fields */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Student Fields</p>
                <ToggleRow id="showAdmissionNo"   label="Admission No"      checked={design.showAdmissionNo}   onChange={(v) => patch({ showAdmissionNo: v })} />
                <ToggleRow id="showClass"         label="Class"             checked={design.showClass}         onChange={(v) => patch({ showClass: v })} />
                <ToggleRow id="showSection"       label="Section"           checked={design.showSection}       onChange={(v) => patch({ showSection: v })} />
                <ToggleRow id="showDOB"           label="Date of Birth"     checked={design.showDOB}           onChange={(v) => patch({ showDOB: v })} />
                <ToggleRow id="showGuardian"      label="Father / Guardian" checked={design.showGuardian}      onChange={(v) => patch({ showGuardian: v })} />
                <ToggleRow id="showGuardianPhone" label="Guardian Phone"    checked={design.showGuardianPhone} onChange={(v) => patch({ showGuardianPhone: v })} />
                <ToggleRow id="showAcademicYear"  label="Academic Year"     checked={design.showAcademicYear}  onChange={(v) => patch({ showAcademicYear: v })} />
              </div>
            </div>

            {/* Live preview */}
            <div className="flex flex-col items-center gap-6">
              <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 w-full flex flex-col items-center gap-4">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Card Front Preview</p>
                <CardFront student={sampleStudent} design={design} {...sharedCardProps} scale={design.orientation === "portrait" ? 1.1 : 1.3} />
                {!sampleStudent && (
                  <p className="text-xs text-slate-400">No active students — showing placeholder data</p>
                )}
              </div>
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 w-full text-center">
                <p className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-600">{active.length}</span> active students ·{" "}
                  {design.orientation === "portrait" ? "Portrait (54 × 85.6 mm)" : "Landscape (85.6 × 54 mm)"}
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── Back Design ────────────────────────────── */}
        <TabsContent value="back" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
            <div className="space-y-4">
              {/* Layout */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Back Layout</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "contact", label: "Contact Only" },
                    { value: "rules",   label: "Rules Only"   },
                    { value: "both",    label: "Both"         },
                  ].map((opt) => (
                    <button key={opt.value} onClick={() => patch({ backLayout: opt.value as BackLayout })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        design.backLayout === opt.value
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-slate-200 text-slate-500 hover:border-slate-300"
                      }`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* School contact */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">School Info</p>
                <ToggleRow id="showBackLogo"      label="Show Logo"              checked={design.showBackLogo}     onChange={(v) => patch({ showBackLogo: v })} />
                <ToggleRow id="showAddress"       label="Show Address"           checked={design.showAddress}      onChange={(v) => patch({ showAddress: v })} />
                <ToggleRow id="showSchoolPhone"   label="Show Phone"             checked={design.showSchoolPhone}  onChange={(v) => patch({ showSchoolPhone: v })} />
                <ToggleRow id="showSchoolEmail"   label="Show Email"             checked={design.showSchoolEmail}  onChange={(v) => patch({ showSchoolEmail: v })} />
                <ToggleRow id="showMotto"         label="Show Motto"             checked={design.showMotto}        onChange={(v) => patch({ showMotto: v })} />
                <ToggleRow id="showPrincipalLine" label="Signature Lines"        checked={design.showPrincipalLine} onChange={(v) => patch({ showPrincipalLine: v })} />
              </div>

              {/* Custom text */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Rules / Custom Text</p>
                <Textarea
                  value={design.customBackText}
                  onChange={(e) => patch({ customBackText: e.target.value })}
                  className="text-sm rounded-lg resize-none" rows={4}
                  placeholder="Enter card rules or any custom text..."
                />
              </div>
            </div>

            {/* Live preview */}
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 flex flex-col items-center gap-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Card Back Preview</p>
              <CardBack design={design} {...sharedBackProps} scale={design.orientation === "portrait" ? 1.1 : 1.3} />
              {!address && !phone && !email && (
                <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                  School contact info not set — update Campus Settings to populate these fields.
                </p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── Preview All ────────────────────────────── */}
        <TabsContent value="preview" className="mt-4">
          {active.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-20 text-center text-slate-400">
              No active students found.
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-500">
                <span className="font-semibold text-slate-700">{active.length}</span> active students ·{" "}
                {design.orientation === "portrait" ? "Portrait" : "Landscape"} orientation
              </p>
              <div className="flex flex-wrap gap-4">
                {active.map((s) => (
                  <CardFront key={s.id} student={s} design={design} {...sharedCardProps} scale={0.88} />
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Print layout */}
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
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6mm", padding: "4mm" }}>
            {active.map((s) => (
              <div key={s.id} style={{ pageBreakInside: "avoid", display: "flex", flexDirection: "column", gap: "2mm" }}>
                <CardFront student={s} design={design} {...sharedCardProps} scale={0.88} />
                <CardBack  design={design} {...sharedBackProps} scale={0.88} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
