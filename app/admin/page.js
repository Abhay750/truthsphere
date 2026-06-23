"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

const PAGE_SIZE = 10;

const STATUS_TABS = ["all", "published", "draft"];

const SORTABLE_COLUMNS = [
  { key: "title", label: "Article" },
  { key: "category", label: "Category" },
  { key: "author", label: "Author" },
  { key: "status", label: "Status" },
  { key: "created_at", label: "Date" },
];

function SortIcon({ active, direction }) {
  if (!active) return <span className="sort-icon inactive">↕</span>;
  return <span className="sort-icon active">{direction === "asc" ? "↑" : "↓"}</span>;
}

export default function AdminDashboard() {
  const router = useRouter();

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [sortKey, setSortKey] = useState("created_at");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [togglingId, setTogglingId] = useState(null);
  const [deletingIds, setDeletingIds] = useState(new Set());
  const [toast, setToast] = useState(null);
  // const [published, setPublished] = useState();
  

  useEffect(() => {
    fetchArticles();
  }, []);

  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, [search, activeTab, sortKey, sortDir]);

  function showToast(message, type = "success") {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function fetchArticles() {
    setLoading(true);
    const { data, error } = await supabase
      .from("articles")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      showToast("Failed to load articles", "error");
    } else {
      setArticles(data || []);
    }
    setLoading(false);
  }

  async function deleteArticle(id) {
    if (!window.confirm("Are you sure you want to delete this article?")) return;
    setDeletingIds((prev) => new Set(prev).add(id));

    const { error } = await supabase.from("articles").delete().eq("id", id);

    if (error) {
      showToast("Failed to delete article", "error");
    } else {
      setArticles((prev) => prev.filter((a) => a.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showToast("Article deleted");
    }
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  async function bulkDelete() {
    if (selectedIds.size === 0) return;
    if (
      !window.confirm(
        `Delete ${selectedIds.size} article${selectedIds.size > 1 ? "s" : ""}? This cannot be undone.`
      )
    )
      return;

    const ids = [...selectedIds];
    setDeletingIds(new Set(ids));

    const { error } = await supabase
      .from("articles")
      .delete()
      .in("id", ids);

    if (error) {
      showToast("Failed to delete articles", "error");
    } else {
      setArticles((prev) => prev.filter((a) => !ids.includes(a.id)));
      setSelectedIds(new Set());
      showToast(`Deleted ${ids.length} article${ids.length > 1 ? "s" : ""}`);
    }
    setDeletingIds(new Set());
  }

 async function toggleStatus(article) {
  const newStatus = article.status === "published" ? "draft" : "published";
  setTogglingId(article.id);

  console.log("Updating article:", article.id, "to status:", newStatus);

  const { data, error } = await supabase
    .from("articles")
    .update({ status: newStatus })
    .eq("id", article.id)
    .select(); // <-- add this to confirm the row was actually found & updated

  console.log("Result:", { data, error });
  console.log("article.id:", article.id, typeof article.id);
  if (error) {
    showToast("Failed to update status", "error");
  } else if (!data || data.length === 0) {
    showToast("No row matched — check the ID", "error"); // <-- catches silent misses
  } else {
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, status: newStatus } : a))
    );
    showToast(
      `"${article.title}" ${newStatus === "published" ? "published" : "moved to drafts"}`
    );
  }
  setTogglingId(null);
}

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const filtered = articles
    .filter((a) => {
      if (activeTab !== "all" && a.status !== activeTab) return false;
      const q = search.toLowerCase();
      return (
        !q ||
        a.title?.toLowerCase().includes(q) ||
        a.category?.toLowerCase().includes(q) ||
        a.author?.toLowerCase().includes(q) ||
        a.status?.toLowerCase().includes(q) ||
        a.tags?.join(" ")?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      let va = a[sortKey] ?? "";
      let vb = b[sortKey] ?? "";
      if (sortKey === "created_at") {
        va = new Date(va);
        vb = new Date(vb);
      } else {
        va = va.toString().toLowerCase();
        vb = vb.toString().toLowerCase();
      }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const stats = {
    total: articles.length,
    published: articles.filter((a) => a.status === "published").length,
    draft: articles.filter((a) => a.status === "draft").length,
  };

  const allOnPageSelected =
    paginated.length > 0 && paginated.every((a) => selectedIds.has(a.id));

  function toggleSelectAll() {
    if (allOnPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginated.forEach((a) => next.delete(a.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginated.forEach((a) => next.add(a.id));
        return next;
      });
    }
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <>
      <style>{`
        .admin-wrap { min-height: 100vh; background: #f3f4f6; font-family: system-ui, sans-serif; }
        .topbar { background: #fff; border-bottom: 1px solid #e5e7eb; }
        .topbar-inner { max-width: 1280px; margin: 0 auto; padding: 1rem 1.5rem; display: flex; justify-content: space-between; align-items: center; }
        .topbar h1 { font-size: 1.375rem; font-weight: 600; color: #111827; margin: 0; }
        .btn-primary { background: #2563eb; color: #fff; border: none; padding: 0.5rem 1.125rem; border-radius: 8px; font-size: 0.9rem; font-weight: 500; cursor: pointer; transition: background 0.15s; }
        .btn-primary:hover { background: #1d4ed8; }
        .btn-danger { background: #dc2626; color: #fff; border: none; padding: 0.5rem 1rem; border-radius: 8px; font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: background 0.15s; }
        .btn-danger:hover { background: #b91c1c; }
        .btn-danger:disabled { background: #fca5a5; cursor: not-allowed; }
        .btn-sm { padding: 0.35rem 0.75rem; border: none; border-radius: 6px; font-size: 0.8125rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
        .btn-edit { background: #eff6ff; color: #1d4ed8; }
        .btn-edit:hover { background: #dbeafe; }
        .btn-del { background: #fef2f2; color: #dc2626; }
        .btn-del:hover { background: #fee2e2; }
        .btn-del:disabled { opacity: 0.5; cursor: not-allowed; }
        .btn-view { background: #f0fdf4; color: #15803d; }
        .btn-view:hover { background: #dcfce7; }
        .content { max-width: 1280px; margin: 0 auto; padding: 1.5rem; }
        .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 1.5rem; }
        .stat-card { background: #fff; border-radius: 12px; padding: 1.25rem 1.5rem; border: 1px solid #e5e7eb; }
        .stat-label { font-size: 0.8125rem; color: #6b7280; margin-bottom: 0.25rem; }
        .stat-value { font-size: 2rem; font-weight: 700; color: #111827; line-height: 1; }
        .stat-value.green { color: #16a34a; }
        .stat-value.amber { color: #d97706; }
        .toolbar { background: #fff; border-radius: 12px; border: 1px solid #e5e7eb; padding: 1rem 1.25rem; margin-bottom: 1rem; display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; }
        .search-input { flex: 1; min-width: 200px; border: 1px solid #d1d5db; border-radius: 8px; padding: 0.5rem 0.875rem; font-size: 0.9rem; outline: none; }
        .search-input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.1); }
        .tabs { display: flex; gap: 0.25rem; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 3px; }
        .tab { padding: 0.35rem 0.875rem; border-radius: 6px; font-size: 0.8125rem; font-weight: 500; cursor: pointer; border: none; background: transparent; color: #6b7280; transition: all 0.15s; text-transform: capitalize; }
        .tab.active { background: #fff; color: #111827; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .table-card { background: #fff; border-radius: 12px; border: 1px solid #e5e7eb; overflow: hidden; }
        .table-header { padding: 1rem 1.25rem; border-bottom: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center; }
        .table-title { font-size: 1rem; font-weight: 600; color: #111827; margin: 0; }
        .bulk-info { font-size: 0.8125rem; color: #6b7280; }
        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; padding: 0.75rem 1rem; font-size: 0.75rem; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.04em; background: #f9fafb; border-bottom: 1px solid #e5e7eb; white-space: nowrap; }
        th.sortable { cursor: pointer; user-select: none; }
        th.sortable:hover { color: #111827; }
        .sort-icon { margin-left: 4px; font-size: 0.7rem; }
        .sort-icon.inactive { color: #d1d5db; }
        .sort-icon.active { color: #2563eb; }
        td { padding: 0.875rem 1rem; font-size: 0.875rem; color: #374151; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
        tr:last-child td { border-bottom: none; }
        tr:hover td { background: #fafafa; }
        .article-cell { display: flex; align-items: center; gap: 0.75rem; }
        .article-img { width: 48px; height: 48px; border-radius: 8px; object-fit: cover; flex-shrink: 0; border: 1px solid #e5e7eb; }
        .article-img-placeholder { width: 48px; height: 48px; border-radius: 8px; background: #f3f4f6; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #9ca3af; font-size: 1.25rem; }
        .article-title { font-weight: 500; color: #111827; line-height: 1.3; }
        .article-slug { font-size: 0.75rem; color: #9ca3af; margin-top: 2px; font-family: monospace; }
        .badge { display: inline-block; padding: 0.2rem 0.625rem; border-radius: 20px; font-size: 0.75rem; font-weight: 600; }
        .badge-published { background: #dcfce7; color: #15803d; }
        .badge-draft { background: #fef9c3; color: #a16207; }
        .toggle-btn { background: none; border: none; cursor: pointer; padding: 0; display: inline-flex; align-items: center; }
        .toggle-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .actions { display: flex; gap: 0.375rem; }
        .empty-state { padding: 3rem; text-align: center; color: #9ca3af; }
        .empty-icon { font-size: 2.5rem; margin-bottom: 0.5rem; }
        .pagination { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.25rem; border-top: 1px solid #e5e7eb; }
        .page-info { font-size: 0.8125rem; color: #6b7280; }
        .page-btns { display: flex; gap: 0.375rem; }
        .page-btn { padding: 0.375rem 0.75rem; border: 1px solid #e5e7eb; border-radius: 6px; background: #fff; font-size: 0.8125rem; cursor: pointer; color: #374151; transition: all 0.15s; }
        .page-btn:hover:not(:disabled) { background: #f9fafb; border-color: #d1d5db; }
        .page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .page-btn.current { background: #2563eb; color: #fff; border-color: #2563eb; }
        .checkbox { width: 15px; height: 15px; cursor: pointer; accent-color: #2563eb; }
        .toast { position: fixed; bottom: 1.5rem; right: 1.5rem; padding: 0.75rem 1.25rem; border-radius: 10px; font-size: 0.875rem; font-weight: 500; z-index: 999; box-shadow: 0 4px 12px rgba(0,0,0,0.15); animation: slideIn 0.2s ease; }
        .toast-success { background: #111827; color: #fff; }
        .toast-error { background: #dc2626; color: #fff; }
        @keyframes slideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 768px) {
          .stats { grid-template-columns: 1fr; }
          .toolbar { flex-direction: column; align-items: stretch; }
          .search-input { min-width: unset; }
        }
      `}</style>

      <div className="admin-wrap">

        {/* TOAST */}
        {toast && (
          <div className={`toast toast-${toast.type}`}>
            {toast.message}
          </div>
        )}

        {/* HEADER */}
        <div className="topbar">
          <div className="topbar-inner">
            <h1>Admin Dashboard</h1>
            <button
              className="btn-primary"
              onClick={() => router.push("/admin/create")}
            >
              + New Article
            </button>
          </div>
        </div>

        <div className="content">

          {/* STATS */}
          <div className="stats">
            <div className="stat-card">
              <div className="stat-label">Total Articles</div>
              <div className="stat-value">{stats.total}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Published</div>
              <div className="stat-value green">{stats.published}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Drafts</div>
              <div className="stat-value amber">{stats.draft}</div>
            </div>
          </div>

          {/* TOOLBAR */}
          <div className="toolbar">
            <input
              className="search-input"
              type="text"
              placeholder="Search by title, author, category, tags…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <div className="tabs">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab}
                  className={`tab ${activeTab === tab ? "active" : ""}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                  {tab === "all"
                    ? ` (${stats.total})`
                    : tab === "published"
                    ? ` (${stats.published})`
                    : ` (${stats.draft})`}
                </button>
              ))}
            </div>

            {selectedIds.size > 0 && (
              <button className="btn-danger" onClick={bulkDelete}>
                Delete {selectedIds.size} selected
              </button>
            )}
          </div>

          {/* TABLE */}
          <div className="table-card">
            <div className="table-header">
              <h2 className="table-title">
                {activeTab === "all"
                  ? "All Articles"
                  : activeTab === "published"
                  ? "Published Articles"
                  : "Drafts"}
              </h2>
              <span className="bulk-info">
                {filtered.length} article{filtered.length !== 1 ? "s" : ""}
                {selectedIds.size > 0 && ` · ${selectedIds.size} selected`}
              </span>
            </div>

            {loading ? (
              <div className="empty-state">
                <div className="empty-icon">⏳</div>
                <div>Loading articles…</div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📭</div>
                <div>No articles found.</div>
              </div>
            ) : (
              <>
                <div style={{ overflowX: "auto" }}>
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>
                          <input
                            type="checkbox"
                            className="checkbox"
                            checked={allOnPageSelected}
                            onChange={toggleSelectAll}
                            aria-label="Select all on page"
                          />
                        </th>
                        {SORTABLE_COLUMNS.map((col) => (
                          <th
                            key={col.key}
                            className="sortable"
                            onClick={() => handleSort(col.key)}
                          >
                            {col.label}
                            <SortIcon
                              active={sortKey === col.key}
                              direction={sortDir}
                            />
                          </th>
                        ))}
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginated.map((article) => (
                        <tr key={article.id}>
                          <td>
                            <input
                              type="checkbox"
                              className="checkbox"
                              checked={selectedIds.has(article.id)}
                              onChange={() => toggleSelect(article.id)}
                              aria-label={`Select ${article.title}`}
                            />
                          </td>

                          <td>
                            <div className="article-cell">
                              {article.cover_image ? (
                                <img
                                  src={article.cover_image}
                                  alt=""
                                  className="article-img"
                                />
                              ) : (
                                <div className="article-img-placeholder">📄</div>
                              )}
                              <div>
                                <div className="article-title">{article.title}</div>
                                <div className="article-slug">{article.slug}</div>
                              </div>
                            </div>
                          </td>

                          <td>{article.category || "—"}</td>
                          <td>{article.author || "—"}</td>

                          {/* <td>
                            <button
                              className="toggle-btn"
                              onClick={() => toggleStatus(article)}
                              disabled={togglingId === article.id}
                              title={
                                article.status === "published"
                                  ? "Click to unpublish"
                                  : "Click to publish"
                              }
                            >
                              <span
                                className={`badge ${
                                  article.status === "published"
                                    ? "badge-published"
                                    : "badge-draft"
                                }`}
                              >
                                {togglingId === article.id
                                  ? "…"
                                  : article.status}
                              </span>
                            </button>
                          </td> */}
                          <td>
                              <button
                              onClick={() => toggleStatus(article)}
                              disabled={togglingId === article.id}
                                >
                                <span>{article.status}</span>
                              </button>
                          </td>

                          <td>
                            {new Date(article.created_at).toLocaleDateString(
                              "en-US",
                              { year: "numeric", month: "short", day: "numeric" }
                            )}
                          </td>

                          <td>
                            <div className="actions">
                              {article.slug && (
                                <button
                                  className="btn-sm btn-view"
                                  onClick={() =>
                                    window.open(`/articles/${article.slug}`, "_blank")
                                  }
                                >
                                  View
                                </button>
                              )}
                              <button
                                className="btn-sm btn-edit"
                                onClick={() =>
                                  router.push(`/admin/edit/${article.id}`)
                                }
                              >
                                Edit
                              </button>
                              <button
                                className="btn-sm btn-del"
                                disabled={deletingIds.has(article.id)}
                                onClick={() => deleteArticle(article.id)}
                              >
                                {deletingIds.has(article.id) ? "…" : "Delete"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* PAGINATION */}
                {totalPages > 1 && (
                  <div className="pagination">
                    <span className="page-info">
                      Page {page} of {totalPages} · showing{" "}
                      {(page - 1) * PAGE_SIZE + 1}–
                      {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
                      {filtered.length}
                    </span>
                    <div className="page-btns">
                      <button
                        className="page-btn"
                        disabled={page === 1}
                        onClick={() => setPage(1)}
                      >
                        «
                      </button>
                      <button
                        className="page-btn"
                        disabled={page === 1}
                        onClick={() => setPage((p) => p - 1)}
                      >
                        ‹
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(
                          (p) =>
                            p === 1 ||
                            p === totalPages ||
                            Math.abs(p - page) <= 1
                        )
                        .reduce((acc, p, i, arr) => {
                          if (i > 0 && p - arr[i - 1] > 1)
                            acc.push("…");
                          acc.push(p);
                          return acc;
                        }, [])
                        .map((p, i) =>
                          p === "…" ? (
                            <span
                              key={`ellipsis-${i}`}
                              style={{
                                padding: "0.375rem 0.5rem",
                                color: "#9ca3af",
                                fontSize: "0.8125rem",
                              }}
                            >
                              …
                            </span>
                          ) : (
                            <button
                              key={p}
                              className={`page-btn ${page === p ? "current" : ""}`}
                              onClick={() => setPage(p)}
                            >
                              {p}
                            </button>
                          )
                        )}
                      <button
                        className="page-btn"
                        disabled={page === totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        ›
                      </button>
                      <button
                        className="page-btn"
                        disabled={page === totalPages}
                        onClick={() => setPage(totalPages)}
                      >
                        »
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}