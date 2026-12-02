import { NEWS_CONFIG } from "../data/news";

/*
 * Cache sisi klien untuk tampilan instan + data paginasi.
 * Server /api/news sudah membersihkan HTML; di sini hanya validasi bentuk & URL
 * agar aman dirender sebagai href/src.
 */
const CACHE_KEY = "pilar-canopy:news:v3:first-page";

function getStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function isHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\//i.test(value);
}

function normalizeItems(rawItems, limit) {
  if (!Array.isArray(rawItems)) return [];

  return rawItems
    .filter((item) => item && typeof item.title === "string" && isHttpUrl(item.url))
    .map((item) => ({
      id: String(item.id || item.url),
      title: item.title,
      url: item.url,
      publishedAt: typeof item.publishedAt === "string" ? item.publishedAt : "",
      category: typeof item.category === "string" ? item.category : "",
      excerpt: typeof item.excerpt === "string" ? item.excerpt : "",
      image: isHttpUrl(item.image) ? item.image : "",
      thumbnail: isHttpUrl(item.thumbnail) ? item.thumbnail : "",
      readingTime: Number.isFinite(Number(item.readingTime)) ? Number(item.readingTime) : 0,
    }))
    .slice(0, limit);
}

/** Baca cache halaman pertama agar kartu langsung tampil saat reload. */
export function readCachedNews() {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - Number(parsed?.at || 0) > NEWS_CONFIG.CACHE_MINUTES * 60 * 1000) {
      return null;
    }

    const items = normalizeItems(parsed?.items, NEWS_CONFIG.JUMLAH_POST);
    if (!items.length) return null;

    return {
      items,
      total: Number(parsed?.total) || 0,
      hasMore: Boolean(parsed?.hasMore),
      nextIndex: Number(parsed?.nextIndex) || items.length + 1,
    };
  } catch {
    return null;
  }
}

function writeCache(items, meta) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(
      CACHE_KEY,
      JSON.stringify({
        at: Date.now(),
        items,
        total: meta.total,
        hasMore: meta.hasMore,
        nextIndex: meta.nextIndex,
      })
    );
  } catch {
    // storage penuh / private mode: abaikan
  }
}

/**
 * Ambil satu halaman feed.
 * `startIndex` dimulai dari 1; `refresh` meminta server mengecek feed terbaru.
 */
export async function fetchBlogspotPosts({
  signal,
  startIndex = 1,
  maxResults = NEWS_CONFIG.JUMLAH_POST,
  refresh = false,
} = {}) {
  const params = new URLSearchParams({
    start: String(startIndex),
    max: String(maxResults),
  });
  if (refresh) params.set("refresh", "1");

  const response = await fetch(`${NEWS_CONFIG.API_ENDPOINT}?${params.toString()}`, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Gagal memuat berita (${response.status})`);
  }

  const data = await response.json();
  const items = normalizeItems(data?.items, maxResults);
  const total = Number(data?.total) || 0;
  const nextIndex = Number(data?.nextIndex) || startIndex + items.length;
  const hasMore =
    typeof data?.hasMore === "boolean"
      ? data.hasMore
      : total > 0
        ? nextIndex <= total
        : items.length >= maxResults;

  const meta = { total, nextIndex, hasMore };
  if (startIndex === 1) writeCache(items, meta);

  return { items, ...meta };
}
