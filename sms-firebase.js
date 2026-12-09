(function () {
  "use strict";

  var FIREBASE_API_KEY = "AIzaSyCfjKjr5rqM8qzpUpgqKfWMx3QsiPMHUeY";
  var PROJECT_ID = "login-48d79";
  var SESSION_KEY = "bcp-firebase-session";
  var AUTH_URL = "https://securetoken.googleapis.com/v1/token?key=" + encodeURIComponent(FIREBASE_API_KEY);
  var FIRESTORE_URL = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/";

  function safeJson(value, fallback) {
    try { return JSON.parse(value); } catch (_) { return fallback; }
  }

  function readSession() {
    return safeJson(localStorage.getItem(SESSION_KEY), null);
  }

  function writeSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  async function refreshSession(session) {
    if (!session || !session.refreshToken) throw new Error("Inicia sesión nuevamente.");
    var response = await fetch(AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(session.refreshToken)
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error("La sesión de Firebase venció.");
    session.idToken = data.id_token;
    session.refreshToken = data.refresh_token || session.refreshToken;
    session.localId = data.user_id || session.localId;
    session.expiresIn = data.expires_in || session.expiresIn || 3600;
    session.savedAt = Date.now();
    writeSession(session);
    return session;
  }

  async function activeSession() {
    var session = readSession();
    if (!session || !session.idToken || !session.localId) {
      throw new Error("Inicia sesión para administrar tokens SMS.");
    }
    var expires = Number(session.expiresIn || 3600) * 1000;
    if (Date.now() - Number(session.savedAt || 0) > Math.max(60000, expires - 120000)) {
      session = await refreshSession(session);
    }
    return session;
  }

  function decodeValue(value) {
    if (!value || typeof value !== "object") return null;
    if ("stringValue" in value) return value.stringValue;
    if ("booleanValue" in value) return !!value.booleanValue;
    if ("integerValue" in value) return Number(value.integerValue);
    if ("doubleValue" in value) return Number(value.doubleValue);
    if ("timestampValue" in value) return value.timestampValue;
    if ("nullValue" in value) return null;
    if ("arrayValue" in value) {
      return ((value.arrayValue && value.arrayValue.values) || []).map(decodeValue);
    }
    if ("mapValue" in value) {
      var result = {};
      var fields = value.mapValue && value.mapValue.fields || {};
      Object.keys(fields).forEach(function (key) { result[key] = decodeValue(fields[key]); });
      return result;
    }
    return null;
  }

  function decodeDocument(document) {
    var result = {};
    var fields = document && document.fields || {};
    Object.keys(fields).forEach(function (key) { result[key] = decodeValue(fields[key]); });
    if (document && document.name) result.id = document.name.split("/").pop();
    return result;
  }

  function encodeValue(value) {
    if (value === null || value === undefined) return { nullValue: null };
    if (typeof value === "boolean") return { booleanValue: value };
    if (typeof value === "number") {
      return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
    }
    if (value instanceof Date) return { timestampValue: value.toISOString() };
    if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
    if (typeof value === "object") {
      var map = {};
      Object.keys(value).forEach(function (key) { map[key] = encodeValue(value[key]); });
      return { mapValue: { fields: map } };
    }
    return { stringValue: String(value) };
  }

  function encodeFields(data) {
    var fields = {};
    Object.keys(data).forEach(function (key) { fields[key] = encodeValue(data[key]); });
    return fields;
  }

  function cleanCode(value) {
    return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40);
  }

  function cleanTemplateId(value) {
    return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40);
  }

  async function firestore(path, options) {
    var session = await activeSession();
    var response = await fetch(FIRESTORE_URL + path, Object.assign({}, options || {}, {
      headers: Object.assign({
        "Authorization": "Bearer " + session.idToken,
        "Content-Type": "application/json"
      }, options && options.headers || {})
    }));
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var message = data && data.error && data.error.message || "Error de Firebase (" + response.status + ")";
      if (response.status === 403) message = "Firebase bloqueó sms_tokens. Debes actualizar las reglas de Firestore.";
      var error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function getDocument(collection, id) {
    try {
      return decodeDocument(await firestore(encodeURIComponent(collection) + "/" + encodeURIComponent(id), {
        method: "GET"
      }));
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  }

  async function setDocument(collection, id, data) {
    return decodeDocument(await firestore(encodeURIComponent(collection) + "/" + encodeURIComponent(id), {
      method: "PATCH",
      body: JSON.stringify({ fields: encodeFields(data) })
    }));
  }

  async function listTokens() {
    var data = await firestore("sms_tokens?pageSize=100", { method: "GET" });
    var list = (data.documents || []).map(decodeDocument);
    list.sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });
    return list;
  }

  function randomPart(length) {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var bytes = new Uint8Array(length);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    var out = "";
    for (var index = 0; index < length; index += 1) out += chars[bytes[index] % chars.length];
    return out;
  }

  function generateCode() {
    return "SMS-" + randomPart(4) + "-" + randomPart(4) + "-" + randomPart(4);
  }

  function generateTemplateId() {
    return "TPL-" + randomPart(6);
  }

  async function listTemplates() {
    var store = await getDocument("sms_settings", "templates") || {};
    var list = Array.isArray(store.items) ? store.items.slice() : [];
    list.sort(function (a, b) { return String(a.name || a.id).localeCompare(String(b.name || b.id)); });
    return list;
  }

  async function createTemplate(options) {
    var session = await activeSession();
    var id = generateTemplateId();
    var name = String(options.name || "Plantilla").trim().slice(0, 60) || "Plantilla";
    var text = String(options.text || "").trim().slice(0, 480);
    if (!text) throw new Error("Escribe el texto de la plantilla.");
    var store = await getDocument("sms_settings", "templates") || {};
    var items = Array.isArray(store.items) ? store.items.slice() : [];
    var template = {
      id: id,
      name: name,
      text: text,
      active: true,
      createdAt: new Date().toISOString(),
      createdBy: session.localId,
      updatedAt: new Date().toISOString()
    };
    items.push(template);
    await setDocument("sms_settings", "templates", { items: items, updatedAt: new Date().toISOString() });
    return template;
  }

  async function updateTemplate(id, changes) {
    id = cleanTemplateId(id);
    var store = await getDocument("sms_settings", "templates") || {};
    var items = Array.isArray(store.items) ? store.items.slice() : [];
    var current = items.find(function (item) { return item.id === id; });
    if (!current) throw new Error("Plantilla no encontrada.");
    if (changes.name !== undefined) current.name = String(changes.name || "Plantilla").trim().slice(0, 60);
    if (changes.text !== undefined) current.text = String(changes.text || "").trim().slice(0, 480);
    if (!current.text) throw new Error("Escribe el texto de la plantilla.");
    current.updatedAt = new Date().toISOString();
    await setDocument("sms_settings", "templates", { items: items, updatedAt: new Date().toISOString() });
    return current;
  }

  async function createToken(options) {
    var session = await activeSession();
    var credits = Math.max(1, Math.min(100000, Math.floor(Number(options.credits || 0))));
    var days = Math.max(1, Math.min(3650, Math.floor(Number(options.days || 30))));
    var code = generateCode();
    var templateId = cleanTemplateId(options.templateId);
    var selectedTemplate = templateId ? (await listTemplates()).find(function (item) { return item.id === templateId; }) : null;
    if (templateId && (!selectedTemplate || selectedTemplate.active === false)) {
      throw new Error("Selecciona una plantilla válida.");
    }
    var template = String(selectedTemplate && selectedTemplate.text || options.template || "").trim().slice(0, 480);
    var templateName = String(selectedTemplate && selectedTemplate.name || "Sin plantilla").trim().slice(0, 60);
    var now = new Date();
    var expires = new Date(now.getTime() + days * 86400000);
    return setDocument("sms_tokens", code, {
      code: code,
      active: true,
      credits: credits,
      totalCredits: credits,
      used: 0,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      createdBy: session.localId,
      label: String(options.label || "Cliente").trim().slice(0, 80),
      templateId: templateId,
      templateName: templateName,
      template: template,
      lastUsedAt: "",
      lastMessageId: ""
    });
  }

  async function updateToken(code, changes) {
    code = cleanCode(code);
    var current = await getDocument("sms_tokens", code);
    if (!current) throw new Error("Token no encontrado.");
    delete current.id;
    Object.keys(changes).forEach(function (key) { current[key] = changes[key]; });
    return setDocument("sms_tokens", code, current);
  }

  async function getSettings() {
    return await getDocument("sms_settings", "main") || {};
  }

  async function saveSettings(settings) {
    var current = await getSettings();
    delete current.id;
    var providerKey = String(settings.providerKey || "").trim() || String(current.providerKey || "");
    if (!providerKey) throw new Error("Pega la clave principal de Infobip.");
    return setDocument("sms_settings", "main", {
      providerKey: providerKey,
      baseUrl: String(settings.baseUrl || current.baseUrl || "x1zvn4.api.infobip.com")
        .replace(/^https?:\/\//i, "").replace(/\/+$/, ""),
      sender: String(settings.sender || current.sender || "InfoSMS").trim() || "InfoSMS",
      updatedAt: new Date().toISOString(),
      updatedBy: (await activeSession()).localId
    });
  }

  async function activateToken(code) {
    code = cleanCode(code);
    if (!/^SMS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      throw new Error("El código del token no es válido.");
    }
    var token = await getDocument("sms_tokens", code);
    if (!token) throw new Error("Token no encontrado.");
    if (token.active !== true) throw new Error("Este token está bloqueado.");
    if (Number(token.credits || 0) <= 0) throw new Error("Este token ya no tiene SMS disponibles.");
    if (token.expiresAt && new Date(token.expiresAt).getTime() < Date.now()) {
      throw new Error("Este token venció.");
    }
    if (token.templateId) {
      var selectedTemplateId = cleanTemplateId(token.templateId);
      var selectedTemplate = (await listTemplates()).find(function (item) { return item.id === selectedTemplateId; });
      if (!selectedTemplate || selectedTemplate.active === false) {
        throw new Error("La plantilla de este token no está disponible.");
      }
      token.template = String(selectedTemplate.text || token.template || "");
      token.templateName = String(selectedTemplate.name || token.templateName || "Plantilla");
    }
    var settings = await getSettings();
    if (!settings.providerKey) throw new Error("El administrador todavía no configuró Infobip.");
    return { token: token, settings: settings };
  }

  async function consumeCredit(code, messageId) {
    code = cleanCode(code);
    var token = await getDocument("sms_tokens", code);
    if (!token || token.active !== true) throw new Error("Token SMS inactivo.");
    var credits = Number(token.credits || 0);
    if (credits <= 0) throw new Error("Sin SMS disponibles.");
    delete token.id;
    token.credits = credits - 1;
    token.used = Number(token.used || 0) + 1;
    token.lastUsedAt = new Date().toISOString();
    token.lastMessageId = String(messageId || "");
    return setDocument("sms_tokens", code, token);
  }

  window.BcpSmsFirebase = Object.freeze({
    cleanCode: cleanCode,
    cleanTemplateId: cleanTemplateId,
    generateCode: generateCode,
    listTemplates: listTemplates,
    createTemplate: createTemplate,
    updateTemplate: updateTemplate,
    listTokens: listTokens,
    createToken: createToken,
    updateToken: updateToken,
    getSettings: getSettings,
    saveSettings: saveSettings,
    activateToken: activateToken,
    consumeCredit: consumeCredit
  });
})();
