(function () {
  'use strict';

  var LAYOUT_ID = 'classic-tools-layout';

  function navigate(path) {
    history.pushState({ classicTools: true }, '', path);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { classicTools: true } }));
  }

  function icon(path, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + path + '</svg>';
  }

  function section(title) {
    var node = document.createElement('section');
    node.className = 'classic-section';
    node.innerHTML = '<h2>' + title + '</h2><div class="classic-list"></div>';
    return node;
  }

  function createStaticToolRow(title, subtitle, route, iconUrl, isNew) {
    var button = document.createElement('button');
    button.className = 'classic-row classic-static-row';
    button.type = 'button';
    button.innerHTML =
      '<span class="classic-static-asset" style="background-image:url(\'' + iconUrl + '\')"></span>' +
      '<span class="classic-control-copy"><strong>' + title + '</strong><small>' + subtitle + '</small></span>' +
      (isNew ? '<span class="classic-static-badge">NUEVO</span>' : '');
    button.addEventListener('click', function () {
      if (typeof route === 'function') route(button);
      else if (/^https?:\/\//.test(route)) window.open(route, '_blank', 'noopener,noreferrer');
      else navigate(route);
    });
    return button;
  }

  function prepareToolRow(button) {
    button.classList.add('classic-row', 'classic-tool-row');
    button.removeAttribute('style');
    var badge = button.querySelector('.tool-badge');
    if (badge) button.appendChild(badge);
    return button;
  }

  function readBoolean(key, fallback) {
    var raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    try { return Boolean(JSON.parse(raw)); } catch (error) { return raw === 'true' || raw === '1'; }
  }

  function controlIcon(paths) {
    return '<span class="classic-control-icon">' + icon(paths) + '</span>';
  }

  function createSwitchRow(title, subtitle, key, fallback, paths) {
    var row = document.createElement('div');
    row.className = 'classic-control-row';
    row.innerHTML = controlIcon(paths) +
      '<span class="classic-control-copy"><strong>' + title + '</strong><small>' + subtitle + '</small></span>' +
      '<button class="classic-switch" type="button" role="switch" aria-label="' + title + '"><i></i></button>';
    var button = row.querySelector('.classic-switch');

    function render(value) {
      button.classList.toggle('on', value);
      button.setAttribute('aria-checked', value ? 'true' : 'false');
    }

    function syncSmsSwitch() {
      if (key !== 'localSms' || !window.__BCP_SMS) return;
      var config = window.__BCP_SMS.loadConfig();
      var allowed = !!config.apiKey && (!config.activationToken || Number(config.credits || 0) > 0);
      button.disabled = !allowed;
      button.classList.toggle('no-balance', !!config.apiKey && !allowed);
      render(allowed && !!config.enabled);
    }

    var initial = readBoolean(key, fallback);
    if (key === 'localSms' && window.__BCP_SMS) initial = !!window.__BCP_SMS.loadConfig().enabled;
    render(initial);
    syncSmsSwitch();
    button.addEventListener('click', function () {
      var value = !button.classList.contains('on');
      localStorage.setItem(key, JSON.stringify(value));
      if (key === 'localSms' && window.__BCP_SMS) {
        var config = window.__BCP_SMS.loadConfig();
        config.enabled = value;
        window.__BCP_SMS.saveConfig(config);
        window.dispatchEvent(new CustomEvent('bcp-sms-config-changed', { detail: config }));
      }
      render(value);
    });
    if (key === 'localSms') window.addEventListener('bcp-sms-config-changed', syncSmsSwitch);
    return row;
  }

  function formatTokenDate(value, short) {
    var date = new Date(value || '');
    if (isNaN(date.getTime())) return '';
    if (short) return date.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
    return date.toLocaleString('es-PE', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function smsStoredToken() {
    var stored = localStorage.getItem('token_sms') || '';
    if (!stored && window.__BCP_SMS) {
      var config = window.__BCP_SMS.loadConfig();
      stored = config.activationToken || '';
      if (stored) {
        localStorage.setItem('token_sms', stored);
        localStorage.setItem('token_sms_saved_at', config.activatedAt || new Date().toISOString());
      }
    }
    return stored;
  }

  function openTelegramStore() {
    window.open('https://t.me/bebote19', '_blank', 'noopener,noreferrer');
  }

  function tokenModalHost() {
    var candidates = [
      document.querySelector('app-configuracion .bienvenida-box'),
      document.querySelector('app-configuracion'),
      document.querySelector('#classic-tools-layout'),
      document.querySelector('app-multiple'),
      document.querySelector('app-root')
    ];
    for (var index = 0; index < candidates.length; index += 1) {
      var candidate = candidates[index];
      if (candidate && (!candidate.getClientRects || candidate.getClientRects().length)) return candidate;
    }
    return document.body;
  }

  function removeTokenModal(modal) {
    if (!modal) return;
    if (typeof modal.__removeTokenAdaptation === 'function') {
      modal.__removeTokenAdaptation();
      modal.__removeTokenAdaptation = null;
    }
    modal.remove();
  }

  function mountTokenModal(modal) {
    var host = tokenModalHost();
    host.appendChild(modal);

    /* Configuracion mide su interfaz con 1vh/1vw. La ventana usa esos mismos
       valores tomados del contenedor real, sin anchos fijos ni otra escala. */
    function sync() {
      if (!modal.isConnected) return;
      var width = host.clientWidth || document.documentElement.clientWidth || window.innerWidth;
      var height = host.clientHeight || document.documentElement.clientHeight || window.innerHeight;
      if (!width || !height) return;
      modal.style.setProperty('--token-screen-vw', (width / 100) + 'px');
      modal.style.setProperty('--token-screen-vh', (height / 100) + 'px');
    }

    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    var observer = window.ResizeObserver ? new ResizeObserver(sync) : null;
    if (observer) observer.observe(host);
    modal.__removeTokenAdaptation = function () {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      if (observer) observer.disconnect();
    };
  }

  function openTokenEditor(title, subtitle, key, placeholder, onSaved, saveHandler, showBuy) {
    var previous = document.querySelector('.classic-token-modal');
    if (previous) removeTokenModal(previous);
    var modal = document.createElement('div');
    modal.className = 'classic-token-modal';
    modal.innerHTML =
      '<section class="classic-token-sheet" role="dialog" aria-modal="true" aria-label="' + title + '">' +
        '<button class="classic-token-close" type="button" aria-label="Cerrar">×</button>' +
        '<span class="classic-token-kicker">Configuración</span>' +
        '<h3>' + title + '</h3>' +
        '<p>' + subtitle + '</p>' +
        '<small class="classic-token-date"></small>' +
        '<label><span>Token</span><input type="text" autocomplete="off" placeholder="' + placeholder + '"></label>' +
        '<button class="classic-token-save" type="button">Guardar</button>' +
        (showBuy ? '<button class="classic-token-buy" type="button">Comprar token</button>' : '') +
        '<small class="classic-token-feedback" role="status"></small>' +
      '</section>';
    mountTokenModal(modal);
    var input = modal.querySelector('input');
    var save = modal.querySelector('.classic-token-save');
    var dateLine = modal.querySelector('.classic-token-date');
    var feedback = modal.querySelector('.classic-token-feedback');
    input.value = key === 'token_sms' ? smsStoredToken() : (localStorage.getItem(key) || '');
    var previousDate = localStorage.getItem(key + '_saved_at');
    dateLine.textContent = previousDate ? 'Agregado: ' + formatTokenDate(previousDate, false) : 'Todavía no fue agregado';

    function close() { removeTokenModal(modal); }
    async function saveToken() {
      var value = input.value.trim();
      if (!value) {
        feedback.textContent = 'Ingresa un token para continuar.';
        feedback.dataset.kind = 'error';
        return;
      }
      save.disabled = true;
      save.textContent = saveHandler ? 'Validando…' : 'Guardando…';
      feedback.textContent = '';
      try {
        if (saveHandler) await saveHandler(value);
        var savedAt = localStorage.getItem(key + '_saved_at') || new Date().toISOString();
        localStorage.setItem(key, value);
        localStorage.setItem(key + '_saved_at', savedAt);
        if (onSaved) onSaved(true, savedAt);
        feedback.textContent = 'Token guardado correctamente.';
        feedback.dataset.kind = 'ok';
        setTimeout(close, 650);
      } catch (error) {
        feedback.textContent = error.message || 'No se pudo guardar el token.';
        feedback.dataset.kind = 'error';
      } finally {
        save.disabled = false;
        save.textContent = 'Guardar';
      }
    }

    modal.addEventListener('click', function (event) { if (event.target === modal) close(); });
    modal.querySelector('.classic-token-close').addEventListener('click', close);
    var buy = modal.querySelector('.classic-token-buy');
    if (buy) buy.addEventListener('click', openTelegramStore);
    save.addEventListener('click', saveToken);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); saveToken(); }
    });
    setTimeout(function () { input.focus(); }, 60);
  }

  async function activateSmsToken(value) {
    if (!window.__BCP_SMS || typeof window.__BCP_SMS.activate !== 'function') {
      throw new Error('El servicio SMS todavía no está disponible.');
    }
    return window.__BCP_SMS.activate(value);
  }

  function maskToken(value) {
    var token = String(value || '');
    if (token.length < 9) return token;
    return token.slice(0, 4) + '••••••••' + token.slice(-4);
  }

  function openSmsTokenViewer() {
    var previous = document.querySelector('.classic-token-modal');
    if (previous) removeTokenModal(previous);
    var config = window.__BCP_SMS ? window.__BCP_SMS.loadConfig() : {};
    var needsToken = Number(config.credits || 0) <= 0;
    var storedAt = localStorage.getItem('token_sms_saved_at') || config.activatedAt || '';
    var modal = document.createElement('div');
    modal.className = 'classic-token-modal';
    modal.innerHTML =
      '<section class="classic-token-sheet' + (needsToken ? ' classic-token-empty' : '') + '" role="dialog" aria-modal="true" aria-label="Token SMS">' +
        '<button class="classic-token-close" type="button" aria-label="Cerrar">×</button>' +
        '<span class="classic-token-kicker">Configuración</span>' +
        '<h3>Token SMS</h3>' +
        '<p>El token ya fue agregado y está protegido en este celular.</p>' +
        '<div class="classic-token-protected"><small>Token protegido</small><strong>' + maskToken(smsStoredToken()) + '</strong></div>' +
        '<div class="classic-token-details"><div><strong>' + Number(config.credits || 0) + '</strong><small>SMS disponibles</small></div>' +
        '<div><strong>' + (storedAt ? formatTokenDate(storedAt, false) : 'Sin fecha') + '</strong><small>Fecha agregada</small></div></div>' +
        '<button class="classic-token-save' + (needsToken ? ' classic-token-purchase' : '') + '" type="button">' + (needsToken ? 'Comprar token' : 'Cerrar') + '</button>' +
        (needsToken ? '<button class="classic-token-delete" type="button">Borrar token</button>' : '') +
      '</section>';
    mountTokenModal(modal);
    function close() { removeTokenModal(modal); }
    modal.addEventListener('click', function (event) { if (event.target === modal) close(); });
    modal.querySelector('.classic-token-close').addEventListener('click', close);
    modal.querySelector('.classic-token-save').addEventListener('click', function () {
      if (needsToken) openTelegramStore();
      else close();
    });
    var remove = modal.querySelector('.classic-token-delete');
    if (remove) {
      var armed = false;
      remove.addEventListener('click', function () {
        if (!armed) {
          armed = true;
          remove.textContent = 'Confirmar borrado';
          setTimeout(function () { if (remove.isConnected) { armed = false; remove.textContent = 'Borrar token'; } }, 3500);
          return;
        }
        if (window.__BCP_SMS && window.__BCP_SMS.clearToken) window.__BCP_SMS.clearToken();
        localStorage.removeItem('token_sms');
        localStorage.removeItem('token_sms_saved_at');
        localStorage.setItem('localSms', JSON.stringify(false));
        close();
      });
    }
  }

  function openSmsTokenControl(onSaved) {
    if (smsStoredToken()) {
      openSmsTokenViewer();
      return;
    }
    openTokenEditor('Token SMS', 'Código utilizado para los mensajes SMS', 'token_sms',
      'Ingresa tu token SMS', onSaved || function () {}, activateSmsToken, true);
  }

  function createTokenRow(title, subtitle, key, placeholder, paths) {
    var row = document.createElement('div');
    row.className = 'classic-token-row';
    row.innerHTML =
      '<button class="classic-token-summary" type="button">' +
        controlIcon(paths) +
        '<span class="classic-control-copy"><strong>' + title + '</strong><small>' + subtitle + '</small></span>' +
        '<span class="classic-token-action"><b></b>' + icon('<path d="m9 18 6-6-6-6"/>') + '</span>' +
      '</button>';
    var button = row.querySelector('.classic-token-summary');
    var state = row.querySelector('.classic-token-action b');
    var description = row.querySelector('.classic-control-copy small');

    function render(saved, savedAt) {
      state.textContent = saved ? (savedAt ? 'Agregado ' + formatTokenDate(savedAt, true) : 'Configurado') : 'Agregar';
      if (key === 'token_sms') {
        var config = window.__BCP_SMS ? window.__BCP_SMS.loadConfig() : {};
        description.textContent = saved ? Number(config.credits || 0) + ' SMS disponibles · Token protegido' : subtitle;
      }
    }
    var currentValue = key === 'token_sms' ? smsStoredToken() : localStorage.getItem(key);
    render(Boolean(currentValue), localStorage.getItem(key + '_saved_at'));
    button.addEventListener('click', function () {
      if (key === 'token_sms') {
        openSmsTokenControl(render);
        return;
      }
      openTokenEditor(title, subtitle, key, placeholder, render, null);
    });
    if (key === 'token_sms') {
      window.addEventListener('bcp-sms-config-changed', function () {
        render(Boolean(smsStoredToken()), localStorage.getItem('token_sms_saved_at'));
      });
    }
    return row;
  }

  window.__BCP_CLASSIC_CONTROLS = Object.freeze({
    openSmsToken: openSmsTokenControl,
    openSmsInfo: openSmsTokenViewer,
    smsToken: smsStoredToken
  });

  function historyCount() {
    try {
      var movements = JSON.parse(localStorage.getItem('tsfn') || '[]');
      return Array.isArray(movements) ? movements.length : 0;
    } catch (error) {
      return 0;
    }
  }

  function addAccountControls(sectionNode) {
    var list = sectionNode.querySelector('.classic-list');
    list.classList.add('classic-control-list');
    list.appendChild(createSwitchRow('Constancias a correo', 'Se desactiva después de cada operación', 'corr', false, '<path d="M4 4h16v16H4z"/><path d="m4 7 8 6 8-6"/>'));
    list.appendChild(createSwitchRow('SMS', 'Permite usar el token SMS guardado', 'localSms', true, '<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/>'));
    list.appendChild(createTokenRow('Token SMS', 'Código utilizado para las consultas por SMS', 'token_sms', 'Ingresa tu token SMS', '<path d="M7 2h10v20H7z"/><path d="M10 18h4"/>'));
    list.appendChild(createTokenRow('Autocompletado', 'Token para completar datos automáticamente', 'token_auto', 'Ingresa tu token auto', '<path d="m13 2-2 7h6l-9 13 2-8H4z"/>'));
    list.appendChild(createTokenRow('Cuentas y CCI', 'Token para consultar cuentas interbancarias', 'token_cci', 'Ingresa tu token de cuentas', '<path d="M3 10h18"/><path d="M5 10v8M9 10v8m6-8v8m4-8v8M2 18h20M12 3 2 8h20z"/>'));
    list.appendChild(createSwitchRow('Anuncio en Inicio', 'Muestra u oculta el anuncio principal', 'anuncio', true, '<path d="m3 11 15-5v12L3 14z"/><path d="M11.6 16.5 13 21H8l-1.5-6"/>'));

    var history = document.createElement('div');
    history.className = 'classic-history-row';
    history.innerHTML = controlIcon('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 15H6L5 6"/><path d="M10 11v5m4-5v5"/>') +
      '<span class="classic-control-copy"><strong>Borrar historial</strong><small>' + historyCount() + ' movimientos guardados</small></span>' +
      '<button type="button">Borrar</button>';
    var erase = history.querySelector('button');
    var historyText = history.querySelector('small');
    var armed = false;
    var armedTimer;
    erase.addEventListener('click', function () {
      if (!armed) {
        armed = true;
        erase.textContent = 'Confirmar';
        historyText.textContent = 'Toca otra vez para borrar definitivamente';
        clearTimeout(armedTimer);
        armedTimer = setTimeout(function () {
          armed = false;
          erase.textContent = 'Borrar';
          historyText.textContent = historyCount() + ' movimientos guardados';
        }, 4000);
        return;
      }
      localStorage.removeItem('tsfn');
      armed = false;
      clearTimeout(armedTimer);
      erase.textContent = 'Listo';
      historyText.textContent = 'Historial eliminado';
      setTimeout(function () { erase.textContent = 'Borrar'; }, 1800);
    });
    list.appendChild(history);
  }

  function enhance(app) {
    if (!app) return false;
    var page = app.querySelector('.tools-page');
    var currentLayout = app.querySelector('#' + LAYOUT_ID);
    if (currentLayout && page) {
      Array.prototype.slice.call(page.children).forEach(function (child) {
        if (child !== currentLayout) child.remove();
      });
      page.classList.remove('theme-dark');
      page.classList.add('classic-tools-active');
      return true;
    }
    if (!page) return false;

    // Remove the legacy Angular tools screen before mounting the replacement.
    page.replaceChildren();
    page.classList.remove('theme-dark');
    page.classList.add('classic-tools-active');

    var layout = document.createElement('div');
    layout.id = LAYOUT_ID;
    layout.innerHTML =
      '<header class="classic-header">' +
        '<button class="classic-back" type="button" aria-label="Volver">' + icon('<path d="m15 18-6-6 6-6"/>') + '</button>' +
        '<h1>Herramientas</h1><span class="classic-header-space"></span>' +
      '</header>' +
      '<main class="classic-content"></main>' +
      '<main class="classic-controls-screen" hidden></main>' +
      '<nav class="classic-bottom-nav" aria-label="Navegación principal">' +
        '<button type="button" data-route="/home">' + icon('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M9.5 20v-6h5v6"/>') + '<span>Inicio</span></button>' +
        '<button type="button" data-route="/operaciones">' + icon('<path d="M7 7h12l-3-3"/><path d="m19 7-3 3"/><path d="M17 17H5l3 3"/><path d="m5 17 3-3"/>') + '<span>Operaciones</span></button>' +
        '<button type="button" data-route="/para-ti">' + icon('<path d="M3 5h2l2 10h10l2-7H6"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/>') + '<span>Para ti</span></button>' +
        '<button class="active" type="button" data-route="/multiple">' + icon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3A1.7 1.7 0 0 0 14 21v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14h-.2v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9A1.7 1.7 0 0 0 21 10h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>') + '<span>Configuración</span></button>' +
      '</nav>';

    var content = layout.querySelector('.classic-content');
    var controlsScreen = layout.querySelector('.classic-controls-screen');
    var accountSection = section('Cuenta y seguridad');
    var paymentsSection = section('Pagos y servicios');
    var receiptsSection = section('Comprobantes');
    var appSection = section('Aplicación');
    var controlsSection = section('Opciones disponibles');
    var preferencesSection = section('Preferencias');
    var helpSection = section('Ayuda');
    var systemSection = section('Sistema');
    content.append(accountSection, paymentsSection, receiptsSection, appSection, preferencesSection, helpSection, systemSection);
    controlsScreen.innerHTML = '<p class="classic-controls-intro">Administra los tokens, avisos y opciones internas de la aplicación.</p>';
    controlsScreen.appendChild(controlsSection);
    addAccountControls(controlsSection);

    var controlsEntry = document.createElement('button');
    controlsEntry.className = 'classic-controls-entry';
    controlsEntry.type = 'button';
    controlsEntry.innerHTML =
      '<span class="classic-static-asset" style="background-image:url(\'/assets/configuracion-flash.svg\')"></span>' +
      '<span class="classic-control-copy"><strong>Controles de la app</strong><small>Tokens, SMS, anuncios e historial</small></span>' +
      icon('<path d="m9 18 6-6-6-6"/>');
    appSection.querySelector('.classic-list').appendChild(controlsEntry);

    var assets = '/assets/iconicsnew/cuenta-';

    var accountList = accountSection.querySelector('.classic-list');
    accountList.appendChild(createStaticToolRow('Datos de mi cuenta', 'Ver y editar tus datos', '/micuenta', assets + 'datos.svg', false));
    accountList.appendChild(createStaticToolRow('Cambiar contraseña', 'Actualiza tu clave sin cerrar la sesión', '/change-password', assets + 'datos.svg', false));
    accountList.appendChild(createStaticToolRow('Gestionar correo', 'Correo de recuperación de tu cuenta', '/gestionar-email', assets + 'soporte.svg', true));
    accountList.appendChild(createStaticToolRow('Login Agora', 'Abre tu panel administrativo seguro', '/agora', assets + 'datos.svg', true));

    var paymentsList = paymentsSection.querySelector('.classic-list');
    paymentsList.appendChild(createStaticToolRow('Agregar banco', 'Registra cuentas de otros bancos', '/add-banco', assets + 'datos.svg', false));
    paymentsList.appendChild(createStaticToolRow('Servicios', 'Paga y consulta servicios', '/servicios', assets + 'voucher.svg', false));
    paymentsList.appendChild(createStaticToolRow('Agregar contacto', 'Guarda tus contactos frecuentes', '/contactos', assets + 'contacto.svg', false));
    paymentsList.appendChild(createStaticToolRow('Agregar QR', 'Escanea y guarda códigos QR', '/qrcontacto', assets + 'qr.svg', false));

    receiptsSection.querySelector('.classic-list').appendChild(createStaticToolRow('Editar voucher', 'Personaliza tus comprobantes', '/editable', assets + 'voucher.svg', false));
    preferencesSection.querySelector('.classic-list').appendChild(createStaticToolRow('Configuración de la app', 'Preferencias avanzadas', '/configuracion', '/assets/configuracion-flash.svg', false));

    var helpList = helpSection.querySelector('.classic-list');
    helpList.appendChild(createStaticToolRow('Videotutoriales', 'Aprende a usar la app', 'https://t.me/terminosycondicionesoficial', assets + 'terminos.svg', false));
    helpList.appendChild(createStaticToolRow('Términos y condiciones', 'Políticas y privacidad', 'https://t.me/terminosycondicionesoficial', assets + 'terminos.svg', false));
    helpList.appendChild(createStaticToolRow('Contactar soporte', 'Ayuda 24/7 por Telegram', 'https://t.me/bebote19', assets + 'soporte.svg', false));

    systemSection.querySelector('.classic-list').appendChild(createStaticToolRow('Versión 2.0', 'Buscar actualización', function (button) {
      var status = button.querySelector('small');
      status.textContent = 'Comprobando actualización…';
      var task = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration().then(function (registration) {
        return registration ? registration.update() : null;
      }) : Promise.resolve();
      task.catch(function () {}).finally(function () { status.textContent = 'Versión actual verificada'; });
    }, '/assets/configuracion-flash.svg', false));

    page.appendChild(layout);
    var headerTitle = layout.querySelector('.classic-header h1');
    var backButton = layout.querySelector('.classic-back');
    function showTools() {
      controlsScreen.hidden = true;
      content.hidden = false;
      headerTitle.textContent = 'Herramientas';
      page.scrollTop = 0;
    }
    function showControls() {
      content.hidden = true;
      controlsScreen.hidden = false;
      headerTitle.textContent = 'Controles de la app';
      page.scrollTop = 0;
      history.pushState({ classicControls: true }, '', location.href);
    }
    controlsEntry.addEventListener('click', showControls);
    backButton.addEventListener('click', function () {
      if (!controlsScreen.hidden) history.back();
      else navigate('/home');
    });
    window.addEventListener('popstate', function () {
      if (!controlsScreen.hidden) showTools();
    });
    layout.querySelectorAll('.classic-bottom-nav button[data-route]').forEach(function (button) {
      button.addEventListener('click', function () {
        var route = button.getAttribute('data-route');
        if (route && route !== '/multiple') navigate(route);
      });
    });
    page.replaceChildren(layout);
    return true;
  }

  var retryTimers = [];
  function ensureClassicTools() {
    retryTimers.forEach(clearTimeout);
    retryTimers = [];
    [0, 40, 100, 220, 450, 900, 1600, 2800].forEach(function (delay) {
      retryTimers.push(setTimeout(function () {
        var app = document.querySelector('app-multiple');
        if (enhance(app)) {
          retryTimers.forEach(clearTimeout);
          retryTimers = [];
        }
      }, delay));
    });
  }

  var observer = new MutationObserver(function () {
    var app = document.querySelector('app-multiple');
    if (!app) return;
    if (app.querySelector('.tools-page')) enhance(app);
    else ensureClassicTools();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('popstate', ensureClassicTools);
  window.addEventListener('pageshow', ensureClassicTools);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') ensureClassicTools();
  });
  ensureClassicTools();
})();
