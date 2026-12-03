(function () {
  'use strict';

  var TRANSACTION_LOCK_MS = 7000;

  function currentPath() {
    return location.pathname.replace(/\/+$/, '') || '/';
  }

  function isTransactionRoute() {
    return /^\/(?:monto|confirmar|constancia)(?:\/|$)/.test(currentPath());
  }

  function transactionInProgress() {
    return Number(window.__bcpTransactionUntil || 0) > Date.now();
  }

  // El cambio monto -> preload -> voucher usa un temporizador de 3 segundos.
  // Marcamos ese lapso para que ningún bloqueo global mande la app al login.
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('button');
    if (!button || !isTransactionRoute()) return;
    var label = (button.textContent || '').trim();
    if (!/^(?:Siguiente|Confirmar)$/i.test(label)) return;

    if (transactionInProgress()) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      return;
    }

    window.__bcpTransactionUntil = Date.now() + TRANSACTION_LOCK_MS;
    button.setAttribute('aria-busy', 'true');
    button.style.pointerEvents = 'none';
    setTimeout(function () {
      if (!button.isConnected) return;
      button.removeAttribute('aria-busy');
      button.style.pointerEvents = '';
    }, TRANSACTION_LOCK_MS);
  }, true);

  function abrirBienvenida() {
    window.history.replaceState({ appLaunch: true }, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate', {
      state: { appLaunch: true }
    }));
  }

  var LAST_ROUTE_KEY = 'bcp-last-route-before-background';

  function saveCurrentRoute() {
    try {
      var route = location.pathname + location.search + location.hash;
      if (route.charAt(0) === '/' && route.indexOf('//') !== 0) sessionStorage.setItem(LAST_ROUTE_KEY, route);
    } catch (error) {}
  }

  function restoreLastRoute() {
    var route = '';
    try { route = sessionStorage.getItem(LAST_ROUTE_KEY) || ''; } catch (error) {}
    if (!route || route.charAt(0) !== '/' || route.indexOf('//') === 0) {
      abrirBienvenida();
      return;
    }
    try {
      window.history.replaceState({ appLaunch: true, restored: true }, '', route);
      window.dispatchEvent(new PopStateEvent('popstate', {
        state: { appLaunch: true, restored: true }
      }));
    } catch (error) {
      abrirBienvenida();
    }
  }

  // Restore the last screen after a reload; ordinary background/foreground
  // returns keep the current router state without redirecting to the welcome.
  restoreLastRoute();
  window.addEventListener('pagehide', saveCurrentRoute);
  window.addEventListener('popstate', saveCurrentRoute);
})();
