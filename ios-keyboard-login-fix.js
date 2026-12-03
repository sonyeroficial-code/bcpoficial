(function () {
  "use strict";

  function restoreLogin() {
    [80, 250, 500].forEach(function (delay) {
      window.setTimeout(function () {
        window.scrollTo(0, 0);
      }, delay);
    });
  }

  document.addEventListener("focusin", function (event) {
    if (!event.target.matches("input, textarea, select")) return;
    document.body.classList.add("ios-keyboard-open");
  });

  document.addEventListener("focusout", function () {
    window.setTimeout(function () {
      document.body.classList.remove("ios-keyboard-open");
    }, 250);
    restoreLogin();
  });

  window.addEventListener("orientationchange", restoreLogin);
})();
