(function () {
  "use strict";

  var STORAGE_KEY = "yara-recibo-promo-siguiente";
  var processed = new WeakSet();

  function addStyles() {
    if (document.getElementById("yara-promo-rotation-styles")) return;

    var style = document.createElement("style");
    style.id = "yara-promo-rotation-styles";
    style.textContent = [
      ".novedad.promo-rotation-card{box-sizing:border-box;min-height:10vh;height:10vh;padding:.7vh 1.5vh!important;margin:3vh!important;display:flex!important;align-items:center!important;justify-content:space-between!important;overflow:hidden}",
      ".novedad.promo-rotation-card .promo-copy{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;height:100%;margin:0;padding:0 1vh}",
      ".novedad.promo-rotation-card .promo-title,.novedad.promo-rotation-card .promo-subtitle{display:block!important;margin:0!important;padding:0!important;text-align:left!important;line-height:1.18!important;white-space:normal}",
      ".novedad.promo-rotation-card .promo-title{font-size:1.72vh!important;font-weight:600!important}",
      ".novedad.promo-rotation-card .promo-subtitle{font-size:1.48vh!important;font-weight:400!important;margin-top:.65vh!important}",
      ".novedad.promo-rotation-card .promo-image{display:block!important;flex:0 0 auto;width:8.7vh!important;height:8.7vh!important;max-width:27%!important;object-fit:contain!important;transform:none!important;margin:0!important}",
      ".novedad.promo-rotation-card.promo-warda{background:#f3f7fd!important;border:1px solid #edf2fa}",
      ".novedad.promo-rotation-card.promo-warda .promo-title,.novedad.promo-rotation-card.promo-warda .promo-subtitle{color:#003c8f!important}",
      ".novedad.promo-rotation-card.promo-qore{background:#062b7c!important}",
      ".novedad.promo-rotation-card.promo-qore .promo-title,.novedad.promo-rotation-card.promo-qore .promo-subtitle{color:#fff!important}",
      ".novedad.promo-rotation-card .promo-arrow{flex:0 0 auto;color:#fff;font-family:Arial,sans-serif;font-size:4.2vh;line-height:1;margin-left:.5vh;font-weight:300}",
      "@media (max-width:360px){.novedad.promo-rotation-card .promo-title{font-size:1.58vh!important}.novedad.promo-rotation-card .promo-subtitle{font-size:1.36vh!important}.novedad.promo-rotation-card .promo-image{width:8vh!important;height:8vh!important}}"
    ].join("");
    document.head.appendChild(style);
  }

  function getPromoIndex() {
    var index = Number.parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);
    if (!Number.isFinite(index) || index < 0 || index > 2) index = 0;
    localStorage.setItem(STORAGE_KEY, String((index + 1) % 3));
    return index;
  }

  function addText(copy, className, value) {
    var span = document.createElement("span");
    span.className = className;
    span.textContent = value;
    copy.appendChild(span);
  }

  function renderPromo(card, index) {
    if (index === 0) return;

    card.replaceChildren();
    card.classList.add("promo-rotation-card");

    var copy = document.createElement("div");
    copy.className = "promo-copy";
    var image = document.createElement("img");
    image.className = "promo-image";
    image.alt = "";

    if (index === 1) {
      card.classList.add("promo-warda");
      addText(copy, "promo-title", "Ya yapeaste, ahora ¡Warda!");
      addText(copy, "promo-subtitle", "Gana hasta S/20 sin sorteos.");
      image.src = "/assets/promo-warda.png";
      card.append(copy, image);
      return;
    }

    card.classList.add("promo-qore");
    addText(copy, "promo-title", "Dsctos para disfrutar, Puntos Qore para pagar");
    addText(copy, "promo-subtitle", "Descubre más aquí");
    image.src = "/assets/promo-qore.png";
    var arrow = document.createElement("span");
    arrow.className = "promo-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "›";
    card.append(copy, image, arrow);
  }

  function scan() {
    var cards = document.querySelectorAll(".novedad");
    for (var i = 0; i < cards.length; i += 1) {
      var card = cards[i];
      if (processed.has(card)) continue;
      if (!card.textContent || card.textContent.indexOf("Protege tus tarjetas") === -1) continue;
      processed.add(card);
      renderPromo(card, getPromoIndex());
    }
  }

  addStyles();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan, { once: true });
  } else {
    scan();
  }
})();
