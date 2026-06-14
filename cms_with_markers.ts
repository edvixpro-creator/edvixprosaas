import { Router } from "express";
<<<<<<< ours
=======
import busboy from "busboy";
import { Readable } from "stream";
>>>>>>> theirs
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
// GET /cms/content/:id — unified public+owner handler at the canonical path.
//   Published items: served to everyone, viewCount incremented.
//   Non-published items: served only to authenticated platform owners (inline auth
//   check via getAuth), so the owner CMS UI can preview drafts without a separate path.
// GET /public/cms/content[/:id] — additional explicit public-only endpoints for
//   external consumers (landing page, portals) that must never see unpublished content.
const publicCmsRouter = Router();

// GET /cms/content/import-template — must be before /:id to avoid wildcard capture
publicCmsRouter.get("/cms/content/import-template", async (req, res): Promise<void> => {
  // Require authenticated platform owner (inline check, same pattern as /:id)
  const auth = getAuth(req);
  if (!auth?.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const [dbUser] = await db
    .select({ isPlatformOwner: usersTable.isPlatformOwner })
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, auth.userId));
  if (!dbUser?.isPlatformOwner) { res.status(403).json({ error: "Forbidden" }); return; }

  const example = [
    "",                                  // id — leave blank to create new; fill in to update existing
    "post",                              // type — post | article | announcement | testimonial | page | faq | nav
    "My First Post",                     // title
    "draft",                             // status — draft | published | archived | scheduled
    "Jane Smith",                        // author
    "A short summary of the content.",   // excerpt
    "Full body text goes here.",         // body
    "education,tips",                    // tags — comma-separated
    "",                                  // categoryId — UUID of an existing category (optional)
    "",                                  // coverImageUrl — https://... (optional)
    "",                                  // metaTitle (optional, defaults to title)
    "",                                  // metaDescription (optional)
    "",                                  // ogImageUrl (optional)
    "",                                  // canonicalUrl (optional)
    "false",                             // isFeatured — true | false
    "0",                                 // sortOrder — integer
  ];
  const lines = [csvRow(CSV_HEADERS), csvRow(example)];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="cms-import-template.csv"');
  res.send(lines.join("\n"));
});

publicCmsRouter.get("/cms/content/:id", async (req, res): Promise<void> => {
  try {
    const [row] = await db
      .select()
      .from(cmsContentTable)
      .where(eq(cmsContentTable.id, req.params.id));
    if (!row) { res.status(404).json({ error: "Not found" }); return; }

    if (row.status === "published") {
      // Public access — increment view count (fire-and-forget) and return
      db.update(cmsContentTable)
        .set({ viewCount: sql`${cmsContentTable.viewCount} + 1` })
        .where(eq(cmsContentTable.id, req.params.id))
        .catch(() => {});
      res.json(serialize(row));
      return;
    }

    // Non-published: require platform-owner authentication (inline check)
    const auth = getAuth(req);
    if (!auth?.userId) {
      // Intentionally 404 (not 403) to avoid leaking existence of non-published content
      res.status(404).json({ error: "Not found" });
      return;
    }
    const [dbUser] = await db
      .select({ isPlatformOwner: usersTable.isPlatformOwner })
      .from(usersTable)
      .where(eq(usersTable.clerkUserId, auth.userId));
    if (!dbUser?.isPlatformOwner) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    // Owner can see any status item without viewCount increment
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch content" });
  }
});

// List published content publicly (for landing page / portals)
publicCmsRouter.get("/public/cms/content", async (req, res): Promise<void> => {
  try {
    const { type, q } = req.query as Record<string, string | undefined>;
    const conditions: ReturnType<typeof eq>[] = [eq(cmsContentTable.status, "published")];
    if (type && type !== "all") conditions.push(eq(cmsContentTable.type, type) as any);
    if (q) conditions.push(ilike(cmsContentTable.title, `%${q}%`) as any);
    const rows = await db
      .select()
      .from(cmsContentTable)
      .where(and(...conditions))
      .orderBy(desc(cmsContentTable.publishedAt));
    res.json(rows.map(serialize));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list content" });
  }
});

publicCmsRouter.get("/public/cms/content/:id", async (req, res): Promise<void> => {
  try {
    const [row] = await db
      .select()
      .from(cmsContentTable)
      .where(and(eq(cmsContentTable.id, req.params.id), eq(cmsContentTable.status, "published")));
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    db.update(cmsContentTable)
      .set({ viewCount: sql`${cmsContentTable.viewCount} + 1` })
      .where(eq(cmsContentTable.id, req.params.id))
      .catch(() => {});
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch content" });
  }
});

export { publicCmsRouter };

const router = Router();

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function serialize(row: typeof cmsContentTable.$inferSelect) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    slug: row.slug,
    body: row.body,
    excerpt: row.excerpt ?? "",
    status: row.status,
    author: row.author ?? "",
    tags: row.tags ?? "",
    coverImageUrl: row.coverImageUrl ?? null,
    publishedAt: row.publishedAt ?? null,
    metaTitle: row.metaTitle ?? "",
    metaDescription: row.metaDescription ?? "",
    ogImageUrl: row.ogImageUrl ?? "",
    canonicalUrl: row.canonicalUrl ?? "",
    isFeatured: row.isFeatured,
    scheduledAt: row.scheduledAt ?? null,
    sortOrder: row.sortOrder,
    viewCount: row.viewCount,
    categoryId: row.categoryId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ── Scheduler: auto-publish scheduled items ──────────────────────────────────
setInterval(async () => {
  try {
    await db
      .update(cmsContentTable)
      .set({ status: "published", publishedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(cmsContentTable.status, "scheduled"),
          sql`${cmsContentTable.scheduledAt} <= now()`
        )
      );
  } catch (err) {
    console.error("[CMS scheduler]", err);
  }
}, 60_000);

// ═══════════════════════════════════════════════════════════════════════════════
// CATEGORIES
// ═══════════════════════════════════════════════════════════════════════════════

router.get("/cms/categories", requireAuth, requirePlatformOwner, async (_req, res): Promise<void> => {
  try {
    const rows = await db.select().from(cmsCategoriesTable).orderBy(cmsCategoriesTable.name);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list categories" });
  }
});

router.post("/cms/categories", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { name, description } = req.body ?? {};
    if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }
    const slug = slugify(name);
    const [row] = await db
      .insert(cmsCategoriesTable)
      .values({ name: name.trim(), slug, description })
      .returning();
    res.status(201).json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create category" });
  }
});

router.delete("/cms/categories/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    await db.delete(cmsCategoriesTable).where(eq(cmsCategoriesTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete category" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// MEDIA LIBRARY
// ═══════════════════════════════════════════════════════════════════════════════

router.get("/cms/media", requireAuth, requirePlatformOwner, async (_req, res): Promise<void> => {
  try {
    const rows = await db.select().from(cmsMediaTable).orderBy(desc(cmsMediaTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list media" });
  }
});

router.post("/cms/media", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { title, url, mimeType } = req.body ?? {};
    if (!url?.trim()) { res.status(400).json({ error: "url is required" }); return; }
    const [row] = await db
      .insert(cmsMediaTable)
      .values({ title: title?.trim() || url, url: url.trim(), mimeType })
      .returning();
    res.status(201).json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add media" });
  }
});

router.delete("/cms/media/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    await db.delete(cmsMediaTable).where(eq(cmsMediaTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete media" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// CONTENT — REVISIONS  (must be before /:id routes)
// ═══════════════════════════════════════════════════════════════════════════════

router.get("/cms/content/:id/revisions", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const rows = await db
      .select()
      .from(cmsRevisionsTable)
      .where(eq(cmsRevisionsTable.contentId, req.params.id))
      .orderBy(desc(cmsRevisionsTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list revisions" });
  }
});

router.post("/cms/content/:id/revisions/restore/:revisionId", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    // Verify revision belongs to this content item (prevents cross-content restore)
    const [revision] = await db
      .select()
      .from(cmsRevisionsTable)
      .where(and(eq(cmsRevisionsTable.id, req.params.revisionId), eq(cmsRevisionsTable.contentId, req.params.id)));
    if (!revision) { res.status(404).json({ error: "Revision not found" }); return; }
    const snapshot = JSON.parse(revision.snapshot);
    const [row] = await db
      .update(cmsContentTable)
      .set({ ...snapshot, updatedAt: new Date() })
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    if (!row) { res.status(404).json({ error: "Content not found" }); return; }
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to restore revision" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// CONTENT — SCHEDULE  (must be before /:id)
// ═══════════════════════════════════════════════════════════════════════════════

router.post("/cms/content/:id/schedule", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { scheduledAt } = req.body ?? {};
    if (!scheduledAt) { res.status(400).json({ error: "scheduledAt is required" }); return; }
    const [row] = await db
      .update(cmsContentTable)
      .set({ status: "scheduled", scheduledAt: new Date(scheduledAt), updatedAt: new Date() })
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to schedule content" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// CONTENT — IMPORT / EXPORT  (must be before /:id)
// ═══════════════════════════════════════════════════════════════════════════════

<<<<<<< ours
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let col = "";
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { col += '"'; i++; }
        else { inQuotes = false; }
      } else {
        col += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(col); col = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(col); col = "";
        rows.push(row); row = [];
      } else {
        col += ch;
      }
    }
  }
  row.push(col);
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
=======
// Async generator: parses CSV from a Node.js Readable stream one row at a time.
// Handles quoted fields, escaped double-quotes, \r\n and \n line endings, and
// chunk boundaries that split a \r\n pair across two chunks.
async function* parseCsvStream(stream: Readable): AsyncGenerator<string[]> {
  let col = "";
  let row: string[] = [];
  let inQuotes = false;
  let prevCharWasCR = false;

  for await (const rawChunk of stream) {
    const text = (rawChunk as Buffer).toString("utf8");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < text.length && text[i + 1] === '"') {
            col += '"'; i++;            // escaped double-quote
          } else {
            inQuotes = false;
          }
        } else {
          col += ch;
        }
        prevCharWasCR = false;
      } else {
        if (ch === '"') {
          inQuotes = true;
          prevCharWasCR = false;
        } else if (ch === ",") {
          row.push(col); col = "";
          prevCharWasCR = false;
        } else if (ch === "\r") {
          row.push(col); col = "";
          if (row.some((c) => c !== "")) yield row;
          row = [];
          prevCharWasCR = true;
        } else if (ch === "\n") {
          if (prevCharWasCR) {
            // The \r already emitted the row — skip this \n
          } else {
            row.push(col); col = "";
            if (row.some((c) => c !== "")) yield row;
            row = [];
          }
          prevCharWasCR = false;
        } else {
          col += ch;
          prevCharWasCR = false;
        }
      }
    }
  }

  // Flush any trailing partial row
  row.push(col);
  if (row.some((c) => c !== "")) yield row;
>>>>>>> theirs
}

// GET /cms/content/export — download all (or filtered) content as CSV
router.get("/cms/content/export", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type, status, q } = req.query as Record<string, string | undefined>;
    const conditions = [];
    if (type && type !== "all") conditions.push(eq(cmsContentTable.type, type));
    if (status && status !== "all") conditions.push(eq(cmsContentTable.status, status));
    if (q) {
      conditions.push(
        or(
          ilike(cmsContentTable.title, `%${q}%`),
          ilike(cmsContentTable.body, `%${q}%`),
          ilike(cmsContentTable.tags, `%${q}%`)
        )!
      );
    }
    const rows = await db
      .select()
      .from(cmsContentTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(cmsContentTable.updatedAt));

    const lines: string[] = [csvRow(CSV_HEADERS)];
    for (const row of rows) {
      lines.push(csvRow([
        row.id,
        row.type,
        row.title,
        row.status,
        row.author ?? "",
        row.excerpt ?? "",
        row.body ?? "",
        row.tags ?? "",
        row.categoryId ?? "",
        row.coverImageUrl ?? "",
        row.metaTitle ?? "",
        row.metaDescription ?? "",
        row.ogImageUrl ?? "",
        row.canonicalUrl ?? "",
        row.isFeatured ? "true" : "false",
        String(row.sortOrder ?? 0),
      ]));
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="cms-export.csv"');
    res.send(lines.join("\n"));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Export failed" });
  }
});

<<<<<<< ours
// POST /cms/content/import — bulk create/update from CSV (streams SSE progress)
router.post("/cms/content/import", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  const { csv } = req.body ?? {};
  if (typeof csv !== "string" || !csv.trim()) {
    res.status(400).json({ error: "csv string is required" });
    return;
  }

  const allRows = parseCsv(csv.trim());
  if (allRows.length < 2) {
    res.status(400).json({ error: "CSV must have a header row and at least one data row" });
    return;
  }

  // Switch to SSE so the client gets row-level progress in real time
=======
// POST /cms/content/import — bulk create/update from CSV (multipart/form-data → SSE progress)
// Accepts the CSV as a file field named "file" in a multipart upload.
// Parses the CSV as a stream so the server never loads all rows into memory at once.
// Streams SSE progress events back to the client while processing each row.
router.post("/cms/content/import", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  const ct = req.headers["content-type"] ?? "";
  if (!ct.includes("multipart/form-data")) {
    res.status(400).json({ error: "Request must be multipart/form-data with a 'file' field" });
    return;
  }

  // Switch to SSE immediately so the client can start reading before all rows are processed
>>>>>>> theirs
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

<<<<<<< ours
  // Track whether the client disconnected (cancel)
  let cancelled = false;
  req.on("close", () => { cancelled = true; });

  try {
    const [headerRow, ...dataRows] = allRows;
    const colIndex: Record<string, number> = {};
    headerRow.forEach((h, i) => { colIndex[h.trim().toLowerCase()] = i; });
=======
  try {
    // Extract the CSV file stream from the multipart body using busboy
    const fileStream = await new Promise<Readable>((resolve, reject) => {
      const bb = busboy({ headers: req.headers, limits: { fileSize: 50 * 1024 * 1024 } }); // 50 MB limit
      let resolved = false;
      bb.on("file", (_fieldname, file) => {
        resolved = true;
        resolve(file as unknown as Readable);
      });
      bb.on("error", reject);
      bb.on("close", () => {
        if (!resolved) reject(new Error("No 'file' field found in multipart body"));
      });
      req.pipe(bb);
    });

    const errors: { row: number; message: string }[] = [];
    let created = 0;
    let updated = 0;
    let dataRowCount = 0;        // number of data rows processed so far
    let headerRow: string[] | null = null;
    const colIndex: Record<string, number> = {};
>>>>>>> theirs

    const get = (row: string[], name: string) => {
      const idx = colIndex[name];
      return idx !== undefined ? (row[idx] ?? "").trim() : "";
    };

<<<<<<< ours
    const total = dataRows.length;
    const errors: { row: number; field?: string; message: string }[] = [];
    let created = 0;
    let updated = 0;

    const VALID_TYPES = ["post", "article", "announcement", "testimonial", "page", "faq", "nav"];
    const VALID_STATUSES = ["draft", "published", "archived", "scheduled"];
    const VALID_IS_FEATURED = ["true", "false", ""];

    send("start", { total });

    for (let i = 0; i < dataRows.length; i++) {
      // Exit early if client disconnected
      if (cancelled) {
        send("cancelled", { current: i, total, created, updated, errors });
        return;
      }
      const row = dataRows[i];
      const rowNum = i + 2; // 1-indexed, accounting for header

      // Collect all field-level errors for this row before skipping
      const rowErrors: { field: string; message: string }[] = [];

      const title = get(row, "title");
      if (!title) {
        rowErrors.push({ field: "title", message: "title is required" });
      }

      const typeRaw = get(row, "type");
      const type = typeRaw || "post";
      if (typeRaw && !VALID_TYPES.includes(typeRaw)) {
        rowErrors.push({
          field: "type",
          message: `"${typeRaw}" is not a valid type — must be one of: ${VALID_TYPES.join(", ")}`,
        });
      }

      const statusRaw = get(row, "status");
      const status = statusRaw || "draft";
      if (statusRaw && !VALID_STATUSES.includes(statusRaw)) {
        rowErrors.push({
          field: "status",
          message: `"${statusRaw}" is not a valid status — must be one of: ${VALID_STATUSES.join(", ")}`,
        });
      }

      const isFeaturedRaw = (get(row, "isfeatured") || get(row, "isFeatured") || "").toLowerCase();
      if (!VALID_IS_FEATURED.includes(isFeaturedRaw)) {
        rowErrors.push({
          field: "isFeatured",
          message: `"${isFeaturedRaw}" is not valid for isFeatured — must be "true" or "false"`,
        });
      }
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
        send("progress", { current: i + 1, total, created, updated, errors });
=======
    // Send start with total=0 — we don't know the row count until the stream ends
    send("start", { total: 0 });

    for await (const row of parseCsvStream(fileStream)) {
      if (!headerRow) {
        // First row is the header
        headerRow = row;
        headerRow.forEach((h, i) => { colIndex[h.trim().toLowerCase()] = i; });
        continue;
      }

      dataRowCount++;
      const rowNum = dataRowCount + 1; // 1-indexed; +1 accounts for header row

      const title = get(row, "title");
      if (!title) {
        errors.push({ row: rowNum, message: "title is required" });
        send("progress", { current: dataRowCount, total: 0, created, updated, errors });
        continue;
      }

      const type = get(row, "type") || "post";
      const validTypes = ["post", "article", "announcement", "testimonial", "page", "faq", "nav"];
      if (!validTypes.includes(type)) {
        errors.push({ row: rowNum, message: `invalid type "${type}" — must be one of ${validTypes.join(", ")}` });
        send("progress", { current: dataRowCount, total: 0, created, updated, errors });
        continue;
      }

      const status = get(row, "status") || "draft";
      const validStatuses = ["draft", "published", "archived", "scheduled"];
      if (!validStatuses.includes(status)) {
        errors.push({ row: rowNum, message: `invalid status "${status}" — must be one of ${validStatuses.join(", ")}` });
        send("progress", { current: dataRowCount, total: 0, created, updated, errors });
>>>>>>> theirs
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
<<<<<<< ours
=======
      const isFeaturedRaw = get(row, "isfeatured") || get(row, "isFeatured") || "";
      const isFeatured = isFeaturedRaw.toLowerCase() === "true";
      const sortOrderRaw = get(row, "sortorder") || get(row, "sortOrder") || "0";
      const sortOrder = parseInt(sortOrderRaw, 10) || 0;
>>>>>>> theirs

      try {
        if (existingId) {
          const [existing] = await db
            .select({ id: cmsContentTable.id })
            .from(cmsContentTable)
            .where(eq(cmsContentTable.id, existingId));

          if (existing) {
            await db.update(cmsContentTable).set({
              title, type: type as any, status: status as any, body, author, excerpt,
              tags, categoryId: categoryId || null, coverImageUrl: coverImageUrl || null,
              metaTitle, metaDescription, ogImageUrl, canonicalUrl,
              isFeatured, sortOrder, slug: slugify(title), updatedAt: new Date(),
            }).where(eq(cmsContentTable.id, existingId));
            updated++;
<<<<<<< ours
            send("progress", { current: i + 1, total, created, updated, errors });
=======
            send("progress", { current: dataRowCount, total: 0, created, updated, errors });
>>>>>>> theirs
            continue;
          }
        }

        await db.insert(cmsContentTable).values({
          type: type as any, title, slug: slugify(title), body, author, excerpt,
          tags, categoryId: categoryId || null, coverImageUrl: coverImageUrl || null,
          metaTitle, metaDescription, ogImageUrl, canonicalUrl,
          isFeatured, sortOrder, status: status as any,
          publishedAt: status === "published" ? new Date() : null,
        });
        created++;
<<<<<<< ours
        send("progress", { current: i + 1, total, created, updated, errors });
      } catch (rowErr) {
        console.error(`CMS import row ${rowNum}:`, rowErr);
        errors.push({ row: rowNum, field: "categoryId", message: "Database error — check that categoryId is a valid existing category UUID" });
        send("progress", { current: i + 1, total, created, updated, errors });
      }
    }

    send("done", { created, updated, errors });
=======
        send("progress", { current: dataRowCount, total: 0, created, updated, errors });
      } catch (rowErr) {
        console.error(`CMS import row ${rowNum}:`, rowErr);
        errors.push({ row: rowNum, message: "Database error — check that categoryId exists if provided" });
        send("progress", { current: dataRowCount, total: 0, created, updated, errors });
      }
    }

    if (dataRowCount === 0) {
      send("error", { message: "CSV must have a header row and at least one data row" });
    } else {
      // Send total as the final row count now that we know it
      send("done", { created, updated, errors, total: dataRowCount });
    }
>>>>>>> theirs
  } catch (err) {
    console.error(err);
    send("error", { message: "Import failed unexpectedly" });
  } finally {
    res.end();
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// CONTENT — BULK ACTIONS  (must be before /:id)
// ═══════════════════════════════════════════════════════════════════════════════

router.post("/cms/content/bulk/publish", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
    for (const id of ids) {
      await db.update(cmsContentTable).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() }).where(eq(cmsContentTable.id, id));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Bulk publish failed" });
  }
});

router.post("/cms/content/bulk/archive", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
    for (const id of ids) {
      await db.update(cmsContentTable).set({ status: "archived", updatedAt: new Date() }).where(eq(cmsContentTable.id, id));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Bulk archive failed" });
  }
});

router.post("/cms/content/bulk/delete", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { ids } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
    for (const id of ids) {
      await db.delete(cmsContentTable).where(eq(cmsContentTable.id, id));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Bulk delete failed" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// CONTENT — CRUD
// ═══════════════════════════════════════════════════════════════════════════════

// GET /cms/content — list with optional ?type=&status=&q=&sort=&categoryId=&featured=
router.get("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type, status, q, sort, categoryId, featured } = req.query as Record<string, string | undefined>;
    const conditions = [];
    if (type && type !== "all") conditions.push(eq(cmsContentTable.type, type));
    if (status && status !== "all") conditions.push(eq(cmsContentTable.status, status));
    if (categoryId && categoryId !== "all") conditions.push(eq(cmsContentTable.categoryId, categoryId));
    if (featured === "true") conditions.push(eq(cmsContentTable.isFeatured, true));
    if (q) {
      conditions.push(
        or(
          ilike(cmsContentTable.title, `%${q}%`),
          ilike(cmsContentTable.body, `%${q}%`),
          ilike(cmsContentTable.tags, `%${q}%`)
        )!
      );
    }
    const orderCol = sort === "views"
      ? desc(cmsContentTable.viewCount)
      : sort === "sort_order"
      ? cmsContentTable.sortOrder
      : sort === "title"
      ? cmsContentTable.title
      : desc(cmsContentTable.updatedAt);

    const rows = await db
      .select()
      .from(cmsContentTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(orderCol);

    const serialized = rows.map(serialize);
    if (q) {
      const qLower = q.toLowerCase();
      for (const item of serialized) {
        const body = (item.body || "").replace(/[#*`_~\[\]()>]/g, " ");
        const lower = body.toLowerCase();
        const idx = lower.indexOf(qLower);
        if (idx !== -1) {
          const start = Math.max(0, idx - 60);
          const end = Math.min(body.length, idx + q.length + 90);
          let snip = body.slice(start, end).replace(/\s+/g, " ").trim();
          if (start > 0) snip = "…" + snip;
          if (end < body.length) snip += "…";
          (item as any).snippet = snip;
          (item as any).snippetMatchStart = start > 0 ? 1 + 60 : idx;
          (item as any).snippetQuery = q;
        }
      }
    }

    res.json(serialized);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list CMS content" });
  }
});

// POST /cms/content — create
router.post("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const {
      type = "post", title, body = "", excerpt, author, tags, coverImageUrl,
      metaTitle, metaDescription, ogImageUrl, canonicalUrl,
      isFeatured, scheduledAt, sortOrder, categoryId,
    } = req.body ?? {};
    if (!title?.trim()) { res.status(400).json({ error: "title is required" }); return; }
    const slug = slugify(title);
    const status = scheduledAt ? "scheduled" : "draft";
    const [row] = await db
      .insert(cmsContentTable)
      .values({
        type, title: title.trim(), slug, body, excerpt, author, tags, coverImageUrl,
        metaTitle, metaDescription, ogImageUrl, canonicalUrl,
        isFeatured: isFeatured ?? false,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        sortOrder: sortOrder ?? 0,
        categoryId: categoryId || null,
        status,
      })
      .returning();
    res.status(201).json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create content" });
  }
});

// PATCH /cms/content/:id — update (auto-snapshots previous state as a revision)
router.patch("/cms/content/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [existing] = await db.select().from(cmsContentTable).where(eq(cmsContentTable.id, req.params.id));
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }

    // Snapshot previous state as revision
    await db.insert(cmsRevisionsTable).values({
      contentId: req.params.id,
      snapshot: JSON.stringify(serialize(existing)),
      createdBy: "owner",
    });

    const {
      title, body, excerpt, author, tags, coverImageUrl, type,
      metaTitle, metaDescription, ogImageUrl, canonicalUrl,
      isFeatured, scheduledAt, sortOrder, categoryId, status,
    } = req.body ?? {};

    const updates: Partial<typeof cmsContentTable.$inferInsert> = {
      updatedAt: new Date(),
    };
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

    const [row] = await db
      .update(cmsContentTable)
      .set(updates)
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update content" });
  }
});

// POST /cms/content/:id/publish
router.post("/cms/content/:id/publish", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db
      .update(cmsContentTable)
      .set({ status: "published", publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to publish" });
  }
});

// POST /cms/content/:id/unpublish
router.post("/cms/content/:id/unpublish", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db
      .update(cmsContentTable)
      .set({ status: "draft", updatedAt: new Date() })
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unpublish" });
  }
});

// POST /cms/content/:id/archive
router.post("/cms/content/:id/archive", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db
      .update(cmsContentTable)
      .set({ status: "archived", updatedAt: new Date() })
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to archive" });
  }
});

// DELETE /cms/content/:id
router.delete("/cms/content/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    await db.delete(cmsContentTable).where(eq(cmsContentTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete content" });
  }
});

export default router;
