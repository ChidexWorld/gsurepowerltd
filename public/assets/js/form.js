/**
 * Contact form: submits to the /api/contact serverless function as JSON
 * and reports the outcome in the #formStatus live region.
 */
(() => {
  "use strict";

  const form = document.querySelector("#contactForm");
  const status = document.querySelector("#formStatus");
  if (!form || !status) return;

  const button = form.querySelector(".submit-btn");
  const FALLBACK_ERROR = "We could not send the enquiry right now. Please call or WhatsApp G-Sure Power.";

  const showStatus = (message, isError = false) => {
    status.className = isError ? "notice error" : "notice";
    status.textContent = message;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    showStatus("Sending your enquiry…");
    button.disabled = true;

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok === false) throw new Error(data.message || FALLBACK_ERROR);

      form.reset();
      showStatus("Thank you. Your enquiry has been sent. G-Sure Power Ltd will contact you shortly.");
    } catch (error) {
      showStatus(error instanceof TypeError ? FALLBACK_ERROR : error.message, true);
    } finally {
      button.disabled = false;
    }
  });
})();
