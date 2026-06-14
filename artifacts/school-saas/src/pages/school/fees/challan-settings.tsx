import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  Save, RotateCcw, Printer, Settings2, Building2, Landmark,
  FileText, CheckCircle2, Palette, Copy, User, TableProperties,
  CalendarClock, ScrollText, Layers, QrCode, MessageSquare, Wand2,
  GripVertical,
} from "lucide-react";
import {
  type ChallanSettings,
  type ChallanFormatId,
  DEFAULT_CHALLAN_SETTINGS,
  loadChallanSettings,
  saveChallanSettings,
  CHALLAN_FORMATS,
  COPY_BADGE_COLORS,
} from "@/lib/challan-utils";
import ChallanPrint from "@/components/ChallanPrint";
import { useListSchools } from "@workspace/api-client-react";

const DEMO_SUBJECT = {
  studentName: "Ali Hassan",
  fatherName: "Muhammad Hassan",
  admissionNo: "ADM-0042",
  rollNo: "42",
  familyId: "FAM-0010",
  className: "Grade 5",
  section: "A",
  campus: "Main Campus",
  guardianName: "Muhammad Hassan",
  rows: [
    { feeHeadName: "Tuition Fee",   billingMonth: "Nov 2025", amount: 12000 },
    { feeHeadName: "Transport Fee", billingMonth: "Nov 2025", amount: 2500  },
  ],
  arrears: 1500,
  issueDate:      new Date().toISOString().slice(0, 10),
  dueDate:        new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
  feeBillNo:      "FB-25NOV-ADM0042",
  issuanceMonth:  "November 2025",
};

const COPIES_PER_PAGE_PRESETS = [1, 2, 3, 4];

const SUGGESTED_LABELS = [
  "Student Copy", "Accounts Copy", "Cashier Copy", "Bank Copy",
  "Parent Copy", "Office Copy", "Section Copy", "Treasury Copy", "Record Copy",
];

export default function ChallanSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<ChallanSettings>(loadChallanSettings);
  const [previewOpen, setPreviewOpen] = useState(false);
  const { data: schools = [] } = useListSchools();
  const school = schools[0] ?? { name: "Your School", address: "", phone: "", email: "", logoUrl: "" };

  useEffect(() => { setSettings(loadChallanSettings()); }, []);

  function update<K extends keyof ChallanSettings>(key: K, val: ChallanSettings[K]) {
    setSettings((p) => ({ ...p, [key]: val }));
  }

  function handleSave() {
    saveChallanSettings(settings);
    toast({ title: "Challan settings saved" });
  }

  function handleReset() {
    setSettings({ ...DEFAULT_CHALLAN_SETTINGS });
    saveChallanSettings({ ...DEFAULT_CHALLAN_SETTINGS });
    toast({ title: "Settings reset to defaults" });
  }

  const fieldRow = (label: string, node: React.ReactNode, hint?: string) => (
    <div className="grid grid-cols-3 gap-4 items-start">
      <div className="pt-2">
        <Label className="text-sm font-medium">{label}</Label>
        {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
      </div>
      <div className="col-span-2">{node}</div>
    </div>
  );

  const toggleRow = (label: string, key: keyof ChallanSettings, hint?: string) => (
    <div className="flex items-center gap-3 py-1.5">
      <Switch
        checked={settings[key] as boolean}
        onCheckedChange={(v) => update(key, v as any)}
      />
      <div>
        <span className="text-sm font-medium">{label}</span>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 max-w-3xl">

      {/* ── Page header ──────────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings2 className="w-6 h-6 text-indigo-600" /> Challan Layout Settings
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Full control over the fee challan — copies, layout, student fields, bank details, footer, and print options.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
            <Printer className="w-4 h-4 mr-1" /> Preview
          </Button>
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-4 h-4 mr-1" /> Reset
          </Button>
          <Button size="sm" onClick={handleSave}>
            <Save className="w-4 h-4 mr-1" /> Save Settings
          </Button>
        </div>
      </div>

      {/* ── 1. Challan Format ─────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Palette className="w-4 h-4 text-indigo-500" /> Challan Format
          </CardTitle>
          <CardDescription>Choose a colour theme for all printed challans.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {CHALLAN_FORMATS.map((fmt) => {
              const sel = (settings.challanFormat ?? 1) === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => update("challanFormat", fmt.id as ChallanFormatId)}
                  className={`relative rounded-xl border-2 overflow-hidden text-left transition-all focus:outline-none hover:shadow-md ${sel ? "border-indigo-500 shadow-md ring-2 ring-indigo-200" : "border-gray-200 hover:border-gray-300"}`}
                >
                  <div className="px-3 py-2 flex items-center gap-2" style={{ backgroundColor: fmt.header }}>
                    <div className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                      <span style={{ color: fmt.header, fontWeight: 900, fontSize: 8 }}>S</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-white text-xs font-bold truncate leading-tight">School Name</div>
                      <div className="text-white/70 text-[9px] truncate">Fee Management</div>
                    </div>
                  </div>
                  <div className="bg-white px-2 py-1.5 space-y-1">
                    <div className="text-[9px] font-semibold px-1 py-0.5 rounded" style={{ backgroundColor: fmt.subHeader, color: "#fff" }}>Fee Head</div>
                    <div className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ backgroundColor: fmt.highlight, color: fmt.highlightText }}>Net Payable</div>
                    <div className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ backgroundColor: fmt.highlightAfterBg, color: fmt.highlightAfterText }}>After Due Date</div>
                  </div>
                  <div className="px-2 pb-2 pt-1 bg-white flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-gray-800">
                        Format {fmt.id}
                        {fmt.id === 1 && <Badge className="ml-1 text-[9px] py-0 px-1 bg-indigo-100 text-indigo-700 border-indigo-200" variant="outline">Default</Badge>}
                      </p>
                      <p className="text-[10px] text-gray-500">{fmt.name}</p>
                    </div>
                    {sel && <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ── 2. Copies Per Page ───────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-500" /> Copies Per Page
          </CardTitle>
          <CardDescription>
            How many copies print side-by-side on one sheet (landscape). Portrait always prints 1 copy per page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {COPIES_PER_PAGE_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => update("copiesPerPage", n)}
                className={`px-5 py-2.5 rounded-lg border-2 text-sm font-semibold transition-all ${settings.copiesPerPage === n ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-gray-200 hover:border-gray-300 text-gray-600"}`}
              >
                {n} {n === 1 ? "Copy" : "Copies"}{n === 3 ? " (Default)" : ""}
              </button>
            ))}
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all ${![1,2,3,4].includes(settings.copiesPerPage) ? "border-indigo-500 bg-indigo-50" : "border-gray-200"}`}>
              <span className="text-sm text-gray-600">Custom:</span>
              <Input
                type="number"
                min={1}
                max={6}
                className="w-16 h-7 text-sm"
                value={settings.copiesPerPage}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(6, Number(e.target.value)));
                  update("copiesPerPage", v);
                }}
              />
              <span className="text-xs text-muted-foreground">(max 6)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── 3. Copy Names Configuration ─────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Copy className="w-4 h-4 text-indigo-500" /> Copy Names Configuration
          </CardTitle>
          <CardDescription>
            Enable up to 6 copies and give each a custom name. Enabled copies are printed in order.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {settings.copies.map((copy, i) => (
            <div key={i} className="flex items-center gap-3">
              <GripVertical className="w-4 h-4 text-gray-300 shrink-0" />
              <Switch
                checked={copy.enabled}
                onCheckedChange={(v) => {
                  const next = [...settings.copies];
                  next[i] = { ...next[i], enabled: v };
                  update("copies", next);
                }}
              />
              <div
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: COPY_BADGE_COLORS[i].bg }}
              />
              <Input
                className="flex-1 text-sm"
                value={copy.label}
                disabled={!copy.enabled}
                onChange={(e) => {
                  const next = [...settings.copies];
                  next[i] = { ...next[i], label: e.target.value };
                  update("copies", next);
                }}
                placeholder={`Copy ${i + 1} name`}
              />
              {/* Quick-select label */}
              <Select
                value=""
                onValueChange={(v) => {
                  const next = [...settings.copies];
                  next[i] = { ...next[i], label: v, enabled: true };
                  update("copies", next);
                }}
              >
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="Quick fill" />
                </SelectTrigger>
                <SelectContent>
                  {SUGGESTED_LABELS.map((l) => (
                    <SelectItem key={l} value={l} className="text-xs">{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
          <p className="text-xs text-muted-foreground pt-1">
            {settings.copies.filter((c) => c.enabled).length} cop{settings.copies.filter((c) => c.enabled).length !== 1 ? "ies" : "y"} enabled.
            Printing will generate {settings.copies.filter((c) => c.enabled).length} cop{settings.copies.filter((c) => c.enabled).length !== 1 ? "ies" : "y"} per student.
          </p>
        </CardContent>
      </Card>

      {/* ── 4. School Header ─────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-500" /> School Header
          </CardTitle>
          <CardDescription>
            Leave blank to use the values from your school record.
            {school.logoUrl && <span className="ml-1 text-green-600 font-medium">✓ Logo detected — will print on challan.</span>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {school.logoUrl ? (
            <div className="flex items-center gap-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg">
              <img src={school.logoUrl} alt="School logo" className="w-14 h-14 rounded-full object-cover border-2 border-indigo-300" />
              <div>
                <p className="text-sm font-medium text-indigo-800">Logo loaded from school record</p>
                <p className="text-xs text-indigo-600 mt-0.5">To change it, upload a new logo in School Settings.</p>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
              No school logo on file — a letter initial will be shown. Upload a logo in School Settings.
            </div>
          )}
          {fieldRow("School Name Override", <Input value={settings.schoolNameOverride} onChange={(e) => update("schoolNameOverride", e.target.value)} placeholder={school.name || "Leave blank to use school name"} />)}
          {fieldRow("Address Override", <Input value={settings.schoolAddressOverride} onChange={(e) => update("schoolAddressOverride", e.target.value)} placeholder={(school.address as string) || "Leave blank to use school address"} />)}
          {fieldRow("WhatsApp Number", <Input value={settings.schoolWhatsApp} onChange={(e) => update("schoolWhatsApp", e.target.value)} placeholder="+92 3XX XXX XXXX" />, "Shown in the header below the address")}
          {fieldRow("Tag Line / Processor", <Input value={settings.processorLine} onChange={(e) => update("processorLine", e.target.value)} placeholder="e.g. Fee Management System – EdvixPro" />, "Small text below the school name")}
          {fieldRow("Transaction Note", <Textarea rows={2} value={settings.transactionNote} onChange={(e) => update("transactionNote", e.target.value)} placeholder="Shown below the header" />, "Banner message under the school header")}
        </CardContent>
      </Card>

      {/* ── 5. Bank Information ──────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Landmark className="w-4 h-4 text-indigo-500" /> Bank Information
          </CardTitle>
          <CardDescription>Shown on every challan copy so students know where to deposit.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {fieldRow("Bank Name",     <Input value={settings.bankName}        onChange={(e) => update("bankName", e.target.value)}        placeholder="e.g. HBL / MCB / Allied Bank" />)}
          {fieldRow("Branch Name",   <Input value={settings.bankBranch}      onChange={(e) => update("bankBranch", e.target.value)}      placeholder="e.g. Gulberg Branch, Lahore" />)}
          {fieldRow("Branch Code",   <Input value={settings.bankBranchCode}  onChange={(e) => update("bankBranchCode", e.target.value)}  placeholder="e.g. 0430" />)}
          {fieldRow("Account Title", <Input value={settings.bankAccountTitle} onChange={(e) => update("bankAccountTitle", e.target.value)} placeholder="e.g. GREENWOOD HIGH SCHOOL" />)}
          {fieldRow("Account No.",   <Input value={settings.bankAccountNo}   onChange={(e) => update("bankAccountNo", e.target.value)}   placeholder="e.g. 0123-456789-01" />)}
          {fieldRow("IBAN",          <Input value={settings.bankIBAN}        onChange={(e) => update("bankIBAN", e.target.value)}        placeholder="e.g. PK36HABB0000000123456701" />)}
        </CardContent>
      </Card>

      {/* ── 6. Student Information Fields ────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-500" /> Student Information Fields
          </CardTitle>
          <CardDescription>Choose which student details to print on each challan copy.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-x-8">
            <div className="space-y-1">
              {toggleRow("Student Name",    "showStudentName")}
              {toggleRow("Father Name",     "showFatherName")}
              {toggleRow("Admission Number","showAdmissionNo")}
              {toggleRow("Roll Number",     "showRollNo")}
            </div>
            <div className="space-y-1">
              {toggleRow("Family ID",       "showFamilyId")}
              {toggleRow("Class / Grade",   "showClass")}
              {toggleRow("Section",         "showSection",  "Appended to Class")}
              {toggleRow("Campus",          "showCampus")}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── 7. Fee Table Fields ──────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <TableProperties className="w-4 h-4 text-indigo-500" /> Fee Table Settings
          </CardTitle>
          <CardDescription>Control which rows and totals appear in the fee breakdown table.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-x-8">
            <div className="space-y-1">
              {toggleRow("Previous Balance / Arrears", "showPreviousBalance")}
              {toggleRow("Fine / Penalty",             "showFineRow",        "Inline with fee head row")}
              {toggleRow("Discount / Concession",      "showDiscountRow",    "Inline with fee head row")}
            </div>
            <div className="space-y-1">
              {toggleRow("Scholarship Row",            "showScholarshipRow")}
              {toggleRow("Amount After Due Date row",  "showAmountAfterDueDate")}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── 8. Due Date & Late Fine ──────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-indigo-500" /> Due Date & Late Fine
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {fieldRow("Validity Period",
            <div className="flex items-center gap-2">
              <Input type="number" min={1} max={90} className="w-24" value={settings.validityDays} onChange={(e) => update("validityDays", Number(e.target.value))} />
              <span className="text-sm text-muted-foreground">days after issue date</span>
            </div>,
            "How long the challan stays valid for payment"
          )}
          {fieldRow("Grace Days",
            <div className="flex items-center gap-2">
              <Input type="number" min={0} max={30} className="w-24" value={settings.graceDays} onChange={(e) => update("graceDays", Number(e.target.value))} />
              <span className="text-sm text-muted-foreground">days before fine starts</span>
            </div>,
            "Fine is applied only after this many days past due date"
          )}
          {fieldRow("Fine Type",
            <RadioGroup value={settings.fineType} onValueChange={(v) => update("fineType", v as ChallanSettings["fineType"])} className="flex gap-4">
              <div className="flex items-center gap-2"><RadioGroupItem value="none" id="fn-none" /><Label htmlFor="fn-none">No Fine</Label></div>
              <div className="flex items-center gap-2"><RadioGroupItem value="fixed" id="fn-fixed" /><Label htmlFor="fn-fixed">Fixed Fine</Label></div>
              <div className="flex items-center gap-2"><RadioGroupItem value="daily" id="fn-daily" /><Label htmlFor="fn-daily">Daily Fine</Label></div>
            </RadioGroup>
          )}
          {settings.fineType === "fixed" && fieldRow("Fixed Fine Amount",
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Rs.</span>
              <Input type="number" min={0} className="w-28" value={settings.fixedFineAmount} onChange={(e) => update("fixedFineAmount", Number(e.target.value))} />
            </div>
          )}
          {settings.fineType === "daily" && fieldRow("Daily Fine Amount",
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Rs.</span>
              <Input type="number" min={0} className="w-28" value={settings.dailyFineAmount} onChange={(e) => update("dailyFineAmount", Number(e.target.value))} />
              <span className="text-sm text-muted-foreground">per day</span>
            </div>
          )}
          <Separator />
          {fieldRow("Late Fine Note", <Textarea rows={2} value={settings.lateFineNote} onChange={(e) => update("lateFineNote", e.target.value)} placeholder="Late payment policy message" />)}
          {fieldRow("Transaction Fee Note", <Textarea rows={2} value={settings.txnFeeNote} onChange={(e) => update("txnFeeNote", e.target.value)} placeholder="Online/card charges note" />)}
          {fieldRow("Cash Payment Note", <Input value={settings.cashNote} onChange={(e) => update("cashNote", e.target.value)} placeholder="e.g. Cash acceptable at school office only." />)}
        </CardContent>
      </Card>

      {/* ── 9. Footer Settings ───────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-indigo-500" /> Footer Settings
          </CardTitle>
          <CardDescription>Terms, Urdu instructions, signature, and stamp areas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 py-1.5">
            <Switch checked={settings.showTermsAndConditions} onCheckedChange={(v) => update("showTermsAndConditions", v)} />
            <Label className="text-sm font-medium">Show Terms &amp; Conditions</Label>
          </div>
          {settings.showTermsAndConditions && (
            <Textarea rows={4} value={settings.termsText} onChange={(e) => update("termsText", e.target.value)} placeholder="Enter terms, one per line..." className="ml-9 text-sm" />
          )}
          <Separator />
          <div className="flex items-center gap-3 py-1.5">
            <Switch checked={settings.showUrduInstructions} onCheckedChange={(v) => update("showUrduInstructions", v)} />
            <Label className="text-sm font-medium">Show Urdu Instructions</Label>
          </div>
          {settings.showUrduInstructions && (
            <Textarea rows={2} value={settings.urduInstructionsText} onChange={(e) => update("urduInstructionsText", e.target.value)} className="ml-9 text-sm text-right font-[Noto_Nastaliq_Urdu,Arial]" dir="rtl" placeholder="اردو ہدایات یہاں لکھیں..." />
          )}
          <Separator />
          <div className="grid grid-cols-2 gap-x-8">
            <div className="space-y-1">
              {toggleRow("Signature Area",        "showSignatureArea")}
              {toggleRow("School Stamp Area",     "showStampArea")}
            </div>
            <div className="space-y-1">
              {toggleRow("Authorized Signatory",  "showAuthorizedSignatory")}
            </div>
          </div>
          {settings.showAuthorizedSignatory && (
            <div className="ml-9">
              {fieldRow("Signatory Name / Title",
                <Input value={settings.authorizedSignatoryName} onChange={(e) => update("authorizedSignatoryName", e.target.value)} placeholder="Principal / Accounts Officer" />
              )}
            </div>
          )}
          <Separator />
          <p className="text-sm font-medium">Contact Information (Footer)</p>
          <p className="text-xs text-muted-foreground -mt-3">Leave blank to use school record values.</p>
          {fieldRow("UAN / Phone",  <Input value={settings.contactUAN}     onChange={(e) => update("contactUAN", e.target.value)}     placeholder={(school.phone as string) || "+92 XX XXX XXXX"} />)}
          {fieldRow("Email",        <Input value={settings.contactEmail}   onChange={(e) => update("contactEmail", e.target.value)}   placeholder={(school.email as string) || "office@school.edu"} />)}
          {fieldRow("Website",      <Input value={settings.contactWebsite} onChange={(e) => update("contactWebsite", e.target.value)} placeholder="www.school.edu.pk" />)}
        </CardContent>
      </Card>

      {/* ── 10. Print Settings ───────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-500" /> Print Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {fieldRow("Paper Size",
            <RadioGroup value={settings.paperSize} onValueChange={(v) => update("paperSize", v as ChallanSettings["paperSize"])} className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="A4-landscape" id="ps-land" />
                <Label htmlFor="ps-land" className="cursor-pointer">
                  <span className="font-medium">A4 Landscape</span>
                  <span className="text-xs text-muted-foreground ml-1">(multi-copy side-by-side)</span>
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="A4-portrait" id="ps-port" />
                <Label htmlFor="ps-port" className="cursor-pointer">
                  <span className="font-medium">A4 Portrait</span>
                  <span className="text-xs text-muted-foreground ml-1">(1 large copy per page)</span>
                </Label>
              </div>
            </RadioGroup>
          )}
          {fieldRow("Print Mode",
            <RadioGroup value={settings.printMode} onValueChange={(v) => update("printMode", v as ChallanSettings["printMode"])} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="standard" id="pm-std" />
                <Label htmlFor="pm-std" className="cursor-pointer">
                  <span className="font-medium">Standard</span>
                  <span className="text-xs text-muted-foreground ml-1">(full padding, all notes)</span>
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="compact" id="pm-cmp" />
                <Label htmlFor="pm-cmp" className="cursor-pointer">
                  <span className="font-medium">Compact</span>
                  <span className="text-xs text-muted-foreground ml-1">(tighter rows, fewer notes)</span>
                </Label>
              </div>
            </RadioGroup>
          )}
          {fieldRow("Font Size",
            <RadioGroup value={settings.fontSize} onValueChange={(v) => update("fontSize", v as ChallanSettings["fontSize"])} className="flex gap-4">
              {(["small", "medium", "large"] as const).map((s) => (
                <div key={s} className="flex items-center gap-2">
                  <RadioGroupItem value={s} id={`fs-${s}`} />
                  <Label htmlFor={`fs-${s}`} className="cursor-pointer capitalize">{s}</Label>
                </div>
              ))}
            </RadioGroup>
          )}
        </CardContent>
      </Card>

      {/* ── 11. QR Code ──────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <QrCode className="w-4 h-4" /> QR Code on Challan
          </CardTitle>
          <CardDescription>Print a scannable QR code on each challan copy.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Show QR Code</Label>
            <Switch
              checked={settings.showQRCode ?? false}
              onCheckedChange={(v) => setSettings((s) => ({ ...s, showQRCode: v }))}
            />
          </div>
          {settings.showQRCode && (
            <div className="space-y-1.5">
              <Label>QR Code Content</Label>
              <RadioGroup
                value={settings.qrCodeContent ?? "challan_no"}
                onValueChange={(v: any) => setSettings((s) => ({ ...s, qrCodeContent: v }))}
                className="flex flex-col gap-2"
              >
                {[
                  { value: "challan_no",       label: "Challan Number",      desc: "Encodes the challan reference number" },
                  { value: "payment_summary",  label: "Payment Summary",     desc: "Challan no, amount, and due date" },
                  { value: "iban",             label: "Bank IBAN",           desc: "Your bank IBAN for instant transfer" },
                ].map((opt) => (
                  <div key={opt.value} className="flex items-start gap-2 p-2 rounded-lg border hover:bg-muted/40">
                    <RadioGroupItem value={opt.value} id={`qr-${opt.value}`} className="mt-0.5" />
                    <label htmlFor={`qr-${opt.value}`} className="cursor-pointer">
                      <p className="text-sm font-medium">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    </label>
                  </div>
                ))}
              </RadioGroup>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── 12. Watermark ────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Wand2 className="w-4 h-4" /> Watermark
          </CardTitle>
          <CardDescription>Overlay a diagonal text watermark on each copy.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Enable Watermark</Label>
            <Switch
              checked={settings.watermarkEnabled ?? false}
              onCheckedChange={(v) => setSettings((s) => ({ ...s, watermarkEnabled: v }))}
            />
          </div>
          {settings.watermarkEnabled && (
            <>
              <div className="space-y-1.5">
                <Label>Watermark Text</Label>
                <Input
                  value={settings.watermarkText ?? "ORIGINAL"}
                  onChange={(e) => setSettings((s) => ({ ...s, watermarkText: e.target.value }))}
                  placeholder="e.g. ORIGINAL, DUPLICATE, COPY"
                  maxLength={20}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Opacity — {settings.watermarkOpacity ?? 8}%</Label>
                <input
                  type="range" min={3} max={30} step={1}
                  value={settings.watermarkOpacity ?? 8}
                  onChange={(e) => setSettings((s) => ({ ...s, watermarkOpacity: Number(e.target.value) }))}
                  className="w-full accent-indigo-600"
                />
                <p className="text-xs text-muted-foreground">Keep low (5–12%) for a subtle ghost effect.</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── 13. WhatsApp & Family Wise ───────────────────────────── */}
      <Card className="border-green-200 bg-green-50/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2 text-green-700">
            <MessageSquare className="w-4 h-4" /> WhatsApp & Family Wise Challan
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-3 p-3 rounded-lg bg-white border border-green-100">
            <MessageSquare className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-gray-800">WhatsApp Share</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Open any challan preview and click the <span className="font-medium text-green-700">WhatsApp</span> button in the top toolbar to send a pre-filled fee message directly to the parent.
              </p>
            </div>
            <Badge className="ml-auto shrink-0 self-start bg-green-100 text-green-700 border-green-300 text-xs">Live</Badge>
          </div>
          <div className="flex gap-3 p-3 rounded-lg bg-white border border-green-100">
            <Copy className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-gray-800">Family Wise Challan</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Go to <span className="font-medium">Fee Challans → Bulk Print</span> and enable the <span className="font-medium text-green-700">Family Wise</span> toggle to auto-group siblings into one combined challan per family.
              </p>
            </div>
            <Badge className="ml-auto shrink-0 self-start bg-green-100 text-green-700 border-green-300 text-xs">Live</Badge>
          </div>
        </CardContent>
      </Card>

      {/* ── Save footer ──────────────────────────────────────────── */}
      <div className="flex justify-end gap-2 pb-6">
        <Button variant="outline" onClick={handleReset}>
          <RotateCcw className="w-4 h-4 mr-1" /> Reset to Defaults
        </Button>
        <Button onClick={handleSave}>
          <Save className="w-4 h-4 mr-1" /> Save Settings
        </Button>
      </div>

      {/* Preview dialog */}
      <ChallanPrint
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        subjects={[DEMO_SUBJECT]}
        school={school}
        settings={settings}
      />
    </div>
  );
}
