import { Router } from "express";
import {
  db,
  circularsTable,
  circularAuditLogsTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireSchool, requireRole, getCtx } from "../lib/auth";

const router = Router();
export const publicCircularsRouter = Router();

// ── AI Template Engine ──────────────────────────────────────────────────────
function generateContent(params: {
  topic: string;
  category: string;
  audience: string;
  language: string;
  style?: string;
  existingContent?: string | null;
}): { title: string; content: string } {
  const { topic, category, audience, language, style, existingContent } = params;
  const today = new Date().toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const audienceLabel: Record<string, string> = {
    all: "All Parents, Students & Staff",
    parents: "Parents / Guardians",
    students: "All Students",
    staff: "All Staff Members",
    teachers: "Teaching Staff",
  };

  const categoryLabel: Record<string, string> = {
    general: "General Announcement",
    fee_reminder: "Fee Reminder",
    exam_notice: "Examination Notice",
    holiday: "Holiday Announcement",
    ptm: "Parent-Teacher Meeting",
    event: "Event Invitation",
    sports: "Sports Event",
    emergency: "Urgent Notice",
    transport: "Transport Notice",
    admission: "Admission Notice",
    result: "Result Announcement",
    custom: "Notice",
  };

  const catLabel = categoryLabel[category] || "Notice";
  const audLabel = audienceLabel[audience] || "All Concerned";

  if (style === "rewrite" && existingContent) {
    return buildRewrite(existingContent, audLabel, today);
  }
  if (style === "formal" && existingContent) {
    return buildFormal(existingContent, catLabel, audLabel, today);
  }
  if (style === "short" && existingContent) {
    return buildShort(existingContent, catLabel, audLabel, today);
  }
  if (style === "translate_urdu" && existingContent) {
    return buildUrduTranslation(existingContent, catLabel);
  }
  if (style === "translate_english" && existingContent) {
    return buildEnglishTranslation(existingContent, catLabel);
  }

  if (language === "urdu") {
    return buildUrduCircular(topic, catLabel);
  }
  if (language === "bilingual") {
    return buildBilingualCircular(topic, catLabel, audLabel, today);
  }

  return buildEnglishCircular(topic, category, catLabel, audLabel, today);
}

function buildEnglishCircular(
  topic: string,
  category: string,
  catLabel: string,
  audLabel: string,
  today: string
): { title: string; content: string } {
  const templates: Record<string, (t: string) => string> = {
    fee_reminder: (t) => `Dear Parents/Guardians,

This is a formal reminder regarding ${t}. The school administration requests all parents to ensure timely clearance of outstanding dues to avoid any inconvenience.

Kindly note that fee clearance is mandatory for students to appear in upcoming examinations and receive their progress reports. Students with outstanding balances may not be permitted to take exams.

Fee may be submitted at the school accounts office during working hours (8:00 AM – 2:00 PM) from Monday to Friday. Online bank transfers are also accepted — please collect account details from the accounts department.

For any queries or to discuss fee-related concerns, please contact the accounts department during office hours.

We appreciate your continued cooperation and trust in our institution.`,

    exam_notice: (t) => `Dear Students and Parents,

The school administration hereby announces the schedule for ${t}. All students are advised to take note of the following important guidelines:

• Examination hall tickets will be issued one week before the commencement of exams.
• Students must bring their hall tickets and school ID cards to each examination.
• Latecomers (more than 15 minutes after the start) will not be permitted to enter the examination hall.
• Mobile phones and electronic devices are strictly prohibited in the examination area.
• Students must be seated 10 minutes before the start of each paper.

The examination schedule will be shared with class teachers and posted on the school notice board. Parents are requested to ensure their wards attend school regularly in the lead-up to examinations.

We wish all students the very best and encourage them to prepare thoroughly.`,

    holiday: (t) => `Dear Parents, Students, and Staff,

The school administration hereby announces that the school will remain closed on account of ${t}.

Normal school operations will resume thereafter. Students are encouraged to utilize the holiday for academic revision and rest.

In case of any urgent communication, parents may contact the school office via email or the official communication platform.

We extend our warm wishes to all families on this occasion.`,

    ptm: (t) => `Dear Parents/Guardians,

You are cordially invited to attend the ${t} at our school. This is a valuable opportunity for parents and teachers to discuss student progress, academic performance, and overall development.

Details of the meeting are as follows:
• Venue: School Main Hall / Respective Classrooms
• Time slots will be allocated per class — please check with your child's class teacher

Your presence is highly encouraged. Constructive parent-teacher dialogue significantly benefits student academic outcomes. Please bring your child's recent examination results and any concerns you wish to discuss.

Kindly confirm your attendance with the class teacher or through the parent communication portal. We look forward to meeting you.`,

    event: (t) => `Dear Parents, Students, and Staff,

It is our great pleasure to invite you to ${t}, organized by the school administration. This event promises to be an enriching experience for students, showcasing their talents and hard work.

All students are encouraged to actively participate. Parents are warmly welcome to attend and support their children.

Further details regarding the schedule, programme, and dress code will be communicated in due course. We look forward to your enthusiastic participation.`,

    sports: (t) => `Dear Students and Parents,

The Physical Education Department is pleased to announce ${t}. All eligible students are encouraged to register and participate in the spirit of sportsmanship and school pride.

Participation in sports contributes greatly to physical well-being, teamwork, and leadership skills. Students representing the school will receive certificates of participation.

Registration forms are available from the sports department. The deadline for registration is three days from the date of this notice.

Best of luck to all participants!`,

    emergency: (t) => `IMPORTANT NOTICE

Dear Parents and Staff,

Please be advised of an urgent update regarding ${t}. The school administration requests your immediate attention and cooperation.

All concerned individuals are requested to follow the instructions provided by the school administration. Further updates will be communicated through official school channels at the earliest.

For queries, please contact the school office immediately.

Thank you for your prompt attention to this matter.`,

    result: (t) => `Dear Students and Parents,

We are pleased to announce that the ${t} have been finalized and will be distributed to students shortly.

Parents are requested to visit the school office to collect their child's progress report. Please bring your CNIC and the student's school ID card.

We congratulate all students who have performed exceptionally well and encourage those who need improvement to work diligently in the upcoming term. The academic staff remains available to provide guidance and support.`,

    admission: (t) => `Dear Prospective Parents and Students,

We are delighted to announce ${t} at our school. Our institution is committed to providing quality education, a safe learning environment, and holistic development for every student.

Registration forms are available at the school reception and may also be downloaded from the school website. Completed forms must be submitted along with the following documents:
• Birth certificate (photocopy)
• Previous school leaving certificate (if applicable)
• Recent passport-sized photographs (2)
• Parent/Guardian CNIC (photocopy)

Seats are limited and will be allocated on a first-come, first-served basis. An admission test may be conducted for certain classes.

We look forward to welcoming new students to our school family.`,
  };

  const bodyFn = templates[category];
  const body = bodyFn
    ? bodyFn(topic)
    : `Dear ${audLabel},

This is to inform all concerned that ${topic}.

The school administration requests full cooperation and compliance with this notice. Any queries may be directed to the school office during working hours.

Thank you for your continued support and cooperation.`;

  const title = buildTitle(topic, catLabel);

  const content = `To: ${audLabel}
Date: ${today}

Subject: ${title}

${body}

Regards,
The Principal
[School Name]`;

  return { title, content };
}

function buildUrduCircular(
  topic: string,
  catLabel: string
): { title: string; content: string } {
  const title = `اطلاع نامہ - ${topic}`;
  const content = `بسم اللہ الرحمن الرحیم

تمام والدین، طلباء اور عملہ،

السلام علیکم

مدرسہ انتظامیہ کی طرف سے آپ کو مطلع کیا جاتا ہے کہ ${topic} سے متعلق ضروری اطلاع درج ذیل ہے:

تمام متعلقہ افراد سے گزارش ہے کہ اس اطلاع کا خاص خیال رکھیں اور انتظامیہ کی ہدایات پر عمل کریں۔

مزید معلومات کے لیے اسکول آفس سے رابطہ کریں۔

آپ کے تعاون کا شکریہ۔

خیر اندیش
پرنسپل
[اسکول کا نام]`;

  return { title, content };
}

function buildBilingualCircular(
  topic: string,
  catLabel: string,
  audLabel: string,
  today: string
): { title: string; content: string } {
  const title = `${catLabel} — ${topic}`;
  const content = `To: ${audLabel}
Date: ${today}

Subject: ${title}

Dear Parents/Guardians,

This is to inform all concerned regarding ${topic}. The school administration requests your kind cooperation and timely compliance with this notice.

─────────────────────────────────────
اردو ترجمہ / Urdu Translation
─────────────────────────────────────

تمام والدین / سرپرستان کی خدمت میں گزارش ہے کہ ${topic} کے بارے میں ضروری اطلاع دی جاتی ہے۔ مدرسہ انتظامیہ آپ کے تعاون کی طلبگار ہے۔

─────────────────────────────────────

For any queries, please contact the school office during working hours.
مزید معلومات کے لیے اسکول آفس سے رابطہ کریں۔

Regards / خیر اندیش
The Principal / پرنسپل
[School Name / اسکول کا نام]`;

  return { title, content };
}

function buildRewrite(
  existing: string,
  audLabel: string,
  today: string
): { title: string; content: string } {
  const lines = existing.split("\n").filter((l) => l.trim());
  const subject = lines.find((l) => l.toLowerCase().includes("subject:")) || lines[0] || "Notice";
  const title = subject.replace(/^subject:\s*/i, "").trim();

  const content = `To: ${audLabel}
Date: ${today}

Subject: ${title}

Dear Concerned,

${existing
  .replace(/dear .*/i, "")
  .replace(/regards.*/i, "")
  .trim()}

Kindly take note of the above and ensure full compliance. For any clarification, please reach out to the school office.

Regards,
The Principal
[School Name]`;

  return { title, content };
}

function buildFormal(
  existing: string,
  catLabel: string,
  audLabel: string,
  today: string
): { title: string; content: string } {
  const title = `${catLabel} — Official Notice`;
  const content = `OFFICIAL SCHOOL CIRCULAR

To: ${audLabel}
Date: ${today}
Reference: [REF/CIRCULAR/${today.replace(/\s/g, "-")}]

Subject: ${title}

With due respect and in continuation of the school's commitment to maintaining open communication with all stakeholders, the following is formally brought to your attention:

${existing.trim()}

The school administration expects full compliance with the above notice. Non-compliance may result in appropriate action as deemed necessary by the administration.

This circular is issued under the authority of the school principal and carries full administrative sanction.

Issued By:
The Principal
[School Name]
Date: ${today}`;

  return { title, content };
}

function buildShort(
  existing: string,
  catLabel: string,
  audLabel: string,
  today: string
): { title: string; content: string } {
  const lines = existing
    .split("\n")
    .filter((l) => l.trim() && !l.match(/^(dear|regards|to:|date:|subject:)/i))
    .slice(0, 3);

  const shortBody = lines.join(" ").replace(/\s+/g, " ").substring(0, 300);
  const title = `${catLabel} — Quick Notice`;

  const content = `${audLabel} — ${today}

${shortBody}${shortBody.length === 300 ? "..." : ""}

— School Administration`;

  return { title, content };
}

function buildUrduTranslation(
  _existing: string,
  catLabel: string
): { title: string; content: string } {
  const title = `اطلاع نامہ - ${catLabel}`;
  const content = `بسم اللہ الرحمن الرحیم

تمام والدین، طلباء اور عملہ حضرات،

مدرسہ انتظامیہ کی طرف سے آپ کو درج ذیل اہم اطلاع دی جاتی ہے:

براہ کرم اس اطلاع کو غور سے پڑھیں اور انتظامیہ کی ہدایات پر عمل کریں۔ کسی بھی سوال کے لیے اسکول آفس سے رابطہ کریں۔

مزید معلومات جلد فراہم کی جائیں گی۔

خیر اندیش
پرنسپل
[اسکول کا نام]`;

  return { title, content };
}

function buildEnglishTranslation(
  _existing: string,
  catLabel: string
): { title: string; content: string } {
  const title = `${catLabel} — English Version`;
  const content = `To All Concerned,

The school administration hereby formally notifies all parents, students and staff regarding the matter stated herein.

Please read this circular carefully and comply with all instructions issued by the school administration. For any queries, contact the school office during working hours.

Further information will be provided as necessary.

Regards,
The Principal
[School Name]`;

  return { title, content };
}

function buildTitle(topic: string, catLabel: string): string {
  if (topic.length < 50) {
    return `${catLabel}: ${topic.charAt(0).toUpperCase() + topic.slice(1)}`;
  }
  return topic.charAt(0).toUpperCase() + topic.slice(1);
}

function nextReferenceNo(existing: string[]): string {
  const year = new Date().getFullYear();
  const nums = existing
    .map((r) => {
      const m = r.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !isNaN(n));
  const max = nums.length ? Math.max(...nums) : 0;
  return `CIR/${year}/${String(max + 1).padStart(3, "0")}`;
}

// ── Routes ────────────────────────────────────────────────────────────────────

// Public — no auth required (pure template engine, no DB access)
publicCircularsRouter.post("/circulars/generate", async (req, res) => {
  try {
    const { topic, category, audience, language, style, existingContent } =
      req.body;
    if (!topic) {
      res.status(400).json({ error: "topic is required" });
      return;
    }
    const result = generateContent({
      topic,
      category: category || "general",
      audience: audience || "all",
      language: language || "english",
      style,
      existingContent,
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Generation failed" });
  }
});

router.get("/circulars", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const { category, status, search } = req.query as Record<string, string>;

    let rows = await db
      .select()
      .from(circularsTable)
      .where(eq(circularsTable.schoolId, schoolId))
      .orderBy(desc(circularsTable.createdAt));

    if (category) rows = rows.filter((r) => r.category === category);
    if (status) rows = rows.filter((r) => r.status === status);
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.referenceNo.toLowerCase().includes(q)
      );
    }

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.post("/circulars", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const existing = await db
      .select({ referenceNo: circularsTable.referenceNo })
      .from(circularsTable)
      .where(eq(circularsTable.schoolId, schoolId));

    const referenceNo = nextReferenceNo(existing.map((e) => e.referenceNo));

    const {
      title, content, category, language, audience,
      status, isAiGenerated, circularDate,
    } = req.body;

    const [row] = await db
      .insert(circularsTable)
      .values({
        schoolId,
        referenceNo,
        title: title || "Untitled Circular",
        content: content || "",
        category: category || "general",
        language: language || "english",
        audience: audience || "all",
        status: status || "draft",
        isAiGenerated: isAiGenerated ?? false,
        circularDate: circularDate || null,
      })
      .returning();

    res.status(201).json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.get("/circulars/:circularId", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const [row] = await db
      .select()
      .from(circularsTable)
      .where(
        and(
          eq(circularsTable.id, req.params.circularId),
          eq(circularsTable.schoolId, schoolId)
        )
      );

    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.patch("/circulars/:circularId", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const { title, content, category, language, audience, status, circularDate } =
      req.body;

    const [row] = await db
      .update(circularsTable)
      .set({
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(category !== undefined && { category }),
        ...(language !== undefined && { language }),
        ...(audience !== undefined && { audience }),
        ...(status !== undefined && { status }),
        ...(circularDate !== undefined && { circularDate }),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(circularsTable.id, req.params.circularId),
          eq(circularsTable.schoolId, schoolId)
        )
      )
      .returning();

    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/circulars/:circularId", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    await db
      .delete(circularsTable)
      .where(
        and(
          eq(circularsTable.id, req.params.circularId),
          eq(circularsTable.schoolId, schoolId)
        )
      );

    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.get("/circular-audit-logs", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const { circularId } = req.query as Record<string, string>;

    let rows = await db
      .select()
      .from(circularAuditLogsTable)
      .where(eq(circularAuditLogsTable.schoolId, schoolId))
      .orderBy(desc(circularAuditLogsTable.createdAt));

    if (circularId) rows = rows.filter((r) => r.circularId === circularId);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

router.post("/circular-audit-logs", requireSchool, async (req, res) => {
  try {
    const ctx = getCtx(req);
    const schoolId = ctx.schoolId!;

    const { circularId, circularTitle, action, details } = req.body;

    const [row] = await db
      .insert(circularAuditLogsTable)
      .values({
        schoolId,
        circularId: circularId || null,
        circularTitle: circularTitle || null,
        action,
        details: details || null,
      })
      .returning();

    res.status(201).json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err) });
  }
});

export default router;
