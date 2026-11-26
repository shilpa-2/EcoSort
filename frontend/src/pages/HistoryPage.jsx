import React, { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpDown,
  Download,
  Eye,
  History,
  ScanLine,
  Search,
  Trash2,
} from "lucide-react";
import { CategoryBadge } from "../components/CategoryBadge";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DetailDialog } from "../components/DetailDialog";
import { TableSkeleton } from "../components/LoadingSkeleton";
import { useToast } from "../components/ToastProvider";
import { WASTE_CATEGORIES } from "../constants/categories";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../services/api";

export function HistoryPage() {
  useDocumentTitle("Classification History");
  const { addToast } = useToast();

  const searchId = useId();
  const catId = useId();
  const sortId = useId();
  const startId = useId();
  const endId = useId();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [selectedRecord, setSelectedRecord] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getHistory({
        category,
        search,
        startDate,
        endDate,
        sort,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.message || "Failed to load classification history.");
    } finally {
      setLoading(false);
    }
  }, [category, search, startDate, endDate, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHistory();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    try {
      await api.deleteHistoryRecord(id);
      setItems((prev) => prev.filter((r) => r.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      addToast({
        type: "success",
        title: "Record Deleted",
        message: "Classification entry removed from database.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Delete Failed", message: err.message });
    }
  };

  const handleClearAll = async () => {
    setConfirmClearOpen(false);
    try {
      const res = await api.clearHistory();
      setItems([]);
      setTotal(0);
      addToast({
        type: "success",
        title: "History Cleared",
        message: `Removed ${res.deleted_count ?? 0} classification record(s).`,
      });
    } catch (err) {
      addToast({ type: "error", title: "Clear Failed", message: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17251E] sm:text-3xl">
            Classification History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse, search, filter, and manage persisted waste classification records ({total}{" "}
            matching).
          </p>
        </div>

        {total > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={api.getHistoryExportUrl({
                format: "csv",
                category,
                search,
                startDate,
                endDate,
                sort,
              })}
              download="ecosort_history.csv"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E2ECE6] bg-white px-3.5 py-2 text-xs font-semibold text-[#17251E] hover:border-[#10B981]"
            >
              <Download className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
              Export CSV
            </a>
            <a
              href={api.getHistoryExportUrl({
                format: "json",
                category,
                search,
                startDate,
                endDate,
                sort,
              })}
              download="ecosort_history.json"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E2ECE6] bg-white px-3.5 py-2 text-xs font-semibold text-[#17251E] hover:border-[#10B981]"
            >
              <Download className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              Export JSON
            </a>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear All History
            </button>
          </div>
        )}
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="History filters"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2ECE6] bg-white p-4 shadow-2xs sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <label htmlFor={searchId} className="block text-[11px] font-semibold text-slate-500">
            Search
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category, filename, disposal..."
              className="w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] py-2 pr-3 pl-9 text-sm"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor={catId} className="block text-[11px] font-semibold text-slate-500">
            Category
          </label>
          <select
            id={catId}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-2 text-sm"
          >
            <option value="All">All Categories</option>
            {WASTE_CATEGORIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor={sortId} className="block text-[11px] font-semibold text-slate-500">
            Sort Order
          </label>
          <div className="relative mt-1">
            <ArrowUpDown
              className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <select
              id={sortId}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] py-2 pr-3 pl-8 text-sm"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor={startId} className="block text-[11px] font-semibold text-slate-500">
            From Date
          </label>
          <input
            id={startId}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-2 text-sm"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor={endId} className="block text-[11px] font-semibold text-slate-500">
            To Date
          </label>
          <input
            id={endId}
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-2 text-sm"
          />
        </div>
      </section>

      {loading && <TableSkeleton rows={5} />}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2ECE6] bg-white px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#14532D]">
            <History className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#17251E]">
            No Classification Records Found
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            {search || category !== "All" || startDate || endDate
              ? "Try clearing or adjusting your active search and date filters."
              : "Every image you classify on the Classify Waste page is automatically stored here."}
          </p>
          <div className="mt-5 flex gap-3">
            {(search || category !== "All" || startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("All");
                  setStartDate("");
                  setEndDate("");
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
            <Link
              to="/classify"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
              Classify an Image
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((rec) => (
            <article
              key={rec.id}
              className="flex flex-col gap-4 rounded-2xl border border-[#E2ECE6] bg-white p-4 shadow-2xs transition hover:border-[#10B981] sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4 min-w-0 flex-1">
                {rec.thumbnail_data_url ? (
                  <img
                    src={rec.thumbnail_data_url}
                    alt={`${rec.predicted_category} thumbnail`}
                    className="h-16 w-16 shrink-0 rounded-xl border border-[#E2ECE6] object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#E2ECE6] bg-slate-100 text-[10px] text-slate-400">
                    No Image
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={rec.predicted_category} size="sm" />
                    <span className="font-mono text-sm font-bold tabular-nums text-[#14532D]">
                      {Number(rec.confidence).toFixed(2)}%
                    </span>
                    {rec.simulated && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Simulated
                      </span>
                    )}
                  </div>

                  <p className="mt-1 truncate text-sm font-medium text-[#17251E]">
                    {rec.recommended_bin} — {rec.disposal_method}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {rec.filename} · {new Date(rec.created_at).toLocaleString()} ·{" "}
                    {rec.model_name}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => setSelectedRecord(rec)}
                  aria-label={`View details for ${rec.predicted_category} (${rec.filename})`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-1.5 text-xs font-semibold text-[#17251E] hover:border-[#10B981] hover:bg-[#D1FAE5]/40"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(rec)}
                  aria-label={`Delete record ${rec.filename}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <DetailDialog record={selectedRecord} onClose={() => setSelectedRecord(null)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Classification Record?"
        message={`Remove "${deleteTarget?.filename || "this record"}" (${deleteTarget?.predicted_category || ""}) permanently from the database?`}
        confirmLabel="Delete Record"
        onConfirm={handleDeleteOne}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Entire Classification History?"
        message="This will permanently delete all stored classification records and reset dashboard analytics to zero. This action cannot be undone."
        confirmLabel="Clear All History"
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
