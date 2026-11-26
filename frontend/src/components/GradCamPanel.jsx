import React, { useId, useState } from "react";
import { Eye, Info, Layers, Sparkles } from "lucide-react";

export function GradCamPanel({ gradcam, onAlphaChange, loadingAlpha = false }) {
  const [viewMode, setViewMode] = useState("all"); // "all" | "overlay"
  const [alpha, setAlpha] = useState(0.45);
  const sliderId = useId();

  if (!gradcam) return null;

  return (
    <section
      aria-labelledby="gradcam-heading"
      className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#14532D]">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Visual Explanation (Grad-CAM)
          </div>
          <h2 id="gradcam-heading" className="mt-2 text-lg font-bold text-[#17251E]">
            Visual Attention &amp; Saliency Map
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            The highlighted regions indicate the image areas that contributed most to the
            model&apos;s prediction.
          </p>
        </div>

        {gradcam.available && (
          <div className="inline-flex rounded-lg border border-[#E2ECE6] bg-[#F8FAF9] p-1">
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "all"
                  ? "bg-white text-[#14532D] shadow-xs"
                  : "text-slate-600 hover:text-[#17251E]"
              }`}
            >
              3-Panel Comparison
            </button>
            <button
              type="button"
              onClick={() => setViewMode("overlay")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "overlay"
                  ? "bg-white text-[#14532D] shadow-xs"
                  : "text-slate-600 hover:text-[#17251E]"
              }`}
            >
              Interactive Overlay
            </button>
          </div>
        )}
      </div>

      {!gradcam.available ? (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Grad-CAM Visualization Unavailable</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              {gradcam.reason ||
                "Grad-CAM could not be generated for the current prediction mode."}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {viewMode === "all" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <figure className="overflow-hidden rounded-xl border border-[#E2ECE6] bg-[#F8FAF9]">
                <img
                  src={gradcam.original_image}
                  alt="Preprocessed 224 by 224 input image"
                  className="aspect-square w-full object-cover"
                />
                <figcaption className="border-t border-[#E2ECE6] bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                  1. Original Input (224×224)
                </figcaption>
              </figure>

              <figure className="overflow-hidden rounded-xl border border-[#E2ECE6] bg-[#F8FAF9]">
                <img
                  src={gradcam.heatmap_image}
                  alt={`Grad-CAM heatmap highlighting ${gradcam.target_class} activation regions`}
                  className="aspect-square w-full object-cover"
                />
                <figcaption className="border-t border-[#E2ECE6] bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                  2. Grad-CAM Heatmap
                </figcaption>
              </figure>

              <figure className="overflow-hidden rounded-xl border border-[#E2ECE6] bg-[#F8FAF9]">
                <img
                  src={gradcam.overlay_image}
                  alt={`Grad-CAM heatmap overlaid onto ${gradcam.target_class} input`}
                  className="aspect-square w-full object-cover"
                />
                <figcaption className="border-t border-[#E2ECE6] bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                  3. Blended Overlay
                </figcaption>
              </figure>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
              <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-xl border border-[#E2ECE6] bg-[#F8FAF9]">
                <img
                  src={gradcam.original_image}
                  alt="Original waste image"
                  className="h-full w-full object-cover"
                />
                <img
                  src={gradcam.heatmap_image}
                  alt="Grad-CAM attention overlay"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  style={{ opacity: alpha }}
                />
              </div>

              <div className="space-y-4 rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-4">
                <div>
                  <label
                    htmlFor={sliderId}
                    className="flex items-center justify-between text-xs font-semibold text-[#17251E]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                      Heatmap Overlay Intensity
                    </span>
                    <span className="font-mono tabular-nums text-[#14532D]">
                      {Math.round(alpha * 100)}%
                    </span>
                  </label>
                  <input
                    id={sliderId}
                    type="range"
                    min="0.1"
                    max="0.9"
                    step="0.05"
                    value={alpha}
                    onChange={(e) => setAlpha(parseFloat(e.target.value))}
                    className="mt-2 w-full accent-[#14532D]"
                  />
                </div>

                {onAlphaChange && (
                  <button
                    type="button"
                    disabled={loadingAlpha}
                    onClick={() => onAlphaChange(alpha)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    {loadingAlpha ? "Regenerating..." : "Apply Opacity via Backend"}
                  </button>
                )}

                <div className="space-y-1 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold text-[#17251E]">Target Layer:</span>{" "}
                    <code className="rounded bg-white px-1.5 py-0.5 text-[11px]">
                      {gradcam.target_layer}
                    </code>
                  </p>
                  <p>
                    <span className="font-semibold text-[#17251E]">Explained Class:</span>{" "}
                    {gradcam.target_class}
                  </p>
                  <p className="pt-1 text-[11px] text-slate-500">
                    Warmer colors (red/yellow) correspond to stronger positive gradient
                    importance; cool colors (blue) denote low spatial contribution.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FAF9] px-3.5 py-2 text-xs text-slate-600">
            <span>
              Conv layer inspected:{" "}
              <code className="font-mono font-semibold text-[#14532D]">
                {gradcam.target_layer}
              </code>
            </span>
            <span>Class gradient target: {gradcam.target_class}</span>
          </div>
        </div>
      )}
    </section>
  );
}
