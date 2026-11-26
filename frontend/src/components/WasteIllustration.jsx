import React from "react";

export function WasteIllustration() {
  return (
    <div className="relative rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-sm">
      <svg
        viewBox="0 0 460 320"
        className="w-full h-auto"
        role="img"
        aria-label="Illustration of EcoSort camera scanning waste items into recycling and residual bins"
      >
        <rect x="0" y="0" width="460" height="320" rx="16" fill="#F8FAF9" />
        {/* Subtle grid backdrop */}
        <path
          d="M40 50H420M40 110H420M40 170H420M40 230H420M100 30V260M190 30V260M280 30V260M370 30V260"
          stroke="#E6EFEA"
          strokeWidth="1"
        />

        {/* AI Scanner Frame */}
        <rect
          x="130"
          y="36"
          width="200"
          height="112"
          rx="14"
          fill="#FFFFFF"
          stroke="#10B981"
          strokeWidth="2"
        />
        {/* Corner Reticles */}
        <path d="M146 58V48H156" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M314 58V48H304" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M146 126V136H156" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M314 126V136H304" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />

        {/* Plastic bottle inside scanner */}
        <rect x="217" y="55" width="26" height="8" rx="2" fill="#14532D" />
        <path
          d="M212 72C212 67 217 63 222 63H238C243 63 248 67 248 72V120C248 125 244 129 239 129H221C216 129 212 125 212 120V72Z"
          fill="#D1FAE5"
          stroke="#10B981"
          strokeWidth="2"
        />
        <rect x="213" y="88" width="34" height="18" fill="#10B981" fillOpacity="0.25" />

        {/* Scanner Tag */}
        <rect x="246" y="54" width="78" height="22" rx="11" fill="#14532D" />
        <text
          x="285"
          y="68.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="9.5"
          fontWeight="700"
          fontFamily="Inter, sans-serif"
        >
          Waste Image
        </text>

        {/* Flow Arrows */}
        <path
          d="M175 148C175 170 96 168 96 190"
          stroke="#10B981"
          strokeWidth="2"
          strokeDasharray="4 4"
          fill="none"
        />
        <path d="M230 148V190" stroke="#14532D" strokeWidth="2.5" fill="none" />
        <path
          d="M285 148C285 170 364 168 364 190"
          stroke="#64748B"
          strokeWidth="2"
          strokeDasharray="4 4"
          fill="none"
        />

        {/* Bin 1: Paper & Cardboard */}
        <g transform="translate(46, 194)">
          <rect x="0" y="10" width="100" height="86" rx="10" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2" />
          <rect x="-4" y="0" width="108" height="14" rx="5" fill="#2563EB" />
          <text x="50" y="48" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">
            Paper
          </text>
          <text x="50" y="66" textAnchor="middle" fill="#3B82F6" fontSize="10" fontWeight="500">
            &amp; Cardboard
          </text>
        </g>

        {/* Bin 2: Plastic, Glass, Metal */}
        <g transform="translate(180, 194)">
          <rect x="0" y="10" width="100" height="86" rx="10" fill="#ECFDF5" stroke="#10B981" strokeWidth="2" />
          <rect x="-4" y="0" width="108" height="14" rx="5" fill="#14532D" />
          <text x="50" y="48" textAnchor="middle" fill="#14532D" fontSize="12" fontWeight="700">
            Recyclables
          </text>
          <text x="50" y="66" textAnchor="middle" fill="#059669" fontSize="10" fontWeight="500">
            Plastic · Glass · Metal
          </text>
        </g>

        {/* Bin 3: Residual Trash */}
        <g transform="translate(314, 194)">
          <rect x="0" y="10" width="100" height="86" rx="10" fill="#F1F5F9" stroke="#64748B" strokeWidth="2" />
          <rect x="-4" y="0" width="108" height="14" rx="5" fill="#475569" />
          <text x="50" y="48" textAnchor="middle" fill="#334155" fontSize="12" fontWeight="700">
            Residual
          </text>
          <text x="50" y="66" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="500">
            General Trash
          </text>
        </g>
      </svg>
    </div>
  );
}
