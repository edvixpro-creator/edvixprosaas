import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import { Calendar, User, Eye, Tag, ArrowRight, Search, BookOpen, School } from "lucide-react";
import { listPublishedContent, type CmsItem } from "@/lib/cms";

const NAV_PRIMARY = "#1e3a5f";
const edvixproLogo = `${import.meta.env.BASE_URL}edvixpro-logo.png`;

function FadeUp({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function BlogCard({ item, index }: { item: CmsItem; index: number }) {
  return (
    <FadeUp delay={index * 0.08}>
      <Link
        href={`/blog/${item.id}`}
        className="group block bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden h-full"
      >
        {item.coverImageUrl ? (
          <div className="aspect-video overflow-hidden bg-slate-100">
            <img
              src={item.coverImageUrl}
              alt={item.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>
        ) : (
          <div className="aspect-video flex items-center justify-center" style={{ background: `${NAV_PRIMARY}10` }}>
            <BookOpen size={40} style={{ color: `${NAV_PRIMARY}40` }} />
          </div>
        )}
        <div className="p-6">
          {item.tags && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {item.tags.split(",").slice(0, 3).map(tag => tag.trim()).filter(Boolean).map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: `${NAV_PRIMARY}10`, color: NAV_PRIMARY }}>
                  <Tag size={9} /> {tag}
                </span>
              ))}
            </div>
          )}
          <h3 className="font-black text-slate-900 text-lg leading-snug mb-2 group-hover:text-[#1e3a5f] transition-colors line-clamp-2">
            {item.title}
          </h3>
          {item.excerpt && (
            <p className="text-sm text-slate-500 leading-relaxed line-clamp-3 mb-4">{item.excerpt}</p>
          )}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div className="flex items-center gap-3 text-xs text-slate-400">
              {item.author && (
                <span className="flex items-center gap-1"><User size={11} /> {item.author}</span>
              )}
              {item.publishedAt && (
                <span className="flex items-center gap-1"><Calendar size={11} /> {formatDate(item.publishedAt)}</span>
              )}
            </div>
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <Eye size={11} /> {item.viewCount}
            </span>
          </div>
        </div>
      </Link>
    </FadeUp>
  );
}

function BlogSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-pulse">
      <div className="aspect-video bg-slate-100" />
      <div className="p-6 space-y-3">
        <div className="h-3 bg-slate-100 rounded w-1/3" />
        <div className="h-5 bg-slate-100 rounded w-4/5" />
        <div className="h-5 bg-slate-100 rounded w-3/5" />
        <div className="h-3 bg-slate-100 rounded w-full" />
        <div className="h-3 bg-slate-100 rounded w-4/5" />
        <div className="flex justify-between pt-3 border-t border-slate-100">
          <div className="h-3 bg-slate-100 rounded w-1/3" />
          <div className="h-3 bg-slate-100 rounded w-1/6" />
        </div>
      </div>
    </div>
  );
}

export default function BlogPage() {
  const [posts, setPosts] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const prev = document.title;
    document.title = "Blog & Insights | EdvixPro";

    const upsertMeta = (attrName: string, attrVal: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrVal}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(attrName, attrVal); document.head.appendChild(el); }
      el.setAttribute("content", content);
    };
    upsertMeta("name", "description", "Expert guides, product updates, and school management tips from the EdvixPro team.");
    upsertMeta("property", "og:title", "Blog & Insights | EdvixPro");
    upsertMeta("property", "og:description", "Expert guides, product updates, and school management tips from the EdvixPro team.");
    upsertMeta("property", "og:type", "website");
    upsertMeta("name", "twitter:card", "summary_large_image");

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
    canonical.href = `${window.location.origin}${window.location.pathname}`;

    return () => { document.title = prev; };
  }, []);

  useEffect(() => {
    listPublishedContent("post").then(data => {
      setPosts(data);
      setLoading(false);
    });
  }, []);

  const filtered = search.trim()
    ? posts.filter(p =>
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.excerpt.toLowerCase().includes(search.toLowerCase()) ||
        p.tags.toLowerCase().includes(search.toLowerCase())
      )
    : posts;

  const featured = filtered.find(p => p.isFeatured) ?? filtered[0];
  const rest = filtered.filter(p => p.id !== featured?.id);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-100 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src={edvixproLogo} alt="EdvixPro" style={{ width: 150, height: "auto" }} />
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm font-medium text-slate-500 hover:text-[#1e3a5f] transition-colors">← Home</Link>
            <a href="#" className="text-sm font-semibold text-white px-5 py-2 rounded-xl transition-all hover:shadow-lg"
              style={{ background: NAV_PRIMARY }}>
              Get Started Free
            </a>
          </div>
        </div>
      </nav>

      {/* Header */}
      <div className="py-20 text-center" style={{ background: `linear-gradient(135deg, ${NAV_PRIMARY} 0%, #0f2340 100%)` }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-5 bg-white/10 text-white/80 border border-white/20">
            <BookOpen size={12} /> EdvixPro Blog
          </div>
          <h1 className="text-4xl sm:text-5xl font-black text-white mb-4">Insights & Updates</h1>
          <p className="text-white/60 text-lg max-w-xl mx-auto mb-10">
            Expert guides, product updates, and school management tips from the EdvixPro team.
          </p>
          <div className="max-w-md mx-auto relative px-6">
            <Search size={16} className="absolute left-9 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search articles…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-white text-slate-900 text-sm shadow-lg outline-none focus:ring-2 focus:ring-white/40"
            />
          </div>
        </motion.div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-16">
        {loading ? (
          <div className="grid md:grid-cols-3 gap-6">
            {Array(6).fill(0).map((_, i) => <BlogSkeleton key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <BookOpen size={48} className="mx-auto mb-4 text-slate-200" />
            <p className="text-slate-400 text-lg font-medium">
              {search ? "No articles match your search." : "No articles published yet. Check back soon!"}
            </p>
          </div>
        ) : (
          <>
            {/* Featured post */}
            {featured && !search && (
              <FadeUp className="mb-12">
                <Link
                  href={`/blog/${featured.id}`}
                  className="group block bg-white rounded-3xl border border-slate-100 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden"
                >
                  <div className="md:flex">
                    <div className="md:w-1/2">
                      {featured.coverImageUrl ? (
                        <div className="aspect-video md:aspect-auto md:h-full overflow-hidden bg-slate-100 min-h-[280px]">
                          <img src={featured.coverImageUrl} alt={featured.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        </div>
                      ) : (
                        <div className="aspect-video md:aspect-auto md:h-full min-h-[280px] flex items-center justify-center"
                          style={{ background: `${NAV_PRIMARY}10` }}>
                          <BookOpen size={64} style={{ color: `${NAV_PRIMARY}30` }} />
                        </div>
                      )}
                    </div>
                    <div className="md:w-1/2 p-8 flex flex-col justify-center">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full mb-4 w-fit"
                        style={{ background: `${NAV_PRIMARY}12`, color: NAV_PRIMARY }}>
                        ⭐ Featured
                      </span>
                      <h2 className="text-2xl md:text-3xl font-black text-slate-900 mb-3 leading-tight group-hover:text-[#1e3a5f] transition-colors">
                        {featured.title}
                      </h2>
                      {featured.excerpt && (
                        <p className="text-slate-500 leading-relaxed mb-6 line-clamp-3">{featured.excerpt}</p>
                      )}
                      <div className="flex items-center gap-4 text-sm text-slate-400 mb-6">
                        {featured.author && <span className="flex items-center gap-1.5"><User size={13} /> {featured.author}</span>}
                        {featured.publishedAt && <span className="flex items-center gap-1.5"><Calendar size={13} /> {formatDate(featured.publishedAt)}</span>}
                      </div>
                      <span className="inline-flex items-center gap-2 text-sm font-bold" style={{ color: NAV_PRIMARY }}>
                        Read article <ArrowRight size={14} />
                      </span>
                    </div>
                  </div>
                </Link>
              </FadeUp>
            )}

            {/* Grid */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(search ? filtered : rest).map((item, i) => (
                <BlogCard key={item.id} item={item} index={i} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-10 mt-16">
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
