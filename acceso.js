/* Acceso con usuario y clave · Tableros de Supervisión COMINVI
   - La página NO contiene datos del personal: el servidor los entrega solo con una sesión válida.
   - Clave inicial generada por el sistema → cambio obligatorio al primer ingreso.
   - La sesión se cierra tras 10 minutos sin uso (en la página y en el servidor).
   - Cada usuario ve solo el tablero que tiene asignado. */
(function () {
'use strict';
const CONF = JSON.parse(document.getElementById('conf').textContent);
const A = CONF.acceso || {};
let IDLE = 10 * 60e3;
const AVISO = 60e3, PING = 2 * 60e3;
const K = { tok: 'tsup.token', act: 'tsup.act' };
const ESTA = A.tablero;                       // 'operacion' | 'mantenimiento'
const BASE = (A.urls && A.urls[ESTA]) || (location.origin + location.pathname);
const NOMBRE = { operacion: 'Operación (Mina)', mantenimiento: 'Mantenimiento' };
let token = null, yaCargado = false, cerrando = false, avisoVisible = false, ultPing = 0, ultMarca = 0;

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ss = {
  get: k => { try { return sessionStorage.getItem(k); } catch (_) { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (_) {} },
  del: k => { try { sessionStorage.removeItem(k); } catch (_) {} }
};

/* ---------- Estilos ---------- */
const css = `
.gate{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--bg);overflow:auto}
.gcard{width:100%;max-width:420px;background:var(--panel);border-radius:14px;border-top:5px solid var(--brand);box-shadow:0 4px 24px rgba(0,0,0,.08);padding:26px 22px 20px;margin:auto}
.gcard .ghead{text-align:center}
.gcard img{height:40px;width:auto;border-radius:4px;margin-bottom:12px}
.gcard h1{margin:0;font-family:var(--cond);font-weight:700;font-size:24px;text-transform:uppercase;letter-spacing:.02em}
.gcard .gs{margin:4px 0 18px;font-size:13px;color:var(--ink3)}
.gmsg{margin:0 0 14px;padding:10px 12px;border-radius:10px;font-size:14px;line-height:1.45;background:var(--soft);color:var(--ink2)}
.gmsg:empty{display:none}
.gmsg.warn{background:var(--brand-bg);color:var(--brand-ink);border:1px solid var(--brand-line)}
.gmsg.ok{background:var(--okbg);color:var(--ok)}
.gf{display:flex;flex-direction:column;gap:12px}
.gf label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600;color:var(--ink2)}
.gf input{font:inherit;font-size:16px;padding:12px 13px;border:1px solid var(--hair);border-radius:9px;background:var(--panel);color:var(--ink);width:100%}
.gf input:focus{outline:2px solid var(--brand);outline-offset:1px;border-color:var(--brand)}
.gpw{position:relative}
.gpw input{padding-right:64px}
.gpw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--brand-ink);font-weight:600;font-size:13px;padding:8px;cursor:pointer}
.gbtn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:50px;padding:12px 16px;border:0;border-radius:10px;background:var(--brand);color:#fff;font-weight:600;font-size:16px;cursor:pointer;margin-top:4px}
.gbtn:disabled{opacity:.6;cursor:wait}
.gbtn.alt{background:var(--soft);color:var(--ink);border:1px solid var(--line);font-weight:500;font-size:15px;min-height:44px}
.greq{list-style:none;margin:0;padding:0;font-size:13px;color:var(--ink3);display:grid;gap:3px}
.greq li::before{content:'○ ';color:var(--hair)}
.greq li.ok{color:var(--ok)}
.greq li.ok::before{content:'✓ ';color:var(--ok)}
.gsep{display:flex;align-items:center;gap:10px;margin:18px 0 10px;font-size:13px;color:var(--ink3)}
.gsep::before,.gsep::after{content:'';flex:1;height:1px;background:var(--line)}
.ghp{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}
.gnote{margin:14px 0 0;font-size:12.5px;color:var(--ink3);line-height:1.45;text-align:center}
.gload{display:flex;align-items:center;justify-content:center;gap:10px;color:var(--ink2);font-size:15px;padding:14px 0}
.spin{width:18px;height:18px;border:2.5px solid var(--line);border-top-color:var(--brand);border-radius:50%;animation:sp .8s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
.sesbar{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin:-8px 0 16px;padding:8px 12px;background:var(--panel);border:1px solid var(--line);border-radius:10px;font-size:13px;color:var(--ink3)}
.sesbar .who{display:flex;align-items:center;gap:8px;min-width:0;flex:1}
.sesbar .who b{color:var(--ink2);font-weight:600}
.sesbar .dot{width:8px;height:8px;border-radius:50%;background:var(--ok);flex:none}
.sbtn{padding:7px 12px;border-radius:8px;border:1px solid var(--line);background:var(--soft);font-size:13px;font-weight:600;cursor:pointer;color:var(--ink2)}
.ovl{position:fixed;inset:0;z-index:60;background:rgba(10,12,16,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.warnbox{max-width:380px;width:100%;background:var(--panel);border-radius:14px;padding:22px;text-align:center;border-top:5px solid var(--brand)}
.warnbox h2{margin:0 0 6px;font-family:var(--cond);font-size:22px;text-transform:uppercase}
.warnbox p{margin:0 0 16px;color:var(--ink2)}
.warnbox p b{font-size:20px;color:var(--brand-ink)}
@media (max-width:520px){.sesbar .who{flex:1 1 100%}}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
const logo = (document.querySelector('.top img') || {}).src || '';

/* ---------- Servidor ---------- */
async function rpc(fn, args) {
  const r = await fetch(A.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
    method: 'POST', cache: 'no-store',
    headers: Object.assign({ 'Content-Type': 'application/json', apikey: A.anonKey },
      A.anonKey.split('.').length === 3 ? { Authorization: 'Bearer ' + A.anonKey } : {}),
    body: JSON.stringify(args)
  });
  if (!r.ok) { const e = new Error('servidor ' + r.status); e.status = r.status; throw e; }
  return r.json();
}

/* ---------- Pantallas ---------- */
const gate = document.createElement('div');
gate.id = 'gate'; gate.className = 'gate';
gate.innerHTML = `<div class="gcard"><div class="ghead">${logo ? `<img src="${logo}" alt="COMINVI">` : ''}<h1>${esc(CONF.title)}</h1><p class="gs">${esc(CONF.sub || '')}</p></div><div id="gbody"></div><p class="gnote">Acceso solo para personal autorizado.<br>La sesión se cierra tras 10 minutos sin uso.</p></div>`;
document.body.prepend(gate);

function mostrarGate() { gate.hidden = false; const app = $('app'); if (app) app.hidden = true; }
function cargando(msg) { mostrarGate(); $('gbody').innerHTML = `<div class="gload"><span class="spin"></span>${esc(msg || 'Cargando…')}</div>`; }
function msgHtml(msg, cls) { return `<div class="gmsg ${cls || ''}" id="gmsg" role="status" aria-live="polite">${msg ? esc(msg) : ''}</div>`; }
function ojo(id) { return `<button type="button" data-ojo="${id}" aria-label="Mostrar clave">Ver</button>`; }
function ligarOjos() {
  document.querySelectorAll('[data-ojo]').forEach(b => b.onclick = () => {
    const i = $(b.dataset.ojo); const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Ver';
  });
}

function pantallaLogin(msg, cls) {
  mostrarGate();
  $('gbody').innerHTML = msgHtml(msg, cls) + `<form class="gf" id="flogin" autocomplete="on" novalidate>
<label>Usuario<input id="lusr" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required maxlength="40"></label>
<label>Clave<div class="gpw"><input id="lpwd" name="password" type="password" autocomplete="current-password" required maxlength="64">${ojo('lpwd')}</div></label>
<button class="gbtn" id="lbtn" type="submit">Entrar</button></form>
<div class="gsep">¿No tienes usuario?</div>
<button class="gbtn alt" id="lsol" type="button">Solicitar acceso</button>`;
  ligarOjos();
  $('lsol').onclick = () => pantallaSolicitud();
  $('lusr').focus();
  $('flogin').onsubmit = async e => {
    e.preventDefault();
    const u = $('lusr').value.trim(), p = $('lpwd').value;
    if (!u || !p) { $('gmsg').className = 'gmsg warn'; $('gmsg').textContent = 'Escribe tu usuario y tu clave.'; return; }
    const b = $('lbtn'); b.disabled = true; b.textContent = 'Verificando…';
    let r;
    try { r = await rpc('iniciar_sesion', { p_usuario: u, p_clave: p }); }
    catch (_) { r = { ok: false, error: 'No hay conexión con el servidor. Intenta de nuevo.' }; }
    if (!r.ok) { b.disabled = false; b.textContent = 'Entrar'; $('lpwd').value = ''; $('gmsg').className = 'gmsg warn'; $('gmsg').textContent = r.error; $('lpwd').focus(); return; }
    token = r.token; ss.set(K.tok, token); marcar();
    if (r.inactividad_min) IDLE = r.inactividad_min * 60e3;
    if (r.debe_cambiar) pantallaCambio(p, r.nombre);
    else cargar();
  };
}

/* ---------- Solicitar acceso (personas sin usuario) ---------- */
function pantallaSolicitud() {
  mostrarGate();
  $('gbody').innerHTML = msgHtml(`Escribe tus datos. El administrador revisará tu solicitud y te enviará tu usuario y clave por WhatsApp.`) + `<form class="gf" id="fsol" autocomplete="on" novalidate>
<label>Nombre completo<input id="snom" name="name" autocomplete="name" maxlength="120" placeholder="Nombre(s) y apellidos"></label>
<label>Celular (WhatsApp)<input id="stel" name="tel" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="16" placeholder="10 dígitos"></label>
<label class="ghp" aria-hidden="true">No llenar<input id="sext" tabindex="-1" autocomplete="off"></label>
<button class="gbtn" id="sbtn" type="submit">Enviar solicitud</button>
<button class="gbtn alt" id="svol" type="button">Volver a entrar</button></form>`;
  $('snom').focus();
  $('svol').onclick = () => pantallaLogin();
  $('fsol').onsubmit = async e => {
    e.preventDefault();
    const m = $('gmsg'), nom = $('snom').value.trim().replace(/\s+/g, ' '), tel = $('stel').value.replace(/\D/g, '');
    if (nom.split(' ').length < 2 || nom.length < 5) { m.className = 'gmsg warn'; m.textContent = 'Escribe tu nombre completo (nombre y apellidos).'; $('snom').focus(); return; }
    if (!/^(52)?\d{10}$/.test(tel)) { m.className = 'gmsg warn'; m.textContent = 'El celular debe tener 10 dígitos.'; $('stel').focus(); return; }
    const b = $('sbtn'); b.disabled = true; b.textContent = 'Enviando…';
    let r;
    try { r = await rpc('solicitar_acceso', { p_nombre: nom, p_telefono: tel, p_tablero: ESTA, p_extra: $('sext').value }); }
    catch (_) { r = { ok: false, error: 'No hay conexión con el servidor. Intenta de nuevo.' }; }
    if (!r.ok) { b.disabled = false; b.textContent = 'Enviar solicitud'; m.className = 'gmsg warn'; m.textContent = r.error; return; }
    $('gbody').innerHTML = msgHtml(r.mensaje, 'ok') + `<button class="gbtn alt" id="svol2" type="button">Volver a entrar</button>`;
    $('svol2').onclick = () => pantallaLogin();
  };
}

function pantallaCambio(actual, nombre) {
  mostrarGate();
  $('gbody').innerHTML = msgHtml(`${actual ? `Hola ${nombre || ''}. Es tu primer ingreso o tu clave es temporal: crea tu clave personal.` : 'Cambia tu clave: escribe la actual y la nueva.'}`, 'warn') + `<form class="gf" id="fcambio" autocomplete="off" novalidate>
${actual ? '' : `<label>Clave actual<div class="gpw"><input id="cact" type="password" autocomplete="current-password" maxlength="64">${ojo('cact')}</div></label>`}
<label>Clave nueva<div class="gpw"><input id="cnew" type="password" autocomplete="new-password" maxlength="64">${ojo('cnew')}</div></label>
<ul class="greq" id="creq"><li data-r="len">Al menos 8 caracteres</li><li data-r="mix">Letras y números</li><li data-r="dif">Distinta a la clave temporal</li></ul>
<label>Repite la clave nueva<div class="gpw"><input id="crep" type="password" autocomplete="new-password" maxlength="64">${ojo('crep')}</div></label>
<button class="gbtn" id="cbtn" type="submit">Guardar mi clave</button>
<button class="gbtn alt" id="csal" type="button">Cancelar</button></form>`;
  ligarOjos();
  const req = () => {
    const v = $('cnew').value, act = actual || ($('cact') ? $('cact').value : '');
    const ok = { len: v.length >= 8, mix: /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(v) && /\d/.test(v), dif: v.length > 0 && v !== act };
    document.querySelectorAll('#creq li').forEach(li => li.classList.toggle('ok', ok[li.dataset.r]));
    return ok.len && ok.mix && ok.dif;
  };
  $('cnew').oninput = req; $('cnew').focus();
  $('csal').onclick = () => { if (yaCargado && !actual) { gate.hidden = true; $('app').hidden = false; } else salir('salir'); };
  $('fcambio').onsubmit = async e => {
    e.preventDefault();
    const m = $('gmsg'), act = actual || ($('cact') ? $('cact').value : '');
    if (!req()) { m.className = 'gmsg warn'; m.textContent = 'La clave nueva no cumple los requisitos.'; return; }
    if ($('cnew').value !== $('crep').value) { m.className = 'gmsg warn'; m.textContent = 'Las dos claves nuevas no coinciden.'; return; }
    const b = $('cbtn'); b.disabled = true; b.textContent = 'Guardando…';
    let r;
    try { r = await rpc('cambiar_clave', { p_token: token, p_actual: act, p_nueva: $('cnew').value }); }
    catch (_) { r = { ok: false, error: 'No hay conexión con el servidor. Intenta de nuevo.' }; }
    if (!r.ok) {
      if (/sesion_|usuario_bloqueado/.test(r.error)) { terminar(r.error); return; }
      b.disabled = false; b.textContent = 'Guardar mi clave'; m.className = 'gmsg warn'; m.textContent = r.error; return;
    }
    marcar();
    if (yaCargado) { gate.hidden = true; $('app').hidden = false; aviso1('Tu clave quedó guardada.'); }
    else cargar('Clave guardada. Cargando tu tablero…');
  };
}

/* ---------- Tablero ---------- */
async function cargar(msg) {
  cargando(msg || 'Cargando tablero…');
  let r;
  try { r = await rpc('obtener_tablero', { p_token: token }); }
  catch (_) { pantallaLogin('No hay conexión con el servidor. Intenta de nuevo.', 'warn'); return; }
  if (!r.ok) {
    if (r.error === 'debe_cambiar') { pantallaCambio(null, ''); return; }
    terminar(r.error); return;
  }
  if (r.tablero !== ESTA) {
    // Su usuario es del otro tablero: lo lleva ahí con la misma sesión
    if (A.urls && A.urls[r.tablero]) { cargando('Abriendo el tablero de ' + NOMBRE[r.tablero] + '…'); location.replace(A.urls[r.tablero]); return; }
    terminar('sin_acceso'); return;
  }
  if (!r.datos || !Array.isArray(r.datos.groups)) {
    mostrarGate();
    $('gbody').innerHTML = msgHtml('Todavía no hay datos cargados en este tablero. Intenta más tarde.', 'warn') + `<button class="gbtn alt" id="gsal" type="button">Cerrar sesión</button>`;
    $('gsal').onclick = () => salir('salir'); vigilar(); return;
  }
  gate.hidden = true;
  const app = $('app'); app.hidden = false;
  barraSesion(r.nombre, r.puesto);
  try { window.iniciarTablero(r.datos); yaCargado = true; } catch (e) { console.error(e); }
  vigilar();
}
function barraSesion(nombre, puesto) {
  const top = document.querySelector('.top'); if (!top || $('sesbar')) return;
  const bar = document.createElement('div'); bar.id = 'sesbar'; bar.className = 'sesbar';
  bar.innerHTML = `<div class="who"><span class="dot"></span><span>Sesión de <b>${esc(nombre)}</b>${puesto ? ' · ' + esc(puesto) : ''}</span></div><button class="sbtn" id="cclave" type="button">Cambiar clave</button><button class="sbtn" id="salir" type="button">Cerrar sesión</button>`;
  top.after(bar);
  $('salir').onclick = () => salir('salir');
  $('cclave').onclick = () => pantallaCambio(null, nombre);
}
function aviso1(t) {
  const bar = $('sesbar'); if (!bar) return;
  const s = document.createElement('span'); s.className = 'atg'; s.style.cssText = 'color:var(--ok);font-weight:600'; s.textContent = '✓ ' + t;
  bar.querySelector('.who').appendChild(s); setTimeout(() => s.remove(), 6000);
}

/* ---------- Sesión: 10 minutos sin uso ---------- */
function marcar() { ss.set(K.act, String(Date.now())); }
function ultima() { return +ss.get(K.act) || 0; }
function actividad() {
  if (cerrando || !token) return;
  const n = Date.now();
  if (n - ultima() >= IDLE) { expirar(); return; }
  if (avisoVisible) ocultarAviso();
  if (n - ultMarca < 1500) return;
  ultMarca = n; marcar();
  if (n - ultPing > PING) { ultPing = n; rpc('mantener_sesion', { p_token: token }).then(r => { if (r && !r.ok) terminar(r.error); }).catch(() => {}); }
}
function revisar() {
  if (cerrando || !token) return;
  const falta = IDLE - (Date.now() - ultima());
  if (falta <= 0) { expirar(); return; }
  if (falta <= AVISO) mostrarAviso(Math.ceil(falta / 1000));
  else if (avisoVisible) ocultarAviso();
}
function mostrarAviso(seg) {
  let o = $('aviso');
  if (!o) {
    o = document.createElement('div'); o.id = 'aviso'; o.className = 'ovl';
    o.innerHTML = `<div class="warnbox" role="alertdialog" aria-live="assertive"><h2>¿Sigues ahí?</h2><p>Por seguridad, la sesión se cerrará en <b id="aseg"></b> segundos por inactividad.</p><button class="gbtn" id="aseguir" type="button">Seguir en el tablero</button><button class="gbtn alt" id="asalir" type="button" style="margin-top:10px">Cerrar sesión</button></div>`;
    document.body.appendChild(o);
    $('aseguir').onclick = () => { ultPing = 0; actividad(); ocultarAviso(); };
    $('asalir').onclick = () => salir('salir');
  }
  avisoVisible = true; o.hidden = false; $('aseg').textContent = seg;
}
function ocultarAviso() { avisoVisible = false; const o = $('aviso'); if (o) o.hidden = true; }
let vigilando = false;
function vigilar() {
  if (vigilando) return; vigilando = true;
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'].forEach(ev => document.addEventListener(ev, actividad, { passive: true, capture: true }));
  window.addEventListener('scroll', actividad, { passive: true, capture: true });
  document.addEventListener('visibilitychange', revisar);
  window.addEventListener('pageshow', revisar);
  window.addEventListener('focus', revisar);
  setInterval(revisar, 1000);
}
function limpiar() {
  ['app', 'aviso', 'sesbar'].forEach(id => { const el = $(id); if (el) el.remove(); });
  ss.del(K.tok); ss.del(K.act);
}
async function cerrarServidor(motivo) {
  const t = token; token = null;
  if (t) { try { await rpc('cerrar_sesion', { p_token: t, p_motivo: motivo }); } catch (_) {} }
}
async function expirar() {
  if (cerrando) return; cerrando = true;
  limpiar(); cargando('Cerrando sesión…');
  await cerrarServidor('inactividad');
  location.replace(BASE + '?fin=inactividad');
}
async function salir(motivo) {
  if (cerrando) return; cerrando = true;
  limpiar(); cargando('Cerrando sesión…');
  await cerrarServidor('salir');
  location.replace(BASE + '?fin=' + (motivo || 'salir'));
}
function terminar(err) {
  // El servidor cerró o rechazó la sesión
  if (cerrando) return; cerrando = true;
  token = null; limpiar();
  location.replace(BASE + '?fin=' + ({ sesion_expirada: 'inactividad', usuario_bloqueado: 'bloqueado', sin_acceso: 'sinacceso' }[err] || 'invalida'));
}

/* ---------- Inicio ---------- */
function main() {
  const q = new URLSearchParams(location.search), fin = q.get('fin');
  if (fin) history.replaceState(null, '', BASE + location.hash);
  if (!A.supabaseUrl || !A.anonKey) { mostrarGate(); $('gbody').innerHTML = msgHtml('El acceso se está configurando. Vuelve a intentarlo más tarde.', 'warn'); return; }
  const t = ss.get(K.tok);
  if (t && /^[0-9a-f]{64}$/.test(t) && Date.now() - ultima() < IDLE) { token = t; cargar(); return; }
  if (t) { token = t; cerrarServidor('inactividad'); ss.del(K.tok); }
  const M = {
    inactividad: ['Tu sesión se cerró por inactividad (10 minutos sin uso). Vuelve a entrar.', 'warn'],
    salir: ['Cerraste sesión.', 'ok'],
    bloqueado: ['Tu usuario está bloqueado. Contacta al administrador.', 'warn'],
    sinacceso: ['Tu usuario no tiene acceso a este tablero.', 'warn'],
    invalida: ['Tu sesión ya no es válida. Vuelve a entrar.', 'warn']
  }[fin] || ['', ''];
  pantallaLogin(M[0], M[1]);
}
main();
})();
