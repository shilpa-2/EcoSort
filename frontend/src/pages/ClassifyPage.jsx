import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  FlaskConical,
  ImagePlus,
  Layers,
  Loader2,
  MapPin,
  Recycle,
  RefreshCw,
  ScanLine,
  Sparkles,
  Terminal,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CameraCaptureModal } from "../components/CameraCaptureModal";
import { CategoryBadge } from "../components/CategoryBadge";
import { GradCamPanel } from "../components/GradCamPanel";
import { useToast } from "../components/ToastProvider";
import { CATEGORY_MAP } from "../constants/categories";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../services/api";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_EXTS = new Set(["jpg", "jpeg", "png", "webp"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_BATCH_FILES = 10;

function validateImageFile(file) {
  const ext = file.name?.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_TYPES.has(file.type) && !ALLOWED_EXTS.has(ext)) {
    return "Unsupported format. Please upload a JPG, JPEG, PNG, or WEBP image.";
  }
  if (file.size > MAX_SIZE_BYTES) {
    return "Image exceeds the 10 MB file size limit.";
  }
  return null;
}

export function ClassifyPage() {
  useDocumentTitle("Classify Waste");
  const { addToast } = useToast();

  const fileInputRef = useRef(null);
  const batchInputRef = useRef(null);
  const modelSelectId = useId();
  const regionSelectId = useId();
  const thresholdSliderId = useId();
  const simCheckboxId = useId();

  const [mode, setMode] = useState("single"); // "single" | "batch"

  // Single-image state
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Batch state
  const [batchFiles, setBatchFiles] = useState([]);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [batchResults, setBatchResults] = useState([]);

  // Shared ML & regional rule state
  const [modelInfo, setModelInfo] = useState(null);
  const [loadingModels, setLoadingModels] = useState(true);
  const [selectedModel, setSelectedModel] = useState("mobilenetv2");
  const [selectedRegion, setSelectedRegion] = useState("default");
  const [confidenceThreshold, setConfidenceThreshold] = useState(60);
  const [regions, setRegions] = useState([
    { id: "default", name: "Standard Municipal (Default)" },
    { id: "strict_single_stream", name: "Strict Single-Stream (Zero Wish-Cycling)" },
    { id: "eu_deposit_return", name: "Deposit-Return & Source-Separated (EU Style)" },
  ]);
  const [simulateMode, setSimulateMode] = useState(false);

  const [classifying, setClassifying] = useState(false);
  const [updatingAlpha, setUpdatingAlpha] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);

  const fetchModelInfo = useCallback(async () => {
    setLoadingModels(true);
    try {
      const [info, guideInfo] = await Promise.all([
        api.getModelInfo(),
        api.getDisposalGuide().catch(() => null),
      ]);
      setModelInfo(info);
      if (info.active_default_model) {
        setSelectedModel(info.active_default_model);
      }
      if (guideInfo?.available_regions?.length) {
        setRegions(guideInfo.available_regions);
      }
    } catch (err) {
      setErrorMsg(
        err.message || "Could not connect to Flask backend. Ensure the API server is running."
      );
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    fetchModelInfo();
  }, [fetchModelInfo]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const acceptFile = useCallback(
    (file) => {
      setErrorMsg("");
      if (!file) return;

      const validationErr = validateImageFile(file);
      if (validationErr) {
        setErrorMsg(validationErr);
        addToast({ type: "error", title: "Invalid File", message: validationErr });
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const nextUrl = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(nextUrl);
      setResult(null);
    },
    [addToast, previewUrl]
  );

  const acceptBatchFiles = (fileList) => {
    setErrorMsg("");
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const accepted = [];
    const rejected = [];
    for (const f of incoming.slice(0, MAX_BATCH_FILES)) {
      const err = validateImageFile(f);
      if (err) rejected.push(`${f.name}: ${err}`);
      else accepted.push(f);
    }

    if (incoming.length > MAX_BATCH_FILES) {
      addToast({
        type: "info",
        title: "Batch Limit Applied",
        message: `Selected the first ${MAX_BATCH_FILES} images.`,
      });
    }
    if (rejected.length > 0) {
      addToast({
        type: "error",
        title: "Some Files Skipped",
        message: rejected[0],
      });
    }
    setBatchFiles(accepted);
    setBatchResults([]);
  };

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl("");
    setResult(null);
    setErrorMsg("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (mode === "batch") {
      acceptBatchFiles(e.dataTransfer?.files);
      return;
    }
    const file = e.dataTransfer?.files?.[0];
    if (file) acceptFile(file);
  };

  const handleClassify = async () => {
    if (!selectedFile) {
      setErrorMsg("Please upload or capture an image before classifying.");
      return;
    }

    setClassifying(true);
    setErrorMsg("");

    try {
      const data = await api.classifyImage({
        file: selectedFile,
        modelId: selectedModel,
        simulate: simulateMode,
        includeGradcam: true,
        region: selectedRegion,
        confidenceThreshold,
      });
      setResult(data);
      addToast({
        type: "success",
        title: data.prediction.simulated
          ? "Simulated Demo Preview Complete"
          : "Classification Complete",
        message: `Identified as ${data.prediction.predicted_category} (${data.prediction.confidence}% confidence).`,
      });
    } catch (err) {
      setErrorMsg(err.message || "Classification failed.");
      addToast({
        type: "error",
        title:
          err.code === "MODEL_NOT_CONFIGURED"
            ? "Trained Model Not Configured"
            : "Classification Error",
        message: err.message,
      });
    } finally {
      setClassifying(false);
    }
  };

  const handleBatchClassify = async () => {
    if (batchFiles.length === 0) return;
    setBatchRunning(true);
    setErrorMsg("");
    setBatchResults([]);
    setBatchProgress({ done: 0, total: batchFiles.length });

    const collected = [];
    for (let i = 0; i < batchFiles.length; i += 1) {
      const file = batchFiles[i];
      try {
        const res = await api.classifyImage({
          file,
          modelId: selectedModel,
          simulate: simulateMode,
          includeGradcam: false,
          region: selectedRegion,
          confidenceThreshold,
        });
        collected.push({ ok: true, filename: file.name, data: res });
      } catch (err) {
        collected.push({ ok: false, filename: file.name, error: err.message });
      }
      setBatchProgress({ done: i + 1, total: batchFiles.length });
      setBatchResults([...collected]);
    }

    setBatchRunning(false);
    const successCount = collected.filter((r) => r.ok).length;
    addToast({
      type: successCount > 0 ? "success" : "error",
      title: "Batch Classification Finished",
      message: `${successCount} of ${batchFiles.length} image(s) classified and logged.`,
    });
  };

  const handleDownloadJsonReport = (payload, filename = "ecosort-report.json") => {
    const clean = {
      ...payload,
      gradcam: payload.gradcam
        ? { available: payload.gradcam.available, target_layer: payload.gradcam.target_layer }
        : null,
    };
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGradcamAlpha = async (newAlpha) => {
    if (!selectedFile || !result || result.prediction?.simulated) return;
    setUpdatingAlpha(true);
    try {
      const cam = await api.generateGradcam({
        file: selectedFile,
        modelId: result.prediction.model_id,
        classIndex: result.prediction.predicted_index,
        alpha: newAlpha,
      });
      setResult((prev) => (prev ? { ...prev, gradcam: cam } : prev));
      addToast({
        type: "info",
        title: "Grad-CAM Updated",
        message: `Regenerated overlay at ${Math.round(newAlpha * 100)}% opacity.`,
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Grad-CAM Update Failed",
        message: err.message,
      });
    } finally {
      setUpdatingAlpha(false);
    }
  };

  const modelConfigured = Boolean(modelInfo?.model_available);
  const activeModelMeta = modelInfo?.models?.find((m) => m.id === selectedModel);

  return (
    <div className="space-y-6">
      {/* Header + Single/Batch Mode Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17251E] sm:text-3xl">
            Classify Waste Image
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload photos or capture via camera to run CNN recognition, Grad-CAM
            explainability, and region-aware disposal guidance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#E2ECE6] bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "single"
                  ? "bg-[#14532D] text-white"
                  : "text-slate-600 hover:text-[#17251E]"
              }`}
            >
              Single + Grad-CAM
            </button>
            <button
              type="button"
              onClick={() => setMode("batch")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "batch"
                  ? "bg-[#14532D] text-white"
                  : "text-slate-600 hover:text-[#17251E]"
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Batch Queue
            </button>
          </div>

          <button
            type="button"
            onClick={fetchModelInfo}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-[#E2ECE6] bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingModels ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh Status
          </button>
        </div>
      </div>

      {/* Model Configuration Notice if no trained weights exist */}
      {!loadingModels && modelInfo && !modelConfigured && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-5 text-amber-950">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div className="space-y-2 text-sm">
                <p className="font-bold">
                  No Trained CNN Model Found in{" "}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
                    saved_models/
                  </code>
                </p>
                <p className="text-xs leading-relaxed text-amber-900">
                  Real predictions require trained Keras weights (
                  <code className="rounded bg-amber-100 px-1 py-0.5">
                    mobilenetv2_waste.keras
                  </code>{" "}
                  or{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5">
                    custom_cnn_waste.keras
                  </code>
                  ). EcoSort never fabricates predictions. Train on TrashNet using:
                </p>
                <div className="flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-emerald-300">
                  <Terminal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="overflow-x-auto">
                    python -m ml.dataset.download_trashnet &amp;&amp; python -m
                    ml.training.train_mobilenetv2
                  </span>
                </div>
              </div>
            </div>

            <label
              htmlFor={simCheckboxId}
              className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#17251E] shadow-2xs"
            >
              <input
                id={simCheckboxId}
                type="checkbox"
                checked={simulateMode}
                onChange={(e) => setSimulateMode(e.target.checked)}
                className="h-4 w-4 accent-[#14532D]"
              />
              <FlaskConical className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>Enable Simulated Demo Mode</span>
            </label>
          </div>
        </div>
      )}

      {mode === "batch" ? (
        /* Batch Classification Queue Mode */
        <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-xs sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#17251E]">
                Batch Multi-Image Classification (Up to {MAX_BATCH_FILES} Images)
              </h2>
              <p className="text-xs text-slate-500">
                Process multiple waste photos in sequence and export a structured JSON report.
              </p>
            </div>
            {batchResults.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  handleDownloadJsonReport(batchResults, "ecosort-batch-results.json")
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3.5 py-2 text-xs font-semibold text-[#17251E] hover:border-[#10B981]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export Batch JSON
              </button>
            )}
          </div>

          <input
            ref={batchInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="visually-hidden"
            onChange={(e) => acceptBatchFiles(e.target.files)}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragActive
                ? "border-[#10B981] bg-[#D1FAE5]/40"
                : "border-slate-300 bg-[#F8FAF9]"
            }`}
          >
            <UploadCloud className="h-8 w-8 text-[#14532D]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#17251E]">
              Drop multiple JPG, PNG, or WEBP images here
            </p>
            <button
              type="button"
              onClick={() => batchInputRef.current?.click()}
              className="mt-3 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              Select Multiple Files
            </button>
          </div>

          {batchFiles.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAF9] p-3.5">
                <span className="text-xs font-semibold text-[#17251E]">
                  {batchFiles.length} image(s) queued
                  {batchRunning && ` · Processing ${batchProgress.done}/${batchProgress.total}`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => {
                      setBatchFiles([]);
                      setBatchResults([]);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={handleBatchClassify}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                  >
                    {batchRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {batchRunning ? "Classifying Batch..." : "Run Batch Classification"}
                  </button>
                </div>
              </div>

              {batchResults.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {batchResults.map((item, idx) => (
                    <div
                      key={`${item.filename}-${idx}`}
                      className="rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] p-3.5 text-xs"
                    >
                      {item.ok ? (
                        <div className="flex items-start gap-3">
                          <img
                            src={item.data.thumbnail_data_url}
                            alt={item.data.prediction.predicted_category}
                            className="h-14 w-14 shrink-0 rounded-lg border border-[#E2ECE6] object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <CategoryBadge
                                category={item.data.prediction.predicted_category}
                                size="sm"
                              />
                              <span className="font-mono font-bold text-[#14532D]">
                                {item.data.prediction.confidence}%
                              </span>
                            </div>
                            <p className="truncate font-medium text-[#17251E]">
                              {item.filename}
                            </p>
                            <p className="truncate text-slate-500">
                              {item.data.recommendation.recommended_bin}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="text-red-700">
                          <p className="font-semibold">{item.filename}</p>
                          <p className="mt-1">{item.error}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        /* Single Image + Grad-CAM Mode */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Upload & Camera Card */}
          <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
            <h2 className="text-base font-bold text-[#17251E]">1. Input Waste Image</h2>
            <p className="mt-1 text-xs text-slate-500">
              Supported: JPG, JPEG, PNG, WEBP (max 10 MB)
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="visually-hidden"
              id="waste-file-input"
              onChange={(e) => acceptFile(e.target.files?.[0])}
            />

            {!previewUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`mt-4 flex min-h-64 flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  dragActive
                    ? "border-[#10B981] bg-[#D1FAE5]/45 scale-[1.01]"
                    : "border-[#BBE0CB] bg-gradient-to-b from-[#F4FAF6] to-[#EDF7F1]/70 hover:border-[#10B981]"
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#14532D] ring-4 ring-white shadow-xs">
                  <UploadCloud className="h-7 w-7" aria-hidden="true" />
                </div>
                <p className="mt-3.5 text-sm font-bold text-[#17251E]">
                  Drag &amp; drop a waste image here
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  JPG, JPEG, PNG, or WEBP · Up to 10 MB
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                  >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    Browse Image
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E2ECE6] bg-white px-4 py-2 text-xs font-semibold text-[#17251E] hover:bg-slate-50"
                  >
                    <Camera className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                    Use Camera
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="relative overflow-hidden rounded-2xl border border-[#E2ECE6] bg-slate-900">
                  <img
                    src={previewUrl}
                    alt={`Preview of ${selectedFile?.name || "uploaded waste item"}`}
                    className="max-h-72 w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    aria-label="Remove uploaded image"
                    className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/75 text-white hover:bg-red-600"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAF9] px-3.5 py-2 text-xs text-slate-600">
                  <span className="truncate font-medium text-[#17251E]">
                    {selectedFile?.name}
                  </span>
                  <span className="shrink-0 font-mono">
                    {((selectedFile?.size || 0) / 1024).toFixed(1)} KB
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Replace File
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    Retake Photo
                  </button>
                  <button
                    type="button"
                    onClick={clearImage}
                    className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* Model & Region Selection */}
            <div className="mt-5 space-y-3.5 border-t border-[#E2ECE6] pt-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={modelSelectId}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#17251E]"
                  >
                    <Cpu className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                    Inference Model Architecture
                  </label>
                  {activeModelMeta?.recommended && (
                    <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[10px] font-bold text-[#14532D]">
                      Recommended
                    </span>
                  )}
                </div>
                <select
                  id={modelSelectId}
                  value={selectedModel}
                  disabled={simulateMode}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-2 text-sm font-medium text-[#17251E] disabled:opacity-60"
                >
                  {(modelInfo?.models || [
                    { id: "mobilenetv2", name: "MobileNetV2 (Transfer Learning)", available: false, recommended: true },
                    { id: "custom_cnn", name: "Custom CNN (Baseline)", available: false },
                    { id: "custom_cnn_improved", name: "Custom CNN (Improved)", available: false },
                  ]).map((m) => {
                    const accLabel =
                      typeof m.accuracy_percent === "number" ? ` — ${m.accuracy_percent}% Acc` : "";
                    const recLabel = m.recommended ? " · Recommended" : "";
                    const statusLabel = m.available ? "(Ready)" : "(Not Available)";
                    return (
                      <option key={m.id} value={m.id} disabled={!m.available}>
                        {m.name}
                        {accLabel}
                        {recLabel} {statusLabel}
                      </option>
                    );
                  })}
                </select>
                {activeModelMeta && (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {activeModelMeta.description}
                    {typeof activeModelMeta.accuracy_percent === "number" && (
                      <span className="ml-1 font-semibold text-[#14532D]">
                        ({activeModelMeta.accuracy_percent}% test accuracy)
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={regionSelectId}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#17251E]"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  Municipal Disposal Rules Profile
                </label>
                <select
                  id={regionSelectId}
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-2 text-sm font-medium text-[#17251E]"
                >
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={thresholdSliderId}
                  className="flex items-center justify-between text-xs font-semibold text-[#17251E]"
                >
                  <span>Review Warning Threshold</span>
                  <span className="font-mono tabular-nums text-[#14532D]">
                    {confidenceThreshold}%
                  </span>
                </label>
                <input
                  id={thresholdSliderId}
                  type="range"
                  min="40"
                  max="90"
                  step="5"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#14532D]"
                />
              </div>

              {modelConfigured && (
                <label
                  htmlFor={`${simCheckboxId}-inline`}
                  className="flex cursor-pointer items-center gap-2 text-xs text-slate-600"
                >
                  <input
                    id={`${simCheckboxId}-inline`}
                    type="checkbox"
                    checked={simulateMode}
                    onChange={(e) => setSimulateMode(e.target.checked)}
                    className="h-4 w-4 accent-[#14532D]"
                  />
                  <span>Use Simulated Demo Mode instead of trained CNN</span>
                </label>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleClassify}
                disabled={!selectedFile || classifying}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#14532D] to-[#059669] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:from-[#0F3F22] hover:to-[#047857] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
              >
                {classifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Running Waste Classification...
                  </>
                ) : (
                  <>
                    <ScanLine className="h-4 w-4" aria-hidden="true" />
                    {simulateMode ? "Classify Waste (Simulated Demo)" : "Classify Waste"}
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Right: Results Card */}
          <section className="rounded-2xl border border-[#E2ECE6] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#17251E]">
                2. Classification Result &amp; Disposal Recommendation
              </h2>
              {result && !classifying && (
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadJsonReport(
                      result,
                      `ecosort-${result.prediction.predicted_category.toLowerCase()}-${result.id.slice(0, 6)}.json`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2ECE6] bg-[#F8FAF9] px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#10B981]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download Report
                </button>
              )}
            </div>

            {classifying && (
              <div className="mt-6 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-[#E2ECE6] bg-[#F8FAF9] p-8 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-[#10B981]" aria-hidden="true" />
                <p className="mt-4 text-sm font-bold text-[#17251E]">
                  Analyzing material texture, edges, and shape...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Preprocessing 224×224 RGB tensor and computing Grad-CAM gradients.
                </p>
              </div>
            )}

            {!classifying && !result && (
              <div className="mt-6 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2ECE6] bg-[#F8FAF9] p-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D1FAE5]/70 text-[#14532D]">
                  <Sparkles className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-4 text-sm font-semibold text-[#17251E]">
                  Awaiting Waste Image Classification
                </p>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                  Select or capture an image on the left and click{" "}
                  <strong className="text-[#17251E]">Classify Waste</strong> to view predicted
                  material confidence, disposal bin guidance, and Grad-CAM attention maps.
                </p>
              </div>
            )}

            {!classifying && result && (
              <div className="mt-5 space-y-5">
                {result.prediction.simulated && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    <FlaskConical
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-bold">SIMULATED DEMO RESULT:</span> Generated via
                      deterministic visual heuristics because Simulated Demo Mode is enabled.
                      This is <strong>not</strong> real CNN inference.
                    </div>
                  </div>
                )}

                {result.prediction.low_confidence_warning && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-xs text-orange-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-orange-600"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-bold">Low Confidence ({result.prediction.confidence}%):</span>{" "}
                      Below {result.prediction.confidence_threshold}% certainty threshold.
                      Consider retaking a closer, well-lit photo or verifying manually.
                    </div>
                  </div>
                )}

                {/* Hero Prediction Banner */}
                <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E2ECE6] bg-[#F8FAF9] p-4 sm:grid-cols-12 sm:items-center">
                  <div className="sm:col-span-3">
                    <img
                      src={result.thumbnail_data_url || previewUrl}
                      alt={`Classified ${result.prediction.predicted_category}`}
                      className="aspect-square w-full rounded-xl border border-[#E2ECE6] object-cover"
                    />
                  </div>
                  <div className="space-y-2.5 sm:col-span-9">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CategoryBadge category={result.prediction.predicted_category} />
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                          result.recommendation.recyclable
                            ? "bg-[#D1FAE5] text-[#14532D]"
                            : "bg-slate-200 text-slate-800"
                        }`}
                      >
                        {result.recommendation.recyclable ? (
                          <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {result.recommendation.recyclable_label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Predicted Material Category
                        </p>
                        <p className="text-2xl font-extrabold text-[#17251E]">
                          {result.prediction.predicted_category}
                        </p>
                      </div>
                      {/* Circular Confidence Indicator */}
                      <div className="flex items-center gap-2.5 rounded-xl border border-[#D8EAE0] bg-white px-3 py-2 shadow-2xs">
                        <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
                          <circle
                            cx="21"
                            cy="21"
                            r="17"
                            fill="none"
                            stroke="#E2ECE6"
                            strokeWidth="4"
                          />
                          <circle
                            cx="21"
                            cy="21"
                            r="17"
                            fill="none"
                            stroke="#10B981"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={`${2 * Math.PI * 17}`}
                            strokeDashoffset={`${
                              2 * Math.PI * 17 * (1 - Math.min(100, Number(result.prediction.confidence)) / 100)
                            }`}
                            transform="rotate(-90 21 21)"
                          />
                        </svg>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Confidence
                          </p>
                          <p className="text-lg font-extrabold tabular-nums text-[#14532D]">
                            {Number(result.prediction.confidence).toFixed(2)}%
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>Model: {result.prediction.model_name}</span>
                      <span>Latency: {result.prediction.inference_time_ms} ms</span>
                    </div>
                  </div>
                </div>

                {/* Confidence Distribution Chart (All 6 Classes) */}
                <div className="rounded-xl border border-[#E2ECE6] p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Confidence Scores Across All 6 Categories
                  </h3>
                  <div className="mt-3 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={result.prediction.sorted_scores}
                        layout="vertical"
                        margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2ECE6" horizontal={false} />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tickFormatter={(v) => `${v}%`}
                          tick={{ fontSize: 11, fill: "#475569" }}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={76}
                          tick={{ fontSize: 12, fill: "#17251E", fontWeight: 600 }}
                        />
                        <Tooltip
                          formatter={(val) => [`${Number(val).toFixed(2)}%`, "Confidence"]}
                          contentStyle={{
                            borderRadius: "0.75rem",
                            borderColor: "#E2ECE6",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="confidence" radius={[0, 6, 6, 0]} barSize={18}>
                          {result.prediction.sorted_scores.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={
                                entry.category === result.prediction.predicted_category
                                  ? "#14532D"
                                  : CATEGORY_MAP[entry.category]?.color || "#10B981"
                              }
                              fillOpacity={
                                entry.category === result.prediction.predicted_category ? 1 : 0.45
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Disposal Recommendation Card */}
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-[#F8FAF9] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#14532D]">
                      Recommended Dustbin: {result.recommendation.recommended_bin}
                    </h3>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 border border-[#E2ECE6]">
                      {result.recommendation.region_name}
                    </span>
                  </div>
                  <p className="text-sm text-[#17251E]">
                    {result.recommendation.disposal_method}
                  </p>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Preparation Instructions
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {result.recommendation.preparation_steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]"
                            aria-hidden="true"
                          />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#E2ECE6] bg-white p-3 text-xs text-slate-600">
                    <p className="font-semibold text-[#17251E]">Environmental Impact</p>
                    <p className="mt-1 leading-relaxed">
                      {result.recommendation.environmental_impact}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-500 italic">
                      Note: {result.recommendation.local_rules_note}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Grad-CAM Explainability Section */}
      {mode === "single" && !classifying && result?.gradcam && (
        <GradCamPanel
          gradcam={result.gradcam}
          onAlphaChange={result.prediction?.simulated ? undefined : handleGradcamAlpha}
          loadingAlpha={updatingAlpha}
        />
      )}

      {/* Camera Modal */}
      <CameraCaptureModal
        open={cameraOpen}
        onCapture={(file) => acceptFile(file)}
        onClose={() => setCameraOpen(false)}
      />
    </div>
  );
}
