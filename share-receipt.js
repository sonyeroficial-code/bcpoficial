(function () {
  "use strict";

  function clean(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function isReceiptShare(target) {
    if (!(target instanceof Element)) return false;
    var option = target.closest("app-constancia .descom > div");
    return Boolean(option && clean(option.textContent) === "Compartir");
  }

  document.addEventListener("click", function (event) {
    if (!isReceiptShare(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
})();
