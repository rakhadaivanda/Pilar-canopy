import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  loadCmsData,
  saveCmsData,
  saveUploadedImage,
  regenerateSitemap,
} from "./cms.js";
import { handleNewsRequest } from "./news.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const PORT = process.env.PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || "development";
const IS_PROD = NODE_ENV === "production";
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || "SuperAdmin").trim();
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || "").trim();
const ADMIN_ACCOUNT = {
  username: ADMIN_USERNAME,
  nama: "Super Admin",
  role: "SuperAdmin",
  penempatan: "Pilar Canopy Perkasa",
  password: ADMIN_PASSWORD,
};
const SECRET = process.env.SESSION_SECRET || "";
const SSO_SHARED_SECRET = process.env.SSO_SHARED_SECRET || SECRET;
const ERP_SSO_URL = process.env.ERP_SSO_URL || "https://erp.canopy.rezekibarokahjaya.net/login";
const SESSION_COOKIE = "pc_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 jam
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const loginAttempts = new Map();

function loadCredentials() {
  const inline = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (inline) {
    const raw = inline.trim().startsWith("{")
      ? inline
      : Buffer.from(inline, "base64").toString("utf8");
    return JSON.parse(raw);
  }
  const candidates = [
    process.env.GOOGLE_SERVICE_ACCOUNT,
    path.resolve(ROOT, "..", "pillar-canopy-5d25712dd970.json"),
    path.resolve(ROOT, "pillar-canopy-5d25712dd970.json"),
    "/var/www/pillar-canopy-5d25712dd970.json",
    "/var/www/dashboard-canopy/pillar-canopy-5d25712dd970.json",
  ].filter(Boolean);
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    }
  }
  return null;
}


if (!SECRET) {
  console.warn("[pilar-canopy] PERINGATAN: SESSION_SECRET belum di-set. Login dinonaktifkan sampai secret diisi.");
}
if (!ADMIN_PASSWORD) {
  console.warn("[pilar-canopy] PERINGATAN: ADMIN_PASSWORD belum di-set. Login dinonaktifkan sampai password diisi.");
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "12mb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  if (IS_PROD) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (req.path.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  next();
});

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verify(token) {
  if (!SECRET || !token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
    secure: IS_PROD && process.env.FORCE_INSECURE_COOKIE !== "1",
  };
}

function setSession(res, user) {
  const token = sign({
    username: user.username,
    nama: user.nama,
    role: user.role,
    penempatan: user.penempatan,
    exp: Date.now() + SESSION_TTL_MS,
  });
  res.cookie(SESSION_COOKIE, token, cookieOptions());
}

function getSession(req) {
  const raw = req.headers.cookie || "";
  const match = raw
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return null;
  return verify(decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)));
}

function signSsoTicket(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SSO_SHARED_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function isAllowedErpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "erp.canopy.rezekibarokahjaya.net";
  } catch {
    return false;
  }
}

function getClientIp(req) {
  return (req.ip || req.socket?.remoteAddress || "unknown").toString();
}

function checkLoginRateLimit(req, res, next) {
  const key = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return next();
  }
  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    res.setHeader("Retry-After", String(retryAfter));
    return res.status(429).json({ error: "Terlalu banyak percobaan login. Coba lagi nanti." });
  }
  entry.count += 1;
  return next();
}

function clearLoginRateLimit(req) {
  loginAttempts.delete(getClientIp(req));
}

app.post("/api/auth/login", checkLoginRateLimit, (req, res) => {
  try {
    if (!SECRET || !ADMIN_PASSWORD) {
      return res.status(503).json({ error: "Layanan login belum dikonfigurasi dengan aman." });
    }
    const username = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!username || !password) {
      return res.status(400).json({ error: "Username dan password wajib diisi." });
    }
    if (username.length > 64 || password.length > 128) {
      return res.status(400).json({ error: "Username atau password tidak valid." });
    }

    const usernameOk = username === ADMIN_ACCOUNT.username.toLowerCase();
    const passwordOk = password === ADMIN_ACCOUNT.password;
    if (!usernameOk || !passwordOk) {
      return res.status(401).json({ error: "Username atau password salah." });
    }

    clearLoginRateLimit(req);
    setSession(res, ADMIN_ACCOUNT);
    res.json({
      user: {
        username: ADMIN_ACCOUNT.username,
        nama: ADMIN_ACCOUNT.nama,
        role: ADMIN_ACCOUNT.role,
        penempatan: ADMIN_ACCOUNT.penempatan,
      },
    });
  } catch (e) {
    console.error("login error:", e);
    res.status(500).json({ error: "Terjadi kesalahan server." });
  }
});

app.get("/api/auth/me", (req, res) => {
  const session = getSession(req);
  if (!session) return res.json({ user: null });
  res.json({
    user: {
      username: session.username,
      nama: session.nama,
      role: session.role,
      penempatan: session.penempatan,
    },
  });
});

app.post("/api/auth/logout", (req, res) => {
  const opts = cookieOptions();
  delete opts.maxAge;
  res.clearCookie(SESSION_COOKIE, opts);
  res.json({ ok: true });
});

app.post("/api/auth/sso-ticket", (req, res) => {
  const session = getSession(req);
  if (!session) {
    return res.status(401).json({ error: "Sesi berakhir atau belum login. Silakan login terlebih dahulu." });
  }
  if (!isAllowedErpUrl(ERP_SSO_URL)) {
    return res.status(500).json({ error: "Konfigurasi ERP tidak valid." });
  }

  try {
    const target = new URL(ERP_SSO_URL);
    const ticket = signSsoTicket({
      username: session.username || ADMIN_ACCOUNT.username,
      nama: session.nama || ADMIN_ACCOUNT.nama,
      role: session.role || ADMIN_ACCOUNT.role,
      exp: Date.now() + 1000 * 60 * 2,
      nonce: crypto.randomBytes(16).toString("hex"),
    });
    target.searchParams.set("sso_token", ticket);
    res.json({ url: target.toString() });
  } catch (e) {
    console.error("sso-ticket error:", e);
    res.status(500).json({ error: "Gagal membuat tautan SSO ERP." });
  }
});



function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) {
    return res.status(401).json({ error: "Sesi berakhir atau belum login. Silakan login terlebih dahulu." });
  }
  req.user = session;
  next();
}

app.get("/api/cms/content", async (req, res) => {
  try {
    const data = await loadCmsData(loadCredentials);
    res.json(data);
  } catch (e) {
    console.error("GET /api/cms/content:", e);
    res.status(500).json({ error: "Gagal memuat konten CMS." });
  }
});

app.post("/api/cms/sync", requireAuth, async (req, res) => {
  try {
    const data = await loadCmsData(loadCredentials, { forceRefresh: true });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message || "Gagal sinkronisasi dengan Google Sheets." });
  }
});

app.put("/api/cms/catalog", requireAuth, async (req, res) => {
  try {
    const items = req.body?.catalog;
    if (!Array.isArray(items)) {
      return res.status(400).json({ error: "Format data katalog harus berupa array." });
    }
    const result = await saveCmsData(loadCredentials, { catalog: items });
    res.json(result);
  } catch (e) {
    console.error("PUT /api/cms/catalog:", e);
    res.status(500).json({ error: e.message || "Gagal menyimpan katalog." });
  }
});

app.put("/api/cms/projects", requireAuth, async (req, res) => {
  try {
    const projects = req.body?.projects;
    if (!Array.isArray(projects)) {
      return res.status(400).json({ error: "Format data portofolio harus berupa array." });
    }
    const result = await saveCmsData(loadCredentials, { projects });
    res.json(result);
  } catch (e) {
    console.error("PUT /api/cms/projects:", e);
    res.status(500).json({ error: e.message || "Gagal menyimpan portofolio." });
  }
});

app.put("/api/cms/settings", requireAuth, async (req, res) => {
  try {
    const settings = req.body?.settings;
    if (!settings || typeof settings !== "object") {
      return res.status(400).json({ error: "Format data pengaturan teks tidak valid." });
    }
    const result = await saveCmsData(loadCredentials, { settings });
    res.json(result);
  } catch (e) {
    console.error("PUT /api/cms/settings:", e);
    res.status(500).json({ error: e.message || "Gagal menyimpan pengaturan teks." });
  }
});

app.post("/api/cms/upload", requireAuth, (req, res) => {
  try {
    const { target, filename, dataUrl } = req.body || {};
    const url = saveUploadedImage({ target, filename, dataUrl });
    res.json({ url });
  } catch (e) {
    console.error("POST /api/cms/upload:", e);
    res.status(400).json({ error: e.message || "Gagal mengunggah gambar." });
  }
});

app.post("/api/cms/sitemap", requireAuth, async (req, res) => {
  try {
    const data = await loadCmsData(loadCredentials);
    const sitemap = regenerateSitemap(data);
    res.json({ ok: true, sitemap });
  } catch (e) {
    console.error("POST /api/cms/sitemap:", e);
    res.status(500).json({ error: e.message || "Gagal memperbarui sitemap." });
  }
});

app.get("/api/news", handleNewsRequest);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use("/uploads", express.static(path.join(ROOT, "public", "uploads")));
app.use(
  "/images/katalog",
  express.static(path.join(ROOT, "src", "assets", "images", "projects", "katalog"))
);

const distDir = path.join(ROOT, "dist");

function findPublicMetaFile(name) {
  const builtFile = path.join(distDir, name);
  if (fs.existsSync(builtFile)) return builtFile;
  const sourceFile = path.join(ROOT, "public", name);
  return fs.existsSync(sourceFile) ? sourceFile : null;
}

const metaFiles = {
  "sitemap.xml": "application/xml; charset=utf-8",
  "robots.txt": "text/plain; charset=utf-8",
};
for (const [name, contentType] of Object.entries(metaFiles)) {
  app.get(`/${name}`, (req, res) => {
    const file = findPublicMetaFile(name);
    if (!file) return res.status(404).end();
    res.setHeader("Content-Type", contentType);
    res.sendFile(file);
  });
}

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
} else {
  console.warn("[pilar-canopy] dist/ belum ada. Jalankan `npm run build` dulu untuk production.");
}

app.listen(PORT, () => {
  console.log(`[pilar-canopy] Server berjalan di http://localhost:${PORT}`);
  if (!loadCredentials()) {
    console.warn("[pilar-canopy] PERINGATAN: service account untuk CMS tidak ditemukan. Set GOOGLE_SERVICE_ACCOUNT_JSON atau taruh file key di /var/www/.");
  }
});
