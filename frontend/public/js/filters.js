// Listing filters: submit the GET form when a dropdown changes.
// The actual filtering happens on the server.
// BACKEND: GET /properties reads purpose, type, location, min, max from the query string.
// Later you can switch to fetch() without changing the markup.
document.addEventListener("DOMContentLoaded", function () {
  var form = document.querySelector("[data-filter-form]");
  if (!form) return;

  form.querySelectorAll("select").forEach(function (select) {
    select.addEventListener("change", function () {
      form.requestSubmit();
    });
  });
});