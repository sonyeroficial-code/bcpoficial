(function () {
  "use strict";

  var CONFIG_KEY = "ypfks-app-config";
  var PLATFORM_KEY = "app-platform-mode";

  function readConfig() {
    try {
      return JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function readMode() {
    var saved = localStorage.getItem(PLATFORM_KEY);
    if (saved === "iphone" || saved === "android") return saved;
    return readConfig().iosMode === true ? "iphone" : "android";
  }

  function saveMode(mode) {
    var config = readConfig();
    config.iosMode = mode === "iphone";
    localStorage.setItem(PLATFORM_KEY, mode);
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    localStorage.setItem("ios-mode", JSON.stringify(config.iosMode));
    document.documentElement.setAttribute("data-platform", mode);
  }

  function clean(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function maskPhone(value) {
    var digits = String(value || "").replace(/\D/g, "");
    return digits.length >= 3 ? "*** *** " + digits.slice(-3) : value;
  }

  function updateReceipt() {
    var receipt = document.getElementById("recibo-content");
    if (!receipt) return;

    receipt.querySelectorAll(".box").forEach(function (row) {
      var title = clean(row.querySelector(":scope > span")?.textContent).toLowerCase();
      if (title !== "enviado a") return;

      var values = row.querySelectorAll(":scope > div > span");
      for (var index = 0; index < values.length; index += 1) {
        var current = clean(values[index].textContent);
        if (/^\*{3} \*{3} \d{3}$/.test(current)) break;
        if (current.replace(/\D/g, "").length >= 3) {
          values[index].textContent = maskPhone(current);
          break;
        }
      }
    });
  }

  function updateToggle(row) {
    var iphone = readMode() === "iphone";
    var subtitle = row.querySelector(".platform-mode-sub");
    var toggle = row.querySelector(".platform-toggle");
    if (subtitle) subtitle.textContent = iphone ? "Activada · iPhone activo" : "Desactivada · Android activo";
    if (toggle) {
      toggle.classList.toggle("on", iphone);
      toggle.setAttribute("aria-pressed", String(iphone));
      toggle.setAttribute("aria-label", iphone ? "Desactivar versión iPhone" : "Activar versión iPhone");
    }
  }

  function addPlatformControl() {
    var account = document.querySelector("app-micuenta .content-area");
    if (!account || account.querySelector(".platform-mode-row")) return;

    var labels = account.querySelectorAll(".group-label");
    var settingsLabel = Array.from(labels).find(function (label) {
      return clean(label.textContent).toUpperCase() === "AJUSTES";
    });
    if (!settingsLabel) return;

    var row = document.createElement("div");
    row.className = "section-row platform-mode-row";
    row.innerHTML = '<div class="section-icon platform-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.2"></rect><path d="M10.5 5h3M11 18.5h2"></path></svg></div><div class="section-text"><span class="section-title">Versión iPhone</span><span class="section-sub platform-mode-sub"></span></div><button type="button" class="toggle platform-toggle"><span class="toggle-dot"></span></button>';
    settingsLabel.insertAdjacentElement("afterend", row);
    updateToggle(row);

    row.querySelector(".platform-toggle").addEventListener("click", function () {
      saveMode(readMode() === "iphone" ? "android" : "iphone");
      updateToggle(row);
      updateReceipt();
    });
  }

  saveMode(readMode());
  var observer = new MutationObserver(function () {
    addPlatformControl();
    updateReceipt();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", function () {
    addPlatformControl();
    updateReceipt();
  });

  document.addEventListener("click", function (event) {
    if (!event.target.closest(".ios-toggle")) return;
    setTimeout(function () {
      var mode = readConfig().iosMode === true ? "iphone" : "android";
      saveMode(mode);
      var row = document.querySelector(".platform-mode-row");
      if (row) updateToggle(row);
    }, 0);
  }, true);
})();
