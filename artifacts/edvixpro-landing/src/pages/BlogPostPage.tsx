import { useState, useEffect } from "react";
import { Link, useParams } from "wouter";
import { motion } from "framer-motion";
import { Calendar, User, Eye, Tag, ArrowLeft, School, Share2, BookOpen } from "lucide-react";
import { getPublishedContent, type CmsItem } from "@/lib/cms";

const NAV_PRIMARY = "#1e3a5f";
const edvixproLogo = `${import.meta.env.BASE_URL}edvixpro-logo.png`;

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function setPageMeta(item: CmsItem) {
  const title = item.metaTitle || item.title;
  const description = item.metaDescription || item.excerpt;
  const image = item.ogImageUrl || item.coverImageUrl || "";

  document.title = `${title} | EdvixPro Blog`;

  const upsertMeta = (selector: string, attrName: string, attrVal: string, contentVal: string) => {
    let el = document.querySelector(selector) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attrName, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute("content", contentVal);
  };

  upsertMeta('meta[name="description"]', "name", "description", description);
  upsertMeta('meta[property="og:title"]', "property", "og:title", title);
  upsertMeta('meta[property="og:description"]', "property", "og:description", description);
  upsertMeta('meta[property="og:type"]', "property", "og:type", "article");
  upsertMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
  if (image) upsertMeta('meta[property="og:image"]', "property", "og:image", image);

  if (item.canonicalUrl) {
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) { link = document.createElement("link"); link.rel = "canonical"; document.head.appendChild(link); }
    link.href = item.canonicalUrl;
  }
}

function injectJsonLd(item: CmsItem) {
  const existing = document.getElementById("cms-jsonld");
  if (existing) existing.remove();

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": item.metaTitle || item.title,
    "description": item.metaDescription || item.excerpt,
    "datePublished": item.publishedAt ?? undefined,
    "dateModified": item.updatedAt,
    "url": item.canonicalUrl || window.location.href,
    "publisher": {
      "@type": "Organization",
      "name": "EdvixPro",
      "url": window.location.origin,
    },
    "interactionStatistic": {
      "@type": "InteractionCounter",
      "interactionType": { "@type": "WatchAction" },
      "userInteractionCount": item.viewCount,
    },
  };
  if (item.author) schema["author"] = { "@type": "Person", "name": item.author };
  if (item.ogImageUrl || item.coverImageUrl) schema["image"] = item.ogImageUrl || item.coverImageUrl;

  const script = document.createElement("script");
  script.id = "cms-jsonld";
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

function cleanupMeta() {
  document.title = "EdvixPro — AI-Powered School Management";
  document.getElementById("cms-jsonld")?.remove();
}

export default function BlogPostPage() {
  const { id } = useParams<{ id: string }>();
  const [post, setPost] = useState<CmsItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setNotFound(false);
    getPublishedContent(id).then(data => {
      if (!data) { setNotFound(true); setLoading(false); return; }
      setPost(data);
      setLoading(false);
      setPageMeta(data);
      injectJsonLd(data);
    });
    return () => cleanupMeta();
  }, [id]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 rounded-full animate-spin mx-auto mb-4"
            style={{ borderColor: `${NAV_PRIMARY}30`, borderTopColor: NAV_PRIMARY }} />
          <p className="text-slate-400 text-sm">Loading article…</p>
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-center px-6">
        <BookOpen size={56} className="mb-4 text-slate-200" />
        <h1 className="text-2xl font-black text-slate-900 mb-2">Article not found</h1>
        <p className="text-slate-400 mb-8">This article may have been unpublished or the link is incorrect.</p>
        <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-bold text-white px-5 py-2.5 rounded-xl"
          style={{ background: NAV_PRIMARY }}>← Back to Blog</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-100 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src={edvixproLogo} alt="EdvixPro" style={{ width: 150, height: "auto" }} />
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/blog" className="text-sm font-medium text-slate-500 hover:text-[#1e3a5f] transition-colors flex items-center gap-1.5">
              <ArrowLeft size={14} /> Blog
            </Link>
            <a href="#" className="text-sm font-semibold text-white px-5 py-2 rounded-xl transition-all hover:shadow-lg"
              style={{ background: NAV_PRIMARY }}>
              Get Started Free
            </a>
          </div>
        </div>
      </nav>

      <article className="max-w-3xl mx-auto px-6 py-16">
        {/* Tags */}
        {post.tags && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap gap-2 mb-5">
            {post.tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
              <span key={tag} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: `${NAV_PRIMARY}10`, color: NAV_PRIMARY }}>
                <Tag size={9} /> {tag}
              </span>
            ))}
          </motion.div>
        )}

        {/* Title */}
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 leading-tight mb-6"
        >
          {post.title}
        </motion.h1>

        {/* Meta row */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex flex-wrap items-center gap-5 text-sm text-slate-400 pb-6 mb-8 border-b border-slate-100"
        >
          {post.author && (
            <span className="flex items-center gap-1.5 font-medium text-slate-600">
              <User size={14} /> {post.author}
            </span>
          )}
          {post.publishedAt && (
            <span className="flex items-center gap-1.5"><Calendar size={14} /> {formatDate(post.publishedAt)}</span>
          )}
          <span className="flex items-center gap-1.5"><Eye size={14} /> {post.viewCount.toLocaleString()} views</span>
          <button
            onClick={handleShare}
            className="ml-auto flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border hover:bg-slate-50 transition-colors"
            style={{ borderColor: `${NAV_PRIMARY}30`, color: NAV_PRIMARY }}
          >
            <Share2 size={12} /> {copied ? "Copied!" : "Share"}
          </button>
        </motion.div>

        {/* Cover image */}
        {post.coverImageUrl && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.12 }}
            className="rounded-2xl overflow-hidden mb-10 shadow-md"
          >
            <img src={post.coverImageUrl} alt={post.title} className="w-full object-cover" />
          </motion.div>
        )}

        {/* Excerpt lead */}
        {post.excerpt && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="text-xl text-slate-500 leading-relaxed mb-8 font-medium"
          >
            {post.excerpt}
          </motion.p>
        )}

        {/* Body */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.18 }}
          className="prose prose-slate prose-lg max-w-none"
          dangerouslySetInnerHTML={{ __html: post.body }}
        />

        {/* Share footer */}
        <div className="mt-16 pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: NAV_PRIMARY }}>
            <ArrowLeft size={14} /> All articles
          </Link>
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl border transition-colors hover:bg-slate-50"
            style={{ borderColor: `${NAV_PRIMARY}30`, color: NAV_PRIMARY }}
          >
            <Share2 size={14} /> {copied ? "Link copied!" : "Share this article"}
          </button>
        </div>
      </article>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-10 mt-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/10">
              <School size={14} className="text-white" />
            </div>
            <span className="font-black uppercase tracking-wider text-sm">EdvixPro</span>
          </div>
          <p className="text-xs text-slate-500">&copy; {new Date().getFullYear()} EdvixPro. All rights reserved.</p>
          <Link href="/" className="text-xs text-slate-400 hover:text-white transition-colors">← Back to home</Link>
        </div>
      </footer>
    </div>
  );
}
