(function () {
  "use strict";

  var STORAGE_KEY = "color-scheme";
  var metaEl = document.querySelector('meta[name="color-scheme"]');
  if (!metaEl) return;

  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function readStored() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      return val === "light" || val === "dark" ? val : null;
    } catch (_err) {
      return null;
    }
  }

  function applyContent(value) {
    metaEl.setAttribute("content", value === "light" || value === "dark" ? value : "light dark");
  }

  function getSystemScheme() {
    return darkQuery.matches ? "dark" : "light";
  }

  function getRenderedScheme() {
    var content = metaEl.getAttribute("content");
    if (content === "light" || content === "dark") {
      return content;
    }
    return getSystemScheme();
  }

  function toggleTheme() {
    var sys = getSystemScheme();
    var rendered = getRenderedScheme();
    var target = rendered === "dark" ? "light" : "dark";

    if (target === sys) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_err) {
        /* ignore storage restrictions */
      }
      applyContent("light dark");
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch (_err) {
        /* ignore storage restrictions */
      }
      applyContent(target);
    }
  }

  var initial = readStored();
  if (initial) {
    applyContent(initial);
  }

  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", toggleTheme);
  });

  window.addEventListener("storage", function (ev) {
    if (ev.key !== STORAGE_KEY) return;
    applyContent(ev.newValue === "light" || ev.newValue === "dark" ? ev.newValue : "light dark");
  });
})();
