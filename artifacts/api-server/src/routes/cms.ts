import { Router } from "express";
import { db } from "@workspace/db";
import { cmsContentTable } from "@workspace/db";
import { eq, desc, and, ilike, or } from "drizzle-orm";
import { requireAuth, requirePlatformOwner } from "../lib/auth";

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
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// GET /cms/content — list with optional ?type=&status=&q=
router.get("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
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
    res.json(rows.map(serialize));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list CMS content" });
  }
});

// GET /cms/content/:id
router.get("/cms/content/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const [row] = await db.select().from(cmsContentTable).where(eq(cmsContentTable.id, req.params.id));
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch content" });
  }
});

// POST /cms/content — create
router.post("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type = "post", title, body = "", excerpt, author, tags, coverImageUrl } = req.body ?? {};
    if (!title?.trim()) { res.status(400).json({ error: "title is required" }); return; }
    const slug = slugify(title);
    const [row] = await db
      .insert(cmsContentTable)
      .values({ type, title: title.trim(), slug, body, excerpt, author, tags, coverImageUrl, status: "draft" })
      .returning();
    res.status(201).json(serialize(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create content" });
  }
});

// PATCH /cms/content/:id — update
router.patch("/cms/content/:id", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { title, body, excerpt, author, tags, coverImageUrl, type } = req.body ?? {};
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
    const [row] = await db
      .update(cmsContentTable)
      .set(updates)
      .where(eq(cmsContentTable.id, req.params.id))
      .returning();
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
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
