import React, { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  BarChart3,
  Calendar,
  Download,
  Gauge,
  Layers,
  Leaf,
  Recycle,
  RefreshCw,
  ScanLine,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CategoryBadge } from "../components/CategoryBadge";
import { DashboardSkeleton } from "../components/LoadingSkeleton";
import { CATEGORY_MAP } from "../constants/categories";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../services/api";

const RECYCLE_COLORS = ["#10B981", "#64748B"];

export function DashboardPage() {
  useDocumentTitle("Analytics Dashboard");

  const startId = useId();
  const endId = useId();

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async (sDate, eDate) => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getDashboard({ startDate: sDate, endDate: eDate });
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(startDate, endDate);
  }, [fetchDashboard, startDate, endDate]);

  const applyPreset = (days) => {
    if (!days) {
      setStartDate("");
      setEndDate("");
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  };

  const handleExportSnapshot = () => {
    if (!data) return;
    const clean = {
      exported_at: new Date().toISOString(),
      filter: { startDate: startDate || null, endDate: endDate || null },
      ...data,
      recent_activity: (data.recent_activity || []).map(
        ({ thumbnail_data_url, ...rest }) => rest
      ),
    };
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ecosort-dashboard-analytics.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header + Date Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17251E] sm:text-3xl">
            Waste Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time metrics computed directly from persisted classification records.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5 rounded-2xl border border-[#E2ECE6] bg-white p-3 shadow-2xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset(0)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                !startDate && !endDate
                  ? "bg-[#14532D] text-white"
                  : "bg-[#F8FAF9] text-slate-600 hover:text-[#17251E]"
              }`}
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => applyPreset(7)}
              className="rounded-lg bg-[#F8FAF9] px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#D1FAE5]/60 hover:text-[#14532D]"
            >
              7 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset(30)}
              className="rounded-lg bg-[#F8FAF9] px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#D1FAE5]/60 hover:text-[#14532D]"
            >
              30 Days
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div>
              <label htmlFor={startId} className="block text-[10px] font-semibold text-slate-500">
                From
              </label>
              <input
                id={startId}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-[#E2ECE6] bg-[#F8FAF9] px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label htmlFor={endId} className="block text-[10px] font-semibold text-slate-500">
                To
              </label>
              <input
                id={endId}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-[#E2ECE6] bg-[#F8FAF9] px-2 py-1 text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchDashboard(startDate, endDate)}
            aria-label="Refresh dashboard data"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2ECE6] text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {data && data.total_classified > 0 && (
            <button
              type="button"
              onClick={handleExportSnapshot}
              title="Download Analytics Snapshot JSON"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2ECE6] bg-[#F8FAF9] px-2.5 text-xs font-semibold text-[#14532D] hover:border-[#10B981]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </button>
          )}
        </div>
      </div>

      {loading && <DashboardSkeleton />}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {!loading && !error && data && data.total_classified === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2ECE6] bg-white px-6 py-16 text-center shadow-2xs">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#14532D]">
            <BarChart3 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#17251E]">
            No Classification Data Available Yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            {startDate || endDate
              ? "No classifications matched the selected date range. Try expanding or resetting the date filter."
              : "Classify your first waste image to populate real-time analytics, category distributions, and recycling trends."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => applyPreset(0)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Reset Date Filter
              </button>
            )}
            <Link
              to="/classify"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F3F22]"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              Classify Waste Now
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && data && data.total_classified > 0 && (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-2xl border border-[#D8EAE0] border-t-4 border-t-[#14532D] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total Classified
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#14532D]">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-extrabold tabular-nums text-[#17251E]">
                {data.total_classified}
              </p>
              <p className="mt-1 text-xs text-slate-500">Persisted predictions</p>
            </article>

            <article className="rounded-2xl border border-[#D8EAE0] border-t-4 border-t-[#10B981] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Recyclable Predictions
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Recycle className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-extrabold tabular-nums text-[#14532D]">
                {data.total_recyclable}
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-700">
                {data.recyclable_rate}% of total items
              </p>
            </article>

            <article className="rounded-2xl border border-[#D8EAE0] border-t-4 border-t-[#0D9488] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Top Detected Class
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
                  <Award className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-3">
                <CategoryBadge category={data.most_frequent_category} />
              </div>
              <p className="mt-2 text-xs text-slate-500">Most frequent material</p>
            </article>

            <article className="rounded-2xl border border-[#D8EAE0] border-t-4 border-t-[#16A34A] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Avg. Model Confidence
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-100 text-green-800">
                  <Gauge className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-extrabold tabular-nums text-[#17251E]">
                {Number(data.average_confidence).toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-slate-500">Mean top-1 score</p>
            </article>
          </div>

          {/* Estimated Environmental Impact Banner (from persisted counts) */}
          {data.environmental_impact && (
            <section className="rounded-2xl border border-emerald-800/15 bg-gradient-to-r from-[#14532D] via-[#065F46] to-[#0F766E] p-5 text-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Leaf className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-white">
                    Estimated Environmental Impact (Derived from Recorded Predictions)
                  </h2>
                </div>
                <span className="rounded-full border border-emerald-300/30 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#A7F3D0]">
                  Illustrative Estimate
                </span>
              </div>
              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                  <p className="text-[11px] font-medium text-emerald-100/85">Diverted Recyclable Items</p>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums text-white">
                    {data.environmental_impact.diverted_items}
                  </p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                  <p className="text-[11px] font-medium text-emerald-100/85">Est. Landfill Mass Avoided</p>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#A7F3D0]">
                    {data.environmental_impact.estimated_mass_kg} kg
                  </p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
                  <p className="text-[11px] font-medium text-emerald-100/85">Est. CO2e Emissions Saved</p>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#6EE7B7]">
                    {data.environmental_impact.estimated_co2e_saved_kg} kg
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-emerald-100/80">
                {data.environmental_impact.methodology_note}
              </p>
            </section>
          )}

          {/* 4 Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 1. Pie Chart: Category Distribution */}
            <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-[#17251E]">
                Waste Category Distribution
              </h2>
              <p className="text-xs text-slate-500">Share across the 6 supported classes</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.category_distribution.filter((d) => d.count > 0)}
                      dataKey="count"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={92}
                      innerRadius={48}
                      paddingAngle={2}
                      label={({ category, percentage }) => `${category} (${percentage}%)`}
                    >
                      {data.category_distribution
                        .filter((d) => d.count > 0)
                        .map((entry) => (
                          <Cell
                            key={entry.category}
                            fill={CATEGORY_MAP[entry.category]?.color || "#10B981"}
                          />
                        ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 2. Bar Chart: Count per Category */}
            <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-[#17251E]">
                Classifications per Category
              </h2>
              <p className="text-xs text-slate-500">Total counts recorded by waste type</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.category_distribution} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2ECE6" vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 12, fill: "#475569" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Images" radius={[6, 6, 0, 0]} barSize={32}>
                      {data.category_distribution.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_MAP[entry.category]?.color || "#14532D"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 3. Line Chart: Activity Over Time */}
            <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-[#17251E]">
                Classification Activity Over Time
              </h2>
              <p className="text-xs text-slate-500">Daily total and recyclable items logged</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.time_series} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2ECE6" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="classifications"
                      name="Total"
                      stroke="#14532D"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="recyclable"
                      name="Recyclable"
                      stroke="#10B981"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 4. Recycling vs Non-Recycling Distribution */}
            <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs">
              <h2 className="text-base font-bold text-[#17251E]">
                Recyclable vs. Residual Distribution
              </h2>
              <p className="text-xs text-slate-500">
                Proportion of recyclable streams vs. general residual trash
              </p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.recyclable_breakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={3}
                      label={({ name, value }) => `${name}: ${value}`}
                    >
                      {data.recyclable_breakdown.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={RECYCLE_COLORS[idx % RECYCLE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Category-wise Stats Table + Recent Activity */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs lg:col-span-7">
              <h2 className="text-base font-bold text-[#17251E]">
                Category-wise Statistics
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="visually-hidden">
                    Classification counts, share percentages, and mean confidence by waste category
                  </caption>
                  <thead className="border-b border-[#E2ECE6] text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="pb-2.5 pr-4 font-semibold">Category</th>
                      <th scope="col" className="pb-2.5 pr-4 font-semibold">Count</th>
                      <th scope="col" className="pb-2.5 pr-4 font-semibold">Share</th>
                      <th scope="col" className="pb-2.5 pr-4 font-semibold">Avg. Confidence</th>
                      <th scope="col" className="pb-2.5 font-semibold">Stream</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.category_stats.map((row) => (
                      <tr key={row.category} className="hover:bg-[#F8FAF9]">
                        <th scope="row" className="py-3 pr-4 font-medium">
                          <CategoryBadge category={row.category} size="sm" />
                        </th>
                        <td className="py-3 pr-4 font-mono font-semibold tabular-nums">
                          {row.count}
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-slate-600">
                          {row.share_percent}%
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-slate-600">
                          {row.count > 0 ? `${row.avg_confidence}%` : "—"}
                        </td>
                        <td className="py-3 text-xs">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              row.recyclable
                                ? "bg-[#D1FAE5] text-[#14532D]"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {row.recyclable ? "Recyclable" : "Residual"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#17251E]">
                  Recent Classification Activity
                </h2>
                <Link to="/history" className="text-xs font-semibold text-[#14532D] hover:underline">
                  View all
                </Link>
              </div>
              <ul className="mt-4 space-y-3">
                {data.recent_activity.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-2.5"
                  >
                    {item.thumbnail_data_url ? (
                      <img
                        src={item.thumbnail_data_url}
                        alt={item.predicted_category}
                        className="h-11 w-11 shrink-0 rounded-lg object-cover border border-[#E2ECE6]"
                      />
                    ) : (
                      <div className="h-11 w-11 shrink-0 rounded-lg bg-slate-200" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <CategoryBadge category={item.predicted_category} size="sm" />
                        <span className="font-mono text-xs font-bold tabular-nums text-[#14532D]">
                          {Number(item.confidence).toFixed(1)}%
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {item.filename} · {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
