// Shared formatting helpers.
// BACKEND: copy these into your server utils and register them in app.locals,
// so every EJS view can call formatPrice(), formatArea(), and whatsappLink().

const numberFormat = new Intl.NumberFormat("en-IN"); // 85,00,000 style grouping

/**
 * formatPrice(8500000)              -> "৳ 85,00,000"
 * formatPrice(25000, "rent")        -> "৳ 25,000 / month"
 * formatPrice(null)                 -> "Price on request"
 */
function formatPrice(amount, purpose) {
  if (amount === null || amount === undefined) return "Price on request";
  const text = `৳ ${numberFormat.format(amount)}`;
  return purpose === "rent" ? `${text} / month` : text;
}

function formatArea(sqft) {
  return sqft ? `${numberFormat.format(sqft)} sq ft` : "";
}

/** whatsappLink("8801712345678", "Hello") -> https://wa.me/8801712345678?text=Hello */
function whatsappLink(number, text = "") {
  const digits = String(number).replace(/\D/g, "");
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${digits}${query}`;
}

/**
 * Accepts strings or { url, thumbUrl, alt } objects and returns a clean array.
 * BACKEND: send objects with url and thumbUrl. Strings are accepted for compatibility.
 */
function normalizeImages(images, fallbackAlt = "") {
  const list = Array.isArray(images) ? images : images ? [images] : [];
  return list
    .map((img) =>
      typeof img === "string"
        ? { url: img, thumb: img, alt: fallbackAlt }
        : {
          url: img.url,
          thumb: img.thumbUrl || img.url,
          alt: img.alt || fallbackAlt,
        }
    )
    .filter((img) => img.url);
}

/** The first image is the cover. The admin controls the order. */
function coverImage(images) {
  return normalizeImages(images)[0]?.url || "/img/placeholder.svg";
}

module.exports = { formatPrice, formatArea, whatsappLink, normalizeImages, coverImage };