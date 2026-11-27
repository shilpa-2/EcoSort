import React, { useEffect, useState } from "react";
import {
  Clock,
  Cpu,
  Download,
  FileCode2,
  GitCompare,
  HardDrive,
  RefreshCw,
  Terminal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DashboardSkeleton } from "../components/LoadingSkeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api, resolveApiUrl } from "../services/api";

export function ModelComparisonPage() {
  useDocumentTitle("Model Comparison & Evaluation");

  const [evalData, setEvalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeModelTab, setActiveModelTab] = useState("");

  const fetchEvaluation = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getEvaluation();
      setEvalData(res);
      const keys = Object.keys(res.models || {});
      if (keys.length > 0 && !keys.includes(activeModelTab)) {
        setActiveModelTab(keys[0]);
      }
    } catch (err) {
      setError(err.message || "Failed to load model evaluation results.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvaluation();
  }, []);

  const modelKeys = Object.keys(evalData?.models || {});
  const comparisonMetricsData =
    modelKeys.length > 0
      ? ["Accuracy", "Precision", "Recall", "F1-Score"].map((metric) => {
          const row = { metric };
          for (const key of modelKeys) {
            const m = evalData.models[key];
            if (metric === "Accuracy") row[m.model_name] = +(m.accuracy * 100).toFixed(2);
            if (metric === "Precision") row[m.model_name] = +(m.precision_macro * 100).toFixed(2);
            if (metric === "Recall") row[m.model_name] = +(m.recall_macro * 100).toFixed(2);
            if (metric === "F1-Score") row[m.model_name] = +(m.f1_macro * 100).toFixed(2);
          }
          return row;
        })
      : [];

  const selectedMetrics = activeModelTab ? evalData?.models?.[activeModelTab] : null;
  const selectedPlots = activeModelTab ? evalData?.plots?.[activeModelTab] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17251E] sm:text-3xl">
            Model Evaluation &amp; Comparison
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Empirical research benchmark comparing Custom CNN vs. MobileNetV2 Transfer
            Learning on the identical held-out TrashNet test split.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {evalData?.available && (
            <a
              href={api.getEvaluationExportUrl()}
              download="ecosort_model_comparison.csv"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E2ECE6] bg-white px-3.5 py-2 text-xs font-semibold text-[#14532D] hover:border-[#10B981]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Comparison CSV
            </a>
          )}
          <button
            type="button"
            onClick={fetchEvaluation}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E2ECE6] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Reload Results
          </button>
        </div>
      </div>

      {loading && <DashboardSkeleton />}

      {!loading && error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && !error && evalData && !evalData.available && (
        <div className="rounded-2xl border border-[#E2ECE6] bg-white p-6 shadow-2xs sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#14532D]">
              <GitCompare className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#17251E]">
                No Measured Evaluation Results Recorded Yet
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
                To ensure accurate evaluation, EcoSort never fabricates
                accuracy scores, confusion matrices, or training curves. Run the training
                and evaluation pipeline on the TrashNet dataset to generate real benchmark
                results in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">results/evaluation_summary.json</code>:
              </p>

              <div className="space-y-2 rounded-xl bg-slate-900 p-4 font-mono text-xs text-emerald-300">
                <div className="flex items-center gap-2 text-slate-400">
                  <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span># 1. Download &amp; split TrashNet dataset</span>
                </div>
                <p>python -m ml.dataset.download_trashnet</p>
                <p>python -m ml.preprocessing.preprocess</p>
                <div className="pt-2 text-slate-400">
                  <span># 2. Train Custom CNN &amp; MobileNetV2</span>
                </div>
                <p>python -m ml.training.train_cnn --epochs 40</p>
                <p>python -m ml.training.train_mobilenetv2 --warmup-epochs 12 --fine-tune-epochs 20</p>
                <div className="pt-2 text-slate-400">
                  <span># 3. Evaluate both models on the identical test split</span>
                </div>
                <p>python -m ml.evaluation.evaluate_models</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && evalData?.available && (
        <>
          {/* Summary Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2ECE6] bg-white px-5 py-3 text-xs text-slate-600">
            <span>
              Dataset: <strong className="text-[#17251E]">{evalData.dataset_source}</strong> ·
              Models evaluated: <strong className="text-[#17251E]">{modelKeys.length}</strong>
            </span>
            <span>
              Evaluated at:{" "}
              <strong className="text-[#17251E]">
                {evalData.evaluated_at
                  ? new Date(evalData.evaluated_at).toLocaleString()
                  : "—"}
              </strong>
            </span>
          </div>

          {/* Side-by-Side Comparison Cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {modelKeys.map((key) => {
              const m = evalData.models[key];
              return (
                <article
                  key={key}
                  className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-[#17251E]">{m.model_name}</h2>
                      <p className="text-xs text-slate-500">
                        Test Samples: {m.test_samples} · File: {m.model_file}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#D1FAE5] px-3 py-1 font-mono text-sm font-bold text-[#14532D]">
                      {(m.accuracy * 100).toFixed(2)}% Acc
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl bg-[#F8FAF9] p-3">
                      <p className="text-[11px] text-slate-500">Precision</p>
                      <p className="mt-0.5 font-mono text-base font-bold text-[#17251E]">
                        {(m.precision_macro * 100).toFixed(2)}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F8FAF9] p-3">
                      <p className="text-[11px] text-slate-500">Recall</p>
                      <p className="mt-0.5 font-mono text-base font-bold text-[#17251E]">
                        {(m.recall_macro * 100).toFixed(2)}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F8FAF9] p-3">
                      <p className="text-[11px] text-slate-500">Macro F1</p>
                      <p className="mt-0.5 font-mono text-base font-bold text-[#17251E]">
                        {(m.f1_macro * 100).toFixed(2)}%
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-4">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                      <span>
                        Train:{" "}
                        <strong>
                          {m.training_time_sec !== null ? `${m.training_time_sec}s` : "N/A"}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                      <span>
                        Infer: <strong>{m.avg_inference_time_ms} ms</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <HardDrive className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                      <span>
                        Size: <strong>{m.model_size_mb} MB</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileCode2 className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                      <span>
                        Params: <strong>{(m.total_parameters / 1e6).toFixed(2)}M</strong>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Comparison Bar Chart */}
          <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-[#17251E]">
              Macro Performance Comparison (%)
            </h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonMetricsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2ECE6" vertical={false} />
                  <XAxis dataKey="metric" />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Legend />
                  {modelKeys.map((key, idx) => {
                    const palette = ["#14532D", "#10B981", "#0D9488"];
                    return (
                      <Bar
                        key={key}
                        dataKey={evalData.models[key].model_name}
                        fill={palette[idx % palette.length]}
                        radius={[6, 6, 0, 0]}
                        barSize={30}
                      />
                    );
                  })}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Per-Model Detailed Inspector */}
          <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2ECE6] pb-4">
              <h2 className="text-base font-bold text-[#17251E]">
                Detailed Classification Report &amp; Learning Curves
              </h2>
              <div className="inline-flex rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-1">
                {modelKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveModelTab(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      activeModelTab === key
                        ? "bg-white text-[#14532D] shadow-2xs"
                        : "text-slate-600 hover:text-[#17251E]"
                    }`}
                  >
                    {evalData.models[key].model_name}
                  </button>
                ))}
              </div>
            </div>

            {selectedMetrics && (
              <div className="space-y-6">
                {/* Per-Class Report Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="visually-hidden">
                      Per-class precision, recall, F1-score, and support
                    </caption>
                    <thead className="border-b border-[#E2ECE6] text-xs uppercase text-slate-500">
                      <tr>
                        <th scope="col" className="pb-2.5 pr-4">Class</th>
                        <th scope="col" className="pb-2.5 pr-4">Precision</th>
                        <th scope="col" className="pb-2.5 pr-4">Recall</th>
                        <th scope="col" className="pb-2.5 pr-4">F1-Score</th>
                        <th scope="col" className="pb-2.5">Support</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedMetrics.per_class_metrics.map((row) => (
                        <tr key={row.category}>
                          <th scope="row" className="py-2.5 pr-4 font-semibold text-[#17251E]">
                            {row.category}
                          </th>
                          <td className="py-2.5 pr-4 font-mono tabular-nums">
                            {(row.precision * 100).toFixed(2)}%
                          </td>
                          <td className="py-2.5 pr-4 font-mono tabular-nums">
                            {(row.recall * 100).toFixed(2)}%
                          </td>
                          <td className="py-2.5 pr-4 font-mono tabular-nums">
                            {(row.f1_score * 100).toFixed(2)}%
                          </td>
                          <td className="py-2.5 font-mono tabular-nums text-slate-600">
                            {row.support}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Training Curves (Interactive Recharts if history available) */}
                {selectedMetrics.training_curves?.length > 0 && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="rounded-xl border border-[#E2ECE6] p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Training vs. Validation Accuracy
                      </h3>
                      <div className="mt-3 h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={selectedMetrics.training_curves}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2ECE6" />
                            <XAxis dataKey="epoch" />
                            <YAxis domain={[0, 1]} />
                            <Tooltip />
                            <Legend />
                            <Line type="monotone" dataKey="accuracy" name="Train Acc" stroke="#14532D" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="val_accuracy" name="Val Acc" stroke="#10B981" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E2ECE6] p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Training vs. Validation Loss
                      </h3>
                      <div className="mt-3 h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={selectedMetrics.training_curves}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2ECE6" />
                            <XAxis dataKey="epoch" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            <Line type="monotone" dataKey="loss" name="Train Loss" stroke="#14532D" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="val_loss" name="Val Loss" stroke="#EF4444" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                )}

                {/* Confusion Matrix Plot */}
                {selectedPlots?.confusion_matrix_url && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <figure className="overflow-hidden rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-3">
                      <img
                        src={resolveApiUrl(selectedPlots.confusion_matrix_url)}
                        alt={`Confusion matrix heatmap for ${selectedMetrics.model_name}`}
                        className="w-full rounded-lg bg-white object-contain"
                      />
                      <figcaption className="mt-2 text-center text-xs font-medium text-slate-600">
                        Generated Confusion Matrix Heatmap ({selectedMetrics.model_name})
                      </figcaption>
                    </figure>

                    {selectedPlots.training_curves_url && (
                      <figure className="overflow-hidden rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-3">
                        <img
                          src={resolveApiUrl(selectedPlots.training_curves_url)}
                          alt={`Training and validation curves for ${selectedMetrics.model_name}`}
                          className="w-full rounded-lg bg-white object-contain"
                        />
                        <figcaption className="mt-2 text-center text-xs font-medium text-slate-600">
                          Generated Training &amp; Validation Curves ({selectedMetrics.model_name})
                        </figcaption>
                      </figure>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
