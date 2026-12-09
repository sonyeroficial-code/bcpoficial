(function () {
  'use strict';

  // La aplicación carga sus archivos localmente y solo permite las conexiones
  // de autenticación necesarias para crear cuentas e iniciar sesión.
  const originalFetch = window.fetch.bind(window);
  const allowedRemoteOrigins = new Set([
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://firestore.googleapis.com',
    'https://zsbtgznbqsbkqbpfnume.supabase.co'
  ]);

  function resolveUrl(input) {
    try {
      const value = typeof input === 'string' ? input : input && input.url;
      return new URL(value || '', window.location.href);
    } catch {
      return null;
    }
  }

  function isAllowedRequest(input, init) {
    const url = resolveUrl(input);
    if (!url) return false;

    const method = String(
      (init && init.method) || (input && input.method) || 'GET'
    ).toUpperCase();

    if (url.origin !== window.location.origin) {
      const isInfobipSmsApi = /^https:\/\/[a-z0-9.-]+\.api(?:-[a-z0-9-]+)?\.infobip\.com$/i.test(url.origin) &&
        url.pathname === '/sms/3/messages';
      return (allowedRemoteOrigins.has(url.origin) || isInfobipSmsApi) &&
        ['GET', 'POST', 'PATCH', 'DELETE'].includes(method);
    }

    if (method !== 'GET' && method !== 'HEAD') return false;

    return !/^\/(?:api|v1|rest|auth|graphql|realtime)(?:\/|$)/i.test(url.pathname);
  }

  window.fetch = function (input, init) {
    if (isAllowedRequest(input, init)) return originalFetch(input, init);
    return Promise.reject(new TypeError('Conexión externa desactivada'));
  };

  const OriginalXHR = window.XMLHttpRequest;
  window.XMLHttpRequest = class LocalOnlyXMLHttpRequest extends OriginalXHR {
    open(method, url) {
      if (!isAllowedRequest(url, { method })) {
        throw new DOMException('Conexión externa desactivada', 'SecurityError');
      }
      return super.open.apply(this, arguments);
    }
  };

  if (navigator.sendBeacon) {
    navigator.sendBeacon = function () { return false; };
  }

  window.WebSocket = class DisabledWebSocket {
    constructor() { throw new DOMException('Conexión externa desactivada', 'SecurityError'); }
  };

  window.EventSource = class DisabledEventSource {
    constructor() { throw new DOMException('Conexión externa desactivada', 'SecurityError'); }
  };

  window.__APP_CONFIG__ = Object.freeze({
    API_BASE_URL: '',
    DATABASE_DISABLED: false,
    OFFLINE_ONLY: false
  });
})();
