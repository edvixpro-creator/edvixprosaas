import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import {
  db,
  staffTable,
  staffAttendanceTable,
  payrollRecordsTable,
  securityHoldsTable,
  loansTable,
  jobPostingsTable,
  applicationsTable,
  interviewsTable,
} from "@workspace/db";
import { requireAuth, getCtx } from "../lib/auth";

const router: IRouter = Router();

function getDayOfYear(dateStr: string): number {
  const d = new Date(dateStr);
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

function birthdayDaysFromNow(dobStr: string | null): number | null {
  if (!dobStr) return null;
  try {
    const today = new Date();
    const [, mm, dd] = dobStr.split("-");
    if (!mm || !dd) return null;
    const thisYear = new Date(today.getFullYear(), parseInt(mm) - 1, parseInt(dd));
    if (thisYear < today) thisYear.setFullYear(today.getFullYear() + 1);
    return Math.round((thisYear.getTime() - today.getTime()) / 86400000);
  } catch { return null; }
}

function anniversaryDaysFromNow(joinedAt: Date | string): number | null {
  try {
    const joined = new Date(joinedAt);
    const today = new Date();
    const thisYear = new Date(today.getFullYear(), joined.getMonth(), joined.getDate());
    if (thisYear < today) thisYear.setFullYear(today.getFullYear() + 1);
    const days = Math.round((thisYear.getTime() - today.getTime()) / 86400000);
    return days;
  } catch { return null; }
}

function yearsSince(joinedAt: Date | string): number {
  const joined = new Date(joinedAt);
  const today = new Date();
  return today.getFullYear() - joined.getFullYear();
}

// GET /api/hr-dashboard
router.get("/hr-dashboard", requireAuth, async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  if (!schoolId) { res.status(400).json({ error: "No school context" }); return; }

  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const now = new Date();

  // ── Fetch base data ──────────────────────────────────────────────────────────
  const [allStaff, todayAtt, currentPayroll, activeHolds, activeLoans, jobs, apps, interviews] = await Promise.all([
    db.select().from(staffTable).where(eq(staffTable.schoolId, schoolId)),
    db.select().from(staffAttendanceTable).where(and(eq(staffAttendanceTable.schoolId, schoolId), eq(staffAttendanceTable.date, today))),
    db.select().from(payrollRecordsTable).where(and(eq(payrollRecordsTable.schoolId, schoolId), eq(payrollRecordsTable.month, currentMonth))),
    db.select().from(securityHoldsTable).where(and(eq(securityHoldsTable.schoolId, schoolId), eq(securityHoldsTable.status, "active"))),
    db.select().from(loansTable).where(and(eq(loansTable.schoolId, schoolId), eq(loansTable.status, "active"))),
    db.select().from(jobPostingsTable).where(eq(jobPostingsTable.schoolId, schoolId)),
    db.select().from(applicationsTable).where(eq(applicationsTable.schoolId, schoolId)),
    db.select().from(interviewsTable).where(eq(interviewsTable.schoolId, schoolId)),
  ]);

  const active = allStaff.filter((s) => s.status === "active");
  const old    = allStaff.filter((s) => s.status === "old");

  // ── 1. Headcount KPIs ────────────────────────────────────────────────────────
  const totalActive = active.length;
  const totalOld    = old.length;
  const turnoverRate = totalActive + totalOld > 0
    ? Math.round((totalOld / (totalActive + totalOld)) * 100)
    : 0;

  // ── 2. New Joinings ──────────────────────────────────────────────────────────
  const monthStart = `${currentMonth}-01`;
  const newJoiningsThisMonth = active.filter((s) => {
    const d = s.joinedAt ? new Date(s.joinedAt).toISOString().slice(0, 10) : "";
    return d >= monthStart;
  }).length;

  const last3 = Array.from({ length: 3 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (2 - i), 1);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const mEnd = `${m}-31`;
    const mStart = `${m}-01`;
    return {
      month: d.toLocaleString("en", { month: "short", year: "2-digit" }),
      count: active.filter((s) => {
        const jd = s.joinedAt ? new Date(s.joinedAt).toISOString().slice(0, 10) : "";
        return jd >= mStart && jd <= mEnd;
      }).length,
    };
  });

  // ── 3. Today's Attendance ────────────────────────────────────────────────────
  const attMap: Record<string, string> = {};
  for (const a of todayAtt) attMap[a.staffId] = a.status;

  const presentToday = todayAtt.filter((a) => a.status === "present").length;
  const absentToday  = todayAtt.filter((a) => a.status === "absent").length;
  const lateToday    = todayAtt.filter((a) => a.status === "late").length;
  const halfdayToday = todayAtt.filter((a) => a.status === "halfday").length;
  const leaveToday   = todayAtt.filter((a) => a.status === "leave").length;
  const markedIds    = new Set(todayAtt.map((a) => a.staffId));
  const notMarked    = active.filter((s) => !markedIds.has(s.id)).length;

  const absentList = todayAtt
    .filter((a) => a.status === "absent")
    .map((a) => {
      const s = allStaff.find((st) => st.id === a.staffId);
      return s ? { id: s.id, name: `${s.firstName} ${s.lastName}`, department: s.department ?? "—", designation: s.designation ?? "—" } : null;
    }).filter(Boolean).slice(0, 10);

  const lateList = todayAtt
    .filter((a) => a.status === "late")
    .map((a) => {
      const s = allStaff.find((st) => st.id === a.staffId);
      return s ? { id: s.id, name: `${s.firstName} ${s.lastName}`, department: s.department ?? "—" } : null;
    }).filter(Boolean).slice(0, 10);

  // ── 4. Birthdays & Anniversaries ─────────────────────────────────────────────
  const upcomingBirthdays = active
    .map((s) => ({ ...s, daysLeft: birthdayDaysFromNow(s.dateOfBirth) }))
    .filter((s) => s.daysLeft !== null && s.daysLeft >= 0 && s.daysLeft <= 30)
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
    .slice(0, 10)
    .map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`, dob: s.dateOfBirth, daysLeft: s.daysLeft, department: s.department ?? "—" }));

  const workAnniversaries = active
    .map((s) => {
      const days = anniversaryDaysFromNow(s.joinedAt);
      const yrs  = yearsSince(s.joinedAt);
      return { ...s, daysLeft: days, years: yrs };
    })
    .filter((s) => s.daysLeft !== null && s.daysLeft >= 0 && s.daysLeft <= 30 && s.years > 0)
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
    .slice(0, 10)
    .map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`, years: s.years, daysLeft: s.daysLeft, department: s.department ?? "—" }));

  // ── 5. Workforce Breakdown ───────────────────────────────────────────────────
  function groupCount<T extends { [k: string]: any }>(arr: T[], key: keyof T, fallback = "Not Set") {
    const map: Record<string, number> = {};
    for (const item of arr) {
      const val = (item[key] as string) || fallback;
      map[val] = (map[val] ?? 0) + 1;
    }
    return Object.entries(map).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }

  const departmentBreakdown   = groupCount(active, "department");
  const designationBreakdown  = groupCount(active, "designation").slice(0, 10);
  const employmentTypeBreakdown = groupCount(active, "employmentType");

  const male   = active.filter((s) => s.gender?.toLowerCase() === "male").length;
  const female = active.filter((s) => s.gender?.toLowerCase() === "female").length;
  const genderOther = active.length - male - female;
  const genderDistribution = [
    { name: "Male",   count: male },
    { name: "Female", count: female },
    ...(genderOther > 0 ? [{ name: "Other/Not Set", count: genderOther }] : []),
  ];

  // ── 6. Probation / Contract ───────────────────────────────────────────────────
  const probationList = active
    .filter((s) => ["contract", "probation", "visiting", "intern", "part-time"].some((t) => (s.employmentType ?? "").toLowerCase().includes(t)))
    .slice(0, 10)
    .map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`, employmentType: s.employmentType ?? "—", department: s.department ?? "—" }));

  // ── 7. Salary Holds ──────────────────────────────────────────────────────────
  const totalHoldBalance = activeHolds.reduce((s, h) => s + ((h as any).balance ?? 0), 0);
  const totalLoanBalance = activeLoans.reduce((s, l) => s + ((l as any).remainingBalance ?? 0), 0);

  // ── 8. Recruitment ───────────────────────────────────────────────────────────
  const openJobs       = jobs.filter((j) => j.status === "open").length;
  const totalVacancies = jobs.filter((j) => j.status === "open").reduce((s, j) => s + (j.vacancies ?? 1), 0);
  const pendingApps    = apps.filter((a) => a.status === "pending").length;
  const shortlisted    = apps.filter((a) => a.status === "shortlisted").length;
  const hired          = apps.filter((a) => a.status === "hired").length;
  const scheduledInter = interviews.filter((i) => i.status === "scheduled").length;

  // ── 9. Payroll Status ────────────────────────────────────────────────────────
  const payrollStatus = {
    month: currentMonth,
    draft:    currentPayroll.filter((p) => p.status === "draft").length,
    reviewed: currentPayroll.filter((p) => p.status === "reviewed").length,
    approved: currentPayroll.filter((p) => p.status === "approved").length,
    paid:     currentPayroll.filter((p) => p.status === "paid").length,
    total:    currentPayroll.length,
  };

  // ── 10. Staff Strength Trend (last 6 months) ─────────────────────────────────
  const staffTrend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const label = d.toLocaleString("en", { month: "short", year: "2-digit" });
    const cutoff = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString();
    const count  = allStaff.filter((s) => {
      const joined = s.joinedAt ? new Date(s.joinedAt).toISOString() : "";
      const isActive = s.status === "active" || joined <= cutoff;
      return joined <= cutoff && s.status === "active";
    }).length;
    return { month: label, count };
  });

  // ── 11. Recent Activities ────────────────────────────────────────────────────
  const recentJoins = [...active]
    .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime())
    .slice(0, 5)
    .map((s) => ({ type: "joined", name: `${s.firstName} ${s.lastName}`, department: s.department ?? "—", date: new Date(s.joinedAt).toISOString().slice(0, 10) }));

  const recentExits = [...old]
    .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime())
    .slice(0, 3)
    .map((s) => ({ type: "exited", name: `${s.firstName} ${s.lastName}`, department: s.department ?? "—", date: new Date(s.joinedAt).toISOString().slice(0, 10) }));

  const recentActivities = [...recentJoins, ...recentExits]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  // ── 12. AI Insights ──────────────────────────────────────────────────────────
  const aiInsights: string[] = [];
  if (absentToday > totalActive * 0.1 && totalActive > 0)
    aiInsights.push(`⚠️ High absenteeism today — ${absentToday} of ${totalActive} staff absent (${Math.round(absentToday/totalActive*100)}%). Consider follow-up.`);
  if (upcomingBirthdays.length > 0)
    aiInsights.push(`🎂 ${upcomingBirthdays.length} staff member(s) have birthdays in the next 30 days. A recognition message can boost morale.`);
  if (workAnniversaries.length > 0)
    aiInsights.push(`🏆 ${workAnniversaries.length} staff member(s) are celebrating work anniversaries this month. Consider acknowledging their service.`);
  if (pendingApps > 0)
    aiInsights.push(`📋 ${pendingApps} job application(s) are pending review. Timely screening improves candidate experience.`);
  if (probationList.length > 0)
    aiInsights.push(`📝 ${probationList.length} staff on contract/probation. Review their status and consider permanent confirmation if performance is satisfactory.`);
  if (totalHoldBalance > 0)
    aiInsights.push(`💰 PKR ${Math.round(totalHoldBalance).toLocaleString()} in active salary holds across ${activeHolds.length} employee(s).`);
  if (turnoverRate > 20)
    aiInsights.push(`📉 Staff turnover rate is ${turnoverRate}% — above the healthy 10-15% threshold. Review exit patterns and retention strategies.`);
  if (notMarked > 0)
    aiInsights.push(`⏰ ${notMarked} staff attendance not marked yet for today.`);
  if (aiInsights.length === 0)
    aiInsights.push("✅ All HR indicators look healthy today. Keep up the good work!");

  res.json({
    // Headcount
    totalActive, totalOld, turnoverRate,
    // Joinings
    newJoiningsThisMonth, joiningsTrend: last3,
    // Attendance
    todayAttendance: { present: presentToday, absent: absentToday, late: lateToday, halfday: halfdayToday, leave: leaveToday, notMarked },
    absentList, lateList,
    // Alerts
    upcomingBirthdays, workAnniversaries,
    // Workforce
    departmentBreakdown, designationBreakdown, employmentTypeBreakdown, genderDistribution,
    // Probation
    probationList, probationCount: probationList.length,
    // Finance
    salaryHolds: { count: activeHolds.length, totalBalance: totalHoldBalance },
    loans: { count: activeLoans.length, totalBalance: totalLoanBalance },
    // Recruitment
    recruitment: { openJobs, totalVacancies, pendingApps, shortlisted, hired, scheduledInterviews: scheduledInter },
    // Payroll
    payrollStatus,
    // Trend
    staffTrend,
    // Activity
    recentActivities,
    // AI
    aiInsights,
  });
});

export default router;
