import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  frontDeskVisitorsTable,
  frontDeskInquiriesTable,
  frontDeskComplaintsTable,
  frontDeskComplaintHistoryTable,
} from "@workspace/db";
import { requireRole, getCtx } from "../lib/auth";

const router: IRouter = Router();

// ── Visitors ──────────────────────────────────────────────────────────────────

const VisitorBody = z.object({
  visitorName: z.string().min(1),
  fatherName: z.string().optional().nullable(),
  cnic: z.string().optional().nullable(),
  mobileNumber: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  visitDate: z.string(),
  purposeOfVisit: z.string().optional().nullable(),
  personToMeet: z.string().optional().nullable(),
  vehicleNumber: z.string().optional().nullable(),
  photoUrl: z.string().optional().nullable(),
  checkInTime: z.string().optional().nullable(),
  checkOutTime: z.string().optional().nullable(),
  status: z.enum(["checked_in", "checked_out"]).default("checked_in"),
  remarks: z.string().optional().nullable(),
});

router.get("/front-desk/visitors", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { date: dateFilter, search } = req.query as Record<string, string>;
  let rows = await db.select().from(frontDeskVisitorsTable)
    .where(eq(frontDeskVisitorsTable.schoolId, ctx.schoolId!))
    .orderBy(desc(frontDeskVisitorsTable.createdAt));
  if (dateFilter) rows = rows.filter(r => r.visitDate === dateFilter);
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(r =>
      r.visitorName.toLowerCase().includes(q) ||
      (r.mobileNumber ?? "").toLowerCase().includes(q) ||
      (r.personToMeet ?? "").toLowerCase().includes(q) ||
      (r.cnic ?? "").toLowerCase().includes(q)
    );
  }
  res.json(rows);
});

router.post("/front-desk/visitors", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = VisitorBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.insert(frontDeskVisitorsTable).values({ schoolId: ctx.schoolId!, ...parsed.data }).returning();
  res.status(201).json(row);
});

router.patch("/front-desk/visitors/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = VisitorBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(frontDeskVisitorsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(frontDeskVisitorsTable.id, req.params.id), eq(frontDeskVisitorsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/front-desk/visitors/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(frontDeskVisitorsTable)
    .where(and(eq(frontDeskVisitorsTable.id, req.params.id), eq(frontDeskVisitorsTable.schoolId, ctx.schoolId!)));
  res.status(204).end();
});

// ── Inquiries ─────────────────────────────────────────────────────────────────

const InquiryBody = z.object({
  studentName: z.string().min(1),
  fatherName: z.string().optional().nullable(),
  mobileNumber: z.string().optional().nullable(),
  whatsappNumber: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  interestedClass: z.string().optional().nullable(),
  previousSchool: z.string().optional().nullable(),
  inquiryDate: z.string(),
  inquirySource: z.string().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  counselorAssigned: z.string().optional().nullable(),
  status: z.enum(["new", "follow_up_pending", "interested", "admission_confirmed", "not_interested", "closed"]).default("new"),
  remarks: z.string().optional().nullable(),
});

router.get("/front-desk/inquiries", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { status, search } = req.query as Record<string, string>;
  let rows = await db.select().from(frontDeskInquiriesTable)
    .where(eq(frontDeskInquiriesTable.schoolId, ctx.schoolId!))
    .orderBy(desc(frontDeskInquiriesTable.createdAt));
  if (status) rows = rows.filter(r => r.status === status);
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(r =>
      r.studentName.toLowerCase().includes(q) ||
      (r.fatherName ?? "").toLowerCase().includes(q) ||
      (r.mobileNumber ?? "").toLowerCase().includes(q) ||
      (r.interestedClass ?? "").toLowerCase().includes(q)
    );
  }
  res.json(rows);
});

router.post("/front-desk/inquiries", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = InquiryBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.insert(frontDeskInquiriesTable).values({ schoolId: ctx.schoolId!, ...parsed.data }).returning();
  res.status(201).json(row);
});

router.patch("/front-desk/inquiries/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = InquiryBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [row] = await db.update(frontDeskInquiriesTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(frontDeskInquiriesTable.id, req.params.id), eq(frontDeskInquiriesTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!row) { res.status(404).json({ error: "Not found" }); return; }
  res.json(row);
});

router.delete("/front-desk/inquiries/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(frontDeskInquiriesTable)
    .where(and(eq(frontDeskInquiriesTable.id, req.params.id), eq(frontDeskInquiriesTable.schoolId, ctx.schoolId!)));
  res.status(204).end();
});

// ── Complaints ────────────────────────────────────────────────────────────────

const ComplaintBody = z.object({
  complaintNumber: z.string().optional().nullable(),
  complainantName: z.string().min(1),
  complainantType: z.enum(["parent", "student", "staff"]).default("parent"),
  mobileNumber: z.string().optional().nullable(),
  category: z.enum(["academic", "teacher_related", "fee_related", "transport", "it_support", "discipline", "administration", "other"]).default("other"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  complaintDetails: z.string().optional().nullable(),
  assignedTo: z.string().optional().nullable(),
  complaintDate: z.string(),
  resolutionDate: z.string().optional().nullable(),
  status: z.enum(["open", "in_progress", "pending", "resolved", "closed"]).default("open"),
  remarks: z.string().optional().nullable(),
});

router.get("/front-desk/complaints", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { status, category, priority, search } = req.query as Record<string, string>;
  let rows = await db.select().from(frontDeskComplaintsTable)
    .where(eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!))
    .orderBy(desc(frontDeskComplaintsTable.createdAt));
  if (status) rows = rows.filter(r => r.status === status);
  if (category) rows = rows.filter(r => r.category === category);
  if (priority) rows = rows.filter(r => r.priority === priority);
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(r =>
      r.complainantName.toLowerCase().includes(q) ||
      (r.complaintNumber ?? "").toLowerCase().includes(q) ||
      (r.mobileNumber ?? "").toLowerCase().includes(q) ||
      (r.complaintDetails ?? "").toLowerCase().includes(q)
    );
  }
  res.json(rows);
});

router.post("/front-desk/complaints", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = ComplaintBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const data = parsed.data;
  if (!data.complaintNumber) {
    const count = await db.select().from(frontDeskComplaintsTable)
      .where(eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!));
    data.complaintNumber = `CMP-${String(count.length + 1).padStart(4, "0")}`;
  }
  const [row] = await db.insert(frontDeskComplaintsTable).values({ schoolId: ctx.schoolId!, ...data }).returning();
  // Auto-log creation as first history entry
  await db.insert(frontDeskComplaintHistoryTable).values({
    complaintId: row.id,
    action: "status_changed",
    previousStatus: null,
    newStatus: row.status,
    note: `Complaint logged. ${data.complaintDetails ? `Details: ${data.complaintDetails}` : ""}`.trim(),
    performedBy: null,
  });
  res.status(201).json(row);
});

router.patch("/front-desk/complaints/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const parsed = ComplaintBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  // Fetch old record to detect status change
  const [existing] = await db.select().from(frontDeskComplaintsTable)
    .where(and(eq(frontDeskComplaintsTable.id, req.params.id), eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!)));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  const [row] = await db.update(frontDeskComplaintsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(frontDeskComplaintsTable.id, req.params.id), eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!)))
    .returning();

  // Auto-log status change
  if (parsed.data.status && parsed.data.status !== existing.status) {
    const LABELS: Record<string, string> = {
      open: "Open", in_progress: "In Progress", pending: "Pending", resolved: "Resolved", closed: "Closed",
    };
    await db.insert(frontDeskComplaintHistoryTable).values({
      complaintId: row.id,
      action: "status_changed",
      previousStatus: existing.status,
      newStatus: parsed.data.status,
      note: `Status changed from ${LABELS[existing.status] ?? existing.status} to ${LABELS[parsed.data.status] ?? parsed.data.status}.`,
      performedBy: (req.query as any).performedBy ?? null,
    });
  }

  res.json(row);
});

router.delete("/front-desk/complaints/:id", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(frontDeskComplaintHistoryTable).where(eq(frontDeskComplaintHistoryTable.complaintId, req.params.id));
  await db.delete(frontDeskComplaintsTable)
    .where(and(eq(frontDeskComplaintsTable.id, req.params.id), eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!)));
  res.status(204).end();
});

// ── Complaint History ─────────────────────────────────────────────────────────

const HistoryBody = z.object({
  action: z.enum(["note_added", "assigned", "status_changed", "resolved", "escalated"]).default("note_added"),
  note: z.string().min(1),
  performedBy: z.string().optional().nullable(),
  newStatus: z.string().optional().nullable(),
});

router.get("/front-desk/complaints/:id/history", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  // Verify complaint belongs to school
  const [complaint] = await db.select().from(frontDeskComplaintsTable)
    .where(and(eq(frontDeskComplaintsTable.id, req.params.id), eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!)));
  if (!complaint) { res.status(404).json({ error: "Not found" }); return; }
  const rows = await db.select().from(frontDeskComplaintHistoryTable)
    .where(eq(frontDeskComplaintHistoryTable.complaintId, req.params.id))
    .orderBy(desc(frontDeskComplaintHistoryTable.createdAt));
  res.json(rows);
});

router.post("/front-desk/complaints/:id/history", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const [complaint] = await db.select().from(frontDeskComplaintsTable)
    .where(and(eq(frontDeskComplaintsTable.id, req.params.id), eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!)));
  if (!complaint) { res.status(404).json({ error: "Not found" }); return; }

  const parsed = HistoryBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [row] = await db.insert(frontDeskComplaintHistoryTable).values({
    complaintId: req.params.id,
    action: parsed.data.action,
    previousStatus: parsed.data.action === "status_changed" ? complaint.status : null,
    newStatus: parsed.data.newStatus ?? null,
    note: parsed.data.note,
    performedBy: parsed.data.performedBy ?? null,
  }).returning();

  // If action changes status, update the complaint too
  if (parsed.data.action === "status_changed" && parsed.data.newStatus) {
    const statusVal = parsed.data.newStatus as "open" | "in_progress" | "pending" | "resolved" | "closed";
    await db.update(frontDeskComplaintsTable)
      .set({
        status: statusVal,
        updatedAt: new Date(),
        ...(["resolved", "closed"].includes(statusVal) ? { resolutionDate: new Date().toISOString().slice(0, 10) } : {}),
      })
      .where(eq(frontDeskComplaintsTable.id, req.params.id));
  }

  res.status(201).json(row);
});

// ── Dashboard stats ───────────────────────────────────────────────────────────
router.get("/front-desk/stats", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const today = new Date().toISOString().slice(0, 10);

  const [visitors, inquiries, complaints] = await Promise.all([
    db.select().from(frontDeskVisitorsTable).where(eq(frontDeskVisitorsTable.schoolId, ctx.schoolId!)),
    db.select().from(frontDeskInquiriesTable).where(eq(frontDeskInquiriesTable.schoolId, ctx.schoolId!)),
    db.select().from(frontDeskComplaintsTable).where(eq(frontDeskComplaintsTable.schoolId, ctx.schoolId!)),
  ]);

  res.json({
    visitors: {
      total: visitors.length,
      today: visitors.filter(v => v.visitDate === today).length,
      active: visitors.filter(v => v.status === "checked_in" && v.visitDate === today).length,
    },
    inquiries: {
      total: inquiries.length,
      pending: inquiries.filter(i => i.status === "follow_up_pending").length,
      confirmed: inquiries.filter(i => i.status === "admission_confirmed").length,
      new: inquiries.filter(i => i.status === "new").length,
    },
    complaints: {
      total: complaints.length,
      open: complaints.filter(c => c.status === "open").length,
      inProgress: complaints.filter(c => c.status === "in_progress").length,
      resolved: complaints.filter(c => c.status === "resolved" || c.status === "closed").length,
    },
  });
});

export default router;
