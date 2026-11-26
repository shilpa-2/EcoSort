import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Camera,
  Cpu,
  Database,
  Eye,
  Recycle,
  ScanLine,
  Sparkles,
  Upload,
} from "lucide-react";
import { WasteIllustration } from "../components/WasteIllustration";
import { CategoryIcon } from "../components/CategoryBadge";
import { WASTE_CATEGORIES } from "../constants/categories";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../services/api";

export function LandingPage() {
  useDocumentTitle("Home — Smart Waste Classification");

  const [liveStats, setLiveStats] = useState({
    loading: true,
    totalClassified: 0,
    recyclableRate: 0,
    modelAvailable: false,
    dbBackend: "sqlite",
  });

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.getDashboard(), api.getHealth()]).then(([dashRes, healthRes]) => {
      if (!active) return;
      const dash = dashRes.status === "fulfilled" ? dashRes.value : null;
      const health = healthRes.status === "fulfilled" ? healthRes.value : null;
      setLiveStats({
        loading: false,
        totalClassified: dash?.total_classified ?? 0,
        recyclableRate: dash?.recyclable_rate ?? 0,
        modelAvailable: Boolean(health?.model_available),
        dbBackend: health?.database?.backend || "offline",
      });
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-14 pb-6">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-[#ECFDF5] via-white to-[#A7F3D0]/45 p-6 shadow-sm sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#10B981]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[#0D9488]/12 blur-3xl"
        />
        <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/70 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-[#14532D] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              Smart Image Recognition &amp; Waste Sorting
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#17251E] sm:text-4xl lg:text-[2.85rem] lg:leading-[1.1]">
              Make Waste Sorting{" "}
              <span className="bg-gradient-to-r from-[#14532D] via-[#059669] to-[#0D9488] bg-clip-text text-transparent">
                Smarter &amp; Cleaner
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              An intelligent waste classification platform that uses deep learning to
              identify waste materials and guide responsible disposal.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to="/classify"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-[#14532D] to-[#059669] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#0F3F22] hover:to-[#047857] hover:shadow-md"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                Classify Waste
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-6 py-3 text-sm font-semibold text-[#14532D] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#10B981] hover:bg-[#ECFDF5]"
              >
                <BarChart3 className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                Explore Dashboard
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Recycle className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                6 Waste Streams
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                Grad-CAM Explainability
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                Upload &amp; Live Camera
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <WasteIllustration />
          </div>
        </div>
      </section>

      {/* How the System Works & 3-Step Workflow */}
      <section
        id="how-it-works"
        className="scroll-mt-24 rounded-3xl border border-[#D8EAE0] bg-white p-6 shadow-xs sm:p-9"
      >
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D1FAE5]/70 px-3 py-1 text-xs font-semibold text-[#14532D]">
            How It Works
          </span>
          <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#17251E] sm:text-3xl">
            From Waste Photo to Smart Segregation in Seconds
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Uploaded or camera-captured waste images are validated and analyzed to
            identify the material category. Alongside class probabilities, visual
            attention highlights show which regions drove the decision while our
            recommendation engine guides proper disposal.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <article className="group rounded-2xl border border-emerald-200/80 border-t-4 border-t-[#10B981] bg-gradient-to-b from-[#ECFDF5]/60 to-white p-6 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#14532D] to-[#10B981] text-white shadow-xs">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-bold text-[#14532D]">
                Step 01
              </span>
            </div>
            <h3 className="mt-4 text-base font-bold text-[#17251E]">
              Upload an Image
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Drag and drop a JPG, PNG, or WEBP photo—or capture waste directly with your
              device camera.
            </p>
          </article>

          <article className="group rounded-2xl border border-teal-200/80 border-t-4 border-t-[#0D9488] bg-gradient-to-b from-teal-50/50 to-white p-6 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-xs">
                <Cpu className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-bold text-teal-900">
                Step 02
              </span>
            </div>
            <h3 className="mt-4 text-base font-bold text-[#17251E]">
              Smart Waste Identification
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              The classifier computes confidence across all six material classes and
              highlights key visual regions.
            </p>
          </article>

          <article className="group rounded-2xl border border-emerald-200/80 border-t-4 border-t-[#14532D] bg-gradient-to-b from-[#EDF7F1] to-white p-6 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#14532D] to-[#059669] text-white shadow-xs">
                <Recycle className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-bold text-[#14532D]">
                Step 03
              </span>
            </div>
            <h3 className="mt-4 text-base font-bold text-[#17251E]">
              Get Smart Disposal Guidance
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Receive the recommended bin, preparation checklist, environmental context,
              and analytics logging.
            </p>
          </article>
        </div>
      </section>

      {/* Six Waste Category Cards */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#17251E]">
              Supported Waste Categories
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Trained to distinguish six core municipal waste streams derived from the
              TrashNet benchmark.
            </p>
          </div>
          <Link
            to="/guide"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D] hover:underline"
          >
            View full disposal guide
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WASTE_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={`/guide?category=${encodeURIComponent(cat.name)}`}
              style={{ borderTopColor: cat.color, borderTopWidth: "3px" }}
              className="group rounded-2xl border border-[#D8EAE0] bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#10B981] hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${cat.bgLight} ${cat.textDark} ${cat.borderLight}`}
                >
                  <CategoryIcon category={cat.name} className="h-5 w-5" />
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    cat.recyclable
                      ? "bg-[#D1FAE5] text-[#14532D]"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {cat.recyclable ? "Recyclable Stream" : "Residual Waste"}
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-[#17251E] group-hover:text-[#14532D]">
                {cat.name}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{cat.shortDesc}</p>
              <p className="mt-3 text-xs font-medium text-slate-500">
                Target: {cat.binLabel}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Project Statistics: Real System Metrics vs. Architecture Specs */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#17251E]">
              Live System Telemetry (Database)
            </h2>
            <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
              Actual Runtime Data
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Queried directly from the active Flask API and persisted classification records.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Images Classified</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#14532D]">
                {liveStats.loading ? "—" : liveStats.totalClassified}
              </p>
            </div>
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Recyclable Share</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#14532D]">
                {liveStats.loading ? "—" : `${liveStats.recyclableRate}%`}
              </p>
            </div>
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Trained CNN Weights</p>
              <p className="mt-1 text-sm font-bold text-[#17251E]">
                {liveStats.modelAvailable ? "Configured & Ready" : "Awaiting Training"}
              </p>
            </div>
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Active Storage</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold uppercase text-[#17251E]">
                <Database className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                {liveStats.dbBackend}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#17251E]">
              Platform Architecture Specifications
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
              System Design Specs
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Structural model &amp; pipeline parameters (measured accuracy appears on the{" "}
            <Link to="/models" className="font-semibold text-[#14532D] underline">
              Model Comparison
            </Link>{" "}
            page once evaluated).
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Waste Classes</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#17251E]">6</p>
            </div>
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Input Resolution</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#17251E]">224²</p>
            </div>
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">CNN Backbones</p>
              <p className="mt-1 text-sm font-bold text-[#17251E]">
                Custom CNN &amp; MobileNetV2
              </p>
            </div>
            <div className="rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] p-4">
              <p className="text-xs font-medium text-slate-500">Explainability &amp; Input</p>
              <p className="mt-1 inline-flex items-center gap-2 text-sm font-bold text-[#17251E]">
                <Eye className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                Grad-CAM +
                <Camera className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                Live Cam
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
