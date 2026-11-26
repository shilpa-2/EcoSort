import React, { useEffect, useId, useRef } from "react";
import { X, Recycle, Trash2, Clock, Cpu, CheckCircle2 } from "lucide-react";
import { CategoryBadge } from "./CategoryBadge";

export function DetailDialog({ record, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (record && !dialog.open) {
      dialog.showModal();
    } else if (!record && dialog.open) {
      dialog.close();
    }
  }, [record]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose?.();
    };

    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (!("closedBy" in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onClose]);

  const sortedScores = record?.all_scores
    ? [...record.all_scores].sort((a, b) => b.confidence - a.confidence)
    : [];

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className="w-full max-w-2xl"
    >
      {record && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#E2ECE6] pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 id={titleId} className="text-lg font-bold text-[#17251E]">
                  Classification Details
                </h1>
                <CategoryBadge category={record.predicted_category} />
                {record.simulated && (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    Simulated Demo
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                File: {record.filename} · ID: {record.id.slice(0, 8)}
              </p>
            </div>
            <form method="dialog">
              <button
                type="submit"
                autoFocus
                aria-label="Close details dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-5">
            <div className="sm:col-span-2">
              {record.thumbnail_data_url ? (
                <img
                  src={record.thumbnail_data_url}
                  alt={`Classified item: ${record.predicted_category}`}
                  className="aspect-square w-full rounded-xl border border-[#E2ECE6] object-cover"
                />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-[#E2ECE6] bg-slate-50 text-xs text-slate-400">
                  No preview available
                </div>
              )}

              <div className="mt-3 space-y-2 rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-3 text-xs text-slate-600">
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                    Model
                  </span>
                  <span className="text-right font-semibold text-[#17251E]">{record.model_name}</span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                    Recorded
                  </span>
                  <span className="text-right font-medium">
                    {new Date(record.created_at).toLocaleString()}
                  </span>
                </div>
                {record.inference_time_ms !== null && record.inference_time_ms !== undefined && (
                  <div className="flex items-center justify-between">
                    <span>Inference Latency</span>
                    <span className="font-mono font-semibold">{record.inference_time_ms} ms</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4 sm:col-span-3">
              <div className="flex items-center justify-between rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Prediction Confidence
                  </p>
                  <p className="mt-0.5 text-2xl font-bold tabular-nums text-[#14532D]">
                    {Number(record.confidence).toFixed(2)}%
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    record.recyclable
                      ? "bg-[#D1FAE5] text-[#14532D]"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {record.recyclable ? (
                    <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {record.recyclable ? "Generally Recyclable" : "Residual Waste"}
                </span>
              </div>

              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Disposal Guidance
                </h2>
                <p className="mt-1 text-sm font-semibold text-[#17251E]">
                  {record.recommended_bin}
                </p>
                <p className="mt-0.5 text-sm text-slate-600">{record.disposal_method}</p>
                {record.preparation_steps?.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {record.preparation_steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]"
                          aria-hidden="true"
                        />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {sortedScores.length > 0 && (
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Class Confidence Breakdown
                  </h2>
                  <div className="mt-2 space-y-1.5">
                    {sortedScores.map((item) => (
                      <div key={item.category} className="flex items-center gap-2 text-xs">
                        <span className="w-20 font-medium text-slate-700">{item.category}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#10B981]"
                            style={{ width: `${Math.min(100, item.confidence)}%` }}
                          />
                        </div>
                        <span className="w-12 text-right font-mono tabular-nums text-slate-600">
                          {Number(item.confidence).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
