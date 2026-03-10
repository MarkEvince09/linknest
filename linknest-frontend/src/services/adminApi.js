const BASE = "http://localhost:8000/admin";

function authHeaders() {
    const token = localStorage.getItem("token");
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function req(method, url, body) {
    const res = await fetch(url, {
        method,
        headers: authHeaders(),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || "Request failed");
    }
    if (res.status === 204) return null;
    return res.json();
}

export const adminApi = {
    // Overview
    getOverview: () => req("GET", `${BASE}/overview`),

    // Users
    getUsers: () => req("GET", `${BASE}/users`),
    updateRole: (userId, role) => req("PUT", `${BASE}/user/${userId}/role`, { role }),

    // Links
    getLinks: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return req("GET", `${BASE}/links${q ? `?${q}` : ""}`);
    },
    disableLink: (code) => req("PUT", `${BASE}/links/${code}/disable`),
    enableLink: (code) => req("PUT", `${BASE}/links/${code}/enable`),
    softDeleteLink: (code) => req("PUT", `${BASE}/links/${code}/soft-delete`),
    hardDeleteLink: (code) => req("DELETE", `${BASE}/links/${code}`),

    // Blacklist
    getBlacklist: () => req("GET", `${BASE}/blacklist`),
    addToBlacklist: (domain, reason) => req("POST", `${BASE}/blacklist`, { domain, reason }),
    removeFromBlacklist: (domain) => req("DELETE", `${BASE}/blacklist/${domain}`),
};
