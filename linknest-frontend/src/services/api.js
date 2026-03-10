import axios from "axios";
import { getApiKey, getToken } from "../utils/storage";

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || "";
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = getToken();
  const apiKey = getApiKey();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (apiKey) {
    config.headers["X-API-KEY"] = apiKey;
  }

  return config;
});

function cleanErrorMessage(error) {
  const data = error?.response?.data;
  if (data?.detail) {
    if (Array.isArray(data.detail)) {
      return data.detail.map((err) => `${err.loc.join(".")}: ${err.msg}`).join(", ");
    }
    return data.detail;
  }
  if (typeof data === "string") {
    return data;
  }
  return error?.message || "Unexpected error";
}

async function requestWithFallback(configs) {
  let lastError;

  for (let index = 0; index < configs.length; index += 1) {
    try {
      const response = await apiClient.request(configs[index]);
      return response.data;
    } catch (error) {
      lastError = error;
      const status = error?.response?.status;
      const isLast = index === configs.length - 1;
      if (!isLast && (status === 404 || status === 405)) {
        continue;
      }
      throw new Error(cleanErrorMessage(error));
    }
  }

  throw new Error(cleanErrorMessage(lastError));
}

export async function healthCheck() {
  try {
    const response = await apiClient.get("/");
    const redis = response.data?.redis_active ? " (Redis Active)" : " (DB-Only)";
    return {
      ok: true,
      message: (response.data?.message || "Online") + redis,
      redis_active: !!response.data?.redis_active
    };
  } catch {
    return { ok: false, message: "Offline", redis_active: false };
  }
}

export async function createShortUrl(payload) {
  return requestWithFallback([
    { method: "post", url: "/create", data: payload },
    { method: "post", url: "/shorten", data: payload },
  ]);
}

export async function loginUser(payload) {
  return requestWithFallback([
    { method: "post", url: "/login", data: payload },
    { method: "post", url: "/auth/login", data: payload },
  ]);
}

export async function registerUser(payload) {
  return requestWithFallback([
    { method: "post", url: "/auth/signup", data: payload },
    { method: "post", url: "/register", data: payload },
    { method: "post", url: "/auth/register", data: payload },
  ]);
}

export async function getUserLinks(params = {}) {
  const queryParams = new URLSearchParams();
  if (params.search) queryParams.append("search", params.search);
  if (params.only_active !== undefined) queryParams.append("only_active", params.only_active);

  const url = `/my-links?${queryParams.toString()}`;
  return requestWithFallback([
    { method: "get", url: url },
    { method: "get", url: `/user/links?${queryParams.toString()}` },
  ]);
}

export async function updateLink(shortCode, payload) {
  const response = await apiClient.patch(`/link/${encodeURIComponent(shortCode)}`, payload);
  return response.data;
}

export async function deleteLink(shortCode) {
  const response = await apiClient.delete(`/link/${encodeURIComponent(shortCode)}`);
  return response.data;
}

export async function getProfile(username) {
  const response = await apiClient.get(`/profile/${encodeURIComponent(username)}`);
  return response.data;
}

export async function toggleLinkStatus(shortCode) {
  const response = await apiClient.patch(`/link/${encodeURIComponent(shortCode)}/toggle`);
  return response.data;
}

export async function getLinkAnalytics(shortCode, options = {}) {
  const limit = Number.isFinite(options.limit) ? options.limit : 10;
  const offset = Number.isFinite(options.offset) ? options.offset : 0;
  const response = await apiClient.get(`/analytics/${encodeURIComponent(shortCode)}`, {
    params: {
      recent_limit: limit,
      recent_offset: offset,
    },
  });
  return response.data;
}

export async function getDashboardStats() {
  const response = await apiClient.get("/dashboard/stats");
  return response.data;
}

export async function getGlobalAnalytics() {
  const response = await apiClient.get("/analytics/global");
  return response.data;
}

export async function getQrCode(shortCode) {
  const response = await apiClient.get(`/qr/${encodeURIComponent(shortCode)}`, {
    responseType: "blob",
  });
  return response.data;
}

export async function generateQr(shortCode) {
  const response = await apiClient.post(`/generate-qr/${encodeURIComponent(shortCode)}`);
  return response.data;
}

export async function getQrAnalytics(qrId) {
  const response = await apiClient.get(`/qr-analytics/${encodeURIComponent(qrId)}`);
  return response.data;
}

export async function createBulkLinks(payload) {
  const response = await apiClient.post("/links/bulk", payload);
  return response.data;
}

export async function uploadBulkCsv(file) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await apiClient.post("/links/bulk/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
}

export async function createWorkflow(payload) {
  const response = await apiClient.post("/workflows", payload);
  return response.data;
}

export async function listWorkflows() {
  const response = await apiClient.get("/workflows");
  return response.data;
}

export async function updateWorkflow(workflowId, payload) {
  const response = await apiClient.put(`/workflows/${encodeURIComponent(workflowId)}`, payload);
  return response.data;
}

export async function deleteWorkflow(workflowId) {
  const response = await apiClient.delete(`/workflows/${encodeURIComponent(workflowId)}`);
  return response.data;
}

export function getQrDownloadUrl(qrId, format = "png") {
  const normalized = String(format || "png").toLowerCase();
  return `${API_BASE_URL}/download-qr/${encodeURIComponent(qrId)}?format=${encodeURIComponent(normalized)}`;
}

export async function generateApiKey() {
  const response = await apiClient.post("/generate-api-key");
  return response.data;
}

// User and admin requests

export async function listAdminUsers() {
  const response = await apiClient.get("/admin/users");
  return response.data;
}

export async function listAdminLinks() {
  const response = await apiClient.get("/admin/links");
  return response.data;
}

export async function updateUserPlan(userId, planType) {
  const response = await apiClient.patch(`/admin/user/${userId}/plan`, { plan_type: planType });
  return response.data;
}

export async function updateUserRole(userId, role) {
  return requestWithFallback([
    { method: "put", url: `/admin/user/${userId}/role`, data: { role } },
    { method: "patch", url: `/admin/user/${userId}/plan`, data: { plan_type: role === "free" ? "free" : "premium" } },
  ]);
}

export async function deleteAdminLink(shortCode) {
  const response = await apiClient.delete(`/admin/link/${encodeURIComponent(shortCode)}`);
  return response.data;
}

export async function resolveShortCode(shortCode) {
  const endpoint = `${API_BASE_URL}/${encodeURIComponent(shortCode)}`;
  const response = await fetch(endpoint, {
    method: "GET",
    redirect: "manual",
    headers: {
      Authorization: getToken() ? `Bearer ${getToken()}` : "",
      "X-API-KEY": getApiKey() || "",
    },
  });

  if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
    return {
      kind: "redirect",
      url: endpoint,
    };
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.ok) {
    if (body?.original_url) {
      return { kind: "direct", url: body.original_url };
    }
    return { kind: "redirect", url: endpoint };
  }

  if (response.status === 404) {
    return { kind: "not_found", message: body?.detail || "Short URL not found" };
  }

  return {
    kind: "error",
    message: body?.detail || `Unable to resolve URL (${response.status})`,
  };
}
