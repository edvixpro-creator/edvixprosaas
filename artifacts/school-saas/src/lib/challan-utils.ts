// ─── Format Types ─────────────────────────────────────────────────────────────

export type ChallanFormatId = 1 | 2 | 3 | 4 | 5;

export interface ChallanFormatDef {
  id: ChallanFormatId;
  name: string;
  description: string;
  header: string;
  subHeader: string;
  highlight: string;
  highlightText: string;
  highlightAfterBg: string;
  highlightAfterText: string;
  bankBg: string;
  bankTitleColor: string;
  notesBg: string;
}

export const CHALLAN_FORMATS: ChallanFormatDef[] = [
  {
    id: 1, name: "Classic Blue", description: "Navy blue header with blue accents",
    header: "#1e3a5f", subHeader: "#1e3a5f",
    highlight: "#dbeafe", highlightText: "#1e40af",
    highlightAfterBg: "#fef3c7", highlightAfterText: "#92400e",
    bankBg: "#f0f9ff", bankTitleColor: "#0369a1", notesBg: "#fffbeb",
  },
  {
    id: 2, name: "Forest Green", description: "Dark green with emerald accents",
    header: "#14532d", subHeader: "#166534",
    highlight: "#dcfce7", highlightText: "#166534",
    highlightAfterBg: "#fef9c3", highlightAfterText: "#854d0e",
    bankBg: "#f0fdf4", bankTitleColor: "#15803d", notesBg: "#fefce8",
  },
  {
    id: 3, name: "Crimson Red", description: "Deep red header with warm tones",
    header: "#7f1d1d", subHeader: "#991b1b",
    highlight: "#fee2e2", highlightText: "#991b1b",
    highlightAfterBg: "#fef3c7", highlightAfterText: "#92400e",
    bankBg: "#fff1f2", bankTitleColor: "#be123c", notesBg: "#fff7ed",
  },
  {
    id: 4, name: "Royal Purple", description: "Deep purple with violet accents",
    header: "#3b0764", subHeader: "#4c1d95",
    highlight: "#ede9fe", highlightText: "#5b21b6",
    highlightAfterBg: "#fce7f3", highlightAfterText: "#9d174d",
    bankBg: "#faf5ff", bankTitleColor: "#6d28d9", notesBg: "#fdf4ff",
  },
  {
    id: 5, name: "Slate Minimal", description: "Clean gray tones — formal & minimal",
    header: "#1f2937", subHeader: "#374151",
    highlight: "#e2e8f0", highlightText: "#1e293b",
    highlightAfterBg: "#f1f5f9", highlightAfterText: "#475569",
    bankBg: "#f8fafc", bankTitleColor: "#334155", notesBg: "#f9fafb",
  },
];

// ─── Copy slot colours (index 0–5) ────────────────────────────────────────────

export const COPY_BADGE_COLORS: Array<{ bg: string; text: string }> = [
  { bg: "#16a34a", text: "#fff" },
  { bg: "#d97706", text: "#fff" },
  { bg: "#2563eb", text: "#fff" },
  { bg: "#7c3aed", text: "#fff" },
  { bg: "#0891b2", text: "#fff" },
  { bg: "#be123c", text: "#fff" },
];

// ─── Main Settings Interface ───────────────────────────────────────────────────

export interface CopySetting {
  enabled: boolean;
  label: string;
}

export interface ChallanSettings {
  // Visual format
  challanFormat: ChallanFormatId;

  // Copies
  copies: CopySetting[];
  copiesPerPage: number; // grid columns per printed row

  // Layout & print
  paperSize: "A4-landscape" | "A4-portrait";
  printMode: "standard" | "compact";
  fontSize: "small" | "medium" | "large";

  // School header overrides
  schoolNameOverride: string;
  schoolAddressOverride: string;
  schoolWhatsApp: string;
  processorLine: string;
  transactionNote: string;

  // Contact footer
  contactUAN: string;
  contactEmail: string;
  contactWebsite: string;

  // Bank details
  bankName: string;
  bankBranch: string;
  bankBranchCode: string;
  bankAccountNo: string;
  bankIBAN: string;
  bankAccountTitle: string;

  // Student info show/hide
  showStudentName: boolean;
  showFatherName: boolean;
  showAdmissionNo: boolean;
  showRollNo: boolean;
  showFamilyId: boolean;
  showClass: boolean;
  showSection: boolean;
  showCampus: boolean;

  // Fee table show/hide
  showPreviousBalance: boolean;
  showFineRow: boolean;
  showDiscountRow: boolean;
  showScholarshipRow: boolean;
  showAmountAfterDueDate: boolean;

  // Due date & fine
  validityDays: number;
  graceDays: number;
  fineType: "none" | "daily" | "fixed";
  dailyFineAmount: number;
  fixedFineAmount: number;

  // Notes
  lateFineNote: string;
  txnFeeNote: string;
  cashNote: string;

  // Footer
  showTermsAndConditions: boolean;
  termsText: string;
  showUrduInstructions: boolean;
  urduInstructionsText: string;
  showSignatureArea: boolean;
  showStampArea: boolean;
  showAuthorizedSignatory: boolean;
  authorizedSignatoryName: string;

  // QR Code
  showQRCode: boolean;
  qrCodeContent: "challan_no" | "payment_summary" | "iban";

  // Watermark
  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkOpacity: number;
}

// ─── Sub-types ────────────────────────────────────────────────────────────────

export interface ChallanInvoiceRow {
  feeHeadName: string;
  billingMonth: string;
  amount: number;
  fineAmount?: number;
  concessionAmount?: number;
}

export interface ChallanSubject {
  studentName: string;
  fatherName?: string;
  admissionNo: string;
  rollNo?: string;
  familyId?: string;
  className: string;
  section?: string;
  campus?: string;
  guardianName?: string;
  rows: ChallanInvoiceRow[];
  arrears: number;
  issueDate: string;
  dueDate: string;
  feeBillNo: string;
  issuanceMonth: string;
}

export interface SchoolInfo {
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  logoUrl?: string | null;
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_CHALLAN_SETTINGS: ChallanSettings = {
  challanFormat: 1,

  copies: [
    { enabled: true,  label: "Student Copy"  },
    { enabled: true,  label: "Accounts Copy" },
    { enabled: true,  label: "Cashier Copy"  },
    { enabled: false, label: "Bank Copy"     },
    { enabled: false, label: "Parent Copy"   },
    { enabled: false, label: "Office Copy"   },
  ],
  copiesPerPage: 3,

  paperSize: "A4-landscape",
  printMode: "standard",
  fontSize: "medium",

  schoolNameOverride: "",
  schoolAddressOverride: "",
  schoolWhatsApp: "",
  processorLine: "Fee Management System – EdvixPro",
  transactionNote: "Please deposit this challan at the designated bank branch on or before the due date.",

  contactUAN: "",
  contactEmail: "",
  contactWebsite: "",

  bankName: "",
  bankBranch: "",
  bankBranchCode: "",
  bankAccountNo: "",
  bankIBAN: "",
  bankAccountTitle: "",

  showStudentName: true,
  showFatherName: true,
  showAdmissionNo: true,
  showRollNo: false,
  showFamilyId: false,
  showClass: true,
  showSection: false,
  showCampus: false,

  showPreviousBalance: true,
  showFineRow: true,
  showDiscountRow: true,
  showScholarshipRow: false,
  showAmountAfterDueDate: true,

  validityDays: 30,
  graceDays: 0,
  fineType: "none",
  dailyFineAmount: 10,
  fixedFineAmount: 50,

  lateFineNote: "A late fee will be charged as per the school's fee policy after the due date.",
  txnFeeNote: "Online/card transaction charges may apply as per bank policy.",
  cashNote: "Cash payment is acceptable at the school accounts office only.",

  showTermsAndConditions: false,
  termsText:
    "1. Fee must be paid by the due date.\n2. Late payment will incur additional charges.\n3. This challan is non-transferable.",
  showUrduInstructions: false,
  urduInstructionsText: "مقررہ تاریخ سے پہلے فیس جمع کروائیں۔ دیر سے ادائیگی پر جرمانہ عائد ہوگا۔",
  showSignatureArea: false,
  showStampArea: false,
  showAuthorizedSignatory: false,
  authorizedSignatoryName: "Principal / Accounts Officer",

  showQRCode: false,
  qrCodeContent: "challan_no",

  watermarkEnabled: false,
  watermarkText: "ORIGINAL",
  watermarkOpacity: 8,
};

// ─── Storage helpers ───────────────────────────────────────────────────────────

export function loadChallanSettings(): ChallanSettings {
  try {
    const raw = localStorage.getItem("challan_layout_settings");
    if (raw) {
      const parsed = JSON.parse(raw);
      // Migrate: old copies was an object {student,campus,bank}; new format is an array
      if (parsed.copies && !Array.isArray(parsed.copies)) {
        delete parsed.copies;
      }
      // Migrate: old copyLabels was a separate object; no longer used
      delete parsed.copyLabels;
      return { ...DEFAULT_CHALLAN_SETTINGS, ...parsed };
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_CHALLAN_SETTINGS };
}

export function saveChallanSettings(s: ChallanSettings) {
  localStorage.setItem("challan_layout_settings", JSON.stringify(s));
}
