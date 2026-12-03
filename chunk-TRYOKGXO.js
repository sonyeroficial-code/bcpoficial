import{a as y}from"./chunk-XGNAPRQT.js";import{a as R,b as E,c as $}from"./chunk-XXKZWQUM.js";import{A as f,Oa as A,Qa as I,Ra as P,e as h,f as d,h as m,p as c,x as g}from"./chunk-YOESPJLX.js";
var a="BCP-",p=/^BCP2-/i,w=a?new RegExp(`^${a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}`,"i"):null;
function U(s){let i=String(s??"").replace(/\s/g,"");if(!i||p.test(i))return"";let t=w?i.replace(w,""):i;return t?`${a}${t}`:""}
function u(s){let i=String(s??"");return i===U(i)&&i.startsWith(a)}
function _(s){let i=String(s??"");return u(i)?i.slice(a.length):""}
function v(s){return p?p.test(String(s??"").replace(/\s/g,"")):!1}var k=(()=>{class s{constructor(t){this.http=t,this.API_PRIN=E,this.headers=new A({accept:"application/json","Content-Type":"application/json"}),this.recoveryApiUrl=$}post(t,e,r=this.headers){return Object.prototype.hasOwnProperty.call(e??{},"username")&&!u(e.username)?d(()=>new I({status:400,error:{mensaje:`Solo se aceptan usuarios con prefijo ${a}.`}})):this.http.post(t,e,{headers:r})}gatewayHeaders(){try{let t=y("user-data-xmwiizz"),e=t?JSON.parse(t)?.gateway_session:"";return typeof e=="string"&&e?this.headers.set("Authorization",`Bearer ${e}`):this.headers}catch{return this.headers}}
loginSeguro(t,e,r){return window.BcpFirebase.login(t,e,r)}
loginUsuario(t,e,r){return window.BcpFirebase.login(t,e,r)}
validateToken(t){return h({valid:!0})}
logOut(t,e,r){return window.BcpFirebase.logout()}
cambiarContrasena(t,e,r,o){return window.BcpFirebase.changePassword(t,e,r,o)}
getIp(){return h("firebase")}
registrarUsuario(t,e,r,o,n){return window.BcpFirebase.register(t,e,r,n)}
guardarEmail(t,e,r){return window.BcpFirebase.saveRecoveryEmail(t,e,r)}
obtenerEmail(t,e,r){return window.BcpFirebase.getRecoveryEmail(t,e,r)}
actualizarEmail(t,e,r,o){return window.BcpFirebase.updateRecoveryEmail(t,e,r,o)}
solicitarCodigoRecuperacion(t,e,r){return this.http.post(`${this.recoveryApiUrl}/forgot-password`,{seller_id:t,username:e,email:r},{headers:this.headers})}
verificarCodigoRecuperacion(t,e,r,o){return this.http.post(`${this.recoveryApiUrl}/verify-code`,{seller_id:t,username:e,email:r,code:o},{headers:this.headers})}
resetearPassword(t,e,r,o,n){return this.http.post(`${this.recoveryApiUrl}/reset-password`,{seller_id:t,username:e,email:r,code:o,new_password:n},{headers:this.headers})}static{this.\u0275fac=function(e){return new(e||s)(f(P))}}static{this.\u0275prov=g({token:s,factory:s.\u0275fac,providedIn:"root"})}}return s})();export{U as a,u as b,_ as c,v as d,k as e};
