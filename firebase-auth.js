(function(){
  'use strict';

  // Firebase client configuration supplied for this demo project.
  var CFG = {
    apiKey: "AIzaSyCfjKjr5rqM8qzpUpgqKfWMx3QsiPMHUeY",
    authDomain: "login-48d79.firebaseapp.com",
    projectId: "login-48d79",
    storageBucket: "login-48d79.firebasestorage.app",
    messagingSenderId: "1081911677152",
    appId: "1:1081911677152:web:dfe5416b6fe656f8994085",
    measurementId: "G-KG2RDVTX9E"
  };

  var AUTH = 'https://identitytoolkit.googleapis.com/v1/';
  var FS = 'https://firestore.googleapis.com/v1/projects/' + CFG.projectId + '/databases/(default)/documents/';
  var SESSION_KEY = 'bcp-firebase-session';
  var DEVICE_KEY = 'bcp-device-id';
  var DEVICE_CHANGE_KEY = 'bcp-device-change-creds';
  var lastRegistration = null;
  var lastDeviceValidationAt = 0;
  var lastDeviceValidationResult = false;
  var deviceWatchTimer = null;
  var deviceWatchBusy = false;

  function currentDeviceId(){
    var id='';
    try { id=localStorage.getItem(DEVICE_KEY)||''; } catch(e) {}
    if(!id){
      try { id=(globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : ''; } catch(e) {}
      if(!id) id='dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      try { localStorage.setItem(DEVICE_KEY,id); } catch(e) {}
    }
    return id;
  }

  function rememberDeviceChange(seller,user,pass){
    try {
      sessionStorage.setItem(DEVICE_CHANGE_KEY, JSON.stringify({
        id_vendedor:sellerId(seller), username:username(user), password:String(pass||'')
      }));
    } catch(e) {}
  }
  function getPendingDeviceChange(){
    try { return JSON.parse(sessionStorage.getItem(DEVICE_CHANGE_KEY)||'null'); } catch(e) { return null; }
  }
  function clearPendingDeviceChange(){ try { sessionStorage.removeItem(DEVICE_CHANGE_KEY); } catch(e) {} }

  function observable(promise){
    return {
      subscribe: function(a,b){
        var next = typeof a === 'function' ? a : (a && a.next);
        var error = typeof a === 'function' ? b : (a && a.error);
        Promise.resolve(promise).then(function(v){ if(next) next(v); }).catch(function(e){
          if(error) error(e); else console.error(e);
        });
        return { unsubscribe:function(){} };
      }
    };
  }

  function sellerId(v){ return String(v == null ? '' : v).trim().toUpperCase(); }
  function username(v){ return String(v == null ? '' : v).trim(); }

  // La pantalla muestra solo el nombre y la app usa siempre el prefijo BCP-.
  // Las cuentas antiguas BCP- siguen usando exactamente la misma identidad.
  function usernameBase(v){ return username(v).replace(/^BCP-/i,''); }
  function usernameKey(v){ return usernameBase(v).toLowerCase(); }
  function loginUsernameCandidates(v){
    var raw=username(v), base=usernameBase(raw), out=[];
    function add(x){
      x=username(x);
      if(x && out.indexOf(x)<0) out.push(x);
    }
    add(raw);
    add(base);
    if(base) add('BCP-' + base);
    return out;
  }
  function profileSellerId(p){
    if(!p) return '';
    return sellerId(p.sellerId != null ? p.sellerId : (p.seller_id != null ? p.seller_id : p.id_vendedor));
  }
  function profileUsername(p){
    if(!p) return '';
    return username(p.username != null ? p.username : (p.loginUsername != null ? p.loginUsername : p.appUsername));
  }
  function isApprovedProfile(p){
    if(!p) return false;
    var approved = p.approved === true || String(p.approved).toLowerCase()==='true';
    var authorized = p.autorizado === true || String(p.autorizado).toLowerCase()==='true';
    var approvalStatus = String(p.approvalStatus || '').toLowerCase();
    var status = String(p.status || '').toLowerCase();
    if(approved || authorized || approvalStatus==='approved') return true;

    // Si existe un estado explícito de aprobación y todavía no está aprobado,
    // no dejamos que un simple status="active" lo salte.
    var hasExplicitApproved = p.approved !== undefined && p.approved !== null && String(p.approved)!=='';
    if(hasExplicitApproved || approvalStatus==='pending' || approvalStatus==='rejected' || approvalStatus==='blocked') return false;

    // Compatibilidad con documentos antiguos que solo usaban status="active".
    return status==='active';
  }
  function isInvalidLoginError(err){
    var c=String((err && (err.code || err.message)) || '').toUpperCase();
    return c.indexOf('INVALID_LOGIN_CREDENTIALS')>=0 ||
           c.indexOf('INVALID_PASSWORD')>=0 ||
           c.indexOf('EMAIL_NOT_FOUND')>=0 ||
           c.indexOf('USER_NOT_FOUND')>=0;
  }

  // Generates an internal Firebase Auth email from seller + app username.
  // The user never needs to type this email on the login screen.
  function internalEmail(seller, user){
    var raw = (sellerId(seller) + '|' + username(user)).toLowerCase();
    var safe = raw.replace(/[^a-z0-9._-]/g, '_');
    var h = 2166136261;
    for(var i=0;i<raw.length;i++){
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    var suffix = (h >>> 0).toString(36);
    safe = safe.slice(0, 42);
    return 'u.' + safe + '.' + suffix + '@login-48d79.firebaseapp.com';
  }

  async function jsonFetch(url, options){
    var res;
    try {
      res = await fetch(url, options || {});
    } catch(e){
      var ne = new Error('Sin conexión con Firebase.');
      ne.code = 'NETWORK';
      throw ne;
    }
    var data = {};
    try { data = await res.json(); } catch(e) {}
    if(!res.ok){
      var msg = (data && data.error && (data.error.message || data.error.status)) || ('HTTP_' + res.status);
      var er = new Error(msg);
      er.code = msg;
      er.httpStatus = res.status;
      throw er;
    }
    return data;
  }

  function authPost(action, body){
    return jsonFetch(AUTH + action + '?key=' + encodeURIComponent(CFG.apiKey), {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
  }

  function encodePath(path){
    return path.split('/').map(encodeURIComponent).join('/');
  }

  function decodeValue(v){
    if(!v || typeof v !== 'object') return null;
    if('stringValue' in v) return v.stringValue;
    if('booleanValue' in v) return !!v.booleanValue;
    if('integerValue' in v) return Number(v.integerValue);
    if('doubleValue' in v) return Number(v.doubleValue);
    if('timestampValue' in v) return v.timestampValue;
    if('nullValue' in v) return null;
    if('mapValue' in v){
      var o={}; var f=(v.mapValue && v.mapValue.fields)||{};
      Object.keys(f).forEach(function(k){o[k]=decodeValue(f[k]);});
      return o;
    }
    if('arrayValue' in v){
      return ((v.arrayValue && v.arrayValue.values)||[]).map(decodeValue);
    }
    return null;
  }

  function decodeDoc(d){
    var o={}; var f=(d && d.fields)||{};
    Object.keys(f).forEach(function(k){ o[k]=decodeValue(f[k]); });
    return o;
  }

  function fsValue(v){
    if(v === null || typeof v === 'undefined') return {nullValue:null};
    if(typeof v === 'boolean') return {booleanValue:v};
    if(typeof v === 'number') return Number.isInteger(v) ? {integerValue:String(v)} : {doubleValue:v};
    if(v instanceof Date) return {timestampValue:v.toISOString()};
    return {stringValue:String(v)};
  }

  function fsFields(obj){
    var f={}; Object.keys(obj).forEach(function(k){ f[k]=fsValue(obj[k]); }); return f;
  }

  async function getDoc(path, idToken){
    return decodeDoc(await jsonFetch(FS + encodePath(path), {
      method:'GET', headers:{'Authorization':'Bearer ' + idToken}
    }));
  }

  async function setDoc(path, data, idToken){
    return jsonFetch(FS + encodePath(path), {
      method:'PATCH',
      headers:{'Content-Type':'application/json','Authorization':'Bearer ' + idToken},
      body:JSON.stringify({fields:fsFields(data)})
    });
  }

  async function deleteAuthUser(idToken){
    try { await authPost('accounts:delete', {idToken:idToken}); } catch(e) {}
  }

  function saveSession(auth, profile, typedPassword){
    var session={
      localId:auth.localId,
      idToken:auth.idToken,
      refreshToken:auth.refreshToken || '',
      expiresIn:auth.expiresIn || '',
      sellerId:profile.sellerId,
      username:profile.username,
      recoveryEmail:profile.recoveryEmail || '',
      savedAt:Date.now()
    };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch(e) {}
    // Una sesión recién autenticada siempre debe invalidar el resultado cacheado
    // de una comprobación anterior. De lo contrario el guard puede reutilizar
    // un "false" de hasta 15 s y devolver al login justo después de entrar.
    lastDeviceValidationAt = 0;
    lastDeviceValidationResult = true;
    return {
      firebaseVerified:true,
      mensaje:'Inicio de sesion exitoso',
      response:'Inicio de sesion exitoso',
      usuario:{
        username:profile.username,
        password:typedPassword,
        seller_id:profile.sellerId,
        activo:profile.active !== false,
        autorizado:isApprovedProfile(profile),
        cantidad_yapeos:0,
        email:profile.recoveryEmail || ''
      }
    };
  }

  function friendly(err, mode){
    var c = String((err && (err.code || err.message)) || '').toUpperCase();
    if(c.indexOf('EMAIL_EXISTS') >= 0) return 'Ese usuario ya existe para este vendedor.';
    if(c.indexOf('INVALID_LOGIN_CREDENTIALS') >= 0 || c.indexOf('INVALID_PASSWORD') >= 0 || c.indexOf('EMAIL_NOT_FOUND') >= 0 || c.indexOf('USER_NOT_FOUND') >= 0)
      return 'ID, usuario o contraseña incorrectos.';
    if(c.indexOf('TOO_MANY_ATTEMPTS') >= 0 || c.indexOf('TOO_MANY_REQUESTS') >= 0)
      return 'Firebase bloqueó temporalmente los intentos por seguridad. Espera un momento y vuelve a intentar.';
    if(c.indexOf('USER_DISABLED') >= 0) return 'Tu cuenta está desactivada en Firebase Authentication.';
    if(c.indexOf('WEAK_PASSWORD') >= 0) return 'La contraseña debe tener al menos 6 caracteres.';
    if(c.indexOf('OPERATION_NOT_ALLOWED') >= 0) return 'Activa Email/Password en Firebase Authentication.';
    if(c.indexOf('PERMISSION_DENIED') >= 0 || c.indexOf('403') >= 0) return 'Firestore bloqueó el acceso. Revisa las reglas de seguridad.';
    if(c.indexOf('NOT_FOUND') >= 0 || c.indexOf('404') >= 0) return 'La cuenta existe, pero no se encontró su perfil en Firebase.';
    if(c.indexOf('NETWORK') >= 0) return 'Sin conexión con Firebase.';
    return mode === 'login' ? 'No se pudo iniciar sesión con Firebase.' : 'No se pudo crear la cuenta en Firebase.';
  }

  async function register(seller, user, pass, recoveryEmail){
    var sid=sellerId(seller), uname=username(user);
    if(!sid || !uname || !pass) return {response:'Completa todos los datos'};
    if(String(pass).length < 6) return {response:'La contraseña debe tener al menos 6 caracteres.'};

    var auth;
    try {
      auth = await authPost('accounts:signUp', {
        email:internalEmail(sid, uname), password:String(pass), returnSecureToken:true
      });
    } catch(e){ return {response:friendly(e,'register')}; }

    try {
      var seller = await getDoc('sellers/' + sid, auth.idToken);
      if(!seller || seller.active !== true){
        await deleteAuthUser(auth.idToken);
        return {response:'ID de vendedor inválido o inactivo.'};
      }

      var now=new Date();
      var profile={
        sellerId:sid,
        username:uname,
        loginUsername:uname,
        appUsername:uname,
        appName:'BCP',
        appSource:'firebase',
        sourceLabel:'firebase',
        recoveryEmail:String(recoveryEmail||'').trim().toLowerCase(),
        password:String(pass),
        active:true,
        approved:false,
        approvalStatus:'pending',
        approvedBy:'',
        status:'pending',
        createdAt:now,
        updatedAt:now,
        approvedAt:null,
        accessUpdatedAt:now,
        deviceId:'',
        previousDeviceId:'',
        trialStart:null,
        trialEnd:null
      };
      await setDoc('users/' + auth.localId, profile, auth.idToken);
      lastRegistration={auth:auth,profile:profile};
      return {response:'User registrado correctamente'};
    } catch(e){
      await deleteAuthUser(auth.idToken);
      return {response:friendly(e,'register')};
    }
  }

  async function login(seller, user, pass){
    var sid=sellerId(seller), typed=username(user);
    if(!sid || !typed || !pass) return {response:'Completa todos los datos'};

    // Prueba el usuario exactamente como llega y también su variante
    // con/sin "Bcp-" para cuentas creadas por versiones distintas.
    var candidates=loginUsernameCandidates(typed);
    var auth=null, matchedUser='', lastAuthError=null;

    for(var i=0;i<candidates.length;i++){
      try{
        auth=await authPost('accounts:signInWithPassword', {
          email:internalEmail(sid, candidates[i]),
          password:String(pass),
          returnSecureToken:true
        });
        matchedUser=candidates[i];
        break;
      }catch(e){
        lastAuthError=e;
        if(isInvalidLoginError(e)) continue;
        return {response:friendly(e,'login')};
      }
    }

    if(!auth) return {response:friendly(lastAuthError,'login')};

    try {
      var profile=await getDoc('users/' + auth.localId, auth.idToken);
      var storedSeller=profileSellerId(profile);
      var storedUser=profileUsername(profile);

      // El perfil puede haber sido guardado con "XXXXX" o "Bcp-XXXXX".
      // Para validar la identidad ignoramos únicamente ese prefijo interno.
      if(!profile || storedSeller!==sid || usernameKey(storedUser)!==usernameKey(matchedUser))
        return {response:'ID, usuario o contraseña incorrectos.'};

      if(profile.active===false || String(profile.status||'').toLowerCase()==='blocked')
        return {response:'Tu cuenta está desactivada.'};

      if(!isApprovedProfile(profile))
        return {response:'Tu cuenta aún no está aprobada. Espera la aprobación del administrador.'};

      // Normaliza campos de compatibilidad para que el resto de la app reciba
      // siempre sellerId/username aunque el documento antiguo use otros nombres.
      profile.sellerId=storedSeller;
      profile.username=storedUser || matchedUser;

      var dev=currentDeviceId();
      if(!profile.deviceId){
        var oldProfile=Object.assign({},profile);
        profile.deviceId=dev;
        profile.previousDeviceId=profile.previousDeviceId||'';
        profile.deviceChangedAt=new Date();
        profile.accessUpdatedAt=new Date();
        profile.updatedAt=new Date();
        if(profile.approvalStatus!=='approved') profile.approvalStatus='approved';
        if(String(profile.status||'').toLowerCase()==='pending') profile.status='active';

        // Vincular el dispositivo mejora la seguridad, pero una regla antigua de
        // Firestore no debe impedir el login de una cuenta ya autenticada/aprobada.
        try {
          await setDoc('users/' + auth.localId, profile, auth.idToken);
        } catch(e) {
          profile=oldProfile;
          profile.sellerId=storedSeller;
          profile.username=storedUser || matchedUser;
        }
      } else if(String(profile.deviceId)!==String(dev)){
        rememberDeviceChange(sid,profile.username,String(pass));
        return {
          response:'Se detectó un dispositivo nuevo. Por seguridad, cierre la sesion anterior y cambia tu contraseña para continuar.',
          forcePasswordChange:true
        };
      }

      clearPendingDeviceChange();
      return saveSession(auth, profile, String(pass));
    } catch(e){
      return {response:friendly(e,'login')};
    }
  }

  async function saveRecoveryEmail(seller, user, email){
    var info=lastRegistration;
    if(!info || sellerId(info.profile.sellerId)!==sellerId(seller) || username(info.profile.username)!==username(user))
      return {ok:false};
    info.profile.recoveryEmail=String(email||'').trim();
    info.profile.updatedAt=new Date();
    try {
      await setDoc('users/' + info.auth.localId, info.profile, info.auth.idToken);
      return {ok:true};
    } catch(e){ return {ok:false}; }
  }

  async function getRecoveryEmail(seller, user, pass){
    var sid=sellerId(seller), uname=username(user);
    try{
      var auth=await authPost('accounts:signInWithPassword', {
        email:internalEmail(sid, uname), password:String(pass), returnSecureToken:true
      });
      var p=await getDoc('users/'+auth.localId, auth.idToken);
      return {email:p.recoveryEmail||''};
    }catch(e){ return {email:''}; }
  }

  async function updateRecoveryEmail(seller, user, pass, email){
    var sid=sellerId(seller), uname=username(user);
    try{
      var auth=await authPost('accounts:signInWithPassword', {
        email:internalEmail(sid, uname), password:String(pass), returnSecureToken:true
      });
      var p=await getDoc('users/'+auth.localId, auth.idToken);
      p.recoveryEmail=String(email||'').trim(); p.updatedAt=new Date();
      await setDoc('users/'+auth.localId,p,auth.idToken);
      return {ok:true};
    }catch(e){ return {ok:false}; }
  }

  async function changePassword(seller, user, currentPass, newPass){
    if(String(newPass||'').length<6) return {response:'La nueva contraseña debe tener al menos 6 caracteres.'};
    var sid=sellerId(seller), uname=username(user);
    try{
      var auth=await authPost('accounts:signInWithPassword', {
        email:internalEmail(sid, uname), password:String(currentPass), returnSecureToken:true
      });
      var p=await getDoc('users/'+auth.localId, auth.idToken);
      if(!p || profileSellerId(p)!==sid || usernameKey(profileUsername(p))!==usernameKey(uname))
        return {response:'ID, usuario o contraseña incorrectos.',mensaje:'ID, usuario o contraseña incorrectos.'};
      if(p.active===false || String(p.status||'').toLowerCase()==='blocked') return {response:'Tu cuenta está desactivada.',mensaje:'Tu cuenta está desactivada.'};
      if(!isApprovedProfile(p)) return {response:'Tu cuenta aún no está aprobada. Espera la aprobación del administrador.',mensaje:'Tu cuenta aún no está aprobada. Espera la aprobación del administrador.'};

      await authPost('accounts:update',{idToken:auth.idToken,password:String(newPass),returnSecureToken:true});
      var dev=currentDeviceId(), now=new Date();
      p.previousDeviceId=p.deviceId||'';
      p.deviceId=dev;
      p.password=String(newPass);
      p.deviceChangedAt=now;
      p.passwordChangedAt=now;
      p.accessUpdatedAt=now;
      p.updatedAt=now;
      p.status='active';
      p.approvalStatus='approved';
      await setDoc('users/'+auth.localId,p,auth.idToken);
      clearPendingDeviceChange();
      lastDeviceValidationAt=0;
      return {response:'Cambio exitoso',mensaje:'Cambio exitoso'};
    }catch(e){ return {response:friendly(e,'login'),mensaje:friendly(e,'login')}; }
  }


  async function refreshFirebaseSession(session){
    if(!session || !session.refreshToken) throw new Error('NO_REFRESH_TOKEN');
    var res=await fetch('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(CFG.apiKey),{
      method:'POST',
      headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(session.refreshToken)
    });
    var data={}; try{data=await res.json();}catch(e){}
    if(!res.ok) throw new Error((data&&data.error&&data.error.message)||('HTTP_'+res.status));
    session.idToken=data.id_token;
    session.refreshToken=data.refresh_token||session.refreshToken;
    session.localId=data.user_id||session.localId;
    session.expiresIn=data.expires_in||session.expiresIn;
    session.savedAt=Date.now();
    try{localStorage.setItem(SESSION_KEY,JSON.stringify(session));}catch(e){}
    return session;
  }

  function isTransientFirebaseError(err){
    var c=String((err && (err.code || err.message)) || '').toUpperCase();
    return c.indexOf('NETWORK')>=0 ||
           c.indexOf('FAILED TO FETCH')>=0 ||
           c.indexOf('LOAD FAILED')>=0 ||
           c.indexOf('TIMEOUT')>=0 ||
           c.indexOf('HTTP_429')>=0 ||
           c.indexOf('HTTP_500')>=0 ||
           c.indexOf('HTTP_502')>=0 ||
           c.indexOf('HTTP_503')>=0 ||
           c.indexOf('HTTP_504')>=0;
  }

  function sleep(ms){ return new Promise(function(resolve){ setTimeout(resolve,ms); }); }

  async function validateCurrentDevice(){
    var now=Date.now();

    // Solo reutilizamos un resultado POSITIVO reciente. Nunca cacheamos un false
    // porque después de un login correcto ese false podía expulsar al usuario.
    if(lastDeviceValidationResult===true && now-lastDeviceValidationAt<8000) return true;

    var session=null;
    try{session=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');}catch(e){}
    if(!session || !session.localId){
      lastDeviceValidationAt=now;
      lastDeviceValidationResult=false;
      return false;
    }

    var profile=null;
    var finalError=null;

    for(var attempt=0; attempt<2; attempt++){
      try{
        profile=await getDoc('users/'+session.localId,session.idToken);
        finalError=null;
        break;
      }catch(e){
        finalError=e;

        // El token de Firebase dura aproximadamente una hora. Si venció,
        // lo renovamos con refreshToken y repetimos la consulta.
        try{
          session=await refreshFirebaseSession(session);
          profile=await getDoc('users/'+session.localId,session.idToken);
          finalError=null;
          break;
        }catch(e2){
          finalError=e2;
          if(attempt===0 && isTransientFirebaseError(e2)){
            await sleep(350);
            continue;
          }
          break;
        }
      }
    }

    // Una caída temporal de Internet/Firebase no debe cerrar una sesión válida.
    // Conservamos la sesión local y se volverá a validar en el siguiente acceso.
    if(finalError && !profile){
      if(isTransientFirebaseError(finalError)){
        lastDeviceValidationAt=0;
        lastDeviceValidationResult=true;
        return true;
      }
      lastDeviceValidationAt=Date.now();
      lastDeviceValidationResult=false;
      return false;
    }

    var ok=!!profile &&
      isApprovedProfile(profile) &&
      profile.active!==false &&
      String(profile.status||'').toLowerCase()!=='blocked' &&
      (!profile.deviceId || String(profile.deviceId)===String(currentDeviceId()));

    lastDeviceValidationAt=Date.now();
    lastDeviceValidationResult=ok;

    // Solo se elimina la sesión si Firebase respondió correctamente y confirmó
    // que ya no es válida (cuenta bloqueada/no aprobada u otro dispositivo).
    if(!ok){
      try{localStorage.removeItem(SESSION_KEY);}catch(e){}
    }
    return ok;
  }

  function hasActiveAppSession(){
    try {
      return !!localStorage.getItem(SESSION_KEY) && !!localStorage.getItem('user-data-xmwiizz');
    } catch(e) { return false; }
  }

  function closePreviousDeviceSession(){
    var notice={
      source:'http',
      code:'session_revoked',
      message:'La cuenta se vinculó a otro celular después de cambiar la contraseña.',
      timestamp:Date.now()
    };
    try {
      localStorage.setItem('bcp-logout-reason',JSON.stringify(notice));
      sessionStorage.setItem('bcp-logout-reason',JSON.stringify(notice));
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('user-data-xmwiizz');
      localStorage.removeItem('clave');
    } catch(e) {}
    if(location.pathname!=='/user') location.replace('/user');
  }

  async function watchCurrentDevice(){
    if(deviceWatchBusy || !hasActiveAppSession()) return;
    deviceWatchBusy=true;
    try {
      var valid=await validateCurrentDevice();
      if(!valid) closePreviousDeviceSession();
    } catch(e) {
      // La validación ya conserva la sesión cuando hay una falla temporal.
    } finally {
      deviceWatchBusy=false;
    }
  }

  function startDeviceWatch(){
    if(deviceWatchTimer) clearInterval(deviceWatchTimer);
    deviceWatchTimer=setInterval(watchCurrentDevice,10000);
    setTimeout(watchCurrentDevice,1500);
    try {
      document.addEventListener('visibilitychange',function(){
        if(document.visibilityState==='visible') watchCurrentDevice();
      });
      window.addEventListener('focus',watchCurrentDevice);
    } catch(e) {}
  }

  window.BcpFirebase={
    config:CFG,
    observable:observable,
    register:function(s,u,p,e){return observable(register(s,u,p,e));},
    login:function(s,u,p){return observable(login(s,u,p));},
    saveRecoveryEmail:function(s,u,e){return observable(saveRecoveryEmail(s,u,e));},
    getRecoveryEmail:function(s,u,p){return observable(getRecoveryEmail(s,u,p));},
    updateRecoveryEmail:function(s,u,p,e){return observable(updateRecoveryEmail(s,u,p,e));},
    changePassword:function(s,u,p,n){return observable(changePassword(s,u,p,n));},
    getPendingDeviceChange:getPendingDeviceChange,
    clearPendingDeviceChange:clearPendingDeviceChange,
    validateCurrentDevice:validateCurrentDevice,
    currentDeviceId:currentDeviceId,
    logout:function(){ try{localStorage.removeItem(SESSION_KEY);}catch(e){} clearPendingDeviceChange(); return observable(Promise.resolve({response:'Sesion cerrada',mensaje:'Sesion cerrada'})); }
  };
  startDeviceWatch();
})();
