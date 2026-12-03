(function () {
  'use strict';

  var LOADER_ID = 'bcp-qr-lookup-loading';
  var STYLE_ID = 'bcp-qr-lookup-style';
  var finishWatcher = 0;
  var removeTimer = 0;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '#bcp-qr-lookup-loading{position:fixed;inset:0;z-index:100000;background:#fff;display:flex;align-items:center;justify-content:center;opacity:1;transition:opacity .18s ease}' +
      '#bcp-qr-lookup-loading.bcp-qr-loading-finished{opacity:0;pointer-events:none}' +
      '#bcp-qr-lookup-loading .bcp-qr-loader{position:relative;width:19vw;height:19vw;max-width:92px;max-height:92px;min-width:68px;min-height:68px}' +
      '#bcp-qr-lookup-loading .bcp-qr-ring{position:absolute;inset:0;border:solid min(1.2vw,6px) #fff;border-top-color:#ff7800;border-radius:50%;animation:bcpQrSpin 1s linear infinite}' +
      '#bcp-qr-lookup-loading img{position:absolute;inset:0;margin:auto;width:50%;height:50%;object-fit:contain}' +
      '@keyframes bcpQrSpin{to{transform:rotate(360deg)}}';
    document.head.appendChild(style);
  }

  function showLoading() {
    if (removeTimer) {
      clearTimeout(removeTimer);
      removeTimer = 0;
    }
    if (finishWatcher) {
      cancelAnimationFrame(finishWatcher);
      finishWatcher = 0;
    }
    ensureStyle();
    var existing = document.getElementById(LOADER_ID);
    if (existing) {
      existing.classList.remove('bcp-qr-loading-finished');
      return existing;
    }
    var overlay = document.createElement('div');
    overlay.id = LOADER_ID;
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-label', 'Buscando datos del código QR');
    overlay.innerHTML =
      '<div class="bcp-qr-loader">' +
        '<div class="bcp-qr-ring"></div>' +
        '<img src="/assets/lg_favicon_light.svg" alt="">' +
      '</div>';
    document.body.appendChild(overlay);
    return overlay;
  }

  function removeLoading() {
    if (removeTimer) {
      clearTimeout(removeTimer);
      removeTimer = 0;
    }
    if (finishWatcher) {
      cancelAnimationFrame(finishWatcher);
      finishWatcher = 0;
    }
    var overlay = document.getElementById(LOADER_ID);
    if (overlay) overlay.remove();
  }

  function finishLoading() {
    var overlay = document.getElementById(LOADER_ID);
    if (!overlay) return;
    overlay.classList.add('bcp-qr-loading-finished');
    removeTimer = setTimeout(removeLoading, 220);
  }

  function scannerIsStillVisible() {
    var onScannerRoute = /\/qrcode\/?$/.test(location.pathname);
    return onScannerRoute || Boolean(document.querySelector('app-qrcode'));
  }

  function amountScreenIsReady() {
    var params = new URLSearchParams(location.search);
    var isQrAmount = params.get('qr') === 'true' || params.get('qr') === '1';
    if (isQrAmount) {
      return Boolean(
        document.querySelector('#bcp-bank-transfer-flow .bt-page') &&
        document.querySelector('#bcp-bank-transfer-flow .bt-amount') &&
        !document.querySelector('app-monto')
      );
    }
    return Boolean(document.querySelector('app-monto .bienvenida-box') && document.querySelector('app-monto input#nombre'));
  }

  function prepareManualQrEntry() {
    var input = document.querySelector('#bcp-bank-transfer-flow .bt-name') || document.querySelector('app-monto input#nombre');
    if (!input || String(input.value || '').indexOf('\u200b') < 0) return;
    input.value = '';
    input.setAttribute('placeholder', 'Ingresa el nombre');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function hideLoading() {
    if (!document.getElementById(LOADER_ID)) return;

    if (finishWatcher) cancelAnimationFrame(finishWatcher);
    var started = Date.now();
    function waitForNextScreen() {
      if (amountScreenIsReady()) {
        finishWatcher = 0;
        prepareManualQrEntry();
        removeTimer = setTimeout(function () {
          requestAnimationFrame(finishLoading);
        }, 120);
        return;
      }
      // Respaldo por si otra ruta distinta recibe el resultado.
      if (!scannerIsStillVisible() && Date.now() - started > 1200) {
        finishWatcher = 0;
        finishLoading();
        return;
      }
      if (Date.now() - started > 15000) {
        removeLoading();
        return;
      }
      finishWatcher = requestAnimationFrame(waitForNextScreen);
    }
    finishWatcher = requestAnimationFrame(waitForNextScreen);
  }

  window.BCPQrFlow = {
    showLoading: showLoading,
    hideLoading: hideLoading
  };

  window.addEventListener('popstate', function () { setTimeout(hideLoading, 0); });
  window.addEventListener('pagehide', removeLoading);
})();
