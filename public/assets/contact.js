(() => {
  document.querySelectorAll("form[data-contact-form]").forEach((form) => {
    const status = form.querySelector("[data-form-status]");
    const submitButton = form.querySelector('button[type="submit"]');

    if (!status || !submitButton) {
      console.error("Contact form requires a status element and submit button.");
      return;
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      status.classList.remove("error", "success");
      status.textContent = "Sending your message…";
      submitButton.disabled = true;

      try {
        const response = await fetch(form.action, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });

        let result;
        try {
          result = await response.json();
        } catch {
          throw new Error("The contact service returned an invalid response. Please email Shiv directly.");
        }

        if (!response.ok) {
          throw new Error(result.message || "Your message could not be sent.");
        }

        status.classList.add("success");
        status.textContent = result.message;
        form.reset();
      } catch (error) {
        status.classList.add("error");
        status.textContent = error instanceof TypeError
          ? "The contact service is unavailable. Please email Shiv directly."
          : error.message;
      } finally {
        submitButton.disabled = false;
      }
    });
  });
})();
