import React from "react";

export function EcoLogo({ compact = false, darkBg = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${
          darkBg
            ? "bg-white/15 text-white ring-1 ring-white/25"
            : "bg-gradient-to-br from-[#14532D] to-[#059669] text-white ring-1 ring-emerald-900/10"
        }`}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3C7.5 3 4 6.5 4 11C4 14.5 6.2 17.5 9.3 18.6"
            stroke="#D1FAE5"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M20 12C20 16.5 16.5 20 12 20C10.5 20 9.1 19.6 7.9 18.9"
            stroke="#34D399"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M14.5 6.5C17.5 6.5 19.5 8.8 19.5 11.5C16.5 11.5 14.5 9.8 14.5 6.5Z"
            fill="#34D399"
          />
          <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span
            className={`block text-base font-bold tracking-tight ${
              darkBg ? "text-white" : "text-[#17251E]"
            }`}
          >
            Eco
            <span className={darkBg ? "text-[#6EE7B7]" : "text-[#059669]"}>Sort</span>
          </span>
          <span
            className={`block text-[11px] font-medium ${
              darkBg ? "text-emerald-100/80" : "text-slate-500"
            }`}
          >
            Smart Waste Classification
          </span>
        </div>
      )}
    </div>
  );
}
