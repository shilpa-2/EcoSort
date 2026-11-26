import React from "react";

export function SkeletonCard({ className = "" }) {
  return (
    <div
      className={`animate-pulse rounded-xl border border-[#E2ECE6] bg-white p-5 ${className}`}
      aria-hidden="true"
    >
      <div className="h-3.5 w-24 rounded bg-slate-200" />
      <div className="mt-3 h-7 w-20 rounded bg-slate-200" />
      <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading dashboard analytics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-xl border border-[#E2ECE6] bg-white p-5">
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="mt-6 h-56 rounded-lg bg-slate-100" />
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-[#E2ECE6] bg-white p-5">
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="mt-6 h-56 rounded-lg bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex animate-pulse items-center gap-4 rounded-xl border border-[#E2ECE6] bg-white p-4"
        >
          <div className="h-14 w-14 shrink-0 rounded-lg bg-slate-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-36 rounded bg-slate-200" />
            <div className="h-3 w-56 rounded bg-slate-100" />
          </div>
          <div className="h-8 w-20 rounded-lg bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
