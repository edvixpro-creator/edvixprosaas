import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useGetCampusSetting, useListSchools } from "@workspace/api-client-react";
import {
  ArrowLeft, Printer, Settings2, GraduationCap, User, Heart,
  Phone, Building2, Truck, FileText, Banknote, Users,
  BookOpen, AlertCircle, Eye, RotateCcw,
} from "lucide-react";

/* ─── section definitions ────────────────────────────────────── */

const SECTIONS = [
  {
    id: "admission",
    label: "Admission Details",
    icon: GraduationCap,
    color: "bg-teal-600",
    always: true,
    fields: ["Admission No (Auto)", "Admission Date", "Academic Session", "Campus", "Class", "Section", "Roll No"],
  },
  {
    id: "student",
    label: "Student Personal Info",
    icon: User,
    color: "bg-blue-600",
    always: true,
    fields: ["Student Full Name", "Gender", "Date of Birth", "Place of Birth", "B-Form / CNIC", "Nationality", "Religion", "Blood Group"],
  },
  {
    id: "address",
    label: "Home Address",
    icon: Building2,
    color: "bg-violet-600",
    always: false,
    fields: ["Home Address", "City", "Postal Code"],
  },
  {
    id: "father",
    label: "Father's Information",
    icon: Users,
    color: "bg-indigo-600",
    always: false,
    fields: ["Father Name", "Father CNIC", "Mobile", "WhatsApp", "Email", "Occupation", "Organization", "Monthly Income"],
  },
  {
    id: "mother",
    label: "Mother's Information",
    icon: Heart,
    color: "bg-pink-600",
    always: false,
    fields: ["Mother Name", "Mother CNIC", "Mobile", "WhatsApp", "Occupation"],
  },
  {
    id: "guardian",
    label: "Guardian Information",
    icon: Phone,
    color: "bg-orange-600",
    always: false,
    fields: ["Guardian Name", "Relation", "Guardian CNIC", "Guardian Mobile"],
  },
  {
    id: "prevschool",
    label: "Previous School",
    icon: BookOpen,
    color: "bg-amber-600",
    always: false,
    fields: ["School Name", "Last Class", "School Address", "Last Result", "Medium of Instruction", "Reason for Leaving"],
  },
  {
    id: "siblings",
    label: "Siblings in School",
    icon: Users,
    color: "bg-cyan-600",
    always: false,
    fields: ["Sibling Name", "Class", "Campus"],
  },
  {
    id: "transport",
    label: "Transport",
    icon: Truck,
    color: "bg-lime-700",
    always: false,
    fields: ["Transport Required", "Pickup Location", "Drop Location"],
  },
  {
    id: "medical",
    label: "Medical Information",
    icon: AlertCircle,
    color: "bg-red-600",
    always: false,
    fields: ["Medical Condition", "Allergies", "Physical Disability"],
  },
  {
    id: "emergency",
    label: "Emergency Contact",
    icon: Phone,
    color: "bg-rose-600",
    always: false,
    fields: ["Contact Name", "Contact Number"],
  },
  {
    id: "documents",
    label: "Documents Checklist",
    icon: FileText,
    color: "bg-slate-600",
    always: false,
    fields: ["Student B-Form", "Father CNIC", "Mother CNIC", "Birth Certificate", "School Leaving Certificate", "Last Result Card", "Photos", "Medical Record"],
  },
  {
    id: "fees",
    label: "Fee Information",
    icon: Banknote,
    color: "bg-green-700",
    always: false,
    fields: ["Registration Fee", "Admission Fee", "Security Fee", "Tuition Fee", "Other Charges", "Scholarship"],
  },
];

const STORAGE_KEY = "admission_form_settings";

function loadSettings(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSettings(s: Record<string, boolean>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

/* ─── component ──────────────────────────────────────────────── */

export default function AdmissionFormPage() {
  const [, setLocation] = useLocation();
  const { data: campusSetting } = useGetCampusSetting({});
  const { data: schools } = useListSchools({});
  const school = Array.isArray(schools) ? schools[0] : null;

  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => {
    const saved = loadSettings();
    const defaults: Record<string, boolean> = {};
    SECTIONS.forEach(s => { defaults[s.id] = s.always ? true : (saved[s.id] ?? true); });
    return defaults;
  });

  const [formTitle, setFormTitle] = useState(() =>
    localStorage.getItem("admission_form_title") ?? "Student Admission Form"
  );
  const [instructions, setInstructions] = useState(() =>
    localStorage.getItem("admission_form_instructions") ?? "Please fill all fields clearly in block letters."
  );

  useEffect(() => {
    const toSave: Record<string, boolean> = {};
    SECTIONS.forEach(s => { if (!s.always) toSave[s.id] = enabled[s.id]; });
    saveSettings(toSave);
    localStorage.setItem("admission_form_title", formTitle);
    localStorage.setItem("admission_form_instructions", instructions);
  }, [enabled, formTitle, instructions]);

  const toggleSection = (id: string) =>
    setEnabled(p => ({ ...p, [id]: !p[id] }));

  const resetAll = () => {
    const defaults: Record<string, boolean> = {};
    SECTIONS.forEach(s => { defaults[s.id] = true; });
    setEnabled(defaults);
  };

  const activeSections = SECTIONS.filter(s => enabled[s.id]);

  /* ── print handler ── */
  const handlePrint = () => {
    const schoolName = school?.name ?? "School Name";
    const logoUrl = (campusSetting as any)?.logoUrl ?? null;
    const logoHtml = logoUrl
      ? `<img src="${logoUrl}" style="height:70px;max-width:160px;object-fit:contain;display:block;margin:0 auto 6px;" />`
      : `<div style="font-size:34px;line-height:1;margin-bottom:4px;">🎓</div>`;

    const sectionsHtml = activeSections.map(sec => {
      const rows = sec.fields.map(f => `
        <tr>
          <td style="padding:5px 10px;font-size:9pt;color:#374151;font-weight:500;border-bottom:1px solid #f3f4f6;white-space:nowrap;width:38%">${f}</td>
          <td style="padding:5px 10px;border-bottom:1px solid #f3f4f6;">
            <div style="border-bottom:1.5px solid #9ca3af;min-height:18px;"></div>
          </td>
        </tr>`).join("");

      return `
        <div style="margin-bottom:14px;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;page-break-inside:avoid;">
          <div style="background:linear-gradient(90deg,#1e3a5f,#2a5298);padding:7px 14px;display:flex;align-items:center;gap:6px;">
            <span style="color:#fff;font-size:9.5pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;">${sec.label}</span>
          </div>
          <table style="width:100%;border-collapse:collapse;background:#fff;">${rows}</table>
        </div>`;
    }).join("");

    const prefix = (campusSetting?.admissionPrefix ?? "ADM").toUpperCase();

    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>${formTitle}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        html,body{width:210mm;font-family:Arial,sans-serif;background:#fff;font-size:10pt}
        body{padding:10mm 12mm}
        @media print{html,body{width:210mm}@page{size:A4 portrait;margin:0}body{padding:10mm 12mm}}
      </style>
    </head><body>
      <div style="text-align:center;margin-bottom:12px;padding-bottom:10px;border-bottom:2.5px solid #1e3a5f;">
        ${logoHtml}
        <div style="font-size:15pt;font-weight:800;color:#1e3a5f;letter-spacing:1px;text-transform:uppercase;">${schoolName}</div>
        <div style="font-size:13pt;font-weight:700;color:#2a5298;margin-top:3px;">${formTitle}</div>
        ${instructions ? `<div style="font-size:8pt;color:#6b7280;margin-top:4px;">${instructions}</div>` : ""}
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:12px;font-size:9pt;color:#374151;">
        <span>Admission No: <span style="display:inline-block;border-bottom:1.5px solid #9ca3af;min-width:80px;">${prefix}-____</span></span>
        <span>Date: <span style="display:inline-block;border-bottom:1.5px solid #9ca3af;min-width:80px;">&nbsp;</span></span>
      </div>
      ${sectionsHtml}
      <div style="margin-top:20px;display:flex;justify-content:space-between;gap:20px;">
        <div style="flex:1;text-align:center;">
          <div style="border-top:1.5px solid #374151;padding-top:5px;font-size:8.5pt;color:#6b7280;">Parent / Guardian Signature</div>
        </div>
        <div style="flex:1;text-align:center;">
          <div style="border-top:1.5px solid #374151;padding-top:5px;font-size:8.5pt;color:#6b7280;">Admission Officer Signature</div>
        </div>
        <div style="flex:1;text-align:center;">
          <div style="border-top:1.5px solid #374151;padding-top:5px;font-size:8.5pt;color:#6b7280;">Principal Signature & Stamp</div>
        </div>
      </div>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 600);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={() => setLocation("/school/students/admissions")}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft size={15} /> Back to Admission Register
        </button>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Settings2 size={22} className="text-[#1e3a5f]" />
            Manage Admission Form
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Toggle sections on/off, customize the form title, then print a blank form.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={resetAll} className="gap-1.5 text-slate-600">
            <RotateCcw size={13} /> Reset
          </Button>
          <Button variant="outline" size="sm" onClick={() => setLocation("/school/students/admissions")} className="gap-1.5">
            <Eye size={13} /> View Register
          </Button>
          <Button
            size="sm"
            className="gap-1.5 bg-[#1e3a5f] hover:bg-[#2a5298] text-white"
            onClick={handlePrint}
          >
            <Printer size={13} /> Print Blank Form
          </Button>
        </div>
      </div>

      {/* Form meta settings */}
      <div className="bg-white border rounded-xl p-5 space-y-4">
        <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <FileText size={14} className="text-slate-500" /> Form Settings
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Form Title</Label>
            <Input
              value={formTitle}
              onChange={e => setFormTitle(e.target.value)}
              placeholder="Student Admission Form"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Instructions (shown at top of printed form)</Label>
            <Input
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              placeholder="Please fill all fields clearly in block letters."
            />
          </div>
        </div>
      </div>

      {/* Active count badge */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          <span className="font-semibold text-slate-800">{activeSections.length}</span> of {SECTIONS.length} sections active
        </span>
      </div>

      {/* Section cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SECTIONS.map(sec => {
          const Icon = sec.icon;
          const on = enabled[sec.id];
          return (
            <div
              key={sec.id}
              className={`bg-white border rounded-xl overflow-hidden transition-all ${on ? "shadow-sm" : "opacity-50"}`}
            >
              {/* section header */}
              <div className={`${sec.color} px-4 py-3 flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  <Icon size={14} className="text-white" />
                  <span className="text-white font-semibold text-sm">{sec.label}</span>
                </div>
                {sec.always ? (
                  <span className="text-xs text-white/70 bg-white/20 rounded-full px-2 py-0.5">Always on</span>
                ) : (
                  <Switch
                    checked={on}
                    onCheckedChange={() => toggleSection(sec.id)}
                    className="data-[state=checked]:bg-white/30"
                  />
                )}
              </div>
              {/* fields list */}
              <div className="px-4 py-3">
                <ul className="space-y-1.5">
                  {sec.fields.map(f => (
                    <li key={f} className="flex items-center gap-2 text-xs text-slate-600">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${on ? "bg-green-500" : "bg-slate-300"}`} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom print CTA */}
      <div className="flex justify-end pb-6">
        <Button
          size="default"
          className="gap-2 bg-[#1e3a5f] hover:bg-[#2a5298] text-white px-8"
          onClick={handlePrint}
        >
          <Printer size={15} /> Print Blank Admission Form
        </Button>
      </div>
    </div>
  );
}
