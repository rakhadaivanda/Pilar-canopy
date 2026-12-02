import { NEWS_CONFIG } from "../data/news";

/*
 * Cache sisi klien (sessionStorage) + normalisasi data.
 * Server /api/news sudah membersihkan HTML; di sini hanya validasi bentuk & URL
 * agar aman dirender sebagai href/src.
 */
const CACHE_PREFIX = "pilar-canopy:news:v2";
const FETCH_LIMIT = Math.min(12, Math.max(NEWS_CONFIG.JUMLAH_POST + 1, 6));

function cacheKey() {
  return `${CACHE_PREFIX}:${NEWS_CONFIG.API_ENDPOINT}:${FETCH_LIMIT}`;
}

function getStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function readCache(key) {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const age = Date.now() - Number(parsed?.at || 0);
    if (!Array.isArray(parsed?.items)) return null;
    if (age > NEWS_CONFIG.CACHE_MINUTES * 60 * 1000) return null;
    return parsed.items;
  } catch {
    return null;
  }
}

function writeCache(key, items) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(key, JSON.stringify({ at: Date.now(), items }));
  } catch {
    // storage penuh / private mode: abaikan, fetch tetap berjalan
  }
}

function isHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\//i.test(value);
}

function normalizeItems(rawItems) {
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
    .slice(0, NEWS_CONFIG.JUMLAH_POST);
}

export async function fetchBlogspotPosts({ signal, force = false } = {}) {
  const key = cacheKey();

  if (!force) {
    const cached = readCache(key);
    if (cached) return { items: cached, fromCache: true };
  }

  const params = new URLSearchParams({ max: String(FETCH_LIMIT) });
  const response = await fetch(`${NEWS_CONFIG.API_ENDPOINT}?${params.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Gagal memuat berita (${response.status})`);
  }

  const data = await response.json();
  const items = normalizeItems(data?.items);
  writeCache(key, items);

  return { items, fromCache: false };
}
