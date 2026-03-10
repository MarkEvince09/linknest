export const TOKEN_STORAGE_KEY = "token";
export const LEGACY_TOKEN_STORAGE_KEY = "linknest_token";
export const API_KEY_STORAGE_KEY = "linknest_api_key";

export function getToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(LEGACY_TOKEN_STORAGE_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
}

export function getApiKey() {
  return localStorage.getItem(API_KEY_STORAGE_KEY);
}

export function setApiKey(apiKey) {
  if (apiKey) {
    localStorage.setItem(API_KEY_STORAGE_KEY, apiKey);
    return;
  }
  localStorage.removeItem(API_KEY_STORAGE_KEY);
}

export function decodeJwtPayload(token) {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length < 2) {
    return null;
  }

  try {
    const payload = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(payload);
  } catch {
    return null;
  }
}
