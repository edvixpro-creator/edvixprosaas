import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import {
  db,
  studentsTable,
  attendanceTable,
  feeInvoicesTable,
  gradesTable,
  examsTable,
  classesTable,
} from "@workspace/db";
import { requireAuth, getCtx } from "../lib/auth";

const router: IRouter = Router();

function birthdayDaysFromNow(dobStr: string | null): number | null {
  if (!dobStr) return null;
  try {
    const today = new Date();
    const parts = dobStr.split("-");
    const mm = parts[1], dd = parts[2];
    if (!mm || !dd) return null;
    const thisYear = new Date(today.getFullYear(), parseInt(mm) - 1, parseInt(dd));
    if (thisYear < today) thisYear.setFullYear(today.getFullYear() + 1);
    return Math.round((thisYear.getTime() - today.getTime()) / 86400000);
  } catch { return null; }
}

function groupCount<T extends Record<string, any>>(arr: T[], key: keyof T, fallback = "Not Set") {
  const map: Record<string, number> = {};
  for (const item of arr) {
    const val = (item[key] as string) || fallback;
    map[val] = (map[val] ?? 0) + 1;
  }
  return Object.entries(map).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

router.get("/student-dashboard", requireAuth, async (req, res): Promise<void> => {
  const { schoolId } = getCtx(req);
  if (!schoolId) { res.status(400).json({ error: "No school context" }); return; }

  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const now = new Date();

  const [allStudents, classes, todayAtt, allFees, allGrades, allExams] = await Promise.all([
    db.select().from(studentsTable).where(eq(studentsTable.schoolId, schoolId)),
    db.select().from(classesTable).where(eq(classesTable.schoolId, schoolId)),
    db.select().from(attendanceTable).where(and(eq(attendanceTable.schoolId, schoolId), eq(attendanceTable.date, today))),
    db.select().from(feeInvoicesTable).where(eq(feeInvoicesTable.schoolId, schoolId)),
    db.select().from(gradesTable).where(eq(gradesTable.schoolId, schoolId)),
    db.select().from(examsTable).where(eq(examsTable.schoolId, schoolId)),
  ]);

  const active = allStudents.filter((s) => s.status === "active");
  const withdrawn = allStudents.filter((s) => s.status !== "active");

  // ── 1. Headcounts ─────────────────────────────────────────────────────────
  const totalActive = active.length;
  const totalOld    = withdrawn.length;

  const monthStart = `${currentMonth}-01`;
  const newAdmissions = active.filter((s) => {
    const d = s.enrolledAt ? new Date(s.enrolledAt).toISOString().slice(0, 10) : "";
    return d >= monthStart;
  }).length;

  // ── 2. Class map ──────────────────────────────────────────────────────────
  const classMap: Record<string, string> = {};
  for (const c of classes) classMap[c.id] = c.name;

  // ── 3. Class-wise counts ──────────────────────────────────────────────────
  const cwMap: Record<string, number> = {};
  for (const s of active) {
    const cn = s.classId ? (classMap[s.classId] ?? "Unknown") : "No Class";
    cwMap[cn] = (cwMap[cn] ?? 0) + 1;
  }
  const classWiseData = Object.entries(cwMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // ── 4. Gender distribution ────────────────────────────────────────────────
  const male        = active.filter((s) => s.gender?.toLowerCase() === "male").length;
  const female      = active.filter((s) => s.gender?.toLowerCase() === "female").length;
  const genderOther = active.length - male - female;
  const genderDistribution = [
    { name: "Male",   count: male },
    { name: "Female", count: female },
    ...(genderOther > 0 ? [{ name: "Other / Not Set", count: genderOther }] : []),
  ];

  // ── 5. Upcoming birthdays ─────────────────────────────────────────────────
  const upcomingBirthdays = active
    .map((s) => ({ ...s, daysLeft: birthdayDaysFromNow(s.dateOfBirth) }))
    .filter((s) => s.daysLeft !== null && s.daysLeft >= 0 && s.daysLeft <= 30)
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
    .slice(0, 10)
    .map((s) => ({
      id: s.id,
      name: `${s.firstName} ${s.lastName}`,
      dob: s.dateOfBirth,
      daysLeft: s.daysLeft,
      className: s.classId ? (classMap[s.classId] ?? "—") : "—",
    }));

  // ── 6. Today's attendance ─────────────────────────────────────────────────
  const presentToday = todayAtt.filter((a) => a.status === "present").length;
  const absentToday  = todayAtt.filter((a) => a.status === "absent").length;
  const lateToday    = todayAtt.filter((a) => a.status === "late").length;
  const leaveToday   = todayAtt.filter((a) => a.status === "leave").length;
  const markedIds    = new Set(todayAtt.map((a) => a.studentId));
  const notMarked    = active.filter((s) => !markedIds.has(s.id)).length;

  const absentList = todayAtt
    .filter((a) => a.status === "absent")
    .map((a) => {
      const s = allStudents.find((st) => st.id === a.studentId);
      return s ? { id: s.id, name: `${s.firstName} ${s.lastName}`, className: s.classId ? (classMap[s.classId] ?? "—") : "—" } : null;
    }).filter(Boolean).slice(0, 8);

  // ── 7. Performance from grades ────────────────────────────────────────────
  const gradedExamIds = new Set(
    allExams.filter((e) => e.status === "published" || e.status === "completed").map((e) => e.id)
  );
  const relevantGrades = allGrades.filter((g) => gradedExamIds.has(g.examId) && !g.isAbsent && g.marks !== null);

  const studentGradeMap: Record<string, { totalPct: number; count: number }> = {};
  for (const g of relevantGrades) {
    const exam = allExams.find((e) => e.id === g.examId);
    if (!exam || !exam.maxMarks) continue;
    const pct = ((g.marks ?? 0) / exam.maxMarks) * 100;
    if (!studentGradeMap[g.studentId]) studentGradeMap[g.studentId] = { totalPct: 0, count: 0 };
    studentGradeMap[g.studentId].totalPct += pct;
    studentGradeMap[g.studentId].count   += 1;
  }

  const studentAvgPct = Object.entries(studentGradeMap).map(([studentId, { totalPct, count }]) => ({
    studentId, avgPct: totalPct / count,
  }));

  const overallAvgPct  = studentAvgPct.length > 0
    ? Math.round(studentAvgPct.reduce((s, x) => s + x.avgPct, 0) / studentAvgPct.length)
    : 0;
  const passingStudents = studentAvgPct.filter((x) => x.avgPct >= 50).length;
  const failingStudents = studentAvgPct.filter((x) => x.avgPct < 50).length;

  const makeStudentPerf = (list: typeof studentAvgPct) =>
    list.map(({ studentId, avgPct }) => {
      const s = allStudents.find((st) => st.id === studentId);
      return s ? { id: s.id, name: `${s.firstName} ${s.lastName}`, avgPct: Math.round(avgPct), className: s.classId ? (classMap[s.classId] ?? "—") : "—" } : null;
    }).filter(Boolean);

  const topPerformers = makeStudentPerf(
    [...studentAvgPct].sort((a, b) => b.avgPct - a.avgPct).slice(0, 5)
  );
  const lowPerformers = makeStudentPerf(
    [...studentAvgPct].filter((x) => x.avgPct < 50).sort((a, b) => a.avgPct - b.avgPct).slice(0, 5)
  );

  // ── 8. Fee risk ───────────────────────────────────────────────────────────
  const activeIds = new Set(active.map((s) => s.id));
  const studentFeeMap: Record<string, { total: number; paid: number }> = {};
  for (const inv of allFees) {
    if (!activeIds.has(inv.studentId)) continue;
    if (!studentFeeMap[inv.studentId]) studentFeeMap[inv.studentId] = { total: 0, paid: 0 };
    studentFeeMap[inv.studentId].total += inv.amount;
    studentFeeMap[inv.studentId].paid  += inv.amountPaid;
  }

  const feeRiskList = active
    .map((s) => {
      const f = studentFeeMap[s.id];
      if (!f || f.total === 0) return null;
      const outstanding = f.total - f.paid;
      return outstanding > 1
        ? { id: s.id, name: `${s.firstName} ${s.lastName}`, outstanding: Math.round(outstanding), className: s.classId ? (classMap[s.classId] ?? "—") : "—" }
        : null;
    })
    .filter(Boolean) as { id: string; name: string; outstanding: number; className: string }[];

  const feeDefaulters    = feeRiskList.length;
  const totalOutstanding = feeRiskList.reduce((s, x) => s + x.outstanding, 0);
  const topDefaulters    = [...feeRiskList].sort((a, b) => b.outstanding - a.outstanding).slice(0, 5);

  // ── 9. Enrollment growth (6 months) ──────────────────────────────────────
  const enrollmentTrend = Array.from({ length: 6 }, (_, i) => {
    const d  = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const m  = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const mS = `${m}-01`;
    const mE = `${m}-31`;
    return {
      month: d.toLocaleString("en", { month: "short", year: "2-digit" }),
      enrolled: allStudents.filter((s) => {
        const ed = s.enrolledAt ? new Date(s.enrolledAt).toISOString().slice(0, 10) : "";
        return ed >= mS && ed <= mE;
      }).length,
      withdrawn: allStudents.filter((s) => {
        const wd = s.withdrawnAt ? new Date(s.withdrawnAt).toISOString().slice(0, 10) : "";
        return wd >= mS && wd <= mE;
      }).length,
    };
  });

  // ── 10. Emergency contact gaps ────────────────────────────────────────────
  const noEmergencyContact = active.filter((s) => !s.guardianPhone).length;

  // ── 11. Recent activities ─────────────────────────────────────────────────
  const recentEnrollments = [...active]
    .sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime())
    .slice(0, 5)
    .map((s) => ({ type: "enrolled", name: `${s.firstName} ${s.lastName}`, className: s.classId ? (classMap[s.classId] ?? "—") : "—", date: new Date(s.enrolledAt).toISOString().slice(0, 10) }));

  const recentWithdrawals = allStudents
    .filter((s) => s.status !== "active" && s.withdrawnAt)
    .sort((a, b) => new Date(b.withdrawnAt!).getTime() - new Date(a.withdrawnAt!).getTime())
    .slice(0, 3)
    .map((s) => ({ type: "withdrawn", name: `${s.firstName} ${s.lastName}`, className: s.classId ? (classMap[s.classId] ?? "—") : "—", date: new Date(s.withdrawnAt!).toISOString().slice(0, 10) }));

  const recentActivities = [...recentEnrollments, ...recentWithdrawals]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  // ── 12. AI insights ────────────────────────────────────────────────────────
  const aiInsights: string[] = [];
  const attRate = active.length > 0 && todayAtt.length > 0 ? Math.round((presentToday / active.length) * 100) : null;
  if (attRate !== null && attRate < 80 && attRate > 0)
    aiInsights.push(`⚠️ Attendance rate is ${attRate}% today (${presentToday}/${active.length}). Below the 80% benchmark.`);
  if (absentToday > 0)
    aiInsights.push(`📊 ${absentToday} student(s) absent today. Identify recurring absentees for follow-up.`);
  if (upcomingBirthdays.length > 0)
    aiInsights.push(`🎂 ${upcomingBirthdays.length} student(s) have birthdays in the next 30 days.`);
  if (failingStudents > 0)
    aiInsights.push(`📉 ${failingStudents} student(s) averaging below 50% in assessments. Early academic support recommended.`);
  if (feeDefaulters > 0)
    aiInsights.push(`💰 ${feeDefaulters} student(s) have outstanding fees totaling PKR ${Math.round(totalOutstanding).toLocaleString()}.`);
  if (newAdmissions > 0)
    aiInsights.push(`🎓 ${newAdmissions} new admission(s) this month. Ensure onboarding documents are complete.`);
  if (noEmergencyContact > 0)
    aiInsights.push(`🚨 ${noEmergencyContact} student(s) have no guardian/emergency contact on record.`);
  if (notMarked > totalActive * 0.5 && totalActive > 0)
    aiInsights.push(`⏰ Attendance not yet marked for ${notMarked} student(s) today.`);
  if (aiInsights.length === 0)
    aiInsights.push("✅ All student indicators are healthy today. Great work!");

  res.json({
    totalActive, totalOld, newAdmissions,
    todayAttendance: { present: presentToday, absent: absentToday, late: lateToday, leave: leaveToday, notMarked },
    absentList,
    classWiseData, genderDistribution,
    upcomingBirthdays,
    performance: { overallAvgPct, passing: passingStudents, failing: failingStudents, totalGraded: studentAvgPct.length },
    topPerformers, lowPerformers,
    feeRisk: { defaulters: feeDefaulters, totalOutstanding },
    topDefaulters,
    enrollmentTrend,
    recentActivities,
    medicalAlerts: { noEmergencyContact },
    transferRequests: 0,
    disciplinaryCases: 0,
    documentsPending: 0,
    transportStudents: 0,
    hostelStudents: 0,
    aiInsights,
  });
});

export default router;
