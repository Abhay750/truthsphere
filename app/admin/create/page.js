"use client";

import { useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

const CATEGORIES = [
  "Technology", "Business", "Health", "Science",
  "Politics", "Culture", "Sports", "Travel", "Education", "Entertainment", "Crime", "Other",
];

function slugify(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function FieldLabel({ htmlFor, children, required }) {
  return (
    <label htmlFor={htmlFor} style={{ display: "block", fontSize: "0.8125rem", fontWeight: 600, color: "#374151", marginBottom: "0.375rem" }}>
      {children}
      {required && <span style={{ color: "#dc2626", marginLeft: 3 }}>*</span>}
    </label>
  );
}

function ErrorMsg({ msg }) {
  if (!msg) return null;
  return <p style={{ fontSize: "0.75rem", color: "#dc2626", marginTop: "0.25rem" }}>{msg}</p>;
}

export default function CreateArticlePage() {
  const router = useRouter();

  const [fields, setFields] = useState({
    title: "",
    category: "",
    author: "",
    slug: "",
    tags: "",
    content: "",
    status: "draft",
  });
  const [slugManual, setSlugManual] = useState(false);
  const [coverImage, setCoverImage] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef();

  function set(key, value) {
    setFields((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugManual) {
        next.slug = slugify(value);
      }
      return next;
    });
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  }

  function handleSlugChange(e) {
    setSlugManual(true);
    set("slug", slugify(e.target.value));
  }

  function handleImageFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setToast({ type: "error", text: "Please upload a valid image file" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: "error", text: "Image must be under 5MB" });
      return;
    }
    setCoverImage(file);
    setCoverPreview(URL.createObjectURL(file));
  }

  function handleFileInput(e) {
    handleImageFile(e.target.files?.[0]);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleImageFile(e.dataTransfer.files?.[0]);
  }

  function removeImage() {
    setCoverImage(null);
    setCoverPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function validate() {
    const errs = {};
    if (!fields.title.trim()) errs.title = "Title is required";
    if (!fields.category) errs.category = "Please select a category";
    if (!fields.author.trim()) errs.author = "Author is required";
    if (!fields.slug.trim()) errs.slug = "Slug is required";
    else if (!/^[a-z0-9-]+$/.test(fields.slug))
      errs.slug = "Slug may only contain lowercase letters, numbers, and hyphens";
    if (!fields.content.trim()) errs.content = "Content is required";
    else if (fields.content.trim().length < 50)
      errs.content = "Content should be at least 50 characters";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function showToast(type, text) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) {
      showToast("error", "Please fix the errors below");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      let imageUrl = "";

      if (coverImage) {
        setProgressLabel("Uploading image…");
        setProgress(15);

        const ext = coverImage.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("article-images")
          .upload(fileName, coverImage, { cacheControl: "3600", upsert: false });

        if (uploadError) {
          showToast("error", `Image upload failed: ${uploadError.message}`);
          return;
        }

        const { data: urlData } = supabase.storage
          .from("article-images")
          .getPublicUrl(fileName);

        imageUrl = urlData.publicUrl;
        setProgress(60);
      }

      setProgressLabel("Saving article…");
      setProgress(coverImage ? 75 : 40);

      const tagList = fields.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const { error } = await supabase.from("articles").insert([
        {
          title: fields.title.trim(),
          category: fields.category,
          author: fields.author.trim(),
          slug: fields.slug.trim(),
          content: fields.content.trim(),
          status: fields.status,
          cover_image: imageUrl || null,
          tags: tagList,
        },
      ]);

      setProgress(100);

      if (error) {
        if (error.code === "23505") {
          setErrors((e) => ({ ...e, slug: "This slug is already taken" }));
          showToast("error", "Slug already exists — please choose a different one");
        } else {
          showToast("error", `Failed to save article: ${error.message}`);
        }
        return;
      }

      showToast("success", `Article ${fields.status === "published" ? "published" : "saved as draft"} ✓`);

      setTimeout(() => {
        router.push("/admin");
      }, 1500);

    } catch (err) {
      console.error(err);
      showToast("error", "Something went wrong. Please try again.");
    } finally {
      setTimeout(() => {
        setUploading(false);
        setProgress(0);
        setProgressLabel("");
      }, 900);
    }
  }

  const wordCount = fields.content.trim()
    ? fields.content.trim().split(/\s+/).length
    : 0;

  return (
    <>
      <style>{`
        .ca-wrap { min-height: 100vh; background: #f3f4f6; padding: 2rem 1rem; font-family: system-ui, sans-serif; }
        .ca-topbar { max-width: 860px; margin: 0 auto 1.5rem; display: flex; justify-content: space-between; align-items: center; }
        .ca-back { background: none; border: none; cursor: pointer; font-size: 0.875rem; color: #6b7280; display: flex; align-items: center; gap: 6px; padding: 0; }
        .ca-back:hover { color: #111827; }
        .ca-form { max-width: 860px; margin: 0 auto; background: #fff; border-radius: 16px; border: 1px solid #e5e7eb; overflow: hidden; }
        .ca-form-header { padding: 1.75rem 2rem 1.25rem; border-bottom: 1px solid #f3f4f6; }
        .ca-form-header h1 { font-size: 1.375rem; font-weight: 700; color: #111827; margin: 0 0 4px; }
        .ca-form-header p { font-size: 0.8125rem; color: #9ca3af; margin: 0; }
        .ca-form-body { padding: 1.75rem 2rem; display: flex; flex-direction: column; gap: 1.25rem; }
        .ca-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; }
        .ca-field { display: flex; flex-direction: column; }
        .ca-input { border: 1px solid #d1d5db; border-radius: 8px; padding: 0.625rem 0.875rem; font-size: 0.9rem; color: #111827; outline: none; width: 100%; box-sizing: border-box; background: #fff; transition: border 0.15s, box-shadow 0.15s; }
        .ca-input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.1); }
        .ca-input.error { border-color: #dc2626; }
        .ca-input:disabled { background: #f9fafb; color: #9ca3af; }
        select.ca-input { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24'%3E%3Cpath fill='%236b7280' d='M7 10l5 5 5-5z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; padding-right: 2rem; }
        .ca-textarea { resize: vertical; min-height: 200px; font-family: inherit; line-height: 1.6; }
        .ca-slug-wrap { position: relative; }
        .ca-slug-prefix { position: absolute; left: 0.875rem; top: 50%; transform: translateY(-50%); font-size: 0.8125rem; color: #9ca3af; pointer-events: none; }
        .ca-slug-input { padding-left: 3.5rem !important; }
        .ca-char-hint { font-size: 0.75rem; color: #9ca3af; margin-top: 0.25rem; text-align: right; }
        .ca-drop-zone { border: 2px dashed #d1d5db; border-radius: 10px; padding: 2rem; text-align: center; cursor: pointer; transition: all 0.15s; background: #fafafa; }
        .ca-drop-zone.over { border-color: #2563eb; background: #eff6ff; }
        .ca-drop-zone:hover { border-color: #9ca3af; }
        .ca-drop-icon { font-size: 2rem; margin-bottom: 0.5rem; }
        .ca-drop-text { font-size: 0.875rem; color: #6b7280; }
        .ca-drop-hint { font-size: 0.75rem; color: #9ca3af; margin-top: 4px; }
        .ca-preview-wrap { position: relative; border-radius: 10px; overflow: hidden; border: 1px solid #e5e7eb; }
        .ca-preview-img { width: 100%; height: 220px; object-fit: cover; display: block; }
        .ca-preview-remove { position: absolute; top: 8px; right: 8px; background: rgba(0,0,0,0.6); color: #fff; border: none; border-radius: 6px; padding: 4px 10px; font-size: 0.75rem; cursor: pointer; }
        .ca-preview-remove:hover { background: rgba(220,38,38,0.85); }
        .ca-preview-name { padding: 8px 12px; font-size: 0.75rem; color: #6b7280; background: #f9fafb; border-top: 1px solid #e5e7eb; }
        .status-toggle { display: flex; gap: 0; border: 1px solid #d1d5db; border-radius: 8px; overflow: hidden; }
        .status-opt { flex: 1; padding: 0.625rem; text-align: center; font-size: 0.875rem; font-weight: 500; cursor: pointer; border: none; background: #fff; color: #6b7280; transition: all 0.15s; }
        .status-opt.active-draft { background: #fef9c3; color: #a16207; }
        .status-opt.active-published { background: #dcfce7; color: #15803d; }
        .ca-form-footer { padding: 1.25rem 2rem; border-top: 1px solid #f3f4f6; display: flex; gap: 0.75rem; justify-content: flex-end; align-items: center; }
        .btn-cancel { background: #fff; border: 1px solid #d1d5db; color: #374151; padding: 0.625rem 1.25rem; border-radius: 8px; font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: all 0.15s; }
        .btn-cancel:hover { background: #f9fafb; }
        .btn-submit { background: #2563eb; color: #fff; border: none; padding: 0.625rem 1.75rem; border-radius: 8px; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background 0.15s; display: flex; align-items: center; gap: 8px; }
        .btn-submit:hover:not(:disabled) { background: #1d4ed8; }
        .btn-submit:disabled { background: #93c5fd; cursor: not-allowed; }
        .spinner { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.4); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.45); display: flex; align-items: center; justify-content: center; z-index: 100; }
        .progress-card { background: #fff; border-radius: 14px; padding: 2rem; width: 300px; text-align: center; }
        .progress-spinner { width: 44px; height: 44px; border: 3px solid #e5e7eb; border-top-color: #2563eb; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 1rem; }
        .progress-label { font-weight: 600; color: #111827; margin-bottom: 4px; }
        .progress-pct { font-size: 0.8125rem; color: #6b7280; margin-bottom: 0.75rem; }
        .progress-bar { height: 6px; background: #e5e7eb; border-radius: 99px; overflow: hidden; }
        .progress-fill { height: 100%; background: #2563eb; border-radius: 99px; transition: width 0.3s ease; }
        .toast { position: fixed; top: 1.25rem; right: 1.25rem; padding: 0.75rem 1.25rem; border-radius: 10px; font-size: 0.875rem; font-weight: 500; z-index: 200; box-shadow: 0 4px 12px rgba(0,0,0,0.15); animation: toastIn 0.2s ease; max-width: 340px; }
        .toast-success { background: #111827; color: #fff; }
        .toast-error { background: #dc2626; color: #fff; }
        @keyframes toastIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        .section-divider { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #9ca3af; padding-bottom: 0.5rem; border-bottom: 1px solid #f3f4f6; }
        @media (max-width: 640px) {
          .ca-row { grid-template-columns: 1fr; }
          .ca-form-body { padding: 1.25rem; }
          .ca-form-footer { flex-direction: column-reverse; }
          .btn-cancel, .btn-submit { width: 100%; justify-content: center; }
        }
      `}</style>

      {/* TOAST */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>{toast.text}</div>
      )}

      {/* UPLOAD OVERLAY */}
      {uploading && (
        <div className="overlay">
          <div className="progress-card">
            <div className="progress-spinner" />
            <div className="progress-label">{progressLabel || "Processing…"}</div>
            <div className="progress-pct">{progress}%</div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      )}

      <div className="ca-wrap">

        {/* TOPBAR */}
        <div className="ca-topbar">
          <button className="ca-back" onClick={() => router.push("/admin")}>
            ← Back to Dashboard
          </button>
          <span style={{ fontSize: "0.8125rem", color: "#9ca3af" }}>
            {wordCount > 0 && `${wordCount} words`}
          </span>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="ca-form">

            {/* HEADER */}
            <div className="ca-form-header">
              <h1>Create New Article</h1>
              <p>Fill in the details below to create and publish your article.</p>
            </div>

            <div className="ca-form-body">

              {/* BASIC INFO */}
              <div className="section-divider">Basic Info</div>

              <div className="ca-field">
                <FieldLabel htmlFor="title" required>Title</FieldLabel>
                <input
                  id="title"
                  className={`ca-input ${errors.title ? "error" : ""}`}
                  value={fields.title}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="e.g. The Future of Artificial Intelligence"
                  maxLength={160}
                  disabled={uploading}
                />
                <ErrorMsg msg={errors.title} />
              </div>

              <div className="ca-row">
                <div className="ca-field">
                  <FieldLabel htmlFor="category" required>Category</FieldLabel>
                  <select
                    id="category"
                    className={`ca-input ${errors.category ? "error" : ""}`}
                    value={fields.category}
                    onChange={(e) => set("category", e.target.value)}
                    disabled={uploading}
                  >
                    <option value="">Select a category…</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <ErrorMsg msg={errors.category} />
                </div>

                <div className="ca-field">
                  <FieldLabel htmlFor="author" required>Author</FieldLabel>
                  <input
                    id="author"
                    className={`ca-input ${errors.author ? "error" : ""}`}
                    value={fields.author}
                    onChange={(e) => set("author", e.target.value)}
                    placeholder="e.g. Jane Doe"
                    disabled={uploading}
                  />
                  <ErrorMsg msg={errors.author} />
                </div>
              </div>

              <div className="ca-field">
                <FieldLabel htmlFor="slug" required>Slug</FieldLabel>
                <div className="ca-slug-wrap">
                  <span className="ca-slug-prefix">/</span>
                  <input
                    id="slug"
                    className={`ca-input ca-slug-input ${errors.slug ? "error" : ""}`}
                    value={fields.slug}
                    onChange={handleSlugChange}
                    placeholder="auto-generated-from-title"
                    disabled={uploading}
                  />
                </div>
                <ErrorMsg msg={errors.slug} />
                {!errors.slug && fields.slug && (
                  <p style={{ fontSize: "0.75rem", color: "#9ca3af", marginTop: "0.25rem" }}>
                    URL: /articles/<strong>{fields.slug}</strong>
                  </p>
                )}
              </div>

              <div className="ca-field">
                <FieldLabel htmlFor="tags">Tags</FieldLabel>
                <input
                  id="tags"
                  className="ca-input"
                  value={fields.tags}
                  onChange={(e) => set("tags", e.target.value)}
                  placeholder="ai, machine-learning, future (comma separated)"
                  disabled={uploading}
                />
                {fields.tags && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {fields.tags.split(",").map((t) => t.trim()).filter(Boolean).map((tag) => (
                      <span key={tag} style={{ background: "#f3f4f6", color: "#374151", fontSize: "0.75rem", padding: "2px 10px", borderRadius: 20, border: "1px solid #e5e7eb" }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* COVER IMAGE */}
              <div className="section-divider">Cover Image</div>

              <div className="ca-field">
                {coverPreview ? (
                  <div className="ca-preview-wrap">
                    <img src={coverPreview} alt="Cover preview" className="ca-preview-img" />
                    <button type="button" className="ca-preview-remove" onClick={removeImage}>
                      Remove
                    </button>
                    <div className="ca-preview-name">{coverImage?.name} · {(coverImage?.size / 1024).toFixed(0)} KB</div>
                  </div>
                ) : (
                  <div
                    className={`ca-drop-zone ${dragOver ? "over" : ""}`}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="ca-drop-icon">🖼️</div>
                    <div className="ca-drop-text">Drag & drop an image, or <span style={{ color: "#2563eb" }}>browse</span></div>
                    <div className="ca-drop-hint">PNG, JPG, WebP · max 5MB</div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileInput}
                      style={{ display: "none" }}
                    />
                  </div>
                )}
              </div>

              {/* CONTENT */}
              <div className="section-divider">Content</div>

              <div className="ca-field">
                <FieldLabel htmlFor="content" required>Body</FieldLabel>
                <textarea
                  id="content"
                  className={`ca-input ca-textarea ${errors.content ? "error" : ""}`}
                  value={fields.content}
                  onChange={(e) => set("content", e.target.value)}
                  placeholder="Write your article content here…"
                  disabled={uploading}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.25rem" }}>
                  <ErrorMsg msg={errors.content} />
                  <span className="ca-char-hint">{wordCount} words · {fields.content.length} chars</span>
                </div>
              </div>

              {/* STATUS */}
              <div className="section-divider">Visibility</div>

              <div className="ca-field">
                <FieldLabel>Status</FieldLabel>
                <div className="status-toggle">
                  <button
                    type="button"
                    className={`status-opt ${fields.status === "draft" ? "active-draft" : ""}`}
                    onClick={() => set("status", "draft")}
                    disabled={uploading}
                  >
                    📝 Draft
                  </button>
                  <button
                    type="button"
                    className={`status-opt ${fields.status === "published" ? "active-published" : ""}`}
                    onClick={() => set("status", "published")}
                    disabled={uploading}
                  >
                    🌐 Published
                  </button>
                </div>
                <p style={{ fontSize: "0.75rem", color: "#9ca3af", marginTop: 6 }}>
                  {fields.status === "draft"
                    ? "Saved as draft — only visible to admins."
                    : "Will be publicly visible immediately after saving."}
                </p>
              </div>

            </div>

            {/* FOOTER */}
            <div className="ca-form-footer">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => router.push("/admin")}
                disabled={uploading}
              >
                Cancel
              </button>
              <button type="submit" className="btn-submit" disabled={uploading}>
                {uploading ? (
                  <>
                    <div className="spinner" />
                    Saving…
                  </>
                ) : fields.status === "published" ? (
                  "Publish Article"
                ) : (
                  "Save Draft"
                )}
              </button>
            </div>

          </div>
        </form>
      </div>
    </>
  );
}