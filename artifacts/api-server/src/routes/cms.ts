import { Router } from "express";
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

// ─── Public CMS Router (registered before requireAuth) ───────────────────────
// GET /cms/content/:id — unified public+owner handler at the canonical path.
//   Published items: served to everyone, viewCount incremented.
//   Non-published items: served only to authenticated platform owners (inline auth
//   check via getAuth), so the owner CMS UI can preview drafts without a separate path.
// GET /public/cms/content[/:id] — additional explicit public-only endpoints for
//   external consumers (landing page, portals) that must never see unpublished content.
const publicCmsRouter = Router();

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

// GET /cms/content — list with optional ?type=&status=&q=&sort=
router.get("/cms/content", requireAuth, requirePlatformOwner, async (req, res): Promise<void> => {
  try {
    const { type, status, q, sort } = req.query as Record<string, string | undefined>;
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
    const orderCol = sort === "views"
      ? desc(cmsContentTable.viewCount)
      : sort === "sort_order"
      ? cmsContentTable.sortOrder
      : desc(cmsContentTable.updatedAt);

    const rows = await db
      .select()
      .from(cmsContentTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(orderCol);
    res.json(rows.map(serialize));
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
