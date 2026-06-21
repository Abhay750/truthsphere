"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

const ARTICLES_PER_PAGE = 10;

const SORT_OPTIONS = [
  { label: "Newest", value: "created_at_desc" },
  { label: "Oldest", value: "created_at_asc" },
  { label: "A–Z", value: "title_asc" },
];

function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export default function SearchPage() {
  const [articles, setArticles] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [sort, setSort] = useState("created_at_desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const debouncedSearch = useDebounce(search, 350);
  const abortRef = useRef(null);

  // Fetch distinct categories once on mount
  useEffect(() => {
    supabase
      .from("articles")
      .select("category")
      .then(({ data }) => {
        if (data) {
          const unique = ["All", ...new Set(data.map((r) => r.category).filter(Boolean))];
          setCategories(unique);
        }
      });
  }, []);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, activeCategory, sort]);

  const fetchArticles = useCallback(async () => {
    // Cancel any in-flight request
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const [sortField, sortDir] = sort.split("_asc").length > 1
      ? [sort.replace("_asc", ""), true]
      : [sort.replace("_desc", ""), false];

    const from = (page - 1) * ARTICLES_PER_PAGE;
    const to = from + ARTICLES_PER_PAGE - 1;

    let query = supabase
      .from("articles")
      .select("id, title, category, tags, author, created_at, cover_image, content, slug", { count: "exact" })
      .order(sortField, { ascending: sortDir })
      .range(from, to);

    if (activeCategory !== "All") {
      query = query.eq("category", activeCategory);
    }

    // Server-side full-text search when a query is present
    if (debouncedSearch.trim()) {
      query = query.or(
        `title.ilike.%${debouncedSearch}%,author.ilike.%${debouncedSearch}%,category.ilike.%${debouncedSearch}%`
      );
    }

    const { data, error: fetchError, count } = await query.abortSignal(controller.signal);

    if (fetchError) {
      if (fetchError.name !== "AbortError") {
        setError("Something went wrong fetching articles. Please try again.");
      }
    } else {
      setArticles(data ?? []);
      setTotalCount(count ?? 0);
    }

    setLoading(false);
  }, [debouncedSearch, activeCategory, sort, page]);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  const totalPages = Math.ceil(totalCount / ARTICLES_PER_PAGE);
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* HEADER */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <a href="/" className="text-2xl font-bold text-blue-600 tracking-tight">
            TruthSphere
          </a>
          <span className="text-sm text-gray-400">{totalCount} articles</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-10">

        {/* SEARCH + SORT ROW */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
              fill="none" stroke="currentColor" strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, author, or category…"
              className="w-full pl-10 pr-4 py-3 rounded-xl border shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-4 py-3 rounded-xl border shadow-sm text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* CATEGORY PILLS */}
        {categories.length > 1 && (
          <div className="flex gap-2 flex-wrap mb-8">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                  activeCategory === cat
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-600 border-gray-300 hover:border-blue-400"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* ERROR */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
            <span>⚠️</span> {error}
            <button onClick={fetchArticles} className="ml-auto underline hover:no-underline">
              Retry
            </button>
          </div>
        )}

        {/* SKELETON LOADER */}
        {loading && (
          <div className="space-y-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex bg-white rounded-2xl shadow overflow-hidden animate-pulse">
                <div className="w-48 h-40 bg-gray-200 flex-shrink-0" />
                <div className="p-5 flex-1 space-y-3">
                  <div className="h-3 bg-gray-200 rounded w-1/4" />
                  <div className="h-5 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-full" />
                  <div className="h-3 bg-gray-200 rounded w-5/6" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* EMPTY STATE */}
        {!loading && !error && articles.length === 0 && (
          <div className="text-center py-20 text-gray-400">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-lg font-medium text-gray-500">No articles found</p>
            <p className="text-sm mt-1">
              Try a different search term{activeCategory !== "All" ? ` or remove the "${activeCategory}" filter` : ""}.
            </p>
            {(search || activeCategory !== "All") && (
              <button
                onClick={() => { setSearch(""); setActiveCategory("All"); }}
                className="mt-4 text-blue-600 text-sm underline hover:no-underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* ARTICLES LIST */}
        {!loading && (
          <div className="space-y-6">
            {articles.map((article) => (
              <article
                key={article.id}
                onClick={() => router.push(`/blog/${article.slug}`)}
                className="flex bg-white rounded-2xl shadow hover:shadow-md transition overflow-hidden group"
              >
                {/* IMAGE */}
                {article.cover_image ? (
                  <img
                    src={article.cover_image}
                    alt={article.title}
                    className="w-48 h-40 object-cover flex-shrink-0"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-48 h-40 bg-gray-100 flex items-center justify-center flex-shrink-0 text-gray-300 text-3xl">
                    📰
                  </div>
                )}

                {/* CONTENT */}
                <div className="p-5 flex-1 min-w-0">
                  <span className="text-xs text-blue-600 font-semibold uppercase tracking-wide">
                    {article.category}
                  </span>

                  <h2 className="text-lg font-bold mt-1 leading-snug group-hover:text-blue-700 transition line-clamp-2">
                    {article.title}
                  </h2>

                  <p className="text-gray-500 mt-2 text-sm line-clamp-2">
                    {article.content?.slice(0, 160)}…
                  </p>

                  {/* TAGS */}
                  {article.tags?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {article.tags.slice(0, 5).map((tag, i) => (
                        <button
                          key={i}
                          onClick={() => setSearch(tag)}
                          className="text-xs bg-gray-100 hover:bg-blue-100 hover:text-blue-700 px-2 py-0.5 rounded-full transition"
                        >
                          #{tag}
                        </button>
                      ))}
                      {article.tags.length > 5 && (
                        <span className="text-xs text-gray-400 px-2 py-0.5">
                          +{article.tags.length - 5} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* META */}
                  <div className="mt-4 text-xs text-gray-400 flex justify-between">
                    <span>By <strong className="text-gray-600">{article.author}</strong></span>
                    <span>{new Date(article.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* PAGINATION */}
        {!loading && totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-gray-100 transition"
            >
              ← Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
              .reduce((acc, p, i, arr) => {
                if (i > 0 && p - arr[i - 1] > 1) acc.push("…");
                acc.push(p);
                return acc;
              }, [])
              .map((p, i) =>
                p === "…" ? (
                  <span key={`ellipsis-${i}`} className="px-2 text-gray-400">…</span>
                ) : (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-9 h-9 rounded-lg text-sm font-medium border transition ${
                      p === page
                        ? "bg-blue-600 text-white border-blue-600"
                        : "hover:bg-gray-100 border-gray-200"
                    }`}
                  >
                    {p}
                  </button>
                )
              )}

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-gray-100 transition"
            >
              Next →
            </button>
          </div>
        )}
      </main>
    </div>
  );
}