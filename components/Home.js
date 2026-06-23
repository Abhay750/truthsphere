"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

const CATEGORIES = ["All","Technology","Business"];
const PAGE_SIZE = 6;

const CATEGORY_COLORS = {
  AI: { bg: "#eff6ff", text: "#1d4ed8" },
  Technology: { bg: "#f0fdf4", text: "#15803d" },
  Startups: { bg: "#faf5ff", text: "#7c3aed" },
  Cyber: { bg: "#fff1f2", text: "#be123c" },
  Business: { bg: "#fff7ed", text: "#c2410c" },
  Science: { bg: "#ecfdf5", text: "#065f46" },
  Culture: { bg: "#fdf4ff", text: "#a21caf" },
  default: { bg: "#f1f5f9", text: "#475569" },
};

function getCategoryColor(cat) {
  return CATEGORY_COLORS[cat] || CATEGORY_COLORS.default;
}

function CategoryBadge({ category, style = {} }) {
  const { bg, text } = getCategoryColor(category);
  return (
    <span style={{
      display: "inline-block",
      background: bg,
      color: text,
      fontSize: "0.75rem",
      fontWeight: 600,
      padding: "3px 10px",
      borderRadius: 20,
      ...style,
    }}>
      {category}
    </span>
  );
}

function SkeletonCard() {
  return (
    <div style={{ background: "#fff", borderRadius: 16, overflow: "hidden", border: "1px solid #e5e7eb" }}>
      <div style={{ height: 200, background: "linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
      <div style={{ padding: "1.25rem" }}>
        <div style={{ height: 12, width: "40%", background: "#f3f4f6", borderRadius: 6, marginBottom: 12 }} />
        <div style={{ height: 18, width: "85%", background: "#f3f4f6", borderRadius: 6, marginBottom: 8 }} />
        <div style={{ height: 14, width: "100%", background: "#f3f4f6", borderRadius: 6, marginBottom: 6 }} />
        <div style={{ height: 14, width: "70%", background: "#f3f4f6", borderRadius: 6 }} />
      </div>
    </div>
  );
}

function readingTime(content) {
  const words = content?.trim().split(/\s+/).length || 0;
  return Math.max(1, Math.round(words / 200));
}

export default function Home() {
  const router = useRouter();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [page, setPage] = useState(1);
  const [email, setEmail] = useState("");
  const [subState, setSubState] = useState("idle"); // idle | loading | success | error
  const [subError, setSubError] = useState("");
  const [toast, setToast] = useState(null);
  const newsletterRef = useRef();

  function showToast(type, text) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  useEffect(() => {
    async function fetchArticles() {
      const { data, error } = await supabase
        .from("articles")
        .select("*")
        .order("created_at", { ascending: false })
        .eq("status", "published");

      if (error) {
        console.log(error);
        showToast("error", "Failed to load articles");
      } else {
        setArticles(data || []);
      }
      setLoading(false);
    }

    fetchArticles();

    const channel = supabase
      .channel("articles-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "articles" }, (payload) => {
        if (payload.new.status === "published") {
          setArticles((prev) => [payload.new, ...prev]);
          showToast("info", `New article: "${payload.new.title}"`);
        }
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, activeCategory]);

  async function handleSubscribe() {
    const trimmed = email.trim();
    if (!trimmed) { setSubError("Please enter your email address."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) { setSubError("Please enter a valid email address."); return; }

    setSubState("loading");
    setSubError("");

    const { error } = await supabase.from("subscribed").insert([{ email: trimmed }]);

    if (error) {
      if (error.code === "23505") {
        setSubError("This email is already subscribed!");
      } else {
        setSubError(error.message || "Something went wrong. Please try again.");
      }
      setSubState("error");
    } else {
      setSubState("success");
      setEmail("");
    }
  }

  const filtered = articles.filter((a) => {
    const matchCat = activeCategory === "All" || a.category === activeCategory;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      a.title?.toLowerCase().includes(q) ||
      a.author?.toLowerCase().includes(q) ||
      a.category?.toLowerCase().includes(q) ||
      a.tags?.join(" ").toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const featured = articles[0];
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const categoryCounts = articles.reduce((acc, a) => {
    acc[a.category] = (acc[a.category] || 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
        .hp-wrap { background: #f8fafc; min-height: 100vh; }

        /* TOAST */
        .toast { position: fixed; top: 1rem; right: 1rem; z-index: 99; padding: 0.75rem 1.25rem; border-radius: 10px; font-size: 0.875rem; font-weight: 500; box-shadow: 0 4px 16px rgba(0,0,0,0.12); animation: fadeDown 0.2s ease; max-width: 320px; }
        .toast-success { background: #111827; color: #fff; }
        .toast-error { background: #dc2626; color: #fff; }
        .toast-info { background: #1d4ed8; color: #fff; }
        @keyframes fadeDown { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }

        /* TICKER */
        .ticker { background: #111827; color: #fff; padding: 0.5rem 0; overflow: hidden; }
        .ticker-inner { display: flex; align-items: center; gap: 1.5rem; white-space: nowrap; animation: scroll 30s linear infinite; }
        @keyframes scroll { from { transform: translateX(100vw); } to { transform: translateX(-100%); } }
        .ticker-label { background: #ef4444; color: #fff; font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 4px; letter-spacing: 0.05em; flex-shrink: 0; }
        .ticker-item { font-size: 0.8125rem; color: #d1d5db; flex-shrink: 0; }
        .ticker-dot { color: #6b7280; flex-shrink: 0; }

        /* NAV */
        .nav { background: #fff; border-bottom: 1px solid #e5e7eb; position: sticky; top: 0; z-index: 50; }
        .nav-inner { max-width: 1280px; margin: 0 auto; padding: 1rem 1.5rem; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
        .nav-logo { font-size: 1.25rem; font-weight: 800; color: #111827; text-decoration: none; letter-spacing: -0.02em; }
        .nav-search { display: flex; align-items: center; gap: 8px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 0.5rem 0.875rem; background: #f9fafb; flex: 1; max-width: 340px; }
        .nav-search input { border: none; background: transparent; outline: none; font-size: 0.875rem; color: #111827; width: 100%; }
        .nav-search-icon { color: #9ca3af; font-size: 0.9rem; flex-shrink: 0; }
        .nav-sub-btn { background: #111827; color: #fff; border: none; padding: 0.5rem 1.125rem; border-radius: 8px; font-size: 0.875rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .nav-sub-btn:hover { background: #374151; }

        /* FEATURED */
        .featured-section { max-width: 1280px; margin: 0 auto; padding: 2.5rem 1.5rem 1.5rem; }
        .featured-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2.5rem; align-items: center; }
        .featured-img { width: 100%; height: 440px; object-fit: cover; border-radius: 20px; display: block; }
        .featured-img-placeholder { width: 100%; height: 440px; background: #f3f4f6; border-radius: 20px; display: flex; align-items: center; justify-content: center; font-size: 4rem; }
        .featured-eyebrow { display: flex; align-items: center; gap: 10px; margin-bottom: 1rem; }
        .featured-new { background: #ef4444; color: #fff; font-size: 0.7rem; font-weight: 700; padding: 3px 8px; border-radius: 4px; letter-spacing: 0.05em; }
        .featured-title { font-size: 2.25rem; font-weight: 800; color: #111827; line-height: 1.2; margin: 0 0 1rem; }
        .featured-excerpt { color: #6b7280; font-size: 1rem; line-height: 1.7; margin-bottom: 1.25rem; }
        .featured-meta { display: flex; align-items: center; gap: 1rem; font-size: 0.8125rem; color: #9ca3af; margin-bottom: 1.5rem; }
        .featured-meta span { display: flex; align-items: center; gap: 4px; }
        .btn-read { background: #111827; color: #fff; border: none; padding: 0.75rem 1.75rem; border-radius: 10px; font-size: 0.9rem; font-weight: 600; cursor: pointer; transition: background 0.15s; }
        .btn-read:hover { background: #374151; }

        /* FILTER BAR */
        .filter-bar { max-width: 1280px; margin: 0 auto; padding: 0 1.5rem 1.5rem; }
        .filter-scroll { display: flex; gap: 0.5rem; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
        .filter-scroll::-webkit-scrollbar { display: none; }
        .filter-btn { white-space: nowrap; padding: 0.4rem 1rem; border-radius: 20px; border: 1px solid #e5e7eb; background: #fff; font-size: 0.8125rem; font-weight: 500; color: #6b7280; cursor: pointer; transition: all 0.15s; flex-shrink: 0; }
        .filter-btn:hover { border-color: #111827; color: #111827; }
        .filter-btn.active { background: #111827; color: #fff; border-color: #111827; }

        /* ARTICLES GRID */
        .articles-section { max-width: 1280px; margin: 0 auto; padding: 0 1.5rem 2rem; }
        .section-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 1.5rem; }
        .section-title { font-size: 1.375rem; font-weight: 800; color: #111827; }
        .result-count { font-size: 0.8125rem; color: #9ca3af; }
        .articles-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
        .article-card { background: #fff; border-radius: 16px; overflow: hidden; border: 1px solid #e5e7eb; transition: transform 0.15s, box-shadow 0.15s; cursor: pointer; display: flex; flex-direction: column; }
        .article-card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(0,0,0,0.08); }
        .card-img { width: 100%; height: 196px; object-fit: cover; display: block; }
        .card-img-placeholder { width: 100%; height: 196px; background: #f3f4f6; display: flex; align-items: center; justify-content: center; font-size: 2.5rem; }
        .card-body { padding: 1.125rem; display: flex; flex-direction: column; flex: 1; }
        .card-title { font-size: 1rem; font-weight: 700; color: #111827; line-height: 1.4; margin: 0.5rem 0; }
        .card-excerpt { font-size: 0.8125rem; color: #6b7280; line-height: 1.6; flex: 1; }
        .card-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; padding-top: 0.875rem; border-top: 1px solid #f3f4f6; }
        .card-author { font-size: 0.75rem; font-weight: 600; color: #374151; }
        .card-meta { font-size: 0.75rem; color: #9ca3af; display: flex; gap: 8px; }
        .btn-read-more { margin-top: 1rem; width: 100%; background: #f9fafb; border: 1px solid #e5e7eb; color: #111827; padding: 0.5rem; border-radius: 8px; font-size: 0.8125rem; font-weight: 600; cursor: pointer; transition: all 0.15s; }
        .btn-read-more:hover { background: #111827; color: #fff; border-color: #111827; }

        /* EMPTY */
        .empty-state { padding: 4rem; text-align: center; color: #9ca3af; }
        .empty-icon { font-size: 3rem; margin-bottom: 0.75rem; }

        /* PAGINATION */
        .pagination { display: flex; justify-content: center; align-items: center; gap: 0.5rem; padding: 2rem 0 1rem; }
        .page-btn { padding: 0.4rem 0.875rem; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; font-size: 0.8125rem; cursor: pointer; color: #374151; transition: all 0.15s; }
        .page-btn:hover:not(:disabled) { border-color: #111827; color: #111827; }
        .page-btn:disabled { opacity: 0.35; cursor: not-allowed; }
        .page-btn.current { background: #111827; color: #fff; border-color: #111827; }

        /* CATEGORIES */
        .cat-section { max-width: 1280px; margin: 0 auto; padding: 1rem 1.5rem 2.5rem; }
        .cat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
        .cat-card { border-radius: 14px; padding: 1.5rem; cursor: pointer; transition: transform 0.15s, opacity 0.15s; border: 1px solid transparent; }
        .cat-card:hover { transform: translateY(-2px); opacity: 0.85; }
        .cat-card-name { font-size: 1rem; font-weight: 700; margin-bottom: 4px; }
        .cat-card-count { font-size: 0.75rem; opacity: 0.7; }

        /* NEWSLETTER */
        .newsletter-section { background: #111827; margin: 2rem 1.5rem; border-radius: 20px; padding: 3.5rem 2rem; text-align: center; max-width: 860px; margin-left: auto; margin-right: auto; }
        .newsletter-title { font-size: 2rem; font-weight: 800; color: #fff; margin: 0 0 0.75rem; }
        .newsletter-sub { color: #9ca3af; font-size: 1rem; margin: 0 0 2rem; }
        .newsletter-row { display: flex; gap: 0.75rem; max-width: 480px; margin: 0 auto; }
        .newsletter-input { flex: 1; border: 1px solid #374151; border-radius: 10px; padding: 0.75rem 1rem; font-size: 0.9rem; background: #1f2937; color: #fff; outline: none; }
        .newsletter-input::placeholder { color: #6b7280; }
        .newsletter-input:focus { border-color: #6b7280; }
        .newsletter-input.err { border-color: #ef4444; }
        .newsletter-btn { background: #fff; color: #111827; border: none; padding: 0.75rem 1.5rem; border-radius: 10px; font-size: 0.875rem; font-weight: 700; cursor: pointer; white-space: nowrap; transition: background 0.15s; }
        .newsletter-btn:hover:not(:disabled) { background: #f3f4f6; }
        .newsletter-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .newsletter-error { color: #f87171; font-size: 0.8125rem; margin-top: 0.75rem; }
        .newsletter-success { color: #86efac; font-size: 0.9rem; margin-top: 1rem; display: flex; align-items: center; justify-content: center; gap: 8px; }
        .newsletter-privacy { color: #4b5563; font-size: 0.75rem; margin-top: 1rem; }

        /* FOOTER */
        .footer { text-align: center; padding: 2rem 1.5rem; color: #9ca3af; font-size: 0.8125rem; border-top: 1px solid #e5e7eb; }

        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

        @media (max-width: 1024px) {
          .articles-grid { grid-template-columns: repeat(2, 1fr); }
          .cat-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 768px) {
          .featured-grid { grid-template-columns: 1fr; }
          .featured-img, .featured-img-placeholder { height: 260px; }
          .featured-title { font-size: 1.625rem; }
          .articles-grid { grid-template-columns: 1fr; }
          .newsletter-row { flex-direction: column; }
          .nav-search { max-width: 100%; }
        }
      `}</style>

      <div className="hp-wrap">

        {/* TOAST */}
        {toast && <div className={`toast toast-${toast.type}`}>{toast.text}</div>}

        {/* BREAKING NEWS TICKER */}
        <div className="ticker">
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0 1.5rem", overflow: "hidden" }}>
            <span className="ticker-label" style={{ flexShrink: 0 }}>LIVE</span>
          </div>
        </div>

        {/* STICKY NAV */}
        <nav className="nav">
          <div className="nav-inner">
            <a href="/" className="nav-logo">TheFeed</a>
            <div className="nav-search">
              <span className="nav-search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search articles, topics, authors…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button onClick={() => setSearch("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", fontSize: "0.875rem", padding: 0 }}>✕</button>
              )}
            </div>
            <button className="nav-sub-btn" onClick={() => newsletterRef.current?.scrollIntoView({ behavior: "smooth" })}>
              Subscribe
            </button>
          </div>
        </nav>

        {/* FEATURED ARTICLE */}
        {!loading && featured && !search && activeCategory === "All" && (
          <section className="featured-section">
            <div className="featured-grid">
              {featured.cover_image
                ? <img src={featured.cover_image} alt={featured.title} className="featured-img" />
                : <div className="featured-img-placeholder">📰</div>
              }
              <div>
                <div className="featured-eyebrow">
                  <span className="featured-new">FEATURED</span>
                  <CategoryBadge category={featured.category} />
                </div>
                <h1 className="featured-title">{featured.title}</h1>
                <p className="featured-excerpt">
                  {featured.content?.slice(0, 200)}{featured.content?.length > 200 ? "…" : ""}
                </p>
                <div className="featured-meta">
                  <span>✍️ {featured.author}</span>
                  <span>📅 {new Date(featured.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
                  <span>⏱ {readingTime(featured.content)} min read</span>
                </div>
                <button className="btn-read" onClick={() => router.push(`/blog/${featured.slug}`)}>
                  Read Article →
                </button>
              </div>
            </div>
          </section>
        )}

        {/* CATEGORY FILTER */}
        <div className="filter-bar">
          <div className="filter-scroll">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`filter-btn ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
                {cat !== "All" && categoryCounts[cat] ? ` (${categoryCounts[cat]})` : ""}
              </button>
            ))}
          </div>
        </div>

        {/* ARTICLES GRID */}
        <section className="articles-section">
          <div className="section-header">
            <h2 className="section-title">
              {search ? `Results for "${search}"` : activeCategory === "All" ? "Latest Articles" : activeCategory}
            </h2>
            <span className="result-count">
              {loading ? "" : `${filtered.length} article${filtered.length !== 1 ? "s" : ""}`}
            </span>
          </div>

          {loading ? (
            <div className="articles-grid">
              {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : paginated.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🔍</div>
              <p style={{ fontWeight: 600, color: "#374151", fontSize: "1rem", margin: "0 0 0.5rem" }}>No articles found</p>
              <p style={{ margin: 0 }}>Try a different search or category.</p>
            </div>
          ) : (
            <div className="articles-grid">
              {paginated.map((article) => (
                <div
                  key={article.id}
                  className="article-card"
                  onClick={() => router.push(`/blog/${article.slug}`)}
                >
                  {article.cover_image
                    ? <img src={article.cover_image} alt={article.title} className="card-img" />
                    : <div className="card-img-placeholder">📄</div>
                  }
                  <div className="card-body">
                    <CategoryBadge category={article.category} />
                    <h3 className="card-title">{article.title}</h3>
                    <p className="card-excerpt">
                      {article.content?.slice(0, 110)}{article.content?.length > 110 ? "…" : ""}
                    </p>
                    <div className="card-footer">
                      <span className="card-author">✍️ {article.author}</span>
                      <div className="card-meta">
                        <span>{new Date(article.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                        <span>·</span>
                        <span>{readingTime(article.content)}m</span>
                      </div>
                    </div>
                    <button
                      className="btn-read-more"
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/blog/${article.slug}`);
                      }}
                    >
                      Read More
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* PAGINATION */}
          {!loading && totalPages > 1 && (
            <div className="pagination">
              <button className="page-btn" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .reduce((acc, p, i, arr) => {
                  if (i > 0 && p - arr[i - 1] > 1) acc.push("…");
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) => p === "…"
                  ? <span key={`e${i}`} style={{ color: "#9ca3af", fontSize: "0.875rem" }}>…</span>
                  : <button key={p} className={`page-btn ${page === p ? "current" : ""}`} onClick={() => setPage(p)}>{p}</button>
                )}
              <button className="page-btn" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
            </div>
          )}
        </section>

        {/* CATEGORIES */}
        {!search && (
          <section className="cat-section">
            <div className="section-header">
              <h2 className="section-title">Browse by Category</h2>
            </div>
            <div className="cat-grid">
              {CATEGORIES.filter(c => c !== "All").map((cat) => {
                const { bg, text } = getCategoryColor(cat);
                return (
                  <div
                    key={cat}
                    className="cat-card"
                    style={{ background: bg }}
                    onClick={() => { setActiveCategory(cat); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                  >
                    <div className="cat-card-name" style={{ color: text }}>{cat}</div>
                    <div className="cat-card-count" style={{ color: text }}>
                      {categoryCounts[cat] || 0} article{categoryCounts[cat] !== 1 ? "s" : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* NEWSLETTER */}
        <div ref={newsletterRef} style={{ padding: "0 1.5rem 3rem", maxWidth: 1280, margin: "0 auto" }}>
          <div className="newsletter-section">
            <h2 className="newsletter-title">Stay in the loop</h2>
            <p className="newsletter-sub">Get the latest articles delivered straight to your inbox. No spam, ever.</p>

            {subState === "success" ? (
              <div className="newsletter-success">
                <span style={{ fontSize: "1.25rem" }}>✅</span>
                <span>You're subscribed! Check your inbox for a confirmation.</span>
              </div>
            ) : (
              <>
                <div className="newsletter-row">
                  <input
                    type="email"
                    className={`newsletter-input ${subState === "error" ? "err" : ""}`}
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setSubError(""); setSubState("idle"); }}
                    onKeyDown={(e) => e.key === "Enter" && handleSubscribe()}
                    disabled={subState === "loading"}
                  />
                  <button
                    className="newsletter-btn"
                    onClick={handleSubscribe}
                    disabled={subState === "loading"}
                  >
                    {subState === "loading" ? "…" : "Subscribe"}
                  </button>
                </div>
                {subError && <p className="newsletter-error">{subError}</p>}
                <p className="newsletter-privacy">🔒 We respect your privacy. Unsubscribe at any time.</p>
              </>
            )}
          </div>
        </div>

        {/* FOOTER */}
        <footer className="footer">
          <p style={{ margin: 0 }}>© {new Date().getFullYear()}</p>
        </footer>

      </div>
    </>
  );
}