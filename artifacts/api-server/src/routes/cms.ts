import { Router } from "express";
import busboy from "busboy";
import { Readable } from "stream";
import { db } from "@workspace/db";
import {
  cmsContentTable,
  cmsCategoriesTable,
  cmsRevisionsTable,
  cmsMediaTable,
} from "@workspace/db";
import { eq, desc, and, ilike, or, sql } from "drizzle-orm";
import { getAuth } from "@clerk/express";
import { usersTable } from "@workspace/db";
import { requireAuth, requirePlatformOwner } from "../lib/auth";

// ─── CSV helpers (defined early so publicCmsRouter can use them) ──────────────

const CSV_HEADERS = [
  "id", "type", "title", "status", "author", "excerpt", "body",
  "tags", "categoryId", "coverImageUrl",
  "metaTitle", "metaDescription", "ogImageUrl", "canonicalUrl",
  "isFeatured", "sortOrder",
];

function csvEscape(val: unknown): string {
  const s = val == null ? "" : String(val);
  if (s.includes('"') || s.includes(",") || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function csvRow(values: unknown[]): string {
  return values.map(csvEscape).join(",");
}

// ─── Public CMS Router (registered before requireAuth) ───────────────────────
const publicCmsRouter = Router();

publicCmsRouter.get("/cms/content/import-template", async (req, res): Promise<void> => {
  const auth = getAuth(req);
  if (!auth?.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const [dbUser] = await db
    .select({ isPlatformOwner: usersTable.isPlatformOwner })
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, auth.userId));
  if (!dbUser?.isPlatformOwner) { res.status(403).json({ error: "Forbidden" }); return; }

  const example = [
    "", "post", "My First Post", "draft", "Jane Smith",
    "A short summary of the content.", "Full body text goes here.",
    "education,tips", "", "", "", "", "", "", "false", "0",
  ];
  const lines = [csvRow(CSV_HEADERS), csvRow(example)];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="cms-import-template.csv"');
  res.send(lines.join("\n"));
});

publicCmsRouter.get("/cms/content/:id", async (req, res): Promise<void> => {
  try {
    const [row] = await db.select().from(cmsContentTable).where(eq(cmsContentTable.id, req.params.id));
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    if (row.status === "published") {
      db.update(cmsContentTable).set({ viewCount: sql`${cmsContentTable.viewCount} + 1` }).where(eq(cmsContentTable.id, req.params.id)).catch(() => {});
      res.json(serialize(row));
      return;
    }
    const auth = getAuth(req);
    if (!auth?.userId) { res.status(404).json({ error: "Not found" }); return; }
    const [dbUser] = await db.select({ isPlatformOwner: usersTable.isPlatformOwner }).from(usersTable).where(eq(usersTable.clerkUserId, auth.userId));
    if (!dbUser?.isPlatformOwner) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to fetch content" }); }
});

publicCmsRouter.get("/public/cms/content", async (req, res): Promise<void> => {
  try {
    const { type, q } = req.query as Record<string, string | undefined>;
    const conditions: any[] = [eq(cmsContentTable.status, "published")];
    if (type && type !== "all") conditions.push(eq(cmsContentTable.type, type));
    if (q) conditions.push(ilike(cmsContentTable.title, `%${q}%`));
    const rows = await db.select().from(cmsContentTable).where(and(...conditions)).orderBy(desc(cmsContentTable.publishedAt));
    res.json(rows.map(serialize));
  } catch (err) { res.status(500).json({ error: "Failed to list content" }); }
});

publicCmsRouter.get("/public/cms/content/:id", async (req, res): Promise<void> => {
  try {
    const [row] = await db.select().from(cmsContentTable).where(and(eq(cmsContentTable.id, req.params.id), eq(cmsContentTable.status, "published")));
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    db.update(cmsContentTable).set({ viewCount: sql`${cmsContentTable.viewCount} + 1` }).where(eq(cmsContentTable.id, req.params.id)).catch(() => {});
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to fetch content" }); }
});

export { publicCmsRouter };

const router = Router();

function slugify(str: string) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
}

function serialize(row: typeof cmsContentTable.$inferSelect) {
  return {
    id: row.id, type: row.type, title: row.title, slug: row.slug, body: row.body,
    excerpt: row.excerpt ?? "", status: row.status, author: row.author ?? "",
    tags: row.tags ?? "", coverImageUrl: row.coverImageUrl ?? null,
    publishedAt: row.publishedAt ?? null, metaTitle: row.metaTitle ?? "",
    metaDescription: row.metaDescription ?? "", ogImageUrl: row.ogImageUrl ?? "",
    canonicalUrl: row.canonicalUrl ?? "", isFeatured: row.isFeatured,
    scheduledAt: row.scheduledAt ?? null, sortOrder: row.sortOrder,
    viewCount: row.viewCount, categoryId: row.categoryId ?? null,
    createdAt: row.createdAt, updatedAt: row.updatedAt,
  };
}

setInterval(async () => {
  try {
    await db.update(cmsContentTable).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(cmsContentTable.status, "scheduled"), sql`${cmsContentTable.scheduledAt} <= now()`));
  } catch (err) { console.error("[CMS scheduler]", err); }
}, 60_000);

// CATEGORIES
router.get("/cms/categories", requireAuth, requirePlatformOwner, async (_req, res): Promise<void> => {
  try { res.json(await db.select().from(cmsCategoriesTable).orderBy(cmsCategoriesTable.name)); }
  catch (err) { res.status(500).json({ error: "Failed to list categories" }); }
});

router.post("/cms/categories", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { name, description } = req.body ?? {};
    if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
    const [row] = await db.insert(cmsCategoriesTable).values({ name: name.trim(), slug: slugify(name), description }).returning();
    res.status(201).json(row);
  } catch (err) { res.status(500).json({ error: "Failed to create category" }); }
});

router.delete("/cms/categories/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try { await db.delete(cmsCategoriesTable).where(eq(cmsCategoriesTable.id, req.params.id)); res.json({ ok: true }); }
  catch (err) { res.status(500).json({ error: "Failed to delete category" }); }
});

// MEDIA
router.get("/cms/media", requireAuth, requirePlatformOwner, async (_req, res): Promise<void> => {
  try { res.json(await db.select().from(cmsMediaTable).orderBy(desc(cmsMediaTable.createdAt))); }
  catch (err) { res.status(500).json({ error: "Failed to list media" }); }
});

router.post("/cms/media", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { title, url, mimeType } = req.body ?? {};
    if (!url?.trim()) { res.status(400).json({ error: "url is required" }); return; }
    const [row] = await db.insert(cmsMediaTable).values({ title: title?.trim() || url, url: url.trim(), mimeType }).returning();
    res.status(201).json(row);
  } catch (err) { res.status(500).json({ error: "Failed to add media" }); }
});

router.delete("/cms/media/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try { await db.delete(cmsMediaTable).where(eq(cmsMediaTable.id, req.params.id)); res.json({ ok: true }); }
  catch (err) { res.status(500).json({ error: "Failed to delete media" }); }
});

// REVISIONS
router.get("/cms/content/:id/revisions", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try { res.json(await db.select().from(cmsRevisionsTable).where(eq(cmsRevisionsTable.contentId, req.params.id)).orderBy(desc(cmsRevisionsTable.createdAt))); }
  catch (err) { res.status(500).json({ error: "Failed to list revisions" }); }
});

router.post("/cms/content/:id/revisions/restore/:revisionId", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [revision] = await db.select().from(cmsRevisionsTable).where(and(eq(cmsRevisionsTable.id, req.params.revisionId), eq(cmsRevisionsTable.contentId, req.params.id)));
    if (!revision) { res.status(404).json({ error: "Revision not found" }); return; }
    const [row] = await db.update(cmsContentTable).set({ ...JSON.parse(revision.snapshot), updatedAt: new Date() }).where(eq(cmsContentTable.id, req.params.id)).returning();
    if (!row) { res.status(404).json({ error: "Content not found" }); return; }
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to restore revision" }); }
});

// SCHEDULE
router.post("/cms/content/:id/schedule", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { scheduledAt } = req.body ?? {};
    if (!scheduledAt) { res.status(400).json({ error: "scheduledAt is required" }); return; }
    const [row] = await db.update(cmsContentTable).set({ status: "scheduled", scheduledAt: new Date(scheduledAt), updatedAt: new Date() }).where(eq(cmsContentTable.id, req.params.id)).returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to schedule content" }); }
});

// IMPORT / EXPORT
async function* parseCsvStream(stream: Readable): AsyncGenerator<string[]> {
  let col = ""; let row: string[] = []; let inQuotes = false; let prevCharWasCR = false;
  for await (const rawChunk of stream) {
    const text = (rawChunk as Buffer).toString("utf8");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < text.length && text[i + 1] === '"') { col += '"'; i++; }
          else { inQuotes = false; }
        } else { col += ch; }
        prevCharWasCR = false;
      } else {
        if (ch === '"') { inQuotes = true; prevCharWasCR = false; }
        else if (ch === ",") { row.push(col); col = ""; prevCharWasCR = false; }
        else if (ch === "\r") { row.push(col); col = ""; if (row.some((c) => c !== "")) yield row; row = []; prevCharWasCR = true; }
        else if (ch === "\n") {
          if (!prevCharWasCR) { row.push(col); col = ""; if (row.some((c) => c !== "")) yield row; row = []; }
          prevCharWasCR = false;
        } else { col += ch; prevCharWasCR = false; }
      }
    }
  }
  row.push(col); if (row.some((c) => c !== "")) yield row;
}

router.get("/cms/content/export", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type, status, q } = req.query as Record<string, string | undefined>;
    const conditions = [];
    if (type && type !== "all") conditions.push(eq(cmsContentTable.type, type));
    if (status && status !== "all") conditions.push(eq(cmsContentTable.status, status));
    if (q) conditions.push(or(ilike(cmsContentTable.title, `%${q}%`), ilike(cmsContentTable.body, `%${q}%`), ilike(cmsContentTable.tags, `%${q}%`))!);
    const rows = await db.select().from(cmsContentTable).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(cmsContentTable.updatedAt));
    const lines = [csvRow(CSV_HEADERS), ...rows.map(row => csvRow([row.id, row.type, row.title, row.status, row.author ?? "", row.excerpt ?? "", row.body ?? "", row.tags ?? "", row.categoryId ?? "", row.coverImageUrl ?? "", row.metaTitle ?? "", row.metaDescription ?? "", row.ogImageUrl ?? "", row.canonicalUrl ?? "", row.isFeatured ? "true" : "false", String(row.sortOrder ?? 0)]))];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="cms-export.csv"');
    res.send(lines.join("\n"));
  } catch (err) { res.status(500).json({ error: "Export failed" }); }
});

router.post("/cms/content/import", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  const ct = req.headers["content-type"] ?? "";
  if (!ct.includes("multipart/form-data")) {
    res.status(400).json({ error: "Request must be multipart/form-data with a 'file' field" });
    return;
  }

  const rawStrategy = (req.query.duplicateStrategy as string | undefined) ?? "overwrite";
  const validStrategies = ["overwrite", "skip", "always-create"];
  if (!validStrategies.includes(rawStrategy)) {
    res.status(400).json({ error: `duplicateStrategy must be one of: ${validStrategies.join(", ")}` });
    return;
  }
  const duplicateStrategy = rawStrategy as "overwrite" | "skip" | "always-create";

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  const send = (event: string, data: unknown) => { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };
  let cancelled = false; req.on("close", () => { cancelled = true; });

  try {
    const fileStream = await new Promise<Readable>((resolve, reject) => {
      const bb = busboy({ headers: req.headers, limits: { fileSize: 50 * 1024 * 1024 } });
      let resolved = false;
      bb.on("file", (_, file) => { resolved = true; resolve(file as unknown as Readable); });
      bb.on("error", reject);
      bb.on("close", () => { if (!resolved) reject(new Error("No 'file' field found")); });
      req.pipe(bb);
    });

    const VALID_TYPES = ["post", "article", "announcement", "testimonial", "page", "faq", "nav"];
    const VALID_STATUSES = ["draft", "published", "archived", "scheduled"];
    const VALID_IS_FEATURED = ["true", "false", ""];
    const errors: { row: number; field?: string; message: string }[] = [];
    let created = 0;
    let updatedById = 0;
    let updatedBySlug = 0;
    let skipped = 0;
    let dataRowCount = 0;
    let headerRow: string[] | null = null;
    const colIndex: Record<string, number> = {};
    const get = (row: string[], name: string) => { const idx = colIndex[name]; return idx !== undefined ? (row[idx] ?? "").trim() : ""; };

    send("start", { total: 0 });

    for await (const row of parseCsvStream(fileStream)) {
      if (cancelled) {
        send("cancelled", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
        return;
      }
      if (!headerRow) {
        headerRow = row;
        headerRow.forEach((h, i) => { colIndex[h.trim().toLowerCase()] = i; });
        continue;
      }
      dataRowCount++;
      const rowNum = dataRowCount + 1;

      // Collect all field-level errors for this row before skipping
      const rowErrors: { field?: string; message: string }[] = [];

      const title = get(row, "title");
      if (!title) rowErrors.push({ field: "title", message: "title is required" });
      const typeRaw = get(row, "type"), type = typeRaw || "post";
      if (typeRaw && !VALID_TYPES.includes(typeRaw)) rowErrors.push({ field: "type", message: `"${typeRaw}" invalid` });
      const statusRaw = get(row, "status"), status = statusRaw || "draft";
      if (statusRaw && !VALID_STATUSES.includes(statusRaw)) rowErrors.push({ field: "status", message: `"${statusRaw}" invalid` });
      const isFeaturedRaw = (get(row, "isfeatured") || get(row, "isFeatured") || "").toLowerCase();
      if (!VALID_IS_FEATURED.includes(isFeaturedRaw)) rowErrors.push({ field: "isFeatured", message: `"${isFeaturedRaw}" invalid` });
      const isFeatured = isFeaturedRaw === "true";
      const sortOrderRaw = get(row, "sortorder") || get(row, "sortOrder") || "";
      const sortOrderNum = sortOrderRaw === "" ? 0 : parseInt(sortOrderRaw, 10);
      if (sortOrderRaw !== "" && (isNaN(sortOrderNum) || String(sortOrderNum) !== sortOrderRaw.trim())) {
        rowErrors.push({
          field: "sortOrder",
          message: `"${sortOrderRaw}" is not valid for sortOrder — must be a whole number (e.g. 0, 1, 10)`,
        });
      }
      const sortOrder = isNaN(sortOrderNum) ? 0 : sortOrderNum;

      if (rowErrors.length > 0) {
        for (const re of rowErrors) {
          errors.push({ row: rowNum, field: re.field, message: re.message });
        }
        send("progress", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
        continue;
      }

      const existingId = get(row, "id");
      const body = get(row, "body");
      const author = get(row, "author");
      const excerpt = get(row, "excerpt");
      const tags = get(row, "tags");
      const categoryId = get(row, "categoryid") || get(row, "categoryId") || null;
      const coverImageUrl = get(row, "coverimageurl") || get(row, "coverImageUrl") || null;
      const metaTitle = get(row, "metatitle") || get(row, "metaTitle") || "";
      const metaDescription = get(row, "metadescription") || get(row, "metaDescription") || "";
      const ogImageUrl = get(row, "ogimageurl") || get(row, "ogImageUrl") || "";
      const canonicalUrl = get(row, "canonicalurl") || get(row, "canonicalUrl") || "";
      const titleSlug = slugify(title);

      const updatePayload = {
        title, type: type as any, status: status as any, body, author, excerpt,
        tags, categoryId: categoryId || null, coverImageUrl: coverImageUrl || null,
        metaTitle, metaDescription, ogImageUrl, canonicalUrl,
        isFeatured, sortOrder, slug: titleSlug, updatedAt: new Date(),
      };

      try {
        // 1. Try match by explicit id first
        if (existingId) {
          const [existing] = await db.select({ id: cmsContentTable.id }).from(cmsContentTable).where(eq(cmsContentTable.id, existingId));
          if (existing) {
            await db.update(cmsContentTable).set(updatePayload).where(eq(cmsContentTable.id, existingId));
            updatedById++;
            send("progress", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
            continue;
          }
        }

        // 2. No id match — check for a slug collision (same title slug = likely same content)
        if (duplicateStrategy !== "always-create") {
          const [slugMatch] = await db
            .select({ id: cmsContentTable.id })
            .from(cmsContentTable)
            .where(eq(cmsContentTable.slug, titleSlug));

          if (slugMatch) {
            if (duplicateStrategy === "skip") {
              skipped++;
              send("progress", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
              continue;
            }
            // overwrite: update the matched row
            await db.update(cmsContentTable).set(updatePayload).where(eq(cmsContentTable.id, slugMatch.id));
            updatedBySlug++;
            send("progress", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
            continue;
          }
        }

        // 3. No match found (or always-create) — insert a new row
        await db.insert(cmsContentTable).values({
          type: type as any, title, slug: titleSlug, body, author, excerpt,
          tags, categoryId: categoryId || null, coverImageUrl: coverImageUrl || null,
          metaTitle, metaDescription, ogImageUrl, canonicalUrl,
          isFeatured, sortOrder, status: status as any,
          publishedAt: status === "published" ? new Date() : null,
        });
        created++;
        send("progress", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
      } catch (rowErr) {
        console.error(`CMS import row ${rowNum}:`, rowErr);
        errors.push({ row: rowNum, field: "categoryId", message: "Database error — check that categoryId is a valid existing category UUID" });
        send("progress", { current: dataRowCount, total: 0, created, updated: updatedById + updatedBySlug, skipped, errors });
      }
    }

    if (dataRowCount === 0) {
      send("error", { message: "CSV empty" });
    } else {
      send("done", { created, updatedById, updatedBySlug, skipped, errors, total: dataRowCount });
    }
  } catch (err) {
    console.error(err);
    send("error", { message: "Import failed unexpectedly" });
  } finally {
    res.end();
  }
});

// BULK ACTIONS
router.post("/cms/content/bulk/publish", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
    for (const id of ids) await db.update(cmsContentTable).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() }).where(eq(cmsContentTable.id, id));
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: "Bulk publish failed" }); }
});

router.post("/cms/content/bulk/archive", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
    for (const id of ids) await db.update(cmsContentTable).set({ status: "archived", updatedAt: new Date() }).where(eq(cmsContentTable.id, id));
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: "Bulk archive failed" }); }
});

router.post("/cms/content/bulk/delete", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
    for (const id of ids) await db.delete(cmsContentTable).where(eq(cmsContentTable.id, id));
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: "Bulk delete failed" }); }
});

// CRUD
router.get("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type, status, q, sort, categoryId, featured } = req.query as Record<string, string | undefined>;
    const conditions = [];
    if (type && type !== "all") conditions.push(eq(cmsContentTable.type, type));
    if (status && status !== "all") conditions.push(eq(cmsContentTable.status, status));
    if (categoryId && categoryId !== "all") conditions.push(eq(cmsContentTable.categoryId, categoryId));
    if (featured === "true") conditions.push(eq(cmsContentTable.isFeatured, true));
    if (q) conditions.push(or(ilike(cmsContentTable.title, `%${q}%`), ilike(cmsContentTable.body, `%${q}%`), ilike(cmsContentTable.tags, `%${q}%`))!);
    const orderCol = sort === "views" ? desc(cmsContentTable.viewCount) : sort === "sort_order" ? cmsContentTable.sortOrder : sort === "title" ? cmsContentTable.title : desc(cmsContentTable.updatedAt);
    const rows = await db.select().from(cmsContentTable).where(conditions.length ? and(...conditions) : undefined).orderBy(orderCol);
    const serialized = rows.map(serialize);
    if (q) {
      const qLower = q.toLowerCase();
      for (const item of serialized) {
        const body = (item.body || "").replace(/[#*`_~\[\]()>]/g, " "), lower = body.toLowerCase(), idx = lower.indexOf(qLower);
        if (idx !== -1) {
          const start = Math.max(0, idx - 60), end = Math.min(body.length, idx + q.length + 90);
          let snip = body.slice(start, end).replace(/\s+/g, " ").trim();
          if (start > 0) snip = "…" + snip; if (end < body.length) snip += "…";
          (item as any).snippet = snip; (item as any).snippetMatchStart = start > 0 ? 1 + 60 : idx; (item as any).snippetQuery = q;
        }
      }
    }
    res.json(serialized);
  } catch (err) { res.status(500).json({ error: "Failed to list CMS content" }); }
});

router.post("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type = "post", title, body = "", excerpt, author, tags, coverImageUrl, metaTitle, metaDescription, ogImageUrl, canonicalUrl, isFeatured, scheduledAt, sortOrder, categoryId } = req.body ?? {};
    if (!title?.trim()) { res.status(400).json({ error: "title is required" }); return; }
    const slug = slugify(title), status = scheduledAt ? "scheduled" : "draft";
    const [row] = await db.insert(cmsContentTable).values({ type, title: title.trim(), slug, body, excerpt, author, tags, coverImageUrl, metaTitle, metaDescription, ogImageUrl, canonicalUrl, isFeatured: isFeatured ?? false, scheduledAt: scheduledAt ? new Date(scheduledAt) : null, sortOrder: sortOrder ?? 0, categoryId: categoryId || null, status }).returning();
    res.status(201).json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to create content" }); }
});

router.patch("/cms/content/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [existing] = await db.select().from(cmsContentTable).where(eq(cmsContentTable.id, req.params.id));
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }
    await db.insert(cmsRevisionsTable).values({ contentId: req.params.id, snapshot: JSON.stringify(serialize(existing)), createdBy: "owner" });
    const { title, body, excerpt, author, tags, coverImageUrl, type, metaTitle, metaDescription, ogImageUrl, canonicalUrl, isFeatured, scheduledAt, sortOrder, categoryId, status } = req.body ?? {};
    const updates: any = { updatedAt: new Date() };
    if (title !== undefined) { updates.title = title; updates.slug = slugify(title); }
    if (body !== undefined) updates.body = body;
    if (excerpt !== undefined) updates.excerpt = excerpt;
    if (author !== undefined) updates.author = author;
    if (tags !== undefined) updates.tags = tags;
    if (coverImageUrl !== undefined) updates.coverImageUrl = coverImageUrl;
    if (type !== undefined) updates.type = type;
    if (metaTitle !== undefined) updates.metaTitle = metaTitle;
    if (metaDescription !== undefined) updates.metaDescription = metaDescription;
    if (ogImageUrl !== undefined) updates.ogImageUrl = ogImageUrl;
    if (canonicalUrl !== undefined) updates.canonicalUrl = canonicalUrl;
    if (isFeatured !== undefined) updates.isFeatured = isFeatured;
    if (scheduledAt !== undefined) updates.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
    if (sortOrder !== undefined) updates.sortOrder = sortOrder;
    if (categoryId !== undefined) updates.categoryId = categoryId || null;
    if (status !== undefined) updates.status = status;
    const [row] = await db.update(cmsContentTable).set(updates).where(eq(cmsContentTable.id, req.params.id)).returning();
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to update content" }); }
});

router.post("/cms/content/:id/publish", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db.update(cmsContentTable).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() }).where(eq(cmsContentTable.id, req.params.id)).returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to publish" }); }
});

router.post("/cms/content/:id/unpublish", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db.update(cmsContentTable).set({ status: "draft", updatedAt: new Date() }).where(eq(cmsContentTable.id, req.params.id)).returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to unpublish" }); }
});

router.post("/cms/content/:id/archive", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db.update(cmsContentTable).set({ status: "archived", updatedAt: new Date() }).where(eq(cmsContentTable.id, req.params.id)).returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) { res.status(500).json({ error: "Failed to archive" }); }
});

router.delete("/cms/content/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try { await db.delete(cmsContentTable).where(eq(cmsContentTable.id, req.params.id)); res.json({ ok: true }); }
  catch (err) { res.status(500).json({ error: "Failed to delete content" }); }
});

export default router;
