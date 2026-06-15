import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useGetCampusSetting, useListSchools } from "@workspace/api-client-react";
import {
  ArrowLeft, Printer, Settings2, GraduationCap, User, Heart,
  Phone, Building2, Truck, FileText, Banknote, Users,
  BookOpen, AlertCircle, Eye, RotateCcw, Pencil, Trash2, Plus, Check, X,
} from "lucide-react";

/* ─── section definitions ────────────────────────────────────── */

export const SECTIONS = [
  { id: "admission",  label: "Admission Details",     icon: GraduationCap, color: "bg-teal-600",   alwaysOn: true,  fields: ["Admission No (Auto)", "Admission Date", "Academic Session", "Campus", "Class", "Section", "Roll No"] },
  { id: "student",    label: "Student Personal Info",  icon: User,          color: "bg-blue-600",   alwaysOn: false, fields: ["Student Full Name", "Gender", "Date of Birth", "Place of Birth", "B-Form / CNIC", "Nationality", "Religion", "Blood Group"] },
  { id: "address",    label: "Home Address",           icon: Building2,     color: "bg-violet-600", alwaysOn: false, fields: ["Home Address", "City", "Postal Code"] },
  { id: "father",     label: "Father's Information",   icon: Users,         color: "bg-indigo-600", alwaysOn: false, fields: ["Father Name", "Father CNIC", "Mobile", "WhatsApp", "Email", "Occupation", "Organization", "Monthly Income"] },
  { id: "mother",     label: "Mother's Information",   icon: Heart,         color: "bg-pink-600",   alwaysOn: false, fields: ["Mother Name", "Mother CNIC", "Mobile", "WhatsApp", "Occupation"] },
  { id: "guardian",   label: "Guardian Information",   icon: Phone,         color: "bg-orange-600", alwaysOn: false, fields: ["Guardian Name", "Relation", "Guardian CNIC", "Guardian Mobile"] },
  { id: "prevschool", label: "Previous School",        icon: BookOpen,      color: "bg-amber-600",  alwaysOn: false, fields: ["School Name", "Last Class", "School Address", "Last Result", "Medium of Instruction", "Reason for Leaving"] },
  { id: "siblings",   label: "Siblings in School",     icon: Users,         color: "bg-cyan-600",   alwaysOn: false, fields: ["Sibling Name", "Class", "Campus"] },
  { id: "transport",  label: "Transport",              icon: Truck,         color: "bg-lime-700",   alwaysOn: false, fields: ["Transport Required", "Pickup Location", "Drop Location"] },
  { id: "medical",    label: "Medical Information",    icon: AlertCircle,   color: "bg-red-600",    alwaysOn: false, fields: ["Medical Condition", "Allergies", "Physical Disability"] },
  { id: "emergency",  label: "Emergency Contact",      icon: Phone,         color: "bg-rose-600",   alwaysOn: false, fields: ["Contact Name", "Contact Number"] },
  { id: "documents",  label: "Documents Checklist",    icon: FileText,      color: "bg-slate-600",  alwaysOn: false, fields: ["Student B-Form", "Father CNIC", "Mother CNIC", "Birth Certificate", "School Leaving Certificate", "Last Result Card", "Photos", "Medical Record"] },
  { id: "fees",       label: "Fee Information",        icon: Banknote,      color: "bg-green-700",  alwaysOn: false, fields: ["Registration Fee", "Admission Fee", "Security Fee", "Tuition Fee", "Other Charges", "Scholarship"] },
];

/* ─── storage keys ───────────────────────────────────────────── */
export const STORAGE_VIS     = "admission_form_field_settings_v2";
export const STORAGE_NAMES   = "admission_form_field_names_v2";
export const STORAGE_CUSTOM  = "admission_form_custom_fields_v2";

export function fldKey(secId: string, idx: number)  { return `${secId}__${idx}`; }
export function custKey(secId: string, idx: number) { return `${secId}__c${idx}`; }

function loadJson<T>(key: string, fallback: T): T {
  try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; }
}

function buildDefaultVis(): Record<string, boolean> {
  const d: Record<string, boolean> = {};
  SECTIONS.forEach(sec => sec.fields.forEach((_, i) => { d[fldKey(sec.id, i)] = true; }));
  return d;
}

/* ─── component ──────────────────────────────────────────────── */

export default function AdmissionFormPage() {
  const [, setLocation] = useLocation();
  const { data: campusSetting } = useGetCampusSetting({});
  const { data: schools } = useListSchools({});
  const school = Array.isArray(schools) ? schools[0] : null;

  /* visibility: {sectionId__idx: bool, sectionId__c0: bool, ...} */
  const [vis, setVis] = useState<Record<string, boolean>>(() => {
    const saved = loadJson<Record<string, boolean>>(STORAGE_VIS, {});
    return { ...buildDefaultVis(), ...saved };
  });

  /* renamed labels: {sectionId__idx: "New Label", sectionId__c0: "Label"} */
  const [names, setNames] = useState<Record<string, string>>(() =>
    loadJson(STORAGE_NAMES, {})
  );

  /* custom fields: {sectionId: ["Field A", "Field B"]} */
  const [custom, setCustom] = useState<Record<string, string[]>>(() =>
    loadJson(STORAGE_CUSTOM, {})
  );

  /* form settings */
  const [formTitle, setFormTitle] = useState(() =>
    localStorage.getItem("admission_form_title") ?? "Student Admission Form"
  );
  const [instructions, setInstructions] = useState(() =>
    localStorage.getItem("admission_form_instructions") ?? "Please fill all fields clearly in block letters."
  );

  /* inline editing */
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");
  const editRef = useRef<HTMLInputElement>(null);

  /* adding new field */
  const [addingSec, setAddingSec] = useState<string | null>(null);
  const [addVal, setAddVal]       = useState("");
  const addRef = useRef<HTMLInputElement>(null);

  /* persist */
  useEffect(() => { localStorage.setItem(STORAGE_VIS,    JSON.stringify(vis));    }, [vis]);
  useEffect(() => { localStorage.setItem(STORAGE_NAMES,  JSON.stringify(names));  }, [names]);
  useEffect(() => { localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(custom)); }, [custom]);
  useEffect(() => { localStorage.setItem("admission_form_title", formTitle); }, [formTitle]);
  useEffect(() => { localStorage.setItem("admission_form_instructions", instructions); }, [instructions]);

  useEffect(() => { if (editKey && editRef.current) editRef.current.focus(); }, [editKey]);
  useEffect(() => { if (addingSec && addRef.current) addRef.current.focus(); }, [addingSec]);

  /* helpers */
  const toggleField = (key: string) => setVis(p => ({ ...p, [key]: !p[key] }));

  const secAllOn = (sec: typeof SECTIONS[0]) => {
    const regOn  = sec.fields.every((_, i) => vis[fldKey(sec.id, i)] ?? true);
    const custOn = (custom[sec.id] ?? []).every((_, i) => vis[custKey(sec.id, i)] ?? true);
    return regOn && custOn;
  };
  const secAnyOn = (sec: typeof SECTIONS[0]) => {
    const regOn  = sec.fields.some((_, i) => vis[fldKey(sec.id, i)] ?? true);
    const custOn = (custom[sec.id] ?? []).some((_, i) => vis[custKey(sec.id, i)] ?? true);
    return regOn || custOn;
  };

  const toggleSection = (sec: typeof SECTIONS[0]) => {
    const allOn = secAllOn(sec);
    setVis(p => {
      const next = { ...p };
      sec.fields.forEach((_, i) => { next[fldKey(sec.id, i)] = !allOn; });
      (custom[sec.id] ?? []).forEach((_, i) => { next[custKey(sec.id, i)] = !allOn; });
      return next;
    });
  };

  const resetAll = () => {
    setVis(buildDefaultVis());
    setNames({});
    setCustom({});
  };

  /* edit actions */
  const startEdit = (key: string, currentLabel: string) => {
    setEditKey(key); setEditVal(currentLabel);
  };
  const commitEdit = () => {
    if (!editKey) return;
    const v = editVal.trim();
    if (v) setNames(p => ({ ...p, [editKey]: v }));
    setEditKey(null);
  };

  /* add custom field */
  const commitAdd = (secId: string) => {
    const v = addVal.trim();
    if (v) {
      setCustom(p => {
        const arr = [...(p[secId] ?? []), v];
        return { ...p, [secId]: arr };
      });
      /* auto-enable the new field */
      setVis(p => {
        const idx = (custom[secId] ?? []).length;
        return { ...p, [custKey(secId, idx)]: true };
      });
    }
    setAddingSec(null); setAddVal("");
  };

  /* delete custom field */
  const deleteCustom = (secId: string, idx: number) => {
    setCustom(p => {
      const arr = [...(p[secId] ?? [])];
      arr.splice(idx, 1);
      return { ...p, [secId]: arr };
    });
    /* rebuild vis keys for that section's custom fields */
    setVis(p => {
      const next = { ...p };
      const arr = custom[secId] ?? [];
      for (let i = idx; i < arr.length; i++) {
        next[custKey(secId, i)] = next[custKey(secId, i + 1)] ?? true;
      }
      delete next[custKey(secId, arr.length - 1)];
      return next;
    });
    /* rebuild names */
    setNames(p => {
      const next = { ...p };
      const arr = custom[secId] ?? [];
      for (let i = idx; i < arr.length; i++) {
        if (next[custKey(secId, i + 1)] !== undefined) {
          next[custKey(secId, i)] = next[custKey(secId, i + 1)];
        } else {
          delete next[custKey(secId, i)];
        }
      }
      delete next[custKey(secId, arr.length - 1)];
      return next;
    });
  };

  /* totals */
  const totalFields  = useMemo(() => {
    let t = 0;
    SECTIONS.forEach(sec => {
      t += sec.fields.length + (custom[sec.id]?.length ?? 0);
    });
    return t;
  }, [custom]);
  const activeFields = useMemo(() => Object.values(vis).filter(Boolean).length, [vis]);

  /* section badge */
  const secCount = (sec: typeof SECTIONS[0]) => {
    const reg  = sec.fields.filter((_, i) => vis[fldKey(sec.id, i)] ?? true).length;
    const cust = (custom[sec.id] ?? []).filter((_, i) => vis[custKey(sec.id, i)] ?? true).length;
    const total = sec.fields.length + (custom[sec.id]?.length ?? 0);
    return { active: reg + cust, total };
  };

  /* label helper */
  const lbl = (key: string, def: string) => names[key] || def;

  /* ── print ── */
  const handlePrint = () => {
    const schoolName = school?.name ?? "School Name";
    const logoUrl    = (campusSetting as any)?.logoUrl ?? null;
    const logoHtml   = logoUrl
      ? `<img src="${logoUrl}" style="height:70px;max-width:160px;object-fit:contain;display:block;margin:0 auto 6px;" />`
      : `<div style="font-size:34px;line-height:1;margin-bottom:4px;">🎓</div>`;

    const sectionsHtml = SECTIONS.map(sec => {
      const activeReg  = sec.fields.filter((f, i) => vis[fldKey(sec.id, i)] ?? true).map((f, _i, _a) => {
        const origIdx = sec.fields.indexOf(f);
        return lbl(fldKey(sec.id, origIdx), f);
      });
      const activeCust = (custom[sec.id] ?? []).filter((_, i) => vis[custKey(sec.id, i)] ?? true).map((f, i) => lbl(custKey(sec.id, i), f));
      const allActive  = [...activeReg, ...activeCust];
      if (!allActive.length) return "";
      const rows = allActive.map(f => `
        <tr>
          <td style="padding:5px 10px;font-size:9pt;color:#374151;font-weight:500;border-bottom:1px solid #f3f4f6;white-space:nowrap;width:38%">${f}</td>
          <td style="padding:5px 10px;border-bottom:1px solid #f3f4f6;"><div style="border-bottom:1.5px solid #9ca3af;min-height:18px;"></div></td>
        </tr>`).join("");
      return `
        <div style="margin-bottom:14px;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;page-break-inside:avoid;">
          <div style="background:linear-gradient(90deg,#1e3a5f,#2a5298);padding:7px 14px;">
            <span style="color:#fff;font-size:9.5pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;">${sec.label}</span>
          </div>
          <table style="width:100%;border-collapse:collapse;background:#fff;">${rows}</table>
        </div>`;
    }).join("");

    const prefix = (campusSetting?.admissionPrefix ?? "ADM").toUpperCase();
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>${formTitle}</title>
      <style>*{box-sizing:border-box;margin:0;padding:0}html,body{width:210mm;font-family:Arial,sans-serif;background:#fff;font-size:10pt}body{padding:10mm 12mm}@media print{html,body{width:210mm}@page{size:A4 portrait;margin:0}body{padding:10mm 12mm}}</style>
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
        <div style="flex:1;text-align:center;"><div style="border-top:1.5px solid #374151;padding-top:5px;font-size:8.5pt;color:#6b7280;">Parent / Guardian Signature</div></div>
        <div style="flex:1;text-align:center;"><div style="border-top:1.5px solid #374151;padding-top:5px;font-size:8.5pt;color:#6b7280;">Admission Officer Signature</div></div>
        <div style="flex:1;text-align:center;"><div style="border-top:1.5px solid #374151;padding-top:5px;font-size:8.5pt;color:#6b7280;">Principal Signature & Stamp</div></div>
      </div>
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 600);
  };

  return (
    <div className="space-y-5">
      {/* Back */}
      <div>
        <button onClick={() => setLocation("/students/admissions")}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors">
          <ArrowLeft size={15} /> Back to Admission Register
        </button>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Settings2 size={22} className="text-[#1e3a5f]" /> Manage Admission Form
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Toggle, rename, add, or remove fields — changes apply to both the registration form and the printed form.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={resetAll} className="gap-1.5 text-slate-600">
            <RotateCcw size={13} /> Reset All
          </Button>
          <Button variant="outline" size="sm" onClick={() => setLocation("/students/admissions")} className="gap-1.5">
            <Eye size={13} /> View Register
          </Button>
          <Button size="sm" className="gap-1.5 bg-[#1e3a5f] hover:bg-[#2a5298] text-white" onClick={handlePrint}>
            <Printer size={13} /> Print Blank Form
          </Button>
        </div>
      </div>

      {/* Form settings */}
      <div className="bg-white border rounded-xl p-5 space-y-4">
        <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <FileText size={14} className="text-slate-500" /> Form Settings
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Form Title</Label>
            <Input value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="Student Admission Form" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Instructions</Label>
            <Input value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Please fill all fields clearly in block letters." />
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="text-sm text-muted-foreground">
        <span className="font-semibold text-slate-800">{activeFields}</span> of {totalFields} fields active
      </div>

      {/* Section cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SECTIONS.map(sec => {
          const Icon  = sec.icon;
          const allOn = secAllOn(sec);
          const anyOn = secAnyOn(sec);
          const { active, total } = secCount(sec);
          const custArr = custom[sec.id] ?? [];

          return (
            <div key={sec.id}
              className={`bg-white border rounded-xl overflow-hidden transition-all ${anyOn ? "shadow-sm" : "opacity-60"}`}>
              {/* Section header */}
              <div className={`${sec.color} px-4 py-3 flex items-center justify-between`}>
                <div className="flex items-center gap-2 min-w-0">
                  <Icon size={14} className="text-white shrink-0" />
                  <span className="text-white font-semibold text-sm truncate">{sec.label}</span>
                  <span className="text-white/70 text-xs bg-white/20 rounded-full px-1.5 py-0.5 shrink-0">
                    {active}/{total}
                  </span>
                </div>
                {sec.alwaysOn ? (
                  <span className="text-xs text-white/70 bg-white/20 rounded-full px-2 py-0.5 shrink-0 ml-2">Always on</span>
                ) : (
                  <Switch checked={allOn} onCheckedChange={() => toggleSection(sec)}
                    className="ml-2 shrink-0 data-[state=checked]:bg-white/40 data-[state=unchecked]:bg-white/20" />
                )}
              </div>

              {/* Regular fields */}
              <div className="divide-y divide-slate-50">
                {sec.fields.map((f, i) => {
                  const key = fldKey(sec.id, i);
                  const on  = vis[key] ?? true;
                  const isEditing = editKey === key;
                  return (
                    <div key={key}
                      className={`flex items-center gap-2 px-3 py-2 transition-colors group ${on ? "bg-white" : "bg-slate-50"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${on ? "bg-green-500" : "bg-slate-300"}`} />
                      {isEditing ? (
                        <input
                          ref={editRef}
                          value={editVal}
                          onChange={e => setEditVal(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") setEditKey(null); }}
                          onBlur={commitEdit}
                          className="flex-1 min-w-0 text-xs border border-blue-300 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                        />
                      ) : (
                        <span className={`flex-1 min-w-0 text-xs truncate ${on ? "text-slate-700 font-medium" : "text-slate-400"}`}>
                          {lbl(key, f)}
                        </span>
                      )}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button type="button" onClick={() => startEdit(key, lbl(key, f))}
                          className="text-slate-400 hover:text-blue-500 transition-colors p-0.5 rounded">
                          <Pencil size={11} />
                        </button>
                      </div>
                      <Switch checked={on} onCheckedChange={() => toggleField(key)}
                        className="shrink-0 scale-75" />
                    </div>
                  );
                })}

                {/* Custom fields */}
                {custArr.map((f, i) => {
                  const key = custKey(sec.id, i);
                  const on  = vis[key] ?? true;
                  const isEditing = editKey === key;
                  return (
                    <div key={key}
                      className={`flex items-center gap-2 px-3 py-2 transition-colors group ${on ? "bg-white" : "bg-slate-50"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${on ? "bg-purple-500" : "bg-slate-300"}`} />
                      {isEditing ? (
                        <input
                          ref={editRef}
                          value={editVal}
                          onChange={e => setEditVal(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") setEditKey(null); }}
                          onBlur={commitEdit}
                          className="flex-1 min-w-0 text-xs border border-blue-300 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                        />
                      ) : (
                        <span className={`flex-1 min-w-0 text-xs truncate ${on ? "text-slate-700 font-medium" : "text-slate-400"}`}>
                          {lbl(key, f)}
                          <span className="ml-1 text-[9px] text-purple-400 font-normal">custom</span>
                        </span>
                      )}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button type="button" onClick={() => startEdit(key, lbl(key, f))}
                          className="text-slate-400 hover:text-blue-500 transition-colors p-0.5 rounded">
                          <Pencil size={11} />
                        </button>
                        <button type="button" onClick={() => deleteCustom(sec.id, i)}
                          className="text-slate-400 hover:text-red-500 transition-colors p-0.5 rounded">
                          <Trash2 size={11} />
                        </button>
                      </div>
                      <Switch checked={on} onCheckedChange={() => toggleField(key)}
                        className="shrink-0 scale-75" />
                    </div>
                  );
                })}

                {/* Add field row */}
                {addingSec === sec.id ? (
                  <div className="flex items-center gap-2 px-3 py-2 bg-blue-50">
                    <Plus size={11} className="text-blue-400 shrink-0" />
                    <input
                      ref={addRef}
                      value={addVal}
                      onChange={e => setAddVal(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") commitAdd(sec.id); if (e.key === "Escape") { setAddingSec(null); setAddVal(""); } }}
                      placeholder="Field name…"
                      className="flex-1 min-w-0 text-xs border border-blue-300 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                    />
                    <button type="button" onClick={() => commitAdd(sec.id)}
                      className="text-green-600 hover:text-green-700 p-0.5"><Check size={13} /></button>
                    <button type="button" onClick={() => { setAddingSec(null); setAddVal(""); }}
                      className="text-slate-400 hover:text-red-500 p-0.5"><X size={13} /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => { setAddingSec(sec.id); setAddVal(""); }}
                    className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                    <Plus size={11} /> Add field
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <div className="flex justify-end pb-6">
        <Button size="default" className="gap-2 bg-[#1e3a5f] hover:bg-[#2a5298] text-white px-8" onClick={handlePrint}>
          <Printer size={15} /> Print Blank Admission Form
        </Button>
      </div>
    </div>
  );
}
