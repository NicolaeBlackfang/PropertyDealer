// Global UI behavior.
// The mobile menu is handled by Alpine in header.ejs.
// This file handles scroll-reveal animations for elements with [data-reveal].
// BACKEND: no backend calls here.
document.addEventListener("DOMContentLoaded", function () {
  var items = document.querySelectorAll("[data-reveal]");

  if (!("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("is-visible"); });
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  items.forEach(function (el) { observer.observe(el); });
});