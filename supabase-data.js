(function(){
  'use strict';

  var ENDPOINT='https://zsbtgznbqsbkqbpfnume.supabase.co/functions/v1/sonyer-global';
  var PUBLISHABLE='sb_publishable__R2O4H6CNwKvWJh3Zczu3A_Jr4fnITf';
  var SESSION_KEY='bcp-firebase-session';

  function normalizePhone(value){
    var phone=String(value==null?'':value).replace(/\D/g,'');
    if(phone.length===11&&phone.slice(0,2)==='51')phone=phone.slice(2);
    return /^9\d{8}$/.test(phone)?phone:'';
  }
  function readSession(){
    try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null');}catch(_){return null;}
  }
  function writeSession(session){
    try{localStorage.setItem(SESSION_KEY,JSON.stringify(session));}catch(_){ }
  }
  function publicClientId(){
    var key='sonyer-public-client-id',id='';
    try{id=String(localStorage.getItem(key)||'');}catch(_){ }
    if(!/^[a-zA-Z0-9_-]{12,80}$/.test(id)){
      id=window.crypto&&typeof window.crypto.randomUUID==='function'
        ? window.crypto.randomUUID()
        : 'web-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
      try{localStorage.setItem(key,id);}catch(_){ }
    }
    return id;
  }
  async function refreshSession(session){
    if(!session||!session.refreshToken)throw new Error('Sesión Firebase no disponible');
    var response=await fetch('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(window.BcpFirebase.config.apiKey),{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(session.refreshToken)
    });
    var data={};try{data=await response.json();}catch(_){ }
    if(!response.ok)throw new Error(data&&data.error&&data.error.message||'No se pudo renovar la sesión');
    session.idToken=data.id_token;
    session.refreshToken=data.refresh_token||session.refreshToken;
    session.localId=data.user_id||session.localId;
    session.expiresIn=data.expires_in||session.expiresIn;
    session.savedAt=Date.now();
    writeSession(session);
    return session;
  }
  async function activeSession(){
    var session=readSession();
    if(!session||!session.localId||!session.idToken)throw new Error('Inicia sesión para usar la base');
    var seconds=Number(session.expiresIn||3600);
    if(Date.now()-Number(session.savedAt||0)>Math.max(60,seconds-120)*1000){
      session=await refreshSession(session);
    }
    return session;
  }
  async function request(action,payload){
    if(['lookup','lookup-qr','save-contact','save-qr'].indexOf(action)<0)throw new Error('Acción no permitida');
    var controller=new AbortController();
    var timer=setTimeout(function(){controller.abort();},action==='lookup-qr'?6500:22000);
    try{
      var response=await fetch(ENDPOINT,{
        method:'POST',
        headers:{'Content-Type':'application/json',apikey:PUBLISHABLE},
        body:JSON.stringify(Object.assign({action:action,client_id:publicClientId()},payload||{})),
        signal:controller.signal
      });
      var result={};try{result=await response.json();}catch(_){ }
      if(!response.ok||result.ok===false){
        var error=new Error(String(result.error||('Error de base '+response.status)));
        error.status=response.status;
        throw error;
      }
      return result;
    }finally{clearTimeout(timer);}
  }
  async function lookup(value){
    var phone=normalizePhone(value);if(!phone)return null;
    var data=await request('lookup',{phone:phone,number:phone});
    var found=data&&(data.contact||data.data||data.result||data);
    var name=String(found&&(found.name||found.nombre||found.receiverName)||'').trim();
    if(!found||!name)return null;
    return {name:name,nombre:name,phone:normalizePhone(found.phone||found.number||found.numero)||phone,
      number:normalizePhone(found.phone||found.number||found.numero)||phone,
      app:String(found.destino||found.app||found.bank||'Yape').trim()||'Yape',
      destino:String(found.destino||found.app||found.bank||'Yape').trim()||'Yape'};
  }
  function normalizeQr(value){
    return String(value==null?'':value).trim();
  }
  function readList(key){
    try{
      var value=JSON.parse(localStorage.getItem(key)||'[]');
      return Array.isArray(value)?value:[];
    }catch(_){return [];}
  }
  function shapeQrContact(found,qr){
    if(!found||typeof found!=='object')return null;
    var name=String(found.name||found.nombre||found.titular||found.receiverName||'').trim();
    var phone=normalizePhone(found.phone||found.number||found.numero);
    var app=String(found.destino||found.app||found.bank||found.banco||'QR').trim()||'QR';
    if(!name)return null;
    return {name:name,nombre:name,phone:phone,number:phone,app:app,destino:app,qr:qr};
  }
  function lookupQrLocal(value){
    var qr=normalizeQr(value),saved=readList('qr_contactos');
    if(!qr)return null;
    for(var i=0;i<saved.length;i++){
      var item=saved[i];
      if(item&&normalizeQr(item.qr)===qr)return shapeQrContact(item,qr);
    }
    return null;
  }
  async function qrCloudId(value){
    var qr=normalizeQr(value);
    if(!qr||!window.crypto||!window.crypto.subtle||typeof TextEncoder==='undefined'){
      throw new Error('Este navegador no puede identificar el QR de forma segura');
    }
    var digest=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(qr));
    return 'qr_'+Array.from(new Uint8Array(digest),function(byte){
      return byte.toString(16).padStart(2,'0');
    }).join('');
  }
  async function lookupQrRemote(value){
    var qr=normalizeQr(value);
    if(!qr)return null;
    var firebaseId=await qrCloudId(qr);
    var data=await request('lookup-qr',{firebase_id:firebaseId});
    return shapeQrContact(data&&data.contact,qr);
  }
  async function lookupQr(value){
    var started=Date.now();
    if(window.BCPQrFlow)window.BCPQrFlow.showLoading();
    try{
      var local=lookupQrLocal(value);
      if(local)return local;
      try{
        var remote=await lookupQrRemote(value);
        if(remote)return remote;
      }catch(_){ }
      // El QR es válido aunque todavía no esté registrado. Un nombre invisible
      // hace que el flujo compilado abra la pantalla normal, donde se puede
      // escribir el destinatario manualmente, en lugar de mostrar un error.
      return {name:'\u200b',nombre:'\u200b',phone:'',number:'',app:'QR',destino:'QR',qr:normalizeQr(value),manual:true};
    }finally{
      var remaining=500-(Date.now()-started);
      if(remaining>0)await new Promise(function(resolve){setTimeout(resolve,remaining);});
      if(window.BCPQrFlow)window.BCPQrFlow.hideLoading();
    }
  }
  function saveContact(contact){
    var phone=normalizePhone(contact&& (contact.phone||contact.number));
    var name=String(contact&&(contact.name||contact.nombre)||'').trim();
    var app=String(contact&&(contact.app||contact.destino)||'Yape').trim()||'Yape';
    if(!phone||!name)return Promise.reject(new Error('Contacto inválido'));
    return request('save-contact',{phone:phone,number:phone,name:name,nombre:name,destino:app,app:app});
  }
  async function saveQr(doc){
    var phone=normalizePhone(doc&&(doc.phone||doc.number));
    var name=String(doc&&(doc.name||doc.nombre)||'').trim();
    var app=String(doc&&(doc.app||doc.destino)||'QR').trim()||'QR';
    var qr=normalizeQr(doc&&doc.qr);
    if(!phone||!name||!qr)throw new Error('QR inválido');
    var firebaseId=await qrCloudId(qr);
    var result=await request('save-qr',{firebase_id:firebaseId,phone:phone,name:name,destino:app,qr:qr});
    if(result&&result.ok===false)throw new Error(String(result.error||'No se pudo guardar el QR'));
    return result;
  }

  window.__BCP_SUPABASE={request:request,lookup:lookup,lookupQr:lookupQr,lookupQrLocal:lookupQrLocal,lookupQrRemote:lookupQrRemote,saveContact:saveContact,saveQr:saveQr,normalizePhone:normalizePhone,normalizeQr:normalizeQr};
})();
