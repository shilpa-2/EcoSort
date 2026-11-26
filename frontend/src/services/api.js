const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export function resolveApiUrl(path) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/api/")) {
    return `${API_BASE}${path.slice(4)}`;
  }
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  const response = await fetch(url, options);

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = data.error_code || "API_ERROR";
    err.payload = data;
    throw err;
  }

  return data;
}

export const api = {
  getHealth: () => request("/health"),
  getModelInfo: () => request("/model-info"),

  classifyImage: ({
    file,
    modelId,
    simulate = false,
    includeGradcam = true,
    region = "default",
    confidenceThreshold = 60,
  }) => {
    const formData = new FormData();
    formData.append("image", file);
    if (modelId) formData.append("model_id", modelId);
    formData.append("simulate", simulate ? "true" : "false");
    formData.append("include_gradcam", includeGradcam ? "true" : "false");
    if (region) formData.append("region", region);
    formData.append("confidence_threshold", String(confidenceThreshold));

    return request("/classify", {
      method: "POST",
      body: formData,
    });
  },

  generateGradcam: ({ file, modelId, classIndex, simulate = false, alpha = 0.45 }) => {
    const formData = new FormData();
    formData.append("image", file);
    if (modelId) formData.append("model_id", modelId);
    if (classIndex !== undefined && classIndex !== null) {
      formData.append("class_index", String(classIndex));
    }
    formData.append("simulate", simulate ? "true" : "false");
    formData.append("alpha", String(alpha));

    return request("/gradcam", {
      method: "POST",
      body: formData,
    });
  },

  getDashboard: ({ startDate, endDate } = {}) => {
    const params = new URLSearchParams();
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const qs = params.toString();
    return request(`/dashboard${qs ? `?${qs}` : ""}`);
  },

  getHistory: ({ category, search, startDate, endDate, sort = "newest", limit = 100 } = {}) => {
    const params = new URLSearchParams();
    if (category && category !== "All") params.set("category", category);
    if (search) params.set("search", search);
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    if (sort) params.set("sort", sort);
    if (limit) params.set("limit", String(limit));
    const qs = params.toString();
    return request(`/history${qs ? `?${qs}` : ""}`);
  },

  getHistoryRecord: (id) => request(`/history/${encodeURIComponent(id)}`),

  deleteHistoryRecord: (id) =>
    request(`/history/${encodeURIComponent(id)}`, { method: "DELETE" }),

  clearHistory: () => request("/history", { method: "DELETE" }),

  getHistoryExportUrl: ({ format = "csv", category, search, startDate, endDate, sort = "newest" } = {}) => {
    const params = new URLSearchParams();
    params.set("format", format);
    if (category && category !== "All") params.set("category", category);
    if (search) params.set("search", search);
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    if (sort) params.set("sort", sort);
    return `${API_BASE}/history/export?${params.toString()}`;
  },

  getDisposalGuide: (region = "default") =>
    request(`/disposal-guide?region=${encodeURIComponent(region)}`),

  getEvaluation: () => request("/evaluation"),

  getEvaluationExportUrl: () => `${API_BASE}/evaluation/export`,
};
