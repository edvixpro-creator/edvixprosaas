import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect, useRef, useState } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useSignIn } from "@clerk/react";
import { GraduationCap, Users, BarChart3, ShieldCheck, BookOpen, CreditCard, Bell, ChevronRight, Star, Copy, Check, Zap, Shield, UserCircle } from "lucide-react";
import { ThemeProvider } from "@/contexts/theme-context";
import { ModuleVisibilityProvider } from "@/contexts/module-visibility-context";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import NotFound from "@/pages/not-found";

import Layout from "@/components/layout";
import PortalRouter from "@/pages/portal";
import SchoolsPage from "@/pages/admin/schools";
import PlansPage from "@/pages/admin/plans";
import BillingPage from "@/pages/admin/billing";
import SubscriptionManagementPage from "@/pages/admin/subscriptions";

import StudentsPage from "@/pages/school/students";
import StaffPage from "@/pages/school/staff";
import HRSettingSectionPage from "@/pages/school/hr-settings";
import ActiveStaffPage from "@/pages/school/staff/active";
import OldStaffPage from "@/pages/school/staff/old";
import StaffProfilePage from "@/pages/school/staff/profile";
import JobPostingsPage from "@/pages/school/staff/recruitment/jobs";
import ApplicationsPage from "@/pages/school/staff/recruitment/applications";
import InterviewsPage from "@/pages/school/staff/recruitment/interviews";
import HRDashboardPage from "@/pages/school/staff/hr-dashboard";
import StaffAssessmentsPage from "@/pages/school/staff/assessments";
import GuardiansPage from "@/pages/school/guardians";
import ClassesPage from "@/pages/school/classes";
import SectionsPage from "@/pages/school/sections";
import SubjectsPage from "@/pages/school/subjects";
import TermsPage from "@/pages/school/terms";
import AttendancePage from "@/pages/school/attendance";
import AttStaffPage from "@/pages/school/attendance/staff";
import AttStudentPage from "@/pages/school/attendance/student";
import AttLeaveStaffPage from "@/pages/school/attendance/leave-staff";
import AttLeaveStudentPage from "@/pages/school/attendance/leave-student";
import AttReportsPage from "@/pages/school/attendance/reports";
import AttSettingsPage from "@/pages/school/attendance/settings";
import PromotionPage from "@/pages/school/promotion";
import ExamsPage from "@/pages/school/exams";
import GradesPage from "@/pages/school/grades";
import ReportCardsPage from "@/pages/school/report-cards";
import TimetablePage from "@/pages/school/timetable";
import FeesPage from "@/pages/school/fees";
import FeeHeadsPage from "@/pages/school/fees/fee-heads";
import FeeStructuresPage from "@/pages/school/fees/structures";
import FeePlansPage from "@/pages/school/fees/plans";
import StudentFeeProfilesPage from "@/pages/school/fees/student-profiles";
import FeeGenerationPage from "@/pages/school/fees/generate";
import ChallanPage from "@/pages/school/fees/challan";
import ChallanSettingsPage from "@/pages/school/fees/challan-settings";
import FeeReceiptsPage from "@/pages/school/fees/receipts";
import OnlinePaymentsPage from "@/pages/school/fees/online-payments";
import ConcessionsPage from "@/pages/school/fees/concessions";
import FineManagementPage from "@/pages/school/fees/fines";
import DefaultersPage from "@/pages/school/fees/defaulters";
import FeeAdvancePage from "@/pages/school/fees/advance";
import FeeRefundsPage from "@/pages/school/fees/refunds";
import CollectionReportsPage from "@/pages/school/fees/collection-reports";
import FeeOutstandingPage from "@/pages/school/fees/outstanding";
import NotificationsPage from "@/pages/school/fees/notifications";
import AIRemindersPage from "@/pages/school/fees/ai-reminders";
import AIFollowupPage from "@/pages/school/fees/ai-followup";
import FeeAuditPage from "@/pages/school/fees/audit";
import SecurityDepositsPage from "@/pages/school/fees/security-deposits";
import FamilyFeePage from "@/pages/school/fees/family";
import AnnouncementsPage from "@/pages/school/announcements";
import MessagesPage from "@/pages/school/messages";
import SubscriptionPage from "@/pages/school/subscription";

import StudentDashboardPage from "@/pages/school/students/student-dashboard";
import ActiveStudentsPage from "@/pages/school/students/active";
import StudentProfilePage from "@/pages/school/students/profile";
import FamilyListPage from "@/pages/school/students/families";
import AdmissionRegisterPage from "@/pages/school/students/admissions";
import AdmissionFormPage from "@/pages/school/students/admission-form";
import WithdrawalRegisterPage from "@/pages/school/students/withdrawals";
import OldStudentsPage from "@/pages/school/students/old";
import ExtraCoachingPage from "@/pages/school/students/extra-coaching";
import StudentReportsPage from "@/pages/school/students/reports";
import StudentCertificatesPage from "@/pages/school/students/certificates";
import StudentCardsPage from "@/pages/school/students/cards";

import DateSheetPage from "@/pages/school/date-sheet";
import PayrollPage from "@/pages/school/payroll";
import AccountingPage from "@/pages/school/accounting";
import FrontDeskPage from "@/pages/school/front-desk";
import CurriculumPage from "@/pages/school/curriculum";
import PerformanceTestsPage from "@/pages/school/performance-tests";
import AffiliatesPage from "@/pages/affiliates/index";
import AffiliateRegisterPage from "@/pages/affiliates/register";
import PTMPage from "@/pages/school/ptm";
import CircularsPage from "@/pages/school/circulars";
import UserManagementPage from "@/pages/school/user-management";
import CampusSettingPage from "@/pages/school/campus-setting";
import ModuleManagerPage from "@/pages/school/module-manager";
import SchoolAdminDashboard from "@/pages/school/dashboard";
import TeacherClassesPage from "@/pages/teacher/classes";
import TeacherAttendancePage from "@/pages/teacher/attendance";
import TeacherGradesPage from "@/pages/teacher/grades";
import TeacherTimetablePage from "@/pages/teacher/timetable";
import ParentChildrenPage from "@/pages/parent/children";
import ParentChildDetailPage from "@/pages/parent/child-detail";
import ParentFeesPage from "@/pages/parent/fees";
import StudentTimetablePage from "@/pages/student/timetable";
import StudentAttendancePage from "@/pages/student/attendance";
import StudentGradesPage from "@/pages/student/grades";
import StudentFeesPage from "@/pages/student/fees";

const queryClient = new QueryClient();

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

// ── Demo login accounts ─────────────────────────────────────────────────────
const DEMO_ACCOUNTS = [
  {
    role: "School Admin",
    email: "admin@demo.schoolsphere.com",
    password: "Demo@1234",
    description: "Full ERP access — students, fees, payroll, reports",
    icon: Shield,
    gradient: "from-indigo-500 to-blue-600",
    badge: "bg-indigo-100 text-indigo-700",
  },
  {
    role: "Teacher",
    email: "teacher@demo.schoolsphere.com",
    password: "Demo@1234",
    description: "Classes, attendance, curriculum & exam management",
    icon: BookOpen,
    gradient: "from-emerald-500 to-teal-600",
    badge: "bg-emerald-100 text-emerald-700",
  },
  {
    role: "Parent",
    email: "parent@demo.schoolsphere.com",
    password: "Demo@1234",
    description: "Children's progress, fees, PTMs & notifications",
    icon: Users,
    gradient: "from-amber-500 to-orange-500",
    badge: "bg-amber-100 text-amber-700",
  },
  {
    role: "Student",
    email: "student@demo.schoolsphere.com",
    password: "Demo@1234",
    description: "Timetable, results, homework & fee challans",
    icon: GraduationCap,
    gradient: "from-violet-500 to-purple-600",
    badge: "bg-violet-100 text-violet-700",
  },
] as const;

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span
      role="button"
      tabIndex={0}
      className="ml-1 p-0.5 rounded hover:bg-slate-200 transition-colors text-slate-400 hover:text-slate-600 cursor-pointer inline-flex"
      title="Copy"
      onClick={e => { e.stopPropagation(); navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") e.currentTarget.click(); }}
    >
      {copied ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
    </span>
  );
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
  },
  variables: {
    colorPrimary: "hsl(215 25% 27%)",
    colorForeground: "hsl(215 28% 17%)",
    colorMutedForeground: "hsl(215 16% 47%)",
    colorDanger: "hsl(0 84.2% 60.2%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInput: "hsl(0 0% 100%)",
    colorInputForeground: "hsl(215 28% 17%)",
    colorNeutral: "hsl(214 32% 91%)",
    fontFamily: "Inter, sans-serif",
    borderRadius: "0.5rem",
  },
};

function DemoPanel() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const [, setLocation] = useLocation();
  const [loggingIn, setLoggingIn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoLogin(acc: typeof DEMO_ACCOUNTS[number]) {
    if (!isLoaded || loggingIn) return;
    setLoggingIn(acc.role);
    setError(null);
    try {
      const result = await signIn!.create({ identifier: acc.email, password: acc.password });
      if (result.status === "complete") {
        await setActive!({ session: result.createdSessionId });
        setLocation("/portal");
      } else {
        setError("Sign-in incomplete. Please try the manual form.");
      }
    } catch (e: any) {
      const msg = e?.errors?.[0]?.message ?? e?.message ?? "Login failed";
      setError(msg);
    } finally {
      setLoggingIn(null);
    }
  }

  return (
    <div className="w-full lg:w-80 shrink-0 space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <div className="p-1.5 rounded-lg bg-indigo-100">
          <Zap size={15} className="text-indigo-600" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-800">Try a Demo Account</p>
          <p className="text-xs text-slate-500">One click — logs you in instantly</p>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-3 py-2">
          {error}
        </div>
      )}

      {DEMO_ACCOUNTS.map(acc => {
        const Icon = acc.icon;
        const isLoading = loggingIn === acc.role;
        return (
          <button
            key={acc.role}
            onClick={() => handleDemoLogin(acc)}
            disabled={!!loggingIn}
            className={`w-full text-left rounded-2xl border-2 p-4 transition-all duration-200 hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed ${
              isLoading
                ? "border-indigo-400 bg-indigo-50 shadow-md"
                : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40"
            }`}
          >
            <div className="flex items-center gap-3 mb-2">
              <div className={`relative p-2 rounded-xl bg-gradient-to-br ${acc.gradient} text-white shrink-0`}>
                {isLoading ? (
                  <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                ) : <Icon size={14} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-slate-800">{acc.role}</span>
                  {isLoading && (
                    <span className="text-[10px] bg-indigo-500 text-white px-1.5 py-0.5 rounded-full font-medium animate-pulse">
                      Signing in…
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 leading-tight mt-0.5">{acc.description}</p>
              </div>
            </div>
            <div className="space-y-1 bg-slate-50 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider w-12 shrink-0">Email</span>
                <div className="flex items-center flex-1 min-w-0">
                  <span className="text-[11px] text-slate-600 font-mono truncate">{acc.email}</span>
                  <CopyBtn text={acc.email} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider w-12 shrink-0">Pass</span>
                <div className="flex items-center flex-1 min-w-0">
                  <span className="text-[11px] text-slate-600 font-mono">{acc.password}</span>
                  <CopyBtn text={acc.password} />
                </div>
              </div>
            </div>
          </button>
        );
      })}

      <p className="text-[11px] text-slate-400 text-center pt-1">
        Demo accounts are read-only sandbox instances
      </p>
    </div>
  );
}

function SignInPage() {
  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-5xl flex flex-col lg:flex-row gap-8 items-start justify-center">
        <DemoPanel />
        <div className="flex-1 flex justify-center">
          <SignIn
            routing="path"
            path={`${basePath}/sign-in`}
            signUpUrl={`${basePath}/sign-up`}
          />
        </div>
      </div>
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

const FEATURES = [
  { icon: Users, title: "Student & Staff Management", desc: "Complete profiles, admissions, withdrawals, and attendance in one place." },
  { icon: CreditCard, title: "Fee Collection & Challans", desc: "Automated fee structures, family-wise collection, and late-fine tracking." },
  { icon: BookOpen, title: "Academics & Exams", desc: "Timetables, grade books, report cards, and date sheets — all connected." },
  { icon: BarChart3, title: "Insightful Reports", desc: "Attendance trends, fee defaulters, class-wise performance at a glance." },
  { icon: Bell, title: "Announcements & SMS", desc: "Broadcast to parents and students instantly via the built-in comms module." },
  { icon: ShieldCheck, title: "Role-Based Access", desc: "Admins, teachers, parents, and students each see only what they need." },
];

const STATS = [
  { value: "500+", label: "Schools Onboarded" },
  { value: "1.2M+", label: "Students Managed" },
  { value: "99.9%", label: "Uptime SLA" },
  { value: "4.9 ★", label: "Avg. Rating" },
];

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/portal" />
      </Show>
      <Show when="signed-out">
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white flex flex-col">

          {/* Nav */}
          <header className="flex items-center justify-between px-8 py-5 border-b border-white/10 backdrop-blur-sm sticky top-0 z-10 bg-slate-950/60">
            <div className="flex items-center gap-2.5">
              <div className="bg-indigo-500 rounded-lg p-1.5">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight">SchoolSphere</span>
            </div>
            <nav className="hidden md:flex items-center gap-6 text-sm text-slate-400">
              <span className="hover:text-white cursor-pointer transition-colors">Features</span>
              <span className="hover:text-white cursor-pointer transition-colors">Pricing</span>
              <span className="hover:text-white cursor-pointer transition-colors">About</span>
            </nav>
            <div className="flex items-center gap-3">
              <a href={`${basePath}/sign-in`} className="text-sm text-slate-300 hover:text-white transition-colors px-4 py-2 rounded-lg hover:bg-white/10">
                Sign In
              </a>
              <a href={`${basePath}/sign-up`} className="text-sm bg-indigo-500 hover:bg-indigo-400 transition-colors px-4 py-2 rounded-lg font-medium shadow-lg shadow-indigo-500/25">
                Get Started
              </a>
            </div>
          </header>

          {/* Hero */}
          <section className="flex-1 flex flex-col items-center justify-center text-center px-6 pt-20 pb-16 relative overflow-hidden">
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-indigo-600/20 rounded-full blur-3xl" />
              <div className="absolute bottom-0 left-1/4 w-[400px] h-[300px] bg-violet-600/15 rounded-full blur-3xl" />
            </div>

            <div className="relative z-10 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-medium px-3 py-1.5 rounded-full mb-6">
                <Star className="w-3 h-3 fill-indigo-300" />
                Trusted by 500+ schools worldwide
              </div>
              <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight leading-tight mb-6">
                Run your school<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-violet-400">smarter, not harder</span>
              </h1>
              <p className="text-slate-400 text-lg md:text-xl leading-relaxed max-w-2xl mx-auto mb-10">
                SchoolSphere brings students, staff, fees, attendance, exams, and communication under one roof — so you can focus on education, not paperwork.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a href={`${basePath}/sign-up`} className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-400 transition-all px-7 py-3.5 rounded-xl font-semibold text-base shadow-xl shadow-indigo-500/30 group">
                  Start Free Trial
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </a>
                <a href={`${basePath}/sign-in`} className="flex items-center gap-2 text-slate-300 hover:text-white transition-colors border border-white/20 hover:border-white/40 px-7 py-3.5 rounded-xl font-medium text-base">
                  Sign In to Dashboard
                </a>
              </div>
            </div>
          </section>

          {/* Stats */}
          <section className="border-y border-white/10 bg-white/5 backdrop-blur-sm">
            <div className="max-w-4xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              {STATS.map((s) => (
                <div key={s.label}>
                  <div className="text-3xl font-extrabold text-white mb-1">{s.value}</div>
                  <div className="text-sm text-slate-400">{s.label}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Features */}
          <section className="max-w-6xl mx-auto px-6 py-20 w-full">
            <div className="text-center mb-14">
              <h2 className="text-3xl font-bold text-white mb-3">Everything your school needs</h2>
              <p className="text-slate-400 text-base max-w-xl mx-auto">From admission to alumni — every module is built for real school workflows.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="group bg-white/5 hover:bg-white/10 border border-white/10 hover:border-indigo-400/40 rounded-2xl p-6 transition-all duration-200 cursor-default">
                  <div className="bg-indigo-500/20 rounded-xl p-2.5 w-fit mb-4 group-hover:bg-indigo-500/30 transition-colors">
                    <Icon className="w-5 h-5 text-indigo-400" />
                  </div>
                  <h3 className="font-semibold text-white mb-2">{title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Demo Accounts Section */}
          <section className="max-w-6xl mx-auto px-6 pb-16 w-full">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium px-3 py-1.5 rounded-full mb-4">
                <Zap className="w-3 h-3" />
                No account required to explore
              </div>
              <h2 className="text-3xl font-bold text-white mb-3">Try it live — pick a role</h2>
              <p className="text-slate-400 text-base max-w-xl mx-auto">Use the demo credentials below to instantly log in as any role and explore the full ERP.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {DEMO_ACCOUNTS.map(acc => {
                const Icon = acc.icon;
                return (
                  <a
                    key={acc.role}
                    href={`${basePath}/sign-in`}
                    className="group bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-2xl p-5 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 block"
                  >
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${acc.gradient} flex items-center justify-center mb-3 shadow-lg`}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <p className="font-semibold text-white text-sm mb-1">{acc.role}</p>
                    <p className="text-xs text-slate-400 mb-4 leading-relaxed">{acc.description}</p>
                    <div className="bg-white/5 rounded-xl p-3 space-y-2 text-left">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider font-medium">Email</p>
                        <p className="text-[11px] text-slate-300 font-mono truncate">{acc.email}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider font-medium">Password</p>
                        <p className="text-[11px] text-slate-300 font-mono">{acc.password}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-1 text-xs text-indigo-400 group-hover:text-indigo-300 font-medium">
                      Sign in as {acc.role} <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </a>
                );
              })}
            </div>
          </section>

          {/* CTA Banner */}
          <section className="px-6 pb-20">
            <div className="max-w-3xl mx-auto bg-gradient-to-r from-indigo-600 to-violet-600 rounded-3xl p-12 text-center shadow-2xl shadow-indigo-900/50">
              <h2 className="text-3xl font-bold text-white mb-3">Ready to transform your school?</h2>
              <p className="text-indigo-200 mb-8 text-base">Join hundreds of schools already saving hours every week with SchoolSphere.</p>
              <a href={`${basePath}/sign-up`} className="inline-flex items-center gap-2 bg-white text-indigo-700 hover:bg-indigo-50 transition-colors font-semibold px-8 py-3.5 rounded-xl text-base shadow-lg group">
                Create Free Account
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </a>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-white/10 px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-500 rounded p-1"><GraduationCap className="w-3 h-3 text-white" /></div>
              <span className="font-medium text-slate-400">SchoolSphere</span>
            </div>
            <span>© {new Date().getFullYear()} SchoolSphere. All rights reserved.</span>
            <div className="flex gap-4">
              <span className="hover:text-slate-300 cursor-pointer transition-colors">Privacy</span>
              <span className="hover:text-slate-300 cursor-pointer transition-colors">Terms</span>
              <span className="hover:text-slate-300 cursor-pointer transition-colors">Contact</span>
            </div>
          </footer>
        </div>
      </Show>
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ClerkQueryClientCacheInvalidator />
          <ModuleVisibilityProvider>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/portal" component={PortalRouter} />
            
            <Route path="/schools" component={() => <Layout><SchoolsPage /></Layout>} />
            <Route path="/plans" component={() => <Layout><PlansPage /></Layout>} />
            <Route path="/billing" component={() => <Layout><BillingPage /></Layout>} />
            <Route path="/subscriptions" component={() => <Layout><SubscriptionManagementPage /></Layout>} />
            <Route path="/affiliates" component={() => <Layout><AffiliatesPage /></Layout>} />
            <Route path="/affiliate-register" component={AffiliateRegisterPage} />

            {/* School Admin routes */}
            <Route path="/dashboard" component={() => <Layout><SchoolAdminDashboard /></Layout>} />
            <Route path="/students/dashboard" component={() => <Layout><StudentDashboardPage /></Layout>} />
            <Route path="/students/active/:studentId" component={({ params }: { params: { studentId: string } }) => <Layout><StudentProfilePage studentId={params.studentId} /></Layout>} />
            <Route path="/students/active" component={() => <Layout><ActiveStudentsPage /></Layout>} />
            <Route path="/students/families" component={() => <Layout><FamilyListPage /></Layout>} />
            <Route path="/students/admissions" component={() => <Layout><AdmissionRegisterPage /></Layout>} />
            <Route path="/students/admission-form" component={() => <Layout><AdmissionFormPage /></Layout>} />
            <Route path="/students/withdrawals" component={() => <Layout><WithdrawalRegisterPage /></Layout>} />
            <Route path="/students/old" component={() => <Layout><OldStudentsPage /></Layout>} />
            <Route path="/students/extra-coaching" component={() => <Layout><ExtraCoachingPage /></Layout>} />
            <Route path="/students/reports" component={() => <Layout><StudentReportsPage /></Layout>} />
            <Route path="/students/certificates" component={() => <Layout><StudentCertificatesPage /></Layout>} />
            <Route path="/students/cards" component={() => <Layout><StudentCardsPage /></Layout>} />
            <Route path="/students/promotion" component={() => <Layout><PromotionPage /></Layout>} />
            <Route path="/students" component={() => <Layout><StudentsPage /></Layout>} />
            <Route path="/staff" component={() => <Layout><StaffPage /></Layout>} />
            <Route path="/guardians" component={() => <Layout><GuardiansPage /></Layout>} />
            <Route path="/classes" component={() => <Layout><ClassesPage /></Layout>} />
            <Route path="/subjects" component={() => <Layout><SubjectsPage /></Layout>} />
            <Route path="/terms" component={() => <Layout><TermsPage /></Layout>} />
            <Route path="/attendance" component={() => <Layout><AttendancePage /></Layout>} />
            <Route path="/exams" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/grades" component={() => <Layout><GradesPage /></Layout>} />
            <Route path="/report-cards" component={() => <Layout><ReportCardsPage /></Layout>} />
            <Route path="/timetable" component={() => <Layout><TimetablePage /></Layout>} />
            <Route path="/fees" component={() => <Layout><FeesPage /></Layout>} />
            <Route path="/announcements" component={() => <Layout><AnnouncementsPage /></Layout>} />
            <Route path="/messages" component={() => <Layout><MessagesPage /></Layout>} />
            <Route path="/subscription" component={() => <Layout><SubscriptionPage /></Layout>} />
            <Route path="/date-sheet" component={() => <Layout><DateSheetPage /></Layout>} />
            <Route path="/payroll" component={() => <Layout><PayrollPage /></Layout>} />
            <Route path="/accounting" component={() => <Layout><AccountingPage /></Layout>} />
            <Route path="/front-desk" component={() => <Layout><FrontDeskPage /></Layout>} />
            <Route path="/curriculum" component={() => <Layout><CurriculumPage /></Layout>} />
            <Route path="/performance-tests" component={() => <Layout><PerformanceTestsPage /></Layout>} />
            <Route path="/ptm" component={() => <Layout><PTMPage /></Layout>} />
            <Route path="/circulars" component={() => <Layout><CircularsPage /></Layout>} />
            <Route path="/campus-setting" component={() => <Layout><CampusSettingPage /></Layout>} />
            <Route path="/module-manager" component={() => <Layout><ModuleManagerPage /></Layout>} />
            <Route path="/user-management" component={() => <Layout><UserManagementPage /></Layout>} />

            {/* Staff sub-routes */}
            <Route path="/staff/hr-dashboard" component={() => <Layout><HRDashboardPage /></Layout>} />
            <Route path="/staff/profile/:staffId" component={() => <Layout><StaffProfilePage /></Layout>} />
            <Route path="/staff/active" component={() => <Layout><ActiveStaffPage /></Layout>} />
            <Route path="/staff/old" component={() => <Layout><OldStaffPage /></Layout>} />
            <Route path="/staff/reports" component={() => <Layout><StaffPage /></Layout>} />
            <Route path="/staff/certificates" component={() => <Layout><StaffPage /></Layout>} />
            <Route path="/staff/cards" component={() => <Layout><StaffPage /></Layout>} />
            <Route path="/staff/recruitment/jobs" component={() => <Layout><JobPostingsPage /></Layout>} />
            <Route path="/staff/recruitment/applications" component={() => <Layout><ApplicationsPage /></Layout>} />
            <Route path="/staff/recruitment/interviews" component={() => <Layout><InterviewsPage /></Layout>} />
            <Route path="/staff/settings/:section" component={({ params }: { params: { section: string } }) => <Layout><HRSettingSectionPage section={params.section} /></Layout>} />
            <Route path="/staff/assessments" component={() => <Layout><StaffAssessmentsPage /></Layout>} />
            <Route path="/staff/settings" component={() => <Layout><StaffPage /></Layout>} />

            {/* Classes sub-routes */}
            <Route path="/classes/list" component={() => <Layout><ClassesPage /></Layout>} />
            <Route path="/classes/sections" component={() => <Layout><SectionsPage /></Layout>} />
            <Route path="/classes/groups" component={() => <Layout><ClassesPage /></Layout>} />
            <Route path="/classes/reports" component={() => <Layout><ClassesPage /></Layout>} />

            {/* Attendance sub-routes */}
            <Route path="/attendance/staff" component={() => <Layout><AttStaffPage /></Layout>} />
            <Route path="/attendance/student" component={() => <Layout><AttStudentPage /></Layout>} />
            <Route path="/attendance/leave/staff" component={() => <Layout><AttLeaveStaffPage /></Layout>} />
            <Route path="/attendance/leave/student" component={() => <Layout><AttLeaveStudentPage /></Layout>} />
            <Route path="/attendance/reports" component={() => <Layout><AttReportsPage /></Layout>} />
            <Route path="/attendance/settings" component={() => <Layout><AttSettingsPage /></Layout>} />

            {/* Fee sub-routes — comprehensive fee management */}
            <Route path="/fees/fee-heads" component={() => <Layout><FeeHeadsPage /></Layout>} />
            <Route path="/fees/structures" component={() => <Layout><FeeStructuresPage /></Layout>} />
            <Route path="/fees/plans" component={() => <Layout><FeePlansPage /></Layout>} />
            <Route path="/fees/student-profiles" component={() => <Layout><StudentFeeProfilesPage /></Layout>} />
            <Route path="/fees/generate" component={() => <Layout><FeeGenerationPage /></Layout>} />
            <Route path="/fees/challan" component={() => <Layout><ChallanPage /></Layout>} />
            <Route path="/fees/challan-settings" component={() => <Layout><ChallanSettingsPage /></Layout>} />
            <Route path="/fees/receipts" component={() => <Layout><FeeReceiptsPage /></Layout>} />
            <Route path="/fees/online-payments" component={() => <Layout><OnlinePaymentsPage /></Layout>} />
            <Route path="/fees/advance" component={() => <Layout><FeeAdvancePage /></Layout>} />
            <Route path="/fees/concessions" component={() => <Layout><ConcessionsPage /></Layout>} />
            <Route path="/fees/fines" component={() => <Layout><FineManagementPage /></Layout>} />
            <Route path="/fees/defaulters" component={() => <Layout><DefaultersPage /></Layout>} />
            <Route path="/fees/refunds" component={() => <Layout><FeeRefundsPage /></Layout>} />
            <Route path="/fees/collection-reports" component={() => <Layout><CollectionReportsPage /></Layout>} />
            <Route path="/fees/outstanding" component={() => <Layout><FeeOutstandingPage /></Layout>} />
            <Route path="/fees/notifications" component={() => <Layout><NotificationsPage /></Layout>} />
            <Route path="/fees/ai-reminders" component={() => <Layout><AIRemindersPage /></Layout>} />
            <Route path="/fees/ai-followup" component={() => <Layout><AIFollowupPage /></Layout>} />
            <Route path="/fees/audit" component={() => <Layout><FeeAuditPage /></Layout>} />
            <Route path="/fees/security-deposits" component={() => <Layout><SecurityDepositsPage /></Layout>} />
            <Route path="/fees/family" component={() => <Layout><FamilyFeePage /></Layout>} />

            {/* Exam sub-routes */}
            <Route path="/exams/marks" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/exams/assessment" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/exams/test" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/exams/terms" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/exams/reports" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/exams/send-results" component={() => <Layout><ExamsPage /></Layout>} />
            <Route path="/exams/settings" component={() => <Layout><ExamsPage /></Layout>} />

            {/* Teacher routes */}
            <Route path="/teacher/classes" component={() => <Layout><TeacherClassesPage /></Layout>} />
            <Route path="/teacher/attendance" component={() => <Layout><TeacherAttendancePage /></Layout>} />
            <Route path="/teacher/grades" component={() => <Layout><TeacherGradesPage /></Layout>} />
            <Route path="/teacher/timetable" component={() => <Layout><TeacherTimetablePage /></Layout>} />

            {/* Student routes */}
            <Route path="/report-card" component={() => <Layout><ReportCardsPage /></Layout>} />
            <Route path="/my-timetable" component={() => <Layout><StudentTimetablePage /></Layout>} />
            <Route path="/my-attendance" component={() => <Layout><StudentAttendancePage /></Layout>} />
            <Route path="/my-grades" component={() => <Layout><StudentGradesPage /></Layout>} />
            <Route path="/my-fees" component={() => <Layout><StudentFeesPage /></Layout>} />

            {/* Parent routes */}
            <Route path="/children/:studentId" component={({ params }: { params: { studentId: string } }) => <Layout><ParentChildDetailPage studentId={params.studentId} /></Layout>} />
            <Route path="/children" component={() => <Layout><ParentChildrenPage /></Layout>} />
            <Route path="/fee-payments" component={() => <Layout><ParentFeesPage /></Layout>} />

            <Route component={NotFound} />
          </Switch>
          </ModuleVisibilityProvider>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
    </ThemeProvider>
  );
}

export default App;