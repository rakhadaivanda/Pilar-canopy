/*
 * Proxy feed Blogspot untuk section "Berita Terbaru".
 * - Menghindari CORS karena dijalankan di server.
 * - Membersihkan HTML/XSS: klien hanya menerima teks polos + URL http(s).
 * - Cache in-memory 10 menit (bisa dioverride lewat NEWS_CACHE_MINUTES).
 */

const BLOG_URL = (process.env.NEWS_BLOG_URL || "https://modelcanopy.blogspot.com/").replace(
  /\/?$/,
  "/"
);
const CACHE_MINUTES = Math.max(1, Number(process.env.NEWS_CACHE_MINUTES) || 10);
const DEFAULT_MAX_RESULTS = 6;
const MAX_RESULTS_LIMIT = 12;
const FETCH_TIMEOUT_MS = 10_000;
const EXCERPT_LENGTH = 120;

const REVALIDATE_MIN_MS = Math.max(10, Number(process.env.NEWS_REVALIDATE_SECONDS) || 60) * 1000;
const CACHE_TTL_MS = CACHE_MINUTES * 60 * 1000;
const cache = new Map();
const lastUpstream = new Map();

const ENTITY_MAP = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(value) {
  return String(value || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === "#") {
      const isHex = entity[1] && entity[1].toLowerCase() === "x";
      const code = Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      if (Number.isFinite(code)) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return "";
        }
      }
      return match;
    }
    return ENTITY_MAP[entity.toLowerCase()] ?? match;
  });
}

function stripHtml(html) {
  return decodeEntities(
    String(html || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(value, maxLength) {
  const text = String(value || "").trim();
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

function firstImage(html) {
  const match = /<img[^>]+src=["']([^"']+)["']/i.exec(String(html || ""));
  return match ? decodeEntities(match[1]).trim() : "";
}

function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || ""));
}

/** Naikkan resolusi thumbnail Blogspot (mis. /s72-c/ atau /w589-h589/) agar tidak blur. */
function upgradeBloggerImage(rawUrl, width, height) {
  if (!isHttpUrl(rawUrl)) return "";
  if (!/(googleusercontent\.com|blogspot\.com)/i.test(rawUrl)) return rawUrl;

  const size = `w${width}-h${height}-c`;
  let url = rawUrl;

  if (/\/s\d+(-[a-z0-9-]+)?\//i.test(url)) {
    url = url.replace(/\/s\d+(-[a-z0-9-]+)?\//i, `/${size}/`);
  } else if (/\/w\d+-h\d+[^/]*\//i.test(url)) {
    url = url.replace(/\/w\d+-h\d+[^/]*\//i, `/${size}/`);
  } else if (/=s\d+(-[a-z0-9-]+)?$/i.test(url)) {
    url = url.replace(/=s\d+(-[a-z0-9-]+)?$/i, `=${size}`);
  } else if (/=w\d+-h\d+[^=]*$/i.test(url)) {
    url = url.replace(/=w\d+-h\d+[^=]*$/i, `=${size}`);
  }

  return url;
}

function estimateReadingTime(html) {
  const words = stripHtml(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function normalizeEntry(entry) {
  const title = truncate(stripHtml(entry?.title?.$t), 180);
  const url =
    entry?.link?.find((link) => link?.rel === "alternate")?.href ||
    entry?.link?.[0]?.href ||
    "";

  if (!title || !isHttpUrl(url)) return null;

  const html = entry?.content?.$t || entry?.summary?.$t || "";
  const publishedAt = entry?.published?.$t || entry?.updated?.$t || "";
  const category = truncate(stripHtml(entry?.category?.[0]?.term), 40);
  const rawThumb = entry?.["media$thumbnail"]?.url || firstImage(html);

  return {
    id: String(entry?.id?.$t || url),
    title,
    url,
    publishedAt,
    category,
    excerpt: truncate(stripHtml(html), EXCERPT_LENGTH),
    image: upgradeBloggerImage(rawThumb, 1200, 750),
    thumbnail: upgradeBloggerImage(rawThumb, 640, 400),
    readingTime: estimateReadingTime(html),
  };
}

async function fetchFeed(maxResults, startIndex = 1) {
  const feedUrl = new URL("feeds/posts/default", BLOG_URL);
  feedUrl.searchParams.set("alt", "json");
  feedUrl.searchParams.set("max-results", String(maxResults));
  if (startIndex > 1) feedUrl.searchParams.set("start-index", String(startIndex));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(feedUrl, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "PilarCanopyNews/1.0 (+https://canopy.rezekibarokahjaya.net)",
      },
    });

    if (!response.ok) {
      throw new Error(`Feed Blogspot membalas ${response.status}`);
    }

    const data = await response.json();
    const entries = Array.isArray(data?.feed?.entry) ? data.feed.entry : [];
    const items = entries
      .map(normalizeEntry)
      .filter(Boolean)
      .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

    const total = Number(data?.feed?.["openSearch$totalResults"]?.$t) || 0;
    const nextIndex = startIndex + items.length;
    const hasMore = total > 0 ? nextIndex <= total : items.length >= maxResults;

    return { items, total, nextIndex, hasMore };
  } finally {
    clearTimeout(timer);
  }
}

export async function getNewsFeed({
  maxResults = DEFAULT_MAX_RESULTS,
  startIndex = 1,
  refresh = false,
} = {}) {
  const limit = Math.min(
    MAX_RESULTS_LIMIT,
    Math.max(1, Number(maxResults) || DEFAULT_MAX_RESULTS)
  );
  const start = Math.max(1, Number(startIndex) || 1);
  const key = `${BLOG_URL}|${start}|${limit}`;
  const now = Date.now();
  const cached = cache.get(key);
  const isFresh = cached && now - cached.at < CACHE_TTL_MS;

  if (isFresh && !refresh) {
    return { ...cached.data, cached: true };
  }

  // Saat klien minta data terbaru, tetap throttle agar feed Blogspot tidak dipanggil berlebihan.
  if (refresh && cached) {
    const last = lastUpstream.get(key) || 0;
    if (now - last < REVALIDATE_MIN_MS) {
      return { ...cached.data, cached: true, throttled: true };
    }
  }

  try {
    const result = await fetchFeed(limit, start);
    const payload = {
      blogUrl: BLOG_URL,
      fetchedAt: new Date().toISOString(),
      cacheMinutes: CACHE_MINUTES,
      startIndex: start,
      ...result,
    };
    cache.set(key, { at: now, data: payload });
    lastUpstream.set(key, now);
    return { ...payload, cached: false };
  } catch (error) {
    // Jika fetch baru gagal tetapi masih ada cache lama, kirim cache lama agar section tetap terisi.
    if (cached) {
      return { ...cached.data, cached: true, stale: true };
    }
    throw error;
  }
}

/** Handler kompatibel Express & Connect (Vite dev middleware). */
export async function handleNewsRequest(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD");
    res.end("Method Not Allowed");
    return;
  }

  let maxResults = DEFAULT_MAX_RESULTS;
  let startIndex = 1;
  let refresh = false;
  try {
    const url = new URL(req.url || "/", "http://localhost");
    maxResults = Number(url.searchParams.get("max")) || DEFAULT_MAX_RESULTS;
    startIndex = Number(url.searchParams.get("start")) || 1;
    refresh = url.searchParams.get("refresh") === "1";
  } catch {
    // biarkan default
  }

  try {
    const payload = await getNewsFeed({ maxResults, startIndex, refresh });
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    // Klien mengatur cache sendiri (sessionStorage); respons API selalu dicek ulang.
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(payload));
  } catch (error) {
    console.error("[news] Gagal memuat feed Blogspot:", error.message);
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        error: "Berita belum bisa dimuat.",
        blogUrl: BLOG_URL,
        items: [],
        total: 0,
        nextIndex: startIndex,
        hasMore: false,
      })
    );
  }
}

export const NEWS_DEFAULTS = {
  blogUrl: BLOG_URL,
  maxResults: DEFAULT_MAX_RESULTS,
  cacheMinutes: CACHE_MINUTES,
};
