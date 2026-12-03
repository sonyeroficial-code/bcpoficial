(function () {
  'use strict';

  var overlayId = 'bcp-login-flow';
  var orange = '#fd7900';
  var blue = '#002a8d';
  var selectedDestination = '/home';

  function savedInternetKey() {
    return (localStorage.getItem('clave') || '').replace(/\D/g, '').slice(0, 6);
  }

  function safeName() {
    var stored = {};
    try {
      var data = JSON.parse(localStorage.getItem('user-data-xmwiizz') || '{}');
      stored = data.usuario || data.user || data || {};
    } catch (error) {}
    var value = (
      localStorage.getItem('bcp-custom-display-name') ||
      stored.username || stored.usuario || stored.user ||
      localStorage.getItem('username') || ''
    ).trim();
    if (!value || value.toLowerCase() === 'usuario') return 'SONYER';
    return value.toUpperCase();
  }

  function icon(src, label, destination) {
    return '<button class="lf-option" type="button" data-destination="' + destination + '"><div class="lf-icon"><img src="' + src + '" alt=""></div><span>' + label + '</span></button>';
  }

  function shell(content, className) {
    var old = document.getElementById(overlayId);
    if (old) old.remove();
    var root = document.createElement('div');
    root.id = overlayId;
    root.className = className || '';
    root.innerHTML = content;
    document.body.classList.add('lf-active');
    document.body.appendChild(root);
    return root;
  }

  function showUser() {
    var name = safeName();
    var root = shell(
      '<div class="lf-blue"><div class="lf-top"><img class="lf-logo" src="/assets/Logo-Bcp.svg" alt="BCP"><div class="lf-top-actions"><img src="/assets/centro-de-ayuda-icon.svg" alt=""><img src="/assets/llamar-icon.svg" alt=""><img src="/assets/menu-w-icon.svg" alt=""></div></div><div class="lf-card">' +
        '<h1>Hola, ' + name + '</h1>' +
        '<p class="lf-subtitle">¡Qué bueno tenerte por aquí!</p>' +
        '<div class="lf-grid">' +
          icon('/assets/transf-qore.svg', 'Beneficios<br>Qore', '/home') +
          icon('/assets/token-externo.png', 'Token<br>Digital', '/home') +
          icon('/assets/bloquear-externo.png', 'Bloquear<br>tarjeta', '/home') +
          icon('/assets/yapear-a-celular.svg', 'Yapear a<br>celular', '/plin') +
          icon('/assets/Scan.svg', 'Pagar<br>con QR', '/qrcode') +
          icon('/assets/pagar-servicios.svg', 'Pagar<br>servicios', '/servicios') +
        '</div>' +
        '<div class="lf-user-box"><span class="lf-label">Usuario</span><img src="/assets/perfil-person-des-remake.svg" alt=""><strong>' + name + '</strong><i></i></div>' +
        '<button class="lf-main-button" id="lf-open-key">Ingresar Clave de Internet</button>' +
        '<small class="lf-version">V.5.18.8</small>' +
      '</div></div>',
      'lf-user-screen'
    );
    root.querySelector('#lf-open-key').addEventListener('click', function () { showKey('/home'); });
    root.querySelector('.lf-user-box').addEventListener('click', showUserSwitcher);
    root.querySelectorAll('.lf-option').forEach(function (option) {
      option.addEventListener('click', function () {
        showKey(option.getAttribute('data-destination') || '/home');
      });
    });
  }

  function showUserSwitcher() {
    if (document.querySelector('.lf-switcher-backdrop')) return;
    var root = document.getElementById(overlayId);
    if (!root) return;
    var name = safeName();
    var digits = (localStorage.getItem('cargo') || '76').replace(/\D/g, '').slice(-2) || '76';
    var backdrop = document.createElement('div');
    backdrop.className = 'lf-switcher-backdrop';
    backdrop.innerHTML =
      '<section class="lf-switcher" role="dialog" aria-label="Cambiar usuario">' +
        '<button class="lf-switch-handle" type="button" aria-label="Cerrar"></button>' +
        '<h2>Cambiar usuario</h2>' +
        '<h3>Personas</h3>' +
        '<button class="lf-switch-person" type="button">' +
          '<img src="/assets/perfil-user.svg" alt="">' +
          '<span><strong>' + name + '</strong><small>******' + digits + '</small></span>' +
          '<i aria-hidden="true"></i>' +
        '</button>' +
        '<div class="lf-switch-divider"></div>' +
        '<button class="lf-add-company" type="button"><b>＋</b><span>Agregar empresa</span></button>' +
      '</section>';
    root.appendChild(backdrop);
    var sheet = backdrop.querySelector('.lf-switcher');
    var startY = 0;
    var dragY = 0;
    var dragging = false;
    function close() { backdrop.remove(); }
    function closeWithSlide() {
      sheet.style.transition = 'transform .18s ease-in';
      sheet.style.transform = 'translateY(100%)';
      setTimeout(close, 180);
    }
    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) close();
    });
    backdrop.querySelector('.lf-switch-handle').addEventListener('click', close);
    backdrop.querySelector('.lf-switch-person').addEventListener('click', close);
    sheet.addEventListener('touchstart', function (event) {
      if (event.touches.length !== 1) return;
      startY = event.touches[0].clientY;
      dragY = 0;
      dragging = true;
      sheet.style.transition = 'none';
    }, { passive: true });
    sheet.addEventListener('touchmove', function (event) {
      if (!dragging || event.touches.length !== 1) return;
      dragY = Math.max(0, event.touches[0].clientY - startY);
      if (dragY > 3) event.preventDefault();
      sheet.style.transform = 'translateY(' + dragY + 'px)';
    }, { passive: false });
    sheet.addEventListener('touchend', function () {
      if (!dragging) return;
      dragging = false;
      if (dragY > window.innerHeight * .08) {
        closeWithSlide();
        return;
      }
      sheet.style.transition = 'transform .18s ease-out';
      sheet.style.transform = 'translateY(0)';
    });
  }

  var loginKeyHistoryKey = 'bcpLoginKey';

  function ensureLoginKeyHistory() {
    var current = window.history.state;
    if (current && current[loginKeyHistoryKey] === true) return true;
    var state = {};
    if (current && typeof current === 'object') {
      Object.keys(current).forEach(function (key) { state[key] = current[key]; });
    }
    state[loginKeyHistoryKey] = true;
    try {
      window.history.pushState(state, '', window.location.href);
      return true;
    } catch (error) {
      return false;
    }
  }

  function clearLoginKeyHistoryMarker() {
    var current = window.history.state;
    if (!current || current[loginKeyHistoryKey] !== true) return;
    var state = {};
    Object.keys(current).forEach(function (key) {
      if (key !== loginKeyHistoryKey) state[key] = current[key];
    });
    try { window.history.replaceState(state, '', window.location.href); } catch (error) {}
  }

  window.addEventListener('popstate', function () {
    var root = document.getElementById(overlayId);
    var state = window.history.state;

    // La navegación directa a Configurar cuenta conserva esta pantalla encima
    // hasta que el componente nuevo esté listo. Así no aparece la bienvenida.
    if (state && state.loginKeyForward === true) return;

    // Al volver desde Configurar cuenta, la entrada anterior del historial
    // corresponde a la Clave de Internet: la reconstruimos antes del render.
    if (state && state[loginKeyHistoryKey] === true) {
      if (!root || !root.classList.contains('lf-key-wrap')) showKey(selectedDestination);
      return;
    }

    if (root && root.classList.contains('lf-key-wrap')) showUser();
  }, true);

  function showKey(destination) {
    selectedDestination = destination || '/home';
    var root = shell(
      '<div class="lf-key-screen">' +
        '<button class="lf-close" id="lf-close" aria-label="Cerrar">×</button>' +
        '<h2>Ingresa tu<br>Clave de Internet</h2>' +
        '<div class="lf-key-field"><label for="lf-key">Ingresa tu Clave de Internet</label><input id="lf-key" type="password" inputmode="numeric" maxlength="6" autocomplete="off"><button id="lf-eye" type="button" aria-label="Mostrar clave"><img src="/assets/ojo-cerrado-g-icon.svg" alt=""></button></div>' +
        '<button class="lf-forgot" type="button">Olvidé mi clave</button>' +
        '<button class="lf-key-button" id="lf-enter" disabled>Ingresar</button>' +
      '</div>',
      'lf-key-wrap'
    );
    root.dataset.historyEntry = ensureLoginKeyHistory() ? '1' : '0';
    var input = root.querySelector('#lf-key');
    var enter = root.querySelector('#lf-enter');
    var eye = root.querySelector('#lf-eye');
    var buttonMessageTimer;
    function resetButton() {
      clearTimeout(buttonMessageTimer);
      enter.textContent = 'Ingresar';
      enter.classList.remove('lf-key-button-error');
      enter.disabled = input.value.length !== 6;
    }
    function showButtonError(message) {
      clearTimeout(buttonMessageTimer);
      enter.textContent = message;
      enter.classList.add('lf-key-button-error');
      enter.disabled = true;
      buttonMessageTimer = setTimeout(resetButton, 1700);
    }
    root.querySelector('#lf-close').addEventListener('click', function () {
      var state = window.history.state;
      if (root.dataset.historyEntry === '1' && state && state[loginKeyHistoryKey] === true) {
        window.history.back();
        return;
      }
      showUser();
    });
    input.addEventListener('input', function () {
      input.value = input.value.replace(/\D/g, '').slice(0, 6);
      resetButton();
    });
    eye.addEventListener('click', function () {
      var hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      eye.querySelector('img').src = hidden ? '/assets/ojo-abierto-g-icon.svg' : '/assets/ojo-cerrado-g-icon.svg';
    });
    root.querySelector('.lf-forgot').addEventListener('click', function () {
      navigateUnderOverlay('/registrar', false, true);
    });
    enter.addEventListener('click', function () {
      var saved = savedInternetKey();
      if (saved.length !== 6) {
        showButtonError('Configura una clave');
        return;
      }
      if (input.value !== saved) {
        input.value = '';
        showButtonError('Clave incorrecta');
        input.focus();
        return;
      }
      showLoading();
    });
    setTimeout(function () { input.focus(); }, 80);
  }

  function movementAmount(item) {
    var value = Number(String(item && item.montof || '0').replace(/,/g, ''));
    if (!Number.isFinite(value)) value = 0;
    return 'S/ ' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function movementDate(item) {
    var full = String(item && item.fecha || '').trim();
    if (full) {
      var dateOnly = full.split(' - ')[0].toLowerCase();
      return dateOnly.charAt(0).toUpperCase() + dateOnly.slice(1);
    }
    var shortDate = String(item && item.fechaf || '').trim().toLowerCase();
    if (shortDate) return shortDate.charAt(0).toUpperCase() + shortDate.slice(1) + ' ' + new Date().getFullYear();
    return new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date());
  }

  function movementTitle(item) {
    var value = [item && item.movimiento, item && item.tipo, item && item.destino].join(' ').toLowerCase();
    if (/cel|yape|plin/.test(value)) return 'Yapear a celular';
    if (/servicio/.test(value)) return 'Pago de servicio';
    if (/transfer/.test(value)) return 'Transferencia';
    return String(item && (item.tipo || item.movimiento) || 'Movimiento');
  }

  function movementOperation(item) {
    var seed = JSON.stringify([item && item.fecha, item && item.montof, item && item.numero, item && item.nombre]);
    var hash = 2166136261;
    for (var index = 0; index < seed.length; index += 1) {
      hash ^= seed.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return String(1000000 + ((hash >>> 0) % 9000000));
  }

  function movementReceiptText(item) {
    return [
      'Detalle de movimiento',
      movementTitle(item),
      'Monto enviado: ' + movementAmount(item),
      movementDate(item),
      'Número de operación: ' + movementOperation(item)
    ].join('\n');
  }

  var movementDetailHistoryKey = 'bcpMovementDetail';

  function closeMovementDetail() {
    var detail = document.getElementById('bcp-movement-detail');
    if (detail) detail.remove();
  }

  function pushMovementDetailHistory() {
    var state = {};
    var current = window.history.state;
    if (current && typeof current === 'object') {
      Object.keys(current).forEach(function (key) { state[key] = current[key]; });
    }
    state[movementDetailHistoryKey] = true;
    try {
      window.history.pushState(state, '', window.location.href);
      return true;
    } catch (error) {
      return false;
    }
  }

  window.addEventListener('popstate', function () {
    var detail = document.getElementById('bcp-movement-detail');
    if (!detail) return;
    var state = window.history.state;
    if (!state || state[movementDetailHistoryKey] !== true) closeMovementDetail();
  }, true);

  function showMovementDetail(item) {
    var previous = document.getElementById('bcp-movement-detail');
    if (previous) previous.remove();
    var detail = document.createElement('section');
    detail.id = 'bcp-movement-detail';
    detail.innerHTML =
      '<header class="md-header"><button class="md-back" type="button" aria-label="Volver">‹</button><h1>Detalle de movimiento</h1></header>' +
      '<main class="md-content">' +
        '<h2 class="md-type"></h2><span class="md-label">Monto enviado</span><strong class="md-amount"></strong><p class="md-date"></p>' +
        '<div class="md-actions"><button class="md-download" type="button"><img src="/assets/descargar-icon.svg" alt="">Descargar</button><button class="md-share" type="button"><img src="/assets/compartir-cop.svg" alt="">Compartir</button></div>' +
        '<div class="md-operation"><span>Número de operación</span><strong></strong></div>' +
        '<div class="md-info"><b aria-hidden="true">i</b><p>Para ver más detalles de esta operación, ingresa desde la opción Ver más en el listado de movimientos.</p></div>' +
      '</main>';
    detail.querySelector('.md-type').textContent = movementTitle(item);
    detail.querySelector('.md-amount').textContent = movementAmount(item);
    detail.querySelector('.md-date').textContent = movementDate(item);
    detail.querySelector('.md-operation strong').textContent = movementOperation(item);
    document.body.appendChild(detail);
    detail.dataset.historyEntry = pushMovementDetailHistory() ? '1' : '0';
    detail.querySelector('.md-back').addEventListener('click', function () {
      var state = window.history.state;
      if (detail.dataset.historyEntry === '1' && state && state[movementDetailHistoryKey] === true) {
        window.history.back();
        return;
      }
      closeMovementDetail();
    });
    detail.querySelector('.md-download').addEventListener('click', function () {
      var blob = new Blob([movementReceiptText(item)], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'movimiento-' + movementOperation(item) + '.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 500);
    });
    detail.querySelector('.md-share').addEventListener('click', function () {
      var button = this;
      var text = movementReceiptText(item);
      if (navigator.share) {
        navigator.share({ title: 'Detalle de movimiento', text: text }).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          var original = button.innerHTML;
          button.textContent = 'Copiado';
          setTimeout(function () { button.innerHTML = original; }, 1200);
        }).catch(function () {});
      }
    });
  }

  function showLoading() {
    clearLoginKeyHistoryMarker();
    shell(
      '<div class="lf-loading"><div class="lf-loader"><span></span><img src="/assets/lg_favicon_light.svg" alt=""></div><p>Espere un momento<br>por favor</p></div>',
      'lf-loading-wrap'
    );
    setTimeout(function () {
      navigateUnderOverlay(selectedDestination, selectedDestination === '/home');
    }, 2300);
  }

  function navigateUnderOverlay(path, waitForHome, preserveKeyHistory) {
    var navigationState = { loginComplete: true };
    if (preserveKeyHistory) navigationState.loginKeyForward = true;
    history.pushState(navigationState, '', path);
    window.dispatchEvent(new PopStateEvent('popstate', { state: navigationState }));
    var started = Date.now();
    var timer = setInterval(function () {
      var appRoot = document.querySelector('app-root');
      var text = (appRoot || {}).textContent || '';
      var ready;
      if (path === '/registrar') {
        ready = !!document.querySelector('app-registrar');
      } else {
        ready = waitForHome ? /Tus productos|Inicio|Operaciones/i.test(text) : text.trim().length > 0;
      }
      if (!ready && Date.now() - started < 4000) return;
      clearInterval(timer);
      var root = document.getElementById(overlayId);
      if (root) root.remove();
      document.body.classList.remove('lf-active');
    }, 50);
  }

  function installStyle() {
    if (document.getElementById('bcp-login-flow-style')) return;
    var style = document.createElement('style');
    style.id = 'bcp-login-flow-style';
    style.textContent = [
      '#'+overlayId+'{position:fixed;inset:0;z-index:2147483000;background:#fff;overflow:auto;font-family:FlexoSoft-Regular,Roboto,sans-serif;color:#252932}',
      '#'+overlayId+' *{box-sizing:border-box}',
      'body.lf-active{overflow:hidden!important}',
      'body.lf-active>app-root{visibility:hidden!important}',
      '.lf-blue{position:relative;width:100%;height:100vh;height:100dvh;overflow:hidden;padding-top:12vh;background-color:#029;background-image:url(/assets/night-des-remake.svg);background-position-x:right;background-position-y:-40vw;background-repeat:no-repeat;background-size:114%}',
      '.lf-top{position:absolute;inset:0 0 auto 0;height:12vh;padding:2vh;display:flex;align-items:flex-start;justify-content:space-between}',
      '.lf-logo{width:18vw;height:6vw;object-fit:contain}',
      '.lf-top-actions{display:flex;align-items:center;gap:6vw}',
      '.lf-top-actions img{width:6vw;height:6vw;max-width:4vh;max-height:4vh;object-fit:contain;filter:brightness(0) invert(1)}',
      '.lf-card{position:relative;width:100%;height:88vh;height:88dvh;padding:4vh 7vw 2vh;background:#fff;border-radius:9vw 9vw 0 0;display:flex;flex-direction:column;align-items:center;overflow:hidden}',
      '.lf-card h1{margin:0;color:#073b91;font-size:5.7vw;font-weight:600;line-height:1.15;text-align:center}',
      '.lf-subtitle{margin:4vw 0 3vh;font-size:4vw;color:#343942;text-align:center}',
      '.lf-grid{width:100%;display:grid;grid-template-columns:repeat(3,1fr);column-gap:5vw;row-gap:.8vh}',
      '.lf-option{display:flex;flex-direction:column;align-items:center;text-align:center;font-size:1.7vh;line-height:2.5vh;color:#30343e;border:0;background:none;padding:0;font-family:inherit;-webkit-tap-highlight-color:transparent}',
      '.lf-icon{width:5.5vh;height:5.5vh;display:flex;align-items:center;justify-content:center;margin-bottom:1vh;border-radius:50%;background:'+orange+'}',
      '.lf-icon img{width:100%;height:100%;object-fit:contain}',
      '.lf-option:first-child .lf-icon img{width:45%;height:45%;filter:brightness(0) invert(1)}',
      '.lf-user-box{position:relative;width:100%;height:6.5vh;margin-top:4vh;border:.1vh solid #bfc1c5;border-radius:1.2vh;display:flex;align-items:center;padding:0 5.5vh 0 2vh}',
      '.lf-user-box{cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.lf-user-box .lf-label{position:absolute;top:-1.2vh;left:2.8vh;padding:0 .7vh;background:#fff;color:#626872;font-size:1.7vh}',
      '.lf-user-box img{width:3.5vh;height:3.5vh;margin-right:1.2vh}',
      '.lf-user-box strong{font-size:1.9vh;color:#26334a;font-weight:600}',
      '.lf-user-box i{position:absolute;right:2.3vh;width:0;height:0;border-left:.9vh solid transparent;border-right:.9vh solid transparent;border-top:1.1vh solid #606976}',
      '.lf-main-button,.lf-key-button{border:0;background:'+orange+';color:#fff;border-radius:5vh;font-size:2vh;font-weight:500;-webkit-tap-highlight-color:transparent}',
      '.lf-main-button{position:absolute;left:7vw;right:7vw;bottom:7.2vh;width:auto;min-height:6vh;margin:0;padding:1.35vh 2vw;flex-shrink:0}',
      '.lf-version{position:absolute;left:0;right:0;bottom:2.2vh;margin:0;color:#aaa;font-size:1.35vh;text-align:center;z-index:1}',
      '.lf-switcher-backdrop{position:fixed;inset:0;z-index:20;background:#0008;display:flex;align-items:flex-end;justify-content:center}',
      '.lf-switcher{position:relative;width:100%;height:82vh;padding:5vh 5.5vw 3vh;background:#fff;border-radius:3vw 3vw 0 0;color:#142e80;animation:lf-sheet-in .2s ease-out;will-change:transform}',
      '.lf-switch-handle{position:absolute;top:1.1vh;left:50%;width:7vw;height:.55vh;transform:translateX(-50%);border:0;border-radius:2vh;background:#c6c8cc}',
      '.lf-switcher h2{margin:0;font-size:3.8vw;font-weight:600}',
      '.lf-switcher h3{margin:4.5vh 0 4vh;font-size:3vw;font-weight:500}',
      '.lf-switch-person{width:100%;min-height:7.5vh;padding:0;border:0;background:#fff;display:flex;align-items:center;text-align:left;color:#222;-webkit-tap-highlight-color:transparent}',
      '.lf-switch-person img{width:5.5vh;height:5.5vh;margin-right:4.5vw;object-fit:contain}',
      '.lf-switch-person span{display:flex;flex-direction:column;gap:.55vh}',
      '.lf-switch-person strong{font-size:2.7vw;font-weight:500}',
      '.lf-switch-person small{color:#6f7075;font-size:2.1vw;letter-spacing:.12vw}',
      '.lf-switch-person i{position:relative;width:3.6vh;height:3.6vh;margin-left:auto;border:.45vh solid '+orange+';border-radius:50%}',
      '.lf-switch-person i:after{content:"";position:absolute;inset:.5vh;border-radius:50%;background:'+orange+'}',
      '.lf-switch-divider{width:100%;height:.1vh;margin:3vh 0 2.7vh;background:#d5d5d5}',
      '.lf-add-company{border:0;background:none;color:'+orange+';display:flex;align-items:center;gap:2vw;font-size:2.8vw;font-weight:600;-webkit-tap-highlight-color:transparent}',
      '.lf-add-company b{font-size:4.5vw;font-weight:300;line-height:1}',
      '.lf-add-company span{font-weight:600}',
      '.lf-key-screen{position:relative;min-height:100vh;padding:14vh 4.5vw 4vh;background:#fff}',
      '.lf-close{position:absolute;top:6.2vh;right:8vw;border:0;background:none;color:#97999c;font-size:3.5vh;line-height:1}',
      '.lf-key-screen h2{margin:0 0 4.2vh;color:#073b91;font-size:3.35vh;line-height:1.16;text-align:center;font-weight:500}',
      '.lf-key-field{position:relative;width:94%;height:7.1vh;margin:0 auto;border:1px solid #bbbfc4;border-radius:1.2vh;display:flex;align-items:center;padding:0 6vh 0 1.8vh}',
      '.lf-key-field label{position:absolute;top:-1.05vh;left:2vh;padding:0 .65vh;background:#fff;color:#656a73;font-size:1.55vh}',
      '.lf-key-field input{width:100%;border:0;outline:0;font-size:2.05vh;letter-spacing:.4vh;color:#343942;background:transparent}',
      '.lf-key-field button{position:absolute;right:1.5vh;border:0;background:none}',
      '.lf-key-field button img{width:2.75vh;height:2.75vh}',
      '.lf-forgot{display:block;margin:3.2vh 4vw 5vh auto;border:0;background:none;color:#e57400;font-size:1.7vh;font-weight:600}',
      '.lf-key-button{display:block;width:56%;min-height:5.5vh;margin:0 auto}',
      '.lf-key-button:disabled{background:#eff2f2;color:#bdc0c5}',
      '.lf-key-button.lf-key-button-error:disabled{background:#d94b43;color:#fff}',
      '#bcp-movement-detail{position:fixed;inset:0;z-index:2147483600;min-height:100vh;min-height:100dvh;overflow:auto;background:#fff;color:#252932;font-family:FlexoSoft-Regular,Roboto,sans-serif}',
      '#bcp-movement-detail *{box-sizing:border-box}',
      '.md-header{position:relative;height:7.2vh;min-height:52px;border-bottom:1px solid #e5e7eb;display:flex;align-items:center;justify-content:center;background:#fff;box-shadow:0 2px 8px #001b5c0a}',
      '.md-header h1{margin:0;font-size:1.95vh;font-weight:700;color:#252932}',
      '.md-back{position:absolute;left:4.5vw;top:50%;width:4vh;height:4vh;transform:translateY(-50%);border:0;background:none;color:#606874;font-size:4.5vh;font-weight:300;line-height:.75}',
      '.md-content{padding:4.3vh 6vw 7vh;text-align:center}',
      '.md-type{margin:0;color:#252932;font-size:2.65vh;font-weight:750;line-height:1.2}',
      '.md-label{display:table;margin:1.2vh auto 1.4vh;padding:.4vh 1.4vw;border-radius:.35vh;background:#f0f4ff;color:#003b7d;font-size:1.3vh;font-weight:700}',
      '.md-amount{display:block;color:#003b7d;font-size:4.9vh;font-weight:400;line-height:1.1}',
      '.md-date{margin:1.35vh 0 3.8vh;color:#777d84;font-size:1.82vh;line-height:1.3}',
      '.md-actions{display:flex;align-items:center;justify-content:space-around;padding:0 6vw}',
      '.md-actions button{min-width:32%;border:0;background:none;color:#e87900;font-family:inherit;font-size:1.9vh;font-weight:700;display:flex;align-items:center;justify-content:center;gap:1.7vw}',
      '.md-actions img{width:2.7vh;height:2.7vh;object-fit:contain}',
      '.md-operation{margin-top:5.5vh;padding:0 0 2.2vh;border-bottom:1px solid #e2e4e8;display:flex;align-items:center;justify-content:space-between;text-align:left}',
      '.md-operation span{color:#606874;font-size:1.7vh}',
      '.md-operation strong{color:#252932;font-size:1.68vh;font-weight:700}',
      '.md-info{margin-top:4.2vh;padding:2vh 3vw;border-radius:1.25vh;background:#edf3ff;color:#003b7d;display:flex;align-items:center;gap:2.6vw;text-align:left}',
      '.md-info b{width:3vh;height:3vh;flex:0 0 3vh;border:.25vh solid #003b7d;border-radius:50%;display:grid;place-items:center;font-family:serif;font-size:1.75vh;font-weight:700}',
      '.md-info p{margin:0;font-size:1.45vh;line-height:1.3;font-weight:600}',
      '.lf-loading{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:5vh;background:#fff}',
      '.lf-loader{position:relative;width:9.5vh;height:9.5vh;border-radius:50%;display:flex;align-items:center;justify-content:center}',
      '.lf-loader span{position:absolute;inset:0;border:.6vh solid #f0f0f0;border-right-color:'+orange+';border-top-color:'+orange+';border-radius:50%;animation:lf-spin 1s linear infinite}',
      '.lf-loader img{width:4vh;height:4vh;object-fit:contain}',
      '.lf-loading p{margin-top:2vh;color:#8b8d92;font-size:1.7vh;line-height:1.45;text-align:center}',
      '.approval-wait{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;color:#fff;font-size:12px;font-weight:800;letter-spacing:.01em;text-align:center}',
      '.approval-wait:before{content:"";width:18px;height:18px;flex:0 0 18px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:lf-spin .65s linear infinite}',
      '.lf-save-loading{display:flex!important;align-items:center!important;justify-content:center!important;gap:1.2vh!important}',
      '.lf-save-spinner{width:2.3vh;height:2.3vh;flex:0 0 2.3vh;border:.28vh solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:lf-spin .65s linear infinite}',
      '@keyframes lf-spin{to{transform:rotate(360deg)}}',
      '@keyframes lf-sheet-in{from{transform:translateY(100%)}to{transform:translateY(0)}}'
    ].join('');
    document.head.appendChild(style);
  }

  installStyle();

  document.addEventListener('input', function (event) {
    var input = event.target;
    if (!input.matches || !input.matches('input[placeholder="6 digitos"]')) return;
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
  }, true);

  function syncSettingsBalance(container) {
    var balanceInput = container.querySelector('input[placeholder="0.00"]');
    if (!balanceInput) return;
    var balance = (balanceInput.value || '0').trim() || '0';
    localStorage.setItem('saldo', balance);
    ['cuentas', 'cuentas-home'].forEach(function (storageKey) {
      var saved = localStorage.getItem(storageKey);
      if (!saved) return;
      try {
        var accounts = JSON.parse(saved);
        if (!Array.isArray(accounts) || !accounts[0]) return;
        accounts[0].saldo = balance;
        localStorage.setItem(storageKey, JSON.stringify(accounts));
      } catch (error) {}
    });
  }

  function savedYapeoCount() {
    try {
      var history = JSON.parse(localStorage.getItem('tsfn') || '[]');
      return Array.isArray(history) ? history.length : 0;
    } catch (error) {
      return 0;
    }
  }

  function updateYapeoCounter() {
    if (!document.body || typeof document.createTreeWalker !== 'function') return;
    var count = savedYapeoCount();
    var label = count + (count === 1 ? ' yapeo' : ' yapeos');
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (!/^\s*\d+\s+yapeos?\s*$/i.test(node.nodeValue || '')) continue;
      if (node.nodeValue.trim() !== label) node.nodeValue = label;
    }
    document.querySelectorAll('button').forEach(function (button) {
      if (/^Guardar cambios$/i.test((button.textContent || '').trim())) button.textContent = 'Guardar';
    });
  }

  var yapeoUpdatePending = false;
  function scheduleYapeoCounterUpdate() {
    if (yapeoUpdatePending) return;
    yapeoUpdatePending = true;
    setTimeout(function () {
      yapeoUpdatePending = false;
      updateYapeoCounter();
    }, 40);
  }

  if (typeof MutationObserver === 'function') {
    new MutationObserver(scheduleYapeoCounterUpdate).observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
  window.addEventListener('storage', scheduleYapeoCounterUpdate);
  window.addEventListener('pageshow', scheduleYapeoCounterUpdate);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') scheduleYapeoCounterUpdate();
  });
  scheduleYapeoCounterUpdate();

  document.addEventListener('click', function (event) {
    if (document.getElementById('bcp-movement-detail')) return;
    var wrapper = event.target.closest && event.target.closest('.lista > div');
    if (!wrapper || !wrapper.querySelector('.primera') || !wrapper.querySelector('.monto')) return;
    var siblings = Array.prototype.filter.call(wrapper.parentElement.children, function (node) {
      return node.querySelector && node.querySelector('.primera') && node.querySelector('.monto');
    });
    var selectedIndex = siblings.indexOf(wrapper);
    var history = [];
    try {
      history = JSON.parse(localStorage.getItem('tsfn') || '[]');
      if (!Array.isArray(history)) history = [];
    } catch (error) { history = []; }
    var item = history.slice().reverse()[selectedIndex];
    if (!item) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    showMovementDetail(item);
  }, true);

  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('button');
    if (!button || !/^Guardar(?: cambios)?$/i.test((button.textContent || '').trim())) return;
    if (button.dataset.lfSaveReady === '1') {
      delete button.dataset.lfSaveReady;
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    var container = button.closest('.bienvenida-box') || document;
    var keyInput = container.querySelector('input[placeholder="6 digitos"]');
    var key = keyInput ? keyInput.value.replace(/\D/g, '').slice(0, 6) : '';
    var original = button.innerHTML;

    if (keyInput && key.length > 0 && key.length !== 6) {
      button.textContent = 'Guardar';
      if (keyInput) keyInput.focus();
      return;
    }

    button.disabled = true;
    button.classList.add('lf-save-loading');
    button.innerHTML = '<span class="lf-save-spinner" aria-hidden="true"></span><span>Guardando cambios...</span>';
    setTimeout(function () {
      if (!button.isConnected) return;
      button.disabled = false;
      button.classList.remove('lf-save-loading');
      button.innerHTML = original;
      syncSettingsBalance(container);
      button.dataset.lfSaveReady = '1';
      button.click();
    }, 1100);
  }, true);

  document.addEventListener('click', function (event) {
    if (document.getElementById(overlayId)) return;
    if ((location.pathname.replace(/\/+$/, '') || '/') !== '/') return;
    var button = event.target.closest && event.target.closest('button.ingresar');
    if (!button || button.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    showUser();
  }, true);

  window.BCPLoginFlow = { showUser: showUser, showKey: showKey, showLoading: showLoading };
})();
