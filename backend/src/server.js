const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const multer = require("multer");

const {
  formatPrice,
  formatArea,
  whatsappLink,
  normalizeImages,
  coverImage,
} = require("../../frontend/src/helpers");

function loadEnvFile(file) {
  try {
    const content = fs.readFileSync(file, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const idx = line.indexOf("=");
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      let value = line.slice(idx + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch (_err) {
    // .env is optional; env vars may be provided by the runtime
  }
}

loadEnvFile(path.join(__dirname, "../../.env"));

const ROOT = path.join(__dirname, "../..");
const FRONTEND = path.join(ROOT, "frontend");
const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(ROOT, "backend", "uploads");
const PROPERTIES_FILE = path.join(DATA_DIR, "properties.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const INQUIRIES_FILE = path.join(DATA_DIR, "inquiries.json");

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (_err) {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "listing";
}

function loadSettings() {
  const fileSettings = readJson(SETTINGS_FILE, {});
  const env = process.env;
  return {
    siteName: env.SITE_NAME || fileSettings.siteName || "Property Dealer",
    siteUrl: env.SITE_URL || fileSettings.siteUrl || `http://localhost:${env.PORT || 3000}`,
    tagline: fileSettings.tagline || "Find your next property.",
    heroTitle: fileSettings.heroTitle || "Find a place you'll be proud to call home",
    phone: env.PHONE_NUMBER || fileSettings.phone || "",
    whatsappNumber: env.WHATSAPP_NUMBER || fileSettings.whatsappNumber || "",
    email: env.CONTACT_EMAIL || fileSettings.email || "",
    address: fileSettings.address || "",
    logoUrl: fileSettings.logoUrl || "",
    googleMapsEmbedUrl: env.GOOGLE_MAPS_EMBED_URL || fileSettings.googleMapsEmbedUrl || "",
    aboutText: fileSettings.aboutText || "",
    services: Array.isArray(fileSettings.services) ? fileSettings.services : [],
  };
}

function loadProperties() {
  const props = readJson(PROPERTIES_FILE, []);
  return Array.isArray(props) ? props : [];
}

function saveProperties(list) {
  writeJson(PROPERTIES_FILE, list);
}

function loadInquiries() {
  const list = readJson(INQUIRIES_FILE, []);
  return Array.isArray(list) ? list : [];
}

function saveInquiries(list) {
  writeJson(INQUIRIES_FILE, list);
}

function saveInquiry(inquiry) {
  const next = loadInquiries();
  next.push(inquiry);
  saveInquiries(next);
}

function filterProperties(list, q) {
  const location = (q.location || "").trim().toLowerCase();
  const min = Number(q.min) || 0;
  const max = Number(q.max) || Infinity;
  return list.filter(
    (p) =>
      (!q.purpose || p.purpose === q.purpose) &&
      (!q.type || p.type === q.type) &&
      (!location || (p.location || "").toLowerCase().includes(location)) &&
      Number(p.price || 0) >= min &&
      Number(p.price || 0) <= max
  );
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeText(value, max) {
  const s = String(value ?? "").trim();
  return max ? s.slice(0, max) : s;
}

function toInt(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function parseServices(body) {
  // Supports services[0][title] style (from extended urlencoded) and flat multer keys.
  const raw = body.services;
  if (Array.isArray(raw)) {
    return raw
      .map((s) => ({ title: safeText(s?.title, 80), description: safeText(s?.description, 400) }))
      .filter((s) => s.title || s.description);
  }
  if (raw && typeof raw === "object") {
    return Object.keys(raw)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => raw[k])
      .map((s) => ({ title: safeText(s?.title, 80), description: safeText(s?.description, 400) }))
      .filter((s) => s.title || s.description);
  }
  // flat keys: services[0][title]
  const map = new Map();
  for (const [key, value] of Object.entries(body || {})) {
    const m = key.match(/^services\[(\d+)\]\[(title|description)\]$/);
    if (!m) continue;
    const idx = Number(m[1]);
    const field = m[2];
    if (!map.has(idx)) map.set(idx, { title: "", description: "" });
    map.get(idx)[field] = safeText(value, field === "title" ? 80 : 400);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, s]) => s)
    .filter((s) => s.title || s.description);
}

function normalizeStoredImage(img, fallbackAlt) {
  if (!img) return null;
  if (typeof img === "string") return { id: uid("img"), url: img, thumbUrl: img, alt: fallbackAlt || "" };
  const url = safeText(img.url || img.src, 1000);
  if (!url) return null;
  return {
    id: safeText(img.id, 120) || uid("img"),
    url,
    thumbUrl: safeText(img.thumbUrl || img.thumb || url, 1000),
    alt: safeText(img.alt, 160) || fallbackAlt || "",
    file: safeText(img.file, 300) || undefined,
  };
}

function normalizePropertyImages(images, fallbackAlt) {
  const list = Array.isArray(images) ? images : images ? [images] : [];
  return list.map((img) => normalizeStoredImage(img, fallbackAlt)).filter(Boolean);
}

function propertyForView(p) {
  // Ensure views/helpers get the shape they expect while preserving admin ids.
  const images = normalizePropertyImages(p.images, p.title);
  return { ...p, images };
}

function uniqueSlug(base, properties, ignoreId) {
  let slug = slugify(base);
  let n = 2;
  const taken = new Set(properties.filter((p) => p.id !== ignoreId).map((p) => p.slug));
  const root = slug;
  while (taken.has(slug)) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch (_err) {
    return false;
  }
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PATH = "/" + String(process.env.ADMIN_PATH || "admin").replace(/^\/+|\/+$/g, "");
const SESSION_SECRET = process.env.SESSION_SECRET || "dev-session-secret-change-me";
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || "").trim();
const ADMIN_PASSWORD_HASH = String(process.env.ADMIN_PASSWORD_HASH || "").trim();

app.set("view engine", "ejs");
app.set("views", path.join(FRONTEND, "views"));
app.disable("x-powered-by");

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(path.join(FRONTEND, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

/* --- tiny cookie/session (no extra deps) --- */
const sessions = new Map();

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}

function makeSession() {
  const id = crypto.randomBytes(24).toString("hex");
  const session = { id, createdAt: Date.now(), csrfToken: crypto.randomBytes(24).toString("hex"), flash: null, user: null };
  sessions.set(id, session);
  return session;
}

function getSession(req) {
  const cookies = parseCookies(req);
  const raw = cookies.adm_sid;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig) return null;
  if (sign(id) !== sig) return null;
  return sessions.get(id) || null;
}

function saveSessionCookie(res, session) {
  const value = `${session.id}.${sign(session.id)}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `adm_sid=${encodeURIComponent(value)}; Path=${ADMIN_PATH}; HttpOnly; SameSite=Lax${secure}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `adm_sid=; Path=${ADMIN_PATH}; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function getFlash(session) {
  if (!session || !session.flash) return null;
  const f = session.flash;
  session.flash = null;
  return f;
}

function setFlash(session, type, text) {
  if (session) session.flash = { type, text };
}

/* --- shared locals --- */
app.use((req, res, next) => {
  const settings = loadSettings();
  res.locals.settings = settings;
  res.locals.formatPrice = formatPrice;
  res.locals.formatArea = formatArea;
  res.locals.whatsappLink = (text) => whatsappLink(settings.whatsappNumber, text);
  res.locals.normalizeImages = normalizeImages;
  res.locals.coverImage = coverImage;
  res.locals.currentPath = req.path;
  next();
});

/* --- public routes --- */
app.get("/", (req, res) => {
  const featured = loadProperties().filter((p) => p.featured && p.status !== "hidden").map(propertyForView);
  res.render("pages/index", { featured });
});

app.get("/properties", (req, res) => {
  const filters = {
    purpose: req.query.purpose || "",
    type: req.query.type || "",
    location: req.query.location || "",
    min: req.query.min || "",
    max: req.query.max || "",
  };
  const list = filterProperties(loadProperties().filter((p) => p.status !== "hidden"), filters).map(propertyForView);
  res.render("pages/properties", { properties: list, total: list.length, filters, pagination: null });
});

app.get("/properties/:slug", (req, res, next) => {
  const properties = loadProperties().filter((p) => p.status !== "hidden").map(propertyForView);
  const property = properties.find((p) => p.slug === req.params.slug);
  if (!property) return next();
  const related = properties
    .filter((p) => p.slug !== property.slug && p.type === property.type)
    .slice(0, 3);
  res.render("pages/property-detail", { property, related });
});

app.get("/about", (req, res) => res.render("pages/about"));
app.get("/services", (req, res) => res.render("pages/services"));
app.get("/contact", (req, res) => res.render("pages/contact", { propertySlug: req.query.property || "" }));

app.post("/contact", (req, res) => {
  const body = req.body || {};
  const name = safeText(body.name, 120);
  const phone = String(body.phone || "").replace(/[\s-]/g, "");
  const email = safeText(body.email, 200);
  const message = safeText(body.message, 4000);
  const propertySlug = safeText(body.propertySlug, 120);

  const errors = {};
  if (name.length < 2) errors.name = "Please enter your name.";
  if (!/^(\+?880|0)?1[3-9]\d{8}$/.test(phone)) errors.phone = "Enter a valid Bangladeshi mobile number.";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (message.length < 10) errors.message = "Message should be at least 10 characters.";

  if (Object.keys(errors).length) return res.status(422).json({ ok: false, errors });

  const inquiry = {
    id: uid("inq"),
    name,
    phone,
    email,
    message,
    propertySlug: propertySlug || null,
    status: "new",
    createdAt: new Date().toISOString(),
  };
  saveInquiry(inquiry);
  console.log("[inquiry] saved", { id: inquiry.id, propertySlug: inquiry.propertySlug });
  res.json({ ok: true });
});

app.get("/sitemap.xml", (req, res) => {
  const settings = loadSettings();
  const base = String(settings.siteUrl || `http://localhost:${PORT}`).replace(/\/$/, "");
  const staticUrls = ["/", "/properties", "/about", "/services", "/contact"];
  const propertyUrls = loadProperties()
    .filter((p) => p.status !== "hidden" && p.slug)
    .map((p) => `/properties/${p.slug}`);
  const urls = [...staticUrls, ...propertyUrls];
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${escapeXml(base + u)}</loc></url>`).join("\n") +
    "\n</urlset>\n";
  res.type("application/xml").send(xml);
});

app.get("/robots.txt", (req, res) => {
  const settings = loadSettings();
  const base = String(settings.siteUrl || `http://localhost:${PORT}`).replace(/\/$/, "");
  const adminPath = String(process.env.ADMIN_PATH || "admin").replace(/^\/+|\/+$/g, "");
  res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /${adminPath}/\nSitemap: ${base}/sitemap.xml\n`);
});

/* --- admin --- */
function getOrCreateSession(req, res) {
  let session = getSession(req);
  if (!session) {
    session = makeSession();
    saveSessionCookie(res, session);
  } else {
    // refresh cookie path/attrs
    saveSessionCookie(res, session);
  }
  return session;
}

function requireAdmin(req, res, next) {
  const session = getOrCreateSession(req, res);
  req.adminSession = session;
  res.locals.adminBase = ADMIN_PATH;
  res.locals.csrfToken = session.csrfToken;
  res.locals.flash = getFlash(session);
  res.locals.currentPath = req.path;
  if (req.path === "/login") return next();
  if (session.user && session.user.email) return next();
  return res.redirect(`${ADMIN_PATH}/login`);
}

function verifyCsrf(req, res, next) {
  const session = req.adminSession || getSession(req);
  const token = (req.body && (req.body._csrf || req.body.csrf)) || req.get("x-csrf-token");
  if (!session || !token || token !== session.csrfToken) {
    if (session) setFlash(session, "error", "Invalid form token. Please try again.");
    return res.status(403).send("Invalid CSRF token");
  }
  next();
}

const loginAttempts = new Map(); // ip -> {count, resetAt}
function rateLimitLogin(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 15 * 60 * 1000;
  }
  entry.count += 1;
  loginAttempts.set(ip, entry);
  if (entry.count > 20) {
    return res.status(429).render("admin/login", {
      adminBase: ADMIN_PATH,
      csrfToken: (getOrCreateSession(req, res)).csrfToken,
      showNav: false,
      loginError: "Too many attempts. Please try again later.",
      lastEmail: safeText(req.body?.email, 200),
    });
  }
  next();
}

function adminConfigured() {
  return Boolean(ADMIN_EMAIL && (ADMIN_PASSWORD || ADMIN_PASSWORD_HASH));
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (aa.length !== bb.length) return false;
  return crypto.timingSafeEqual(aa, bb);
}

function verifyPassword(input) {
  const plain = String(input || "");
  if (ADMIN_PASSWORD_HASH) {
    // Supports a plain "sha256:<hex>" dev format to avoid extra deps.
    if (ADMIN_PASSWORD_HASH.startsWith("sha256:")) {
      const expected = ADMIN_PASSWORD_HASH.slice("sha256:".length);
      const actual = crypto.createHash("sha256").update(plain).digest("hex");
      if (safeEqual(actual, expected)) return true;
    } else if (ADMIN_PASSWORD_HASH.startsWith("$2")) {
      // bcrypt hash: use bcryptjs if installed; otherwise fall back to ADMIN_PASSWORD for local dev.
      try {
        // optional dependency
        // eslint-disable-next-line global-require, import/no-extraneous-dependencies
        const bcrypt = require("bcryptjs");
        if (bcrypt.compareSync(plain, ADMIN_PASSWORD_HASH)) return true;
      } catch (_err) {
        // bcryptjs not installed or hash invalid; fall back to ADMIN_PASSWORD below if configured.
      }
    } else {
      if (safeEqual(plain, ADMIN_PASSWORD_HASH)) return true;
    }
  }
  if (ADMIN_PASSWORD) return safeEqual(plain, ADMIN_PASSWORD);
  return false;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase().slice(0, 10) || ".jpg";
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.mimetype)) return cb(null, true);
    return cb(new Error("Only image files are allowed."));
  },
});

function adminRender(res, view, data) {
  return res.render(view, {
    adminBase: ADMIN_PATH,
    ...data,
  });
}

const admin = express.Router();
admin.use(requireAdmin);

admin.get("/login", (req, res) => {
  if (req.adminSession.user && req.adminSession.user.email) return res.redirect(`${ADMIN_PATH}/listings`);
  adminRender(res, "admin/login", {
    pageTitle: "Sign in",
    showNav: false,
    loginError: null,
    lastEmail: "",
    csrfToken: req.adminSession.csrfToken,
  });
});

admin.post("/login", rateLimitLogin, express.urlencoded({ extended: false }), (req, res) => {
  const session = getOrCreateSession(req, res);
  req.adminSession = session;
  res.locals.adminBase = ADMIN_PATH;
  res.locals.csrfToken = session.csrfToken;

  const email = safeText(req.body.email, 200).toLowerCase();
  const password = String(req.body.password || "");
  const token = req.body._csrf;
  if (!token || token !== session.csrfToken) {
    return res.status(403).render("admin/login", {
      adminBase: ADMIN_PATH, csrfToken: session.csrfToken, showNav: false,
      loginError: "Invalid email or password.", lastEmail: email,
    });
  }
  if (!adminConfigured() || email !== ADMIN_EMAIL || !verifyPassword(password)) {
    return res.status(401).render("admin/login", {
      adminBase: ADMIN_PATH, csrfToken: session.csrfToken, showNav: false,
      loginError: "Invalid email or password.", lastEmail: email,
    });
  }
  session.user = { email };
  session.flash = { type: "success", text: "Signed in." };
  return res.redirect(`${ADMIN_PATH}/listings`);
});

admin.post("/logout", express.urlencoded({ extended: false }), verifyCsrf, (req, res) => {
  const session = req.adminSession;
  if (session) sessions.delete(session.id);
  clearSessionCookie(res);
  return res.redirect(`${ADMIN_PATH}/login`);
});

admin.get("/", (_req, res) => res.redirect(`${ADMIN_PATH}/listings`));

admin.get("/listings", (req, res) => {
  const properties = loadProperties().map(propertyForView).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "") || Number(b.id) - Number(a.id));
  adminRender(res, "admin/listings/index", { pageTitle: "Listings", properties });
});

admin.get("/listings/new", (req, res) => {
  adminRender(res, "admin/listings/form", {
    pageTitle: "Add listing",
    property: { status: "available", purpose: "sale", type: "apartment", images: [] },
    formAction: `${ADMIN_PATH}/listings`,
    errors: {},
  });
});

function parseListingBody(body, existing) {
  const title = safeText(body.title, 120);
  const type = safeText(body.type, 40) || "apartment";
  const purpose = safeText(body.purpose, 20) || "sale";
  const price = toInt(body.price);
  const location = safeText(body.location, 120);
  const areaSqft = toInt(body.areaSqft);
  const bedrooms = toInt(body.bedrooms);
  const bathrooms = toInt(body.bathrooms);
  const description = safeText(body.description, 10000);
  const mapEmbedUrl = safeText(body.mapEmbedUrl, 1000);
  const status = safeText(body.status, 30) || "available";
  const featured = body.featured === "1" || body.featured === "on" || body.featured === true;
  const currency = safeText(body.currency, 10) || existing?.currency || "BDT";

  const errors = {};
  const allowedTypes = ["apartment", "house", "plot", "commercial"];
  const allowedPurpose = ["sale", "rent"];
  const allowedStatus = ["available", "sold", "rented", "hidden"];
  if (title.length < 3) errors.title = "Title is required.";
  if (!allowedTypes.includes(type)) errors.type = "Select a valid type.";
  if (!allowedPurpose.includes(purpose)) errors.purpose = "Select a valid purpose.";
  if (price === null || price < 0) errors.price = "Enter a valid price.";
  if (location.length < 2) errors.location = "Location is required.";
  if (!allowedStatus.includes(status)) errors.status = "Select a valid status.";
  if (!isValidHttpUrl(mapEmbedUrl)) errors.mapEmbedUrl = "Enter a valid URL.";

  return {
    errors,
    data: { title, type, purpose, price: price ?? 0, currency, location, areaSqft, bedrooms, bathrooms, description, mapEmbedUrl, status, featured },
  };
}

function deleteUploadedFiles(files) {
  for (const f of files || []) {
    if (!f || !f.filename) continue;
    const fp = path.join(UPLOADS_DIR, f.filename);
    try { fs.unlinkSync(fp); } catch (_err) { /* ignore */ }
  }
}

function removeImageFiles(images) {
  for (const img of images || []) {
    const file = img && img.file;
    if (!file) continue;
    const fp = path.join(UPLOADS_DIR, path.basename(file));
    try { fs.unlinkSync(fp); } catch (_err) { /* ignore */ }
  }
}

function nextPropertyId(properties) {
  const max = properties.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
  return max + 1;
}

admin.post("/listings", upload.array("newImages", 20), verifyCsrf, (req, res) => {
  const properties = loadProperties();
  const { errors, data } = parseListingBody(req.body, null);
  if (Object.keys(errors).length) {
    deleteUploadedFiles(req.files);
    return res.status(422).render("admin/listings/form", {
      adminBase: ADMIN_PATH,
      csrfToken: req.adminSession.csrfToken,
      flash: { type: "error", text: "Please fix the highlighted fields." },
      pageTitle: "Add listing",
      property: { ...data, images: [] },
      formAction: `${ADMIN_PATH}/listings`,
      errors,
      currentPath: req.path,
      settings: res.locals.settings,
      formatPrice, formatArea, whatsappLink, normalizeImages, coverImage,
    });
  }

  const uploaded = (req.files || []).map((file) => ({
    id: uid("img"),
    url: `/uploads/${file.filename}`,
    thumbUrl: `/uploads/${file.filename}`,
    alt: data.title,
    file: file.filename,
  }));

  const property = {
    id: nextPropertyId(properties),
    slug: uniqueSlug(data.title, properties),
    ...data,
    images: uploaded,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  properties.unshift(property);
  saveProperties(properties);
  setFlash(req.adminSession, "success", "Listing created.");
  return res.redirect(`${ADMIN_PATH}/listings`);
});

admin.get("/listings/:id/edit", (req, res) => {
  const properties = loadProperties();
  const property = properties.find((p) => String(p.id) === String(req.params.id));
  if (!property) {
    setFlash(req.adminSession, "error", "Listing not found.");
    return res.redirect(`${ADMIN_PATH}/listings`);
  }
  adminRender(res, "admin/listings/form", {
    pageTitle: "Edit listing",
    property: propertyForView(property),
    formAction: `${ADMIN_PATH}/listings/${property.id}/update`,
    errors: {},
  });
});

function pickImagesForUpdate(existingImages, body, title) {
  const normalized = normalizePropertyImages(existingImages, title);
  const removeSet = new Set(String(body.removeImages || "").split(",").map((s) => s.trim()).filter(Boolean));
  const kept = normalized.filter((img) => !removeSet.has(String(img.id)));
  const removed = normalized.filter((img) => removeSet.has(String(img.id)));

  const order = String(body.imageOrder || "").split(",").map((s) => s.trim()).filter(Boolean);
  const byId = new Map(kept.map((img) => [String(img.id), img]));
  const ordered = [];
  for (const id of order) {
    const img = byId.get(id);
    if (img) { ordered.push(img); byId.delete(id); }
  }
  // append any kept images not mentioned (safety)
  for (const img of kept) {
    if (byId.has(String(img.id))) ordered.push(img);
  }

  // alt text updates: alt[<id>] (urlencoded extended gives body.alt object; multer gives flat keys)
  const altMap = (body.alt && typeof body.alt === "object") ? body.alt : {};
  for (const img of ordered) {
    let v = altMap[img.id];
    if (v === undefined) v = body[`alt[${img.id}]`];
    if (typeof v === "string") img.alt = safeText(v, 160) || title;
  }
  return { ordered, removed };
}

admin.post("/listings/:id/update", upload.array("newImages", 20), verifyCsrf, (req, res) => {
  const properties = loadProperties();
  const idx = properties.findIndex((p) => String(p.id) === String(req.params.id));
  if (idx === -1) {
    deleteUploadedFiles(req.files);
    setFlash(req.adminSession, "error", "Listing not found.");
    return res.redirect(`${ADMIN_PATH}/listings`);
  }
  const existing = properties[idx];
  const { errors, data } = parseListingBody(req.body, existing);
  if (Object.keys(errors).length) {
    deleteUploadedFiles(req.files);
    const attempted = { ...existing, ...data, images: normalizePropertyImages(existing.images, data.title || existing.title) };
    return res.status(422).render("admin/listings/form", {
      adminBase: ADMIN_PATH,
      csrfToken: req.adminSession.csrfToken,
      flash: { type: "error", text: "Please fix the highlighted fields." },
      pageTitle: "Edit listing",
      property: attempted,
      formAction: `${ADMIN_PATH}/listings/${existing.id}/update`,
      errors,
      currentPath: req.path,
      settings: res.locals.settings,
      formatPrice, formatArea, whatsappLink, normalizeImages, coverImage,
    });
  }

  const { ordered, removed } = pickImagesForUpdate(existing.images, req.body, data.title);
  const uploaded = (req.files || []).map((file) => ({
    id: uid("img"),
    url: `/uploads/${file.filename}`,
    thumbUrl: `/uploads/${file.filename}`,
    alt: data.title,
    file: file.filename,
  }));

  // delete removed local files
  removeImageFiles(removed);

  const slug = existing.title === data.title ? existing.slug : uniqueSlug(data.title, properties, existing.id);
  properties[idx] = {
    ...existing,
    ...data,
    slug,
    images: [...ordered, ...uploaded],
    updatedAt: new Date().toISOString(),
    createdAt: existing.createdAt || new Date().toISOString(),
  };
  saveProperties(properties);
  setFlash(req.adminSession, "success", "Listing saved.");
  return res.redirect(`${ADMIN_PATH}/listings`);
});

admin.post("/listings/:id/delete", express.urlencoded({ extended: false }), verifyCsrf, (req, res) => {
  const properties = loadProperties();
  const idx = properties.findIndex((p) => String(p.id) === String(req.params.id));
  if (idx === -1) {
    setFlash(req.adminSession, "error", "Listing not found.");
    return res.redirect(`${ADMIN_PATH}/listings`);
  }
  const [removed] = properties.splice(idx, 1);
  removeImageFiles(normalizePropertyImages(removed.images, removed.title));
  saveProperties(properties);
  setFlash(req.adminSession, "success", "Listing deleted.");
  return res.redirect(`${ADMIN_PATH}/listings`);
});

admin.get("/inquiries", (req, res) => {
  const inquiries = loadInquiries()
    .map((i) => ({ status: "new", ...i }))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const props = loadProperties();
  const bySlug = new Map(props.map((p) => [p.slug, p.title]));
  const enriched = inquiries.map((i) => ({
    ...i,
    propertyTitle: i.propertySlug ? (bySlug.get(i.propertySlug) || i.propertySlug) : "",
  }));
  adminRender(res, "admin/inquiries/index", { pageTitle: "Inquiries", inquiries: enriched });
});

admin.post("/inquiries/:id/status", express.urlencoded({ extended: false }), verifyCsrf, (req, res) => {
  const id = String(req.params.id);
  const status = safeText(req.body.status, 20);
  const allowed = ["new", "contacted", "closed"];
  const inquiries = loadInquiries();
  const idx = inquiries.findIndex((i) => String(i.id) === id);
  if (idx === -1) {
    setFlash(req.adminSession, "error", "Inquiry not found.");
    return res.redirect(`${ADMIN_PATH}/inquiries`);
  }
  if (!allowed.includes(status)) {
    setFlash(req.adminSession, "error", "Invalid status.");
    return res.redirect(`${ADMIN_PATH}/inquiries`);
  }
  inquiries[idx].status = status;
  inquiries[idx].updatedAt = new Date().toISOString();
  saveInquiries(inquiries);
  setFlash(req.adminSession, "success", "Inquiry status updated.");
  return res.redirect(`${ADMIN_PATH}/inquiries`);
});

admin.get("/settings", (req, res) => {
  // show file settings merged with env for display, but save to file
  const settings = loadSettings();
  adminRender(res, "admin/settings", { pageTitle: "Site settings", settings });
});

admin.post("/settings", express.urlencoded({ extended: false }), verifyCsrf, (req, res) => {
  const current = readJson(SETTINGS_FILE, {});
  const services = parseServices(req.body);
  const next = {
    ...current,
    siteName: safeText(req.body.siteName, 80) || current.siteName || "Property Dealer",
    siteUrl: safeText(req.body.siteUrl, 300) || current.siteUrl || "",
    tagline: safeText(req.body.tagline, 160),
    heroTitle: safeText(req.body.heroTitle, 120),
    aboutText: safeText(req.body.aboutText, 20000),
    phone: safeText(req.body.phone, 60),
    whatsappNumber: safeText(req.body.whatsappNumber, 60),
    email: safeText(req.body.email, 200),
    address: safeText(req.body.address, 500),
    googleMapsEmbedUrl: safeText(req.body.googleMapsEmbedUrl, 2000),
    logoUrl: safeText(req.body.logoUrl, 1000),
    services,
  };

  // Basic validation
  const errors = [];
  if (next.siteUrl && !isValidHttpUrl(next.siteUrl)) errors.push("Website address must be a valid URL.");
  if (next.googleMapsEmbedUrl && !isValidHttpUrl(next.googleMapsEmbedUrl)) errors.push("Google Maps embed URL must be a valid URL.");
  if (next.logoUrl && !isValidHttpUrl(next.logoUrl)) errors.push("Logo URL must be a valid URL.");
  if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) errors.push("Email must be valid.");
  if (errors.length) {
    setFlash(req.adminSession, "error", errors[0]);
    return res.status(422).render("admin/settings", {
      adminBase: ADMIN_PATH,
      csrfToken: req.adminSession.csrfToken,
      flash: { type: "error", text: errors[0] },
      pageTitle: "Site settings",
      settings: next,
      currentPath: req.path,
    });
  }

  writeJson(SETTINGS_FILE, next);
  setFlash(req.adminSession, "success", "Settings saved.");
  return res.redirect(`${ADMIN_PATH}/settings`);
});

app.use(ADMIN_PATH, admin);

app.use((req, res) => {
  res.status(404).render("pages/404");
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Admin: http://localhost:${PORT}${ADMIN_PATH}/login`);
});
