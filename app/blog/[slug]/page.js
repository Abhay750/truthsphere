"use client";

import { useEffect, useState, useRef, use } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const CATEGORY_COLORS = {
  AI: { bg: "#eff6ff", text: "#1d4ed8" },
  Technology: { bg: "#f0fdf4", text: "#15803d" },
  Startups: { bg: "#faf5ff", text: "#7c3aed" },
  "Cyber Security": { bg: "#fff1f2", text: "#be123c" },
  Business: { bg: "#fff7ed", text: "#c2410c" },
  Science: { bg: "#ecfdf5", text: "#065f46" },
  Culture: { bg: "#fdf4ff", text: "#a21caf" },
  default: { bg: "#f1f5f9", text: "#475569" },
};

function getCategoryColor(cat) {
  return CATEGORY_COLORS[cat] || CATEGORY_COLORS.default;
}

function readingTime(content) {
  const words = content?.trim().split(/\s+/).length || 0;
  return Math.max(1, Math.round(words / 200));
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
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
    <div className="fixed top-0 left-0 right-0 h-[3px] z-[100] bg-gray-200">
      <div
        className="h-full bg-gray-900 transition-[width] duration-100 linear"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function Skeleton() {
  return (
    <>
      <style>{`@keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}`}</style>
      <div className="min-h-screen bg-white">
        <div
          className="w-full h-[480px]"
          style={{
            background: "linear-gradient(90deg,#f3f4f6 25%,#e5e7eb 50%,#f3f4f6 75%)",
            backgroundSize: "200% 100%",
            animation: "shimmer 1.4s infinite",
          }}
        />
        <div className="max-w-[760px] mx-auto px-6 py-12">
          {[["30%", 14], ["80%", 40], ["55%", 20], ["100%", 16], ["100%", 16], ["90%", 16]].map(([w, h], i) => (
            <div
              key={i}
              className="rounded-md mb-4"
              style={{
                height: h,
                width: w,
                backgroundImage: "linear-gradient(90deg,#f3f4f6 25%,#e5e7eb 50%,#f3f4f6 75%)",
                backgroundSize: "200% 100%",
                animation: "shimmer 1.4s infinite",
              }}
            />
          ))}
        </div>
      </div>
    </>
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

      if (error || !data) {
        setLoading(false);
        return;
      }

      setArticle(data);

      const { data: rel } = await supabase
        .from("articles")
        .select("id, title, slug, cover_image, author, created_at, category")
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
      <div className="min-h-screen flex flex-col items-center justify-center font-sans gap-4">
        <div className="text-5xl">📭</div>
        <h1 className="m-0 text-2xl font-bold text-gray-900">Article not found</h1>
        <p className="m-0 text-gray-500">This article may have been moved or deleted.</p>
        <button
          onClick={() => router.push("/")}
          className="mt-2 bg-gray-900 text-white border-none px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer hover:bg-gray-700 transition-colors"
        >
          ← Back to home
        </button>
      </div>
    );
  }

  const { bg: catBg, text: catText } = getCategoryColor(article.category);
  const mins = readingTime(article.content);

  return (
    <>
      <ProgressBar />

      {/* NAV */}
      <nav className="sticky top-[3px] z-50 bg-white border-b border-gray-200">
        <div className="max-w-[1280px] mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
          <a href="/" className="text-lg font-extrabold text-gray-900 no-underline tracking-tight">
            TheFeed
          </a>
          <a href="/" className="flex items-center gap-1.5 text-[0.8125rem] text-gray-500 no-underline font-medium hover:text-gray-900 transition-colors">
            ← All articles
          </a>
        </div>
      </nav>

      {/* HERO */}
      <div className="relative w-full h-[500px] max-md:h-[300px] overflow-hidden bg-gray-900">
        {article.cover_image ? (
          <img src={article.cover_image} alt={article.title} className="w-full h-full object-cover block opacity-85" />
        ) : (
          <div className="w-full h-full bg-gray-800 flex items-center justify-center text-8xl">📰</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 px-8 py-10 max-md:px-4 max-md:py-6 max-w-[900px] mx-auto">
          <span
            className="inline-block text-xs font-bold px-3 py-1 rounded-full mb-4"
            style={{ background: catBg, color: catText }}
          >
            {article.category}
          </span>
          <h1 className="m-0 mb-3 text-[clamp(1.75rem,4vw,2.75rem)] font-extrabold text-white leading-tight tracking-tight">
            {article.title}
          </h1>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-white/80 font-semibold">✍️ {article.author}</span>
            <span className="text-white/40">·</span>
            <span className="text-[0.8125rem] text-white/60">{formatDate(article.created_at)}</span>
            <span className="text-white/40">·</span>
            <span className="text-[0.8125rem] text-white/60">⏱ {mins} min read</span>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="max-w-[760px] mx-auto px-6 pb-16 pt-12" ref={contentRef}>

        {/* TAGS */}
        {article.tags?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {article.tags.map((tag, i) => (
              <span
                key={i}
                className="text-[0.8125rem] bg-gray-100 text-gray-700 px-3 py-1 rounded-full cursor-pointer hover:bg-gray-200 transition-colors"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* ARTICLE CONTENT */}
        <div className="text-[1.0625rem] leading-[1.85] text-gray-800 whitespace-pre-wrap break-words [&_p]:mb-6">
          {article.content}
        </div>

        {/* SHARE */}
        <div className="flex items-center gap-2.5 mt-10 px-6 py-5 bg-slate-50 rounded-2xl border border-gray-200 flex-wrap">
          <span className="text-[0.8125rem] font-semibold text-gray-700 mr-1">Share</span>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-[0.8125rem] font-medium cursor-pointer transition-all
              ${copied
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-700 border-gray-200 hover:border-gray-900 hover:text-gray-900"
              }`}
          >
            {copied ? "✓ Copied!" : "🔗 Copy link"}
          </button>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-gray-200 bg-white text-[0.8125rem] font-medium text-gray-700 no-underline cursor-pointer hover:border-gray-900 hover:text-gray-900 transition-all"
          >
            𝕏 Twitter
          </a>
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-gray-200 bg-white text-[0.8125rem] font-medium text-gray-700 no-underline cursor-pointer hover:border-gray-900 hover:text-gray-900 transition-all"
          >
            in LinkedIn
          </a>
        </div>

        {/* AUTHOR CARD */}
        <div className="mt-10 p-6 bg-slate-50 border border-gray-200 rounded-2xl flex items-center gap-5">
          <div className="w-13 h-13 rounded-full bg-gray-200 flex items-center justify-center text-2xl shrink-0">
            ✍️
          </div>
          <div>
            <div className="text-xs text-gray-400 font-medium mb-1 uppercase tracking-wide">Written by</div>
            <div className="font-bold text-gray-900 text-base">{article.author}</div>
          </div>
        </div>
      </div>

      {/* RELATED ARTICLES */}
      {related.length > 0 && (
        <div className="border-t border-gray-200 pt-10">
          <div className="max-w-[1100px] mx-auto px-6 pb-16">
            <h2 className="text-xl font-extrabold text-gray-900 mb-6">More in {article.category}</h2>
            <div className="grid grid-cols-3 max-md:grid-cols-1 gap-5">
              {related.map((rel) => {
                const { bg, text } = getCategoryColor(rel.category);
                return (
                  <div
                    key={rel.id}
                    className="bg-white border border-gray-200 rounded-2xl overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-xl"
                    onClick={() => router.push(`/blog/${rel.slug}`)}
                  >
                    {rel.cover_image
                      ? <img src={rel.cover_image} alt={rel.title} className="w-full h-40 object-cover block" />
                      : <div className="w-full h-40 bg-gray-100 flex items-center justify-center text-4xl">📄</div>
                    }
                    <div className="p-4">
                      <div
                        className="text-[0.7rem] font-semibold uppercase tracking-wide mb-1.5"
                        style={{ color: text }}
                      >
                        {rel.category}
                      </div>
                      <h3 className="text-[0.9375rem] font-bold text-gray-900 leading-snug m-0 mb-2">{rel.title}</h3>
                      <div className="text-xs text-gray-400">{rel.author} · {formatDate(rel.created_at)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="text-center px-4 py-6 text-gray-400 text-[0.8125rem] border-t border-gray-200">
        © {new Date().getFullYear()} TheFeed · Built with Next.js & Supabase
      </footer>
    </>
  );
}