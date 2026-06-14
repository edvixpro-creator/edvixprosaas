import { Router, type IRouter } from "express";
import { eq, and, sql, gte, ne, desc, or, ilike } from "drizzle-orm";
import {
  db,
  studentsTable,
  staffTable,
  classesTable,
  attendanceTable,
  staffAttendanceTable,
  feeInvoicesTable,
  feePaymentsTable,
  guardiansTable,
  guardianStudentsTable,
  examsTable,
  gradesTable,
  subjectsTable,
  announcementsTable,
} from "@workspace/db";
import { getCtx, requireSchool } from "../lib/auth";

const router: IRouter = Router();

const TODAY = () => new Date().toISOString().slice(0, 10);
const MONTH_START = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
};
const MONTH_LABEL = () =>
  new Date().toLocaleString("en-US", { month: "long", year: "numeric" });

function fmt(n: number) {
  return "Rs " + Math.round(n || 0).toLocaleString("en-PK");
}

// ─── Name extraction ──────────────────────────────────────────────────────────
function extractName(msg: string): string | null {
  const m = msg.trim().toLowerCase();

  // "fee/attendance/marks of X"
  const ofMatch = m.match(
    /(?:fee|fees|attendance|haazri|marks|result|results|profile|challan|dues|balance)\s+of\s+([a-z][a-z\s]{1,40})/
  );
  if (ofMatch) return ofMatch[1].trim();

  // "show/check/find X fee/attendance/marks"
  const showMatch = m.match(
    /(?:show|check|find|get|view|display|batao|dikhao)\s+(?:me\s+)?(?:student\s+)?([a-z][a-z\s]{1,40}?)\s+(?:fee|fees|attendance|haazri|marks|result|results|profile|challan|dues)/
  );
  if (showMatch) return showMatch[1].trim();

  // "X fee/attendance/marks" (name before keyword)
  const beforeKeyword = m.match(
    /^([a-z][a-z\s]{1,35}?)\s+(?:fee|fees|attendance|haazri|marks|mark|result|results|challan|dues|balance|ka fee|ki fees|ka result|ki haazri)$/
  );
  if (beforeKeyword) return beforeKeyword[1].trim();

  // "X ki/ka/ke fee/attendance"
  const urduPossessive = m.match(
    /^([a-z][a-z\s]{1,35}?)\s+(?:ki|ka|ke)\s+(?:fee|fees|attendance|haazri|marks|result|natiaj|challan|dues)/
  );
  if (urduPossessive) return urduPossessive[1].trim();

  return null;
}

// ─── Class name extraction ─────────────────────────────────────────────────────
function extractClassName(msg: string): string | null {
  const m = msg.toLowerCase();
  const match = m.match(
    /class\s+([\w\s-]+?)(?:\s+fee|\s+attendance|\s+student|\s+result|\s*$)/
  );
  return match ? match[1].trim() : null;
}

// ─── Intent detection ─────────────────────────────────────────────────────────
function detectIntent(msg: string): string {
  const m = msg.toLowerCase();
  const name = extractName(msg);

  if (name) {
    if (/fee|fees|dues|challan|outstanding|invoice|balance|ki fees|ka fee/.test(m))
      return "student_fee_by_name";
    if (/attendance|haazri|absent|present|ki haazri/.test(m))
      return "student_attendance_by_name";
    if (/marks|result|results|grade|grades|natiaj|score/.test(m))
      return "student_results_by_name";
    if (/profile|info|detail|student/.test(m)) return "student_profile_by_name";
    return "student_fee_by_name";
  }

  if (/today.*(fee|collection)|fee.*today|aaj.*collection|aaj.*fees|collection.*aaj/.test(m))
    return "fee_today";
  if (/this month.*fee|monthly.*collection|is mahine|month.*collection|fee.*this month/.test(m))
    return "fee_month";
  if (/top.*defaulter|biggest.*defaulter|most.*due|highest.*due/.test(m))
    return "top_defaulters";
  if (/defaulter|overdue.*fee|fee.*overdue/.test(m)) return "defaulters";
  if (/unpaid|outstanding|pending.*fee|fees.*pending|baqi|dues/.test(m))
    return "unpaid_fees";
  if (/fee.*head|fee head|heads/.test(m)) return "fee_heads";
  if (/class.*fee|fee.*class/.test(m)) return "fee_by_class";

  if (/total.*student|student.*count|kitne student|how many student|enrolled/.test(m))
    return "student_count";
  if (/my students|mere students|class.*student|students.*class/.test(m))
    return "my_students";
  if (/search.*student|find.*student/.test(m)) return "student_search_prompt";

  if (/staff.*attendance|teacher.*attendance|employee.*attendance/.test(m))
    return "staff_attendance_today";
  if (/absent.*today|today.*absent|aaj.*absent|who.*absent/.test(m))
    return "absent_today";
  if (/attendance.*today|today.*attendance|aaj.*attendance|attendance.*summary|attendance.*report/.test(m))
    return "attendance_today";
  if (/class.*attendance|attendance.*class/.test(m)) return "class_attendance";

  if (/total.*staff|staff.*count|kitne staff|how many staff|employee count|teacher count/.test(m))
    return "staff_count";
  if (/salary|payroll|pay slip/.test(m)) return "salary_nav";

  if (/upcoming.*exam|next.*exam|exam.*schedule|exam.*date|date sheet/.test(m))
    return "exam_upcoming";
  if (/result|marks|grades/.test(m)) return "results_nav";
  if (/subject|syllabus/.test(m)) return "subjects";
  if (/timetable|schedule|class.*time/.test(m)) return "timetable_nav";

  if (/list.*class|all.*class|how many class|classes/.test(m)) return "classes";
  if (/announcement|notice|news|latest update/.test(m)) return "recent_announcements";
  if (/circular|memo/.test(m)) return "circulars_nav";
  if (/challan/.test(m)) return "challan_nav";
  if (/report card|report cards/.test(m)) return "report_nav";
  if (/curriculum/.test(m)) return "curriculum_nav";

  if (/help|kya kar sakte|what can you do|features|commands|capabilities/.test(m))
    return "help";
  if (/^(hello|hi|salam|salaam|assalam|hey|helo|aoa|good morning|good evening)\b/.test(m))
    return "greeting";

  if (/my child|mere bache|mera bacha|my son|my daughter/.test(m)) return "my_child";
  if (/my fee|meri fee|my dues|my balance/.test(m)) return "my_fee";
  if (/my attendance|meri haazri|my absent/.test(m)) return "my_attendance";

  return "unknown";
}

// ─── Find students by name ────────────────────────────────────────────────────
async function findStudentsByName(schoolId: string, nameQuery: string) {
  const q = nameQuery.trim();
  return db
    .select({
      id: studentsTable.id,
      firstName: studentsTable.firstName,
      lastName: studentsTable.lastName,
      classId: studentsTable.classId,
      className: classesTable.name,
      admissionNo: studentsTable.admissionNo,
      guardianName: studentsTable.guardianName,
      guardianPhone: studentsTable.guardianPhone,
      status: studentsTable.status,
    })
    .from(studentsTable)
    .leftJoin(classesTable, eq(studentsTable.classId, classesTable.id))
    .where(
      and(
        eq(studentsTable.schoolId, schoolId),
        or(
          ilike(
            sql`${studentsTable.firstName} || ' ' || ${studentsTable.lastName}`,
            `%${q}%`
          ),
          ilike(studentsTable.firstName, `%${q}%`),
          ilike(studentsTable.lastName, `%${q}%`),
          ilike(studentsTable.admissionNo, `%${q}%`)
        )
      )
    )
    .limit(5);
}

// ─── Route ────────────────────────────────────────────────────────────────────
router.post(
  "/assistant/query",
  requireSchool,
  async (req, res): Promise<void> => {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;
    const role = ctx.role ?? "school_admin";
    const { message } = req.body as { message?: string };

    if (!message || typeof message !== "string" || !message.trim()) {
      res.status(400).json({ error: "message required" });
      return;
    }

    const msg = message.trim();
    const intent = detectIntent(msg);
    const today = TODAY();
    const monthStart = MONTH_START();
    const monthLabel = MONTH_LABEL();
    const extractedName = extractName(msg);

    try {
      // ── Greeting ──────────────────────────────────────────────────────────
      if (intent === "greeting") {
        const lines: Record<string, string> = {
          teacher: `Assalam-o-Alaikum, Teacher! 👋 I'm **Edvix AI**.\n\nI can help you with:\n• Student attendance & results\n• Upcoming exams\n• Announcements\n\nJust ask naturally — e.g. _"Who was absent today?"_`,
          parent: `Assalam-o-Alaikum! 👋 I'm **Edvix AI**.\n\nI can help you with:\n• Your child's fee — e.g. _"Ali Hassan fee"_\n• Attendance records\n• Exam schedule\n• Announcements`,
          student: `Hello! 👋 I'm **Edvix AI**.\n\nAsk me about fees, attendance, exam schedule, or latest announcements.`,
          school_admin: `Assalam-o-Alaikum! 👋 I'm **Edvix AI**.\n\nAsk me anything:\n• _"Ali Hassan fee"_ — student fee summary\n• _"Today's collection"_ — daily report\n• _"Who was absent today?"_ — attendance\n• _"Upcoming exams"_ — exam schedule\n\nI understand both English and Urdu!`,
        };
        res.json({ reply: lines[role] ?? lines.school_admin, intent });
        return;
      }

      // ── Help ──────────────────────────────────────────────────────────────
      if (intent === "help") {
        res.json({
          reply: `**What I can do:**\n\n👨‍🎓 **Students**\n• _"Ali Hassan fee"_ — fee summary\n• _"Ali attendance"_ — attendance record\n• _"Sara marks"_ — exam results\n• _"Find student Ali"_ — search\n\n💰 **Fees**\n• _"Today's collection"_\n• _"This month's fees"_\n• _"Show defaulters"_\n• _"Unpaid fees"_\n• _"Class 5 fees"_\n\n📅 **Attendance**\n• _"Who was absent today?"_\n• _"Attendance summary"_\n• _"Staff attendance"_\n\n📝 **Academics**\n• _"Upcoming exams"_\n• _"Latest announcements"_\n• _"How many students?"_`,
          intent,
        });
        return;
      }

      // ── Student fee by name ───────────────────────────────────────────────
      if (intent === "student_fee_by_name" && extractedName) {
        const students = await findStudentsByName(schoolId, extractedName);
        if (students.length === 0) {
          res.json({
            reply: `😕 No student found matching **"${extractedName}"**.\n\nTip: Try the full name — e.g. _"Muhammad Ali fee"_`,
            intent,
          });
          return;
        }
        if (students.length > 1) {
          const list = students
            .map(
              (s) =>
                `• **${s.firstName} ${s.lastName}** — ${s.className ?? "No class"} (${s.admissionNo})`
            )
            .join("\n");
          res.json({
            reply: `Found **${students.length} students** matching "${extractedName}":\n\n${list}\n\nPlease use the full name to narrow down.`,
            intent,
          });
          return;
        }

        const student = students[0];
        const fullName = `${student.firstName} ${student.lastName}`;

        const invoices = await db
          .select({
            id: feeInvoicesTable.id,
            month: feeInvoicesTable.month,
            description: feeInvoicesTable.description,
            amount: feeInvoicesTable.amount,
            amountPaid: feeInvoicesTable.amountPaid,
            fineAmount: feeInvoicesTable.fineAmount,
            concessionAmount: feeInvoicesTable.concessionAmount,
            status: feeInvoicesTable.status,
            dueDate: feeInvoicesTable.dueDate,
          })
          .from(feeInvoicesTable)
          .where(
            and(
              eq(feeInvoicesTable.schoolId, schoolId),
              eq(feeInvoicesTable.studentId, student.id)
            )
          )
          .orderBy(desc(feeInvoicesTable.createdAt))
          .limit(12);

        if (invoices.length === 0) {
          res.json({
            reply: `📂 **${fullName}** (${student.className ?? "No class"}) has no fee invoices on record.`,
            intent,
            action: { label: "Generate Fees", href: "/fees/generate" },
          });
          return;
        }

        const totalBilled = invoices.reduce((s, i) => s + (i.amount ?? 0), 0);
        const totalPaid = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
        const outstanding = totalBilled - totalPaid;
        const fines = invoices.reduce((s, i) => s + (i.fineAmount ?? 0), 0);
        const paidCount = invoices.filter((i) => i.status === "paid").length;
        const unpaidCount = invoices.filter((i) => i.status !== "paid").length;

        const recentList = invoices
          .slice(0, 5)
          .map((i) => {
            const emoji =
              i.status === "paid"
                ? "✅"
                : i.status === "overdue"
                ? "🔴"
                : i.status === "partial"
                ? "🟡"
                : "⚪";
            const label = i.month ?? i.description ?? "Invoice";
            return `${emoji} ${label} — ${fmt(i.amount ?? 0)} (${i.status})`;
          })
          .join("\n");

        res.json({
          reply: `💰 **Fee Summary: ${fullName}**\n📚 Class: ${student.className ?? "—"} | Adm#: ${student.admissionNo}\n\n📊 **Overview**\nTotal Billed: ${fmt(totalBilled)}\nTotal Paid: ${fmt(totalPaid)}\nOutstanding: **${fmt(outstanding)}**${fines > 0 ? `\nLate Fines: ${fmt(fines)}` : ""}\n\n📋 **Invoices** (${paidCount} paid, ${unpaidCount} unpaid)\n${recentList}`,
          intent,
          action: { label: "View Fee Profile", href: "/fees/student-profiles" },
        });
        return;
      }

      // ── Student attendance by name ────────────────────────────────────────
      if (intent === "student_attendance_by_name" && extractedName) {
        const students = await findStudentsByName(schoolId, extractedName);
        if (students.length === 0) {
          res.json({
            reply: `😕 No student found matching **"${extractedName}"**.`,
            intent,
          });
          return;
        }
        if (students.length > 1) {
          const list = students
            .map((s) => `• **${s.firstName} ${s.lastName}** — ${s.className ?? "No class"}`)
            .join("\n");
          res.json({
            reply: `Found ${students.length} students matching "${extractedName}":\n\n${list}\n\nPlease use the full name.`,
            intent,
          });
          return;
        }
        const student = students[0];
        const fullName = `${student.firstName} ${student.lastName}`;

        const records = await db
          .select({ status: attendanceTable.status, date: attendanceTable.date })
          .from(attendanceTable)
          .where(
            and(
              eq(attendanceTable.schoolId, schoolId),
              eq(attendanceTable.studentId, student.id)
            )
          )
          .orderBy(desc(attendanceTable.date))
          .limit(60);

        if (records.length === 0) {
          res.json({
            reply: `📅 No attendance records found for **${fullName}**.`,
            intent,
            action: { label: "Mark Attendance", href: "/attendance/student" },
          });
          return;
        }

        const counts: Record<string, number> = {};
        for (const r of records) counts[r.status] = (counts[r.status] ?? 0) + 1;
        const totalDays = records.length;
        const presentDays =
          (counts.present ?? 0) + (counts.late ?? 0) + (counts.halfday ?? 0);
        const absentDays = counts.absent ?? 0;
        const rate = Math.round((presentDays / totalDays) * 100);

        const recent5 = records
          .slice(0, 5)
          .map((r) => {
            const e =
              r.status === "present"
                ? "✅"
                : r.status === "absent"
                ? "❌"
                : r.status === "late"
                ? "⏰"
                : r.status === "leave"
                ? "🏖️"
                : "🔵";
            return `${e} ${r.date} — ${r.status}`;
          })
          .join("\n");

        res.json({
          reply: `📅 **Attendance: ${fullName}**\n📚 Class: ${student.className ?? "—"}\n\n📊 **Last ${totalDays} records**\n✅ Present: ${presentDays} days\n❌ Absent: ${absentDays} days\n🏖️ Leave: ${counts.leave ?? 0} days\n⏰ Late: ${counts.late ?? 0} days\nAttendance Rate: **${rate}%**\n\n📋 **Recent**\n${recent5}`,
          intent,
          action: { label: "View Attendance", href: "/attendance/student" },
        });
        return;
      }

      // ── Student results by name ───────────────────────────────────────────
      if (intent === "student_results_by_name" && extractedName) {
        const students = await findStudentsByName(schoolId, extractedName);
        if (students.length === 0) {
          res.json({
            reply: `😕 No student found matching **"${extractedName}"**.`,
            intent,
          });
          return;
        }
        if (students.length > 1) {
          const list = students
            .map((s) => `• **${s.firstName} ${s.lastName}** — ${s.className ?? "No class"}`)
            .join("\n");
          res.json({
            reply: `Found ${students.length} students matching "${extractedName}":\n\n${list}\n\nBe more specific.`,
            intent,
          });
          return;
        }
        const student = students[0];
        const fullName = `${student.firstName} ${student.lastName}`;

        const grades = await db
          .select({
            examName: examsTable.name,
            marks: gradesTable.marks,
            maxMarks: examsTable.maxMarks,
            subjectName: subjectsTable.name,
            date: examsTable.date,
            isAbsent: gradesTable.isAbsent,
          })
          .from(gradesTable)
          .leftJoin(examsTable, eq(gradesTable.examId, examsTable.id))
          .leftJoin(subjectsTable, eq(examsTable.subjectId, subjectsTable.id))
          .where(
            and(
              eq(gradesTable.schoolId, schoolId),
              eq(gradesTable.studentId, student.id)
            )
          )
          .orderBy(desc(examsTable.date))
          .limit(10);

        if (grades.length === 0) {
          res.json({
            reply: `📝 No exam results found for **${fullName}** yet.`,
            intent,
            action: { label: "View Exams", href: "/exams" },
          });
          return;
        }

        const list = grades
          .map((g) => {
            if (g.isAbsent) return `❌ ${g.examName ?? "Exam"} — ${g.subjectName ?? "—"}: **Absent**`;
            const pct =
              g.maxMarks && g.marks != null
                ? Math.round((g.marks / g.maxMarks) * 100)
                : null;
            const emoji =
              pct == null ? "📝" : pct >= 80 ? "🌟" : pct >= 60 ? "✅" : pct >= 40 ? "🟡" : "❌";
            return `${emoji} ${g.examName ?? "Exam"} — ${g.subjectName ?? "—"}: **${g.marks ?? "—"}/${g.maxMarks}**${pct != null ? ` (${pct}%)` : ""}`;
          })
          .join("\n");

        const validGrades = grades.filter((g) => !g.isAbsent && g.marks != null && g.maxMarks);
        const avgPct =
          validGrades.length > 0
            ? Math.round(
                validGrades.reduce(
                  (s, g) => s + ((g.marks ?? 0) / (g.maxMarks ?? 1)) * 100,
                  0
                ) / validGrades.length
              )
            : null;

        res.json({
          reply: `📝 **Exam Results: ${fullName}**\n📚 Class: ${student.className ?? "—"}${avgPct != null ? `\nAverage: **${avgPct}%**` : ""}\n\n${list}`,
          intent,
          action: { label: "View Report Cards", href: "/report-cards" },
        });
        return;
      }

      // ── Student profile by name ───────────────────────────────────────────
      if (intent === "student_profile_by_name" && extractedName) {
        const students = await findStudentsByName(schoolId, extractedName);
        if (students.length === 0) {
          res.json({
            reply: `😕 No student found matching **"${extractedName}"**.`,
            intent,
          });
          return;
        }
        const list = students
          .map(
            (s) =>
              `👤 **${s.firstName} ${s.lastName}**\nClass: ${s.className ?? "—"} | Adm#: ${s.admissionNo} | Status: ${s.status}\nGuardian: ${s.guardianName ?? "—"} | 📞 ${s.guardianPhone ?? "—"}`
          )
          .join("\n\n");
        res.json({
          reply: `🔍 Found **${students.length}** student(s):\n\n${list}`,
          intent,
          action: { label: "View All Students", href: "/students/active" },
        });
        return;
      }

      // ── Name found but intent unclear → default to fee lookup ─────────────
      if (extractedName) {
        const students = await findStudentsByName(schoolId, extractedName);
        if (students.length > 0) {
          const student = students[0];
          const fullName = `${student.firstName} ${student.lastName}`;
          const invoices = await db
            .select({
              month: feeInvoicesTable.month,
              description: feeInvoicesTable.description,
              amount: feeInvoicesTable.amount,
              amountPaid: feeInvoicesTable.amountPaid,
              status: feeInvoicesTable.status,
            })
            .from(feeInvoicesTable)
            .where(
              and(
                eq(feeInvoicesTable.schoolId, schoolId),
                eq(feeInvoicesTable.studentId, student.id)
              )
            )
            .orderBy(desc(feeInvoicesTable.createdAt))
            .limit(6);

          const total = invoices.reduce((s, i) => s + (i.amount ?? 0), 0);
          const paid = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
          res.json({
            reply:
              invoices.length > 0
                ? `💰 **${fullName}** (${student.className ?? "—"})\nTotal: ${fmt(total)} | Paid: ${fmt(paid)} | Due: **${fmt(total - paid)}**\n\n${invoices
                    .slice(0, 4)
                    .map(
                      (i) =>
                        `${i.status === "paid" ? "✅" : "🔴"} ${i.month ?? i.description ?? "Invoice"} — ${fmt(i.amount ?? 0)} (${i.status})`
                    )
                    .join("\n")}`
                : `Found **${fullName}** (${student.className ?? "—"}) but no fee records exist yet.`,
            intent: "student_fee_by_name",
            action: { label: "View Fee Profile", href: "/fees/student-profiles" },
          });
          return;
        }
      }

      // ── Today's fee collection ────────────────────────────────────────────
      if (intent === "fee_today") {
        const rows = await db
          .select({
            total: sql<number>`coalesce(sum(${feePaymentsTable.amount}),0)`,
            cnt: sql<number>`count(*)`,
          })
          .from(feePaymentsTable)
          .where(
            and(
              eq(feePaymentsTable.schoolId, schoolId),
              sql`${feePaymentsTable.createdAt}::date = ${today}::date`
            )
          );

        const total = Number(rows[0]?.total ?? 0);
        const cnt = Number(rows[0]?.cnt ?? 0);

        const byMethod = await db
          .select({
            method: feePaymentsTable.method,
            total: sql<number>`coalesce(sum(${feePaymentsTable.amount}),0)`,
          })
          .from(feePaymentsTable)
          .where(
            and(
              eq(feePaymentsTable.schoolId, schoolId),
              sql`${feePaymentsTable.createdAt}::date = ${today}::date`
            )
          )
          .groupBy(feePaymentsTable.method);

        const methodBreakdown = byMethod
          .map((r) => `• ${r.method ?? "cash"}: ${fmt(Number(r.total))}`)
          .join("\n");

        res.json({
          reply:
            total > 0
              ? `💰 **Today's Collection (${today})**\nTotal: **${fmt(total)}** (${cnt} payment${cnt !== 1 ? "s" : ""})\n\n**By Method:**\n${methodBreakdown}`
              : `📭 No fee payments recorded yet today (${today}).`,
          intent,
          action: { label: "Collection Report", href: "/fees/collection-reports" },
        });
        return;
      }

      // ── Monthly collection ────────────────────────────────────────────────
      if (intent === "fee_month") {
        const [monthly, overall] = await Promise.all([
          db
            .select({
              total: sql<number>`coalesce(sum(${feePaymentsTable.amount}),0)`,
              cnt: sql<number>`count(*)`,
            })
            .from(feePaymentsTable)
            .where(
              and(
                eq(feePaymentsTable.schoolId, schoolId),
                gte(feePaymentsTable.createdAt, new Date(monthStart))
              )
            ),
          db
            .select({ total: sql<number>`coalesce(sum(${feeInvoicesTable.amount}),0)` })
            .from(feeInvoicesTable)
            .where(eq(feeInvoicesTable.schoolId, schoolId)),
        ]);

        const collected = Number(monthly[0]?.total ?? 0);
        const cnt = Number(monthly[0]?.cnt ?? 0);
        const billed = Number(overall[0]?.total ?? 0);
        const rate = billed > 0 ? Math.round((collected / billed) * 100) : 0;

        res.json({
          reply: `📅 **${monthLabel} Collection**\nCollected: **${fmt(collected)}** (${cnt} payments)\nTotal Billed: ${fmt(billed)}\nCollection Rate: **${rate}%**`,
          intent,
          action: { label: "View Full Report", href: "/fees/collection-reports" },
        });
        return;
      }

      // ── Unpaid fees ───────────────────────────────────────────────────────
      if (intent === "unpaid_fees") {
        const rows = await db
          .select({
            count: sql<number>`count(*)`,
            total: sql<number>`coalesce(sum(${feeInvoicesTable.amount} - ${feeInvoicesTable.amountPaid}), 0)`,
          })
          .from(feeInvoicesTable)
          .where(
            and(
              eq(feeInvoicesTable.schoolId, schoolId),
              ne(feeInvoicesTable.status, "paid")
            )
          );

        const cnt = Number(rows[0]?.count ?? 0);
        const total = Number(rows[0]?.total ?? 0);

        const byStatus = await db
          .select({
            status: feeInvoicesTable.status,
            cnt: sql<number>`count(*)`,
          })
          .from(feeInvoicesTable)
          .where(
            and(
              eq(feeInvoicesTable.schoolId, schoolId),
              ne(feeInvoicesTable.status, "paid")
            )
          )
          .groupBy(feeInvoicesTable.status);

        const breakdown = byStatus
          .map((r) => `• ${r.status}: ${Number(r.cnt)} invoices`)
          .join("\n");

        res.json({
          reply:
            cnt > 0
              ? `⚠️ **Outstanding Fees**\nUnpaid Invoices: **${cnt}**\nTotal Due: **${fmt(total)}**\n\n${breakdown}`
              : `✅ All fee invoices are currently paid!`,
          intent,
          action: { label: "View Outstanding", href: "/fees/outstanding" },
        });
        return;
      }

      // ── Defaulters ────────────────────────────────────────────────────────
      if (intent === "defaulters") {
        const rows = await db
          .select({
            firstName: studentsTable.firstName,
            lastName: studentsTable.lastName,
            total: sql<number>`coalesce(sum(${feeInvoicesTable.amount} - ${feeInvoicesTable.amountPaid}), 0)`,
            invoices: sql<number>`count(${feeInvoicesTable.id})`,
          })
          .from(feeInvoicesTable)
          .innerJoin(studentsTable, eq(feeInvoicesTable.studentId, studentsTable.id))
          .where(
            and(
              eq(feeInvoicesTable.schoolId, schoolId),
              eq(feeInvoicesTable.status, "overdue")
            )
          )
          .groupBy(studentsTable.id, studentsTable.firstName, studentsTable.lastName)
          .orderBy(
            desc(
              sql`sum(${feeInvoicesTable.amount} - ${feeInvoicesTable.amountPaid})`
            )
          )
          .limit(8);

        if (rows.length === 0) {
          res.json({
            reply: `✅ No overdue invoices at the moment. Great collection health!`,
            intent,
          });
          return;
        }

        const list = rows
          .map(
            (r, i) =>
              `${i + 1}. **${r.firstName} ${r.lastName}** — ${fmt(Number(r.total))} (${Number(r.invoices)} invoice${Number(r.invoices) !== 1 ? "s" : ""})`
          )
          .join("\n");
        const grandTotal = rows.reduce((s, r) => s + Number(r.total), 0);

        res.json({
          reply: `🚨 **Top Defaulters (Overdue)**\nTotal: **${fmt(grandTotal)}** across ${rows.length} students\n\n${list}`,
          intent,
          action: { label: "View All Defaulters", href: "/fees/defaulters" },
        });
        return;
      }

      // ── Top defaulters ────────────────────────────────────────────────────
      if (intent === "top_defaulters") {
        const rows = await db
          .select({
            firstName: studentsTable.firstName,
            lastName: studentsTable.lastName,
            className: classesTable.name,
            total: sql<number>`coalesce(sum(${feeInvoicesTable.amount} - ${feeInvoicesTable.amountPaid}), 0)`,
          })
          .from(feeInvoicesTable)
          .innerJoin(studentsTable, eq(feeInvoicesTable.studentId, studentsTable.id))
          .leftJoin(classesTable, eq(studentsTable.classId, classesTable.id))
          .where(
            and(
              eq(feeInvoicesTable.schoolId, schoolId),
              ne(feeInvoicesTable.status, "paid")
            )
          )
          .groupBy(
            studentsTable.id,
            studentsTable.firstName,
            studentsTable.lastName,
            classesTable.name
          )
          .orderBy(
            desc(
              sql`sum(${feeInvoicesTable.amount} - ${feeInvoicesTable.amountPaid})`
            )
          )
          .limit(10);

        if (rows.length === 0) {
          res.json({ reply: `✅ No outstanding dues found!`, intent });
          return;
        }

        const list = rows
          .map(
            (r, i) =>
              `${i + 1}. **${r.firstName} ${r.lastName}** (${r.className ?? "—"}) — **${fmt(Number(r.total))}**`
          )
          .join("\n");
        res.json({
          reply: `🏆 **Top Students with Outstanding Dues**\n\n${list}`,
          intent,
          action: { label: "View Defaulters Page", href: "/fees/defaulters" },
        });
        return;
      }

      // ── Fee by class ──────────────────────────────────────────────────────
      if (intent === "fee_by_class") {
        const className = extractClassName(msg);

        const rows = await db
          .select({
            className: classesTable.name,
            total: sql<number>`coalesce(sum(${feeInvoicesTable.amount}), 0)`,
            paid: sql<number>`coalesce(sum(${feeInvoicesTable.amountPaid}), 0)`,
            unpaid: sql<number>`count(*) filter (where ${feeInvoicesTable.status} != 'paid')`,
          })
          .from(feeInvoicesTable)
          .innerJoin(studentsTable, eq(feeInvoicesTable.studentId, studentsTable.id))
          .leftJoin(classesTable, eq(studentsTable.classId, classesTable.id))
          .where(
            and(
              eq(feeInvoicesTable.schoolId, schoolId),
              className ? ilike(classesTable.name, `%${className}%`) : sql`true`
            )
          )
          .groupBy(classesTable.name)
          .orderBy(classesTable.name)
          .limit(15);

        if (rows.length === 0) {
          res.json({
            reply: `No fee data found${className ? ` for class "${className}"` : ""}.`,
            intent,
          });
          return;
        }

        const list = rows
          .map(
            (r) =>
              `• **${r.className ?? "—"}**: Billed ${fmt(Number(r.total))} | Due **${fmt(Number(r.total) - Number(r.paid))}** (${Number(r.unpaid)} unpaid)`
          )
          .join("\n");
        res.json({
          reply: `📊 **Fee Summary by Class**\n\n${list}`,
          intent,
          action: { label: "View Outstanding", href: "/fees/outstanding" },
        });
        return;
      }

      // ── Student count ─────────────────────────────────────────────────────
      if (intent === "student_count") {
        const [active, boys, girls, classCount] = await Promise.all([
          db
            .select({ c: sql<number>`count(*)` })
            .from(studentsTable)
            .where(
              and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.status, "active"))
            ),
          db
            .select({ c: sql<number>`count(*)` })
            .from(studentsTable)
            .where(
              and(
                eq(studentsTable.schoolId, schoolId),
                eq(studentsTable.status, "active"),
                eq(studentsTable.gender, "male")
              )
            ),
          db
            .select({ c: sql<number>`count(*)` })
            .from(studentsTable)
            .where(
              and(
                eq(studentsTable.schoolId, schoolId),
                eq(studentsTable.status, "active"),
                eq(studentsTable.gender, "female")
              )
            ),
          db
            .select({ c: sql<number>`count(*)` })
            .from(classesTable)
            .where(eq(classesTable.schoolId, schoolId)),
        ]);

        res.json({
          reply: `👨‍🎓 **Student Statistics**\nActive Students: **${Number(active[0]?.c)}**\nMale: ${Number(boys[0]?.c)} | Female: ${Number(girls[0]?.c)}\nClasses: ${Number(classCount[0]?.c)}`,
          intent,
          action: { label: "View Students", href: "/students/active" },
        });
        return;
      }

      // ── Staff count ───────────────────────────────────────────────────────
      if (intent === "staff_count") {
        const rows = await db
          .select({
            role: staffTable.role,
            c: sql<number>`count(*)`,
          })
          .from(staffTable)
          .where(
            and(eq(staffTable.schoolId, schoolId), eq(staffTable.status, "active"))
          )
          .groupBy(staffTable.role);

        const total = rows.reduce((s, r) => s + Number(r.c), 0);
        const breakdown = rows
          .map((r) => `• ${r.role ?? "staff"}: ${Number(r.c)}`)
          .join("\n");

        res.json({
          reply: `👨‍💼 **Staff Statistics**\nTotal Active: **${total}**\n\n**By Role:**\n${breakdown}`,
          intent,
          action: { label: "View Staff", href: "/staff/active" },
        });
        return;
      }

      // ── Absent today ──────────────────────────────────────────────────────
      if (intent === "absent_today") {
        const absents = await db
          .select({
            firstName: studentsTable.firstName,
            lastName: studentsTable.lastName,
            className: classesTable.name,
          })
          .from(attendanceTable)
          .innerJoin(studentsTable, eq(attendanceTable.studentId, studentsTable.id))
          .leftJoin(classesTable, eq(studentsTable.classId, classesTable.id))
          .where(
            and(
              eq(attendanceTable.schoolId, schoolId),
              eq(attendanceTable.date, today),
              eq(attendanceTable.status, "absent")
            )
          )
          .limit(15);

        if (absents.length === 0) {
          res.json({
            reply: `✅ No absent students recorded for **${today}**.\n\nNote: Attendance may not have been marked yet.`,
            intent,
            action: { label: "Mark Attendance", href: "/attendance/student" },
          });
          return;
        }

        const list = absents
          .map((a) => `• **${a.firstName} ${a.lastName}** — ${a.className ?? "—"}`)
          .join("\n");
        res.json({
          reply: `❌ **Absent Today (${today})**\n${absents.length} student(s):\n\n${list}${absents.length === 15 ? "\n\n_…and more_" : ""}`,
          intent,
          action: { label: "View Attendance", href: "/attendance/student" },
        });
        return;
      }

      // ── Attendance summary ────────────────────────────────────────────────
      if (intent === "attendance_today") {
        const [totalStudents, byStatus] = await Promise.all([
          db
            .select({ c: sql<number>`count(*)` })
            .from(studentsTable)
            .where(
              and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.status, "active"))
            ),
          db
            .select({
              status: attendanceTable.status,
              cnt: sql<number>`count(*)`,
            })
            .from(attendanceTable)
            .where(
              and(eq(attendanceTable.schoolId, schoolId), eq(attendanceTable.date, today))
            )
            .groupBy(attendanceTable.status),
        ]);

        const map: Record<string, number> = {};
        for (const r of byStatus) map[r.status] = Number(r.cnt);

        const total = Number(totalStudents[0]?.c ?? 0);
        const present = (map.present ?? 0) + (map.late ?? 0) + (map.halfday ?? 0);
        const absent = map.absent ?? 0;
        const marked = Object.values(map).reduce((s, n) => s + n, 0);
        const rate = total > 0 ? Math.round((present / total) * 100) : 0;

        if (marked === 0) {
          res.json({
            reply: `📅 Attendance for **${today}** has not been marked yet.\nTotal enrolled: **${total} students**`,
            intent,
            action: { label: "Mark Attendance", href: "/attendance/student" },
          });
          return;
        }

        res.json({
          reply: `📊 **Attendance Summary — ${today}**\n\n✅ Present: **${present}**\n❌ Absent: **${absent}**\n🏖️ Leave: ${map.leave ?? 0}\n⏰ Late: ${map.late ?? 0}\nAttendance Rate: **${rate}%** (of ${total} students)`,
          intent,
          action: { label: "View Full Report", href: "/attendance/student" },
        });
        return;
      }

      // ── Staff attendance ──────────────────────────────────────────────────
      if (intent === "staff_attendance_today") {
        const [totalStaff, byStatus] = await Promise.all([
          db
            .select({ c: sql<number>`count(*)` })
            .from(staffTable)
            .where(
              and(eq(staffTable.schoolId, schoolId), eq(staffTable.status, "active"))
            ),
          db
            .select({
              status: staffAttendanceTable.status,
              cnt: sql<number>`count(*)`,
            })
            .from(staffAttendanceTable)
            .where(
              and(
                eq(staffAttendanceTable.schoolId, schoolId),
                eq(staffAttendanceTable.date, today)
              )
            )
            .groupBy(staffAttendanceTable.status),
        ]);

        const map: Record<string, number> = {};
        for (const r of byStatus) map[r.status] = Number(r.cnt);

        const total = Number(totalStaff[0]?.c ?? 0);
        const present = (map.present ?? 0) + (map.late ?? 0);
        const marked = Object.values(map).reduce((s, n) => s + n, 0);

        if (marked === 0) {
          res.json({
            reply: `📅 Staff attendance for today has not been marked yet.\nTotal staff: **${total}**`,
            intent,
            action: { label: "Mark Staff Attendance", href: "/attendance/staff" },
          });
          return;
        }

        res.json({
          reply: `👨‍💼 **Staff Attendance — ${today}**\n\n✅ Present: **${present}**\n❌ Absent: ${map.absent ?? 0}\n⏰ Late: ${map.late ?? 0}\n🏖️ Leave: ${map.leave ?? 0}\nOut of **${total}** total staff`,
          intent,
          action: { label: "View Staff Attendance", href: "/attendance/staff" },
        });
        return;
      }

      // ── Class attendance ──────────────────────────────────────────────────
      if (intent === "class_attendance") {
        const className = extractClassName(msg);
        const rows = await db
          .select({
            className: classesTable.name,
            status: attendanceTable.status,
            cnt: sql<number>`count(*)`,
          })
          .from(attendanceTable)
          .leftJoin(classesTable, eq(attendanceTable.classId, classesTable.id))
          .where(
            and(
              eq(attendanceTable.schoolId, schoolId),
              eq(attendanceTable.date, today),
              className ? ilike(classesTable.name, `%${className}%`) : sql`true`
            )
          )
          .groupBy(classesTable.name, attendanceTable.status)
          .orderBy(classesTable.name);

        if (rows.length === 0) {
          res.json({
            reply: `📅 No attendance marked today${className ? ` for class "${className}"` : ""}.`,
            intent,
            action: { label: "Mark Attendance", href: "/attendance/student" },
          });
          return;
        }

        const classMap: Record<string, Record<string, number>> = {};
        for (const r of rows) {
          const cn = r.className ?? "Unknown";
          if (!classMap[cn]) classMap[cn] = {};
          classMap[cn][r.status] = Number(r.cnt);
        }

        const list = Object.entries(classMap)
          .map(([cn, stats]) => {
            const p = (stats.present ?? 0) + (stats.late ?? 0);
            const a = stats.absent ?? 0;
            return `📚 **${cn}**: ✅ ${p} present  ❌ ${a} absent${stats.leave ? `  🏖️ ${stats.leave} leave` : ""}`;
          })
          .join("\n");

        res.json({
          reply: `📊 **Class Attendance — ${today}**\n\n${list}`,
          intent,
          action: { label: "View Full Report", href: "/attendance/student" },
        });
        return;
      }

      // ── Upcoming exams ────────────────────────────────────────────────────
      if (intent === "exam_upcoming") {
        const upcoming = await db
          .select({
            name: examsTable.name,
            date: examsTable.date,
            className: classesTable.name,
            subjectName: subjectsTable.name,
            maxMarks: examsTable.maxMarks,
          })
          .from(examsTable)
          .leftJoin(classesTable, eq(examsTable.classId, classesTable.id))
          .leftJoin(subjectsTable, eq(examsTable.subjectId, subjectsTable.id))
          .where(
            and(
              eq(examsTable.schoolId, schoolId),
              gte(examsTable.date, today)
            )
          )
          .orderBy(examsTable.date)
          .limit(8);

        if (upcoming.length === 0) {
          res.json({
            reply: `📝 No upcoming exams scheduled.`,
            intent,
            action: { label: "Manage Exams", href: "/exams" },
          });
          return;
        }

        const list = upcoming
          .map(
            (e) =>
              `📅 **${e.date ?? "TBD"}** — ${e.name}\n   📚 ${e.className ?? "All"} | ${e.subjectName ?? "—"} | ${e.maxMarks} marks`
          )
          .join("\n\n");
        res.json({
          reply: `📝 **Upcoming Exams (${upcoming.length})**\n\n${list}`,
          intent,
          action: { label: "View All Exams", href: "/exams" },
        });
        return;
      }

      // ── Announcements ─────────────────────────────────────────────────────
      if (intent === "recent_announcements") {
        const announcements = await db
          .select({
            title: announcementsTable.title,
            body: announcementsTable.body,
            audience: announcementsTable.audience,
            createdAt: announcementsTable.createdAt,
          })
          .from(announcementsTable)
          .where(eq(announcementsTable.schoolId, schoolId))
          .orderBy(desc(announcementsTable.createdAt))
          .limit(5);

        if (announcements.length === 0) {
          res.json({
            reply: `📢 No announcements found.`,
            intent,
            action: { label: "Create Announcement", href: "/announcements" },
          });
          return;
        }

        const list = announcements
          .map((a) => {
            const date = new Date(a.createdAt).toLocaleDateString("en-PK");
            const body = a.body.length > 80 ? a.body.slice(0, 80) + "…" : a.body;
            return `📢 **${a.title}** _(${a.audience ?? "all"}, ${date})_\n${body}`;
          })
          .join("\n\n");

        res.json({
          reply: `📢 **Recent Announcements**\n\n${list}`,
          intent,
          action: { label: "View All", href: "/announcements" },
        });
        return;
      }

      // ── Classes ───────────────────────────────────────────────────────────
      if (intent === "classes") {
        const rows = await db
          .select({
            name: classesTable.name,
            studentCount: sql<number>`count(${studentsTable.id})`,
          })
          .from(classesTable)
          .leftJoin(
            studentsTable,
            and(
              eq(studentsTable.classId, classesTable.id),
              eq(studentsTable.status, "active")
            )
          )
          .where(eq(classesTable.schoolId, schoolId))
          .groupBy(classesTable.name)
          .orderBy(classesTable.name);

        const list = rows
          .map((c) => `• **${c.name}** — ${Number(c.studentCount)} student(s)`)
          .join("\n");
        res.json({
          reply: `🏫 **Classes (${rows.length})**\n\n${list}`,
          intent,
          action: { label: "Manage Classes", href: "/classes" },
        });
        return;
      }

      // ── Subjects ──────────────────────────────────────────────────────────
      if (intent === "subjects") {
        const rows = await db
          .select({ name: subjectsTable.name, code: subjectsTable.code })
          .from(subjectsTable)
          .where(eq(subjectsTable.schoolId, schoolId))
          .orderBy(subjectsTable.name)
          .limit(20);

        const list = rows
          .map((s) => `• ${s.name}${s.code ? ` (${s.code})` : ""}`)
          .join("\n");
        res.json({ reply: `📚 **Subjects (${rows.length})**\n\n${list}`, intent });
        return;
      }

      // ── Student search prompt ─────────────────────────────────────────────
      if (intent === "student_search_prompt") {
        const nameWords = msg.replace(/search|find|student/gi, "").trim();
        if (nameWords.length > 1) {
          const students = await findStudentsByName(schoolId, nameWords);
          if (students.length === 0) {
            res.json({
              reply: `😕 No student found matching "**${nameWords}**".`,
              intent,
            });
            return;
          }
          const list = students
            .map(
              (s) =>
                `• **${s.firstName} ${s.lastName}** — ${s.className ?? "No class"} | Adm#: ${s.admissionNo} | 📞 ${s.guardianPhone ?? "—"}`
            )
            .join("\n");
          res.json({
            reply: `🔍 Found **${students.length}** result(s):\n\n${list}`,
            intent,
            action: { label: "View All Students", href: "/students/active" },
          });
          return;
        }
        res.json({
          reply: `Please include a name. Example: _"Find student Ali Hassan"_`,
          intent,
        });
        return;
      }

      // ── My child (parent) ─────────────────────────────────────────────────
      if (intent === "my_child") {
        res.json({
          reply: `To check your child's information, ask by name:\n\n💰 _"[name] fee"_ — fee summary\n📅 _"[name] attendance"_ — attendance record\n📝 _"[name] marks"_ — exam results\n\nExample: _"Ali Hassan fee"_ or _"Fatima attendance"_`,
          intent,
        });
        return;
      }

      // ── Navigation shortcuts ──────────────────────────────────────────────
      const navMap: Record<string, { reply: string; href: string; label: string }> = {
        challan_nav: {
          reply: "📄 Opening **Challan Management**.",
          href: "/fees/challan",
          label: "Open Challan",
        },
        salary_nav: {
          reply: "💼 Opening **Payroll**.",
          href: "/payroll",
          label: "Open Payroll",
        },
        report_nav: {
          reply: "📝 Opening **Report Cards**.",
          href: "/report-cards",
          label: "Open Report Cards",
        },
        timetable_nav: {
          reply: "📅 Opening **Timetable**.",
          href: "/timetable",
          label: "Open Timetable",
        },
        circulars_nav: {
          reply: "📢 Opening **Circulars**.",
          href: "/circulars",
          label: "Open Circulars",
        },
        curriculum_nav: {
          reply: "📚 Opening **Curriculum**.",
          href: "/curriculum",
          label: "Open Curriculum",
        },
        results_nav: {
          reply: "📝 Opening **Grades & Results**.",
          href: "/grades",
          label: "Open Grades",
        },
        fee_heads: {
          reply: "⚙️ Opening **Fee Heads** configuration.",
          href: "/fees/fee-heads",
          label: "Open Fee Heads",
        },
        my_fee: {
          reply: "💰 To check a student's fee, ask by name — e.g. _\"Ali Hassan fee\"_",
          href: "/fees/student-profiles",
          label: "Fee Profiles",
        },
        my_attendance: {
          reply: "📅 To check attendance, ask by name — e.g. _\"Ali attendance\"_",
          href: "/attendance/student",
          label: "View Attendance",
        },
        my_students: {
          reply: "👨‍🎓 Here are all enrolled students.",
          href: "/students/active",
          label: "View Students",
        },
      };

      if (navMap[intent]) {
        const n = navMap[intent];
        res.json({ reply: n.reply, intent, action: { label: n.label, href: n.href } });
        return;
      }

      // ── Unknown ───────────────────────────────────────────────────────────
      const suggestions =
        role === "teacher"
          ? ["Absent students today", "Upcoming exams", "How many students?", "Latest announcements"]
          : role === "parent"
          ? ["Ali Hassan fee", "Ali attendance", "Upcoming exams", "Latest announcements"]
          : role === "student"
          ? ["Upcoming exams", "Latest announcements", "Go to timetable"]
          : ["Today's collection", "Show defaulters", "Ali Hassan fee", "Upcoming exams", "Absent students today"];

      res.json({
        reply: `🤔 I'm not sure about that. Here are some things you can ask:\n\n${suggestions.map((s) => `• _${s}_`).join("\n")}\n\n💡 **Tip:** Ask about any student by name — e.g. _"Ali Hassan fee"_ or _"Sara attendance"_`,
        intent: "unknown",
      });
    } catch (err: any) {
      console.error("Assistant error:", err?.message ?? err);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  }
);

export default router;
