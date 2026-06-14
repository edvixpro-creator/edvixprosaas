import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, marketingResourcesTable } from "@workspace/db";
import { getCtx } from "../lib/auth";

const router: IRouter = Router();

function isPO(req: import("express").Request, res: import("express").Response): boolean {
  const ctx = getCtx(req);
  if (!ctx?.user?.isPlatformOwner) { res.status(403).json({ error: "Forbidden" }); return false; }
  return true;
}

// ── PO: list all resources ────────────────────────────────────────────────────
router.get("/marketing-resources", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const resources = await db.select().from(marketingResourcesTable).orderBy(desc(marketingResourcesTable.createdAt));
  res.json(resources);
});

// ── PO: create resource ───────────────────────────────────────────────────────
router.post("/marketing-resources", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { title, description, category, fileUrl, fileName, fileSize, mimeType, isActive } = req.body;
  if (!title) { res.status(400).json({ error: "title is required" }); return; }
  const [resource] = await db.insert(marketingResourcesTable).values({
    title: title.trim(),
    description: description ?? null,
    category: category ?? "document",
    fileUrl: fileUrl ?? null,
    fileName: fileName ?? null,
    fileSize: fileSize ? Number(fileSize) : null,
    mimeType: mimeType ?? null,
    isActive: isActive !== false,
  }).returning();
  res.status(201).json(resource);
});

// ── PO: update resource ───────────────────────────────────────────────────────
router.put("/marketing-resources/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  const { title, description, category, fileUrl, fileName, fileSize, mimeType, isActive } = req.body;
  const [resource] = await db.update(marketingResourcesTable)
    .set({ title, description, category, fileUrl, fileName, fileSize: fileSize ? Number(fileSize) : undefined, mimeType, isActive, updatedAt: new Date() })
    .where(eq(marketingResourcesTable.id, req.params.id))
    .returning();
  if (!resource) { res.status(404).json({ error: "Not found" }); return; }
  res.json(resource);
});

// ── PO: delete resource ───────────────────────────────────────────────────────
router.delete("/marketing-resources/:id", async (req, res): Promise<void> => {
  if (!isPO(req, res)) return;
  await db.delete(marketingResourcesTable).where(eq(marketingResourcesTable.id, req.params.id));
  res.json({ ok: true });
});

// ── Affiliate: list active resources ─────────────────────────────────────────
router.get("/affiliate/me/resources", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx?.user?.email) { res.status(401).json({ error: "Unauthorized" }); return; }
  const resources = await db.select().from(marketingResourcesTable)
    .where(eq(marketingResourcesTable.isActive, true))
    .orderBy(desc(marketingResourcesTable.createdAt));
  res.json(resources);
});

export default router;
