// Image slider for the property detail page (Alpine.js component).
// Supports buttons, thumbnails, keyboard arrows, and touch swipe.
// BACKEND: data-images is a JSON array of { url, thumb, alt }, set by normalizeImages().
document.addEventListener("alpine:init", function () {
  Alpine.data("gallery", function () {
    return {
      images: [],
      index: 0,
      startX: null,

      init() {
        try {
          this.images = JSON.parse(this.$el.dataset.images || "[]");
        } catch (e) {
          this.images = [];
        }
      },
      next() {
        if (this.images.length) this.index = (this.index + 1) % this.images.length;
      },
      prev() {
        if (this.images.length)
          this.index = (this.index - 1 + this.images.length) % this.images.length;
      },
      go(i) {
        this.index = i;
      },
      touchStart(e) {
        this.startX = e.touches[0].clientX;
      },
      touchEnd(e) {
        if (this.startX === null) return;
        const dx = e.changedTouches[0].clientX - this.startX;
        if (Math.abs(dx) > 40) dx < 0 ? this.next() : this.prev();
        this.startX = null;
      },
    };
  });
});