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

module.exports = { formatPrice, formatArea, whatsappLink };