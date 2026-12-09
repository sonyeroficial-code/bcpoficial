(function () {
  'use strict';

  var FLOW_ID = 'bcp-bank-transfer-flow';
  var STYLE_ID = 'bcp-bank-transfer-flow-style';
  var BANKS = [
    'CAJA CMAC AREQUIPA', 'FINANCIERA EFECTIVA', 'DALE', 'BBVA',
    'INTERBANK', 'SCOTIABANK', 'BANBIF', 'BANCO DE LA NACIÓN',
    'BANCO PICHINCHA', 'BANCO FALABELLA', 'BANCO RIPLEY', 'MIBANCO',
    'CAJA HUANCAYO', 'CAJA PIURA', 'CAJA CUSCO', 'CAJA TRUJILLO',
    'CAJA SULLANA', 'FINANCIERA CONFIANZA', 'COMPARTAMOS FINANCIERA'
  ];

  function cleanPath() {
    return location.pathname.replace(/\/+$/, '') || '/';
  }

  function escapeText(value) {
    return String(value || '').replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function titleCase(value) {
    return String(value || '').trim().toLowerCase().replace(/(^|\s)\S/g, function (char) {
      return char.toUpperCase();
    });
  }

  function findSavedName(number) {
    try {
      var contacts = JSON.parse(localStorage.getItem('contactos-yape') || '[]');
      var found = contacts.find(function (contact) {
        return String(contact.number || contact.numero || '').replace(/\D/g, '') === number;
      });
      return found ? titleCase(found.name || found.nombre) : '';
    } catch (error) {
      return '';
    }
  }

  function savedAccounts() {
    var result = [];
    try {
      var stored = localStorage.getItem('cuentas') || localStorage.getItem('cuentas-home') || '[]';
      var accounts = JSON.parse(stored);
      if (!Array.isArray(accounts)) return result;
      result = accounts.filter(function (item) { return item && (item.numero || item.nombre); }).sort(function (left, right) {
        return Number(!!right.seleccionado) - Number(!!left.seleccionado);
      }).map(function (item) {
        var currency = String(item.moneda || item.currency || '').toUpperCase().includes('USD') || /d[oó]lar/i.test(item.nombre || '') ? '$' : 'S/';
        return {
          name: item.nombre || 'Cuenta Digital Soles',
          digits: String(item.numero || '').slice(-4),
          balance: String(item.saldo || '0.00'),
          currency: currency
        };
      });
    } catch (error) {}
    return result;
  }

  function fallbackAccount() {
    return {
      name: 'Cuenta de ahorros',
      digits: String(localStorage.getItem('cargo') || '6446').slice(-4),
      balance: String(localStorage.getItem('saldo') || '0.00'),
      currency: 'S/'
    };
  }

  function initials(name) {
    var words = String(name || 'D').trim().split(/\s+/);
    return words.slice(0, 2).map(function (word) { return word.charAt(0); }).join('').toUpperCase() || 'D';
  }

  function installStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#'+FLOW_ID+'{position:fixed;inset:0;z-index:2147481500;background:#fff;color:#20252c;font-family:FlexoSoft-Regular,Roboto,sans-serif;overflow:hidden}',
      '#'+FLOW_ID+' *{box-sizing:border-box}',
      '.bt-page{height:100vh;height:100dvh;background:#fff;display:flex;flex-direction:column}',
      '#'+FLOW_ID+'.bt-sheet-open .bt-content{overflow:hidden!important;touch-action:none!important}',
      '.bt-header{height:6.5vh;min-height:54px;display:flex;align-items:center;border-bottom:1px solid #e8eaed;box-shadow:0 2px 7px #001b5c0b;padding:0 4vw}',
      '.bt-header button{width:9vw;height:5vh;border:0;background:none;color:#616972;font-size:4.2vh;line-height:1;display:grid;place-items:center}',
      '.bt-header h1{flex:1;margin:0;text-align:center;font-size:2.2vh;font-weight:650;color:#20252c}',
      '.bt-content{flex:1;min-height:0;overflow:auto;padding:2.2vh 5.5vw calc(3vh + env(safe-area-inset-bottom,0px));-webkit-overflow-scrolling:touch}',
      '.bt-person{text-align:center;padding:0 0 2.3vh;border-bottom:1px solid #e5e6e8}',
      '.bt-avatar{width:6.4vh;height:6.4vh;margin:0 auto 1vh;border-radius:50%;background:#367dec;color:#fff;display:grid;place-items:center;font-size:2.25vh}',
      '.bt-person-edit{display:block;width:100%;padding:0;border:0;outline:0;background:transparent;text-align:center;font-family:inherit;-webkit-appearance:none;appearance:none}',
      '.bt-name{font-size:2.25vh;font-weight:650;color:#1e2228}',
      '.bt-number{margin-top:.55vh;font-size:1.95vh;color:#4f555c;letter-spacing:.03em}',
      '.bt-person-edit:focus{border:0;outline:0;background:transparent;box-shadow:none}',
      '.bt-section{margin-top:5.3vh}',
      '.bt-label{display:flex;align-items:center;gap:2vw;color:#002a78;font-size:2.05vh;font-weight:700}',
      '.bt-info{width:2.7vh;height:2.7vh;border:2px solid #f07b00;border-radius:50%;display:grid;place-items:center;color:#f07b00;font-family:serif;font-size:1.7vh;font-weight:700}',
      '.bt-amount-row{display:flex;align-items:baseline;margin-top:2.9vh;color:#003b8f}',
      '.bt-currency{font-size:5.2vh;font-weight:400}',
      '.bt-amount{width:72%;border:0;outline:0;background:transparent;color:#003b8f;font-family:inherit;font-size:5.2vh;font-weight:400;line-height:1}',
      '.bt-amount::placeholder{color:#aeb3b8}',
      '.bt-destination{margin-top:6.5vh}',
      '.bt-select{position:relative;width:100%;height:7.2vh;margin-top:2.8vh;border:1px solid #aeb3b8;border-radius:1.2vh;background:#fff;padding:0 5.5vw 0 3.5vw;text-align:left;color:#5d636b;font-family:inherit;font-size:1.9vh;font-weight:550}',
      '.bt-select.selected{padding-top:1.25vh;color:#1f252c;font-weight:650}',
      '.bt-select.selected:before{content:"Entidad Financiera";position:absolute;left:3vw;top:-1.05vh;padding:0 .7vw;background:#fff;color:#687078;font-size:1.45vh;font-weight:500}',
      '.bt-select:after{content:"";position:absolute;right:3.3vw;top:50%;width:0;height:0;border-left:1.05vh solid transparent;border-right:1.05vh solid transparent;border-top:1.15vh solid #7b828b;transform:translateY(-25%)}',
      '.bt-from{display:none;margin-top:5.1vh}',
      '.bt-from.visible{display:block;animation:bt-rise .28s ease-out both}',
      '.bt-from-head{display:flex;align-items:center;justify-content:space-between}',
      '.bt-eye{width:4.4vh;height:4.4vh;padding:.7vh;border:0;background:none;display:grid;place-items:center}',
      '.bt-eye img{width:2.5vh;height:2.5vh;display:block;object-fit:contain}',
      '.bt-account{margin-top:2.2vh;border:1px solid #e1e4e8;border-radius:1.35vh;box-shadow:0 2px 7px #001b5c18;padding:2.2vh 3.5vw;display:flex;align-items:center;justify-content:space-between}',
      '.bt-account-copy strong{display:block;font-size:1.8vh;font-weight:700}',
      '.bt-account-copy small{display:block;margin-top:.5vh;color:#8b9097;font-size:1.5vh}',
      '.bt-balance{font-size:1.8vh;font-weight:700}',
      '.bt-continue{position:sticky;bottom:0;width:76%;height:6.2vh;margin:7vh auto 0;border:0;border-radius:6vh;background:#eef0f2;color:#c4c7cb;font-family:inherit;font-size:2vh;font-weight:600;display:block}',
      '.bt-continue.ready{background:#fd7900;color:#fff;box-shadow:0 5px 16px #fd790033}',
      '.bt-backdrop{position:absolute;inset:0;background:#0007;display:flex;align-items:flex-end;z-index:5;animation:bt-fade .18s ease-out both}',
      '.bt-sheet{width:100%;max-height:76vh;background:#fff;border-radius:3.2vh 3.2vh 0 0;padding:1.2vh 5.5vw calc(2.5vh + env(safe-area-inset-bottom,0px));overflow:auto;overscroll-behavior:contain;touch-action:pan-y;animation:bt-sheet-up .3s cubic-bezier(.22,1,.36,1) both;will-change:transform}',
      '.bt-handle{width:14vw;height:.55vh;margin:0 auto 3.7vh;border-radius:2vh;background:#e3e5e8}',
      '.bt-sheet h2{margin:0 0 1.9vh;color:#003b8f;font-size:2.05vh;font-weight:700}',
      '.bt-bank{width:100%;min-height:6.5vh;border:0;border-bottom:1px solid #eceef1;background:#fff;display:flex;align-items:center;gap:3.2vw;text-align:left;font-family:inherit;color:#252a31;font-size:1.85vh;font-weight:600}',
      '.bt-bank-icon{width:5.4vh;height:5.4vh;flex:0 0 5.4vh;border-radius:50%;background:#1260dc;color:#fff;display:grid;place-items:center;font-size:1.55vh;font-weight:700;overflow:hidden}',
      '.bt-bank-icon img{width:100%;height:100%;object-fit:contain}',
      '.bt-bank-arrow{margin-left:auto;color:#7e858d;font-size:3.2vh;font-weight:300}',
      '.bt-other-title{margin-top:2.5vh!important;margin-bottom:.8vh!important}',
      '.bt-more{width:100%;height:6.2vh;border:0;background:#fff;color:#ec7800;font-family:inherit;font-size:1.9vh;font-weight:700;display:flex;align-items:center;justify-content:center;gap:2.5vw}',
      '.bt-more[hidden]{display:none!important}',
      '.bt-more i{width:1.4vh;height:1.4vh;border-right:.35vh solid #ec7800;border-bottom:.35vh solid #ec7800;transform:rotate(45deg) translateY(-.3vh)}',
      '.bt-skeleton{height:14.8vh;overflow:hidden;position:relative}',
      '.bt-skeleton-row{height:7.4vh;border-bottom:1px solid #eceef1;display:flex;align-items:center;gap:3.2vw}',
      '.bt-sk-circle{width:5.4vh;height:5.4vh;border-radius:50%;background:#edf0f4}',
      '.bt-sk-line{width:36vw;height:1.8vh;background:#edf0f4}',
      '.bt-sk-arrow{margin-left:auto;width:7vw;height:1.8vh;background:#edf0f4}',
      '.bt-skeleton:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,#ffffffcc 48%,transparent 76%);transform:translateX(-105%);animation:bt-shimmer 1.1s ease-in-out infinite}',
      '.bt-other-list{max-height:21vh;overflow-y:auto;overscroll-behavior:contain;animation:bt-rise .28s ease-out both;-webkit-overflow-scrolling:touch}',
      '.bt-account-sheet{max-height:70vh}',
      '.bt-account-option{width:100%;min-height:8.6vh;border:0;border-bottom:1px solid #e6e8eb;background:#fff;padding:1.4vh 1vw;display:flex;align-items:center;justify-content:space-between;text-align:left;font-family:inherit}',
      '.bt-account-option strong{display:block;color:#202830;font-size:1.78vh;font-weight:700}',
      '.bt-account-option small{display:block;margin-top:.65vh;color:#858b92;font-size:1.55vh}',
      '.bt-account-option b{color:#202830;font-size:1.8vh;font-weight:700}',
      '.bt-processing{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;z-index:2147481700!important;background:#012b8e!important;color:#fff;display:flex!important;flex-direction:column;align-items:center;justify-content:center}',
      '.bt-loader{position:relative;width:10vh;height:10vh}',
      '.bt-loader:before{content:"";position:absolute;inset:0;border:.65vh solid #003479;border-top-color:#fd7900;border-right-color:#fd7900;border-radius:50%;animation:bt-spin .8s linear infinite}',
      '.bt-loader img{position:absolute;inset:0;margin:auto;width:5vh;height:5vh}',
      '.bt-processing p{margin:3vh 0 0;font-size:2.2vh;font-weight:400}',
      '.btc-page{height:100vh;height:100dvh;background:#fff;display:flex;flex-direction:column;color:#20252c}',
      '.btc-content{flex:1;min-height:0;overflow:auto;padding:2.8vh 5.5vw calc(3vh + env(safe-area-inset-bottom,0px));-webkit-overflow-scrolling:touch}',
      '.btc-amount{text-align:center;color:#003b8f;font-size:5.4vh;font-weight:400;line-height:1.08;margin-top:1vh}',
      '.btc-subtitle{text-align:center;color:#7d838a;font-size:1.8vh;margin-top:1.6vh}',
      '.btc-details{margin-top:6.6vh}',
      '.btc-row{display:grid;grid-template-columns:34% 66%;gap:2vw;padding:2.2vh 0;border-bottom:1px solid #dfe2e5;font-size:1.8vh}',
      '.btc-row-label{color:#545b63}',
      '.btc-row-value{text-align:right;color:#252a31;font-weight:650;min-width:0}',
      '.btc-row-value span{display:block;margin-top:.65vh;color:#747b83;font-weight:400}',
      '.btc-free{color:#252a31!important;font-weight:700!important}',
      '.btc-message-wrap{margin-top:4.5vh}',
      '.btc-message{width:100%;height:7vh;border:1px solid #9da3a9;border-radius:1.2vh;padding:0 3.2vw;background:#fff;color:#252a31;font-family:inherit;font-size:1.8vh;outline:0}',
      '.btc-message:focus{border-color:#003b8f;box-shadow:0 0 0 1px #003b8f}',
      '.btc-message::placeholder{color:#a1a6ac}',
      '.btc-counter{text-align:right;color:#858b92;font-size:1.45vh;margin-top:1vh}',
      '.btc-token{margin-top:4.7vh;min-height:7.2vh;border-radius:1.1vh;background:#f0f5ff;color:#164d92;display:flex;align-items:center;gap:3.5vw;padding:1.6vh 4vw;font-size:1.55vh;line-height:1.3}',
      '.btc-token-icon{width:3.7vh;height:3.7vh;flex:0 0 3.7vh;border:2px solid #15509a;border-radius:50%;display:grid;place-items:center;font-size:1.5vh;font-weight:800;letter-spacing:-.05em}',
      '.btc-confirm{width:76%;height:6.2vh;margin:5.2vh auto 0;border:0;border-radius:6vh;background:#fd7900;color:#fff;font-family:inherit;font-size:2vh;font-weight:650;display:block;box-shadow:0 5px 16px #fd79002e}',
      '.bta-content .bt-section{margin-top:4.7vh}',
      '.bta-recipient-account{margin-top:.65vh;font-size:1.95vh;color:#4f555c;letter-spacing:.03em}',
      '.bta-recipient-currency{margin-top:.7vh;font-size:1.6vh;color:#858b92}',
      '.bta-destination-picker{width:100%;min-height:6.6vh;margin-top:2.2vh;padding:0 3.4vw;border:1px solid #dfe2e6;border-radius:1.2vh;background:#fff;display:flex;align-items:center;gap:3vw;color:#252a31;font-family:inherit;text-align:left;box-shadow:0 2px 7px #001b5c12}',
      '.bta-destination-picker span{color:#6f767e;font-size:1.55vh}',
      '.bta-destination-picker strong{margin-left:auto;color:#002a78;font-size:1.85vh;font-weight:700}',
      '.bta-destination-picker i{color:#7e858d;font-size:2.8vh;font-style:normal;line-height:1}',
      '.bta-content .bt-from{margin-top:5.2vh}',
      '.bta-content .bt-continue{position:static;margin-top:5.4vh}',
      '@keyframes bt-shimmer{to{transform:translateX(105%)}}',
      '@keyframes bt-spin{to{transform:rotate(360deg)}}',
      '@keyframes bt-rise{from{opacity:0;transform:translateY(1vh)}to{opacity:1;transform:none}}',
      '@keyframes bt-sheet-up{from{transform:translateY(100%)}to{transform:none}}',
      '@keyframes bt-fade{from{opacity:0}to{opacity:1}}'
    ].join('');
    document.head.appendChild(style);
  }

  function navigate(path, params) {
    var query = new URLSearchParams(params || {}).toString();
    var url = path + (query ? '?' + query : '');
    history.pushState({ bankTransfer: true }, '', url);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { bankTransfer: true } }));
  }

  function replaceNavigate(path, params) {
    var query = new URLSearchParams(params || {}).toString();
    var url = path + (query ? '?' + query : '');
    history.replaceState({ bankTransfer: true }, '', url);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { bankTransfer: true } }));
  }

  function showAccountTransferFlow(routeParams) {
    if (document.getElementById(FLOW_ID)) return;
    installStyle();
    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();

    var originalParams = {};
    routeParams.forEach(function (value, key) { originalParams[key] = value; });
    var transferType = routeParams.get('tipo') || '1';
    var isQrTransfer = routeParams.get('qr') === 'true' || routeParams.get('qr') === '1';
    var rawName = String(routeParams.get('nombre') || '').replace(/\u200b/g, '');
    var name = titleCase(rawName) || (isQrTransfer ? '' : 'Destinatario');
    var destinationAccount = routeParams.get('cuenta') || routeParams.get('numero') || (isQrTransfer ? 'Código QR' : routeParams.get('destino') || '**** 9999');
    var destination = routeParams.get('destino') || (isQrTransfer ? 'QR' : '');
    var movement = routeParams.get('movimiento') || (isQrTransfer ? 'PAGO QR' : 'TRANSFERENCIA');
    var accounts = savedAccounts();
    var account = accounts[0] || fallbackAccount();
    var balanceVisible = false;
    var amount = '0.00';
    var message = routeParams.get('message') || '';
    var activeProcessing = null;
    var legacyQrObserver = null;

    var root = document.createElement('section');
    root.id = FLOW_ID;
    document.body.appendChild(root);

    function disposeFlow() {
      window.removeEventListener('popstate', handleBack);
      if (legacyQrObserver) legacyQrObserver.disconnect();
      legacyQrObserver = null;
      if (activeProcessing && activeProcessing.isConnected) activeProcessing.remove();
      activeProcessing = null;
      if (root.isConnected) root.remove();
    }

    function handleBack(event) {
      if (event.state && event.state.bankTransfer) return;
      disposeFlow();
    }

    function formattedDestination(value) {
      var raw = String(value || '').trim();
      if (/^\d{4,}$/.test(raw)) return '**** ' + raw.slice(-4);
      return raw;
    }

    function showProcessing() {
      if (activeProcessing) return;
      var processing = document.createElement('div');
      processing.className = 'bt-processing';
      processing.innerHTML = '<div class="bt-loader"><img src="/assets/lg_favicon_white.svg" alt=""></div><p>Procesando tu solicitud...</p>';
      [
        ['position', 'fixed'], ['inset', '0'], ['width', '100vw'], ['height', '100dvh'],
        ['min-height', '100vh'], ['margin', '0'], ['padding', '0'], ['z-index', '2147483646'],
        ['background', '#012b8e'], ['color', '#fff'], ['display', 'flex'],
        ['flex-direction', 'column'], ['align-items', 'center'], ['justify-content', 'center']
      ].forEach(function (entry) { processing.style.setProperty(entry[0], entry[1], 'important'); });
      activeProcessing = processing;
      document.body.appendChild(processing);
    }

    function hideProcessing() {
      if (activeProcessing && activeProcessing.isConnected) activeProcessing.remove();
      activeProcessing = null;
    }

    function updateAccountNodes(scope) {
      var accountName = scope.querySelector('.bt-account-copy strong');
      var accountDigits = scope.querySelector('.bt-account-copy small');
      var balance = scope.querySelector('.bt-balance');
      var eye = scope.querySelector('.bt-eye');
      if (accountName) accountName.textContent = account.name;
      if (accountDigits) accountDigits.textContent = '**** ' + account.digits;
      if (balance) balance.textContent = balanceVisible ? account.currency + ' ' + account.balance : account.currency + ' *****';
      if (eye) {
        var image = eye.querySelector('img');
        if (image) image.src = balanceVisible ? '/assets/ojo-abierto-g-icon.svg' : '/assets/ojo-cerrado-g-icon.svg';
        eye.setAttribute('aria-label', balanceVisible ? 'Ocultar saldo' : 'Mostrar saldo');
      }
    }

    function openAccountSheet() {
      if (!accounts.length || root.querySelector('.bt-backdrop')) return;
      root.classList.add('bt-sheet-open');
      var backdrop = document.createElement('div');
      backdrop.className = 'bt-backdrop';
      backdrop.innerHTML = '<section class="bt-sheet bt-account-sheet" role="dialog" aria-label="Elige la cuenta"><div class="bt-handle"></div><div class="bt-from-head"><h2>Elige la cuenta</h2><button class="bt-eye bt-sheet-eye" type="button" aria-label="Mostrar saldos"><img src="/assets/ojo-cerrado-g-icon.svg" alt=""></button></div><div class="bt-account-list"></div></section>';
      root.appendChild(backdrop);
      var list = backdrop.querySelector('.bt-account-list');
      accounts.forEach(function (item) {
        var option = document.createElement('button');
        option.type = 'button';
        option.className = 'bt-account-option';
        option.innerHTML = '<span><strong>' + escapeText(item.name) + '</strong><small>**** ' + escapeText(item.digits) + '</small></span><b class="bt-account-option-balance">' + escapeText(item.currency) + ' *****</b>';
        option.addEventListener('click', function () {
          account = item;
          balanceVisible = false;
          backdrop.remove();
          root.classList.remove('bt-sheet-open');
          updateAccountNodes(root);
        });
        list.appendChild(option);
      });
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop) {
          backdrop.remove();
          root.classList.remove('bt-sheet-open');
        }
      });
      var sheetEye = backdrop.querySelector('.bt-sheet-eye');
      sheetEye.addEventListener('click', function () {
        balanceVisible = !balanceVisible;
        var eyeImage = sheetEye.querySelector('img');
        eyeImage.src = balanceVisible ? '/assets/ojo-abierto-g-icon.svg' : '/assets/ojo-cerrado-g-icon.svg';
        backdrop.querySelectorAll('.bt-account-option-balance').forEach(function (node, index) {
          var item = accounts[index];
          node.textContent = balanceVisible ? item.currency + ' ' + item.balance : item.currency + ' *****';
        });
        updateAccountNodes(root);
      });
    }

    function closeToHome() {
      replaceNavigate('/home');
      var checks = 0;
      var watcher = setInterval(function () {
        checks += 1;
        if (document.querySelector('app-home') || checks >= 30) {
          clearInterval(watcher);
          disposeFlow();
        }
      }, 50);
    }

    function openQrDestinationSheet() {
      if (!isQrTransfer || root.querySelector('.bta-destination-backdrop')) return;
      var previous = root.querySelector('.bt-backdrop');
      if (previous) previous.remove();
      root.classList.add('bt-sheet-open');
      var backdrop = document.createElement('div');
      backdrop.className = 'bt-backdrop bta-destination-backdrop';
      backdrop.innerHTML = '<section class="bt-sheet" role="dialog" aria-label="Cambiar destino"><div class="bt-handle"></div><h2>Elige el destino</h2><div class="bta-destination-list"></div></section>';
      root.appendChild(backdrop);
      var list = backdrop.querySelector('.bta-destination-list');
      var choices = [destination || 'QR', 'QR', 'YAPE', 'PLIN', 'BCP'].concat(BANKS).filter(function (item, index, values) {
        return item && values.indexOf(item) === index;
      });
      choices.forEach(function (item) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'bt-bank';
        var icon = item === 'YAPE'
          ? '<span class="bt-bank-icon"><img src="/assets/LogoYapeCirculo.svg" alt=""></span>'
          : item === 'BCP'
            ? '<span class="bt-bank-icon"><img src="/assets/bcp-icon-app.png" alt=""></span>'
            : '<span class="bt-bank-icon">' + escapeText(item.charAt(0)) + '</span>';
        button.innerHTML = icon + '<span>' + escapeText(item) + '</span><span class="bt-bank-arrow">›</span>';
        button.addEventListener('click', function () {
          destination = item;
          var label = root.querySelector('.bta-destination-picker strong');
          if (label) label.textContent = destination;
          backdrop.remove();
          root.classList.remove('bt-sheet-open');
        });
        list.appendChild(button);
      });
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop) {
          backdrop.remove();
          root.classList.remove('bt-sheet-open');
        }
      });
    }

    function renderAmountScreen() {
      hideProcessing();
      root.classList.remove('bt-sheet-open');
      root.innerHTML =
        '<div class="bt-page">' +
          '<header class="bt-header"><button class="bta-back" type="button" aria-label="Volver">‹</button><h1>Enviar a</h1><button class="bta-close" type="button" aria-label="Cerrar">×</button></header>' +
          '<main class="bt-content bta-content">' +
            '<section class="bt-person"><div class="bt-avatar">' + escapeText(isQrTransfer && !name ? 'QR' : initials(name)) + '</div><input class="bt-name bt-person-edit" type="text" maxlength="60" value="' + escapeText(name) + '" placeholder="' + (isQrTransfer ? 'Ingresa el nombre' : '') + '" aria-label="Nombre del destinatario"><div class="bta-recipient-account">' + escapeText(formattedDestination(destinationAccount)) + '</div><div class="bta-recipient-currency">Moneda soles</div></section>' +
            (isQrTransfer ? '<button class="bta-destination-picker" type="button"><span>Destino</span><strong>' + escapeText(destination) + '</strong><i>›</i></button>' : '') +
            '<section class="bt-section"><div class="bt-label">Monto <i class="bt-info">i</i></div><div class="bt-amount-row"><span class="bt-currency">S/</span><input class="bt-amount" inputmode="decimal" value="' + escapeText(amount) + '" aria-label="Monto"></div></section>' +
            '<section class="bt-from visible"><div class="bt-from-head"><div class="bt-label">Desde</div><button class="bt-eye" type="button" aria-label="Mostrar saldo"><img src="/assets/ojo-cerrado-g-icon.svg" alt=""></button></div><div class="bt-account"><div class="bt-account-copy"><strong></strong><small></small></div><span class="bt-balance"></span></div></section>' +
            '<button class="bt-continue" type="button">Siguiente</button>' +
          '</main>' +
        '</div>';

      var amountInput = root.querySelector('.bt-amount');
      var nameInput = root.querySelector('.bt-name');
      var destinationPicker = root.querySelector('.bta-destination-picker');
      var continueButton = root.querySelector('.bt-continue');
      function amountValue() {
        var value = Number(String(amountInput.value || '').replace(',', '.'));
        return Number.isFinite(value) ? value : 0;
      }
      function updateContinue() {
        var ready = amountValue() >= 1 && (!isQrTransfer || Boolean(String(name || '').trim()));
        continueButton.disabled = !ready;
        continueButton.classList.toggle('ready', ready);
      }
      amountInput.addEventListener('focus', function () { if (amountInput.value === '0.00') amountInput.value = ''; });
      amountInput.addEventListener('input', function () {
        amountInput.value = amountInput.value.replace(/[^0-9.,]/g, '').replace(',', '.');
        amount = amountInput.value;
        updateContinue();
      });
      amountInput.addEventListener('blur', function () {
        amount = amountValue().toFixed(2);
        amountInput.value = amount;
        updateContinue();
      });
      nameInput.addEventListener('input', function () {
        name = nameInput.value.trim() || (isQrTransfer ? '' : 'Destinatario');
        root.querySelector('.bt-avatar').textContent = isQrTransfer && !name ? 'QR' : initials(name);
        updateContinue();
      });
      if (destinationPicker) destinationPicker.addEventListener('click', openQrDestinationSheet);
      root.querySelector('.bt-eye').addEventListener('click', function (event) {
        event.stopPropagation();
        balanceVisible = !balanceVisible;
        updateAccountNodes(root);
      });
      root.querySelector('.bt-account').addEventListener('click', openAccountSheet);
      root.querySelector('.bta-back').addEventListener('click', function () { disposeFlow(); history.back(); });
      root.querySelector('.bta-close').addEventListener('click', closeToHome);
      continueButton.addEventListener('click', function () {
        if (continueButton.disabled || activeProcessing) return;
        amount = amountValue().toFixed(2);
        showProcessing();
        setTimeout(function () {
          replaceNavigate('/confirmar', {
            nombre: name, numero: '', cuenta: destinationAccount, destino: destination,
            tipo: transferType, montof: amount, movimiento: movement, message: message
          });
          renderConfirmation();
        }, 3000);
      });
      updateAccountNodes(root);
      updateContinue();
    }

    function renderConfirmation() {
      hideProcessing();
      root.innerHTML =
        '<div class="btc-page">' +
          '<header class="bt-header"><button class="btc-back" type="button" aria-label="Volver">‹</button><h1>Confirmación</h1><button class="btc-close" type="button" aria-label="Cerrar">×</button></header>' +
          '<main class="btc-content">' +
            '<div class="btc-amount">S/ ' + escapeText(amount) + '</div><div class="btc-subtitle">Monto a transferir</div>' +
            '<section class="btc-details">' +
              '<div class="btc-row"><div class="btc-row-label">Enviar a</div><div class="btc-row-value">' + escapeText(name) + '<span>' + escapeText(formattedDestination(destinationAccount)) + '</span><span>Moneda soles</span></div></div>' +
              '<div class="btc-row"><div class="btc-row-label">Comisión</div><div class="btc-row-value btc-free">Gratis</div></div>' +
              '<div class="btc-row"><div class="btc-row-label">Desde</div><div class="btc-row-value">' + escapeText(account.name) + '<span>**** ' + escapeText(account.digits) + '</span></div></div>' +
            '</section>' +
            '<div class="btc-message-wrap"><input class="btc-message" type="text" maxlength="100" placeholder="Mensaje (Opcional)" value="' + escapeText(message) + '" aria-label="Mensaje opcional"><div class="btc-counter">' + message.length + ' / 100</div></div>' +
            '<div class="btc-token"><span class="btc-token-icon">•••</span><span>Esta operación se confirmará con tu Token Digital.</span></div>' +
            '<button class="btc-confirm" type="button">Confirmar</button>' +
          '</main>' +
        '</div>';
      var messageInput = root.querySelector('.btc-message');
      var counter = root.querySelector('.btc-counter');
      messageInput.addEventListener('input', function () {
        message = messageInput.value;
        counter.textContent = message.length + ' / 100';
      });
      root.querySelector('.btc-back').addEventListener('click', function () {
        replaceNavigate('/monto', originalParams);
        renderAmountScreen();
      });
      root.querySelector('.btc-close').addEventListener('click', closeToHome);
      root.querySelector('.btc-confirm').addEventListener('click', function () {
        if (activeProcessing) return;
        message = messageInput.value;
        showProcessing();
        setTimeout(function () {
          replaceNavigate('/constancia', {
            nombre: name, numero: '', cuenta: destinationAccount, destino: destination,
            tipo: transferType, montof: amount, movimiento: movement, message: message
          });
          var checks = 0;
          var watcher = setInterval(function () {
            checks += 1;
            if (document.querySelector('app-constancia') || checks >= 20) {
              clearInterval(watcher);
              disposeFlow();
            }
          }, 50);
        }, 3000);
      });
    }

    window.addEventListener('popstate', handleBack);
    if (isQrTransfer) {
      renderAmountScreen();
      function removeLegacyQrScreen() {
        var legacyScreen = document.querySelector('app-monto');
        if (legacyScreen) legacyScreen.remove();
      }
      legacyQrObserver = new MutationObserver(removeLegacyQrScreen);
      legacyQrObserver.observe(document.documentElement, { childList: true, subtree: true });
      removeLegacyQrScreen();
    } else {
      showProcessing();
      setTimeout(function () {
        if (root.isConnected && cleanPath() === '/monto') renderAmountScreen();
      }, 3000);
    }
  }

  function showFlow(number, resolvedName) {
    if (document.getElementById(FLOW_ID)) return;
    installStyle();
    var lastLookup = window.__BCP_LAST_LOOKUP;
    var lookupName = lastLookup && lastLookup.number === number && Date.now() - lastLookup.at < 15000 ? lastLookup.name : '';
    var savedName = resolvedName || lookupName || findSavedName(number);
    var name = savedName || 'Destinatario';
    var accounts = savedAccounts();
    var account = accounts[0] || fallbackAccount();
    var selectedBank = '';
    var balanceVisible = false;
    var sheetTimer = 0;
    var activeProcessing = null;

    var root = document.createElement('section');
    root.id = FLOW_ID;
    root.innerHTML =
      '<div class="bt-page">' +
        '<header class="bt-header"><button class="bt-back" type="button" aria-label="Volver">‹</button><h1>Enviar a</h1><button class="bt-close" type="button" aria-label="Cerrar">×</button></header>' +
        '<main class="bt-content">' +
          '<section class="bt-person"><div class="bt-avatar"></div><input class="bt-name bt-person-edit" type="text" maxlength="60" aria-label="Nombre del destinatario"><input class="bt-number bt-person-edit" type="tel" inputmode="numeric" maxlength="11" value="' + escapeText(number.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')) + '" aria-label="Número del destinatario"></section>' +
          '<section class="bt-section"><div class="bt-label">Monto <i class="bt-info">i</i></div><div class="bt-amount-row"><span class="bt-currency">S/</span><input class="bt-amount" inputmode="decimal" value="0.00" aria-label="Monto"></div></section>' +
          '<section class="bt-destination"><div class="bt-label">Destino</div><button class="bt-select" type="button">Entidad Financiera</button></section>' +
          '<section class="bt-from"><div class="bt-from-head"><div class="bt-label">Desde</div><button class="bt-eye" type="button" aria-label="Mostrar saldo"><img src="/assets/ojo-cerrado-g-icon.svg" alt=""></button></div><div class="bt-account"><div class="bt-account-copy"><strong>' + escapeText(account.name) + '</strong><small>**** ' + escapeText(account.digits) + '</small></div><span class="bt-balance">' + escapeText(account.currency) + ' *****</span></div></section>' +
          '<button class="bt-continue" type="button" disabled>Continuar</button>' +
        '</main>' +
      '</div>';
    document.body.appendChild(root);
    history.pushState({ bankTransferFlow: true }, '', location.href);

    function disposeFlow() {
      window.removeEventListener('popstate', handleFlowBack);
      if (activeProcessing && activeProcessing.isConnected) activeProcessing.remove();
      activeProcessing = null;
      if (root.isConnected) root.remove();
    }

    function handleFlowBack(event) {
      if (event.state && event.state.bankTransfer) return;
      disposeFlow();
    }

    window.addEventListener('popstate', handleFlowBack);

    var avatar = root.querySelector('.bt-avatar');
    var nameNode = root.querySelector('.bt-name');
    var numberNode = root.querySelector('.bt-number');
    var amountInput = root.querySelector('.bt-amount');
    var select = root.querySelector('.bt-select');
    var from = root.querySelector('.bt-from');
    var continueButton = root.querySelector('.bt-continue');
    var balance = root.querySelector('.bt-balance');
    var mainEye = root.querySelector('.bt-eye');
    var accountName = root.querySelector('.bt-account-copy strong');
    var accountDigits = root.querySelector('.bt-account-copy small');
    var nameEdited = false;

    function updatePerson(nextName) {
      name = titleCase(nextName) || 'Destinatario';
      nameNode.value = name;
      avatar.textContent = initials(name);
    }

    function amountValue() {
      var value = Number(String(amountInput.value || '').replace(',', '.'));
      return Number.isFinite(value) ? value : 0;
    }

    function updateContinue() {
      var ready = !!selectedBank && amountValue() >= 1;
      continueButton.disabled = !ready;
      continueButton.classList.toggle('ready', ready);
    }

    function updateMainBalance() {
      balance.textContent = balanceVisible ? account.currency + ' ' + account.balance : account.currency + ' *****';
      var image = mainEye.querySelector('img');
      image.src = balanceVisible ? '/assets/ojo-abierto-g-icon.svg' : '/assets/ojo-cerrado-g-icon.svg';
      mainEye.setAttribute('aria-label', balanceVisible ? 'Ocultar saldo' : 'Mostrar saldo');
    }

    function formattedPhone(value) {
      return String(value || '').replace(/\D/g, '').slice(0, 9).replace(/(\d{3})(?=\d)/g, '$1 ');
    }

    function showProcessing() {
      if (activeProcessing) return activeProcessing;
      var processing = document.createElement('div');
      processing.className = 'bt-processing';
      processing.innerHTML = '<div class="bt-loader"><img src="/assets/lg_favicon_white.svg" alt=""></div><p>Procesando tu solicitud...</p>';
      [
        ['position', 'fixed'], ['top', '0'], ['right', '0'], ['bottom', '0'], ['left', '0'],
        ['width', '100vw'], ['height', '100dvh'], ['min-height', '100vh'],
        ['margin', '0'], ['padding', '0'], ['z-index', '2147483646'],
        ['background', '#012b8e'], ['color', '#fff'], ['display', 'flex'],
        ['flex-direction', 'column'], ['align-items', 'center'], ['justify-content', 'center']
      ].forEach(function (entry) { processing.style.setProperty(entry[0], entry[1], 'important'); });
      activeProcessing = processing;
      document.body.appendChild(processing);
      return processing;
    }

    function hideProcessing() {
      if (activeProcessing && activeProcessing.isConnected) activeProcessing.remove();
      activeProcessing = null;
    }

    function renderConfirmation(amount) {
      hideProcessing();
      root.classList.remove('bt-sheet-open');
      root.innerHTML =
        '<div class="btc-page">' +
          '<header class="bt-header"><button class="btc-back" type="button" aria-label="Volver">‹</button><h1>Confirmación</h1><button class="btc-close" type="button" aria-label="Cerrar">×</button></header>' +
          '<main class="btc-content">' +
            '<div class="btc-amount">S/ ' + escapeText(amount) + '</div><div class="btc-subtitle">Monto a transferir</div>' +
            '<section class="btc-details">' +
              '<div class="btc-row"><div class="btc-row-label">Enviar a</div><div class="btc-row-value">' + escapeText(name) + '<span>' + escapeText(formattedPhone(number)) + '</span><span>' + escapeText(selectedBank) + '</span></div></div>' +
              '<div class="btc-row"><div class="btc-row-label">Comisión</div><div class="btc-row-value btc-free">Gratis</div></div>' +
              '<div class="btc-row"><div class="btc-row-label">Desde</div><div class="btc-row-value">' + escapeText(account.name) + '<span>**** ' + escapeText(account.digits) + '</span></div></div>' +
            '</section>' +
            '<div class="btc-message-wrap"><input class="btc-message" type="text" maxlength="100" placeholder="Mensaje (Opcional)" aria-label="Mensaje opcional"><div class="btc-counter">0 / 100</div></div>' +
            '<div class="btc-token"><span class="btc-token-icon">•••</span><span>Esta operación se confirmará con tu Token Digital.</span></div>' +
            '<button class="btc-confirm" type="button">Confirmar</button>' +
          '</main>' +
        '</div>';

      var messageInput = root.querySelector('.btc-message');
      var counter = root.querySelector('.btc-counter');
      messageInput.addEventListener('input', function () {
        counter.textContent = messageInput.value.length + ' / 100';
      });
      root.querySelector('.btc-back').addEventListener('click', function () { history.back(); });
      root.querySelector('.btc-close').addEventListener('click', function () {
        replaceNavigate('/home');
        var closeChecks = 0;
        var closeWatcher = setInterval(function () {
          closeChecks += 1;
          if (document.querySelector('app-home') || closeChecks >= 30) {
            clearInterval(closeWatcher);
            disposeFlow();
          }
        }, 50);
      });
      root.querySelector('.btc-confirm').addEventListener('click', function () {
        if (activeProcessing) return;
        showProcessing();
        setTimeout(function () {
          replaceNavigate('/constancia', {
            nombre: name,
            tipo: '3',
            destino: selectedBank,
            numero: number,
            montof: amount,
            movimiento: 'TRAN.CEL.BM.',
            message: messageInput.value
          });
          var transitionChecks = 0;
          var transitionWatcher = setInterval(function () {
            transitionChecks += 1;
            if (document.querySelector('app-constancia') || transitionChecks >= 20) {
              clearInterval(transitionWatcher);
              disposeFlow();
            }
          }, 50);
        }, 3000);
      });
    }

    function closeSheet() {
      clearTimeout(sheetTimer);
      var backdrop = root.querySelector('.bt-backdrop');
      if (backdrop) backdrop.remove();
      root.classList.remove('bt-sheet-open');
    }

    function enableSheetDrag(backdrop) {
      var sheet = backdrop.querySelector('.bt-sheet');
      if (!sheet) return;
      var startY = 0;
      var distance = 0;
      var dragging = false;
      sheet.addEventListener('touchstart', function (event) {
        var innerList = event.target.closest && event.target.closest('.bt-other-list,.bt-account-list');
        if (event.touches.length !== 1 || sheet.scrollTop > 0 || (innerList && innerList.scrollTop > 0)) return;
        startY = event.touches[0].clientY;
        distance = 0;
        dragging = true;
        sheet.style.transition = 'none';
      }, { passive: true });
      sheet.addEventListener('touchmove', function (event) {
        if (!dragging) return;
        distance = event.touches[0].clientY - startY;
        if (distance <= 0) {
          distance = 0;
          return;
        }
        event.preventDefault();
        sheet.style.transform = 'translateY(' + distance + 'px)';
      }, { passive: false });
      sheet.addEventListener('touchend', function () {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = 'transform .2s ease-out';
        if (distance > 85) {
          sheet.style.transform = 'translateY(105%)';
          setTimeout(closeSheet, 190);
        } else {
          sheet.style.transform = 'translateY(0)';
          setTimeout(function () {
            if (sheet.isConnected) sheet.style.transition = '';
          }, 210);
        }
      }, { passive: true });
    }

    function chooseBank(bank) {
      selectedBank = bank;
      select.textContent = bank;
      select.classList.add('selected');
      from.classList.add('visible');
      closeSheet();
      updateContinue();
    }

    function bankButton(bank, special) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'bt-bank';
      var icon = document.createElement('span');
      icon.className = 'bt-bank-icon';
      if (special === 'yape') icon.innerHTML = '<img src="/assets/LogoYapeCirculo.svg" alt="">';
      else if (special === 'bcp') icon.innerHTML = '<img src="/assets/bcp-icon-app.png" alt="">';
      else icon.textContent = bank.charAt(0);
      var label = document.createElement('span');
      label.textContent = bank;
      var arrow = document.createElement('span');
      arrow.className = 'bt-bank-arrow';
      arrow.textContent = '›';
      button.append(icon, label, arrow);
      button.addEventListener('click', function () { chooseBank(bank); });
      return button;
    }

    function openSheet() {
      closeSheet();
      root.classList.add('bt-sheet-open');
      var backdrop = document.createElement('div');
      backdrop.className = 'bt-backdrop';
      backdrop.innerHTML =
        '<section class="bt-sheet" role="dialog" aria-label="Selecciona la entidad financiera">' +
          '<div class="bt-handle"></div><h2>Selecciona la entidad financiera</h2>' +
          '<div class="bt-primary"></div><button class="bt-more" type="button">Ver más entidades <i></i></button><h2 class="bt-other-title" hidden>Otras entidades</h2>' +
          '<div class="bt-skeleton" hidden><div class="bt-skeleton-row"><i class="bt-sk-circle"></i><i class="bt-sk-line"></i><i class="bt-sk-arrow"></i></div><div class="bt-skeleton-row"><i class="bt-sk-circle"></i><i class="bt-sk-line"></i><i class="bt-sk-arrow"></i></div></div>' +
          '<div class="bt-other-list" hidden></div>' +
        '</section>';
      root.appendChild(backdrop);
      enableSheetDrag(backdrop);
      var primary = backdrop.querySelector('.bt-primary');
      primary.appendChild(bankButton('YAPE', 'yape'));
      primary.appendChild(bankButton('PLIN'));
      primary.appendChild(bankButton('BCP', 'bcp'));
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop) closeSheet();
      });
      backdrop.querySelector('.bt-more').addEventListener('click', function () {
        var more = this;
        var title = backdrop.querySelector('.bt-other-title');
        var skeleton = backdrop.querySelector('.bt-skeleton');
        var list = backdrop.querySelector('.bt-other-list');
        more.hidden = true;
        title.hidden = false;
        skeleton.hidden = false;
        sheetTimer = setTimeout(function () {
          if (!list) return;
          BANKS.forEach(function (bank) { list.appendChild(bankButton(bank)); });
          skeleton.hidden = true;
          list.hidden = false;
        }, 950);
      });
    }

    function selectAccount(nextAccount) {
      account = nextAccount;
      balanceVisible = false;
      accountName.textContent = account.name;
      accountDigits.textContent = '**** ' + account.digits;
      updateMainBalance();
      closeSheet();
    }

    function openAccountSheet() {
      if (accounts.length === 0) return;
      closeSheet();
      root.classList.add('bt-sheet-open');
      var backdrop = document.createElement('div');
      backdrop.className = 'bt-backdrop';
      backdrop.innerHTML = '<section class="bt-sheet bt-account-sheet" role="dialog" aria-label="Elige la cuenta"><div class="bt-handle"></div><div class="bt-from-head"><h2>Elige la cuenta</h2><button class="bt-eye bt-sheet-eye" type="button" aria-label="Mostrar saldos"><img src="/assets/ojo-cerrado-g-icon.svg" alt=""></button></div><div class="bt-account-list"></div></section>';
      root.appendChild(backdrop);
      enableSheetDrag(backdrop);
      var list = backdrop.querySelector('.bt-account-list');
      accounts.forEach(function (item) {
        var option = document.createElement('button');
        option.type = 'button';
        option.className = 'bt-account-option';
        option.innerHTML = '<span><strong>' + escapeText(item.name) + '</strong><small>**** ' + escapeText(item.digits) + '</small></span><b class="bt-account-option-balance">' + escapeText(item.currency) + ' *****</b>';
        option.addEventListener('click', function () { selectAccount(item); });
        list.appendChild(option);
      });
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop) closeSheet();
      });
      var sheetEye = backdrop.querySelector('.bt-sheet-eye');
      function updateSheetBalances() {
        var eyeImage = sheetEye.querySelector('img');
        eyeImage.src = balanceVisible ? '/assets/ojo-abierto-g-icon.svg' : '/assets/ojo-cerrado-g-icon.svg';
        sheetEye.setAttribute('aria-label', balanceVisible ? 'Ocultar saldos' : 'Mostrar saldos');
        backdrop.querySelectorAll('.bt-account-option-balance').forEach(function (node, index) {
          var item = accounts[index];
          node.textContent = balanceVisible ? item.currency + ' ' + item.balance : item.currency + ' *****';
        });
      }
      sheetEye.addEventListener('click', function () {
        balanceVisible = !balanceVisible;
        updateMainBalance();
        updateSheetBalances();
      });
      updateSheetBalances();
    }

    updatePerson(name);
    var lookupChecks = 0;
    var lookupWatcher = setInterval(function () {
      lookupChecks += 1;
      var latest = window.__BCP_LAST_LOOKUP;
      if (latest && latest.number === number && latest.name && !nameEdited) {
        updatePerson(latest.name);
        clearInterval(lookupWatcher);
      } else if (lookupChecks >= 10 || !root.isConnected) {
        clearInterval(lookupWatcher);
      }
    }, 500);
    if (!savedName && window.__BCP_SUPABASE && typeof window.__BCP_SUPABASE.lookup === 'function') {
      Promise.resolve(window.__BCP_SUPABASE.lookup(number)).then(function (result) {
        if (result && result.name && root.isConnected) updatePerson(result.name);
      }).catch(function () {});
    }

    amountInput.addEventListener('focus', function () {
      if (amountInput.value === '0.00') amountInput.value = '';
    });
    amountInput.addEventListener('input', function () {
      amountInput.value = amountInput.value.replace(/[^0-9.,]/g, '').replace(',', '.');
      updateContinue();
    });
    amountInput.addEventListener('blur', function () {
      amountInput.value = amountValue().toFixed(2);
      updateContinue();
    });
    nameNode.addEventListener('input', function () {
      nameEdited = true;
      name = nameNode.value.trim() || 'Destinatario';
      avatar.textContent = initials(name);
    });
    nameNode.addEventListener('blur', function () {
      updatePerson(nameNode.value);
    });
    numberNode.addEventListener('input', function () {
      var digits = numberNode.value.replace(/\D/g, '').slice(0, 9);
      number = digits;
      numberNode.value = digits.replace(/(\d{3})(?=\d)/g, '$1 ');
    });
    numberNode.addEventListener('blur', function () {
      numberNode.value = number.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
    });
    select.addEventListener('click', openSheet);
    root.querySelector('.bt-account').addEventListener('click', openAccountSheet);
    mainEye.addEventListener('click', function () {
      balanceVisible = !balanceVisible;
      updateMainBalance();
    });
    root.querySelector('.bt-back').addEventListener('click', function () { history.back(); });
    root.querySelector('.bt-close').addEventListener('click', function () {
      replaceNavigate('/home');
      var closeChecks = 0;
      var closeWatcher = setInterval(function () {
        closeChecks += 1;
        if (document.querySelector('app-home') || closeChecks >= 30) {
          clearInterval(closeWatcher);
          disposeFlow();
        }
      }, 50);
    });
    continueButton.addEventListener('click', function () {
      if (continueButton.disabled || activeProcessing) return;
      continueButton.disabled = true;
      var amount = amountValue().toFixed(2);
      showProcessing();
      setTimeout(function () {
        replaceNavigate('/confirmar', {
          nombre: name,
          tipo: '3',
          destino: selectedBank,
          numero: number,
          montof: amount,
          movimiento: 'TRAN.CEL.BM.',
          message: ''
        });
        renderConfirmation(amount);
      }, 3000);
    });
  }

  var pendingFlowTimer = 0;
  function usesModernAmountFlow(params) {
    return params.get('tipo') === '1' || params.get('qr') === 'true' || params.get('qr') === '1';
  }
  var accountFlowObserver = new MutationObserver(function () {
    if (cleanPath() !== '/monto' || document.getElementById(FLOW_ID)) return;
    var params = new URLSearchParams(location.search);
    if (!usesModernAmountFlow(params) || !document.querySelector('app-monto')) return;
    showAccountTransferFlow(params);
  });
  accountFlowObserver.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(function () {
    if (cleanPath() !== '/monto' || document.getElementById(FLOW_ID)) return;
    var params = new URLSearchParams(location.search);
    if (usesModernAmountFlow(params) && document.querySelector('app-monto')) showAccountTransferFlow(params);
  }, 0);

  document.addEventListener('click', function (event) {
    if (cleanPath() !== '/plin') return;
    var row = event.target.closest && event.target.closest('.nuevo-celular-row,.contacto-row');
    if (!row) return;
    var isContact = row.classList.contains('contacto-row');
    var input = document.querySelector('app-plin input.ncuenta');
    var contactNumber = isContact && row.querySelector('.contacto-num');
    var contactName = isContact && row.querySelector('.contacto-nombre');
    var number = String(isContact ? contactNumber && contactNumber.textContent : input && input.value || '').replace(/\D/g, '').slice(0, 9);
    var initialName = isContact && contactName ? contactName.textContent.trim() : '';
    if (number.length !== 9) return;
    clearTimeout(pendingFlowTimer);
    pendingFlowTimer = setTimeout(function () {
      var lookup = window.__BCP_LAST_LOOKUP;
      var resolvedName = lookup && lookup.number === number ? lookup.name : initialName;
      showFlow(number, resolvedName);
    }, 2850);
  }, true);
})();
