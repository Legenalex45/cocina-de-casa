'use strict';
{
const sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const CATS = { legumbre: 'Legumbre', pescado: 'Pescado', carne: 'Carne', huevo: 'Huevo', verdura: 'Verdura', 'arroz-pasta': 'Arroz o pasta', sopa: 'Sopa' };
const SECS = ['Frutería', 'Carnicería', 'Pescadería', 'Charcutería', 'Lácteos y huevos', 'Panadería', 'Despensa', 'Congelados', 'Revisar en casa'];
const HAB = [['dulces', 'Sin dulces ni refrescos'], ['pesc', 'Pescado o legumbre'], ['verd', 'Verdura en comida y cena'], ['picar', 'Sin picar, cena ligera'], ['cama', 'A la cama a su hora'], ['mov', 'Movimiento (pasos o fuerza)']];
const QUOTA = { legumbre: [3, 3], pescado: [3, 4], carne: [2, 4], 'arroz-pasta': [1, 2], huevo: [0, 2], sopa: [0, 2], verdura: [0, 3] };

function mon(d) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d }
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
function addD(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const fmtD = d => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const hoyD = new Date();
const S = { user: null, admin: false, miembro: false, personas: [], recetas: [], pendientes: [], menu: null, compra: null, salud: [], tab: 'hoy', week: mon(addD(hoyD, hoyD.getDay() === 6 || hoyD.getDay() === 0 ? 2 : 0)), loaded: false };
const wid = () => ymd(S.week);

function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600) }
const R = id => S.recetas.find(r => r.id === id);
const P = id => S.personas.find(p => p.id === id);
const activos = () => S.personas.filter(p => p.activo !== false);
function factor(p, g) { return g === 'hidrato' ? (+p.fh || 1) : g === 'proteina' ? (+p.fp || 1) : 1 }
function fmtQ(q, u) {
  if (!q) return '';
  if (u === 'g') return q >= 1000 ? (Math.round(q / 100) / 10).toLocaleString('es-ES') + ' kg' : Math.round(q / 10) * 10 + ' g';
  if (u === 'ml') return q >= 1000 ? (Math.round(q / 100) / 10).toLocaleString('es-ES') + ' l' : Math.round(q / 10) * 10 + ' ml';
  if (u === 'ud') { const n = Math.ceil(q); return n + (n === 1 ? ' ud' : ' uds') }
  return (Math.round(q * 10) / 10).toLocaleString('es-ES') + ' ' + u;
}
async function guardar(promise, ok) {
  const { error } = await promise;
  if (error) { console.error(error); toast('No se pudo guardar. Prueba otra vez.'); return false }
  if (ok) toast(ok);
  return true;
}

/* ---------- datos ---------- */
async function cargar(tabla) {
  if (tabla === 'personas') { const { data } = await sb.from('personas').select('*').order('orden'); S.personas = data || [] }
  if (tabla === 'recetas') { const { data } = await sb.from('recetas').select('*').order('nombre'); S.recetas = data || [] }
  if (tabla === 'pendientes') { const { data } = await sb.from('pendientes').select('*').order('creado'); S.pendientes = data || [] }
  if (tabla === 'menus') { const { data } = await sb.from('menus').select('*').eq('semana', wid()).maybeSingle(); S.menu = data }
  if (tabla === 'compras') { const { data } = await sb.from('compras').select('*').eq('semana', wid()).maybeSingle(); S.compra = data }
  if (tabla === 'salud' && S.admin) { const { data } = await sb.from('salud').select('*').order('fecha', { ascending: false }).limit(120); S.salud = data || [] }
}
async function cargarTodo() {
  await Promise.all(['personas', 'recetas', 'pendientes', 'menus', 'compras', 'salud'].map(cargar));
  S.loaded = true; render();
}
async function cambiarSemana(n) { S.week = addD(S.week, n); S.menu = null; S.compra = null; render(); await Promise.all([cargar('menus'), cargar('compras')]); render() }

/* ---------- menú ---------- */
function generar(prevIds) {
  const used = new Set(), cnt = {}, dias = []; let ocas = 0;
  for (let d = 0; d < 7; d++) {
    const day = {};
    for (const m of ['comida', 'cena']) {
      let c = S.recetas.filter(r => (r.momento || []).includes(m) && !used.has(r.id) && !(r.ocasional && ocas >= 1) && (cnt[r.categoria] || 0) < (QUOTA[r.categoria]?.[1] ?? 2));
      if (!c.length) c = S.recetas.filter(r => (r.momento || []).includes(m));
      if (!c.length) { day[m] = null; continue }
      const yest = d ? R(dias[d - 1][m]) : null, other = m === 'cena' ? R(day.comida) : null;
      const sc = r => { let s = Math.random(); const q = QUOTA[r.categoria]; if (q && (cnt[r.categoria] || 0) < q[0]) s += 3; if (prevIds.has(r.id)) s -= 2; if (yest && yest.categoria === r.categoria) s -= 1.5; if (other && other.categoria === r.categoria) s -= 2; if (r.ocasional) s -= .5; return s };
      const pick = c.map(r => [sc(r), r]).sort((a, b) => b[0] - a[0])[0][1];
      day[m] = pick.id; used.add(pick.id); cnt[pick.categoria] = (cnt[pick.categoria] || 0) + 1; if (pick.ocasional) ocas++;
    }
    dias.push(day);
  }
  return dias;
}
async function nuevoMenu() {
  if (!S.recetas.length) return toast('Primero hacen falta recetas');
  const prev = new Set();
  const { data } = await sb.from('menus').select('dias').eq('semana', ymd(addD(S.week, -7))).maybeSingle();
  if (data) (data.dias || []).forEach(x => { prev.add(x.comida); prev.add(x.cena) });
  const dias = generar(prev);
  if (await guardar(sb.from('menus').upsert({ semana: wid(), dias, actualizado: new Date().toISOString() }), 'Menú nuevo listo')) { await cargar('menus'); render() }
}
function txtMenu() { return 'Menú semana del ' + fmtD(S.week) + '\n\n' + S.menu.dias.map((d, i) => `*${DIAS[i]}*\nComida: ${R(d.comida)?.nombre || '-'}\nCena: ${R(d.cena)?.nombre || '-'}`).join('\n\n') }
/* ---------- compra ---------- */
function calcCompra() {
  const map = new Map(), PP = activos();
  for (const d of S.menu.dias) for (const m of ['comida', 'cena']) {
    const r = R(d[m]); if (!r) continue;
    for (const g of r.ingredientes || []) {
      const k = g.n.toLowerCase() + '|' + (g.u || '');
      const cur = map.get(k) || { k, n: g.n, u: g.u || '', sec: g.sec || 'Despensa', q: 0, ok: false };
      if (+g.g > 0 && g.u !== 'cda' && g.u !== 'diente') cur.q += PP.reduce((s, p) => s + (+g.g) * factor(p, g.grupo), 0); else cur.sec = 'Revisar en casa';
      map.set(k, cur);
    }
  }
  return [...map.values()].sort((a, b) => SECS.indexOf(a.sec) - SECS.indexOf(b.sec) || a.n.localeCompare(b.n, 'es'));
}
async function genCompra() {
  if (!S.menu) return toast('Primero crea el menú');
  if (await guardar(sb.from('compras').upsert({ semana: wid(), items: calcCompra(), actualizado: new Date().toISOString() }), 'Lista generada')) { await cargar('compras'); render() }
}
function txtCompra() { const it = S.compra.items.filter(x => !x.ok); let out = 'Lista de la compra · semana del ' + fmtD(S.week) + '\n', sec = ''; for (const x of it) { if (x.sec !== sec) { sec = x.sec; out += '\n*' + sec + '*\n' } out += '- ' + x.n + (x.q ? ' (' + fmtQ(x.q, x.u) + ')' : '') + '\n' } return out }
function waLink(txt) { return 'https://wa.me/?text=' + encodeURIComponent(txt) }
const ICON = {
  cambiar: '<svg class="i" viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zm0 16.3a7.3 7.3 0 0 1-3.7-1l-.3-.2-2.7.7.7-2.6-.2-.3A7.3 7.3 0 1 1 12 19.3zm4-5.4c-.2-.1-1.3-.6-1.5-.7s-.3-.1-.5.1l-.7.9c-.1.1-.3.2-.5.1a6 6 0 0 1-3-2.6c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4a.8.8 0 0 0-.6.3 2.4 2.4 0 0 0-.8 1.8 4.3 4.3 0 0 0 .9 2.2 9.5 9.5 0 0 0 3.7 3.2c1.4.6 1.9.6 2.6.5a2.2 2.2 0 0 0 1.5-1c.2-.5.2-.9.1-1z"/></svg>',
  olla: '<svg class="i" viewBox="0 0 24 24"><path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 10h20M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2"/></svg>',
  libro: '<svg class="i" viewBox="0 0 24 24"><path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z"/><path d="M10 8h5M10 11h5"/></svg>',
  mas: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  copiar: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  cerrar: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
function plato(dentro, size) {
  return `<div class="lebrillo"${size ? ` style="width:${size}"` : ''}><svg viewBox="0 0 200 200" aria-hidden="true">
  <circle cx="100" cy="103" r="96" fill="var(--linea)"/>
  <circle cx="100" cy="100" r="96" fill="var(--plato)"/>
  <circle cx="100" cy="100" r="88" fill="none" stroke="var(--verde)" stroke-width="5"/>
  <circle cx="100" cy="100" r="80" fill="none" stroke="var(--cobalto)" stroke-width="1.2"/>
  <g fill="var(--verde)">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="rotate(${a} 100 100)" d="M100 15c4 3 4 8 0 11-4-3-4-8 0-11z"/>`).join('')}</g>
  <g fill="var(--granada)"><circle cx="100" cy="174" r="5"/><path d="M97 167l1-3 2 2 2-2 1 3z"/></g>
  </svg><div class="dentro">${dentro}</div></div>`;
}
function avisos(r, soloActivos) {
  return Object.entries(r.variantes || {}).filter(([pid]) => !soloActivos || P(pid)?.activo !== false)
    .map(([pid, t]) => `<p class="aviso"><b>${esc(P(pid)?.nombre || pid)}:</b> ${esc(t)}</p>`).join('');
}

/* ---------- hoy ---------- */
function vHoy() {
  const hoy = new Date(), i = (hoy.getDay() + 6) % 7;
  const cab = plato(`<div class="dia">${DIAS[i]}</div><div class="fecha">${esc(hoy.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }))}</div>`);
  if (ymd(mon(hoy)) !== wid()) return cab + `<div class="vacio"><h3>Estás viendo otra semana</h3><div class="acts"><button class="btn p" id="irhoy">Volver a hoy</button></div></div>`;
  if (!S.menu) return cab + `<div class="vacio"><h3>Aún no hay menú esta semana</h3><p>Créalo en la pestaña Semana.</p></div>`;
  const d = S.menu.dias[i] || {};
  const tarjeta = (m, id) => {
    const r = R(id), cls = m === 'Cena' ? ' cena' : '';
    if (!r) return `<section class="comida-hoy${cls}"><p class="momento">${m}</p><h3>Sin plato</h3></section>`;
    return `<section class="comida-hoy${cls}"><p class="momento">${m}${r.tiempo ? ' · ' + esc(r.tiempo) + ' min' : ''}</p><h3>${esc(r.nombre)}</h3>${avisos(r, true)}
    <div class="acts"><button class="btn p" data-r="${esc(r.id)}" data-modo="trad">${ICON.libro}Receta</button><button class="btn v" data-r="${esc(r.id)}" data-modo="tm">${ICON.olla}Thermomix</button></div></section>`;
  };
  return cab + tarjeta('Comida', d.comida) + tarjeta('Cena', d.cena);
}

/* ---------- semana ---------- */
function vMenu() {
  if (!S.menu) return `<div class="vacio"><h3>Esta semana no tiene menú</h3><p>Lo preparo con vuestras recetas, respetando legumbres, pescado y lo que cada uno no puede comer.</p><div class="acts"><button class="btn p" id="gen">Crear el menú</button></div></div>`;
  const hoy = ymd(new Date());
  return `<div class="acts"><a class="btn v" target="_blank" rel="noopener" href="${waLink(txtMenu())}">${ICON.wa}Enviar por WhatsApp</a><button class="btn" id="gen">Rehacer menú</button></div><div class="dias">` +
    S.menu.dias.map((d, i) => {
      const f = addD(S.week, i), esHoy = ymd(f) === hoy;
      return `<section class="dia-m${esHoy ? ' hoy' : ''}"><header><h3>${DIAS[i]}</h3><span class="note">${esHoy ? '<b>Hoy</b> · ' : ''}${fmtD(f)}</span></header>` +
        ['comida', 'cena'].map(m => {
          const r = R(d[m]);
          return `<div class="plato"><span class="m">${m === 'comida' ? 'Comida' : 'Cena'}</span><span>${r ? `<a data-r="${esc(r.id)}">${esc(r.nombre)}</a><br><span class="tag ${esc(r.categoria)}">${esc(CATS[r.categoria] || r.categoria)}</span>` : '<span class="note">Sin plato</span>'}</span><button class="icon cambiar" data-sw="${i}|${m}" aria-label="Cambiar ${m} del ${DIAS[i]}">${ICON.cambiar}</button></div>`;
        }).join('') + `</section>`;
    }).join('') + `</div>`;
}
function elegir(i, m) {
  const list = S.recetas.filter(r => (r.momento || []).includes(m));
  openS(`<h2>${DIAS[i]}</h2><p class="sub">Elige la ${m}.</p><input type="search" id="q" placeholder="Buscar plato"><div id="lst" class="lista" style="margin-top:12px"></div>`);
  const draw = () => { const q = $('#q').value.toLowerCase(); $('#lst').innerHTML = list.filter(r => r.nombre.toLowerCase().includes(q)).map(r => `<button class="fila-r" data-pick="${esc(r.id)}"><span class="n">${esc(r.nombre)}</span><span class="tag ${esc(r.categoria)}">${esc(CATS[r.categoria] || '')}</span></button>`).join('') || '<p class="note" style="padding:14px 0">No hay platos para este momento.</p>' };
  draw(); $('#q').oninput = draw;
  $('#lst').onclick = async e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const dias = S.menu.dias.map(x => ({ ...x })); dias[i][m] = b.dataset.pick; closeS();
    if (await guardar(sb.from('menus').update({ dias, actualizado: new Date().toISOString() }).eq('semana', wid()), 'Plato cambiado')) { await cargar('menus'); render() }
  };
}

/* ---------- compra ---------- */
function vCompra() {
  if (!S.compra || !(S.compra.items || []).length) return `<div class="vacio"><h3>No hay lista todavía</h3><p>${S.menu ? 'La calculo con el menú de la semana y la ración de cada persona.' : 'Primero hay que crear el menú de la semana.'}</p>${S.menu ? '<div class="acts"><button class="btn p" id="gc">Hacer la lista</button></div>' : ''}</div>`;
  const it = S.compra.items.map((x, i) => ({ ...x, i })), hechos = it.filter(x => x.ok), falta = it.filter(x => !x.ok);
  const fila = x => `<label class="item${x.ok ? ' ok' : ''}"><input type="checkbox" data-ck="${x.i}"${x.ok ? ' checked' : ''}><span class="n">${esc(x.n)}</span><span class="q">${esc(fmtQ(x.q, x.u))}</span></label>`;
  let sec = '', h = '';
  falta.forEach(x => { if (x.sec !== sec) { if (sec) h += '</div>'; sec = x.sec; h += `<div class="sec"><span>${esc(sec)}</span></div><div class="lista">` } h += fila(x) });
  if (sec) h += '</div>';
  const pct = Math.round(hechos.length / it.length * 100);
  return `<div class="progreso"><strong>${falta.length ? `Faltan ${falta.length} de ${it.length}` : '¡Compra completa!'}</strong><p class="note">Para ${activos().length} personas · cantidades en crudo</p><div class="barra"><i style="width:${pct}%"></i></div></div>
  <div class="acts"><a class="btn v" target="_blank" rel="noopener" href="${waLink(txtCompra())}">${ICON.wa}Enviar por WhatsApp</a><button class="btn" id="cp">${ICON.copiar}Copiar</button></div>
  ${h}
  <form class="anadir" id="addit"><input type="text" id="nit" placeholder="Añadir algo más"><button class="btn p" aria-label="Añadir">${ICON.mas}</button></form>
  ${hechos.length ? `<details class="hechos"><summary>Ya en el carro (${hechos.length})</summary><div class="lista">${hechos.map(fila).join('')}</div></details>` : ''}
  <div class="acts" style="margin-top:18px"><button class="btn s" id="gc">Recalcular desde el menú</button></div>`;
}
async function guardarItems(items) { if (await guardar(sb.from('compras').update({ items, actualizado: new Date().toISOString() }).eq('semana', wid()))) { S.compra = { ...S.compra, items }; render() } }

/* ---------- recetas ---------- */
let modo = 'trad', filtro = '', busca = '';
function evita(p, r) { const ws = (p.evita || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean); return ws.find(w => (r.ingredientes || []).some(g => g.n.toLowerCase().includes(w)) || r.nombre.toLowerCase().includes(w)) || '' }
function verReceta(id) {
  const r = R(id); if (!r) return; const PP = activos();
  const main = (r.ingredientes || []).filter(g => (g.grupo === 'proteina' || g.grupo === 'hidrato') && +g.g > 0 && g.u === 'g');
  const draw = () => {
    const steps = (modo === 'tm' ? r.thermomix : r.tradicional) || [];
    openS(`<span class="tag ${esc(r.categoria)}">${esc(CATS[r.categoria] || '')}</span><h2 style="margin-top:8px">${esc(r.nombre)}</h2><p class="sub" style="margin:6px 0 0">${r.tiempo ? esc(r.tiempo) + ' minutos' : ''}${r.ocasional ? ' · plato de vez en cuando' : ''}</p>
    ${r.salud ? `<p class="aviso salud"><b>Consejo:</b> ${esc(r.salud)}</p>` : ''}${avisos(r, false)}
    <div class="seg"><button data-m="trad" aria-pressed="${modo === 'trad'}">Tradicional</button><button data-m="tm" aria-pressed="${modo === 'tm'}">Thermomix</button></div>
    ${steps.length ? `<button class="btn g ancho" id="cocinar">${ICON.olla}Empezar a cocinar paso a paso</button><ol class="pasos" style="margin-top:8px">${steps.map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol>` : '<p class="note">Sin pasos para este modo.</p>'}
    ${modo === 'tm' ? '<p class="note" style="margin-top:8px">Pensado para TM5 y TM6. Ajusta el tiempo si tu modelo es otro.</p>' : ''}
    <h3 style="margin:24px 0 6px">Ingredientes para ${PP.length || 1}</h3><table><tbody>${(r.ingredientes || []).map(g => `<tr><td>${esc(g.n)}</td><td class="n">${+g.g > 0 ? esc(['g', 'ml', 'ud'].includes(g.u) ? fmtQ(+g.g * PP.reduce((s, p) => s + factor(p, g.grupo), 0) || +g.g, g.u) : (Math.round(+g.g * (PP.length || 1) * 10) / 10) + ' ' + g.u) : 'al gusto'}</td></tr>`).join('')}</tbody></table>
    ${PP.length && main.length ? `<h3 style="margin:24px 0 6px">En el plato de cada uno</h3><div class="scroll"><table><thead><tr><th></th>${main.map(g => `<th>${esc(g.n)}</th>`).join('')}</tr></thead><tbody>${PP.map(p => `<tr><td>${esc(p.nombre)}${evita(p, r) ? ` <span class="tag carne">no le gusta</span>` : ''}</td>${main.map(g => `<td class="n">${esc(fmtQ(+g.g * factor(p, g.grupo), 'g'))}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:6px">Pesos en crudo. La verdura, sin límite.</p>` : ''}
    <div class="acts" style="margin-top:20px"><button class="btn" data-close>Cerrar</button>${S.admin ? '<button class="btn s" id="del" style="margin-left:auto">Borrar receta</button>' : ''}</div>`);
    $('#panel').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { modo = b.dataset.m; draw() });
    const c = $('#cocinar'); if (c) c.onclick = () => { closeS(); cocinar(r, steps) };
    const del = $('#del');
    if (del) del.onclick = async () => { if (!del.dataset.c) { del.dataset.c = 1; del.textContent = 'Pulsa otra vez para borrar'; return } closeS(); if (await guardar(sb.from('recetas').delete().eq('id', r.id), 'Receta borrada')) { await cargar('recetas'); render() } };
  };
  draw();
}

/* modo cocina: un paso cada vez, letra grande y pantalla siempre encendida */
let lock = null;
async function cocinar(r, steps) {
  let n = 0; const box = $('#cocina');
  try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen') } catch (_) { lock = null }
  const draw = () => {
    box.innerHTML = `<div class="top"><h3>${esc(r.nombre)}</h3><button class="icon" id="salirc" style="width:48px;height:48px" aria-label="Salir del modo cocina">${ICON.cerrar}</button></div><div class="barra"><i style="width:${(n + 1) / steps.length * 100}%"></i></div>
    <div class="paso"><p class="num">Paso ${n + 1} de ${steps.length}${modo === 'tm' ? ' · Thermomix' : ''}</p><p class="texto">${esc(steps[n])}</p></div>
    <div class="nav"><button class="btn" id="ant"${n ? '' : ' disabled style="opacity:.4"'}>Anterior</button><button class="btn p" id="sig">${n < steps.length - 1 ? 'Siguiente' : 'Terminado'}</button></div>`;
    $('#ant').onclick = () => { if (n) { n--; draw() } };
    $('#sig').onclick = () => { if (n < steps.length - 1) { n++; draw() } else salir() };
    $('#salirc').onclick = salir;
  };
  const salir = () => { box.hidden = true; box.innerHTML = ''; try { lock && lock.release() } catch (_) { } lock = null };
  box.hidden = false; draw();
}

function vRecetas() {
  const q = busca.toLowerCase();
  const lista = S.recetas.filter(r => (!filtro || r.categoria === filtro) && (!q || r.nombre.toLowerCase().includes(q)));
  const pend = S.pendientes.length ? `<div class="pend"><h3>Platos pedidos</h3><p class="note">Claude los convierte en receta completa en la próxima revisión.</p>${S.pendientes.map(p => `<p style="margin-top:6px;font-weight:600">${esc(p.nombre)}${p.quien ? ` <span class="note">· ${esc(p.quien)}</span>` : ''}</p>`).join('')}</div>` : '';
  const cats = Object.keys(CATS).filter(c => S.recetas.some(r => r.categoria === c));
  return `<div class="acts"><button class="btn p" id="nr">${ICON.mas}Pedir una comida nueva</button></div>${pend}
  <input type="search" id="busca" placeholder="Buscar entre ${S.recetas.length} recetas" value="${esc(busca)}">
  <div class="filtros" style="margin-top:10px"><button data-f="" aria-pressed="${!filtro}">Todas</button>${cats.map(c => `<button data-f="${c}" aria-pressed="${filtro === c}">${CATS[c]}</button>`).join('')}</div>
  <div class="lista" id="lrec">${lista.map(r => `<button class="fila-r" data-r="${esc(r.id)}"><span><span class="n">${esc(r.nombre)}</span><br><span class="tag ${esc(r.categoria)}">${esc(CATS[r.categoria] || '')}</span></span><span class="q">${esc((r.momento || []).join(' y '))}</span></button>`).join('') || '<p class="note" style="padding:14px 0">No hay recetas con ese filtro.</p>'}</div>`;
}
function nuevaReceta() {
  openS(`<h2>Pedir una comida nueva</h2><p class="sub" style="margin-top:6px">Escribe el plato y cómo lo hacéis en casa. Claude prepara la receta tradicional, la de Thermomix y la ración de cada uno.</p>
  <label>Nombre del plato<input type="text" id="rn" placeholder="Ej.: habas con jamón"></label><label style="margin-top:12px">Cómo lo hacéis en casa (opcional)<textarea id="rd" placeholder="Ingredientes, trucos…"></textarea></label>
  <div style="display:flex;gap:18px;margin-top:8px"><label class="check"><input type="checkbox" id="mc" checked>Para comer</label><label class="check"><input type="checkbox" id="mx">Para cenar</label></div>
  <div class="acts" style="margin-top:14px"><button class="btn p" id="go">Enviar</button><button class="btn" data-close>Cancelar</button></div>`);
  $('#go').onclick = async () => {
    const nombre = $('#rn').value.trim(); if (!nombre) return toast('Escribe el nombre del plato');
    const momento = [$('#mc').checked && 'comida', $('#mx').checked && 'cena'].filter(Boolean);
    if (await guardar(sb.from('pendientes').insert({ nombre, notas: $('#rd').value.trim(), momento: momento.length ? momento : ['comida'], quien: S.miembroNombre || null }), 'Enviado. Claude la prepara pronto.')) { closeS(); await cargar('pendientes'); render() }
  };
}

/* ---------- casa ---------- */
function vCasa() {
  return `<h2 class="titulo">Quién come en casa</h2><p class="sub">La ración de hidrato (pan, arroz, pasta, patata, legumbre) y de proteína se multiplica por el factor de cada uno. 1 es una ración normal.</p>` +
    S.personas.map(p => `<form class="persona" data-p="${esc(p.id)}"><h3><span class="ini">${esc((p.nombre || '?').slice(0, 1))}</span>${esc(p.nombre)}</h3><div class="grid">
  <label>Nombre<input type="text" name="nombre" value="${esc(p.nombre)}"></label><label>Peso (kg)<input type="number" step="0.1" name="peso" value="${esc(p.peso ?? '')}"></label>
  <label>Factor hidrato<input type="number" step="0.05" name="fh" value="${esc(p.fh ?? 1)}"></label><label>Factor proteína<input type="number" step="0.05" name="fp" value="${esc(p.fp ?? 1)}"></label></div>
  <label style="margin-top:10px">No le gusta (separado por comas)<input type="text" name="evita" value="${esc(p.evita || '')}"></label>
  <label style="margin-top:10px">Salud y notas<input type="text" name="patologias" value="${esc(p.patologias || '')}"></label>
  <div style="display:flex;align-items:center;gap:10px;margin-top:8px"><label class="check" style="flex:1"><input type="checkbox" name="activo"${p.activo !== false ? ' checked' : ''}>Come en casa esta semana</label><button class="btn p s">Guardar</button></div></form>`).join('') +
    (S.admin ? `<div class="bloque"><h3>Quién puede entrar</h3><p class="note" style="margin-top:4px">Su cuenta de Google. Además hay que añadirla en Google Cloud: pídeselo a Claude.</p><div id="miembros" style="margin-top:10px"></div><form id="addm"><div class="grid"><input type="text" id="mn" placeholder="Nombre"><input type="text" id="me" placeholder="correo@gmail.com"></div><button class="btn p s" style="margin-top:10px">Añadir</button></form></div>` : '') +
    `<div class="acts"><button class="btn s" id="salir">Cerrar sesión</button></div>`;
}
async function pintarMiembros() {
  const box = $('#miembros'); if (!box) return;
  const { data } = await sb.from('miembros').select('*').order('creado');
  box.innerHTML = (data || []).map(m => `<p style="margin:4px 0"><b>${esc(m.nombre)}</b> <span class="note">${esc(m.email)}${m.rol === 'admin' ? ' · administra' : ''}</span></p>`).join('');
}

/* ---------- salud ---------- */
function vSalud() {
  if (!S.admin) return '<div class="vacio">Esta sección es privada.</div>';
  const hoy = ymd(new Date()), d = S.salud.find(x => x.fecha === hoy) || {}, h = d.habitos || {};
  const last = [...Array(14)].map((_, i) => ymd(addD(new Date(), i - 13)));
  const pct = id => { const x = S.salud.find(s => s.fecha === id); if (!x) return null; return HAB.filter(k => (x.habitos || {})[k[0]]).length / 6 };
  const hechos = HAB.filter(k => h[k[0]]).length;
  return `<h2 class="titulo">Tu día</h2><p class="sub">${hechos} de 6 hábitos hoy. ${d.fuente && d.fuente !== 'manual' ? 'Pasos, sueño y pulso llegan solos del reloj.' : 'Pasos, sueño y pulso llegarán solos cuando conectemos el reloj.'}</p>
  <form id="fs"><div class="habitos">${HAB.map(k => `<label class="hab"><input type="checkbox" name="${k[0]}"${h[k[0]] ? ' checked' : ''}>${k[1]}</label>`).join('')}</div>
  <div class="bloque"><div class="grid"><label>Pasos<input type="number" name="pasos" value="${esc(d.pasos ?? '')}"></label><label>Sueño (h)<input type="number" step="0.1" name="sueno" value="${esc(d.sueno ?? '')}"></label><label>Pulso en reposo<input type="number" name="fc" value="${esc(d.fc ?? '')}"></label><label>Peso (kg)<input type="number" step="0.1" name="peso" value="${esc(d.peso ?? '')}"></label><label>Cintura (cm)<input type="number" step="0.5" name="cintura" value="${esc(d.cintura ?? '')}"></label></div>
  <label style="margin-top:10px">Qué te sentó mal (opcional)<input type="text" name="notas" value="${esc(d.notas || '')}"></label>
  <button class="btn p ancho" style="margin-top:14px">Guardar el día</button></div></form>
  <h3 style="margin:22px 0 4px">Últimas dos semanas</h3><p class="note">Cada punto es un día: cuanto más verde, más hábitos cumplidos.</p><div class="puntos">${last.map(id => { const v = pct(id); return `<span title="${id}" style="background:${v === null ? 'var(--linea)' : `color-mix(in srgb,var(--verde) ${Math.round(15 + v * 85)}%,var(--plato))`}"></span>` }).join('')}</div>
  <h3 style="margin:22px 0 4px">Peso</h3><div class="fig" id="fw"><svg id="sw"></svg></div>`;
}
function drawPeso() {
  const s = $('#sw'); if (!s) return;
  const pts = S.salud.filter(x => +x.peso > 0).sort((a, b) => a.fecha < b.fecha ? -1 : 1); const W = s.clientWidth, H = s.clientHeight;
  if (pts.length < 2) { s.innerHTML = `<text x="8" y="26" fill="currentColor" font-size="15" opacity=".6">Apunta tu peso dos días o más para ver la línea.</text>`; return }
  const v = pts.map(p => +p.peso), lo = Math.floor(Math.min(...v) - 1), hi = Math.ceil(Math.max(...v) + 1), x = i => 34 + i * (W - 50) / (pts.length - 1), y = k => 10 + (hi - k) * (H - 34) / (hi - lo);
  s.innerHTML = `<g fill="currentColor" font-size="12" opacity=".55"><text x="0" y="${y(hi) + 4}">${hi}</text><text x="0" y="${y(lo) + 4}">${lo}</text><text x="34" y="${H - 2}">${esc(pts[0].fecha.slice(8))}/${esc(pts[0].fecha.slice(5, 7))}</text><text x="${W - 16}" y="${H - 2}" text-anchor="end">${esc(pts.at(-1).fecha.slice(8))}/${esc(pts.at(-1).fecha.slice(5, 7))}</text></g><polyline fill="none" stroke="var(--verde)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p, i) => x(i) + ',' + y(+p.peso)).join(' ')}"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(+p.peso)}" r="4" fill="var(--verde)"/>`).join('')}<text x="${x(pts.length - 1) - 6}" y="${y(+pts.at(-1).peso) - 10}" text-anchor="end" font-size="15" font-weight="700" fill="var(--verde)">${esc(pts.at(-1).peso)} kg</text>`;
}
const roW = new ResizeObserver(drawPeso);

/* ---------- acceso ---------- */
function vLogin() {
  return `<div class="entrar">${plato('<div class="dia" style="font-size:28px">Cocina<br>de casa</div>', 'min(240px,64vw)')}<h2>Hola</h2><p class="sub">El menú de la semana, las recetas y la lista de la compra de casa.</p><button class="btn p ancho" id="google" type="button"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="#fff" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#fff" opacity=".85" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fff" opacity=".7" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#fff" opacity=".55" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z"/></svg>Entrar con Google</button><p class="note" style="margin-top:12px">Solo pueden entrar las cuentas que Alejandro ha autorizado.</p></div>`;
}
function vNoMiembro() { return `<div class="entrar"><h2>Falta un paso</h2><p class="sub">Has entrado como <b>${esc(S.user?.email)}</b>, pero esta cuenta aún no está autorizada. Pídele a Alejandro que la añada.</p><button class="btn" id="salir">Usar otra cuenta</button></div>` }

/* ---------- render ---------- */
function render() {
  $('#wk').textContent = 'Semana del ' + fmtD(S.week) + ' al ' + fmtD(addD(S.week, 6));
  const dentro = S.user && S.miembro;
  $('#tabs').hidden = !dentro; $('#weekbar').hidden = !(dentro && (S.tab === 'menu' || S.tab === 'compra'));
  $('#tab-salud').hidden = !S.admin;
  $('#titulo').textContent = dentro ? { hoy: 'Hoy en casa', menu: 'Menú de la semana', compra: 'Lista de la compra', recetas: 'Recetas', casa: 'Casa', salud: 'Salud' }[S.tab] : 'Cocina de casa';
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.t === S.tab ? 'page' : 'false'));
  if (!S.user) { $('#view').innerHTML = vLogin(); return }
  if (!S.loaded) { $('#view').innerHTML = '<p class="note">Cargando…</p>'; return }
  if (!S.miembro) { $('#view').innerHTML = vNoMiembro(); return }
  $('#view').innerHTML = { hoy: vHoy, menu: vMenu, compra: vCompra, recetas: vRecetas, casa: vCasa, salud: vSalud }[S.tab]();
  if (S.tab === 'salud' && $('#fw')) { roW.disconnect(); roW.observe($('#fw')) }
  if (S.tab === 'casa') pintarMiembros();
}
function openS(h) { $('#panel').innerHTML = h; $('#sheet').hidden = false; $('#panel').scrollTop = 0 }
function closeS() { $('#sheet').hidden = true }
$('#sheet').onclick = e => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeS() };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeS() });
$('#tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.tab = b.dataset.t; history.replaceState(null, '', '#' + S.tab); render(); window.scrollTo(0, 0) };
$('#prev').onclick = () => cambiarSemana(-7); $('#next').onclick = () => cambiarSemana(7);

$('#view').addEventListener('click', async e => {
  const t = e.target.closest('button,a') || e.target;
  const r = t.closest && t.closest('[data-r]'); if (r) { modo = r.dataset.modo || 'trad'; return verReceta(r.dataset.r) }
  const sw = t.closest && t.closest('[data-sw]'); if (sw) { const [i, m] = sw.dataset.sw.split('|'); return elegir(+i, m) }
  if (t.dataset && t.dataset.f !== undefined) { filtro = t.dataset.f; render(); return }
  if (t.id === 'gen') { if (S.menu && !t.dataset.c) { t.dataset.c = 1; t.textContent = 'Pulsa otra vez: cambia toda la semana'; return } return nuevoMenu() }
  if (t.id === 'gc') { if (S.compra && S.compra.items?.some(x => x.ok) && !t.dataset.c) { t.dataset.c = 1; t.textContent = 'Pulsa otra vez: se borran las marcas'; return } return genCompra() }
  if (t.id === 'cp') { try { await navigator.clipboard.writeText(txtCompra()); toast('Lista copiada') } catch (_) { toast('No se pudo copiar') } }
  if (t.id === 'nr') return nuevaReceta();
  if (t.id === 'irhoy') { S.week = mon(new Date()); await Promise.all([cargar('menus'), cargar('compras')]); render() }
  if (t.id === 'salir') { await sb.auth.signOut(); location.reload() }
  if (t.id === 'google') { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) toast('No se pudo abrir Google. Prueba otra vez.') }
});
$('#view').addEventListener('input', e => {
  if (e.target.id === 'busca') { busca = e.target.value; const pos = e.target.selectionStart; render(); const b = $('#busca'); b.focus(); b.setSelectionRange(pos, pos) }
});
$('#view').addEventListener('change', async e => {
  const c = e.target.closest('[data-ck]'); if (!c) return;
  const items = S.compra.items.map(x => ({ ...x })); items[+c.dataset.ck].ok = c.checked; guardarItems(items);
});
$('#view').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'addit') { const n = $('#nit').value.trim(); if (!n) return; guardarItems([...S.compra.items.map(x => ({ ...x })), { k: 'extra|' + Date.now(), n, u: '', q: 0, sec: 'Revisar en casa', ok: false }]); return }
  if (f.id === 'addm') {
    const nombre = $('#mn').value.trim(), email = $('#me').value.trim().toLowerCase(); if (!nombre || !email.includes('@')) return toast('Escribe nombre y correo');
    if (await guardar(sb.from('miembros').insert({ nombre, email, rol: 'familia' }), 'Añadido')) render(); return;
  }
  if (f.dataset.p) {
    const fd = new FormData(f), p = P(f.dataset.p);
    const body = { nombre: fd.get('nombre') || p.nombre, peso: fd.get('peso') ? +fd.get('peso') : null, fh: +fd.get('fh') || 1, fp: +fd.get('fp') || 1, evita: fd.get('evita') || '', patologias: fd.get('patologias') || '', activo: fd.get('activo') === 'on', actualizado: new Date().toISOString() };
    if (await guardar(sb.from('personas').update(body).eq('id', p.id), 'Guardado')) { await cargar('personas'); render() } return;
  }
  if (f.id === 'fs') {
    const fd = new FormData(f), fecha = ymd(new Date()), prev = S.salud.find(x => x.fecha === fecha) || {};
    const habitos = {}; HAB.forEach(k => habitos[k[0]] = fd.get(k[0]) === 'on');
    const b = { fecha, habitos, notas: fd.get('notas') || '', actualizado: new Date().toISOString(), fuente: prev.fuente || 'manual' };
    ['pasos', 'sueno', 'fc', 'peso', 'cintura'].forEach(k => { const v = fd.get(k); b[k] = v === '' ? null : +v });
    if (await guardar(sb.from('salud').upsert(b), 'Día guardado')) { await cargar('salud'); render() }
  }
});
document.addEventListener('visibilitychange', async () => { if (lock && document.visibilityState === 'visible' && !$('#cocina').hidden) { try { lock = await navigator.wakeLock.request('screen') } catch (_) { } } });

/* ---------- arranque ---------- */
const h = location.hash.slice(1); if (['hoy', 'menu', 'compra', 'recetas', 'casa', 'salud'].includes(h)) S.tab = h;
async function entrar(session) {
  S.user = session?.user || null;
  if (!S.user) { S.loaded = false; render(); return }
  render();
  const [{ data: soy }, { data: m }] = await Promise.all([sb.rpc('soy_admin'), sb.from('miembros').select('nombre,email')]);
  S.admin = !!soy;
  const yo = (m || []).find(x => x.email.toLowerCase() === S.user.email.toLowerCase());
  S.miembro = !!yo; S.miembroNombre = yo?.nombre;
  if (!S.miembro) { S.loaded = true; render(); return }
  await cargarTodo();
  sb.channel('casa')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'compras' }, async () => { await cargar('compras'); if (S.tab === 'compra') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, async () => { await cargar('menus'); if (S.tab === 'menu' || S.tab === 'hoy') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'recetas' }, async () => { await cargar('recetas'); render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'personas' }, async () => { await cargar('personas'); if (S.tab !== 'casa') render() })
    .subscribe();
}
let ultimo;
sb.auth.onAuthStateChange((ev, session) => {
  const id = session?.user?.id || null;
  if (id === ultimo && ev !== 'SIGNED_OUT') return;
  ultimo = id; setTimeout(() => entrar(session), 0);
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
