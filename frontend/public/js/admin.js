// Admin behaviors. Loaded only by admin pages.
// BACKEND: no secrets here. All checks happen on the server.

// Confirm before destructive forms: <form data-confirm="Are you sure?">
document.addEventListener("submit", function (event) {
  var message = event.target.getAttribute && event.target.getAttribute("data-confirm");
  if (message && !window.confirm(message)) event.preventDefault();
});

// Auto-submit a select on change: <select data-autosubmit>
document.addEventListener("change", function (event) {
  var el = event.target;
  if (el.matches && el.matches("select[data-autosubmit]") && el.form) el.form.requestSubmit();
});

document.addEventListener("alpine:init", function () {
  // Photo list: drag to reorder, arrow buttons, remove.
  // Keeps two hidden fields in sync: imageOrder and removeImages.
  Alpine.data("imageSorter", function () {
    return {
      items: [],
      removed: [],
      dragIndex: null,

      init() {
        try {
          this.items = JSON.parse(this.$el.dataset.existing || "[]");
        } catch (e) {
          this.items = [];
        }
      },
      get order() {
        return this.items.map((img) => img.id).join(",");
      },
      get removedIds() {
        return this.removed.join(",");
      },
      move(from, to) {
        if (to < 0 || to >= this.items.length) return;
        const [item] = this.items.splice(from, 1);
        this.items.splice(to, 0, item);
      },
      remove(i) {
        this.removed.push(this.items[i].id);
        this.items.splice(i, 1);
      },
      dragStart(event, i) {
        this.dragIndex = i;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(i)); // Firefox needs this
      },
      drop(i) {
        if (this.dragIndex === null || this.dragIndex === i) return;
        this.move(this.dragIndex, i);
        this.dragIndex = null;
      },
    };
  });

  // Repeatable service rows: add and remove. Names are re-indexed on render.
  Alpine.data("repeater", function () {
    return {
      items: [],
      init() {
        try {
          this.items = JSON.parse(this.$el.dataset.existing || "[]");
        } catch (e) {
          this.items = [];
        }
      },
      add() {
        this.items.push({ title: "", description: "" });
      },
      remove(i) {
        this.items.splice(i, 1);
      },
    };
  });
});