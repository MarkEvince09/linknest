import { apiClient } from "./api";

export async function createBioProfile(payload) {
    const response = await apiClient.post("/bio/profile", payload);
    return response.data;
}

export async function getMyBioProfile() {
    const response = await apiClient.get("/bio/profile/me");
    return response.data;
}

export async function updateBioProfile(payload) {
    const response = await apiClient.put("/bio/profile", payload);
    return response.data;
}

export async function addBioLink(payload) {
    const response = await apiClient.post("/bio/link", payload);
    return response.data;
}

export async function updateBioLink(linkId, payload) {
    const response = await apiClient.put(`/bio/link/${linkId}`, payload);
    return response.data;
}

export async function removeBioLink(linkId) {
    const response = await apiClient.delete(`/bio/link/${linkId}`);
    return response.data;
}

export async function getPublicBioProfile(username) {
    const response = await apiClient.get(`/bio/public/${username}`);
    return response.data;
}
