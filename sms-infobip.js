(function () {
  "use strict";

  var STORAGE_PREFIX = "bcp-infobip-config-v1";
  var SENT_PREFIX = "bcp-infobip-sent-v1";
  var DEFAULT_BASE_URL = "x1zvn4.api.infobip.com";
  var DEFAULT_SENDER = "InfoSMS";
  var DEFAULT_TEMPLATE = "{codigo} {titular} te envió S/ {monto}";
  var processingRoute = "";

  function safeJson(value, fallback) {
    try { return JSON.parse(value); } catch (_) { return fallback; }
  }

  function currentClientId() {
    var session = safeJson(localStorage.getItem("user-data-xmwiizz"), {});
    var user = session && session.usuario ? session.usuario : {};
    return [user.seller_id || "sin-vendedor", user.username || "sin-usuario"]
      .join(":").replace(/[^a-zA-Z0-9:_-]/g, "_");
  }

  function storageKey() {
    return STORAGE_PREFIX + ":" + currentClientId();
  }

  function loadConfig() {
    var saved = safeJson(localStorage.getItem(storageKey()), {});
    return {
      enabled: !!(saved && saved.enabled),
      apiKey: String(saved && saved.apiKey || ""),
      activationToken: String(saved && saved.activationToken || ""),
      activatedAt: String(saved && saved.activatedAt || ""),
      credits: Number(saved && saved.credits || 0),
      baseUrl: String(saved && saved.baseUrl || DEFAULT_BASE_URL),
      sender: String(saved && saved.sender || DEFAULT_SENDER),
      template: String(saved && saved.template || DEFAULT_TEMPLATE)
    };
  }

  function saveConfig(config) {
    var clean = {
      enabled: !!config.enabled,
      apiKey: String(config.apiKey || "").trim(),
      activationToken: String(config.activationToken || "").trim(),
      activatedAt: String(config.activatedAt || ""),
      credits: Math.max(0, Number(config.credits || 0)),
      baseUrl: String(config.baseUrl || DEFAULT_BASE_URL).replace(/^https?:\/\//i, "").replace(/\/+$/, ""),
      sender: String(config.sender || DEFAULT_SENDER).trim() || DEFAULT_SENDER,
      template: String(config.template || DEFAULT_TEMPLATE)
    };
    localStorage.setItem(storageKey(), JSON.stringify(clean));
    return clean;
  }

  function normalizePhone(value) {
    var digits = String(value || "").replace(/\D/g, "");
    if (digits.indexOf("00") === 0) digits = digits.slice(2);
    if (digits.length === 9) digits = "51" + digits;
    if (!/^\d{10,15}$/.test(digits)) throw new Error("Número de celular no válido.");
    return digits;
  }

  function renderTemplate(template, values) {
    return String(template || DEFAULT_TEMPLATE).replace(
      /\{(codigo|titular|nombre|monto|numero)\}/g,
      function (_, key) { return values[key] == null ? "" : String(values[key]); }
    ).replace(/\s+/g, " ").trim();
  }

  function makeCode() {
    return String(Math.floor(Math.random() * 100000)).padStart(5, "0");
  }

  function apiErrorMessage(response, data) {
    var detail = data && data.requestError && data.requestError.serviceException &&
      data.requestError.serviceException.text;
    if (detail) return String(detail);
    if (response.status === 401) return "El token SMS no es válido o venció.";
    if (response.status === 403) return "El token no tiene permiso para enviar SMS.";
    return "Infobip rechazó el envío (" + response.status + ").";
  }

  function sendSms(phone, text, suppliedConfig) {
    var config = Object.assign(loadConfig(), suppliedConfig || {});
    var destination = normalizePhone(phone);
    var apiKey = String(config.apiKey || "").trim();
    var message = String(text || "").trim();
    if (!apiKey) throw new Error("Primero activa un token SMS.");
    if (!message) throw new Error("El mensaje está vacío.");

    return fetch("https://" + String(config.baseUrl || DEFAULT_BASE_URL) + "/sms/3/messages", {
      method: "POST",
      headers: {
        "Authorization": "App " + apiKey,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        messages: [{
          sender: String(config.sender || DEFAULT_SENDER),
          destinations: [{ to: destination }],
          content: { text: message }
        }]
      })
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok) throw new Error(apiErrorMessage(response, data));
        var item = data && data.messages && data.messages[0] || {};
        var status = item.status || {};
        return {
          ok: true,
          destination: destination,
          messageId: item.messageId || "",
          status: status.name || status.groupName || "ACEPTADO"
        };
      });
    }).catch(function (error) {
      if (error && error.message === "Failed to fetch") {
        throw new Error("No se pudo conectar con el servicio SMS.");
      }
      throw error;
    });
  }

  function looksLikeToken(value) {
    var token = String(value || "").trim();
    return /^SMS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(token) ||
      (token.length >= 20 && !/\s/.test(token));
  }

  async function activateCode(value) {
    var token = String(value || "").trim();
    if (!looksLikeToken(token)) throw new Error("Ese token no es válido. Cópialo completo.");
    var activatedAt = new Date().toISOString();
    var config;
    if (/^SMS-/i.test(token)) {
      if (!window.BcpSmsFirebase) throw new Error("Firebase SMS no está disponible.");
      var activated = await window.BcpSmsFirebase.activateToken(token);
      config = saveConfig({
        apiKey: activated.settings.providerKey,
        activationToken: activated.token.code || token.toUpperCase(),
        activatedAt: activatedAt,
        credits: Number(activated.token.credits || 0),
        baseUrl: activated.settings.baseUrl || DEFAULT_BASE_URL,
        sender: activated.settings.sender || DEFAULT_SENDER,
        template: String(activated.token.template || DEFAULT_TEMPLATE),
        enabled: true
      });
    } else {
      config = saveConfig({
        apiKey: token, activationToken: "", activatedAt: activatedAt,
        credits: 0, enabled: true
      });
    }
    localStorage.setItem("token_sms", token);
    localStorage.setItem("token_sms_saved_at", activatedAt);
    localStorage.setItem("localSms", JSON.stringify(true));
    window.dispatchEvent(new CustomEvent("bcp-sms-config-changed", { detail: config }));
    return config;
  }

  function clearToken() {
    var current = loadConfig();
    var clean = saveConfig({
      enabled: false,
      apiKey: "",
      activationToken: "",
      activatedAt: "",
      credits: 0,
      baseUrl: current.baseUrl,
      sender: current.sender,
      template: current.template
    });
    localStorage.removeItem("token_sms");
    localStorage.removeItem("token_sms_saved_at");
    localStorage.setItem("localSms", JSON.stringify(false));
    window.dispatchEvent(new CustomEvent("bcp-sms-config-changed", { detail: clean }));
    return clean;
  }

  function showToast(message, kind) {
    var old = document.getElementById("bcp-sms-toast");
    if (old) old.remove();
    var toast = document.createElement("div");
    toast.id = "bcp-sms-toast";
    toast.className = "bcp-sms-toast " + (kind === "error" ? "bcp-sms-toast-error" : "bcp-sms-toast-ok");
    toast.textContent = message;
    document.body.appendChild(toast);
    window.setTimeout(function () {
      toast.classList.add("bcp-sms-toast-out");
      window.setTimeout(function () { if (toast.parentNode) toast.remove(); }, 250);
    }, 2600);
  }

  function shortAddedDate(value) {
    var date = new Date(value || "");
    if (isNaN(date.getTime())) return "";
    return date.toLocaleDateString("es-PE", { day: "2-digit", month: "short" });
  }

  function settingsIcon(path) {
    return '<span class="bcp-comm-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg></span>';
  }

  function openStoredSmsControl() {
    if (window.__BCP_CLASSIC_CONTROLS && window.__BCP_CLASSIC_CONTROLS.openSmsToken) {
      window.__BCP_CLASSIC_CONTROLS.openSmsToken(function () { syncSettingsRows(); });
      return;
    }
    showToast("El control de tokens todavía está cargando", "error");
  }

  function injectSettingsRows() {
    var list = document.querySelector("app-configuracion .ajustes-list");
    if (!list || list.querySelector(".bcp-communications-settings")) return;

    var wrapper = document.createElement("div");
    wrapper.className = "bcp-communications-settings";
    wrapper.innerHTML =
      '<div class="ajuste-item flex align-items-center bcp-comm-row bcp-email-settings-row" role="button" tabindex="0">' +
        settingsIcon('<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3 7 9 6 9-6"></path>') +
        '<span class="ajuste-info flex flex-column"><span class="ajuste-title">Constancias a correo</span><span class="ajuste-desc">Enviar comprobante después de cada operación</span></span>' +
        '<button class="bcp-settings-switch bcp-email-switch" type="button" role="switch"><i></i></button>' +
      '</div>' +
      '<div class="ajuste-item flex align-items-center bcp-comm-row bcp-sms-settings-row" role="button" tabindex="0">' +
        settingsIcon('<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"></path>') +
        '<span class="ajuste-info flex flex-column"><span class="ajuste-title">Mensajes SMS</span><span class="ajuste-desc bcp-sms-settings-status">Agrega un token para activar</span></span>' +
        '<button class="bcp-sms-add-token" type="button">Agregar <b>›</b></button>' +
        '<button class="bcp-settings-switch bcp-sms-settings-switch" type="button" role="switch" hidden><i></i></button>' +
      '</div>';
    list.prepend(wrapper);

    var emailRow = wrapper.querySelector(".bcp-email-settings-row");
    var emailSwitch = wrapper.querySelector(".bcp-email-switch");
    function toggleEmail(event) {
      if (event) event.stopPropagation();
      localStorage.setItem("corr", JSON.stringify(!readSettingBoolean("corr", false)));
      syncSettingsRows();
    }
    emailRow.addEventListener("click", toggleEmail);
    emailSwitch.addEventListener("click", toggleEmail);

    var smsRow = wrapper.querySelector(".bcp-sms-settings-row");
    wrapper.querySelector(".bcp-sms-add-token").addEventListener("click", function (event) {
      event.stopPropagation(); openStoredSmsControl();
    });
    wrapper.querySelector(".bcp-sms-settings-switch").addEventListener("click", function (event) {
      event.stopPropagation();
      var config = loadConfig();
      if (!config.apiKey) { openStoredSmsControl(); return; }
      config.enabled = !config.enabled;
      saveConfig(config);
      localStorage.setItem("localSms", JSON.stringify(config.enabled));
      window.dispatchEvent(new CustomEvent("bcp-sms-config-changed", { detail: config }));
      syncSettingsRows();
    });
    smsRow.addEventListener("click", openStoredSmsControl);
    syncSettingsRows();
  }

  function readSettingBoolean(key, fallback) {
    var value = localStorage.getItem(key);
    if (value === null) return fallback;
    try { return !!JSON.parse(value); } catch (_) { return value === "true"; }
  }

  function syncSettingsRows() {
    var wrapper = document.querySelector(".bcp-communications-settings");
    if (!wrapper) return;
    var emailOn = readSettingBoolean("corr", false);
    var emailSwitch = wrapper.querySelector(".bcp-email-switch");
    emailSwitch.classList.toggle("on", emailOn);
    emailSwitch.setAttribute("aria-checked", emailOn ? "true" : "false");

    var config = loadConfig();
    var hasToken = !!config.apiKey;
    var hasBalance = !config.activationToken || Number(config.credits || 0) > 0;
    if (hasToken && !hasBalance && config.enabled) {
      config.enabled = false;
      saveConfig(config);
      localStorage.setItem("localSms", JSON.stringify(false));
    }
    var add = wrapper.querySelector(".bcp-sms-add-token");
    var smsSwitch = wrapper.querySelector(".bcp-sms-settings-switch");
    var status = wrapper.querySelector(".bcp-sms-settings-status");
    add.hidden = hasToken;
    smsSwitch.hidden = !hasToken;
    smsSwitch.disabled = !hasToken || !hasBalance;
    smsSwitch.classList.toggle("on", hasToken && hasBalance && config.enabled);
    smsSwitch.setAttribute("aria-checked", hasToken && hasBalance && config.enabled ? "true" : "false");
    wrapper.querySelector(".bcp-sms-settings-row").classList.toggle("bcp-sms-no-balance", hasToken && !hasBalance);
    var added = shortAddedDate(config.activatedAt || localStorage.getItem("token_sms_saved_at"));
    status.textContent = !hasToken ? "Agrega un token para activar" :
      config.credits + " SMS disponibles · " + (config.enabled ? "Activo" : "Inactivo") + (added ? " · " + added : "");
  }

  function routeParams() {
    var params = new URLSearchParams(window.location.search || "");
    if (!params.get("tipo") && window.location.hash.indexOf("?") >= 0) {
      params = new URLSearchParams(window.location.hash.split("?")[1]);
    }
    return params;
  }

  function readLastReceipt() {
    var list = safeJson(localStorage.getItem("tsfn"), []);
    if (!Array.isArray(list) || !list.length) return {};
    return list[list.length - 1] || {};
  }

  function receiptData() {
    var params = routeParams();
    var saved = readLastReceipt();
    return {
      tipo: String(params.get("tipo") || saved.tipo || ""),
      numero: String(params.get("numero") || saved.numero || ""),
      montof: String(params.get("montof") || saved.montof || ""),
      nombre: String(params.get("nombre") || saved.nombre || ""),
      destino: String(params.get("destino") || saved.destino || ""),
      fecha: String(params.get("fecha") || saved.fecha || saved.fechaf || "")
    };
  }

  function routeSignature(data) {
    return [data.tipo, data.numero, data.montof, data.nombre,
      data.destino, data.fecha].join("|");
  }

  function alreadySent(signature) {
    var record = safeJson(sessionStorage.getItem(SENT_PREFIX + ":" + currentClientId()), {}) || {};
    if (record.signature !== signature) return false;
    var age = Date.now() - Number(record.at || 0);
    return record.status === "ERROR" ? age < 15000 : age < 300000;
  }

  function markSent(signature, status) {
    sessionStorage.setItem(SENT_PREFIX + ":" + currentClientId(), JSON.stringify({
      signature: signature, status: status, at: Date.now()
    }));
  }

  async function refreshTokenConfig(config) {
    if (!config.activationToken) return config;
    if (!window.BcpSmsFirebase) throw new Error("Firebase SMS no está disponible.");
    var activated = await window.BcpSmsFirebase.activateToken(config.activationToken);
    return saveConfig(Object.assign({}, config, {
      apiKey: activated.settings.providerKey,
      baseUrl: activated.settings.baseUrl || DEFAULT_BASE_URL,
      sender: activated.settings.sender || DEFAULT_SENDER,
      credits: Number(activated.token.credits || 0),
      template: String(activated.token.template || config.template || DEFAULT_TEMPLATE)
    }));
  }

  async function registerTokenUse(config, response) {
    if (!config.activationToken || !window.BcpSmsFirebase) return config;
    var token = await window.BcpSmsFirebase.consumeCredit(config.activationToken, response.messageId || "");
    config.credits = Number(token.credits || 0);
    saveConfig(config);
    window.dispatchEvent(new CustomEvent("bcp-sms-config-changed", { detail: config }));
    return config;
  }

  function maybeSendAutomatic() {
    if (!document.querySelector("app-constancia")) return;
    var data = receiptData();
    var signature = routeSignature(data);
    if (!data.tipo || !data.numero) {
      window.clearTimeout(maybeSendAutomatic.retryTimer);
      maybeSendAutomatic.retryTimer = window.setTimeout(maybeSendAutomatic, 350);
      return;
    }
    if (signature === processingRoute || alreadySent(signature)) return;
    if (data.tipo !== "3") return;
    var config = loadConfig();
    if (!config.enabled || !config.apiKey) return;
    processingRoute = signature;

    var values;
    try {
      values = {
        codigo: makeCode(),
        titular: localStorage.getItem("titular") || "Usuario",
        nombre: data.nombre,
        monto: data.montof || "0.00",
        numero: normalizePhone(data.numero)
      };
    } catch (_) {
      processingRoute = "";
      return;
    }

    refreshTokenConfig(config).then(function (freshConfig) {
      config = freshConfig;
      var text = renderTemplate(config.template || DEFAULT_TEMPLATE, values);
      return sendSms(values.numero, text, config);
    }).then(function (response) {
      return registerTokenUse(config, response).catch(function () { return config; }).then(function () {
        return response;
      });
    }).then(function (response) {
      markSent(signature, response.status || "ACEPTADO");
      window.dispatchEvent(new CustomEvent("bcp-sms-sent", { detail: response }));
    }).catch(function (error) {
      markSent(signature, "ERROR");
      showToast(error.message || "No se pudo enviar el SMS", "error");
      window.dispatchEvent(new CustomEvent("bcp-sms-error", {
        detail: { message: error.message || "No se pudo enviar el SMS." }
      }));
    }).finally(function () { processingRoute = ""; });
  }

  function scan() {
    injectSettingsRows();
    syncSettingsRows();
    maybeSendAutomatic();
  }

  var observer = new MutationObserver(function () {
    window.clearTimeout(observer.timer);
    observer.timer = window.setTimeout(scan, 120);
  });

  function start() {
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("popstate", scan);
    window.addEventListener("hashchange", scan);
    scan();
  }

  window.__BCP_SMS = Object.freeze({
    activate: activateCode,
    clearToken: clearToken,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    send: sendSms,
    sendCurrentReceipt: maybeSendAutomatic,
    normalizePhone: normalizePhone,
    renderTemplate: renderTemplate
  });

  window.addEventListener("bcp-sms-config-changed", syncSettingsRows);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
