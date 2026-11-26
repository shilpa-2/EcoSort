import React from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Camera,
  CheckCircle2,
  ExternalLink,
  Leaf,
  Mail,
  MapPin,
  Phone,
  Recycle,
  ScanLine,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function AboutPage() {
  useDocumentTitle("About");

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-[#ECFDF5] via-white to-[#A7F3D0]/45 p-6 shadow-xs sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#14532D]">
          <Leaf className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
          Smart Waste Classification Platform
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#17251E] sm:text-3xl">
          About EcoSort — Smart Waste Classification &amp; Segregation
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          EcoSort is a public-facing smart waste classification platform designed to make
          everyday waste sorting simple, accurate, and accessible. By combining instant
          image recognition with clear disposal guidance, the website helps households,
          students, and communities sort waste responsibly at the source.
        </p>
      </section>

      {/* Why It Was Developed & How It Works for Citizens */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2.5 text-[#14532D]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#14532D]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#17251E]">Why EcoSort Was Developed</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Many people want to recycle and dispose of waste responsibly, but everyday
            packaging materials can be confusing. Mixing food-soiled items, plastics,
            glass, and paper in the wrong bin contaminates recyclable batches and sends
            recoverable materials to landfills. EcoSort was created to remove guesswork
            at the point of disposal.
          </p>
        </section>

        <section className="rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-2.5 text-[#14532D]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#14532D]">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#17251E]">How Users Identify Waste</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Users can upload a photo of any waste item—or capture one directly using their
            device camera—on the{" "}
            <Link to="/classify" className="font-semibold text-[#14532D] underline">
              Classify Waste
            </Link>{" "}
            page. Within seconds, the platform identifies the material category
            (Cardboard, Glass, Metal, Paper, Plastic, or Trash), shows confidence
            levels, and recommends the right bin and preparation steps.
          </p>
        </section>
      </div>

      {/* Importance of Separating Waste Streams */}
      <section className="rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-2xs space-y-5">
        <div className="flex items-center gap-2.5">
          <Recycle className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#17251E]">
            Understanding Waste Segregation
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-slate-600">
          Effective waste management starts with separating waste into distinct streams so
          each material can be safely processed, composted, or recycled.
        </p>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <article className="rounded-xl border border-emerald-200 border-t-4 border-t-[#10B981] bg-[#F4FAF6] p-5">
            <h3 className="text-sm font-bold text-[#14532D]">
              Biodegradable &amp; Organic Waste
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Kitchen scraps, garden trimmings, and organic matter can decompose naturally
              into nutrient-rich compost when kept separate from plastics and metals,
              reducing harmful landfill methane emissions.
            </p>
          </article>

          <article className="rounded-xl border border-teal-200 border-t-4 border-t-[#0D9488] bg-[#F4FAF6] p-5">
            <h3 className="text-sm font-bold text-[#14532D]">
              Recyclable Materials
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Clean cardboard, paper, glass bottles, metal cans, and accepted rigid
              plastics can be recovered and reprocessed into new products—saving energy,
              water, and raw natural resources.
            </p>
          </article>

          <article className="rounded-xl border border-slate-200 border-t-4 border-t-[#475569] bg-[#F4FAF6] p-5">
            <div className="flex items-center gap-1.5">
              <Trash2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#17251E]">
                Non-Recyclable &amp; Residual Waste
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Multi-layer wrappers, heavily contaminated packaging, and composite items
              cannot enter standard recycling streams. Keeping them separate protects
              clean recyclables from contamination.
            </p>
          </article>
        </div>
      </section>

      {/* Cleaner Environment & Quick Actions */}
      <section className="rounded-2xl border border-[#D8EAE0] bg-white p-6 shadow-2xs">
        <h2 className="text-lg font-bold text-[#17251E]">
          How Proper Segregation Creates a Cleaner Environment
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-2.5 text-sm text-slate-600 sm:grid-cols-2">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>Reduces overflow in municipal landfills and minimizes soil and water pollution.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>Improves recovery quality so paper, glass, metal, and plastics can be recycled efficiently.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>Protects sanitation workers by encouraging safe, clean, and sorted waste handling.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>Builds lasting eco-friendly habits across homes, campuses, and neighborhoods.</span>
          </li>
        </ul>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/classify"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#14532D] to-[#059669] px-4 py-2.5 text-xs font-semibold text-white hover:from-[#0F3F22] hover:to-[#047857]"
          >
            <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
            Classify Waste Now
          </Link>
          <Link
            to="/guide"
            className="inline-flex items-center gap-2 rounded-xl border border-[#D8EAE0] bg-[#F4FAF6] px-4 py-2.5 text-xs font-semibold text-[#14532D] hover:border-[#10B981]"
          >
            Explore Disposal Guide
          </Link>
        </div>
      </section>

      {/* Bengaluru Municipal Waste Management Contact Card */}
      <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#ECFDF5] to-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#14532D]">
              <Building2 className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              Municipal Waste Management Contact
            </div>
            <h2 className="text-xl font-bold text-[#17251E]">
              Bruhat Bengaluru Mahanagara Palike (BBMP)
            </h2>
            <p className="max-w-2xl text-sm text-slate-600">
              Municipal solid waste management and waste-related public services for
              citizens in Bengaluru.
            </p>

            <div className="grid grid-cols-1 gap-3 pt-1 text-sm text-slate-700 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#D8EAE0] bg-white p-3.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Location</p>
                  <p className="font-medium text-[#17251E]">Bengaluru, Karnataka, India</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#D8EAE0] bg-white p-3.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Official Helplines
                  </p>
                  <p className="font-medium text-[#17251E]">
                    1533 / 080-22660000
                  </p>
                  <p className="text-xs text-slate-500">SWM WhatsApp: +91 94481 97197</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#D8EAE0] bg-white p-3.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Official Email
                  </p>
                  <p className="font-medium text-[#17251E]">comm@bbmp.gov.in</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#D8EAE0] bg-white p-3.5">
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Official Website
                  </p>
                  <a
                    href="https://bbmp.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#14532D] hover:underline"
                  >
                    https://bbmp.gov.in/
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
