import { useState, useEffect, useMemo, useRef } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { FaWhatsapp } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { useListStaff, useListSchools } from "@workspace/api-client-react";
import { useTheme } from "@/contexts/theme-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import {
  ClipboardCheck, Plus, Pencil, Trash2, Star, TrendingUp, Users, Award,
  CheckCircle2, Clock, BarChart2, Brain, FileText, ChevronRight, Wand2,
  BookOpen, Target, Medal, X, AlertCircle, LayoutDashboard, Settings,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type CycleType = { id: string; name: string; type: string; startDate: string; endDate: string; status: string; description?: string };
type CriterionType = { id: string; cycleId: string; name: string; category: string; weightage: number; maxScore: number; description?: string };
type AssessmentType = { id: string; cycleId: string; staffId: string; assessorType: string; status: string; overallScore?: number; overallPercent?: number; overallGrade?: string; aiRemarks?: string; notes?: string };
type AnalyticsType = { total: number; completed: number; pending: number; avgScore: number; topScore: number; gradeDistribution: { grade: string; count: number }[]; cycleCount: number };
type CertSettingsType = { certTitle: string; certBody: string; signerName: string; signerDesignation: string; backgroundImageBase64: string | null };

const TABS = [
  { id: "dashboard",   label: "Dashboard",   icon: LayoutDashboard },
  { id: "cycles",      label: "Cycles",      icon: ClipboardCheck },
  { id: "evaluations", label: "Evaluations", icon: Star },
  { id: "analytics",  label: "Analytics",   icon: BarChart2 },
  { id: "certificates",label: "Certificates",icon: Award },
];

const ASSESSOR_TYPES = ["principal", "coordinator", "hod", "peer", "self"] as const;
const CYCLE_TYPES    = ["monthly", "quarterly", "annual"] as const;
const CATEGORIES     = ["teaching", "conduct", "admin", "communication", "development", "general"] as const;
const STATUS_COLORS: Record<string, string> = {
  draft:     "bg-gray-100 text-gray-600",
  active:    "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  archived:  "bg-slate-100 text-slate-500",
  pending:   "bg-amber-100 text-amber-700",
};
const GRADE_COLORS: Record<string, string> = {
  "A+": "bg-emerald-100 text-emerald-700",
  "A":  "bg-green-100 text-green-700",
  "B+": "bg-teal-100 text-teal-700",
  "B":  "bg-blue-100 text-blue-700",
  "C":  "bg-amber-100 text-amber-700",
  "D":  "bg-red-100 text-red-600",
};

function MetricCard({ title, value, sub, icon: Icon, gradient, delay = 0 }: {
  title: string; value: string | number; sub?: string; icon: React.ElementType; gradient: string; delay?: number;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} className={`${gradient} rounded-2xl p-4 text-white shadow-sm`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold opacity-80 uppercase tracking-wide">{title}</span>
        <Icon size={18} className="opacity-70" />
      </div>
      <div className="text-2xl font-black">{value}</div>
      {sub && <div className="text-xs opacity-75 mt-0.5">{sub}</div>}
    </motion.div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function StaffAssessmentsPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("dashboard");

  // Data state
  const [cycles,      setCycles]      = useState<CycleType[]>([]);
  const [criteria,    setCriteria]    = useState<Record<string, CriterionType[]>>({});
  const [assessments, setAssessments] = useState<AssessmentType[]>([]);
  const [analytics,   setAnalytics]   = useState<AnalyticsType | null>(null);
  const [loading,     setLoading]     = useState(true);

  // Dialog state — cycles
  const [cycleDialog, setCycleDialog] = useState<null | { mode: "create" | "edit"; data?: CycleType }>(null);
  const [cycleForm,   setCycleForm]   = useState({ name: "", type: "annual", startDate: "", endDate: "", description: "", status: "draft" });

  // Dialog state — criteria
  const [criteriaDialog,   setCriteriaDialog]   = useState<null | { cycleId: string; data?: CriterionType }>(null);
  const [criterionForm,    setCriterionForm]     = useState({ name: "", category: "general", weightage: 10, maxScore: 10, description: "" });

  // Dialog state — assessments
  const [assessDialog,  setAssessDialog]  = useState(false);
  const [assessForm,    setAssessForm]    = useState({ cycleId: "", staffId: "", assessorType: "principal", notes: "" });

  // Dialog state — scoring
  const [scoreDialog,   setScoreDialog]   = useState<null | { assessment: AssessmentType }>(null);
  const [scoreValues,   setScoreValues]   = useState<Record<string, number>>({});
  const [scoreRemarks,  setScoreRemarks]  = useState<Record<string, string>>({});
  const [savingScores,  setSavingScores]  = useState(false);

  // Dialog state — AI remarks
  const [remarksDialog, setRemarksDialog] = useState<null | { assessment: AssessmentType }>(null);
  const [generatingAI,  setGeneratingAI]  = useState(false);

  // Certificate settings
  const [certSettings,     setCertSettings]     = useState<CertSettingsType>({ certTitle: "Certificate of Excellence", certBody: "This is to proudly certify that", signerName: "", signerDesignation: "Principal", backgroundImageBase64: null });
  const [certSettingsOpen, setCertSettingsOpen] = useState(false);
  const [certForm,         setCertForm]         = useState<CertSettingsType>({ certTitle: "Certificate of Excellence", certBody: "This is to proudly certify that", signerName: "", signerDesignation: "Principal", backgroundImageBase64: null });
  const [savingCertSettings, setSavingCertSettings] = useState(false);
  const certBgInputRef = useRef<HTMLInputElement>(null);
  const [pdfGenerating, setPdfGenerating] = useState<string | null>(null);

  // Staff list (existing hook)
  const { data: allStaff } = useListStaff();

  // School info for certificates — name from API, logo from campus settings (theme)
  const { data: schools = [] } = useListSchools();
  const school = schools[0] ?? { name: "School", logoUrl: null };
  const { logoUrl: campusLogoUrl } = useTheme();

  // ── Fetch helpers ────────────────────────────────────────────────────────────
  const load = async () => {
    setLoading(true);
    try {
      const [c, a, an, cs] = await Promise.all([
        fetch("/api/staff-assessment/cycles",       { credentials: "include" }).then(r => r.json()),
        fetch("/api/staff-assessment/assessments",  { credentials: "include" }).then(r => r.json()),
        fetch("/api/staff-assessment/analytics",    { credentials: "include" }).then(r => r.json()),
        fetch("/api/staff-assessment/cert-settings",{ credentials: "include" }).then(r => r.json()),
      ]);
      setCycles(Array.isArray(c) ? c : []);
      setAssessments(Array.isArray(a) ? a : []);
      setAnalytics(an);
      if (cs?.certTitle) { setCertSettings(cs); setCertForm(cs); }
    } catch { /* ignore */ }
    setLoading(false);
  };

  const saveCertSettings = async () => {
    setSavingCertSettings(true);
    try {
      const response = await fetch("/api/staff-assessment/cert-settings", {
        method: "PUT", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(certForm),
      });
      const text = await response.text();
      if (!response.ok) {
        toast({ title: `Save failed (${response.status})`, description: text.slice(0, 120), variant: "destructive" });
        setSavingCertSettings(false);
        return;
      }
      const res = text ? JSON.parse(text) : {};
      const merged = {
        certTitle:             res.certTitle             ?? certForm.certTitle,
        certBody:              res.certBody              ?? certForm.certBody,
        signerName:            res.signerName            ?? certForm.signerName,
        signerDesignation:     res.signerDesignation     ?? certForm.signerDesignation,
        backgroundImageBase64: "backgroundImageBase64" in res ? res.backgroundImageBase64 : certForm.backgroundImageBase64,
      };
      setCertSettings(merged);
      setCertForm(merged);
      setCertSettingsOpen(false);
      toast({ title: "Certificate settings saved" });
    } catch (err) {
      toast({ title: "Save failed", description: String(err), variant: "destructive" });
    }
    setSavingCertSettings(false);
  };

  const handleWhatsAppCertificate = async (a: AssessmentType) => {
    setPdfGenerating(a.id);
    try {
      const staffMember = (allStaff ?? []).find(s => s.id === a.staffId);
      const phone = (staffMember as any)?.whatsappNumber || (staffMember as any)?.mobileNumber;

      // Fetch scores (same logic as print)
      let scoreRows: { name: string; score: number; maxScore: number; weightage: number }[] = [];
      try {
        const [detail, clist] = await Promise.all([
          fetch(`/api/staff-assessment/assessments/${a.id}`, { credentials: "include" }).then(r => r.json()),
          fetch(`/api/staff-assessment/cycles/${a.cycleId}/criteria`, { credentials: "include" }).then(r => r.json()),
        ]);
        if (Array.isArray(clist) && detail?.scores) {
          scoreRows = clist.map((c: CriterionType) => {
            const sc = detail.scores.find((x: { criterionId: string; score: number }) => x.criterionId === c.id);
            return { name: c.name, score: sc?.score ?? 0, maxScore: c.maxScore, weightage: c.weightage };
          });
        }
      } catch { /* proceed without scores */ }

      // Build same HTML as print ─────────────────────────────────────────────
      const logoHtml = campusLogoUrl
        ? `<img src="${campusLogoUrl}" alt="${school.name}" style="max-height:80px;max-width:180px;object-fit:contain;display:block;margin:0 auto 6px;" crossorigin="anonymous" />`
        : `<div style="font-size:36px;line-height:1;margin-bottom:6px;">🏆</div>`;

      const scoreCardHtml = scoreRows.length > 0 ? `
        <div style="margin-top:20px;background:#fffbeb;border:1.5px solid #fde68a;border-radius:10px;overflow:hidden;">
          <div style="background:linear-gradient(90deg,#f59e0b,#d97706);padding:7px 16px;text-align:left;">
            <span style="font-family:'Inter',sans-serif;font-size:10px;font-weight:700;color:#fff;text-transform:uppercase;letter-spacing:2px;">Score Card</span>
          </div>
          <table style="width:100%;border-collapse:collapse;font-family:'Inter',sans-serif;">
            <thead><tr style="border-bottom:1px solid #fde68a;">
              <th style="padding:6px 12px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:left;">Criteria</th>
              <th style="padding:6px 8px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:center;white-space:nowrap;">Score</th>
              <th style="padding:6px 8px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:center;">Wt.</th>
              <th style="padding:6px 12px 6px 8px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:left;">Performance</th>
            </tr></thead>
            <tbody>${scoreRows.map((r, i) => {
              const pct = Math.round((r.score / r.maxScore) * 100);
              const barColor = pct >= 90 ? '#10b981' : pct >= 75 ? '#3b82f6' : pct >= 60 ? '#f59e0b' : '#ef4444';
              return `<tr style="border-bottom:1px solid #fef3c7;background:${i % 2 === 0 ? '#fff' : '#fffbeb'};">
                <td style="padding:6px 12px;font-size:10px;color:#1c1917;font-weight:500;">${r.name}</td>
                <td style="padding:6px 8px;font-size:10px;color:#1c1917;text-align:center;font-weight:700;">${r.score}<span style="font-size:8px;color:#78716c;font-weight:400;">/${r.maxScore}</span></td>
                <td style="padding:6px 8px;font-size:10px;color:#78716c;text-align:center;">${r.weightage}%</td>
                <td style="padding:6px 12px 6px 8px;"><div style="display:flex;align-items:center;gap:6px;">
                  <div style="flex:1;height:7px;background:#e5e7eb;border-radius:4px;overflow:hidden;">
                    <div style="height:100%;width:${pct}%;background:${barColor};border-radius:4px;"></div>
                  </div>
                  <span style="font-size:9px;font-weight:700;color:${barColor};min-width:28px;">${pct}%</span>
                </div></td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>` : '';

      const hasBg = !!certSettings.backgroundImageBase64;
      const bgStyle = hasBg
        ? `background-image:url('${certSettings.backgroundImageBase64}');background-size:cover;background-position:center;background-repeat:no-repeat;`
        : "background:#fff;";
      const borderHtml = hasBg ? "" : `<div class="border-outer"></div><div class="border-inner"></div>`;
      const signerHtml = (certSettings.signerName || certSettings.signerDesignation)
        ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;padding:0 6mm;">
            <div style="text-align:center;">
              <div style="width:50mm;border-top:1.5px solid ${hasBg ? '#555' : '#fcd34d'};margin-bottom:4px;"></div>
              <div style="font-size:9pt;font-weight:700;color:${hasBg ? '#222' : '#1c1917'};">${certSettings.signerName || school.name}</div>
              <div style="font-size:8pt;color:${hasBg ? '#444' : '#92400e'};">${certSettings.signerDesignation || "Principal"}</div>
            </div>
            <div style="text-align:right;font-size:8pt;color:${hasBg ? '#555' : '#a8a29e'};">${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"})}</div>
          </div>`
        : `<div style="text-align:center;font-size:8pt;color:${hasBg ? '#555' : '#a8a29e'};">Issued by <strong>${school.name}</strong> &nbsp;·&nbsp; ${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"})}</div>`;

      const textColor = hasBg ? "#1a1a1a" : "#1c1917";
      const subColor  = hasBg ? "#333" : "#78716c";
      const accentCol = hasBg ? "#1a1a1a" : "#d97706";
      const boxBg     = hasBg ? "rgba(255,255,255,0.85)" : "#fffbeb";
      const boxBorder = hasBg ? "rgba(0,0,0,0.15)" : "#fcd34d";
      const badgeBg   = hasBg ? "rgba(0,0,0,0.75)" : "linear-gradient(90deg,#f59e0b,#d97706)";
      const dividerCol   = hasBg ? "rgba(0,0,0,0.2)" : "#fde68a";
      const footerBorder = hasBg ? "rgba(0,0,0,0.15)" : "#fde68a";

      const fullHtml = `<!DOCTYPE html><html><head><title>Certificate</title>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@400;500;600;700&display=swap">
        <style>
          *{box-sizing:border-box;margin:0;padding:0}
          html,body{width:794px;background:#fff;font-family:'Inter',sans-serif;}
          body{display:flex;align-items:flex-start;justify-content:center;padding:0}
          .page{width:794px;min-height:1123px;padding:53px 60px 45px;display:flex;flex-direction:column;position:relative;${bgStyle}}
          .border-outer{position:absolute;inset:30px;border:2px solid #fcd34d;pointer-events:none}
          .border-inner{position:absolute;inset:41px;border:1px dashed #fde68a;pointer-events:none}
          .header{text-align:center;margin-bottom:38px}
          .school-name{font-family:'Playfair Display',serif;font-size:19px;font-weight:900;color:${hasBg ? '#111' : '#92400e'};text-transform:uppercase;letter-spacing:2.5px;margin-top:11px}
          .divider{border:none;border-top:1.5px solid ${dividerCol};width:55%;margin:19px auto}
          .badge{display:inline-block;background:${badgeBg};color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:3px;padding:4px 18px;border-radius:20px;margin-bottom:19px}
          .certify{font-size:13px;color:${subColor}}
          .staff-name{font-family:'Playfair Display',serif;font-size:35px;font-weight:900;color:${textColor};margin:15px 0 4px;line-height:1.1}
          .for-text{font-size:12px;color:${subColor};margin-bottom:8px}
          .cycle{font-size:17px;font-weight:700;color:${textColor};margin-bottom:19px}
          .grade-row{display:flex;align-items:center;justify-content:center;gap:23px;margin:0 auto 15px}
          .grade-box{background:${boxBg};border:2px solid ${boxBorder};border-radius:10px;padding:8px 20px;text-align:center}
          .grade-val{font-family:'Playfair Display',serif;font-size:48px;font-weight:900;color:${accentCol};line-height:1}
          .grade-lbl{font-size:9px;color:${hasBg ? '#444' : '#92400e'};font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:2px}
          .score-box{background:${boxBg};border:2px solid ${boxBorder};border-radius:10px;padding:8px 20px;text-align:center}
          .score-val{font-size:37px;font-weight:900;color:${hasBg ? '#222' : '#92400e'};line-height:1}
          .score-lbl{font-size:9px;color:${hasBg ? '#444' : '#92400e'};font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:2px}
          .spacer{flex:1}
          .footer{padding-top:15px;border-top:1px solid ${footerBorder};margin-top:23px}
        </style>
      </head><body>
        <div class="page">
          ${borderHtml}
          <div class="header">${logoHtml}<div class="school-name">${school.name}</div></div>
          <div style="text-align:center;">
            <div class="badge">${certSettings.certTitle}</div>
            <hr class="divider"/>
            <p class="certify">${certSettings.certBody}</p>
            <div class="staff-name">${staffName(a.staffId)}</div>
            <p class="for-text">has demonstrated outstanding performance in</p>
            <div class="cycle">${cycleName(a.cycleId)}</div>
            <div class="grade-row">
              <div class="grade-box"><div class="grade-val">${a.overallGrade}</div><div class="grade-lbl">Grade</div></div>
              <div class="score-box"><div class="score-val">${a.overallPercent?.toFixed(1)}%</div><div class="score-lbl">Overall Score</div></div>
            </div>
            <hr class="divider"/>
          </div>
          ${scoreCardHtml}
          <div class="footer" style="margin-top:68px;">${signerHtml}</div>
          <div class="spacer"></div>
        </div>
      </body></html>`;

      // Render in hidden iframe ────────────────────────────────────────────────
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;top:0;left:-9999px;width:794px;height:1200px;border:none;z-index:-1;opacity:0;";
      await new Promise<void>((resolve) => {
        iframe.onload = () => resolve();
        document.body.appendChild(iframe);
        iframe.srcdoc = fullHtml;
      });

      // Wait for Google Fonts inside the iframe
      try { await (iframe.contentDocument as any).fonts?.ready; } catch { /* ignore */ }
      await new Promise(r => setTimeout(r, 1500));

      const pageEl = iframe.contentDocument!.querySelector(".page") as HTMLElement;
      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: "#ffffff",
        width: 794,
        height: pageEl.scrollHeight,
        windowWidth: 794,
        windowHeight: pageEl.scrollHeight,
      });

      // A4 PDF — fit canvas to page ──────────────────────────────────────────
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      const canvasAspect = canvas.height / canvas.width;
      const imgH = pdfW * canvasAspect;
      if (imgH <= pdfH) {
        pdf.addImage(imgData, "JPEG", 0, 0, pdfW, imgH);
      } else {
        pdf.addImage(imgData, "JPEG", 0, 0, pdfW, pdfH);
      }
      const fileName = `Certificate_${staffName(a.staffId).replace(/\s+/g, "_")}.pdf`;
      pdf.save(fileName);

      document.body.removeChild(iframe);

      // Open WhatsApp ──────────────────────────────────────────────────────────
      const cleanPhone = phone?.replace(/[^0-9+]/g, "") ?? "";
      const msg = encodeURIComponent(
        `Dear ${staffName(a.staffId)}, your Performance Certificate for "${cycleName(a.cycleId)}" has been downloaded. Congratulations on your outstanding performance! 🏆`
      );
      window.open(cleanPhone ? `https://wa.me/${cleanPhone}?text=${msg}` : `https://wa.me/?text=${msg}`, "_blank");

    } catch (err) {
      toast({ title: "Could not generate PDF", description: String(err), variant: "destructive" });
    } finally {
      setPdfGenerating(null);
    }
  };

  useEffect(() => { load(); }, []);

  const loadCriteria = async (cycleId: string) => {
    if (criteria[cycleId]) return;
    const rows = await fetch(`/api/staff-assessment/cycles/${cycleId}/criteria`, { credentials: "include" }).then(r => r.json()).catch(() => []);
    setCriteria(prev => ({ ...prev, [cycleId]: Array.isArray(rows) ? rows : [] }));
  };

  // ── Cycle CRUD ───────────────────────────────────────────────────────────────
  const saveCycle = async () => {
    const method = cycleDialog?.mode === "edit" ? "PUT" : "POST";
    const url    = cycleDialog?.mode === "edit" ? `/api/staff-assessment/cycles/${cycleDialog.data!.id}` : "/api/staff-assessment/cycles";
    const res    = await fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cycleForm) }).then(r => r.json());
    if (res.id) {
      await load();
      setCycleDialog(null);
      toast({ title: cycleDialog?.mode === "edit" ? "Cycle updated" : "Cycle created" });
    }
  };

  const deleteCycle = async (id: string) => {
    await fetch(`/api/staff-assessment/cycles/${id}`, { method: "DELETE", credentials: "include" });
    await load();
    toast({ title: "Cycle deleted", variant: "destructive" });
  };

  // ── Criterion CRUD ───────────────────────────────────────────────────────────
  const saveCriterion = async () => {
    if (!criteriaDialog) return;
    const isEdit = !!criteriaDialog.data;
    const url    = isEdit ? `/api/staff-assessment/criteria/${criteriaDialog.data!.id}` : `/api/staff-assessment/cycles/${criteriaDialog.cycleId}/criteria`;
    const res    = await fetch(url, { method: isEdit ? "PUT" : "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(criterionForm) }).then(r => r.json());
    if (res.id) {
      setCriteria(prev => {
        const list = prev[criteriaDialog.cycleId] ?? [];
        return { ...prev, [criteriaDialog.cycleId]: isEdit ? list.map(c => c.id === res.id ? res : c) : [...list, res] };
      });
      setCriteriaDialog(null);
      toast({ title: isEdit ? "Criterion updated" : "Criterion added" });
    }
  };

  const deleteCriterion = async (cycleId: string, id: string) => {
    await fetch(`/api/staff-assessment/criteria/${id}`, { method: "DELETE", credentials: "include" });
    setCriteria(prev => ({ ...prev, [cycleId]: (prev[cycleId] ?? []).filter(c => c.id !== id) }));
    toast({ title: "Criterion removed", variant: "destructive" });
  };

  // ── Assessment CRUD ──────────────────────────────────────────────────────────
  const createAssessment = async () => {
    const res = await fetch("/api/staff-assessment/assessments", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(assessForm) }).then(r => r.json());
    if (res.id) {
      setAssessments(prev => [res, ...prev]);
      setAssessDialog(false);
      toast({ title: "Assessment created" });
      await load();
    }
  };

  const deleteAssessment = async (id: string) => {
    await fetch(`/api/staff-assessment/assessments/${id}`, { method: "DELETE", credentials: "include" });
    setAssessments(prev => prev.filter(a => a.id !== id));
    toast({ title: "Assessment deleted", variant: "destructive" });
    await load();
  };

  // ── Score saving ─────────────────────────────────────────────────────────────
  const openScoreDialog = async (assessment: AssessmentType) => {
    setScoreDialog({ assessment });
    await loadCriteria(assessment.cycleId);
    const detail = await fetch(`/api/staff-assessment/assessments/${assessment.id}`, { credentials: "include" }).then(r => r.json()).catch(() => null);
    if (detail?.scores) {
      const sv: Record<string, number> = {};
      const sr: Record<string, string> = {};
      for (const s of detail.scores) { sv[s.criterionId] = s.score; sr[s.criterionId] = s.remarks ?? ""; }
      setScoreValues(sv);
      setScoreRemarks(sr);
    } else {
      setScoreValues({});
      setScoreRemarks({});
    }
  };

  const saveScores = async () => {
    if (!scoreDialog) return;
    setSavingScores(true);
    const clist = criteria[scoreDialog.assessment.cycleId] ?? [];
    const scores = clist.map(c => ({ criterionId: c.id, score: scoreValues[c.id] ?? 0, remarks: scoreRemarks[c.id] ?? "" }));
    const res = await fetch(`/api/staff-assessment/assessments/${scoreDialog.assessment.id}/scores`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scores }),
    }).then(r => r.json());
    setSavingScores(false);
    if (res.id) {
      setAssessments(prev => prev.map(a => a.id === res.id ? res : a));
      setScoreDialog(null);
      toast({ title: "Scores saved successfully" });
      await load();
    }
  };

  // ── AI Remarks ───────────────────────────────────────────────────────────────
  const generateAI = async (assessment: AssessmentType) => {
    setRemarksDialog({ assessment });
    if (assessment.aiRemarks) return;
    setGeneratingAI(true);
    const res = await fetch(`/api/staff-assessment/assessments/${assessment.id}/ai-remarks`, { method: "POST", credentials: "include" }).then(r => r.json()).catch(() => null);
    if (res?.remarks) {
      setAssessments(prev => prev.map(a => a.id === assessment.id ? { ...a, aiRemarks: res.remarks } : a));
      setRemarksDialog({ assessment: { ...assessment, aiRemarks: res.remarks } });
    }
    setGeneratingAI(false);
  };

  // ── Staff name helper ────────────────────────────────────────────────────────
  const staffName = (staffId: string) => {
    const s = (allStaff ?? []).find(x => x.id === staffId);
    return s ? `${s.firstName} ${s.lastName}` : "—";
  };
  const cycleName = (cycleId: string) => cycles.find(c => c.id === cycleId)?.name ?? "—";

  // ── Total weightage helper ───────────────────────────────────────────────────
  const totalWeightage = (cycleId: string) => (criteria[cycleId] ?? []).reduce((s, c) => s + c.weightage, 0);

  // ─── Tabs ─────────────────────────────────────────────────────────────────────
  const tabs = (
    <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 flex-wrap">
      {TABS.map(t => (
        <button key={t.id} onClick={() => setActiveTab(t.id)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === t.id ? "bg-white shadow-sm text-indigo-700" : "text-slate-500 hover:text-slate-700"}`}>
          <t.icon size={13} />{t.label}
        </button>
      ))}
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // DASHBOARD TAB
  // ═══════════════════════════════════════════════════════════════════════════════
  const DashboardTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Total Cycles"    value={analytics?.cycleCount ?? 0}                   sub="All assessment cycles"        icon={ClipboardCheck} gradient="bg-gradient-to-br from-indigo-600 to-indigo-500" delay={0}    />
        <MetricCard title="Completed"       value={analytics?.completed ?? 0}                    sub={`of ${analytics?.total ?? 0} total`} icon={CheckCircle2}   gradient="bg-gradient-to-br from-emerald-600 to-emerald-500" delay={0.05} />
        <MetricCard title="Avg. Score"      value={analytics ? `${analytics.avgScore.toFixed(1)}%` : "—"} sub="Weighted performance"   icon={TrendingUp}     gradient="bg-gradient-to-br from-blue-600 to-blue-500"     delay={0.1}  />
        <MetricCard title="Pending"         value={analytics?.pending ?? 0}                      sub="Awaiting evaluation"          icon={Clock}          gradient="bg-gradient-to-br from-amber-500 to-amber-600"    delay={0.15} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Grade distribution */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2"><BarChart2 size={15} className="text-indigo-600" /> Grade Distribution</h3>
          {analytics?.gradeDistribution ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={analytics.gradeDistribution} barSize={32}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="grade" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {analytics.gradeDistribution.map((d, i) => (
                    <Cell key={i} fill={d.grade === "A+" ? "#10b981" : d.grade === "A" ? "#22c55e" : d.grade === "B+" ? "#14b8a6" : d.grade === "B" ? "#3b82f6" : d.grade === "C" ? "#f59e0b" : "#ef4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="h-[180px] flex items-center justify-center text-sm text-slate-400">No data yet</div>}
        </div>

        {/* Recent assessments */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2"><Star size={15} className="text-indigo-600" /> Recent Evaluations</h3>
          {assessments.length === 0
            ? <div className="flex flex-col items-center justify-center py-10 text-slate-400"><Star size={28} className="opacity-30 mb-2" /><p className="text-xs">No evaluations yet</p></div>
            : <div className="space-y-2">{assessments.slice(0, 6).map(a => (
                <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                  <div>
                    <p className="text-xs font-semibold text-slate-700">{staffName(a.staffId)}</p>
                    <p className="text-[11px] text-slate-400">{cycleName(a.cycleId)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.overallGrade && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${GRADE_COLORS[a.overallGrade] ?? "bg-slate-100 text-slate-500"}`}>{a.overallGrade}</span>}
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLORS[a.status] ?? ""}`}>{a.status.toUpperCase()}</span>
                  </div>
                </div>
              ))}</div>
          }
        </div>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // CYCLES TAB
  // ═══════════════════════════════════════════════════════════════════════════════
  const [openCycleId, setOpenCycleId] = useState<string | null>(null);

  const CyclesTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-800">Assessment Cycles</h3>
          <p className="text-xs text-slate-400 mt-0.5">Define cycles and their evaluation criteria</p>
        </div>
        <Button onClick={() => { setCycleForm({ name: "", type: "annual", startDate: "", endDate: "", description: "", status: "draft" }); setCycleDialog({ mode: "create" }); }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 h-8 text-xs"><Plus size={13} /> New Cycle</Button>
      </div>

      {loading ? [1,2].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />) : cycles.length === 0
        ? <div className="flex flex-col items-center justify-center py-20 text-slate-400"><ClipboardCheck size={40} className="opacity-20 mb-3" /><p className="text-sm font-medium">No cycles yet</p><p className="text-xs">Create your first assessment cycle</p></div>
        : cycles.map(cycle => (
          <div key={cycle.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center"><ClipboardCheck size={16} className="text-indigo-600" /></div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{cycle.name}</p>
                  <p className="text-xs text-slate-400">{cycle.type.charAt(0).toUpperCase() + cycle.type.slice(1)} · {cycle.startDate} → {cycle.endDate}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLORS[cycle.status] ?? ""}`}>{cycle.status.toUpperCase()}</span>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { loadCriteria(cycle.id); setOpenCycleId(openCycleId === cycle.id ? null : cycle.id); }}><ChevronRight size={14} className={`transition-transform ${openCycleId === cycle.id ? "rotate-90" : ""}`} /></Button>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-indigo-600" onClick={() => { setCycleForm({ name: cycle.name, type: cycle.type, startDate: cycle.startDate, endDate: cycle.endDate, description: cycle.description ?? "", status: cycle.status }); setCycleDialog({ mode: "edit", data: cycle }); }}><Pencil size={13} /></Button>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500 hover:text-red-600" onClick={() => deleteCycle(cycle.id)}><Trash2 size={13} /></Button>
              </div>
            </div>

            <AnimatePresence>
              {openCycleId === cycle.id && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-slate-100">
                  <div className="p-4 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-600">Evaluation Criteria <span className="text-slate-400 font-normal">— Total weightage: {totalWeightage(cycle.id)}%</span></p>
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1 border-indigo-200 text-indigo-700" onClick={() => { setCriterionForm({ name: "", category: "general", weightage: 10, maxScore: 10, description: "" }); setCriteriaDialog({ cycleId: cycle.id }); }}>
                        <Plus size={12} /> Add Criterion
                      </Button>
                    </div>
                    {(criteria[cycle.id] ?? []).length === 0
                      ? <p className="text-xs text-slate-400 py-2 text-center">No criteria yet — add some to define what's evaluated</p>
                      : <div className="space-y-1.5">{(criteria[cycle.id] ?? []).map(c => (
                          <div key={c.id} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-slate-100">
                            <div className="flex items-center gap-2">
                              <Target size={12} className="text-indigo-400" />
                              <span className="text-xs font-medium text-slate-700">{c.name}</span>
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">{c.category}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-[11px] text-slate-500">Max: <strong>{c.maxScore}</strong> · Weight: <strong>{c.weightage}%</strong></span>
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-indigo-500" onClick={() => { setCriterionForm({ name: c.name, category: c.category, weightage: c.weightage, maxScore: c.maxScore, description: c.description ?? "" }); setCriteriaDialog({ cycleId: cycle.id, data: c }); }}><Pencil size={11} /></Button>
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-red-400" onClick={() => deleteCriterion(cycle.id, c.id)}><Trash2 size={11} /></Button>
                            </div>
                          </div>
                        ))}</div>
                    }
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))
      }
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // EVALUATIONS TAB
  // ═══════════════════════════════════════════════════════════════════════════════
  const [evalFilter, setEvalFilter] = useState<"all" | "pending" | "completed">("all");

  const filteredAssessments = useMemo(() =>
    assessments.filter(a => evalFilter === "all" ? true : a.status === evalFilter),
    [assessments, evalFilter]
  );

  const EvaluationsTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-800">Staff Evaluations</h3>
          <p className="text-xs text-slate-400 mt-0.5">Create and manage staff performance assessments</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 rounded-lg p-0.5 text-xs gap-0.5">
            {(["all","pending","completed"] as const).map(f => (
              <button key={f} onClick={() => setEvalFilter(f)} className={`px-3 py-1 rounded-md font-medium transition-colors ${evalFilter === f ? "bg-white shadow-sm text-indigo-700" : "text-slate-500"}`}>{f.charAt(0).toUpperCase() + f.slice(1)}</button>
            ))}
          </div>
          <Button onClick={() => { setAssessForm({ cycleId: "", staffId: "", assessorType: "principal", notes: "" }); setAssessDialog(true); }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 h-8 text-xs"><Plus size={13} /> New Evaluation</Button>
        </div>
      </div>

      {loading ? [1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-2xl" />) : filteredAssessments.length === 0
        ? <div className="flex flex-col items-center justify-center py-20 text-slate-400"><Star size={40} className="opacity-20 mb-3" /><p className="text-sm font-medium">No evaluations found</p></div>
        : <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="bg-slate-50 border-b border-slate-100">
                {["Staff Member","Cycle","Assessor","Score","Grade","Status",""].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[11px] font-bold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {filteredAssessments.map((a, i) => (
                  <tr key={a.id} className={i % 2 === 0 ? "bg-white" : "bg-slate-50/30"}>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{staffName(a.staffId)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{cycleName(a.cycleId)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 capitalize">{a.assessorType}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600">{a.overallPercent != null ? `${a.overallPercent.toFixed(1)}%` : "—"}</td>
                    <td className="px-4 py-3">{a.overallGrade ? <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${GRADE_COLORS[a.overallGrade] ?? ""}`}>{a.overallGrade}</span> : <span className="text-slate-400 text-xs">—</span>}</td>
                    <td className="px-4 py-3"><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLORS[a.status] ?? ""}`}>{a.status.toUpperCase()}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-indigo-600 gap-1" onClick={() => openScoreDialog(a)}><Star size={11} /> Score</Button>
                        {a.status === "completed" && <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-violet-600 gap-1" onClick={() => generateAI(a)}><Wand2 size={11} /> AI</Button>}
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-400" onClick={() => deleteAssessment(a.id)}><Trash2 size={11} /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      }
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // ANALYTICS TAB
  // ═══════════════════════════════════════════════════════════════════════════════
  const analyticsData = useMemo(() => {
    const completed = assessments.filter(a => a.status === "completed" && a.overallPercent != null);
    return completed.map(a => ({
      name: staffName(a.staffId).split(" ")[0],
      score: parseFloat((a.overallPercent ?? 0).toFixed(1)),
      grade: a.overallGrade ?? "",
    })).sort((a, b) => b.score - a.score).slice(0, 12);
  }, [assessments, allStaff]);

  const AnalyticsTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Assessed"       value={analytics?.total ?? 0}                              sub="Total evaluations"     icon={Users}          gradient="bg-gradient-to-br from-indigo-600 to-indigo-500" />
        <MetricCard title="Avg. Score"     value={analytics ? `${analytics.avgScore.toFixed(1)}%` : "—"} sub="Overall average"     icon={TrendingUp}     gradient="bg-gradient-to-br from-blue-600 to-blue-500" />
        <MetricCard title="Top Score"      value={analytics ? `${analytics.topScore.toFixed(1)}%` : "—"} sub="Highest performance"  icon={Medal}          gradient="bg-gradient-to-br from-emerald-600 to-emerald-500" />
        <MetricCard title="Completion"     value={analytics && analytics.total > 0 ? `${Math.round((analytics.completed / analytics.total) * 100)}%` : "—"} sub="Completion rate" icon={CheckCircle2} gradient="bg-gradient-to-br from-teal-600 to-teal-500" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-800 mb-5 flex items-center gap-2"><BarChart2 size={15} className="text-indigo-600" /> Staff Performance Scores (Top Performers)</h3>
        {analyticsData.length === 0
          ? <div className="flex flex-col items-center justify-center h-48 text-slate-400"><BarChart2 size={32} className="opacity-20 mb-2" /><p className="text-sm">Complete evaluations to see analytics</p></div>
          : <ResponsiveContainer width="100%" height={280}>
              <BarChart data={analyticsData} barSize={30}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip formatter={(v: number) => [`${v}%`, "Score"]} />
                <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                  {analyticsData.map((d, i) => (
                    <Cell key={i} fill={d.score >= 90 ? "#10b981" : d.score >= 75 ? "#3b82f6" : d.score >= 60 ? "#f59e0b" : "#ef4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
        }
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2"><Award size={15} className="text-indigo-600" /> Top Performers</h3>
        {analyticsData.length === 0
          ? <p className="text-sm text-slate-400 text-center py-6">No completed evaluations yet</p>
          : <div className="space-y-2">{analyticsData.slice(0, 5).map((d, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-white ${i === 0 ? "bg-amber-400" : i === 1 ? "bg-slate-400" : i === 2 ? "bg-amber-600" : "bg-slate-200 text-slate-500"}`}>{i+1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-700 truncate">{d.name}</span>
                    <span className="text-xs font-bold text-indigo-600 ml-2">{d.score}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-400 transition-all" style={{ width: `${d.score}%` }} />
                  </div>
                </div>
                {d.grade && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${GRADE_COLORS[d.grade] ?? ""}`}>{d.grade}</span>}
              </div>
            ))}</div>
        }
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // CERTIFICATES TAB
  // ═══════════════════════════════════════════════════════════════════════════════
  const topPerformers = useMemo(() =>
    assessments.filter(a => a.status === "completed" && (a.overallGrade === "A+" || a.overallGrade === "A"))
      .sort((a, b) => (b.overallPercent ?? 0) - (a.overallPercent ?? 0)),
    [assessments]
  );

  const CertificatesTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-800">Certificates & Recognition</h3>
          <p className="text-xs text-slate-400 mt-0.5">Generate appreciation certificates for top performers (Grade A or A+)</p>
        </div>
        <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 border-amber-200 text-amber-700 hover:bg-amber-50" onClick={() => { setCertForm(certSettings); setCertSettingsOpen(true); }}>
          <Settings size={13} /> Manage Certificate
        </Button>
      </div>
      {topPerformers.length === 0
        ? <div className="flex flex-col items-center justify-center py-24 text-slate-400"><Award size={44} className="opacity-20 mb-3" /><p className="text-sm font-medium">No top performers yet</p><p className="text-xs">Staff with Grade A or A+ will appear here</p></div>
        : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {topPerformers.map(a => (
              <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-br from-amber-400 to-yellow-500 p-4 text-white text-center">
                  <Award size={28} className="mx-auto mb-1 opacity-90" />
                  <p className="text-xs font-black uppercase tracking-widest opacity-80">Certificate of Excellence</p>
                </div>
                <div className="p-4 text-center space-y-2">
                  <p className="text-sm font-black text-slate-800">{staffName(a.staffId)}</p>
                  <p className="text-xs text-slate-500">{cycleName(a.cycleId)}</p>
                  <div className="flex items-center justify-center gap-2 mt-1">
                    <span className={`text-sm font-black px-3 py-1 rounded-full ${GRADE_COLORS[a.overallGrade ?? ""] ?? ""}`}>{a.overallGrade}</span>
                    <span className="text-xs text-slate-500">{a.overallPercent?.toFixed(1)}%</span>
                  </div>
                  <div className="flex gap-1.5 mt-2">
                  <Button size="sm" className="flex-1 h-8 text-xs bg-amber-500 hover:bg-amber-600 text-white gap-1" onClick={async () => {
                    const win = window.open("", "_blank");
                    if (!win) return;

                    // Fetch individual scores + criteria for the score card
                    let scoreRows: { name: string; score: number; maxScore: number; weightage: number }[] = [];
                    try {
                      const [detail, clist] = await Promise.all([
                        fetch(`/api/staff-assessment/assessments/${a.id}`, { credentials: "include" }).then(r => r.json()),
                        fetch(`/api/staff-assessment/cycles/${a.cycleId}/criteria`, { credentials: "include" }).then(r => r.json()),
                      ]);
                      if (Array.isArray(clist) && detail?.scores) {
                        scoreRows = clist.map((c: CriterionType) => {
                          const s = detail.scores.find((sc: { criterionId: string; score: number }) => sc.criterionId === c.id);
                          return { name: c.name, score: s?.score ?? 0, maxScore: c.maxScore, weightage: c.weightage };
                        });
                      }
                    } catch { /* render without score card if fetch fails */ }

                    const logoHtml = campusLogoUrl
                      ? `<img src="${campusLogoUrl}" alt="${school.name}" style="max-height:80px;max-width:180px;object-fit:contain;display:block;margin:0 auto 6px;" />`
                      : `<div style="font-size:36px;line-height:1;margin-bottom:6px;">🏆</div>`;

                    const scoreCardHtml = scoreRows.length > 0 ? `
                      <div style="margin-top:20px;background:#fffbeb;border:1.5px solid #fde68a;border-radius:10px;overflow:hidden;">
                        <div style="background:linear-gradient(90deg,#f59e0b,#d97706);padding:7px 16px;text-align:left;">
                          <span style="font-family:'Inter',sans-serif;font-size:10px;font-weight:700;color:#fff;text-transform:uppercase;letter-spacing:2px;">Score Card</span>
                        </div>
                        <table style="width:100%;border-collapse:collapse;font-family:'Inter',sans-serif;">
                          <thead>
                            <tr style="border-bottom:1px solid #fde68a;">
                              <th style="padding:6px 12px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:left;">Criteria</th>
                              <th style="padding:6px 8px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:center;white-space:nowrap;">Score</th>
                              <th style="padding:6px 8px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:center;">Wt.</th>
                              <th style="padding:6px 12px 6px 8px;font-size:9px;font-weight:700;color:#92400e;text-transform:uppercase;letter-spacing:1px;text-align:left;">Performance</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${scoreRows.map((r, i) => {
                              const pct = Math.round((r.score / r.maxScore) * 100);
                              const barColor = pct >= 90 ? '#10b981' : pct >= 75 ? '#3b82f6' : pct >= 60 ? '#f59e0b' : '#ef4444';
                              return `<tr style="border-bottom:1px solid #fef3c7;background:${i % 2 === 0 ? '#fff' : '#fffbeb'};">
                                <td style="padding:6px 12px;font-size:10px;color:#1c1917;font-weight:500;">${r.name}</td>
                                <td style="padding:6px 8px;font-size:10px;color:#1c1917;text-align:center;font-weight:700;">${r.score}<span style="font-size:8px;color:#78716c;font-weight:400;">/${r.maxScore}</span></td>
                                <td style="padding:6px 8px;font-size:10px;color:#78716c;text-align:center;">${r.weightage}%</td>
                                <td style="padding:6px 12px 6px 8px;">
                                  <div style="display:flex;align-items:center;gap:6px;">
                                    <div style="flex:1;height:7px;background:#e5e7eb;border-radius:4px;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
                                      <div style="height:100%;width:${pct}%;background:${barColor};border-radius:4px;-webkit-print-color-adjust:exact;print-color-adjust:exact;"></div>
                                    </div>
                                    <span style="font-size:9px;font-weight:700;color:${barColor};min-width:28px;">${pct}%</span>
                                  </div>
                                </td>
                              </tr>`;
                            }).join('')}
                          </tbody>
                        </table>
                      </div>` : '';

                    const hasBg = !!certSettings.backgroundImageBase64;
                    const bgStyle = hasBg
                      ? `background-image:url('${certSettings.backgroundImageBase64}');background-size:cover;background-position:center;background-repeat:no-repeat;`
                      : "background:#fff;";
                    const borderHtml = hasBg ? "" : `<div class="border-outer"></div><div class="border-inner"></div>`;
                    const signerHtml = (certSettings.signerName || certSettings.signerDesignation)
                      ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;padding:0 6mm;">
                          <div style="text-align:center;">
                            <div style="width:50mm;border-top:1.5px solid ${hasBg ? '#555' : '#fcd34d'};margin-bottom:4px;"></div>
                            <div style="font-size:9pt;font-weight:700;color:${hasBg ? '#222' : '#1c1917'};">${certSettings.signerName || school.name}</div>
                            <div style="font-size:8pt;color:${hasBg ? '#444' : '#92400e'};">${certSettings.signerDesignation || "Principal"}</div>
                          </div>
                          <div style="text-align:right;font-size:8pt;color:${hasBg ? '#555' : '#a8a29e'};">
                            ${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"})}
                          </div>
                        </div>`
                      : `<div style="text-align:center;font-size:8pt;color:${hasBg ? '#555' : '#a8a29e'};">Issued by <strong>${school.name}</strong> &nbsp;·&nbsp; ${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"})}</div>`;
                    const textColor = hasBg ? "#1a1a1a" : "#1c1917";
                    const subColor  = hasBg ? "#333" : "#78716c";
                    const accentCol = hasBg ? "#1a1a1a" : "#d97706";
                    const boxBg     = hasBg ? "rgba(255,255,255,0.85)" : "#fffbeb";
                    const boxBorder = hasBg ? "rgba(0,0,0,0.15)" : "#fcd34d";
                    const badgeBg   = hasBg ? "rgba(0,0,0,0.75)" : "linear-gradient(90deg,#f59e0b,#d97706)";
                    const dividerCol= hasBg ? "rgba(0,0,0,0.2)" : "#fde68a";
                    const footerBorder = hasBg ? "rgba(0,0,0,0.15)" : "#fde68a";

                    win.document.write(`<!DOCTYPE html><html><head><title>Certificate — ${staffName(a.staffId)}</title><style>
                      @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@400;500;600;700&display=swap');
                      *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}
                      html,body{width:210mm;background:#fff;font-family:'Inter',sans-serif}
                      body{display:flex;align-items:flex-start;justify-content:center;padding:0}
                      .page{width:210mm;min-height:297mm;padding:14mm 16mm 12mm;display:flex;flex-direction:column;position:relative;${bgStyle}}
                      .border-outer{position:absolute;inset:8mm;border:2px solid #fcd34d;pointer-events:none}
                      .border-inner{position:absolute;inset:11mm;border:1px dashed #fde68a;pointer-events:none}
                      .header{text-align:center;margin-bottom:10mm}
                      .school-name{font-family:'Playfair Display',serif;font-size:14pt;font-weight:900;color:${hasBg ? '#111' : '#92400e'};text-transform:uppercase;letter-spacing:2.5px;margin-top:3mm}
                      .divider{border:none;border-top:1.5px solid ${dividerCol};width:55%;margin:5mm auto}
                      .badge{display:inline-block;background:${badgeBg};color:#fff;font-size:8pt;font-weight:700;text-transform:uppercase;letter-spacing:3px;padding:4px 18px;border-radius:20px;margin-bottom:5mm}
                      .certify{font-size:10pt;color:${subColor}}
                      .staff-name{font-family:'Playfair Display',serif;font-size:26pt;font-weight:900;color:${textColor};margin:4mm 0 1mm;line-height:1.1}
                      .for-text{font-size:9pt;color:${subColor};margin-bottom:2mm}
                      .cycle{font-size:13pt;font-weight:700;color:${textColor};margin-bottom:5mm}
                      .grade-row{display:flex;align-items:center;justify-content:center;gap:6mm;margin:0 auto 4mm}
                      .grade-box{background:${boxBg};border:2px solid ${boxBorder};border-radius:10px;padding:8px 20px;text-align:center}
                      .grade-val{font-family:'Playfair Display',serif;font-size:36pt;font-weight:900;color:${accentCol};line-height:1}
                      .grade-lbl{font-size:7pt;color:${hasBg ? '#444' : '#92400e'};font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:2px}
                      .score-box{background:${boxBg};border:2px solid ${boxBorder};border-radius:10px;padding:8px 20px;text-align:center}
                      .score-val{font-size:28pt;font-weight:900;color:${hasBg ? '#222' : '#92400e'};line-height:1}
                      .score-lbl{font-size:7pt;color:${hasBg ? '#444' : '#92400e'};font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:2px}
                      .spacer{flex:1}
                      .footer{padding-top:4mm;border-top:1px solid ${footerBorder};margin-top:6mm}
                      @media print{html,body{width:210mm}@page{size:A4 portrait;margin:0}}
                    </style></head><body>
                      <div class="page">
                        ${borderHtml}
                        <div class="header">
                          ${logoHtml}
                          <div class="school-name">${school.name}</div>
                        </div>
                        <div style="text-align:center;">
                          <div class="badge">${certSettings.certTitle}</div>
                          <hr class="divider"/>
                          <p class="certify">${certSettings.certBody}</p>
                          <div class="staff-name">${staffName(a.staffId)}</div>
                          <p class="for-text">has demonstrated outstanding performance in</p>
                          <div class="cycle">${cycleName(a.cycleId)}</div>
                          <div class="grade-row">
                            <div class="grade-box">
                              <div class="grade-val">${a.overallGrade}</div>
                              <div class="grade-lbl">Grade</div>
                            </div>
                            <div class="score-box">
                              <div class="score-val">${a.overallPercent?.toFixed(1)}%</div>
                              <div class="score-lbl">Overall Score</div>
                            </div>
                          </div>
                          <hr class="divider"/>
                        </div>
                        ${scoreCardHtml}
                        <div class="footer" style="margin-top:18mm;">${signerHtml}</div>
                        <div class="spacer"></div>
                      </div>
                    </body></html>`);
                    win.document.close();
                    setTimeout(() => win.print(), 800);
                  }}><FileText size={11} /> Print</Button>
                  <Button
                    size="sm"
                    className="flex-1 h-8 text-xs bg-green-500 hover:bg-green-600 text-white gap-1"
                    disabled={pdfGenerating === a.id}
                    onClick={() => handleWhatsAppCertificate(a)}
                  >
                    {pdfGenerating === a.id
                      ? <><span className="animate-spin inline-block">⏳</span> Generating…</>
                      : <><FaWhatsapp size={13} /> WhatsApp</>
                    }
                  </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
      }
    </div>
  );

  // ─── Main render ─────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-800 flex items-center gap-2"><ClipboardCheck size={20} className="text-indigo-600" /> Staff Assessment</h1>
          <p className="text-xs text-slate-400 mt-0.5">Evaluate staff performance, track growth, and support recognition</p>
        </div>
      </div>

      {tabs}

      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          {activeTab === "dashboard"   && <DashboardTab />}
          {activeTab === "cycles"      && <CyclesTab />}
          {activeTab === "evaluations" && <EvaluationsTab />}
          {activeTab === "analytics"   && <AnalyticsTab />}
          {activeTab === "certificates"&& <CertificatesTab />}
        </motion.div>
      </AnimatePresence>

      {/* ── Cycle Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={!!cycleDialog} onOpenChange={() => setCycleDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{cycleDialog?.mode === "edit" ? "Edit" : "New"} Assessment Cycle</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div><Label className="text-xs">Cycle Name *</Label><Input className="mt-1 h-8 text-sm" value={cycleForm.name} onChange={e => setCycleForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Annual Review 2025" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs">Type</Label>
                <Select value={cycleForm.type} onValueChange={v => setCycleForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{CYCLE_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label className="text-xs">Status</Label>
                <Select value={cycleForm.status} onValueChange={v => setCycleForm(f => ({ ...f, status: v }))}>
                  <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{["draft","active","completed","archived"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs">Start Date *</Label><Input type="date" className="mt-1 h-8 text-sm" value={cycleForm.startDate} onChange={e => setCycleForm(f => ({ ...f, startDate: e.target.value }))} /></div>
              <div><Label className="text-xs">End Date *</Label><Input type="date" className="mt-1 h-8 text-sm" value={cycleForm.endDate} onChange={e => setCycleForm(f => ({ ...f, endDate: e.target.value }))} /></div>
            </div>
            <div><Label className="text-xs">Description</Label><Textarea className="mt-1 text-sm resize-none" rows={2} value={cycleForm.description} onChange={e => setCycleForm(f => ({ ...f, description: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCycleDialog(null)}>Cancel</Button>
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={saveCycle} disabled={!cycleForm.name || !cycleForm.startDate || !cycleForm.endDate}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Criterion Dialog ─────────────────────────────────────────────── */}
      <Dialog open={!!criteriaDialog} onOpenChange={() => setCriteriaDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{criteriaDialog?.data ? "Edit" : "Add"} Evaluation Criterion</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div><Label className="text-xs">Criterion Name *</Label><Input className="mt-1 h-8 text-sm" value={criterionForm.name} onChange={e => setCriterionForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Classroom Performance" /></div>
            <div><Label className="text-xs">Category</Label>
              <Select value={criterionForm.category} onValueChange={v => setCriterionForm(f => ({ ...f, category: v }))}>
                <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-xs">Max Score</Label><Input type="number" min={1} max={100} className="mt-1 h-8 text-sm" value={criterionForm.maxScore} onChange={e => setCriterionForm(f => ({ ...f, maxScore: parseInt(e.target.value) || 10 }))} /></div>
              <div><Label className="text-xs">Weightage (%)</Label><Input type="number" min={1} max={100} className="mt-1 h-8 text-sm" value={criterionForm.weightage} onChange={e => setCriterionForm(f => ({ ...f, weightage: parseInt(e.target.value) || 10 }))} /></div>
            </div>
            <div><Label className="text-xs">Description</Label><Input className="mt-1 h-8 text-sm" value={criterionForm.description} onChange={e => setCriterionForm(f => ({ ...f, description: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCriteriaDialog(null)}>Cancel</Button>
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={saveCriterion} disabled={!criterionForm.name}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── New Assessment Dialog ─────────────────────────────────────────── */}
      <Dialog open={assessDialog} onOpenChange={setAssessDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Staff Evaluation</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div><Label className="text-xs">Staff Member *</Label>
              <Select value={assessForm.staffId} onValueChange={v => setAssessForm(f => ({ ...f, staffId: v }))}>
                <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue placeholder="Select staff…" /></SelectTrigger>
                <SelectContent>{(allStaff ?? []).map(s => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Assessment Cycle *</Label>
              <Select value={assessForm.cycleId} onValueChange={v => setAssessForm(f => ({ ...f, cycleId: v }))}>
                <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue placeholder="Select cycle…" /></SelectTrigger>
                <SelectContent>{cycles.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Assessor Type</Label>
              <Select value={assessForm.assessorType} onValueChange={v => setAssessForm(f => ({ ...f, assessorType: v }))}>
                <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{ASSESSOR_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Notes</Label><Textarea className="mt-1 text-sm resize-none" rows={2} value={assessForm.notes} onChange={e => setAssessForm(f => ({ ...f, notes: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAssessDialog(false)}>Cancel</Button>
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={createAssessment} disabled={!assessForm.staffId || !assessForm.cycleId}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Score Entry Dialog ────────────────────────────────────────────── */}
      <Dialog open={!!scoreDialog} onOpenChange={() => setScoreDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star size={16} className="text-indigo-600" />
              Enter Scores — {scoreDialog ? staffName(scoreDialog.assessment.staffId) : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 max-h-[65vh] overflow-y-auto pr-1">
            {scoreDialog && (criteria[scoreDialog.assessment.cycleId] ?? []).length === 0
              ? <div className="text-center py-8 text-slate-400"><AlertCircle size={24} className="mx-auto mb-2 opacity-40" /><p className="text-sm">No criteria defined for this cycle.<br/>Add criteria first in the Cycles tab.</p></div>
              : (criteria[scoreDialog?.assessment.cycleId ?? ""] ?? []).map(c => {
                  const pct = scoreValues[c.id] != null ? Math.min(100, (scoreValues[c.id] / c.maxScore) * 100) : 0;
                  const barColor = pct >= 90 ? "bg-emerald-500" : pct >= 75 ? "bg-blue-500" : pct >= 60 ? "bg-amber-500" : scoreValues[c.id] != null ? "bg-red-400" : "bg-indigo-400";
                  return (
                    <div key={c.id} className="bg-slate-50 rounded-xl p-3 space-y-1.5 border border-slate-100">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700">{c.name}</label>
                        <span className="text-[11px] text-slate-400">Max: {c.maxScore} · Wt: {c.weightage}%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input type="number" min={0} max={c.maxScore} step={0.5}
                          className="h-8 text-sm w-24 shrink-0"
                          value={scoreValues[c.id] ?? ""}
                          onChange={e => setScoreValues(prev => ({ ...prev, [c.id]: Math.min(parseFloat(e.target.value) || 0, c.maxScore) }))}
                          placeholder={`/ ${c.maxScore}`}
                        />
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className={`text-xs font-bold w-10 text-right ${pct >= 90 ? "text-emerald-600" : pct >= 75 ? "text-blue-600" : pct >= 60 ? "text-amber-600" : scoreValues[c.id] != null ? "text-red-500" : "text-slate-400"}`}>
                          {scoreValues[c.id] != null ? `${pct.toFixed(0)}%` : "—"}
                        </span>
                      </div>
                      <Input className="h-7 text-xs" placeholder="Remarks (optional)" value={scoreRemarks[c.id] ?? ""} onChange={e => setScoreRemarks(prev => ({ ...prev, [c.id]: e.target.value }))} />
                    </div>
                  );
                })
            }

            {/* ── AI Performance Remarks ─────────────────────────────────── */}
            {scoreDialog?.assessment.status === "completed" && (
              <div className="mt-2 rounded-2xl overflow-hidden border border-violet-100 shadow-sm">
                <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600">
                  <div className="flex items-center gap-2">
                    <Brain size={14} className="text-white/90" />
                    <span className="text-xs font-bold text-white tracking-wide uppercase">AI Performance Remarks</span>
                  </div>
                  {!scoreDialog.assessment.aiRemarks && !generatingAI && (
                    <button
                      onClick={async () => {
                        setGeneratingAI(true);
                        const res = await fetch(`/api/staff-assessment/assessments/${scoreDialog.assessment.id}/ai-remarks`, { method: "POST", credentials: "include" }).then(r => r.json()).catch(() => null);
                        if (res?.remarks) {
                          setAssessments(prev => prev.map(a => a.id === scoreDialog.assessment.id ? { ...a, aiRemarks: res.remarks } : a));
                          setScoreDialog(prev => prev ? { assessment: { ...prev.assessment, aiRemarks: res.remarks } } : prev);
                        }
                        setGeneratingAI(false);
                      }}
                      className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 transition-colors text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg"
                    >
                      <Wand2 size={11} /> Generate
                    </button>
                  )}
                </div>
                <div className="bg-violet-50 px-4 py-3 min-h-[60px] flex items-center">
                  {generatingAI ? (
                    <div className="flex items-center gap-3 w-full justify-center py-3">
                      <div className="w-5 h-5 rounded-full border-2 border-violet-300 border-t-violet-600 animate-spin" />
                      <span className="text-xs text-violet-500 font-medium">Analysing performance data…</span>
                    </div>
                  ) : scoreDialog.assessment.aiRemarks ? (
                    <p className="text-sm text-slate-700 leading-relaxed">{scoreDialog.assessment.aiRemarks}</p>
                  ) : (
                    <div className="flex items-center gap-2 text-violet-400 w-full justify-center py-2">
                      <Wand2 size={14} className="opacity-60" />
                      <span className="text-xs">Click Generate to create an AI-powered performance summary</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setScoreDialog(null)}>Cancel</Button>
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1" onClick={saveScores} disabled={savingScores}>
              {savingScores ? "Saving…" : <><CheckCircle2 size={13} /> Save Scores</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Certificate Settings Dialog ───────────────────────────────────── */}
      <Dialog open={certSettingsOpen} onOpenChange={setCertSettingsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings size={16} className="text-amber-600" /> Manage Certificate
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[72vh] overflow-y-auto pr-1">

            {/* Text content */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Certificate Text</p>
              <div>
                <Label className="text-xs">Certificate Title</Label>
                <Input className="mt-1 h-8 text-sm" value={certForm.certTitle} onChange={e => setCertForm(f => ({ ...f, certTitle: e.target.value }))} placeholder="e.g. Certificate of Excellence" />
              </div>
              <div>
                <Label className="text-xs">Opening Body Text</Label>
                <Input className="mt-1 h-8 text-sm" value={certForm.certBody} onChange={e => setCertForm(f => ({ ...f, certBody: e.target.value }))} placeholder="This is to proudly certify that" />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Signatory</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Signer Name</Label>
                  <Input className="mt-1 h-8 text-sm" value={certForm.signerName} onChange={e => setCertForm(f => ({ ...f, signerName: e.target.value }))} placeholder="e.g. Dr. Arjun Sharma" />
                </div>
                <div>
                  <Label className="text-xs">Designation</Label>
                  <Input className="mt-1 h-8 text-sm" value={certForm.signerDesignation} onChange={e => setCertForm(f => ({ ...f, signerDesignation: e.target.value }))} placeholder="Principal" />
                </div>
              </div>
            </div>

            {/* Background image upload */}
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Custom Background</p>
                {certForm.backgroundImageBase64 && (
                  <button onClick={() => setCertForm(f => ({ ...f, backgroundImageBase64: null }))} className="text-[11px] text-red-500 hover:text-red-600 flex items-center gap-1">
                    <X size={11} /> Remove
                  </button>
                )}
              </div>

              {certForm.backgroundImageBase64 ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                  <img src={certForm.backgroundImageBase64} alt="Certificate background" className="w-full object-cover max-h-48" />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <span className="text-white text-xs font-semibold bg-black/50 px-3 py-1.5 rounded-lg">Custom background active</span>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => certBgInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center gap-2 border-2 border-dashed border-amber-200 rounded-xl bg-amber-50/50 hover:bg-amber-50 cursor-pointer py-6 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                    <FileText size={18} className="text-amber-600" />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-semibold text-amber-800">Click to upload certificate background</p>
                    <p className="text-[11px] text-amber-600 mt-0.5">JPG / JPEG · Recommended: <strong>A4 Portrait — 794 × 1123 px</strong></p>
                    <p className="text-[10px] text-slate-400 mt-1">The certificate text will be overlaid on top</p>
                  </div>
                </button>
              )}
              <input
                ref={certBgInputRef}
                type="file"
                accept="image/jpeg,image/jpg,.jpg,.jpeg"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = ev => {
                    const img = new Image();
                    img.onload = () => {
                      const MAX_W = 794, MAX_H = 1123;
                      let { width, height } = img;
                      const ratio = Math.min(MAX_W / width, MAX_H / height, 1);
                      width  = Math.round(width  * ratio);
                      height = Math.round(height * ratio);
                      const canvas = document.createElement("canvas");
                      canvas.width  = width;
                      canvas.height = height;
                      const ctx = canvas.getContext("2d")!;
                      ctx.drawImage(img, 0, 0, width, height);
                      const compressed = canvas.toDataURL("image/jpeg", 0.85);
                      setCertForm(f => ({ ...f, backgroundImageBase64: compressed }));
                    };
                    img.onerror = () => toast({ title: "Could not read image", variant: "destructive" });
                    img.src = ev.target?.result as string;
                  };
                  reader.onerror = () => toast({ title: "Could not read file", variant: "destructive" });
                  reader.readAsDataURL(file);
                  e.target.value = "";
                }}
              />
            </div>

            {/* Live preview hint */}
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
              <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
                <BookOpen size={12} className="mt-0.5 shrink-0 text-indigo-500" />
                Changes apply when you <strong>Print Certificate</strong>. If a custom background is set, the gold borders are hidden and text colours adapt for contrast.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCertSettingsOpen(false)}>Cancel</Button>
            <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-white gap-1" onClick={saveCertSettings} disabled={savingCertSettings || !certForm.certTitle}>
              {savingCertSettings ? "Saving…" : <><CheckCircle2 size={13} /> Save Settings</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── AI Remarks Dialog (standalone via table AI button) ────────────── */}
      <Dialog open={!!remarksDialog} onOpenChange={() => setRemarksDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain size={16} className="text-violet-600" /> AI Performance Remarks
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-3">
            {generatingAI ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <div className="w-10 h-10 rounded-full border-2 border-violet-200 border-t-violet-600 animate-spin" />
                <p className="text-sm text-slate-500 font-medium">Analysing performance data…</p>
                <p className="text-xs text-slate-400">This takes a moment</p>
              </div>
            ) : remarksDialog?.assessment.aiRemarks ? (
              <>
                <div className="flex items-center gap-2 px-1">
                  <div className="w-2 h-2 rounded-full bg-violet-500" />
                  <span className="text-xs font-semibold text-violet-700 uppercase tracking-wide">AI-Generated Analysis</span>
                </div>
                <div className="bg-violet-50 border border-violet-100 rounded-2xl p-4 text-sm text-slate-700 leading-relaxed shadow-inner">
                  {remarksDialog.assessment.aiRemarks}
                </div>
                <p className="text-[11px] text-slate-400 text-center">Generated based on individual criterion scores and weightage</p>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 gap-2 text-slate-400">
                <AlertCircle size={28} className="opacity-30" />
                <p className="text-sm font-medium">Remarks not available</p>
                <p className="text-xs">Complete the evaluation to generate AI remarks</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRemarksDialog(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
