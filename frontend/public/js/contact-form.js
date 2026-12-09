// Inquiry form: client-side validation, then POST /contact as JSON.
// Used by the contact page and the property detail sidebar.
// BACKEND: endpoint contract is in frontend/docs/BACKEND-HANDOFF.md (section 5).
(function () {
  var PHONE_RE = /^(\+?880|0)?1[3-9]\d{8}$/; // Bangladeshi mobile, spaces and dashes removed first
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function validate(data) {
    var errors = {};
    if (!data.name || data.name.trim().length < 2) {
      errors.name = "Please enter your name.";
    }
    if (!PHONE_RE.test((data.phone || "").replace(/[\s-]/g, ""))) {
      errors.phone = "Enter a valid Bangladeshi mobile number.";
    }
    if (data.email && !EMAIL_RE.test(data.email)) {
      errors.email = "Enter a valid email address.";
    }
    if (!data.message || data.message.trim().length < 10) {
      errors.message = "Message should be at least 10 characters.";
    }
    return errors;
  }

  function showErrors(form, errors) {
    form.querySelectorAll("[data-error-for]").forEach(function (el) {
      var msg = errors[el.dataset.errorFor] || "";
      el.textContent = msg;
      el.hidden = !msg;
    });
    var firstField = Object.keys(errors)[0];
    if (firstField && form.elements[firstField]) form.elements[firstField].focus();
  }

  function setStatus(form, text, type) {
    var status = form.querySelector("[data-form-status]");
    if (!status) return;
    status.textContent = text;
    status.className =
      "min-h-[1.25rem] text-sm " +
      (type === "success" ? "text-green-700" : type === "error" ? "text-red-600" : "");
  }

  function handleSubmit(form) {
    return async function (event) {
      event.preventDefault();
      showErrors(form, {});
      setStatus(form, "", "");

      var data = Object.fromEntries(new FormData(form).entries());
      var errors = validate(data);
      if (Object.keys(errors).length) {
        showErrors(form, errors);
        return;
      }

      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;

      try {
        var res = await fetch("/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data),
        });
        var body = await res.json().catch(function () { return {}; });

        if (res.ok && body.ok) {
          form.reset();
          setStatus(form, "Thank you! We will contact you shortly.", "success");
        } else if (res.status === 422 && body.errors) {
          showErrors(form, body.errors);
        } else {
          setStatus(form, "Something went wrong. Please call or WhatsApp us.", "error");
        }
      } catch (err) {
        setStatus(form, "Network error. Please try again.", "error");
      } finally {
        button.disabled = false;
      }
    };
  }

  document.querySelectorAll("[data-inquiry-form]").forEach(function (form) {
    form.addEventListener("submit", handleSubmit(form));
  });
})();