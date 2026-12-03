(function () {
  "use strict";

  var CONFIG_KEY = "ypfks-app-config";
  var PLATFORM_KEY = "app-platform-mode";
  var androidScreenHeight = 0;

  function readConfig() {
    try {
      return JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function detectMode() {
    var userAgent = navigator.userAgent || "";
    var platform = navigator.userAgentData?.platform || navigator.platform || "";
    var touchPoints = navigator.maxTouchPoints || 0;
    var capacitorPlatform = window.Capacitor?.getPlatform?.();

    if (capacitorPlatform === "ios") return "iphone";
    if (capacitorPlatform === "android") return "android";
    if (/iPhone|iPad|iPod/i.test(userAgent)) return "iphone";
    if (/iOS/i.test(platform)) return "iphone";
    if (/Mac/i.test(platform) && touchPoints > 1) return "iphone";
    return "android";
  }

  function saveMode(mode) {
    var config = readConfig();
    config.iosMode = mode === "iphone";
    localStorage.setItem(PLATFORM_KEY, mode);
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    localStorage.setItem("ios-mode", JSON.stringify(config.iosMode));
    document.documentElement.setAttribute("data-platform", mode);
  }

  function useAndroidOverlayKeyboard(mode) {
    if (mode !== "android") return;

    var viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) return;

    var content = viewport.getAttribute("content") || "width=device-width, initial-scale=1.0";
    content = content.replace(/\s*,?\s*interactive-widget\s*=\s*[^,\s]+/gi, "");
    viewport.setAttribute("content", content.replace(/\s*,\s*$/, "") + ", interactive-widget=overlays-content");
  }

  function captureAndroidScreenHeight(force) {
    if (document.documentElement.getAttribute("data-platform") !== "android") return;
    if (!force && document.documentElement.classList.contains("android-keyboard-open")) return;

    var height = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
    if (!height) return;

    androidScreenHeight = height;
    document.documentElement.style.setProperty("--android-screen-height", height + "px");
  }

  function installAndroidKeyboardLock() {
    document.addEventListener("focusin", function (event) {
      if (document.documentElement.getAttribute("data-platform") !== "android") return;
      if (!event.target.matches("input, textarea, select, [contenteditable='true']")) return;

      if (!androidScreenHeight) captureAndroidScreenHeight(true);
      document.documentElement.classList.add("android-keyboard-open");
    });

    document.addEventListener("focusout", function () {
      if (document.documentElement.getAttribute("data-platform") !== "android") return;

      window.setTimeout(function () {
        var focused = document.activeElement;
        if (focused && focused.matches("input, textarea, select, [contenteditable='true']")) return;
        document.documentElement.classList.remove("android-keyboard-open");
        window.setTimeout(function () {
          captureAndroidScreenHeight(true);
        }, 300);
      }, 80);
    });

    window.addEventListener("resize", function () {
      captureAndroidScreenHeight(false);
    });

    window.addEventListener("orientationchange", function () {
      document.documentElement.classList.remove("android-keyboard-open");
      window.setTimeout(function () {
        captureAndroidScreenHeight(true);
      }, 350);
    });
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

  function installAndroidCheckAnimation() {
    if (document.documentElement.getAttribute("data-platform") !== "android") return;

    var check = document.querySelector("app-constancia #bm.log");
    if (!check || check.querySelector(".android-check-animation")) return;

    var svgNamespace = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNamespace, "svg");
    svg.setAttribute("class", "android-check-animation");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("aria-hidden", "true");

    var ring = document.createElementNS(svgNamespace, "circle");
    ring.setAttribute("class", "android-check-ring");
    ring.setAttribute("cx", "32");
    ring.setAttribute("cy", "32");
    ring.setAttribute("r", "26");
    ring.setAttribute("pathLength", "1");

    var tick = document.createElementNS(svgNamespace, "path");
    tick.setAttribute("class", "android-check-tick");
    tick.setAttribute("d", "M18 33 L28 43 L47 22");
    tick.setAttribute("pathLength", "1");

    svg.append(ring, tick);
    check.appendChild(svg);
  }

  function removeManualControls() {
    document.querySelectorAll(".platform-mode-row").forEach(function (row) {
      row.remove();
    });
  }

  function syncDetectedMode() {
    var mode = detectMode();
    saveMode(mode);
    useAndroidOverlayKeyboard(mode);
    captureAndroidScreenHeight(false);
    removeManualControls();
    updateReceipt();
    installAndroidCheckAnimation();
  }

  installAndroidKeyboardLock();
  syncDetectedMode();
  var observer = new MutationObserver(function () {
    removeManualControls();
    updateReceipt();
    installAndroidCheckAnimation();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", function () {
    syncDetectedMode();
  });
  window.addEventListener("pageshow", syncDetectedMode);
})();
