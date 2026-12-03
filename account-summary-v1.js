(function () {
  'use strict';

  var SCREEN_ID = 'account-summary-screen';
  var EDITOR_ID = 'account-profile-editor';
  var DISPLAY_NAME_KEY = 'bcp-custom-display-name';
  var FULL_NAME_KEY = 'bcp-full-name';

  function safeJson(value, fallback) {
    try { return JSON.parse(value); } catch (error) { return fallback === undefined ? {} : fallback; }
  }

  function storedUser() {
    var data = safeJson(localStorage.getItem('user-data-xmwiizz') || '{}', {});
    return data.usuario || data.user || data || {};
  }

  function firstValue(values) {
    for (var index = 0; index < values.length; index += 1) {
      var value = values[index];
      if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
    }
    return '';
  }

  function savedDisplayName(user) {
    return firstValue([
      localStorage.getItem(DISPLAY_NAME_KEY),
      user.username, user.usuario, user.user,
      localStorage.getItem('username'),
      localStorage.getItem('titular')
    ]) || 'Nombre de usuario';
  }

  function savedFullName(user) {
    return firstValue([
      localStorage.getItem(FULL_NAME_KEY),
      localStorage.getItem('titular'),
      user.nombre_completo, user.nombreCompleto, user.full_name, user.name, user.nombre
    ]);
  }

  function maskedFullName(value) {
    var words = String(value || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return 'Agrega tu nombre completo';
    return words.map(function (word, index) {
      var visible = word.slice(0, 2).toUpperCase();
      return visible + (index === 0 ? '******' : '****');
    }).join(' ');
  }

  function savedBalance() {
    var accounts = safeJson(localStorage.getItem('cuentas') || '[]', []);
    return firstValue([localStorage.getItem('saldo'), accounts[0] && accounts[0].saldo]) || '0.00';
  }

  function maskEmail(value) {
    var email = String(value || '').trim();
    if (!email || email.indexOf('@') < 1) return 'No registrado';
    var parts = email.split('@');
    return parts[0].slice(0, 2) + '********@' + parts.slice(1).join('@');
  }

  function maskPhone(value) {
    var digits = String(value || '').replace(/\D/g, '');
    if (!digits) return 'No registrado';
    return '*******' + digits.slice(-2);
  }

  function escapeText(value) {
    return String(value || '').replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function navigate(path) {
    history.pushState({ accountSummary: true }, '', path);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { accountSummary: true } }));
  }

  function syncHomeUsername() {
    var greeting = document.querySelector('app-home .content.titular');
    if (!greeting) return;
    var spans = greeting.querySelectorAll('span');
    if (spans.length < 2) return;
    var username = savedDisplayName(storedUser()).split(/\s+/)[0];
    var target = spans[spans.length - 1];
    if (target.textContent.trim() !== username) target.textContent = username;
  }

  function icon(paths) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }

  function updateAccountBalance(value) {
    localStorage.setItem('saldo', value);
    ['cuentas', 'cuentas-home'].forEach(function (key) {
      var accounts = safeJson(localStorage.getItem(key) || '[]', []);
      if (!Array.isArray(accounts) || !accounts.length) return;
      accounts[0].saldo = value;
      localStorage.setItem(key, JSON.stringify(accounts));
    });
  }

  function openProfileEditor(screen, user) {
    if (document.getElementById(EDITOR_ID)) return;
    var displayName = savedDisplayName(user);
    var editor = document.createElement('section');
    editor.id = EDITOR_ID;
    editor.innerHTML =
      '<div class="as-editor-page">' +
        '<header class="as-editor-header"><span></span><h2>Actualización de datos</h2><button type="button" class="as-editor-close" aria-label="Cerrar">×</button></header>' +
        '<main class="as-editor-content">' +
          '<label class="as-editor-main-field"><span>¿Cómo te gustaría<br>que te llamemos?</span><input class="as-editor-alias" type="text" maxlength="40" autocomplete="off" value="' + escapeText(displayName === 'Nombre de usuario' ? '' : displayName) + '" placeholder="Nombre de usuario"></label>' +
          '<label class="as-editor-field"><span>Agregar nombre completo</span><input class="as-editor-fullname" type="text" maxlength="80" autocomplete="name" value="' + escapeText(savedFullName(user)) + '" placeholder="Nombres y apellidos"></label>' +
          '<label class="as-editor-field"><span>Saldo</span><div class="as-editor-money"><b>S/</b><input class="as-editor-balance" type="text" inputmode="decimal" value="' + escapeText(savedBalance()) + '" placeholder="0.00"></div><small>El saldo solo se muestra dentro de esta pantalla.</small></label>' +
          '<button class="as-editor-save" type="button" disabled>Guardar cambios</button>' +
        '</main>' +
      '</div>';
    screen.appendChild(editor);

    var aliasInput = editor.querySelector('.as-editor-alias');
    var fullNameInput = editor.querySelector('.as-editor-fullname');
    var balanceInput = editor.querySelector('.as-editor-balance');
    var saveButton = editor.querySelector('.as-editor-save');

    function updateSaveState() {
      saveButton.disabled = !aliasInput.value.trim();
    }

    function closeEditor() {
      if (editor.isConnected) editor.remove();
    }

    editor.querySelector('.as-editor-close').addEventListener('click', closeEditor);
    aliasInput.addEventListener('input', updateSaveState);
    updateSaveState();
    setTimeout(function () { aliasInput.focus(); }, 50);

    saveButton.addEventListener('click', function () {
      var alias = aliasInput.value.trim();
      var fullName = fullNameInput.value.trim();
      var balance = balanceInput.value.trim().replace(/\s/g, '').replace(/,/g, '');
      if (!alias) return;

      localStorage.setItem(DISPLAY_NAME_KEY, alias);
      if (fullName) {
        localStorage.setItem(FULL_NAME_KEY, fullName);
        localStorage.setItem('titular', fullName);
      } else {
        localStorage.removeItem(FULL_NAME_KEY);
      }
      if (balance && /^-?\d+(\.\d{0,2})?$/.test(balance)) updateAccountBalance(balance);

      screen.querySelector('.as-name-button strong').textContent = alias;
      screen.querySelector('.as-avatar').textContent = alias.charAt(0).toUpperCase();
      screen.querySelector('.as-profile-fullname').textContent = maskedFullName(fullName);
      syncHomeUsername();
      closeEditor();
    });
  }

  function editField(button) {
    var row = button.closest('.as-data-row');
    var copy = row && row.querySelector('.as-row-copy');
    var current = copy && copy.querySelector('small');
    if (!copy || !current || copy.querySelector('input')) return;

    var input = document.createElement('input');
    input.className = 'as-field-input';
    input.type = button.dataset.type || 'text';
    input.inputMode = button.dataset.inputmode || 'text';
    input.placeholder = button.dataset.placeholder || '';
    input.value = String(localStorage.getItem(button.dataset.key) || '');
    current.replaceWith(input);
    button.textContent = 'Guardar';
    input.focus();

    function saveField() {
      var value = input.value.trim();
      if (value) localStorage.setItem(button.dataset.key, value);
      else localStorage.removeItem(button.dataset.key);
      var text = document.createElement('small');
      if (button.dataset.key === 'email_usuario') text.textContent = maskEmail(value);
      else if (button.dataset.key === 'tel') text.textContent = maskPhone(value);
      else text.textContent = value || 'Agrega tus datos';
      input.replaceWith(text);
      button.textContent = button.dataset.label || 'Editar';
    }

    input.addEventListener('blur', saveField, { once: true });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') input.blur();
    });
  }

  function enhance(app) {
    if (!app || document.getElementById(SCREEN_ID)) return;
    var original = app.querySelector('.bienvenida-box');
    if (!original) return;

    var user = storedUser();
    var displayName = savedDisplayName(user);
    var email = firstValue([localStorage.getItem('email_usuario'), localStorage.getItem('correo_recuperacion'), user.email, user.correo, user.email_usuario]);
    var phone = firstValue([localStorage.getItem('tel'), localStorage.getItem('telefono'), localStorage.getItem('celular'), user.tel, user.telefono, user.celular, user.phone]);
    var address = firstValue([localStorage.getItem('direccion'), localStorage.getItem('domicilio'), user.direccion, user.domicilio, user.address]);

    app.classList.add('account-summary-managed');
    var screen = document.createElement('section');
    screen.id = SCREEN_ID;
    screen.innerHTML =
      '<div class="as-page">' +
        '<header class="as-header"><button class="as-back" type="button" aria-label="Volver">' + icon('<path d="m15 18-6-6 6-6"/>') + '</button><h1>Edita tus datos</h1><span></span></header>' +
        '<main class="as-content">' +
          '<section class="as-profile">' +
            '<div class="as-avatar">' + escapeText(displayName.charAt(0).toUpperCase()) + '</div>' +
            '<button class="as-name-button" type="button" aria-label="Cambiar usuario"><strong>' + escapeText(displayName) + '</strong>' + icon('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>') + '</button>' +
            '<small class="as-profile-fullname">' + escapeText(maskedFullName(savedFullName(user))) + '</small>' +
          '</section>' +
          '<section class="as-data-section"><h2>Tus datos personales</h2>' +
            '<div class="as-data-row"><span class="as-row-icon">' + icon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>') + '</span><span class="as-row-copy"><strong>Correo electrónico</strong><small>' + escapeText(maskEmail(email)) + '</small></span><button class="as-edit-field" type="button" data-key="email_usuario" data-type="email" data-inputmode="email" data-placeholder="correo@ejemplo.com" data-label="Editar">Editar</button></div>' +
            '<div class="as-data-row"><span class="as-row-icon">' + icon('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>') + '</span><span class="as-row-copy"><strong>Celular</strong><small>' + escapeText(maskPhone(phone)) + '</small></span><button class="as-edit-field" type="button" data-key="tel" data-type="tel" data-inputmode="numeric" data-placeholder="Número de celular" data-label="Editar">Editar</button></div>' +
            '<div class="as-data-row"><span class="as-row-icon">' + icon('<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>') + '</span><span class="as-row-copy"><strong>Dirección de domicilio</strong><small>' + escapeText(address || 'Agrega tus datos') + '</small></span><button class="as-edit-field as-add" type="button" data-key="direccion" data-type="text" data-placeholder="Dirección de domicilio" data-label="+">+</button></div>' +
          '</section>' +
          '<button class="as-view-data" type="button">' + icon('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>') + '<span>Ver datos</span></button>' +
          '<aside class="as-info-box">' + icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>') + '<p>Mantén tus datos actualizados para recibir alertas y comunicaciones importantes.</p></aside>' +
        '</main>' +
        '<nav class="as-bottom-nav" aria-label="Navegación principal">' +
          '<button type="button" data-route="/home">' + icon('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M9.5 20v-6h5v6"/>') + '<span>Inicio</span></button>' +
          '<button type="button" data-route="/operaciones">' + icon('<path d="M7 7h12l-3-3"/><path d="m19 7-3 3"/><path d="M17 17H5l3 3"/><path d="m5 17 3-3"/>') + '<span>Operaciones</span></button>' +
          '<button type="button" data-route="/para-ti">' + icon('<path d="M3 5h2l2 10h10l2-7H6"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/>') + '<span>Para ti</span></button>' +
          '<button class="active" type="button" data-route="/configuracion">' + icon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3A1.7 1.7 0 0 0 14 21v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14h-.2v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9A1.7 1.7 0 0 0 21 10h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>') + '<span>Configuración</span></button>' +
        '</nav>' +
      '</div>';
    document.body.appendChild(screen);

    original.remove();
    screen.querySelector('.as-back').addEventListener('click', function () { navigate('/configuracion'); });
    screen.querySelector('.as-view-data').addEventListener('click', function () { navigate('/multiple'); });
    screen.querySelector('.as-name-button').addEventListener('click', function () { openProfileEditor(screen, user); });
    screen.querySelectorAll('.as-edit-field').forEach(function (button) {
      button.addEventListener('click', function () { editField(button); });
    });
    screen.querySelectorAll('.as-bottom-nav button[data-route]').forEach(function (button) {
      button.addEventListener('click', function () {
        var route = button.getAttribute('data-route');
        if (route) navigate(route);
      });
    });
  }

  var observer = new MutationObserver(function () {
    syncHomeUsername();
    var app = document.querySelector('app-micuenta');
    if (app) enhance(app);
    else {
      var stale = document.getElementById(SCREEN_ID);
      if (stale) stale.remove();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', function (event) {
    var editProfile = event.target && event.target.closest ? event.target.closest('app-configuracion .profile-edit') : null;
    if (!editProfile) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    navigate('/micuenta');
  }, true);
  setTimeout(function () {
    syncHomeUsername();
    enhance(document.querySelector('app-micuenta'));
  }, 0);
})();
