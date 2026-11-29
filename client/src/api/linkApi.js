import { httpClient } from "../utils/httpClient";

export async function createShortLink({ url, slug, expiresIn }) {
  const { data } = await httpClient.post("/api/links", {
    url,
    slug,
    expiresIn,
  });
  return data;
}

export async function fetchUserLinks() {
  const { data } = await httpClient.get("/api/links");
  return data.links;
}

export async function fetchLinkQr(code) {
  const { data } = await httpClient.get(`/api/links/${code}/qr`);
  return data;
}

export async function fetchLinkAnalytics(code) {
  const { data } = await httpClient.get(`/api/links/${code}/analytics`);
  return data;
}

export async function deleteShortLink(code) {
  const { data } = await httpClient.delete(`/api/links/${code}`);
  return data;
}
