"use client";

import { useEffect, useState, useRef, use } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// ── Clean, Minimal Palette ──────────────────────────────────────────────────
const CATEGORY_COLORS = {
  AI: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-100" },
  Technology: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-100" },
  Startups: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-100" },
  "Cyber Security": { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-100" },
  Business: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-100" },
  Science: { bg: "bg-teal-50", text: "text-teal-700", border: "border-teal-100" },
  Culture: { bg: "bg-fuchsia-50", text: "text-fuchsia-700", border: "border-fuchsia-100" },
  default: { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-100" },
};

function getCategoryColor(cat) {
  return CATEGORY_COLORS[cat] || CATEGORY_COLORS.default;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatViews(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return n?.toString() || "0";
}

function parseSources(raw) {
  if (!raw) return [];
  try { return typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return []; }
}

function parseTags(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return typeof raw === "string" ? raw.split(",").map((t) => t.trim()) : [];
  }
}

// ── Crisp SVG Icons ──────────────────────────────────────────────────────────
const Icons = {
  Clock: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" /></svg>,
  Eye: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>,
  Calendar: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>,
  Tag: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M6 20l6.5-6.5A2.5 2.5 0 0011 10L4 17v3h2zm10-10l4.5 4.5a1 1 0 010 1.41l-7.5 7.5a1 1 0 01-1.41 0L7 19" /></svg>,
  Check: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>,
  DoubleCheck: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7M10 18l4 4L22 10" /></svg>,
  Alert: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>,
  Search: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>,
  Link: ({ className }) => <svg className={className || "w-4 h-4"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5l-1.1 1.1" /></svg>,
  ArrowLeft: () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
};

// ── Fact Check Badge ──────────────────────────────────────────────────────────
function FactCheckBadge({ score }) {
  if (score == null) return null;
  const levels = [
    { max: 2, label: "Low Credibility", color: "text-red-600 bg-red-50/50 border-red-200 bar-bg-red-600", icon: <Icons.Alert /> },
    { max: 4, label: "Mixed Sources", color: "text-amber-600 bg-amber-50/50 border-amber-200 bar-bg-amber-500", icon: <Icons.Search /> },
    { max: 7, label: "Mostly Verified", color: "text-blue-600 bg-blue-50/50 border-blue-200 bar-bg-blue-600", icon: <Icons.Check /> },
    { max: 10, label: "Fully Verified", color: "text-emerald-600 bg-emerald-50/50 border-emerald-200 bar-bg-emerald-600", icon: <Icons.DoubleCheck /> },
  ];
  const level = levels.find((l) => score <= l.max) || levels[levels.length - 1];
  const pct = (score / 10) * 100;

  // Extra parsing to isolate clean dynamic bg color for the progress bar
  const barColor = level.color.split(' ').find(c => c.startsWith('bar-bg-'))?.replace('bar-bg-', 'bg-') || 'bg-gray-900';

  return (
    <div className={`border rounded-xl p-4 mb-8 ${level.color.split(' ').slice(1,3).join(' ')}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={level.color.split(' ')[0]}>{level.icon}</span>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Fact Check Score</span>
        </div>
        <span className={`text-sm font-bold ${level.color.split(' ')[0]}`}>{score}/10 · {level.label}</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full ${barColor} rounded-full transition-all duration-1000 cubic-bezier(.4,0,.2,1)`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Sources List ──────────────────────────────────────────────────────────────
function SourcesList({ sources }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-12 p-6 bg-gray-50 border border-gray-100 rounded-xl">
      <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
        <Icons.Link className="w-3.5 h-3.5 text-gray-400" /> Sources & References
      </div>
      <div className="flex flex-col gap-2">
        {sources.map((src, i) => (
          <a
            key={i}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 bg-white border border-gray-100 rounded-lg text-sm text-gray-700 hover:border-gray-400 transition-colors duration-150 shadow-sm group"
          >
            <span className="text-xs font-medium text-gray-400 w-4">{i + 1}.</span>
            <span className="font-medium text-gray-900 flex-1 truncate">{src.title || src.url}</span>
            <span className="text-gray-300 group-hover:text-gray-600 transition-colors text-xs">↗</span>
          </a>
        ))}
      </div>
    </div>
  );
}

// ── Reading-progress bar ──────────────────────────────────────────────────────
function ProgressBar() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    function onScroll() {
      const el = document.documentElement;
      const scrolled = el.scrollTop;
      const total = el.scrollHeight - el.clientHeight;
      setPct(total > 0 ? Math.min(100, (scrolled / total) * 100) : 0);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="fixed top-0 left-0 right-0 h-[2px] z-[100] bg-gray-100">
      <div className="h-full bg-gray-950 transition-all duration-100" style={{ width: `${pct}%` }} />
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function Skeleton() {
  return (
    <div className="min-h-screen bg-white animate-pulse">
      <div className="w-full h-[450px] bg-gray-100" />
      <div className="max-w-2xl mx-auto px-6 py-12">
        <div className="h-4 bg-gray-100 rounded w-1/4 mb-6" />
        <div className="h-10 bg-gray-100 rounded w-3/4 mb-4" />
        <div className="h-6 bg-gray-100 rounded w-1/2 mb-8" />
        <div className="space-y-3">
          <div className="h-4 bg-gray-100 rounded" />
          <div className="h-4 bg-gray-100 rounded" />
          <div className="h-4 bg-gray-100 rounded w-5/6" />
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function BlogPage({ params }) {
  const { slug } = use(params);
  const router = useRouter();
  const [article, setArticle] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const contentRef = useRef(null);

  useEffect(() => {
    async function fetchArticle() {
      const { data, error } = await supabase
        .from("articles")
        .select("*")
        .eq("slug", slug)
        .single();

      if (error || !data) { setLoading(false); return; }

      setArticle(data);

      await supabase
        .from("articles")
        .update({ views: (data.views || 0) + 1 })
        .eq("id", data.id);

      const { data: rel } = await supabase
        .from("articles")
        .select("id, title, slug, cover_image, author, created_at, category, reading_time, views")
        .eq("category", data.category)
        .neq("slug", slug)
        .order("created_at", { ascending: false })
        .limit(3);

      setRelated(rel || []);
      setLoading(false);
    }
    fetchArticle();
  }, [slug]);

  function handleCopy() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (loading) return <Skeleton />;
  if (!article) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="text-gray-400 mb-2">
          <svg className="w-12 h-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0a2 2 0 01-2 2H6a2 2 0 01-2-2m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900">Article not found</h1>
        <p className="text-sm text-gray-500 max-w-xs">This article may have been moved, renamed, or deleted.</p>
        <button onClick={() => router.push("/")} className="mt-3 bg-gray-900 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors">
          Back to home
        </button>
      </div>
    );
  }

  const catStyle = getCategoryColor(article.category);
  const sources = parseSources(article.sources);
  const tags = parseTags(article.tags);
  const readMins = article.reading_time || Math.max(1, Math.round((article.content?.trim().split(/\s+/).length || 0) / 200));

  return (
    <div className="bg-white min-h-screen antialiased text-gray-900 selection:bg-gray-100">
      <ProgressBar />

      {/* HEADER NAV */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <a href="/" className="text-base font-bold tracking-tight text-gray-900">TheFeed</a>
          <a href="/" className="flex items-center gap-1.5 text-xs text-gray-500 font-medium hover:text-gray-900 transition-colors">
            <Icons.ArrowLeft /> All articles
          </a>
        </div>
      </nav>

      {/* BANNERS */}
      {article.is_breaking && (
        <div className="bg-red-600 text-white text-center py-2 text-[11px] font-bold tracking-widest uppercase">
          Breaking News
        </div>
      )}
      {article.featured && !article.is_breaking && (
        <div className="bg-gray-950 text-amber-400 text-center py-2 text-[11px] font-bold tracking-widest uppercase">
          Featured Story
        </div>
      )}

      {/* HERO SECTION */}
      <header className="relative w-full h-[540px] max-md:h-[380px] bg-gray-950 flex items-end">
        {article.cover_image ? (
          <img src={article.cover_image} alt={article.title} className="absolute inset-0 w-full h-full object-cover opacity-60" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gray-900 to-gray-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/40 to-transparent" />
        
        <div className="relative w-full max-w-3xl mx-auto px-6 pb-12">
          <div className="flex items-center gap-2 mb-4">
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded border ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}>
              {article.category}
            </span>
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.15] mb-4">
            {article.seo_title || article.title}
          </h1>

          {article.summary && (
            <p className="text-gray-300 text-sm md:text-base font-normal max-w-2xl leading-relaxed mb-6 opacity-90">
              {article.summary}
            </p>
          )}

          <div className="flex items-center gap-4 text-xs text-gray-400 border-t border-white/10 pt-4 flex-wrap">
            <span className="font-medium text-white">By {article.author}</span>
            <span className="w-1 h-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1"><Icons.Calendar /> {formatDate(article.published_at || article.created_at)}</span>
            <span className="w-1 h-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1"><Icons.Clock /> {readMins} min read</span>
            <span className="w-1 h-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1"><Icons.Eye /> {formatViews(article.views)} views</span>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT CONTAINER */}
      <main className="max-w-2xl mx-auto px-6 py-12" ref={contentRef}>
        {article.seo_description && (
          <div className="border-l-2 border-gray-900 pl-4 mb-8 text-gray-600 text-base italic leading-relaxed">
            {article.seo_description}
          </div>
        )}

        <FactCheckBadge score={article.fact_check_score} />

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-8">
            {tags.map((tag, i) => (
              <span key={i} className="text-xs font-medium bg-gray-50 text-gray-500 px-2.5 py-1 rounded border border-gray-100">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* COMPACT META METRIC PILLS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-gray-50 border border-gray-100 rounded-xl mb-8">
          {[
            { label: "Published", value: formatDate(article.published_at || article.created_at), icon: <Icons.Calendar /> },
            { label: "Reading Time", value: `${readMins} min`, icon: <Icons.Clock /> },
            { label: "Views", value: formatViews(article.views), icon: <Icons.Eye /> },
            { label: "Category", value: article.category, icon: <Icons.Tag /> },
          ].map((item, i) => (
            <div key={i} className="flex flex-col gap-0.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 flex items-center gap-1">
                {item.icon} {item.label}
              </span>
              <span className="text-xs font-semibold text-gray-800">{item.value}</span>
            </div>
          ))}
        </div>

        {/* CONTENT */}
        <article className="prose prose-gray max-w-none text-gray-800 text-[16px] md:text-[17px] leading-[1.8] whitespace-pre-wrap break-words">
          {article.content}
        </article>

        <SourcesList sources={sources} />

        {/* SHARE BAR */}
        <div className="flex items-center gap-2 mt-12 pt-6 border-t border-gray-100 flex-wrap">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mr-2">Share Story</span>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all
              ${copied ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}
          >
            <Icons.Link className="w-3.5 h-3.5" />
            {copied ? "Copied!" : "Copy link"}
          </button>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-600 hover:border-gray-400 transition-all"
          >
            X (Twitter)
          </a>
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-600 hover:border-gray-400 transition-all"
          >
            LinkedIn
          </a>
        </div>

        {/* COMPACT AUTHOR SECTION */}
        <div className="mt-8 p-4 bg-gray-50 border border-gray-100 rounded-xl flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center font-bold text-sm text-gray-600">
            {article.author?.charAt(0).toUpperCase() || "A"}
          </div>
          <div>
            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Author</div>
            <div className="font-bold text-gray-900 text-sm">{article.author}</div>
          </div>
        </div>
      </main>

      {/* RELATED ARTICLES */}
      {related.length > 0 && (
        <section className="border-t border-gray-100 bg-gray-50/50 py-16">
          <div className="max-w-4xl mx-auto px-6">
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-6">More in {article.category}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((rel) => {
                const colors = getCategoryColor(rel.category);
                return (
                  <div key={rel.id}
                    className="bg-white border border-gray-100 rounded-xl overflow-hidden cursor-pointer hover:border-gray-300 hover:shadow-sm transition-all group"
                    onClick={() => router.push(`/blog/${rel.slug}`)}
                  >
                    {rel.cover_image ? (
                      <img src={rel.cover_image} alt={rel.title} className="w-full h-36 object-cover" />
                    ) : (
                      <div className="w-full h-36 bg-gray-50" />
                    )}
                    <div className="p-4">
                      <span className={`text-[10px] font-bold uppercase tracking-wider mb-2 inline-block ${colors.text}`}>
                        {rel.category}
                      </span>
                      <h3 className="text-sm font-bold text-gray-900 leading-snug group-hover:text-gray-700 mb-3 line-clamp-2">{rel.title}</h3>
                      <div className="flex items-center gap-2 text-[11px] text-gray-400">
                        <span className="truncate max-w-[80px]">{rel.author}</span>
                        <span>·</span>
                        <span>{formatDate(rel.created_at)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* FOOTER */}
      <footer className="text-center py-8 text-gray-400 text-xs border-t border-gray-100 bg-white">
        © {new Date().getFullYear()} TheFeed · Built with Next.js & Supabase
      </footer>
    </div>
  );
}