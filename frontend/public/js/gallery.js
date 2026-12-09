// Image slider for the property detail page (Alpine.js component).
// BACKEND: image URLs come from property.images[] (see BACKEND-HANDOFF.md).
// Usage in EJS: <div x-data="gallery" data-images='["url1","url2"]'>
document.addEventListener("alpine:init", function () {
  Alpine.data("gallery", function () {
    return {
      images: [],
      index: 0,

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
    };
  });
});