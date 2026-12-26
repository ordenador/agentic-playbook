(function () {
  "use strict";

  const key = "color-scheme";
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;

  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.addEventListener("click", () => {
      meta.content = meta.content === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(key, meta.content);
      } catch {
        // The toggle still works when storage is disabled.
      }
    });
  });

  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      meta.content = event.newValue === "dark" ? "dark" : "light";
    }
  });
})();
