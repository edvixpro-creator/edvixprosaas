const API_BASE = "/api";

export interface CmsItem {
  id: string;
  type: string;
  title: string;
  slug: string;
  body: string;
  excerpt: string;
  status: string;
  author: string;
  tags: string;
  coverImageUrl: string | null;
  publishedAt: string | null;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  canonicalUrl: string;
  isFeatured: boolean;
  scheduledAt: string | null;
  sortOrder: number;
  viewCount: number;
  categoryId: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function listPublishedContent(type?: string): Promise<CmsItem[]> {
  try {
    const params = new URLSearchParams();
    if (type) params.set("type", type);
    const res = await fetch(`${API_BASE}/public/cms/content?${params.toString()}`);
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export async function getPublishedContent(id: string): Promise<CmsItem | null> {
  try {
    const res = await fetch(`${API_BASE}/public/cms/content/${id}`);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}
