import React, { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Info, MapPin, Printer, Recycle, Trash2 } from "lucide-react";
import { CategoryIcon } from "../components/CategoryBadge";
import { DashboardSkeleton } from "../components/LoadingSkeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../services/api";

export function DisposalGuidePage() {
  useDocumentTitle("Smart Disposal Guide");
  const [searchParams, setSearchParams] = useSearchParams();
  const activeFilter = searchParams.get("category") || "All";
  const regionSelectId = useId();

  const [region, setRegion] = useState("default");
  const [availableRegions, setAvailableRegions] = useState([]);
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getDisposalGuide(region)
      .then((res) => {
        if (!active) return;
        setGuides(res.categories || []);
        if (res.available_regions?.length) {
          setAvailableRegions(res.available_regions);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load disposal guidelines.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [region]);

  const visibleGuides =
    activeFilter === "All"
      ? guides
      : guides.filter((g) => g.category.toLowerCase() === activeFilter.toLowerCase());

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17251E] sm:text-3xl">
            Smart Waste Disposal Guide
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Material descriptions, preparation checklists, and environmental impacts for all
            six waste categories.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="w-full sm:w-64">
            <label
              htmlFor={regionSelectId}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#17251E]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              Municipal Rules Profile
            </label>
            <select
              id={regionSelectId}
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2ECE6] bg-white px-3 py-2 text-xs font-semibold text-[#17251E]"
            >
              {(availableRegions.length
                ? availableRegions
                : [{ id: "default", name: "Standard Municipal (Default)" }]
              ).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#E2ECE6] bg-white px-3.5 py-2 text-xs font-semibold text-[#17251E] hover:border-[#10B981]"
          >
            <Printer className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
            Print Guide
          </button>
        </div>
      </div>

      {/* Important Local Rules Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-[#D1FAE5]/45 p-4 text-xs text-[#14532D]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Municipal Recycling Rules Vary:</strong> Acceptance of specific resin codes
          (e.g., #3–#7 plastics), glass sorting by color, and contaminated paper depends on
          your local waste authority and material recovery facility. Always confirm local
          guidelines before disposal.
        </p>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter disposal guide by category">
        {["All", "Cardboard", "Glass", "Metal", "Paper", "Plastic", "Trash"].map((cat) => {
          const isSelected = activeFilter.toLowerCase() === cat.toLowerCase();
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                if (cat === "All") setSearchParams({});
                else setSearchParams({ category: cat });
              }}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isSelected
                  ? "border-[#14532D] bg-[#14532D] text-white"
                  : "border-[#E2ECE6] bg-white text-slate-700 hover:border-[#10B981]"
              }`}
            >
              {cat !== "All" && <CategoryIcon category={cat} className="h-3.5 w-3.5" />}
              {cat}
            </button>
          );
        })}
      </div>

      {loading && <DashboardSkeleton />}

      {!loading && error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {visibleGuides.map((guide) => (
            <article
              key={guide.category}
              style={{ borderTopColor: guide.bin_color || "#14532D", borderTopWidth: "4px" }}
              className="flex flex-col justify-between rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: guide.bin_color || "#14532D" }}
                    >
                      <CategoryIcon category={guide.category} className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#17251E]">{guide.category}</h2>
                      <p className="text-xs font-medium text-slate-500">
                        {guide.recommended_bin}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      guide.recyclable
                        ? "bg-[#D1FAE5] text-[#14532D]"
                        : "bg-slate-200 text-slate-800"
                    }`}
                  >
                    {guide.recyclable ? (
                      <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {guide.recyclable_label}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-600">{guide.description}</p>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Common Examples
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {guide.common_examples.map((ex, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-[#E2ECE6] bg-[#F8FAF9] px-2.5 py-1 text-xs text-slate-700"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Disposal Method
                  </h3>
                  <p className="mt-1 text-sm font-medium text-[#17251E]">
                    {guide.disposal_method}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Preparation Before Disposal
                  </h3>
                  <ul className="mt-1.5 space-y-1.5">
                    {guide.preparation_steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]"
                          aria-hidden="true"
                        />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-3.5 text-xs text-slate-600">
                <p className="font-semibold text-[#17251E]">
                  Environmental Impact of Improper Disposal
                </p>
                <p className="mt-1 leading-relaxed">{guide.environmental_impact}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
