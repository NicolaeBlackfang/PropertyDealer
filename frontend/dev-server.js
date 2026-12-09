// PREVIEW ONLY. Renders the views with mock data so the UI can be checked in a browser.
// The backend developer replaces this with the real Express app.
// Delete this file (and the express/ejs dev dependencies) once the backend is live.
const path = require("path");
const express = require("express");
const { formatPrice, formatArea, whatsappLink, normalizeImages, coverImage } = require("./src/helpers");
const settings = require("./src/mock/settings.json");
const allProperties = require("./src/mock/properties.json");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Globals every view can use (the backend registers the same ones)
app.locals.settings = settings;
app.locals.formatPrice = formatPrice;
app.locals.formatArea = formatArea;
app.locals.whatsappLink = (text) => whatsappLink(settings.whatsappNumber, text);
app.locals.normalizeImages = normalizeImages;
app.locals.coverImage = coverImage;

app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

function filterProperties(list, q) {
  const location = (q.location || "").trim().toLowerCase();
  const min = Number(q.min) || 0;
  const max = Number(q.max) || Infinity;
  return list.filter(
    (p) =>
      (!q.purpose || p.purpose === q.purpose) &&
      (!q.type || p.type === q.type) &&
      (!location || p.location.toLowerCase().includes(location)) &&
      p.price >= min &&
      p.price <= max
  );
}

app.get("/", (req, res) => {
  res.render("pages/index", { featured: allProperties.filter((p) => p.featured) });
});

app.get("/properties", (req, res) => {
  const filters = {
    purpose: req.query.purpose || "",
    type: req.query.type || "",
    location: req.query.location || "",
    min: req.query.min || "",
    max: req.query.max || "",
  };
  const list = filterProperties(allProperties, filters);
  res.render("pages/properties", { properties: list, total: list.length, filters, pagination: null });
});

app.get("/properties/:slug", (req, res, next) => {
  const property = allProperties.find((p) => p.slug === req.params.slug);
  if (!property) return next();
  const related = allProperties.filter((p) => p.slug !== property.slug && p.type === property.type).slice(0, 3);
  res.render("pages/property-detail", { property, related });
});

app.get("/about", (req, res) => res.render("pages/about"));
app.get("/services", (req, res) => res.render("pages/services"));
app.get("/contact", (req, res) => res.render("pages/contact", { propertySlug: req.query.property || "" }));

app.post("/contact", (req, res) => {
  const body = req.body || {};
  const name = (body.name || "").trim();
  const phone = (body.phone || "").replace(/[\s-]/g, "");
  const email = (body.email || "").trim();
  const message = (body.message || "").trim();

  const errors = {};
  if (name.length < 2) errors.name = "Please enter your name.";
  if (!/^(\+?880|0)?1[3-9]\d{8}$/.test(phone)) errors.phone = "Enter a valid Bangladeshi mobile number.";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (message.length < 10) errors.message = "Message should be at least 10 characters.";

  if (Object.keys(errors).length) return res.status(422).json({ ok: false, errors });

  console.log("[preview] inquiry received:", { name, phone, email, propertySlug: body.propertySlug });
  res.json({ ok: true });
});

app.use((req, res) => res.status(404).render("pages/404"));

app.listen(PORT, () => console.log(`Preview running at http://localhost:${PORT}`));