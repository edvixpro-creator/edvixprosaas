import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { listPublishedContent, type CmsItem } from "@/lib/cms";
const edvixproLogo = `${import.meta.env.BASE_URL}edvixpro-logo.png`;
import dashImg1 from "@assets/Screenshot_2026-06-12_at_12.29.51_AM_1781206894849.png";
import dashImg2 from "@assets/Screenshot_2026-06-12_at_12.38.04_AM_1781206894851.png";
import dashImg3 from "@assets/Screenshot_2026-06-12_at_12.38.41_AM_1781206894852.png";
import dashImg4 from "@assets/Screenshot_2026-06-12_at_12.39.02_AM_1781206894859.png";
import dashImg5 from "@assets/Screenshot_2026-06-12_at_12.40.16_AM_1781206894859.png";
import { motion, useInView, useScroll, useTransform, AnimatePresence } from "framer-motion";
import {
  Users, BookOpen, CheckSquare, Calendar, GraduationCap, DollarSign,
  Briefcase, MessageSquare, Megaphone, Cpu, Share2, Settings,
  Star, ChevronRight, Menu, X, ArrowRight, Play,
  BarChart2, TrendingUp, Shield, Zap, Globe, Award,
  CheckCircle, School, Phone, Mail, MapPin, Twitter,
  Facebook, Linkedin, Instagram, BrainCircuit, Languages,
  Bot, FileText, LineChart, ChevronDown, Sparkles, Clock,
  UserCheck, Building2, PieChart as PieChartIcon
} from "lucide-react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const NAV_PRIMARY = "#1e3a5f";

/* ─── Framer helpers ─── */
function FadeUp({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 32 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function FadeIn({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0 }}
      animate={inView ? { opacity: 1 } : {}}
      transition={{ duration: 0.7, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ─── Navbar ─── */
function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [navItems, setNavItems] = useState<CmsItem[]>([]);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);

  useEffect(() => {
    listPublishedContent("nav").then(items =>
      setNavItems(items.sort((a, b) => a.sortOrder - b.sortOrder))
    );
  }, []);

  const staticLinks = ["Features", "AI Tools", "Portals", "Pricing", "About"];

  return (
    <motion.nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? "bg-white/95 backdrop-blur-md shadow-md" : "bg-transparent"}`}
      initial={{ y: -80 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <a href="#" className="flex items-center">
          <img src={edvixproLogo} alt="EdvixPro" style={{ width: 180, height: "auto" }} />
        </a>
        <div className="hidden md:flex items-center gap-8">
          {staticLinks.map(l => (
            <a key={l} href={`#${l.toLowerCase().replace(" ", "-")}`}
              className="text-sm font-medium text-slate-600 hover:text-[#1e3a5f] transition-colors">
              {l}
            </a>
          ))}
          {navItems.map(item => (
            <a
              key={item.id}
              href={item.canonicalUrl || item.slug ? (item.canonicalUrl || `#${item.slug}`) : "#"}
              className="text-sm font-medium text-slate-600 hover:text-[#1e3a5f] transition-colors"
              target={item.canonicalUrl?.startsWith("http") ? "_blank" : undefined}
              rel={item.canonicalUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
            >
              {item.title}
            </a>
          ))}
          <Link href="/blog" className="text-sm font-medium text-slate-600 hover:text-[#1e3a5f] transition-colors">Blog</Link>
        </div>
        <div className="hidden md:flex items-center gap-3">
          <a href="#" className="text-sm font-medium text-slate-600 hover:text-[#1e3a5f] transition-colors px-4 py-2">Log in</a>
          <a href="#"
            className="text-sm font-semibold text-white px-5 py-2 rounded-xl transition-all hover:shadow-lg hover:-translate-y-0.5"
            style={{ background: NAV_PRIMARY }}>
            Get Started Free
          </a>
        </div>
        <button className="md:hidden p-2" onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="md:hidden bg-white border-t px-6 py-4 space-y-3"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            {staticLinks.map(l => (
              <a key={l} href={`#${l.toLowerCase().replace(" ", "-")}`}
                className="block text-sm font-medium text-slate-600 py-1" onClick={() => setOpen(false)}>{l}</a>
            ))}
            {navItems.map(item => (
              <a
                key={item.id}
                href={item.canonicalUrl || item.slug ? (item.canonicalUrl || `#${item.slug}`) : "#"}
                className="block text-sm font-medium text-slate-600 py-1"
                onClick={() => setOpen(false)}
                target={item.canonicalUrl?.startsWith("http") ? "_blank" : undefined}
                rel={item.canonicalUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
              >
                {item.title}
              </a>
            ))}
            <Link href="/blog" className="block text-sm font-medium text-slate-600 py-1" onClick={() => setOpen(false)}>Blog</Link>
            <div className="pt-2 flex flex-col gap-2">
              <a href="#" className="text-sm font-medium text-center py-2 border rounded-xl">Log in</a>
              <a href="#" className="text-sm font-semibold text-white text-center py-2 rounded-xl"
                style={{ background: NAV_PRIMARY }}>Get Started Free</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}

/* ─── Hero ─── */
const heroStats = [
  { value: "5,000+", label: "Schools" },
  { value: "2M+", label: "Students" },
  { value: "99.9%", label: "Uptime" },
];

const attendanceData = [
  { day: "Mon", present: 94, absent: 6 },
  { day: "Tue", present: 91, absent: 9 },
  { day: "Wed", present: 97, absent: 3 },
  { day: "Thu", present: 89, absent: 11 },
  { day: "Fri", present: 93, absent: 7 },
];

const DASH_SLIDES = [
  { img: dashImg1, label: "School Dashboard",       accent: "#5C6BC0" },
  { img: dashImg2, label: "Attendance Overview",    accent: "#26A69A" },
  { img: dashImg3, label: "Financial Overview",     accent: "#F06292" },
  { img: dashImg4, label: "Curriculum Overview",    accent: "#FFA726" },
  { img: dashImg5, label: "Payroll & Security",     accent: "#AB47BC" },
];

const FLOAT_WIDGETS = [
  { label: "Active Students", value: "2,847", icon: Users,       color: "#5C6BC0", pos: "top-4 -left-10" },
  { label: "Fee Collected",   value: "PKR 48.6K", icon: DollarSign, color: "#26A69A", pos: "top-20 -right-10" },
  { label: "Attendance",      value: "94%",    icon: CheckSquare,  color: "#FFA726", pos: "bottom-24 -left-10" },
];

function MacbookMockup() {
  const [current, setCurrent] = useState(0);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    const t = setInterval(() => {
      setDir(1);
      setCurrent(p => (p + 1) % DASH_SLIDES.length);
    }, 6000);
    return () => clearInterval(t);
  }, []);

  const goTo = (i: number) => { setDir(i > current ? 1 : -1); setCurrent(i); };

  const variants = {
    enter: () => ({ opacity: 0 }),
    center: { opacity: 1 },
    exit:  () => ({ opacity: 0 }),
  };

  return (
    <div className="relative w-full max-w-2xl mx-auto select-none">

      {/* ── Floating animated widgets ───────────────────────────────── */}
      {FLOAT_WIDGETS.map((w, i) => {
        const Icon = w.icon;
        return (
          <motion.div
            key={w.label}
            className={`absolute z-20 hidden lg:flex items-center gap-2 bg-white rounded-2xl shadow-xl px-3 py-2 border border-slate-100 ${w.pos}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: [0, -5, 0] }}
            transition={{
              opacity: { delay: 0.6 + i * 0.15, duration: 0.4 },
              y: { delay: 0.6 + i * 0.15, duration: 3 + i * 0.4, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: `${w.color}18` }}>
              <Icon size={15} style={{ color: w.color }} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-medium leading-none mb-0.5">{w.label}</p>
              <motion.p
                className="text-sm font-black text-slate-800 leading-none"
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 2, repeat: Infinity, delay: i * 0.6, ease: "easeInOut" }}
              >
                {w.value}
              </motion.p>
            </div>
          </motion.div>
        );
      })}

      {/* ── Live pill ────────────────────────────────────────────────── */}
      <motion.div
        className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-white rounded-full px-3 py-1 shadow-lg border border-slate-100"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <motion.div
          className="w-2 h-2 rounded-full bg-emerald-500"
          animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        />
        <span className="text-[11px] font-semibold text-slate-600">Live Dashboard</span>
      </motion.div>

      {/* ── MacBook body ─────────────────────────────────────────────── */}
      <div className="relative mt-4">

        {/* Screen lid */}
        <div
          className="rounded-t-[18px] overflow-hidden shadow-2xl"
          style={{ background: "linear-gradient(180deg, #424245 0%, #1d1d1f 100%)", padding: "8px 8px 0" }}
        >
          {/* Camera row */}
          <div className="flex justify-center py-1.5">
            <div className="relative">
              <div className="w-2 h-2 rounded-full bg-[#3a3a3c] border border-[#2c2c2e]" />
              <div className="absolute inset-[3px] rounded-full bg-[#1a1a1c]" />
            </div>
          </div>

          {/* Screen */}
          <div className="rounded-t-sm overflow-hidden" style={{ background: "#000", aspectRatio: "16/10", position: "relative" }}>
            <AnimatePresence custom={dir} mode="wait">
              <motion.img
                key={current}
                src={DASH_SLIDES[current].img}
                alt={DASH_SLIDES[current].label}
                className="w-full h-full object-cover object-top"
                custom={dir}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.6, ease: "easeInOut" }}
              />
            </AnimatePresence>

            {/* Dot indicators only */}
            <div className="absolute bottom-2 right-3 flex gap-1">
              {DASH_SLIDES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  className="transition-all duration-300 rounded-full"
                  style={{
                    width: i === current ? 16 : 6,
                    height: 6,
                    background: i === current ? DASH_SLIDES[current].accent : "rgba(255,255,255,0.35)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Hinge strip */}
        <div style={{ height: 5, background: "linear-gradient(180deg, #6e6e73 0%, #3a3a3c 100%)" }} />

        {/* Base / keyboard */}
        <div
          className="rounded-b-[14px] relative"
          style={{ background: "linear-gradient(180deg, #d2d2d7 0%, #b8b8be 100%)", padding: "10px 18px 10px" }}
        >
          <div className="flex flex-col gap-[3px] mb-2 opacity-40">
            {[10, 11, 10, 3].map((count, row) => (
              <div key={row} className="flex justify-center gap-[3px]">
                {Array.from({ length: count }).map((_, k) => (
                  <div key={k} className="rounded-sm" style={{ width: 22, height: 5, background: "#a0a0a8" }} />
                ))}
              </div>
            ))}
          </div>
          <div className="mx-auto rounded-[6px] border" style={{ width: "36%", height: 28, background: "#c4c4ca", borderColor: "#adadb3" }} />
        </div>

        {/* Foot */}
        <div className="rounded-b-[6px]" style={{ height: 4, background: "linear-gradient(180deg, #9a9a9e 0%, #c8c8cc 100%)" }} />

        {/* Ambient glow */}
        <div
          className="absolute -inset-6 -z-10 rounded-3xl opacity-25 blur-3xl transition-all duration-700"
          style={{ background: `radial-gradient(ellipse, ${DASH_SLIDES[current].accent}, transparent 70%)` }}
        />
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden pt-16">
      {/* Background */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, #f0f4ff 0%, #e8eef7 50%, #f5f8ff 100%)" }} />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full opacity-[0.07] -translate-y-1/3 translate-x-1/4"
          style={{ background: NAV_PRIMARY }} />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full opacity-[0.05] translate-y-1/3 -translate-x-1/4"
          style={{ background: NAV_PRIMARY }} />
        {/* Grid pattern */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.03]">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke={NAV_PRIMARY} strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-20 grid lg:grid-cols-2 gap-12 items-center">
        {/* Left */}
        <div>
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6 border"
            style={{ background: `${NAV_PRIMARY}10`, borderColor: `${NAV_PRIMARY}30`, color: NAV_PRIMARY }}
          >
            <Sparkles size={12} /> AI-Powered School ERP Platform
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
            className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.1] text-slate-900 mb-6"
          >
            Run Your{" "}
            <span className="relative">
              <span style={{ color: NAV_PRIMARY }}>Entire School</span>
              <svg className="absolute -bottom-1 left-0 w-full" height="6" viewBox="0 0 200 6">
                <path d="M0 5 Q50 0 100 3 Q150 6 200 2" stroke={NAV_PRIMARY} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.4" />
              </svg>
            </span>{" "}
            from One Smart Platform
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
            className="text-lg text-slate-500 mb-8 leading-relaxed max-w-lg"
          >
            AI-powered School ERP for Admissions, Attendance, Exams, Fees, HR, Payroll, PTM, and Communication — all in one place.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-wrap gap-3 mb-10"
          >
            <a href="#"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white font-semibold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
              style={{ background: NAV_PRIMARY }}>
              Get Started Free <ArrowRight size={16} />
            </a>
            <a href="#"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold border-2 text-slate-700 hover:border-[#1e3a5f] hover:text-[#1e3a5f] transition-all bg-white"
              style={{ borderColor: "#e2e8f0" }}>
              <Play size={15} className="fill-current" /> Watch Demo
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.5 }}
            className="flex gap-8"
          >
            {heroStats.map((s, i) => (
              <div key={s.label}>
                <p className="text-2xl font-black" style={{ color: NAV_PRIMARY }}>{s.value}</p>
                <p className="text-sm text-slate-400">{s.label}</p>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Right */}
        <motion.div
          initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <MacbookMockup />
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-slate-400"
        animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}
      >
        <span className="text-xs">Scroll</span>
        <ChevronDown size={16} />
      </motion.div>
    </section>
  );
}

/* ─── Pain / Solution ─── */
const pains = [
  { icon: FileText, label: "Manual attendance sheets", color: "#ef4444" },
  { icon: DollarSign, label: "Fee collection errors", color: "#f59e0b" },
  { icon: GraduationCap, label: "Paper-based exams", color: "#ef4444" },
  { icon: MessageSquare, label: "Communication gaps", color: "#f59e0b" },
  { icon: Briefcase, label: "Payroll mistakes", color: "#ef4444" },
];

function PainSection() {
  return (
    <section className="py-24 bg-white" id="features">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Pain side */}
          <FadeUp>
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-red-500 mb-3">The Problem</p>
              <h2 className="text-3xl font-black text-slate-900 mb-4">Schools are drowning in manual work</h2>
              <p className="text-slate-500 mb-8">Every day, school administrators spend hours on tasks that should take minutes. The result? Errors, stress, and frustrated parents.</p>
              <div className="space-y-3">
                {pains.map(({ icon: Icon, label, color }, i) => (
                  <motion.div
                    key={label}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-center gap-3 p-3 rounded-xl bg-red-50 border border-red-100"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-sm">
                      <Icon size={15} style={{ color }} />
                    </div>
                    <span className="text-sm font-medium text-slate-700">{label}</span>
                    <X size={14} className="ml-auto text-red-400" />
                  </motion.div>
                ))}
              </div>
            </div>
          </FadeUp>

          {/* Solution side */}
          <FadeUp delay={0.2}>
            <div className="relative">
              <div className="absolute -inset-2 rounded-3xl opacity-10 blur-xl" style={{ background: NAV_PRIMARY }} />
              <div className="relative rounded-2xl p-8 text-white" style={{ background: `linear-gradient(135deg, ${NAV_PRIMARY}, #2d5a8e)` }}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <Sparkles size={20} className="text-white" />
                  </div>
                  <div>
                    <p className="text-xs text-white/60 font-medium">The Solution</p>
                    <h3 className="text-xl font-black">Meet EdvixPro</h3>
                  </div>
                </div>
                <p className="text-white/80 mb-6 text-sm leading-relaxed">
                  One AI-powered platform that handles everything — from the first student admission to end-of-year reports. No more manual work, no more errors.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    "Automated Attendance", "Digital Fee Collection",
                    "Online Exams", "Instant Notifications",
                    "AI-Generated Reports", "Smart Payroll"
                  ].map((item) => (
                    <div key={item} className="flex items-center gap-2 text-sm">
                      <CheckCircle size={13} className="text-green-300 shrink-0" />
                      <span className="text-white/90">{item}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-6 pt-6 border-t border-white/20 flex items-center justify-between">
                  <span className="text-sm text-white/70">Setup in under 24 hours</span>
                  <a href="#" className="text-sm font-semibold text-white flex items-center gap-1 hover:gap-2 transition-all">
                    Learn more <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            </div>
          </FadeUp>
        </div>
      </div>
    </section>
  );
}

/* ─── Features ─── */
const features = [
  { icon: Users, label: "Student Management", desc: "Complete student lifecycle from admission to graduation with profiles, documents, and history.", color: "#3b82f6" },
  { icon: BookOpen, label: "Admission System", desc: "Online admission portal with application tracking, fee payment, and automated confirmations.", color: "#8b5cf6" },
  { icon: CheckSquare, label: "Attendance System", desc: "Biometric, RFID, or manual attendance with real-time alerts to parents via SMS and email.", color: "#10b981" },
  { icon: Calendar, label: "Timetable Management", desc: "Drag-and-drop timetable builder with conflict detection and teacher schedule management.", color: "#f59e0b" },
  { icon: GraduationCap, label: "Examination System", desc: "Online and offline exam management, result processing, and AI-powered report card generation.", color: "#ef4444" },
  { icon: DollarSign, label: "Fee & Accounting", desc: "Flexible fee structures, online payment gateway, challan generation, and financial reports.", color: "#06b6d4" },
  { icon: Briefcase, label: "HR & Payroll", desc: "Staff onboarding, attendance-linked payroll, salary slips, and tax calculations automatically.", color: "#ec4899" },
  { icon: MessageSquare, label: "PTM Module", desc: "Schedule parent-teacher meetings, send reminders, and track meeting outcomes digitally.", color: "#14b8a6" },
  { icon: Megaphone, label: "Circulars & Communication", desc: "Broadcast circulars, announcements, and urgent alerts to all parents, staff, or specific groups.", color: "#f97316" },
  { icon: Cpu, label: "AI Integration Module", desc: "AI-generated circulars, report cards, performance analysis, and intelligent chatbot assistant.", color: "#6366f1" },
  { icon: Share2, label: "Affiliate Marketing", desc: "Built-in affiliate program to grow your platform adoption with referral tracking and payouts.", color: "#84cc16" },
  { icon: Settings, label: "Campus Settings", desc: "Full customization of logo, colors, academic year, grading system, and module permissions.", color: "#64748b" },
];

function Features() {
  return (
    <section className="py-24 bg-slate-50" id="features">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            Full Feature Suite
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Everything your school needs</h2>
          <p className="text-slate-500 max-w-xl mx-auto">12 powerful modules that cover every aspect of school management — designed for the modern institution.</p>
        </FadeUp>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {features.map(({ icon: Icon, label, desc, color }, i) => (
            <FadeUp key={label} delay={i * 0.04}>
              <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all group cursor-pointer h-full">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform"
                  style={{ background: `${color}15` }}>
                  <Icon size={20} style={{ color }} />
                </div>
                <h3 className="font-bold text-slate-900 text-sm mb-2">{label}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── AI Section ─── */
const aiFeatures = [
  { icon: FileText, label: "AI Circular Generator", desc: "Generate professional circulars in English and Urdu instantly with AI.", color: "#6366f1" },
  { icon: BarChart2, label: "AI Report Writing", desc: "Auto-generate detailed student progress reports in seconds.", color: "#8b5cf6" },
  { icon: LineChart, label: "Student Performance Analysis", desc: "Identify at-risk students and top performers with predictive analytics.", color: "#3b82f6" },
  { icon: Languages, label: "Urdu English Translation", desc: "Seamlessly translate all documents between Urdu and English.", color: "#10b981" },
  { icon: Bot, label: "AI Chat Assistant", desc: "24/7 intelligent assistant answering queries for staff and parents.", color: "#f59e0b" },
];

function AISection() {
  return (
    <section className="py-24 relative overflow-hidden" id="ai-tools"
      style={{ background: `linear-gradient(135deg, ${NAV_PRIMARY} 0%, #162d4a 100%)` }}>
      <div className="absolute inset-0 opacity-5">
        <svg className="w-full h-full">
          <defs>
            <pattern id="dots" width="30" height="30" patternUnits="userSpaceOnUse">
              <circle cx="15" cy="15" r="1.5" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dots)" />
        </svg>
      </div>
      <div className="absolute top-0 right-0 w-96 h-96 rounded-full opacity-10 blur-3xl bg-blue-300 -translate-y-1/2 translate-x-1/3" />

      <div className="relative max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-4 bg-white/10 text-white/80 border border-white/20">
            <BrainCircuit size={12} /> Powered by Artificial Intelligence
          </div>
          <h2 className="text-4xl font-black text-white mb-4">AI That Runs Your School Smarter</h2>
          <p className="text-white/60 max-w-xl mx-auto">Stop spending hours writing reports and circulars. EdvixPro's AI handles the busywork so your team focuses on education.</p>
        </FadeUp>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {aiFeatures.map(({ icon: Icon, label, desc, color }, i) => (
            <FadeUp key={label} delay={i * 0.08}>
              <div className="rounded-2xl p-5 border border-white/10 bg-white/5 backdrop-blur hover:bg-white/10 transition-all group h-full">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: `${color}30` }}>
                  <Icon size={20} style={{ color }} />
                </div>
                <h3 className="font-bold text-white text-sm mb-2">{label}</h3>
                <p className="text-xs text-white/50 leading-relaxed">{desc}</p>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Portals ─── */
const portals = [
  {
    title: "Parent Portal", icon: Users, color: "#3b82f6", bg: "#eff6ff",
    features: ["Real-time attendance alerts", "Fee payment & history", "Exam results & grades", "Direct teacher messaging", "School circulars & events"],
    tagline: "Stay connected with your child's progress"
  },
  {
    title: "Teacher Portal", icon: Briefcase, color: "#10b981", bg: "#f0fdf4",
    features: ["Digital attendance marking", "Grade entry & report cards", "Class timetable", "AI-assisted lesson plans", "Student performance analytics"],
    tagline: "Teach more, administer less"
  },
  {
    title: "Student Portal", icon: GraduationCap, color: "#8b5cf6", bg: "#faf5ff",
    features: ["My timetable & schedule", "View attendance records", "Download results & reports", "Fee payment history", "School announcements"],
    tagline: "Everything a student needs, in one place"
  },
];

function Portals() {
  return (
    <section className="py-24 bg-white" id="portals">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            Role-Based Portals
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">A dedicated experience for every role</h2>
          <p className="text-slate-500 max-w-xl mx-auto">Parents, teachers, and students each get their own tailored portal — designed for their specific needs.</p>
        </FadeUp>
        <div className="grid md:grid-cols-3 gap-6">
          {portals.map(({ title, icon: Icon, color, bg, features, tagline }, i) => (
            <FadeUp key={title} delay={i * 0.12}>
              <div className="rounded-2xl border overflow-hidden hover:shadow-xl transition-all hover:-translate-y-1 h-full" style={{ borderColor: `${color}30` }}>
                <div className="p-6" style={{ background: bg }}>
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ background: `${color}20` }}>
                    <Icon size={22} style={{ color }} />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 mb-1">{title}</h3>
                  <p className="text-sm text-slate-500">{tagline}</p>
                </div>
                <div className="p-6 bg-white">
                  <ul className="space-y-2.5">
                    {features.map(f => (
                      <li key={f} className="flex items-center gap-2.5 text-sm text-slate-600">
                        <CheckCircle size={14} style={{ color }} className="shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <a href="#" className="mt-5 flex items-center gap-1.5 text-sm font-semibold hover:gap-2.5 transition-all" style={{ color }}>
                    Explore {title} <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Dashboard Preview ─── */
const feeData = [
  { month: "Aug", collected: 420000, pending: 80000 },
  { month: "Sep", collected: 380000, pending: 120000 },
  { month: "Oct", collected: 450000, pending: 50000 },
  { month: "Nov", collected: 410000, pending: 90000 },
  { month: "Dec", collected: 480000, pending: 20000 },
];

const pieData = [
  { name: "Science", value: 35, color: "#3b82f6" },
  { name: "Commerce", value: 28, color: "#10b981" },
  { name: "Arts", value: 22, color: "#f59e0b" },
  { name: "Other", value: 15, color: "#8b5cf6" },
];

function DashboardSection() {
  return (
    <section className="py-24 bg-slate-50" id="dashboard">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            Powerful Dashboards
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Data-driven school management</h2>
          <p className="text-slate-500 max-w-xl mx-auto">Real-time insights across every dimension of your school — at a glance.</p>
        </FadeUp>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Admin Dashboard */}
          <FadeUp delay={0}>
            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden h-full">
              <div className="px-5 py-4 border-b flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Admin Dashboard</p>
                  <p className="font-bold text-slate-900">School Overview</p>
                </div>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${NAV_PRIMARY}12` }}>
                  <Building2 size={15} style={{ color: NAV_PRIMARY }} />
                </div>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {[
                    { label: "Total Students", value: "1,247", trend: "+12%", up: true },
                    { label: "Active Staff", value: "89", trend: "+3%", up: true },
                    { label: "Avg Attendance", value: "94%", trend: "-1%", up: false },
                    { label: "Revenue (Nov)", value: "₨ 4.8M", trend: "+8%", up: true },
                  ].map(s => (
                    <div key={s.label} className="bg-slate-50 rounded-xl p-3">
                      <p className="text-[10px] text-slate-400 mb-0.5">{s.label}</p>
                      <p className="text-base font-bold text-slate-900 leading-none">{s.value}</p>
                      <p className={`text-[10px] mt-1 font-semibold ${s.up ? "text-green-600" : "text-red-500"}`}>{s.trend} this month</p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] font-semibold text-slate-400 mb-2">Student Distribution by Stream</p>
                <div className="flex items-center gap-4">
                  <PieChart width={90} height={90}>
                    <Pie data={pieData} cx={40} cy={40} innerRadius={25} outerRadius={42} paddingAngle={2} dataKey="value">
                      {pieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                    </Pie>
                  </PieChart>
                  <div className="space-y-1.5">
                    {pieData.map(d => (
                      <div key={d.name} className="flex items-center gap-1.5 text-[10px]">
                        <div className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                        <span className="text-slate-500">{d.name}</span>
                        <span className="font-bold text-slate-700 ml-auto">{d.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </FadeUp>

          {/* HR Dashboard */}
          <FadeUp delay={0.1}>
            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden h-full">
              <div className="px-5 py-4 border-b flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">HR Dashboard</p>
                  <p className="font-bold text-slate-900">Staff & Payroll</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center">
                  <UserCheck size={15} className="text-purple-600" />
                </div>
              </div>
              <div className="p-5">
                <div className="space-y-3 mb-4">
                  {[
                    { label: "Teaching Staff", value: 64, total: 70, color: "#6366f1" },
                    { label: "Non-Teaching", value: 20, total: 25, color: "#10b981" },
                    { label: "On Leave Today", value: 4, total: 89, color: "#f59e0b" },
                  ].map(({ label, value, total, color }) => (
                    <div key={label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500">{label}</span>
                        <span className="font-bold text-slate-700">{value}/{total}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${(value / total) * 100}%`, background: color }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-4 border border-purple-100">
                  <p className="text-[11px] font-semibold text-purple-700 mb-2">November Payroll Summary</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { k: "Total Payable", v: "₨ 3.2M" },
                      { k: "Disbursed", v: "₨ 3.2M" },
                      { k: "Deductions", v: "₨ 180K" },
                      { k: "Advances", v: "₨ 45K" },
                    ].map(({ k, v }) => (
                      <div key={k}>
                        <p className="text-[9px] text-purple-400 uppercase tracking-wider">{k}</p>
                        <p className="text-sm font-bold text-purple-900">{v}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </FadeUp>

          {/* Academic Dashboard */}
          <FadeUp delay={0.2}>
            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden h-full">
              <div className="px-5 py-4 border-b flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Academic Dashboard</p>
                  <p className="font-bold text-slate-900">Fee Collection</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center">
                  <PieChartIcon size={15} className="text-green-600" />
                </div>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {[
                    { label: "Collected", value: "₨ 4.8M", color: "text-green-600" },
                    { label: "Pending", value: "₨ 0.2M", color: "text-amber-600" },
                  ].map(s => (
                    <div key={s.label} className="bg-slate-50 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-slate-400 mb-0.5">{s.label}</p>
                      <p className={`text-sm font-black ${s.color}`}>{s.value}</p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] font-semibold text-slate-400 mb-2">5-Month Collection Trend</p>
                <ResponsiveContainer width="100%" height={100}>
                  <BarChart data={feeData} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                    <XAxis dataKey="month" tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis hide />
                    <Tooltip contentStyle={{ fontSize: 10, padding: "4px 8px" }} formatter={(v: number) => `₨ ${(v / 1000).toFixed(0)}K`} />
                    <Bar dataKey="collected" fill={NAV_PRIMARY} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="pending" fill="#fbbf24" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </FadeUp>
        </div>
      </div>
    </section>
  );
}

/* ─── How It Works ─── */
const steps = [
  { n: "01", icon: School, title: "Sign Up", desc: "Create your EdvixPro account in 2 minutes. No credit card required to start." },
  { n: "02", icon: Settings, title: "Setup Your School", desc: "Configure your school name, logo, academic year, classes, and subjects." },
  { n: "03", icon: Users, title: "Add Staff & Students", desc: "Import or manually add your staff and students. Bulk CSV import supported." },
  { n: "04", icon: Zap, title: "Go Live", desc: "Activate modules and go live. Your school is fully digital in under 24 hours." },
];

function HowItWorks() {
  return (
    <section className="py-24 bg-white" id="about">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            Quick Setup
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Up and running in 4 steps</h2>
          <p className="text-slate-500 max-w-xl mx-auto">No technical expertise needed. Our onboarding team guides you through every step.</p>
        </FadeUp>
        <div className="relative">
          {/* Connector line */}
          <div className="hidden lg:block absolute top-10 left-[12.5%] right-[12.5%] h-0.5 bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map(({ n, icon: Icon, title, desc }, i) => (
              <FadeUp key={n} delay={i * 0.1}>
                <div className="text-center relative">
                  <div className="relative inline-block mb-5">
                    <div className="w-20 h-20 rounded-2xl border-2 flex items-center justify-center mx-auto shadow-sm bg-white"
                      style={{ borderColor: `${NAV_PRIMARY}30` }}>
                      <Icon size={28} style={{ color: NAV_PRIMARY }} />
                    </div>
                    <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full text-white text-[10px] font-black flex items-center justify-center"
                      style={{ background: NAV_PRIMARY }}>
                      {n.slice(1)}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 mb-2">{title}</h3>
                  <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Testimonials ─── */
const testimonials = [
  {
    name: "Dr. Zainab Mirza",
    role: "Principal, Beacon Grammar School",
    city: "Lahore",
    quote: "EdvixPro transformed our entire school administration. The AI circular generator alone saves our staff 3 hours every week. I can't imagine going back to the old way.",
    rating: 5,
    initials: "ZM",
    color: "#3b82f6",
  },
  {
    name: "Muhammad Tariq",
    role: "Director, Al-Huda Academy Network",
    city: "Karachi",
    quote: "We manage 4 campuses from one dashboard. Fee collection improved by 40% in the first month. The parent portal has dramatically reduced phone calls to our office.",
    rating: 5,
    initials: "MT",
    color: NAV_PRIMARY,
  },
  {
    name: "Mrs. Sadia Aslam",
    role: "Admin Head, City Convent School",
    city: "Islamabad",
    quote: "The payroll module is perfect. Salary processing that took 2 days now takes 20 minutes. EdvixPro's support team is always available and incredibly helpful.",
    rating: 5,
    initials: "SA",
    color: "#10b981",
  },
];

function Testimonials() {
  return (
    <section className="py-24 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            Trusted by Schools
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Loved by school administrators</h2>
          <p className="text-slate-500 max-w-xl mx-auto">Real results from real schools across Pakistan and beyond.</p>
        </FadeUp>
        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map(({ name, role, city, quote, rating, initials, color }, i) => (
            <FadeUp key={name} delay={i * 0.12}>
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-all h-full flex flex-col">
                <div className="flex gap-1 mb-4">
                  {Array(rating).fill(0).map((_, j) => (
                    <Star key={j} size={14} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-slate-600 text-sm leading-relaxed flex-1 mb-6">"{quote}"</p>
                <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-black"
                    style={{ background: color }}>
                    {initials}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{name}</p>
                    <p className="text-xs text-slate-400">{role} · {city}</p>
                  </div>
                </div>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Pricing ─── */
const plans = [
  {
    name: "Starter", price: "₨ 4,999", period: "/month", popular: false,
    desc: "Perfect for small schools getting started with digital management.",
    color: "#64748b",
    features: ["Up to 300 students", "5 staff accounts", "Student & fee management", "Attendance system", "Parent portal", "Basic reports", "Email support"],
  },
  {
    name: "Professional", price: "₨ 9,999", period: "/month", popular: true,
    desc: "The complete solution for growing schools with advanced needs.",
    color: NAV_PRIMARY,
    features: ["Up to 1,500 students", "Unlimited staff accounts", "All Starter features", "Examination system", "HR & Payroll", "AI integration module", "PTM module", "SMS & Email notifications", "Priority support"],
  },
  {
    name: "Enterprise", price: "Custom", period: "", popular: false,
    desc: "For large school networks and campuses with custom requirements.",
    color: "#7c3aed",
    features: ["Unlimited students", "Multi-campus dashboard", "All Professional features", "Custom branding", "API access", "Dedicated account manager", "On-site training", "SLA guarantee", "Custom integrations"],
  },
];

function Pricing() {
  return (
    <section className="py-24 bg-white" id="pricing">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            Simple Pricing
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Plans for every school</h2>
          <p className="text-slate-500 max-w-xl mx-auto">No hidden fees. Start free, scale as you grow.</p>
        </FadeUp>
        <div className="grid md:grid-cols-3 gap-6 items-start">
          {plans.map(({ name, price, period, popular, desc, color, features }, i) => (
            <FadeUp key={name} delay={i * 0.12}>
              <div className={`rounded-2xl border overflow-hidden transition-all ${popular ? "shadow-2xl scale-[1.02]" : "shadow-sm hover:shadow-md"} h-full`}
                style={{ borderColor: popular ? color : "#e2e8f0" }}>
                {popular && (
                  <div className="text-center py-2 text-xs font-black text-white tracking-wider uppercase"
                    style={{ background: color }}>
                    Most Popular
                  </div>
                )}
                <div className="p-7">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}15` }}>
                      <Award size={14} style={{ color }} />
                    </div>
                    <span className="font-bold text-slate-900">{name}</span>
                  </div>
                  <div className="flex items-end gap-1 mb-2">
                    <span className="text-3xl font-black" style={{ color }}>{price}</span>
                    <span className="text-sm text-slate-400 pb-1">{period}</span>
                  </div>
                  <p className="text-sm text-slate-500 mb-6">{desc}</p>
                  <a href="#"
                    className={`w-full block text-center py-3 rounded-xl text-sm font-bold transition-all hover:-translate-y-0.5 mb-6 ${popular ? "text-white shadow-lg hover:shadow-xl" : "border-2 hover:text-white"}`}
                    style={popular ? { background: color } : { borderColor: color, color, ["--hover-bg" as any]: color }}
                    onMouseEnter={(e) => !popular && ((e.target as HTMLElement).style.background = color, (e.target as HTMLElement).style.color = "white")}
                    onMouseLeave={(e) => !popular && ((e.target as HTMLElement).style.background = "", (e.target as HTMLElement).style.color = color)}
                  >
                    Get Started Free
                  </a>
                  <ul className="space-y-2.5">
                    {features.map(f => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                        <CheckCircle size={14} className="mt-0.5 shrink-0" style={{ color }} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </FadeUp>
          ))}
        </div>
        <FadeIn className="mt-10 text-center">
          <p className="text-sm text-slate-400">All plans include a 14-day free trial · No credit card required · Cancel anytime</p>
        </FadeIn>
      </div>
    </section>
  );
}

/* ─── Final CTA ─── */
function FinalCTA() {
  return (
    <section className="py-24 relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${NAV_PRIMARY} 0%, #0f2340 100%)` }}>
      <div className="absolute inset-0 opacity-5">
        <svg className="w-full h-full">
          <defs>
            <pattern id="dots2" width="30" height="30" patternUnits="userSpaceOnUse">
              <circle cx="15" cy="15" r="1.5" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#dots2)" />
        </svg>
      </div>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-10 blur-3xl bg-blue-400" />
      <div className="relative max-w-3xl mx-auto px-6 text-center">
        <FadeUp>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6 bg-white/10 text-white/80 border border-white/20">
            <Clock size={12} /> Get started in under 24 hours
          </div>
          <h2 className="text-4xl sm:text-5xl font-black text-white mb-6 leading-tight">
            Ready to Digitize<br />Your School?
          </h2>
          <p className="text-white/60 text-lg mb-10 max-w-lg mx-auto leading-relaxed">
            Join 5,000+ schools that have already made the switch to EdvixPro. Your students, staff, and parents will thank you.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <a href="#"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-[#1e3a5f] font-black bg-white shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all text-sm">
              Get Started Free <ArrowRight size={16} />
            </a>
            <a href="#"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl text-white font-semibold border-2 border-white/30 hover:border-white hover:bg-white/10 transition-all text-sm">
              <Play size={15} /> Book a Demo
            </a>
          </div>
          <p className="mt-6 text-sm text-white/40">No credit card required · 14-day free trial · Cancel anytime</p>
        </FadeUp>
      </div>
    </section>
  );
}

/* ─── CMS Blog Preview ─── */
function CmsBlogPreview() {
  const [posts, setPosts] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listPublishedContent("post").then(data => {
      setPosts(data.slice(0, 3));
      setLoading(false);
    });
  }, []);

  if (!loading && posts.length === 0) return null;

  return (
    <section className="py-24 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6">
        <FadeUp className="text-center mb-16">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            From Our Blog
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Latest insights & updates</h2>
          <p className="text-slate-500 max-w-xl mx-auto">Expert guides, product news, and school management tips from the EdvixPro team.</p>
        </FadeUp>

        {loading ? (
          <div className="grid md:grid-cols-3 gap-6">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-pulse">
                <div className="aspect-video bg-slate-100" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-slate-100 rounded w-3/4" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-full" />
                  <div className="h-3 bg-slate-100 rounded w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {posts.map((post, i) => (
              <FadeUp key={post.id} delay={i * 0.1}>
                <Link href={`/blog/${post.id}`} className="group block bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden h-full">
                    {post.coverImageUrl ? (
                      <div className="aspect-video overflow-hidden bg-slate-100">
                        <img src={post.coverImageUrl} alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      </div>
                    ) : (
                      <div className="aspect-video flex items-center justify-center" style={{ background: `${NAV_PRIMARY}08` }}>
                        <FileText size={36} style={{ color: `${NAV_PRIMARY}30` }} />
                      </div>
                    )}
                    <div className="p-6">
                      <h3 className="font-black text-slate-900 text-lg leading-snug mb-2 group-hover:text-[#1e3a5f] transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                      {post.excerpt && (
                        <p className="text-sm text-slate-500 leading-relaxed line-clamp-2 mb-4">{post.excerpt}</p>
                      )}
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{post.author || "EdvixPro Team"}</span>
                        {post.publishedAt && (
                          <span>{new Date(post.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                        )}
                      </div>
                    </div>
                </Link>
              </FadeUp>
            ))}
          </div>
        )}

        <FadeIn className="text-center mt-10">
          <Link href="/blog" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold border-2 transition-all hover:-translate-y-0.5"
            style={{ borderColor: NAV_PRIMARY, color: NAV_PRIMARY }}>
            View all articles <ChevronRight size={14} />
          </Link>
        </FadeIn>
      </div>
    </section>
  );
}

/* ─── CMS FAQ Section ─── */
function CmsFaqSection() {
  const [faqs, setFaqs] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    listPublishedContent("faq").then(data => {
      setFaqs(data);
      setLoading(false);
    });
  }, []);

  if (!loading && faqs.length === 0) return null;

  const toggleFaq = (id: string) => setOpen(prev => prev === id ? null : id);

  return (
    <section className="py-24 bg-white">
      <div className="max-w-3xl mx-auto px-6">
        <FadeUp className="text-center mb-14">
          <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4"
            style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
            FAQ
          </span>
          <h2 className="text-4xl font-black text-slate-900 mb-4">Frequently asked questions</h2>
          <p className="text-slate-500 max-w-xl mx-auto">Everything you need to know about EdvixPro. Can't find the answer? <a href="mailto:hello@edvixpro.com" className="underline" style={{ color: NAV_PRIMARY }}>Contact us</a>.</p>
        </FadeUp>

        {loading ? (
          <div className="space-y-3">
            {Array(5).fill(0).map((_, i) => (
              <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <FadeUp key={faq.id} delay={i * 0.05}>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    onClick={() => toggleFaq(faq.id)}
                    aria-expanded={open === faq.id}
                  >
                    <span className="font-semibold text-slate-900 text-sm leading-snug">{faq.title}</span>
                    <ChevronDown
                      size={16}
                      className="shrink-0 transition-transform duration-300 text-slate-400"
                      style={{ transform: open === faq.id ? "rotate(180deg)" : "rotate(0deg)" }}
                    />
                  </button>
                  {open === faq.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      <div className="px-6 pb-5 border-t border-slate-100 pt-4">
                        {faq.body ? (
                          <div className="text-sm text-slate-600 leading-relaxed prose prose-sm max-w-none"
                            dangerouslySetInnerHTML={{ __html: faq.body }} />
                        ) : (
                          <p className="text-sm text-slate-600 leading-relaxed">{faq.excerpt}</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </div>
              </FadeUp>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ─── Footer ─── */
function Footer() {
  const [navItems, setNavItems] = useState<CmsItem[]>([]);

  useEffect(() => {
    listPublishedContent("nav").then(items =>
      setNavItems([...items].sort((a, b) => a.sortOrder - b.sortOrder))
    );
  }, []);

  const staticFeatures = ["Student Management", "Fee & Accounting", "HR & Payroll", "Examination System", "AI Integration", "Affiliate Marketing"];
  const staticCompany = ["About EdvixPro", "Careers", "Press Kit", "Partners", "Affiliate Program"];

  return (
    <footer className="bg-slate-900 text-white pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/10">
                <School size={16} className="text-white" />
              </div>
              <span className="font-black text-lg tracking-wider uppercase">EdvixPro</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed mb-5">
              AI-powered School ERP trusted by 5,000+ institutions. Making school management smarter, faster, and simpler.
            </p>
            <div className="flex gap-3">
              {[Twitter, Facebook, Linkedin, Instagram].map((Icon, i) => (
                <a key={i} href="#" className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                  <Icon size={14} className="text-white/70" />
                </a>
              ))}
            </div>
          </div>

          {/* Features column */}
          <div>
            <h4 className="font-bold text-sm mb-4 text-white">Features</h4>
            <ul className="space-y-2.5">
              {staticFeatures.map(l => (
                <li key={l}><a href="#" className="text-sm text-slate-400 hover:text-white transition-colors">{l}</a></li>
              ))}
            </ul>
          </div>

          {/* Company column — static links + CMS nav items + Blog */}
          <div>
            <h4 className="font-bold text-sm mb-4 text-white">Company</h4>
            <ul className="space-y-2.5">
              {staticCompany.map(l => (
                <li key={l}><a href="#" className="text-sm text-slate-400 hover:text-white transition-colors">{l}</a></li>
              ))}
              {navItems.map(item => (
                <li key={item.id}>
                  <a
                    href={item.canonicalUrl || (item.slug ? `#${item.slug}` : "#")}
                    className="text-sm text-slate-400 hover:text-white transition-colors"
                    target={item.canonicalUrl?.startsWith("http") ? "_blank" : undefined}
                    rel={item.canonicalUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                  >
                    {item.title}
                  </a>
                </li>
              ))}
              <li>
                <Link href="/blog" className="text-sm text-slate-400 hover:text-white transition-colors">Blog &amp; Updates</Link>
              </li>
            </ul>
          </div>

          {/* Contact column */}
          <div>
            <h4 className="font-bold text-sm mb-4 text-white">Contact</h4>
            <ul className="space-y-3">
              {[
                { icon: Phone, text: "+92 300 1234567" },
                { icon: Mail, text: "hello@edvixpro.com" },
                { icon: MapPin, text: "Lahore, Pakistan" },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2 text-sm text-slate-400">
                  <Icon size={13} className="text-slate-500 shrink-0" /> {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500">&copy; {new Date().getFullYear()} EdvixPro. All rights reserved.</p>
          <div className="flex gap-5">
            {["Privacy Policy", "Terms of Service", "Cookie Policy"].map(l => (
              <a key={l} href="#" className="text-xs text-slate-500 hover:text-white transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ─── Stats Banner ─── */
function StatsBanner() {
  const stats = [
    { icon: School, label: "Schools Using EdvixPro", value: "5,000+", color: "#3b82f6" },
    { icon: Users, label: "Active Students", value: "2M+", color: "#10b981" },
    { icon: TrendingUp, label: "Avg Revenue Increase", value: "38%", color: "#f59e0b" },
    { icon: Clock, label: "Admin Time Saved/Week", value: "12 hrs", color: "#8b5cf6" },
    { icon: Shield, label: "Data Security", value: "ISO 27001", color: "#ef4444" },
    { icon: Globe, label: "Countries Active", value: "8+", color: "#06b6d4" },
  ];
  return (
    <section className="py-14 border-y border-slate-100 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 text-center">
          {stats.map(({ icon: Icon, label, value, color }, i) => (
            <FadeIn key={label} delay={i * 0.06}>
              <div>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2" style={{ background: `${color}12` }}>
                  <Icon size={18} style={{ color }} />
                </div>
                <p className="text-2xl font-black text-slate-900">{value}</p>
                <p className="text-xs text-slate-400 mt-0.5">{label}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Main Page ─── */
export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Hero />
      <StatsBanner />
      <PainSection />
      <Features />
      <AISection />
      <Portals />
      <DashboardSection />
      <HowItWorks />
      <Testimonials />
      <CmsBlogPreview />
      <Pricing />
      <CmsFaqSection />
      <FinalCTA />
      <Footer />
    </div>
  );
}
