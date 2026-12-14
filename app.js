'use strict';
{
const sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const CATS = { legumbre: 'Legumbre', pescado: 'Pescado', carne: 'Carne', huevo: 'Huevo', verdura: 'Verdura', 'arroz-pasta': 'Arroz o pasta', sopa: 'Sopa' };
const SECS = ['Frutería', 'Carnicería', 'Pescadería', 'Charcutería', 'Lácteos y huevos', 'Panadería', 'Desayuno y merienda', 'Despensa', 'Congelados', 'Revisar en casa'];
const QUOTA = { legumbre: [2, 2], pescado: [3, 4], carne: [2, 4], 'arroz-pasta': [1, 2], huevo: [0, 2], sopa: [0, 2], verdura: [0, 3] };

function mon(d) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d }
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
function addD(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const fmtD = d => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const hoyD = new Date();
const S = { user: null, admin: false, miembro: false, personas: [], recetas: [], pendientes: [], menu: null, compra: null, salud: [], basicos: [], tiendas: {}, despensa: {}, consumos: [], supers: ['Lidl', 'Mercadona'], productosPack: {}, ausencias: [], fotos: {}, sueno: [], metas: null, consejo: null, sdia: 'hoy', alimentos: {}, productosNutri: {}, menusPas: [], vt: 'todo', vista: 'lista', tab: 'hoy', week: mon(addD(hoyD, hoyD.getDay() === 6 || hoyD.getDay() === 0 ? 2 : 0)), loaded: false };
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
  const n = ['brick', 'garrafa', 'paquete', 'bote', 'barra', 'docena'].includes(u) && q >= 1 ? Math.round(q) : Math.round(q * 10) / 10, pl = { brick: 'bricks', garrafa: 'garrafas', paquete: 'paquetes', bote: 'botes', barra: 'barras', docena: 'docenas' };
  return n.toLocaleString('es-ES') + ' ' + (n !== 1 && pl[u] ? pl[u] : u);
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
  if (tabla === 'basicos') { const { data } = await sb.from('basicos').select('*').order('n'); S.basicos = data || [] }
  if (tabla === 'despensa') { const { data } = await sb.from('despensa').select('*'); S.despensa = Object.fromEntries((data || []).map(x => [x.clave, x])) }
  if (tabla === 'consumos') { const { data } = await sb.from('consumos').select('*').gte('fecha', ymd(addD(new Date(), -7))); S.consumos = data || [] }
  if (tabla === 'ausencias') { const { data } = await sb.from('ausencias').select('*').gte('fecha', ymd(addD(new Date(), -7))); S.ausencias = data || [] }
  if (tabla === 'fotos') { const { data } = await sb.storage.from('fotos').list('', { limit: 50 }); const ns = (data || []).map(x => x.name).filter(n => n.endsWith('.jpg')); S.fotos = {}; if (ns.length) { const { data: u } = await sb.storage.from('fotos').createSignedUrls(ns, 86400); (u || []).forEach(x => { if (x.signedUrl) S.fotos[x.path] = x.signedUrl }) } }
  if (tabla === 'supers') { const { data } = await sb.from('supermercados').select('nombre').order('orden'); if (data) S.supers = data.map(x => x.nombre) }
  if (tabla === 'productos') { const { data } = await sb.from('productos').select('clave,pack_q,pack_u').not('clave', 'is', null); S.productosPack = Object.fromEntries((data || []).filter(x => x.pack_q).map(x => [x.clave, [+x.pack_q, x.pack_u]])) }
  if (tabla === 'tiendas') { const { data } = await sb.from('tiendas').select('*'); S.tiendas = Object.fromEntries((data || []).map(x => [x.clave, x.tienda])) }
  if (tabla === 'salud' && S.admin) {
    const [a, b, c, d] = await Promise.all([sb.from('salud').select('*').order('fecha', { ascending: false }).limit(200), sb.from('reloj_registros').select('inicio,fin,valor').eq('tipo', 'sleep').gte('fin', ymd(addD(new Date(), -16))), sb.from('metas').select('datos').maybeSingle(), sb.from('salud_semana').select('*').order('semana', { ascending: false }).limit(1).maybeSingle()]);
    const [e, g, h] = await Promise.all([sb.from('alimentos').select('*'), sb.from('productos').select('ean,clave,kcal,proteinas,hidratos,grasas').not('clave', 'is', null).not('kcal', 'is', null), sb.from('menus').select('semana,dias').gte('semana', ymd(addD(new Date(), -100)))]);
    S.alimentos = Object.fromEntries((e.data || []).map(x => [x.clave, { u: x.u, kcal: +x.kcal, prot: +x.prot, hc: +x.hc, grasa: +x.grasa }])); S.productosNutri = Object.fromEntries((g.data || []).map(x => [x.ean, x])); S.menusPas = h.data || [];
    S.salud = a.data || []; S.sueno = b.data || []; S.metas = c.data?.datos || {}; S.consejo = d.data && d.data.semana >= ymd(addD(new Date(), -10)) ? d.data : null;
  }
}
async function cargarTodo() {
  await Promise.all(['personas', 'recetas', 'pendientes', 'menus', 'compras', 'salud', 'basicos', 'tiendas', 'despensa', 'consumos', 'supers', 'productos', 'ausencias', 'fotos'].map(cargar));
  S.loaded = true; render();
}
async function cambiarSemana(n) { S.week = addD(S.week, n); S.menu = null; S.compra = null; render(); await Promise.all([cargar('menus'), cargar('compras')]); render() }

/* ---------- menú ---------- */
function generar(prevIds) {
  const used = new Set(), cnt = {}, dias = []; let ocas = 0;
  for (let d = 0; d < 7; d++) {
    const day = {};
    for (const m of ['comida', 'cena']) {
      let c = S.recetas.filter(r => (r.momento || []).includes(m) && !used.has(r.id) && !(r.ocasional && ocas >= 2) && (cnt[r.categoria] || 0) < (QUOTA[r.categoria]?.[1] ?? 2));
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
/* ---------- compra y despensa ---------- */
const clave = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const tiendaDe = x => S.tiendas[clave(x.n)] || '';
const MOMB = { desayuno: 'Desayuno', merienda: 'Merienda', casa: 'Casa (limpieza, despensa…)' };
function base(q, u) { q = +q || 0; u = (u || '').toLowerCase(); if (u === 'kg') return [q * 1000, 'g']; if (u === 'l') return [q * 1000, 'ml']; if (u === 'cl') return [q * 10, 'ml']; return [q, u || 'ud'] }
function parsePack(t) {
  const s = String(t || '').toLowerCase().replace(',', '.');
  let m = s.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|l|cl|ml)\b/); if (m) { const [q, u] = base(+m[2], m[3]); return [q * +m[1], u] }
  m = s.match(/(\d+(?:\.\d+)?)\s*(kg|g|l|cl|ml)\b/); if (m) return base(+m[1], m[2]);
  return null;
}
const consumoSem = k => S.basicos.filter(b => b.activo && clave(b.n) === k).reduce((s, b) => s + base(b.q, b.u)[0], 0);
function enCasa(n) {
  const k = clave(n), d = S.despensa[k]; if (!d) return null;
  const dias = (Date.now() - new Date(d.actualizado)) / 864e5;
  return { q: Math.max(0, +d.q - consumoSem(k) * dias / 7), u: d.u };
}
const noCome = (p, r) => !!evita(p, r);
function sumarReceta(map, r, f, m) {
  const PP = (f ? comen(f, m) : activos()).filter(p => !noCome(p, r));
  for (const g of r.ingredientes || []) {
    const revisar = !(+g.g > 0) || g.u === 'cda' || g.u === 'diente' || !g.u;
    const k = clave(g.n) + '|' + (revisar ? '-' : g.u);
    const cur = map.get(k) || { k, n: g.n, u: revisar ? '' : g.u, sec: revisar ? 'Revisar en casa' : (g.sec || 'Despensa'), q: 0, revisar };
    if (!revisar) cur.q += PP.reduce((s, p) => s + (+g.g) * factor(p, g.grupo), 0);
    map.set(k, cur);
  }
}
function comidaHecha(fecha, m) { const c = S.consumos.find(x => x.fecha === fecha && x.momento === m); return !c || c.hecho }
// menus: semana actual y la que se mira; calcula lo que falta comprar teniendo en cuenta lo que hay en casa
function calcCompra(menus) {
  const hoy = ymd(new Date()), ini = wid(), need = new Map(), antes = new Map();
  for (const mn of menus) (mn.dias || []).forEach((d, i) => {
    const f = ymd(addD(new Date(mn.semana + 'T12:00'), i)); if (f < hoy) return;
    for (const m of ['comida', 'cena']) {
      const r = R(d[m]); if (!r) continue;
      if (f === hoy && !comidaHecha(f, m)) continue;
      if (f >= ini && f <= ymd(addD(S.week, 6))) sumarReceta(need, r, f, m); else if (f < ini) sumarReceta(antes, r, f, m);
    }
  });
  const out = [];
  for (const x of need.values()) {
    const c = enCasa(x.n);
    if (x.revisar) { if (!c || c.q <= 0) out.push({ k: x.k, n: x.n, u: '', q: 0, sec: 'Revisar en casa', ok: false }); continue }
    const casa = c && c.u === x.u ? Math.max(0, c.q - (antes.get(x.k)?.q || 0)) : 0;
    const q = x.q - casa;
    if (q > Math.max(1, x.q * 0.05)) out.push({ k: x.k, n: x.n, u: x.u, q, nec: x.q, casa, sec: x.sec, ok: false });
  }
  const dias = Math.max(1, (addD(S.week, 7) - new Date()) / 864e5);
  for (const b of S.basicos.filter(b => b.activo)) {
    const [cq, cu] = base(b.q, b.u), c = enCasa(b.n), casa = c ? c.q : 0, falta = cq ? cq * dias / 7 - casa : (casa > 0 ? 0 : 1);
    if (falta <= 0.05 * cq) continue;
    const q = cu === 'g' || cu === 'ml' ? Math.ceil(falta / 100) * 100 : Math.ceil(falta);
    out.push({ k: 'b|' + clave(b.n), n: b.n, u: cu, q, casa, sec: b.momento === 'casa' ? (b.sec || 'Despensa') : 'Desayuno y merienda', ok: false });
  }
  return ordenar(out);
}
const ordenar = a => a.sort((a, b) => SECS.indexOf(a.sec) - SECS.indexOf(b.sec) || a.n.localeCompare(b.n, 'es'));
async function genCompra() {
  if (!S.menu) return toast('Primero crea el menú');
  const { data } = await sb.from('menus').select('semana,dias').gte('semana', ymd(mon(new Date()))).lte('semana', wid());
  await cargar('despensa');
  if (await guardar(sb.from('compras').upsert({ semana: wid(), items: calcCompra(data || []), actualizado: new Date().toISOString() }), 'Lista hecha con lo que falta')) { await cargar('compras'); render() }
}
function visibles(items) { return items.filter(x => S.vt === 'todo' || tiendaDe(x) === S.vt) }
function txtCompra() {
  const it = visibles(S.compra.items.filter(x => !x.ok));
  const grupos = S.vt === 'todo' ? [...S.supers, ''] : [S.vt];
  let out = 'Lista de la compra · semana del ' + fmtD(S.week) + '\n';
  for (const t of grupos) {
    const g = it.filter(x => tiendaDe(x) === t); if (!g.length) continue;
    if (S.vt === 'todo' && Object.keys(S.tiendas).length) out += '\n🛒 *' + (t ? t.toUpperCase() : 'DONDE SEA') + '*\n';
    let sec = ''; for (const x of g) { if (x.sec !== sec) { sec = x.sec; out += '\n_' + sec + '_\n' } out += '- ' + x.n + (x.q ? ' (' + fmtQ(x.q, x.u) + ')' : '') + '\n' }
  }
  return out;
}
function waLink(txt) { return 'https://wa.me/?text=' + encodeURIComponent(txt) }
async function despensaMas(n, u, delta) { const { error } = await sb.rpc('ajustar_despensa', { p_n: n, p_u: u || 'ud', p_delta: delta }); if (error) console.error(error) }
async function despensaFijar(n, u, q) { const { error } = await sb.rpc('ajustar_despensa', { p_n: n, p_u: u || 'ud', p_delta: 0, p_fijar: q }); if (error) { console.error(error); toast('No se pudo guardar'); return false } return true }
// marca o desmarca un producto como comprado y lo suma (o resta) a lo que hay en casa
async function comprar(i, ok, cant) {
  const items = S.compra.items.map(x => ({ ...x })), x = items[i];
  const antes = x.ok ? (x.comp ?? (x.q || 1)) : 0;
  if (cant != null) x.comp = cant;
  x.ok = ok;
  const ahora = x.ok ? (x.comp ?? (x.q || 1)) : 0;
  await guardarItems(items);
  if (ahora !== antes) { await despensaMas(x.n, x.u || 'ud', ahora - antes); cargar('despensa') }
}
const ICON = {
  cambiar: '<svg class="i" viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zm0 16.3a7.3 7.3 0 0 1-3.7-1l-.3-.2-2.7.7.7-2.6-.2-.3A7.3 7.3 0 1 1 12 19.3zm4-5.4c-.2-.1-1.3-.6-1.5-.7s-.3-.1-.5.1l-.7.9c-.1.1-.3.2-.5.1a6 6 0 0 1-3-2.6c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4a.8.8 0 0 0-.6.3 2.4 2.4 0 0 0-.8 1.8 4.3 4.3 0 0 0 .9 2.2 9.5 9.5 0 0 0 3.7 3.2c1.4.6 1.9.6 2.6.5a2.2 2.2 0 0 0 1.5-1c.2-.5.2-.9.1-1z"/></svg>',
  olla: '<svg class="i" viewBox="0 0 24 24"><path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 10h20M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2"/></svg>',
  libro: '<svg class="i" viewBox="0 0 24 24"><path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z"/><path d="M10 8h5M10 11h5"/></svg>',
  mas: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  copiar: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  scan: '<svg class="i" viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M11 8v8M14 8v8M17 8v8"/></svg>',
  ticket: '<svg class="i" viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/></svg>',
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
    const mm = m === 'Cena' ? 'cena' : 'comida', r = R(id), cls = m === 'Cena' ? ' cena' : '';
    if (!r) return `<section class="comida-hoy${cls}"><p class="momento">${m}</p><h3>Sin plato</h3></section>`;
    const quien = comen(ymd(new Date()), mm), fuera = activos().filter(p => !quien.includes(p));
    return `<section class="comida-hoy${cls}"><p class="momento">${m}${r.tiempo ? ' · ' + esc(r.tiempo) + ' min' : ''}</p><h3>${esc(r.nombre)}</h3>${fuera.length ? `<p class="note" style="margin-top:4px">Sois ${quien.length}: ${esc(fuera.map(p => p.nombre).join(' y '))} ${fuera.length > 1 ? 'no están' : 'no está'}</p>` : ''}${avisos(r, true)}
    <div class="acts"><button class="btn p" data-r="${esc(r.id)}" data-modo="trad">${ICON.libro}Receta</button><button class="btn v" data-r="${esc(r.id)}" data-modo="tm">${ICON.olla}Thermomix</button></div>
    ${comidaHecha(ymd(new Date()), mm) ? `<button class="enlace" data-hecho="${mm}|0">Hoy no lo vamos a hacer</button>` : `<p class="aviso">No se descuenta de la despensa. <button class="enlace" data-hecho="${mm}|1">Sí lo hacemos</button></p>`}</section>`;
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
  const propios = S.recetas.filter(r => (r.momento || []).includes(m)), otros = S.recetas.filter(r => !(r.momento || []).includes(m));
  openS(`<h2>${DIAS[i]}</h2><p class="sub">Elige la ${m}. Puedes poner cualquier plato.</p><input type="search" id="q" placeholder="Buscar plato"><div id="lst" style="margin-top:12px"></div>`);
  const fila = r => `<button class="fila-r" data-pick="${esc(r.id)}"><span class="n">${esc(r.nombre)}</span><span class="tag ${esc(r.categoria)}">${esc(CATS[r.categoria] || '')}</span></button>`;
  const draw = () => { const q = clave($('#q').value), f = l => l.filter(r => clave(r.nombre).includes(q)), a = f(propios), b = f(otros); $('#lst').innerHTML = (a.length ? `<div class="sec"><span>Para ${m === 'comida' ? 'comer' : 'cenar'}</span></div><div class="lista">${a.map(fila).join('')}</div>` : '') + (b.length ? `<div class="sec"><span>Otros platos</span></div><div class="lista">${b.map(fila).join('')}</div>` : '') || '<p class="note" style="padding:14px 0">No hay platos con ese nombre.</p>' };
  draw(); $('#q').oninput = draw;
  $('#lst').onclick = async e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const dias = S.menu.dias.map(x => ({ ...x })); dias[i][m] = b.dataset.pick; closeS();
    if (await guardar(sb.from('menus').update({ dias, actualizado: new Date().toISOString() }).eq('semana', wid()), 'Plato cambiado')) { await cargar('menus'); render() }
  };
}

/* ---------- compra: pantalla ---------- */
const colorTienda = t => { const i = S.supers.indexOf(t); return i < 0 ? '' : ' t-' + (i % 4) };
function vCompra() {
  const seg = `<div class="seg" role="tablist"><button data-vista="lista" aria-pressed="${S.vista !== 'casa'}">Lista</button><button data-vista="casa" aria-pressed="${S.vista === 'casa'}">En casa</button></div>`;
  if (S.vista === 'casa') return seg + vDespensa();
  if (!S.compra || !(S.compra.items || []).length) return seg + `<div class="vacio"><h3>No hay lista todavía</h3><p>${S.menu ? 'La calculo con el menú, la ración de cada uno y los desayunos y meriendas, quitando lo que ya hay en casa.' : 'Primero hay que crear el menú de la semana.'}</p>${S.menu ? '<div class="acts"><button class="btn p" id="gc">Hacer la lista</button></div>' : ''}</div><div class="acts" style="justify-content:center;margin-top:14px"><button class="btn" id="bas">Desayunos y meriendas</button></div>`;
  const it = S.compra.items.map((x, i) => ({ ...x, i })), hechos = it.filter(x => x.ok), falta = it.filter(x => !x.ok), vis = visibles(falta);
  const fila = x => { const t = tiendaDe(x), cant = x.ok && x.comp != null ? x.comp : x.q; return `<div class="item${x.ok ? ' ok' : ''}"><label><input type="checkbox" data-ck="${x.i}"${x.ok ? ' checked' : ''}><span class="n">${esc(x.n)}${x.casa > 0 && !x.ok ? `<small>hay ${esc(fmtQ(x.casa, x.u))} en casa</small>` : ''}${x.ok && x.via ? `<small>${x.via === 'tic' ? 'del ticket' : x.via === 'esc' ? 'escaneado' : ''}</small>` : ''}</span></label><button class="q" data-cq="${x.i}" aria-label="Cantidad de ${esc(x.n)}: ${esc(fmtQ(cant, x.u) || 'sin cantidad')}. Toca para cambiar">${esc(fmtQ(cant, x.u) || '¿cuánto?')}</button><button class="ti${colorTienda(t)}" data-ti="${x.i}" aria-label="Supermercado de ${esc(x.n)}: ${esc(t) || 'sin elegir'}. Toca para cambiar">${esc(t) || 'Tienda'}</button></div>` };
  let sec = '', h = '';
  vis.forEach(x => { if (x.sec !== sec) { if (sec) h += '</div>'; sec = x.sec; h += `<div class="sec"><span>${esc(sec)}</span></div><div class="lista">` } h += fila(x) });
  if (sec) h += '</div>';
  if (!vis.length && falta.length) h = `<p class="note" style="padding:10px 2px">No queda nada pendiente para ${S.vt ? esc(S.vt) : 'sin tienda'}.</p>`;
  const n = t => falta.filter(x => tiendaDe(x) === t).length;
  const pct = Math.round(hechos.length / it.length * 100);
  return seg + `<div class="progreso"><strong>${falta.length ? `Faltan ${falta.length} de ${it.length}` : '¡Compra completa!'}</strong><p class="note">Solo lo que falta en casa · ${activos().length} personas</p><div class="barra"><i style="width:${pct}%"></i></div></div>
  <div class="acts"><button class="btn p" id="esc">${ICON.scan}Escanear</button><button class="btn" id="tic">${ICON.ticket}Ticket</button><a class="btn v icon" style="width:48px" target="_blank" rel="noopener" href="${waLink(txtCompra())}" aria-label="Enviar por WhatsApp">${ICON.wa}</a></div>
  <div class="filtros"><button data-vt="todo" aria-pressed="${S.vt === 'todo'}">Todo · ${falta.length}</button>${S.supers.map(t => `<button data-vt="${esc(t)}" aria-pressed="${S.vt === t}">${esc(t)} · ${n(t)}</button>`).join('')}<button data-vt="" aria-pressed="${S.vt === ''}">Sin tienda · ${n('')}</button></div>
  ${h}
  <form class="anadir" id="addit"><input type="text" id="nit" placeholder="Añadir algo más"><button class="btn p" aria-label="Añadir">${ICON.mas}</button></form>
  ${hechos.length ? `<details class="hechos"><summary>Ya en el carro (${hechos.length})</summary><div class="lista">${hechos.map(fila).join('')}</div></details>` : ''}
  <div class="acts" style="margin-top:18px"><button class="btn s" id="bas">Desayunos y meriendas</button><button class="btn s" id="cp">Copiar lista</button><button class="btn s" id="gc">Recalcular</button></div>`;
}
// guarda la lista sin pisar lo que haya marcado otra persona a la vez
async function guardarItems(items) {
  const base = S.compra, porK = a => new Map(a.map(x => [x.k, x])), antes = porK(base.items || []);
  const cambios = items.filter(x => JSON.stringify(antes.get(x.k)) !== JSON.stringify(x)), quitados = (base.items || []).filter(x => !items.some(y => y.k === x.k)).map(x => x.k);
  let actual = base, nuevos = items;
  for (let intento = 0; intento < 3; intento++) {
    const ahora = new Date().toISOString();
    let q = sb.from('compras').update({ items: nuevos, actualizado: ahora }).eq('semana', wid());
    if (actual.actualizado) q = q.eq('actualizado', actual.actualizado);
    const { data, error } = await q.select('semana');
    if (error) { console.error(error); toast('No se pudo guardar. Prueba otra vez.'); return false }
    if (data && data.length) { S.compra = { ...actual, items: nuevos, actualizado: ahora }; render(); return true }
    const { data: f } = await sb.from('compras').select('*').eq('semana', wid()).maybeSingle(); if (!f) return false;
    const m = porK(cambios); actual = f;
    nuevos = f.items.filter(x => !quitados.includes(x.k)).map(x => m.get(x.k) || x);
    cambios.forEach(c => { if (!f.items.some(x => x.k === c.k)) nuevos.push(c) });
  }
  await cargar('compras'); render(); toast('La lista ha cambiado mientras tanto. Prueba otra vez.'); return false;
}
// elegir supermercado (y añadir otros)
function elegirTienda(i) {
  const x = S.compra.items[i], k = clave(x.n), ant = S.tiendas[k] || '';
  const draw = () => `<h2>${esc(x.n)}</h2><p class="sub" style="margin-top:6px">¿Dónde se compra? Se recuerda para las próximas semanas.</p>
    <div class="lista">${[...S.supers, ''].map(t => `<button class="fila-r" data-tt="${esc(t)}"><span class="n">${t ? esc(t) : 'Sin tienda / donde sea'}</span>${t === ant ? '<span class="tag">Ahora</span>' : ''}</button>`).join('')}</div>
    <form id="fsup" class="anadir" style="margin-top:14px"><input type="text" id="nsup" placeholder="Otro supermercado (ej.: Carrefour)"><button class="btn p" aria-label="Añadir supermercado">${ICON.mas}</button></form>`;
  openS(draw());
  const box = $('#panel');
  box.onclick = async e => {
    const b = e.target.closest('[data-tt]'); if (!b) return; const t = b.dataset.tt; closeS();
    if (t) S.tiendas[k] = t; else delete S.tiendas[k]; render();
    const ok = await guardar(t ? sb.from('tiendas').upsert({ clave: k, tienda: t }) : sb.from('tiendas').delete().eq('clave', k));
    if (!ok) { if (ant) S.tiendas[k] = ant; else delete S.tiendas[k]; render() }
  };
  const alta = async e => {
    e.preventDefault(); const t = $('#nsup').value.trim(); if (!t) return;
    if (S.supers.some(s => s.toLowerCase() === t.toLowerCase())) return toast('Ya está');
    if (await guardar(sb.from('supermercados').insert({ nombre: t, orden: S.supers.length + 1 }), t + ' añadido')) { await cargar('supers'); box.innerHTML = draw(); $('#fsup').onsubmit = alta }
  };
  $('#fsup').onsubmit = alta;
}
const UNI = ['kg', 'g', 'l', 'ml', 'ud', 'brick', 'garrafa', 'paquete', 'bote', 'barra', 'docena'];
function selUnidad(id, u) { return `<select id="${id}">${UNI.map(x => `<option${x === u ? ' selected' : ''}>${x}</option>`).join('')}</select>` }
function verMas(q, u) { if (u === 'g' && q >= 1000) return [q / 1000, 'kg']; if (u === 'ml' && q >= 1000) return [q / 1000, 'l']; return [Math.round(q * 10) / 10, u || 'ud'] }
// apunta varias compras de una vez: [{i | nuevo:{n,sec}, cant, u, via}] → lista + lo que hay en casa
async function registrar(cambios) {
  const items = S.compra.items.map(x => ({ ...x })), deltas = [];
  for (const c of cambios) {
    let i = c.i;
    if (i == null) { const k = clave(c.nuevo.n); i = items.findIndex(x => clave(x.n) === k); if (i < 0) { items.push({ k: 'extra|' + k, n: c.nuevo.n, u: c.u, q: 0, sec: c.nuevo.sec || 'Despensa', ok: false }); i = items.length - 1 } }
    const x = items[i], antes = x.ok ? (x.comp ?? (x.q || 1)) : 0;
    let nuevo = c.cant;
    if (c.sumar && x.ok) nuevo = (c.u === (x.u || 'ud') ? antes : 0) + c.cant;
    if (c.u && x.u !== c.u) { if (x.ok && antes) deltas.push([x.n, x.u || 'ud', -antes]); x.u = c.u; if (x.q) x.q = nuevo; deltas.push([x.n, c.u, nuevo]) }
    else deltas.push([x.n, x.u || c.u || 'ud', nuevo - antes]);
    x.ok = true; x.comp = nuevo; if (c.via) x.via = c.via;
  }
  if (!await guardarItems(items)) return false;
  for (const [n, u, d] of deltas) if (d) await despensaMas(n, u, d);
  await cargar('despensa'); render(); return true;
}
// ¿cuánto se ha comprado de verdad? (lo que pase de lo necesario se queda en casa)
function cantidad(i) {
  const x = S.compra.items[i], [q, u] = verMas(x.comp ?? (x.q || 1), x.u || 'ud'), us = x.q ? FAM(x.u) : UNI;
  openS(`<h2>${esc(x.n)}</h2><p class="sub" style="margin-top:6px">¿Cuánto habéis comprado? Todo se suma a lo que hay en casa, también lo que compréis de más.${x.nec ? ` Para el menú hacen falta ${esc(fmtQ(x.nec, x.u))}.` : ''}</p>
  <div class="grid"><label>Cantidad<input type="number" step="any" min="0" inputmode="decimal" id="cq" value="${esc(q)}"></label><label>Unidad<select id="cu">${us.map(z => `<option${z === u ? ' selected' : ''}>${z}</option>`).join('')}</select></label></div>
  <div class="acts" style="margin-top:16px"><button class="btn p" id="cok">Comprado</button><button class="btn" data-close>Cancelar</button></div>`);
  $('#cq').select();
  $('#cok').onclick = async () => { const [b, bu] = base($('#cq').value, $('#cu').value); closeS(); if (await registrar([{ i, cant: b, u: bu }])) toast('✓ ' + x.n) };
}

/* lo que hay en casa */
const FAM = u => u === 'g' || u === 'kg' ? ['kg', 'g'] : u === 'ml' || u === 'l' ? ['l', 'ml'] : [u || 'ud'];
// todos los productos conocidos (recetas y desayunos/meriendas) con su sección y su unidad
function catalogo() {
  const c = new Map();
  for (const r of S.recetas) for (const g of r.ingredientes || []) { const k = clave(g.n); if (!c.has(k)) c.set(k, { n: g.n, sec: g.sec || 'Despensa', u: g.u === 'g' || g.u === 'ml' ? g.u : 'ud' }) }
  for (const b of S.basicos) c.set(clave(b.n), { n: b.n, sec: b.sec || 'Despensa', u: base(1, b.u)[1] });
  return c;
}
const ordenSec = s => { const i = SECS.indexOf(s); return i < 0 ? 99 : i };
function vDespensa() {
  const cat = catalogo();
  const l = Object.entries(S.despensa).map(([k, d]) => ({ k, ...d, est: enCasa(d.n), sem: consumoSem(k), sec: cat.get(k)?.sec || 'Otros' })).filter(d => d.est.q > 0.01)
    .sort((a, b) => ordenSec(a.sec) - ordenSec(b.sec) || a.n.localeCompare(b.n, 'es'));
  let sec = '', h = '';
  for (const d of l) {
    if (d.sec !== sec) { if (sec) h += '</div>'; sec = d.sec; h += `<div class="sec"><span>${esc(sec)}</span></div><div class="lista">` }
    const cuenta = d.u !== 'g' && d.u !== 'ml';
    h += `<div class="item"><span class="n">${esc(d.n)}${d.sem ? `<small>se gastan unos ${esc(fmtQ(d.sem, d.u))} a la semana</small>` : ''}</span><button class="q" data-dq="${esc(d.k)}" aria-label="Hay ${esc(fmtQ(d.est.q, d.u))} de ${esc(d.n)}. Toca para cambiar">${esc(fmtQ(d.est.q, d.u))}</button>${cuenta ? `<button class="ti" data-dm="${esc(d.k)}" aria-label="Gastado uno de ${esc(d.n)}">−1</button>` : `<button class="ti" data-d0="${esc(d.k)}">Se acabó</button>`}</div>`;
  }
  if (sec) h += '</div>';
  const grupos = new Map(); [...cat.values()].sort((a, b) => ordenSec(a.sec) - ordenSec(b.sec) || a.n.localeCompare(b.n, 'es')).forEach(x => { if (!grupos.has(x.sec)) grupos.set(x.sec, []); grupos.get(x.sec).push(x) });
  return `<p class="note" style="margin-bottom:12px">Se suma al comprar y se resta al cocinar cada plato del menú. Leche, tostadas y demás se van gastando según lo que se toma a la semana. Lo que se cuenta por unidades (garrafas, bricks…) se descuenta con «−1».</p>
  ${l.length ? h : '<div class="vacio"><h3>Aún no hay nada apuntado</h3><p>Se llena sola al marcar la compra. También puedes apuntar lo que ya tenéis.</p></div>'}
  <form id="fd" class="bloque" style="margin-top:16px"><h3>Apuntar lo que hay</h3>
  <label style="margin-top:8px">Producto<select id="dsel"><option value="">Elige un producto…</option>${[...grupos].map(([s, xs]) => `<optgroup label="${esc(s)}">${xs.map(x => `<option value="${esc(clave(x.n))}">${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}<option value="+">Otro (escribirlo)</option></select></label>
  <input type="text" id="dn" placeholder="Nombre del producto" style="margin-top:8px" hidden>
  <div class="grid"><label>Cantidad<input type="number" step="any" min="0" inputmode="decimal" id="dq" value="1"></label><label>Unidad<select id="du">${UNI.map(x => `<option>${x}</option>`).join('')}</select></label></div><button class="btn p ancho" style="margin-top:12px">Guardar</button></form>`;
}
function prepDespensa() {
  const s = $('#dsel'); if (!s) return;
  s.onchange = () => {
    const cat = catalogo(), x = cat.get(s.value); $('#dn').hidden = s.value !== '+';
    if (s.value === '+') { $('#du').innerHTML = UNI.map(u => `<option>${u}</option>`).join(''); $('#dn').focus(); return }
    if (!x) return; const us = FAM(x.u), d = S.despensa[s.value];
    $('#du').innerHTML = us.map(u => `<option>${u}</option>`).join('');
    if (d) { const [q, u] = verMas(enCasa(d.n).q, d.u); $('#dq').value = q; $('#du').value = us.includes(u) ? u : us[0] }
  };
}
function editarDespensa(k) {
  const d = S.despensa[k]; if (!d) return; const [q, u] = verMas(enCasa(d.n).q, d.u), us = FAM(d.u);
  openS(`<h2>${esc(d.n)}</h2><p class="sub" style="margin-top:6px">¿Cuánto queda en casa?</p><div class="grid"><label>Cantidad<input type="number" step="any" min="0" inputmode="decimal" id="eq" value="${esc(q)}"></label><label>Unidad<select id="eu">${us.map(x => `<option${x === u ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div><div class="acts" style="margin-top:16px"><button class="btn p" id="eok">Guardar</button><button class="btn g" id="e0">Se acabó</button><button class="btn" data-close>Cancelar</button></div>`);
  $('#eq').select();
  $('#eok').onclick = async () => { const [b, bu] = base($('#eq').value, $('#eu').value); closeS(); if (await despensaFijar(d.n, bu, b)) { await cargar('despensa'); render(); toast('Guardado') } };
  $('#e0').onclick = async () => { closeS(); if (await despensaFijar(d.n, d.u, 0)) { await cargar('despensa'); render(); toast(d.n + ': se acabó') } };
}

/* desayunos, meriendas y básicos de casa */
function basicos() {
  const draw = () => {
    $('#lb').innerHTML = ['desayuno', 'merienda', 'casa'].map(m => {
      const l = S.basicos.filter(b => b.momento === m); if (!l.length) return '';
      return `<div class="sec"><span>${MOMB[m]}</span></div><div class="lista">${l.map(b => `<div class="bas${b.activo ? '' : ' off'}"><label class="check"><input type="checkbox" data-ba="${b.id}"${b.activo ? ' checked' : ''}><span>${esc(b.n)}</span></label><input type="number" step="any" min="0" inputmode="decimal" data-bq="${b.id}" value="${esc(+b.q)}" aria-label="Cuánto se gasta a la semana de ${esc(b.n)}"><span class="u">${esc(b.u)}</span><button class="icon" data-bd="${b.id}" aria-label="Quitar ${esc(b.n)}">${ICON.cerrar}</button></div>`).join('')}</div>`;
    }).join('') || '<p class="note" style="padding:10px 0">Todavía no hay nada. Añade lo que se toma en casa.</p>';
  };
  openS(`<h2>Desayunos y meriendas</h2><p class="sub" style="margin-top:6px">Pon cuánto se gasta en casa a la semana. Solo sale en la lista cuando no queda bastante: si comprasteis mucho en oferta, no vuelve a salir hasta que se vaya acabando.</p>
  <div id="lb"></div>
  <form id="fb" class="bloque" style="margin-top:16px"><h3>Añadir</h3><input type="text" id="bn" placeholder="Ej.: galletas María" style="margin-top:8px">
  <div class="grid"><label>Se gasta a la semana<input type="number" step="any" min="0" id="bq" value="1"></label><label>Unidad<select id="bu"><option>ud</option><option>brick</option><option>paquete</option><option>bote</option><option>barra</option><option>garrafa</option><option>docena</option><option>l</option><option>kg</option><option>g</option></select></label></div>
  <div class="filtros" id="bm" style="margin-top:10px"><button type="button" data-m="desayuno" aria-pressed="true">Desayuno</button><button type="button" data-m="merienda" aria-pressed="false">Merienda</button><button type="button" data-m="casa" aria-pressed="false">Casa</button></div>
  <button class="btn p ancho">Añadir</button></form>
  ${S.compra ? '<div class="acts" style="margin-top:14px"><button class="btn v ancho" id="bsync">Rehacer la lista de esta semana</button></div>' : ''}`);
  draw();
  let mom = 'desayuno';
  $('#bm').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mom = b.dataset.m; $('#bm').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)) };
  $('#fb').onsubmit = async e => {
    e.preventDefault(); const n = $('#bn').value.trim(); if (!n) return toast('Escribe qué se compra');
    if (await guardar(sb.from('basicos').insert({ n, q: +$('#bq').value || 1, u: $('#bu').value, momento: mom }), 'Añadido')) { await cargar('basicos'); $('#bn').value = ''; draw() }
  };
  const box = $('#panel');
  box.onchange = async e => {
    const a = e.target.closest('[data-ba]'), q = e.target.closest('[data-bq]');
    if (a && await guardar(sb.from('basicos').update({ activo: a.checked }).eq('id', a.dataset.ba))) { await cargar('basicos'); draw() }
    if (q && await guardar(sb.from('basicos').update({ q: +q.value || 0 }).eq('id', q.dataset.bq), 'Guardado')) await cargar('basicos');
  };
  box.onclick = async e => {
    const d = e.target.closest('[data-bd]');
    if (d) { if (!d.dataset.c) { d.dataset.c = 1; d.classList.add('rojo'); toast('Pulsa otra vez para quitarlo'); return } if (await guardar(sb.from('basicos').delete().eq('id', d.dataset.bd))) { await cargar('basicos'); draw() } }
    if (e.target.closest('#bsync')) { closeS(); await genCompra() }
  };
}

/* escáner de códigos de barras + Open Food Facts */
let cam = null, detector = null, leyendo = false;
async function crearDetector() {
  if (detector) return detector;
  const fmts = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  if ('BarcodeDetector' in window) { try { const ok = await BarcodeDetector.getSupportedFormats(); if (ok.includes('ean_13')) return detector = new BarcodeDetector({ formats: fmts }) } catch (_) { } }
  const m = await import('https://cdn.jsdelivr.net/npm/barcode-detector@3.2.5/dist/es/ponyfill.js');
  return detector = new m.BarcodeDetector({ formats: fmts });
}
function pararCam() { leyendo = false; if (cam) { cam.getTracks().forEach(t => t.stop()); cam = null } }
async function escaner() {
  openS(`<h2>Escanear producto</h2><p class="sub" style="margin-top:6px">Apunta al código de barras. Ves lo que lleva, dices cuánto has comprado y queda apuntado en la lista y en casa.</p>
  <div class="visor"><video id="vid" playsinline muted></video><i></i></div>
  <form id="fean" class="anadir"><input type="text" id="ean" inputmode="numeric" placeholder="O escribe el número del código"><button class="btn p">Buscar</button></form>
  <div id="res"></div>`);
  $('#fean').onsubmit = e => { e.preventDefault(); const v = $('#ean').value.replace(/\D/g, ''); if (v.length >= 8) { pararCam(); $('.visor').hidden = true; producto(v) } };
  try {
    cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    const v = $('#vid'); if (!v) return pararCam(); v.srcObject = cam; await v.play();
    const det = await crearDetector(); leyendo = true;
    const vuelta = async () => {
      if (!leyendo || !$('#vid')) return;
      try { const r = await det.detect(v); const c = r.find(x => /^\d{8,14}$/.test(x.rawValue)); if (c) { pararCam(); navigator.vibrate?.(80); $('.visor').hidden = true; return producto(c.rawValue) } } catch (_) { }
      setTimeout(vuelta, 180);
    };
    vuelta();
  } catch (err) { console.error(err); pararCam(); $('.visor').hidden = true; $('#res').innerHTML = '<p class="aviso">No se pudo abrir la cámara. Da permiso a la cámara para esta web o escribe el número del código.</p>' }
}
const N = (v, d = 1) => v == null || v === '' || isNaN(+v) ? '–' : (Math.round(+v * 10 ** d) / 10 ** d).toLocaleString('es-ES');
// desplegable con la lista de la compra y todos los productos conocidos
function selProducto(id, sel) {
  const items = (S.compra?.items || []).map((x, i) => ({ ...x, i }));
  const enLista = new Set(items.map(x => clave(x.n)));
  const grupos = new Map(); [...catalogo().values()].filter(x => !enLista.has(clave(x.n))).sort((a, b) => ordenSec(a.sec) - ordenSec(b.sec) || a.n.localeCompare(b.n, 'es')).forEach(x => { if (!grupos.has(x.sec)) grupos.set(x.sec, []); grupos.get(x.sec).push(x) });
  return `<select id="${id}"><option value="">— No apuntar —</option>
  <optgroup label="De la lista">${items.filter(x => !x.ok).map(x => `<option value="i:${x.i}"${sel === 'i:' + x.i ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>
  ${items.some(x => x.ok) ? `<optgroup label="Ya en el carro (sumar más)">${items.filter(x => x.ok).map(x => `<option value="i:${x.i}"${sel === 'i:' + x.i ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>` : ''}
  ${[...grupos].map(([s, xs]) => `<optgroup label="${esc(s)} (fuera de la lista)">${xs.map(x => `<option value="c:${esc(clave(x.n))}"${sel === 'c:' + clave(x.n) ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select>`;
}
const destino = v => { if (!v) return null; if (v.startsWith('i:')) { const i = +v.slice(2), x = S.compra.items[i]; return x && { i, n: x.n, u: x.u || 'ud', ok: x.ok } } const c = catalogo().get(v.slice(2)); return c && { nuevo: { n: c.n, sec: c.sec }, n: c.n, u: c.u } };
async function producto(ean) {
  const res = $('#res'); if (!res) return; res.innerHTML = '<p class="note">Buscando…</p>';
  let p = (await sb.from('productos').select('*').eq('ean', ean).maybeSingle()).data;
  if (!p || p.kcal == null) {
    try {
      const j = await (await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,product_name_es,brands,quantity,nutriments,nutriscore_grade,image_front_small_url`)).json();
      if (j.status === 1) {
        const o = j.product, n = o.nutriments || {}, pk = parsePack(o.quantity);
        p = { ...(p || {}), ean, nombre: o.product_name_es || o.product_name || p?.nombre || '', marca: (o.brands || '').split(',')[0].trim(), cantidad: o.quantity || '', kcal: n['energy-kcal_100g'] ?? null, proteinas: n.proteins_100g ?? null, hidratos: n.carbohydrates_100g ?? null, azucares: n.sugars_100g ?? null, grasas: n.fat_100g ?? null, saturadas: n['saturated-fat_100g'] ?? null, fibra: n.fiber_100g ?? null, sal: n.salt_100g ?? null, nutriscore: (o.nutriscore_grade || '').length === 1 ? o.nutriscore_grade.toUpperCase() : null, imagen: o.image_front_small_url || null, pack_q: p?.pack_q ?? pk?.[0] ?? null, pack_u: p?.pack_u ?? pk?.[1] ?? null };
      }
    } catch (_) { }
  }
  if (!$('#res')) return;
  if (p) sb.from('productos').upsert({ ...p, ean, actualizado: new Date().toISOString() }).then(() => { });
  // qué es: lo aprendido, o lo que más se parece de la lista
  const items = (S.compra?.items || []).map((x, i) => ({ ...x, i }));
  let sel = '';
  if (p?.clave) { const x = items.find(x => clave(x.n) === p.clave); sel = x ? 'i:' + x.i : (catalogo().has(p.clave) ? 'c:' + p.clave : '') }
  if (!sel && p?.nombre) {
    const ws = clave(p.nombre).split(' ').filter(w => w.length > 3);
    const best = items.filter(x => !x.ok).map(x => [ws.filter(w => clave(x.n).split(' ').some(t => t.length > 3 && (t.startsWith(w.slice(0, 5)) || w.startsWith(t.slice(0, 5))))).length, x]).sort((a, b) => b[0] - a[0])[0];
    if (best && best[0] > 0) sel = 'i:' + best[1].i;
  }
  $('#res').innerHTML = (p ? fichaNutri(p) : `<div class="aviso">Este código (${esc(ean)}) no está en Open Food Facts. Puedes apuntarlo igualmente.</div>`) +
    `<div class="bloque" style="margin-top:12px"><h3>¿Qué es?</h3><label style="margin-top:8px">Producto${selProducto('pp', sel)}</label>
    <div class="grid"><label>Paquetes<span class="paso"><button type="button" class="icon" id="men" aria-label="Uno menos">−</button><input type="number" min="1" step="1" id="np" value="1" inputmode="numeric"><button type="button" class="icon" id="mas" aria-label="Uno más">+</button></span></label><label>Cada paquete<span class="paso"><input type="number" step="any" min="0" id="pq" inputmode="decimal"><select id="pu"></select></span></label></div>
    <p class="note" id="tot" style="margin-top:8px"></p>
    <div class="acts" style="margin-top:12px"><button class="btn p" id="pok">Apuntar como comprado</button></div></div>
    <div class="acts"><button class="btn" id="otro">${ICON.scan}Escanear otro</button></div>`;
  const ajusta = () => {
    const d = destino($('#pp').value), fam = d ? FAM(d.u) : UNI;
    let [q, u] = p?.pack_q ? verMas(p.pack_q, p.pack_u) : [1, d ? fam[0] : 'ud'];
    if (!fam.includes(u)) { q = 1; u = fam.includes('ud') ? 'ud' : fam[0] }
    $('#pu').innerHTML = fam.map(z => `<option${z === u ? ' selected' : ''}>${z}</option>`).join(''); $('#pq').value = q; tot();
  };
  const tot = () => { const d = destino($('#pp').value), [b, bu] = base($('#pq').value, $('#pu').value), t = b * (+$('#np').value || 1); $('#tot').textContent = d ? `En total: ${fmtQ(t, bu)} de ${d.n}${d.ok ? ' (se suma a lo que ya está en el carro)' : ''}` : 'Elige qué producto es para apuntarlo.'; return [t, bu, b, d] };
  ajusta(); $('#pp').onchange = ajusta; ['np', 'pq', 'pu'].forEach(id => $('#' + id).oninput = $('#' + id).onchange = tot);
  $('#men').onclick = () => { $('#np').value = Math.max(1, (+$('#np').value || 1) - 1); tot() };
  $('#mas').onclick = () => { $('#np').value = (+$('#np').value || 1) + 1; tot() };
  $('#otro').onclick = escaner;
  $('#pok').onclick = async () => {
    const [t, bu, b, d] = tot(); if (!d) return toast('Elige qué producto es');
    sb.from('productos').upsert({ ...(p || {}), ean, clave: clave(d.n), pack_q: b, pack_u: bu, actualizado: new Date().toISOString() }).then(() => { });
    if (await registrar([{ i: d.i, nuevo: d.nuevo, cant: t, u: bu, via: 'esc', sumar: true }])) { toast('✓ ' + fmtQ(t, bu) + ' de ' + d.n); if ($('#res')) escaner() }
  };
}
function fichaNutri(p) {
  const fila = (n, v, u = 'g', fuerte) => `<tr${fuerte ? ' class="f"' : ''}><th>${n}</th><td>${N(v)} ${u}</td></tr>`;
  return `<div class="ficha">${p.imagen ? `<img src="${esc(p.imagen)}" alt="" loading="lazy">` : ''}<div><h3>${esc(p.nombre || 'Producto sin nombre')}</h3><p class="note">${esc([p.marca, p.cantidad].filter(Boolean).join(' · '))}</p>${p.nutriscore ? `<span class="ns ns-${esc(p.nutriscore)}">Nutri-Score ${esc(p.nutriscore)}</span>` : ''}</div></div>
  <table class="nutri"><caption>Por 100 g</caption>${fila('Energía', p.kcal, 'kcal', 1)}${fila('Proteínas', p.proteinas, 'g', 1)}${fila('Hidratos', p.hidratos, 'g', 1)}${fila('· de ellos azúcares', p.azucares)}${fila('Grasas', p.grasas, 'g', 1)}${fila('· saturadas', p.saturadas)}${fila('Fibra', p.fibra)}${fila('Sal', p.sal)}</table>`;
}

/* ticket de la compra: foto → líneas → productos con cantidad */
let tess = null;
function cargarTesseract() { return tess || (tess = new Promise((ok, ko) => { if (window.Tesseract) return ok(window.Tesseract); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = () => ok(window.Tesseract); s.onerror = () => { tess = null; ko() }; document.head.appendChild(s) })) }
function ticket() {
  openS(`<h2>Leer el ticket</h2><p class="sub" style="margin-top:6px">Haz una foto al ticket entero, recto y con buena luz. Te enseño cada producto con su cantidad para que lo confirmes. Lo que ya hayas escaneado no se vuelve a sumar.</p>
  <label class="btn p ancho" style="margin-top:4px">${ICON.ticket}Hacer foto o elegir imagen<input type="file" id="tf" accept="image/*" capture="environment" hidden></label>
  <div id="tres" style="margin-top:14px"></div>`);
  $('#tf').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const out = $('#tres');
    out.innerHTML = '<p class="note" id="tp">Preparando el lector… (la primera vez tarda un poco)</p>';
    try {
      const T = await cargarTesseract();
      const { data } = await T.recognize(f, 'spa', { logger: m => { const p = $('#tp'); if (p && m.status === 'recognizing text') p.textContent = 'Leyendo el ticket… ' + Math.round(m.progress * 100) + '%' } });
      await emparejarTicket(data.text || '');
    } catch (err) { console.error(err); out.innerHTML = '<p class="aviso">No he podido leer la foto. Prueba con otra más cerca y con más luz.</p>' }
  };
}
const NO_PROD = /total|iva|tarjeta|efectivo|cambio|entregado|factura|subtotal|base imp|cuota|importe|ticket|tienda|telefono|tel\.|c\.i\.f|cif|nif|gracias|devoluc|descuento|ahorro|puntos|operacion|terminal|aut\.|fecha|hora|caja|vendedor|mercadona|lidl|s\.a\.|s\.l\./;
function leerLinea(raw) {
  const t = clave(raw).replace(/[^a-z0-9 ,.%]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length < 4 || NO_PROD.test(t) || !/[a-z]{3}/.test(t)) return null;
  const precio = t.match(/(\d+[.,]\d{2})(?!.*\d+[.,]\d{2})/); if (!precio) return null;
  const peso = t.match(/(\d+[.,]\d{1,3})\s*kg/), uds = t.match(/^(\d{1,2})\s+[a-z]/);
  const nombre = t.replace(/^(\d{1,2})\s+/, '').replace(/\d+[.,]\d+\s*(kg|e|eur|€)?(\s*\/\s*kg)?/g, '').replace(/\b[a-z]\b$/, '').replace(/\s+/g, ' ').trim();
  if (nombre.length < 3) return null;
  return { t, nombre, precio: +precio[1].replace(',', '.'), kg: peso ? +peso[1].replace(',', '.') : null, uds: uds ? +uds[1] : 1 };
}
async function emparejarTicket(texto) {
  const lineas = texto.split('\n').map(leerLinea).filter(Boolean);
  if (!lineas.length) { $('#tres').innerHTML = `<p class="aviso">No he encontrado productos con precio en la foto. Prueba con otra más nítida.</p><details class="hechos"><summary>Texto leído</summary><pre class="leido">${esc(texto)}</pre></details>`; return }
  const { data: alias } = await sb.from('ticket_alias').select('*').in('texto', lineas.map(l => l.nombre));
  const ali = Object.fromEntries((alias || []).map(a => [a.texto, a]));
  const items = S.compra.items.map((x, i) => ({ ...x, i }));
  const pal = n => clave(n).split(' ').filter(w => w.length > 2 && !['con', 'del', 'para', 'sin', 'los', 'las', 'de'].includes(w));
  const encaja = (n, l) => { const ws = pal(n); if (!ws.length) return 0; const ts = l.split(' '); return ws.filter(w => ts.some(t => t.length > 2 && (t.startsWith(w.slice(0, 4)) || w.startsWith(t.slice(0, 4))))).length / ws.length };
  const usados = new Set();
  const filas = lineas.map((l, j) => {
    let sel = '';
    const a = ali[l.nombre];
    if (a) { const x = items.find(x => clave(x.n) === a.clave); sel = x ? 'i:' + x.i : 'c:' + a.clave }
    else { let best = 0, bi = null; for (const x of items) { if (usados.has(x.i)) continue; const s = encaja(x.n, l.nombre); if (s > best) { best = s; bi = x } } if (bi && best >= 0.5) sel = 'i:' + bi.i }
    if (sel.startsWith('i:')) usados.add(+sel.slice(2));
    const d = destino(sel), ya = d?.ok;
    return { ...l, j, sel, ya };
  });
  const pinta = f => {
    const d = destino(f.sel), fam = d ? FAM(d.u) : UNI;
    let q, u;
    if (f.kg && fam.includes('kg')) [q, u] = [f.kg, 'kg'];
    else { const pr = d && S.productosPack?.[clave(d.n)]; if (pr && fam.includes(verMas(pr[0], pr[1])[1])) { const [pq, pu] = verMas(pr[0] * f.uds, pr[1]); [q, u] = [pq, pu] } else if (d && !['kg', 'l'].includes(fam[0])) [q, u] = [f.uds, fam[0]]; else if (d && d.i != null) { const x = S.compra.items[d.i]; [q, u] = verMas(x.q || 1, x.u || 'ud') } else [q, u] = [f.uds, fam[0]] }
    return `<div class="tk${f.ya ? ' ya' : ''}" data-fj="${f.j}"><label class="check"><input type="checkbox" data-tk="${f.j}"${f.sel && !f.ya ? ' checked' : ''}><span class="lin">${esc(f.t.toUpperCase())}</span></label>
      ${f.ya ? '<p class="note">Ya está en el carro (escaneado o marcado). Si lo marcas, se suma otra vez.</p>' : ''}
      ${selProducto('ts' + f.j, f.sel)}<div class="grid"><input type="number" step="any" min="0" inputmode="decimal" id="tq${f.j}" value="${esc(q)}" aria-label="Cantidad"><select id="tu${f.j}" aria-label="Unidad">${fam.map(z => `<option${z === u ? ' selected' : ''}>${z}</option>`).join('')}</select></div></div>`;
  };
  $('#tres').innerHTML = `<div class="sec"><span>${filas.length} productos en el ticket</span></div><p class="note">Revisa qué es cada línea y la cantidad. Lo que aciertes se recuerda para el próximo ticket.</p>
    <div id="tks">${filas.map(pinta).join('')}</div>
    <div class="acts" style="margin-top:12px"><button class="btn p ancho" id="tok">Apuntar lo marcado</button></div>
    <details class="hechos"><summary>Texto leído</summary><pre class="leido">${esc(texto)}</pre></details>`;
  $('#tks').onchange = e => {
    const s = e.target.closest('select[id^="ts"]'); if (!s) return; const j = +s.id.slice(2), f = filas[j];
    f.sel = s.value; const d = destino(f.sel); f.ya = !!d?.ok;
    const box = document.querySelector(`[data-fj="${j}"]`); box.outerHTML = pinta(f);
    const c = document.querySelector(`[data-tk="${j}"]`); if (c) c.checked = !!f.sel && !f.ya;
  };
  $('#tok').onclick = async () => {
    const cambios = [], nuevosAlias = [];
    for (const f of filas) {
      if (!document.querySelector(`[data-tk="${f.j}"]`)?.checked) continue;
      const d = destino($('#ts' + f.j).value); if (!d) continue;
      const [b, bu] = base($('#tq' + f.j).value, $('#tu' + f.j).value);
      cambios.push({ i: d.i, nuevo: d.nuevo, cant: b, u: bu, via: 'tic', sumar: true });
      nuevosAlias.push({ texto: f.nombre, clave: clave(d.n), n: d.n, actualizado: new Date().toISOString() });
    }
    if (!cambios.length) return toast('No hay nada marcado');
    if (await registrar(cambios)) {
      sb.from('ticket_alias').upsert(nuevosAlias).then(() => { });
      sb.from('tickets').insert({ semana: wid(), lineas: filas.map(f => ({ t: f.t, precio: f.precio })), total: Math.round(filas.reduce((s, f) => s + f.precio, 0) * 100) / 100 }).then(() => { });
      closeS(); toast(cambios.length + ' productos apuntados');
    }
  };
}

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
let lock = null, salirCocina = null;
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
  const cerrar = () => { box.hidden = true; box.innerHTML = ''; try { lock && lock.release() } catch (_) { } lock = null; salirCocina = null };
  const salir = () => { cerrar(); if (history.state?.cocina) { saltarPop++; history.back() } };
  salirCocina = cerrar; history.pushState({ cocina: 1 }, '');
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
  const hoy = new Date(), prox = [...Array(7)].map((_, i) => addD(hoy, i));
  const tono = i => ['verde', 'cobalto', 'granada', 'ocre'][i % 4];
  const resumen = p => { const f = prox.map(d => { const e = estadoDia(p.id, ymd(d)); return e ? `${DIAS[(d.getDay() + 6) % 7].slice(0, 3).toLowerCase()}${e === 'dia' ? '' : e === 'comida' ? ' (comida)' : ' (cena)'}` : '' }).filter(Boolean); return p.activo === false ? 'No vive en casa' : f.length ? 'Fuera: ' + f.join(', ') : 'Come en casa toda la semana' };
  const fam = S.fotos['familia.jpg'];
  return `<div class="familia${fam ? ' con' : ''}">${fam ? `<img src="${esc(fam)}" alt="Foto de la familia">` : `<div class="sin">${S.personas.map((p, i) => `<span class="av ${tono(i)}">${esc((p.nombre || '?')[0])}</span>`).join('')}</div>`}<label class="foto-btn">${fam ? 'Cambiar foto' : 'Poner foto de familia'}<input type="file" accept="image/*" data-foto="familia" hidden></label></div>
  <h2 class="titulo">Quién come en casa</h2><p class="sub">Toca a cada uno para ver lo que no le gusta, su salud y marcar los días que no come o no cena en casa.</p>
  <div class="caras">${S.personas.map((p, i) => { const f = S.fotos[p.id + '.jpg']; return `<button class="cara" data-persona="${esc(p.id)}">${f ? `<img src="${esc(f)}" alt="">` : `<span class="av ${tono(i)}">${esc((p.nombre || '?')[0])}</span>`}<b>${esc(p.nombre)}</b><small>${esc(resumen(p))}</small></button>` }).join('')}</div>
  ${S.admin ? `<details class="bloque"><summary><b>Quién puede entrar</b></summary><p class="note" style="margin-top:8px">Su cuenta de Google. Además hay que añadirla en Google Cloud: pídeselo a Claude.</p><div id="miembros" style="margin-top:10px"></div><form id="addm"><div class="grid"><input type="text" id="mn" placeholder="Nombre"><input type="text" id="me" placeholder="correo@gmail.com"></div><button class="btn p s" style="margin-top:10px">Añadir</button></form></details>` : ''}
  <div class="acts"><button class="btn s" id="salir">Cerrar sesión</button></div>`;
}
async function pintarMiembros() {
  const box = $('#miembros'); if (!box) return;
  const { data } = await sb.from('miembros').select('*').order('creado');
  box.innerHTML = (data || []).map(m => `<p style="margin:4px 0"><b>${esc(m.nombre)}</b> <span class="note">${esc(m.email)}${m.rol === 'admin' ? ' · administra' : ''}</span></p>`).join('');
}
/* ausencias: qué come cada uno */
function estadoDia(id, f) { const c = S.ausencias.some(a => a.persona === id && a.fecha === f && a.momento === 'comida'), n = S.ausencias.some(a => a.persona === id && a.fecha === f && a.momento === 'cena'); return c && n ? 'dia' : c ? 'comida' : n ? 'cena' : '' }
const ausente = (id, f, m) => S.ausencias.some(a => a.persona === id && a.fecha === f && a.momento === m);
const comen = (f, m) => activos().filter(p => !ausente(p.id, f, m));
const SIG = { '': 'comida', comida: 'cena', cena: 'dia', dia: '' };
async function cambiarDia(id, f) {
  const sig = SIG[estadoDia(id, f)], quiero = sig === 'dia' ? ['comida', 'cena'] : sig ? [sig] : [];
  S.ausencias = S.ausencias.filter(a => !(a.persona === id && a.fecha === f)).concat(quiero.map(m => ({ persona: id, fecha: f, momento: m })));
  pintarCal(id);
  const { error: e1 } = await sb.from('ausencias').delete().eq('persona', id).eq('fecha', f);
  const { error: e2 } = quiero.length ? await sb.from('ausencias').insert(quiero.map(m => ({ persona: id, fecha: f, momento: m }))) : { error: null };
  if (e1 || e2) { toast('No se pudo guardar. Prueba otra vez.'); await cargar('ausencias'); pintarCal(id) }
}
let calIni = null;
function pintarCal(id) {
  const box = $('#cal'); if (!box) return;
  const hoy = ymd(new Date()), ini = calIni || mon(new Date()), dias = [...Array(28)].map((_, i) => addD(ini, i));
  box.innerHTML = `<div class="cal-cab"><button type="button" class="icon" data-calmov="-28" aria-label="Semanas anteriores"${ymd(ini) <= ymd(mon(new Date())) ? ' disabled' : ''}>‹</button><b>${esc(dias[0].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }))} – ${esc(dias[27].toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }))}</b><button type="button" class="icon" data-calmov="28" aria-label="Semanas siguientes">›</button></div>
  <div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span class="dn">${d}</span>`).join('')}${dias.map(d => { const f = ymd(d), e = estadoDia(id, f), pas = f < hoy; return `<button type="button" class="dia-c e-${e || 'casa'}${f === hoy ? ' hoy' : ''}" data-cal="${f}"${pas ? ' disabled' : ''} aria-label="${esc(d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}: ${{ '': 'come y cena en casa', comida: 'no come en casa', cena: 'no cena en casa', dia: 'fuera todo el día' }[e]}"><span>${d.getDate()}</span></button>` }).join('')}</div>
  <div class="leyenda"><span><i class="e-casa"></i>En casa</span><span><i class="e-comida"></i>No come</span><span><i class="e-cena"></i>No cena</span><span><i class="e-dia"></i>Fuera todo el día</span></div>`;
  box.onclick = e => { const m = e.target.closest('[data-calmov]'); if (m) { calIni = addD(calIni || mon(new Date()), +m.dataset.calmov); return pintarCal(id) } const b = e.target.closest('[data-cal]'); if (b) cambiarDia(id, b.dataset.cal) };
}
function verPersona(id) {
  const p = P(id); if (!p) return; calIni = null;
  const i = S.personas.indexOf(p), f = S.fotos[p.id + '.jpg'];
  openS(`<div class="perfil">${f ? `<img src="${esc(f)}" alt="">` : `<span class="av ${['verde', 'cobalto', 'granada', 'ocre'][i % 4]}">${esc((p.nombre || '?')[0])}</span>`}<div><h2>${esc(p.nombre)}</h2><label class="enlace">${f ? 'Cambiar foto' : 'Poner foto'}<input type="file" accept="image/*" data-foto="${esc(p.id)}" hidden></label></div></div>
  <div class="sec"><span>Días fuera de casa</span></div><p class="note">Toca un día para cambiarlo: no come → no cena → fuera todo el día → en casa. La lista de la compra y lo que se gasta en casa lo tienen en cuenta.</p>
  <div id="cal" class="bloque" style="margin-top:8px"></div>
  <form id="fp" data-p="${esc(p.id)}"><div class="sec"><span>Gustos y salud</span></div>
  <label>No le gusta (separado por comas)<input type="text" name="evita" value="${esc(p.evita || '')}" placeholder="Ej.: paella, coliflor"></label>
  <label style="margin-top:10px">Salud y notas<textarea name="patologias" placeholder="Enfermedades, alergias, indicaciones del médico…">${esc(p.patologias || '')}</textarea></label>
  ${S.admin ? `<details class="ajustes"><summary>Ajustes de ración</summary><p class="note" style="margin:8px 0">Solo los ve Alejandro. 1 es una ración normal; 0,8 es un 20 % menos.</p><div class="grid"><label>Hidratos<input type="number" step="0.05" name="fh" value="${esc(p.fh ?? 1)}"></label><label>Proteína<input type="number" step="0.05" name="fp" value="${esc(p.fp ?? 1)}"></label><label>Peso (kg)<input type="number" step="0.1" name="peso" value="${esc(p.peso ?? '')}"></label><label>Nombre<input type="text" name="nombre" value="${esc(p.nombre)}"></label></div><label class="check"><input type="checkbox" name="activo"${p.activo !== false ? ' checked' : ''}>Vive y come en casa</label></details>` : ''}
  <div class="acts" style="margin-top:14px"><button class="btn p">Guardar</button><button type="button" class="btn" data-close>Cerrar</button></div></form>`);
  pintarCal(id);
  $('#fp').onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target);
    const body = { evita: fd.get('evita') || '', patologias: fd.get('patologias') || '', actualizado: new Date().toISOString() };
    if (S.admin) Object.assign(body, { nombre: fd.get('nombre') || p.nombre, peso: fd.get('peso') ? +fd.get('peso') : null, fh: +fd.get('fh') || 1, fp: +fd.get('fp') || 1, activo: fd.get('activo') === 'on' });
    if (await guardar(sb.from('personas').update(body).eq('id', p.id), 'Guardado')) { closeS(); await cargar('personas'); render() }
  };
}
/* fotos: se reducen en el móvil antes de subirlas */
async function subirFoto(nombre, file) {
  try {
    const img = await createImageBitmap(file), lado = nombre === 'familia' ? 1400 : 600, k = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    toast('Subiendo foto…');
    const { error } = await sb.storage.from('fotos').upload(nombre + '.jpg', blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '60' });
    if (error) throw error;
    await cargar('fotos'); render(); if (!$('#sheet').hidden && nombre !== 'familia') verPersona(nombre); toast('Foto guardada');
  } catch (err) { console.error(err); toast('No se pudo subir la foto') }
}

/* ---------- salud ---------- */
const M = () => S.metas || {};
function metaPasos(f) { const m = M(), d = (new Date(f) - new Date(m.fecha_inicio || f)) / 864e5; return d < 30 ? +m.pasos_inicio || 7000 : d < 60 ? Math.round(((+m.pasos_inicio || 7000) + (+m.pasos_final || 9000)) / 2) : +m.pasos_final || 9000 }
const minutos = hm => { const [h, m] = String(hm || '00:30').split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + (m || 0) };
function cama(f) { const s = S.sueno.filter(x => ymd(new Date(x.fin)) === f && +x.valor >= 2700).sort((a, b) => b.valor - a.valor)[0]; return s ? new Date(s.inicio) : null }
function diaSalud(f) { return S.salud.find(x => x.fecha === f) || { fecha: f, habitos: {}, comidas: {} } }
const diaSel = () => S.sdia === 'ayer' ? ymd(addD(new Date(), -1)) : ymd(new Date());

/* --- comida: calorías y macros de lo que come Alejandro --- */
const yo = () => S.personas.find(p => p.id === 'alejandro') || S.personas[0] || { fh: 1, fp: 1 };
function nutri(n) { const k = clave(n), p = Object.values(S.productosNutri).find(x => x.clave === k); if (p) return { u: 'g', kcal: +p.kcal, prot: +p.proteinas || 0, hc: +p.hidratos || 0, grasa: +p.grasas || 0 }; return S.alimentos[k] || null }
const CERO = () => ({ kcal: 0, prot: 0, hc: 0, grasa: 0 });
const suma = (a, b, k = 1) => ({ kcal: a.kcal + (b.kcal || 0) * k, prot: a.prot + (b.prot || 0) * k, hc: a.hc + (b.hc || 0) * k, grasa: a.grasa + (b.grasa || 0) * k });
// lo que lleva una ración de Alejandro de un plato
function racion(r) {
  let t = CERO(); const p = yo();
  for (const g of r.ingredientes || []) {
    if (!(+g.g > 0)) continue; const a = nutri(g.n); if (!a) continue;
    let cant = +g.g * factor(p, g.grupo);
    if (g.u === 'cda') cant *= 10; else if (g.u === 'diente') cant *= 4;
    t = suma(t, a, a.u === 'ud' ? (g.u === 'ud' ? cant : cant / 50) : cant / 100);
  }
  return t;
}
const RAPIDOS = [
  ['desayuno', 'Vaso de leche de avena (250 ml)', 112, 1.5, 17, 4], ['desayuno', 'Nesquik (2 cucharaditas)', 57, 0.6, 12, 0.5], ['desayuno', '2 tostadas con tomate y aceite', 125, 3, 15, 6],
  ['desayuno', 'Jamón en la tostada (20 g)', 48, 6, 0, 2.6], ['merienda', 'Bocadillo de jamón con aceite', 348, 19, 40, 11], ['merienda', '4 galletas María', 110, 1.8, 18, 3.3],
  ['merienda', 'Trozo de bizcocho casero', 230, 4, 32, 10], ['merienda', 'Pieza de fruta', 70, 0.5, 16, 0.2], ['merienda', 'Yogur natural', 60, 4, 5, 3]];
const FUERA = [['Algo ligero', 500, 30, 50, 18], ['Menú normal', 750, 35, 80, 28], ['Comida copiosa', 1100, 45, 110, 50]];
function diaComida(f) {
  const d = diaSalud(f), c = d.comidas || {}, i = (new Date(f + 'T12:00').getDay() + 6) % 7, semana = ymd(mon(new Date(f + 'T12:00')));
  const mn = S.menusPas.find(m => m.semana === semana) || (semana === wid() ? S.menu : null);
  const filas = [];
  for (const m of ['comida', 'cena']) {
    const r = mn ? R((mn.dias[i] || {})[m]) : null, fuera = ausente('alejandro', f, m) || (r && noCome(yo(), r));
    const x = c[m] ?? (fuera ? 0 : 1), ext = c[m + '_fuera'];
    filas.push({ m, r, x, fuera, ext, n: r ? racion(r) : CERO() });
  }
  let tot = CERO();
  for (const fl of filas) { tot = suma(tot, fl.n, fl.x); if (fl.ext) tot = suma(tot, fl.ext) }
  for (const o of c.otros || []) tot = suma(tot, o);
  return { filas, otros: c.otros || [], tot };
}
function objetivo() { const m = M(); return { kcal: +m.kcal || 1950, prot: +m.prot || 140, grasa: +m.grasa || 60, hc: Math.max(0, Math.round(((+m.kcal || 1950) - (+m.prot || 140) * 4 - (+m.grasa || 60) * 9) / 4)) } }
function barraMacro(nombre, v, meta, color) { const p = Math.min(1.2, v / meta); return `<div class="macro"><span>${nombre}</span><div class="mb"><i style="width:${Math.min(100, p * 100)}%;background:var(--${color})"></i></div><b>${N(v, 0)}<small> / ${N(meta, 0)} g</small></b></div>` }

/* --- objetivos del día: solo lo que depende de ti --- */
const OBJ = [['pasos', 'Pasos', 'auto'], ['cama', 'A la cama a su hora', 'auto'], ['kcal', 'Calorías en tu objetivo', 'auto'], ['dulces', 'Sin dulces ni refrescos', 'manual'], ['picar', 'Sin picar entre horas', 'manual']];
function objetivoHecho(f, k) {
  const d = diaSalud(f), h = d.habitos || {};
  const hoy = f === ymd(new Date());
  if (k === 'pasos') return +d.pasos > 0 ? (+d.pasos >= metaPasos(f) ? true : hoy ? null : false) : null;
  if (k === 'cama') { const c = cama(f); return c ? (c.getHours() < 12 ? c.getHours() + 24 : c.getHours()) * 60 + c.getMinutes() <= minutos(M().cama) : null }
  if (k === 'kcal') { const t = diaComida(f).tot.kcal, o = objetivo().kcal; if (t > o * 1.08) return false; return t > 300 && !hoy ? true : null }
  return h[k] === undefined || h[k] === null ? null : !!h[k];
}
const nObj = f => OBJ.filter(o => objetivoHecho(f, o[0]) === true).length;
function racha(k) { let n = 0; for (let i = 0; i < 60; i++) { const v = objetivoHecho(ymd(addD(new Date(), -i)), k); if (v === true) n++; else if (i === 0 && v === null) continue; else break } return n }

/* --- deporte: sesiones en casa y con la uni (salud.habitos.deporte_t y deporte_min) --- */
const DEPORTES = ['Capoeira', 'Salsa', 'Pádel', 'Vóley', 'Movilidad', 'Otro'], MINUTOS = [15, 20, 30, 45, 60, 90], SESIONES_SEMANA = 3;
const minDeporte = f => +(diaSalud(f).habitos || {}).deporte_min || 0;
function sesionesSemana(f) { const l = mon(new Date(f + 'T12:00')); return [...Array(7)].filter((_, i) => minDeporte(ymd(addD(l, i))) >= 15).length }

/* --- sesiones guiadas (datos en deporte.js) ---
   Se guarda en salud.habitos: sesiones [{id, n, ini, fin, min, rpe, nota, hechos, de}] y mov {id: {v, nota}}.
   v: 1 me cuesta, 2 regular, 3 me sale. La sesión a medias vive en localStorage («entreno»). */
const MOVI = Object.fromEntries(MOVS.map(m => [m.id, m]));
const NIVEL = [[1, '😣', 'Me cuesta'], [2, '😐', 'Regular'], [3, '😊', 'Me sale']];
const hm = d => new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
function historialMov() {
  const r = {};
  for (const d of [...S.salud].sort((a, b) => a.fecha < b.fecha ? 1 : -1)) for (const [id, x] of Object.entries((d.habitos || {}).mov || {})) if (x && x.v) (r[id] ||= []).push({ fecha: d.fecha, ...x });
  return r;
}
const leerEntreno = () => { try { return JSON.parse(localStorage.getItem('entreno')) } catch (_) { return null } };
const guardarEntrenoLocal = E => localStorage.setItem('entreno', JSON.stringify(E));
function elegirSesion() {
  const E = leerEntreno(), ses = E && SESIONES.find(x => x.id === E.id);
  openS(`<h2>Sesión guiada</h2><p class="sub" style="margin-top:6px">Elige qué vas a hacer. Cada bloque trae su tiempo, cómo se hace, qué músculos trabajas y su vídeo.</p>
  ${ses ? `<button class="fila-r" data-ses="${esc(ses.id)}" data-seguir="1"><span><span class="n">Seguir: ${esc(ses.n)}</span><br><span class="note">Empezada${E.ini ? ' a las ' + hm(E.ini) : ''}</span></span><span class="q">Seguir</span></button>` : ''}
  <div class="lista">${SESIONES.map(x => `<button class="fila-r" data-ses="${esc(x.id)}"><span><span class="n">${esc(x.n)}</span><br><span class="tag">${esc(x.tipo)}</span></span><span class="q">${x.bloques.reduce((a, b) => a + b.min, 0)} min</span></button>`).join('')}</div>`);
  $('#panel').onclick = e => { const b = e.target.closest('[data-ses]'); if (!b) return; closeS(); entrenar(b.dataset.ses, !!b.dataset.seguir) };
}
let reloj = null;
async function entrenar(id, seguir) {
  const ses = SESIONES.find(x => x.id === id); if (!ses) return;
  let E = seguir && leerEntreno()?.id === id ? leerEntreno() : { id, ini: null, b: 0, hechos: [], mov: {}, fin: null, resta: ses.bloques[0].min * 60 };
  guardarEntrenoLocal(E);
  const box = $('#cocina'); box.classList.add('entreno');
  try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen') } catch (_) { lock = null }
  const pitido = () => { try { navigator.vibrate?.([300, 150, 300]); const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + .4) } catch (_) { } };
  const tic = () => {
    if (!E.fin) return; const s = Math.round((E.fin - Date.now()) / 1000), el = $('#crono');
    if (el) el.textContent = mmss(s);
    if (s <= 0) { E.fin = null; E.resta = 0; guardarEntrenoLocal(E); pitido(); toast('Se acabó el tiempo del bloque'); draw() }
  };
  const parar = () => { clearInterval(reloj); reloj = null };
  const arrancar = () => { if (!E.ini) E.ini = Date.now(); E.fin = Date.now() + (E.resta || ses.bloques[E.b].min * 60) * 1000; guardarEntrenoLocal(E); parar(); reloj = setInterval(tic, 1000); draw() };
  const pausar = () => { if (E.fin) E.resta = Math.max(0, Math.round((E.fin - Date.now()) / 1000)); E.fin = null; guardarEntrenoLocal(E); parar(); draw() };
  const irA = i => { parar(); E.b = i; E.fin = null; E.resta = ses.bloques[i].min * 60; guardarEntrenoLocal(E); draw(); box.querySelector('.eb.abierto')?.scrollIntoView({ block: 'start' }) };
  const filaMov = mid => { const m = MOVI[mid], x = E.mov[mid] || {}; if (!m) return ''; return `<div class="em"><div class="emn">${m.v ? `<a href="${esc(m.v)}" target="_blank" rel="noopener">${esc(m.n)}</a>` : esc(m.n)}</div><div class="niv">${NIVEL.map(([v, e, t]) => `<button data-mv="${esc(mid)}|${v}" aria-pressed="${x.v === v}"><span aria-hidden="true">${e}</span>${t}</button>`).join('')}</div><input type="text" data-mn="${esc(mid)}" value="${esc(x.nota || '')}" placeholder="Nota (qué falla, qué sale mejor…)"></div>` };
  const bloque = (b, i) => {
    const ab = i === E.b, ok = E.hechos.includes(i);
    return `<div class="eb${ab ? ' abierto' : ''}${ok ? ' ok' : ''}"><button class="ebh" data-ir="${i}"><span class="ebn">${ok ? '✓' : i + 1}</span><span class="ebt">${esc(b.t)}</span><span class="ebm">${b.min} min</span></button>
    ${ab ? `<div class="ebc">
      <div class="crono"><b id="crono">${mmss(E.fin ? Math.round((E.fin - Date.now()) / 1000) : E.resta ?? b.min * 60)}</b>${E.fin ? '<button class="btn" data-pausa="1">Pausar</button>' : `<button class="btn p" data-go="1">${E.resta < b.min * 60 && E.resta > 0 ? 'Seguir' : 'Empezar'}</button>`}<button class="btn s" data-reini="1">Reiniciar</button></div>
      <h4>Cómo se hace</h4><ol>${b.como.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      ${b.trabaja ? `<h4>Qué trabajas</h4><p>${esc(b.trabaja)}</p>` : ''}
      ${b.notar ? `<h4>Qué debes notar</h4><p>${esc(b.notar)}</p>` : ''}
      ${b.parar ? `<p class="ojo-p"><b>Para o cambia si:</b> ${esc(b.parar)}</p>` : ''}
      ${(b.videos || []).length ? `<h4>Vídeos</h4><div class="vids">${b.videos.map(([t, u]) => `<a class="vid" href="${esc(u)}" target="_blank" rel="noopener">▶ ${esc(t)}</a>`).join('')}</div>` : ''}
      ${(b.movs || []).length ? `<h4>¿Cómo te ha salido?</h4>${b.movs.map(filaMov).join('')}` : ''}
      <button class="btn v ancho" data-hecho="${i}" style="margin-top:14px">${i < ses.bloques.length - 1 ? 'Bloque hecho, al siguiente' : 'Bloque hecho'}</button>
    </div>` : ''}</div>`;
  };
  const draw = () => {
    const tot = ses.bloques.reduce((a, b) => a + b.min, 0);
    box.innerHTML = `<div class="top"><h3>${esc(ses.n)}</h3><button class="icon" id="salirc" style="width:48px;height:48px" aria-label="Salir (se guarda para seguir luego)">${ICON.cerrar}</button></div>
    <div class="barra"><i style="width:${E.hechos.length / ses.bloques.length * 100}%"></i></div>
    <p class="note" style="margin:8px 0 4px">${E.ini ? `Empezaste a las <b>${hm(E.ini)}</b> · ` : ''}${E.hechos.length} de ${ses.bloques.length} bloques · unos ${tot} min</p>
    ${ses.aviso ? `<p class="ojo-p">${esc(ses.aviso)}</p>` : ''}
    <div class="ebs">${ses.bloques.map(bloque).join('')}</div>
    <button class="btn p ancho" id="terminar" style="margin-top:16px">Terminar sesión</button>`;
    $('#salirc').onclick = salir; $('#terminar').onclick = terminar;
  };
  box.onclick = e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.ir !== undefined) { const i = +d.ir; if (i !== E.b) irA(i); return }
    if (d.go) return arrancar();
    if (d.pausa) return pausar();
    if (d.reini) { parar(); E.fin = null; E.resta = ses.bloques[E.b].min * 60; guardarEntrenoLocal(E); return draw() }
    if (d.hecho !== undefined) { const i = +d.hecho; if (!E.hechos.includes(i)) E.hechos.push(i); if (!E.ini) E.ini = Date.now(); if (i < ses.bloques.length - 1) irA(i + 1); else { parar(); E.fin = null; guardarEntrenoLocal(E); terminar() } return }
    if (d.mv) { const [mid, v] = d.mv.split('|'); const x = E.mov[mid] || {}; E.mov[mid] = { ...x, v: x.v === +v ? null : +v }; guardarEntrenoLocal(E); return draw() }
  };
  box.onchange = e => { const i = e.target.closest('[data-mn]'); if (!i) return; const mid = i.dataset.mn; E.mov[mid] = { ...(E.mov[mid] || {}), nota: i.value.trim() }; guardarEntrenoLocal(E) };
  const cerrar = () => { parar(); box.hidden = true; box.innerHTML = ''; box.classList.remove('entreno'); box.onclick = box.onchange = null; try { lock && lock.release() } catch (_) { } lock = null; salirCocina = null };
  const salir = () => { cerrar(); if (history.state?.cocina) { saltarPop++; history.back() } };
  function terminar() {
    parar(); const ini = E.ini ? new Date(E.ini) : new Date(Date.now() - ses.bloques.reduce((a, b) => a + b.min, 0) * 6e4);
    box.innerHTML = `<div class="top"><h3>¿Qué tal ha ido?</h3><button class="icon" id="volverc" style="width:48px;height:48px" aria-label="Volver a la sesión">${ICON.cerrar}</button></div>
    <form id="ffin" class="bloque" style="margin-top:14px"><p class="note">${esc(ses.n)} · ${E.hechos.length} de ${ses.bloques.length} bloques</p>
    <div class="grid" style="margin-top:10px"><label>Empezaste<input type="time" id="fini" value="${hm(ini)}"></label><label>Terminaste<input type="time" id="ffn" value="${hm(new Date())}"></label></div>
    <p class="note" style="margin-top:12px">¿Cómo de dura? (1 muy suave, 10 a tope)</p><div class="chips">${[...Array(10)].map((_, i) => `<button type="button" data-rpe="${i + 1}" aria-pressed="false">${i + 1}</button>`).join('')}</div>
    <label style="display:block;margin-top:12px">Nota (cómo te has sentido, qué mejorar)<input type="text" id="fnt" placeholder="Opcional"></label>
    <button class="btn v ancho" style="margin-top:16px">Guardar sesión</button></form>`;
    let rpe = null;
    box.onclick = e => { const b = e.target.closest('[data-rpe]'); if (b) { rpe = +b.dataset.rpe; box.querySelectorAll('[data-rpe]').forEach(x => x.setAttribute('aria-pressed', x === b)) } if (e.target.closest('#volverc')) { box.onclick = null; entrenar(id, true) } };
    $('#ffin').onsubmit = async e => {
      e.preventDefault();
      const f = ymd(ini), [h1, m1] = $('#fini').value.split(':').map(Number), [h2, m2] = $('#ffn').value.split(':').map(Number);
      let min = (h2 * 60 + m2) - (h1 * 60 + m1); if (min < 0) min += 1440; if (!(min > 0)) return toast('Revisa las horas');
      const hab = diaSalud(f).habitos || {}, mov = { ...(hab.mov || {}) };
      for (const [k, v] of Object.entries(E.mov)) if (v && (v.v || v.nota)) mov[k] = v;
      const reg = { id: ses.id, n: ses.n, ini: $('#fini').value, fin: $('#ffn').value, min, rpe, nota: $('#fnt').value.trim() || null, hechos: E.hechos.length, de: ses.bloques.length };
      localStorage.removeItem('entreno'); salir();
      await guardarSalud(f, { habitos: { deporte_t: [...new Set([...(hab.deporte_t || []), ses.tipo])], deporte_min: (+hab.deporte_min || 0) + min, sesiones: [...(hab.sesiones || []), reg], mov } });
      toast('Sesión guardada');
    };
  }
  salirCocina = cerrar; history.pushState({ cocina: 1 }, '');
  box.hidden = false; draw();
  if (E.fin) reloj = setInterval(tic, 1000);
}
function verMovs(abierto) {
  const H = historialMov(), f = diaSel();
  const fila = m => { const u = (H[m.id] || [])[0], nv = u && NIVEL.find(x => x[0] === u.v); return `<button class="fila-r" data-mov="${esc(m.id)}"><span><span class="n">${esc(m.n)}</span>${u?.nota ? `<br><span class="note">${esc(u.nota)}</span>` : ''}</span><span class="q">${nv ? `${nv[1]} ${nv[2]}` : 'Sin probar'}</span></button>` };
  const detalle = m => { const hs = H[m.id] || [], u = hs[0] || {}; return `<div class="bloque" style="margin-top:12px"><h3>${esc(m.n)}</h3><p style="margin-top:8px">${esc(m.tip)}</p>${m.v ? `<a class="vid" href="${esc(m.v)}" target="_blank" rel="noopener" style="margin-top:10px">▶ Ver vídeo</a>` : ''}
    <p class="note" style="margin-top:12px">¿Cómo te sale ${f === ymd(new Date()) ? 'hoy' : 'ayer'}?</p><div class="niv">${NIVEL.map(([v, e, t]) => `<button data-mv="${v}" aria-pressed="${u.fecha === f && u.v === v}"><span aria-hidden="true">${e}</span>${t}</button>`).join('')}</div>
    <input type="text" id="mvn" placeholder="Nota (qué falla, qué sale mejor…)" value="${esc(u.fecha === f ? u.nota || '' : '')}" style="margin-top:8px">
    ${hs.length ? `<p class="note" style="margin-top:12px">Historial</p>${hs.slice(0, 6).map(x => `<p class="hist">${esc(fmtD(new Date(x.fecha + 'T12:00')))} · ${(NIVEL.find(n => n[0] === x.v) || [])[1] || ''} ${(NIVEL.find(n => n[0] === x.v) || [])[2] || ''}${x.nota ? ` · ${esc(x.nota)}` : ''}</p>`).join('')}` : ''}</div>` };
  const m0 = abierto && MOVI[abierto];
  const grupos = [...new Set(MOVS.map(m => m.g))];
  const cuenta = v => MOVS.filter(m => (H[m.id] || [])[0]?.v === v).length;
  openS(`<h2>Mis movimientos</h2><p class="sub" style="margin-top:6px">${cuenta(3)} te salen, ${cuenta(2)} regular y ${cuenta(1)} te cuestan. Toca uno para ver cómo se hace y apuntar cómo te sale.</p>
  ${m0 ? detalle(m0) : ''}
  ${grupos.map(g => `<div class="sec"><span>${esc(g)}</span></div><div class="lista">${MOVS.filter(m => m.g === g).map(fila).join('')}</div>`).join('')}`);
  const guardarMov = async (cambio) => { const hab = diaSalud(f).habitos || {}, prev = (hab.mov || {})[abierto] || {}; await guardarSalud(f, { habitos: { mov: { ...(hab.mov || {}), [abierto]: { ...prev, ...cambio } } } }); verMovs(abierto) };
  $('#panel').onclick = e => {
    const r = e.target.closest('[data-mov]'); if (r) return verMovs(r.dataset.mov === abierto ? null : r.dataset.mov);
    const b = e.target.closest('[data-mv]'); if (b && abierto) { const prev = ((diaSalud(f).habitos || {}).mov || {})[abierto] || {}, v = +b.dataset.mv; return guardarMov({ v: prev.v === v ? null : v }) }
  };
  $('#panel').onchange = e => { if (e.target.id === 'mvn' && abierto) guardarMov({ nota: e.target.value.trim() || null }) };
}

/* --- barriga --- */
const SINT = ['Ardor', 'Hinchazón o gases', 'Dolor de tripa', 'Diarrea', 'Estreñimiento', 'Náuseas'], CUANDO = ['Al levantarme', 'Después de comer', 'Después de cenar', 'Por la noche'];
// platos que más se repiten antes de los días con molestias
function pistas() {
  const malos = S.salud.filter(x => (x.habitos || {}).barriga >= 2 && x.fecha >= ymd(addD(new Date(), -90)));
  if (malos.length < 3) return { malos: malos.length, lista: [] };
  const plato = (f, m) => { const dt = new Date(f + 'T12:00'), mn = S.menusPas.find(x => x.semana === ymd(mon(dt))); return mn ? (mn.dias[(dt.getDay() + 6) % 7] || {})[m] : null };
  const veces = {}, total = {};
  for (let i = 0; i < 90; i++) { const f = ymd(addD(new Date(), -i)); for (const m of ['comida', 'cena']) { const r = plato(f, m); if (r && !ausente('alejandro', f, m)) total[r] = (total[r] || 0) + 1 } }
  for (const d of malos) {
    const h = d.habitos || {}, cu = h.barriga_c || [], f = d.fecha, ayer = ymd(addD(new Date(f + 'T12:00'), -1)), cand = new Set();
    if (!cu.length || cu.includes('Al levantarme') || cu.includes('Por la noche')) cand.add(plato(ayer, 'cena'));
    if (!cu.length || cu.includes('Después de comer')) cand.add(plato(f, 'comida'));
    if (!cu.length || cu.includes('Después de cenar') || cu.includes('Por la noche')) cand.add(plato(f, 'cena'));
    cand.forEach(r => { if (r) veces[r] = (veces[r] || 0) + 1 });
  }
  return { malos: malos.length, lista: Object.entries(veces).filter(([, v]) => v >= 2).map(([r, v]) => ({ r: R(r), v, t: total[r] || v })).filter(x => x.r && x.v / x.t >= 0.5).sort((a, b) => b.v - a.v).slice(0, 4) };
}

/* --- gráficas --- */
function anillo(v, max, color, centro, pie) {
  const p = Math.max(0, Math.min(1, (+v || 0) / max)), r = 34, c = 2 * Math.PI * r;
  return `<div class="anillo"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--linea)" stroke-width="9"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--${color})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 42 42)"/></svg><b>${centro}</b><small>${pie}</small></div>`;
}
function barras(dias, val, meta, color, fmt) {
  const W = 340, H = 120, n = dias.length, bw = W / n, vs = dias.map(val), max = Math.max(meta * 1.25, ...vs.map(v => +v || 0)), y = v => H - 18 - (H - 30) * v / max;
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fmt.label)}">${vs.map((v, i) => v ? `<rect x="${i * bw + 3}" y="${y(+v)}" width="${bw - 6}" height="${H - 18 - y(+v)}" rx="4" fill="var(--${fmt.ok ? (fmt.ok(+v) ? color : 'linea-f') : (+v >= meta ? color : 'linea-f')})"/>` : `<rect x="${i * bw + 3}" y="${H - 20}" width="${bw - 6}" height="2" fill="var(--linea)"/>`).join('')}
  <line x1="0" x2="${W}" y1="${y(meta)}" y2="${y(meta)}" stroke="var(--tinta)" stroke-dasharray="4 4" opacity=".5"/><text x="${W - 2}" y="${y(meta) - 4}" text-anchor="end" font-size="11" fill="var(--suave)">${esc(fmt.meta(meta))}</text>
  ${dias.map((d, i) => i % 2 === n % 2 ? '' : `<text x="${i * bw + bw / 2}" y="${H - 4}" text-anchor="middle" font-size="10" fill="var(--suave)">${'LMXJVSD'[(d.getDay() + 6) % 7]}</text>`).join('')}</svg>`;
}
function grafPeso() {
  const m = M(), pts = S.salud.filter(x => +x.peso > 0).map(x => ({ t: new Date(x.fecha + 'T12:00'), v: +x.peso })).sort((a, b) => a.t - b.t);
  const ini = { t: new Date((m.fecha_inicio || ymd(new Date())) + 'T12:00'), v: +m.peso_inicio || null };
  const todos = (ini.v && (!pts.length || pts[0].t > ini.t) ? [ini] : []).concat(pts);
  if (todos.length < 2) return '<p class="note">Pésate una o dos veces por semana (por la mañana, en ayunas) y aquí verás cómo bajas.</p>';
  const obj = +m.peso_obj || null, W = 340, H = 150, t0 = todos[0].t, t1 = new Date(Math.max(todos.at(-1).t, Date.now())), vs = todos.map(p => p.v).concat(obj ? [obj] : []);
  const lo = Math.floor(Math.min(...vs) - .5), hi = Math.ceil(Math.max(...vs) + .5), x = t => 30 + (W - 40) * (t - t0) / Math.max(1, t1 - t0), y = v => 10 + (H - 32) * (hi - v) / (hi - lo);
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del peso"><g font-size="11" fill="var(--suave)"><text x="0" y="${y(hi) + 4}">${hi}</text><text x="0" y="${y(lo) + 4}">${lo}</text><text x="30" y="${H - 4}">${esc(fmtD(t0))}</text><text x="${W - 4}" y="${H - 4}" text-anchor="end">${esc(fmtD(t1))}</text></g>
  ${obj ? `<line x1="30" x2="${W - 10}" y1="${y(obj)}" y2="${y(obj)}" stroke="var(--verde)" stroke-dasharray="5 4"/><text x="${W - 10}" y="${y(obj) - 5}" text-anchor="end" font-size="11" fill="var(--verde)">meta ${N(obj)} kg</text>` : ''}
  <polyline fill="none" stroke="var(--cobalto)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${todos.map(p => x(p.t) + ',' + y(p.v)).join(' ')}"/>${todos.map(p => `<circle cx="${x(p.t)}" cy="${y(p.v)}" r="3.5" fill="var(--cobalto)"/>`).join('')}</svg>`;
}
function ritmo() {
  const pts = S.salud.filter(x => +x.peso > 0 && x.fecha >= ymd(addD(new Date(), -28))).map(x => [(new Date(x.fecha) - Date.now()) / 6048e5, +x.peso]);
  if (pts.length < 3) return null;
  const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  return pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / (pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0) || 1);
}
const media = a => { const v = a.filter(x => x != null && x !== '' && +x > 0).map(Number); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null };

function vSalud() {
  if (!S.admin) return '<div class="vacio">Esta sección es privada.</div>';
  const m = M(), hoyD = new Date(), f = diaSel(), d = diaSalud(f), mp = metaPasos(f), c = cama(f);
  const dc = diaComida(f), ob = objetivo(), kcal = dc.tot.kcal;
  const ultimo = [...S.salud].filter(x => +x.peso > 0).sort((a, b) => a.fecha < b.fecha ? 1 : -1)[0];
  const r = ritmo(), pesoAct = ultimo ? +ultimo.peso : +m.peso_inicio, obj = +m.peso_obj, bajado = (+m.peso_inicio || pesoAct) - pesoAct, total = (+m.peso_inicio || pesoAct) - obj;
  const prog = total > 0 ? Math.max(0, Math.min(1, bajado / total)) : 0;
  const llegada = r && r < -0.05 && pesoAct > obj ? addD(new Date(), Math.round((pesoAct - obj) / -r * 7)) : null;
  const d14 = [...Array(14)].map((_, i) => addD(hoyD, i - 13)), s14 = d14.map(x => diaSalud(ymd(x)));
  const mPas = [media(s14.slice(0, 7).map(x => x.pasos)), media(s14.slice(7).map(x => x.pasos))], mSue = [media(s14.slice(0, 7).map(x => x.sueno)), media(s14.slice(7).map(x => x.sueno))];
  const k14 = d14.map(x => diaComida(ymd(x)).tot.kcal), mK = media(k14.slice(7).filter(v => v > 300));
  const flecha = (a, b) => a == null || b == null ? '' : `<span class="${a >= b ? 'sube' : 'baja'}">${a >= b ? '▲' : '▼'} ${N(Math.abs(a - b), a > 100 ? 0 : 1)}</span>`;
  const ultCintura = [...S.salud].filter(x => +x.cintura > 0).sort((a, b) => a.fecha < b.fecha ? 1 : -1)[0], ultFc = [...S.salud].filter(x => +x.fc > 0).sort((a, b) => a.fecha < b.fecha ? 1 : -1)[0];
  const h = d.habitos || {}, barriga = h.barriga, pi = pistas();
  const filaComida = fl => {
    const t = fl.m === 'comida' ? 'Comida' : 'Cena';
    if (fl.ext) return `<div class="cm"><div><small>${t} · fuera</small><b>${esc(fl.ext.n)}</b></div><span class="kc">${N(fl.ext.kcal, 0)} kcal</span><button class="icon x" data-cfuera="${fl.m}|" aria-label="Quitar">${ICON.cerrar}</button></div>`;
    if (!fl.r || fl.fuera && !fl.x) return `<div class="cm"><div><small>${t}</small><b>${fl.r && !ausente('alejandro', f, fl.m) ? esc(fl.r.nombre) + ' — no lo comes' : 'Fuera de casa'}</b></div><button class="btn s" data-cfue="${fl.m}">¿Qué comiste?</button></div>`;
    return `<div class="cm"><div><small>${t}</small><b>${esc(fl.r.nombre)}</b><span class="porc">${[[0, 'No'], [.5, '½'], [1, '1'], [1.5, '1½']].map(([v, l]) => `<button data-crac="${fl.m}|${v}" aria-pressed="${fl.x === v}">${l}</button>`).join('')}</span></div><span class="kc">${N(fl.n.kcal * fl.x, 0)} kcal</span></div>`;
  };
  return `<div class="seg"><button data-sdia="hoy" aria-pressed="${S.sdia !== 'ayer'}">Hoy</button><button data-sdia="ayer" aria-pressed="${S.sdia === 'ayer'}">Ayer</button></div>
  <div class="anillos">${anillo(d.pasos, mp, 'verde', d.pasos ? N(d.pasos / 1000, 1) + 'k' : '–', `pasos · meta ${N(mp / 1000, 1)}k`)}${anillo(d.sueno, +m.sueno || 7, 'cobalto', d.sueno ? N(d.sueno) + ' h' : '–', c ? `sueño · a la cama ${c.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : 'sueño')}${anillo(kcal, ob.kcal, kcal > ob.kcal * 1.08 ? 'granada' : 'ocre', N(kcal, 0), `kcal de ${N(ob.kcal, 0)}`)}</div>
  <p class="note centro">${d.fuente === 'reloj' ? 'Pasos y sueño llegan solos del reloj.' : 'Sin datos del reloj todavía para este día.'} <button class="enlace" data-sacc="corregir">Corregir a mano</button></p>
  ${S.consejo ? `<div class="consejo"><b>Esta semana</b><p>${esc(S.consejo.texto)}</p></div>` : ''}

  <div class="sec"><span>Lo que has comido</span><small>${N(kcal, 0)} de ${N(ob.kcal, 0)} kcal</small></div>
  <div class="bloque comidas">${barraMacro('Proteína', dc.tot.prot, ob.prot, 'granada')}${barraMacro('Hidratos', dc.tot.hc, ob.hc, 'ocre')}${barraMacro('Grasa', dc.tot.grasa, ob.grasa, 'cobalto')}
  ${dc.filas.map(filaComida).join('')}
  ${dc.otros.map((o, j) => `<div class="cm"><div><small>${esc({ desayuno: 'Desayuno', merienda: 'Merienda' }[o.mo] || 'Otro')}</small><b>${esc(o.n)}</b></div><span class="kc">${N(o.kcal, 0)} kcal</span><button class="icon x" data-cotro="${j}" aria-label="Quitar ${esc(o.n)}">${ICON.cerrar}</button></div>`).join('')}
  <div class="acts" style="margin:12px 0 0"><button class="btn s" data-cadd="desayuno">+ Desayuno</button><button class="btn s" data-cadd="merienda">+ Merienda</button><button class="btn s" data-cadd="otro">+ Otra cosa</button></div></div>
  <p class="note">La comida y la cena salen del menú con tu ración. Es una estimación; tu objetivo lo puedes ajustar en «Mis metas».</p>

  <div class="sec"><span>Objetivos de ${S.sdia === 'ayer' ? 'ayer' : 'hoy'}</span><small>${nObj(f)} de ${OBJ.length}</small></div>
  <div class="lista objs">${OBJ.map(([k, t, tipo]) => { const v = objetivoHecho(f, k), ra = racha(k); return `<${tipo === 'manual' ? `button data-obj="${k}"` : 'div'} class="ob ${v === true ? 'si' : v === false ? 'no' : ''}"><span class="ic">${v === true ? '✓' : v === false ? '✕' : '·'}</span><span class="t">${t}<small>${tipo === 'auto' ? (v === null ? (f === ymd(new Date()) ? 'se cierra al acabar el día' : 'sin datos') : 'automático') : 'toca para marcar'}</small></span>${ra > 1 ? `<span class="racha">${ra} días</span>` : ''}</${tipo === 'manual' ? 'button' : 'div'}>` }).join('')}</div>

  <div class="sec"><span>Deporte</span><small>${sesionesSemana(f)} de ${SESIONES_SEMANA} sesiones esta semana</small></div>
  <div class="bloque"><p class="note">¿Qué has hecho ${S.sdia === 'ayer' ? 'ayer' : 'hoy'}?</p><div class="chips">${DEPORTES.map(x => `<button data-dtipo="${esc(x)}" aria-pressed="${(h.deporte_t || []).includes(x)}">${x}</button>`).join('')}</div>
  <p class="note" style="margin-top:10px">¿Cuánto rato en total?</p><div class="chips">${MINUTOS.map(v => `<button data-dmin="${v}" aria-pressed="${+h.deporte_min === v}">${v} min</button>`).join('')}</div></div>
  ${(h.sesiones || []).map(x => `<div class="ses-hecha"><b>${esc(x.n)}</b><span>${esc(x.ini)}–${esc(x.fin)} · ${N(x.min, 0)} min${x.rpe ? ' · dureza ' + x.rpe : ''}</span>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</div>`).join('')}
  <div class="acts" style="margin-top:12px"><button class="btn p" data-ent="1">Empezar sesión guiada</button><button class="btn" data-movs="1">Mis movimientos</button></div>
  <p class="note">Cuenta como sesión a partir de 15 minutos. El partido de pádel o vóley también cuenta.${+h.deporte_min && !MINUTOS.includes(+h.deporte_min) ? ` Llevas ${N(+h.deporte_min, 0)} min.` : ''}</p>

  <div class="sec"><span>Barriga</span></div>
  <div class="barriga">${[[1, '😊', 'Bien'], [2, '😐', 'Regular'], [3, '😣', 'Mal']].map(([v, e, t]) => `<button data-barriga="${v}" aria-pressed="${barriga === v}"><span aria-hidden="true">${e}</span>${t}</button>`).join('')}</div>
  ${barriga >= 2 ? `<div class="bloque" style="margin-top:10px"><p class="note">¿Qué has notado?</p><div class="chips">${SINT.map(s => `<button data-bsin="${esc(s)}" aria-pressed="${(h.barriga_s || []).includes(s)}">${s}</button>`).join('')}</div>
  <p class="note" style="margin-top:10px">¿Cuándo?</p><div class="chips">${CUANDO.map(s => `<button data-bcu="${esc(s)}" aria-pressed="${(h.barriga_c || []).includes(s)}">${s}</button>`).join('')}</div>
  <form id="fnota" class="anadir"><input type="text" id="nota" value="${esc(d.notas || '')}" placeholder="Algo más (opcional)"><button class="btn p">Guardar</button></form></div>` : ''}
  <p class="note">No hace falta saber qué te sentó mal: la app lo cruza con lo que comiste.</p>
  ${pi.lista.length ? `<div class="bloque pistas"><b>Se repite antes de los días malos</b>${pi.lista.map(x => `<p>${esc(x.r.nombre)} <span class="note">· ${x.v} de ${x.t} veces</span></p>`).join('')}<p class="note">No es un diagnóstico. Si se repite, coméntalo en digestivo.</p></div>` : pi.malos ? `<p class="note">Llevas ${pi.malos} ${pi.malos === 1 ? 'día' : 'días'} con molestias apuntados. Con 3 o más empiezo a buscar qué se repite.</p>` : ''}

  <div class="sec"><span>Peso</span><button class="enlace" data-sacc="peso">Apuntar peso</button></div>
  <div class="bloque peso"><div class="cifras"><div><b>${pesoAct ? N(pesoAct) : '–'}</b><small>kg ahora</small></div><div><b>${bajado > 0 ? '−' + N(bajado) : N(-bajado)}</b><small>kg desde el inicio</small></div><div><b>${r == null ? '–' : (r > 0 ? '+' : '') + N(r).replace('-', '−')}</b><small>kg/semana</small></div></div>
  <div class="prog"><i style="width:${prog * 100}%"></i></div><p class="note">${N(+m.peso_inicio)} → ${N(obj)} kg${llegada ? ` · a este ritmo llegas hacia el <b>${esc(llegada.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }))}</b>` : ''}${r != null && r < -1 ? ' · <b class="ojo">bajas muy rápido: come un poco más</b>' : ''}</p>
  ${grafPeso()}</div>

  <div class="sec"><span>Últimas dos semanas</span></div>
  <div class="bloque"><div class="fila-g"><b>Pasos</b><span>media ${mPas[1] ? N(mPas[1], 0) : '–'} ${flecha(mPas[1], mPas[0])}</span></div>${barras(d14, x => s14[d14.indexOf(x)].pasos, mp, 'verde', { label: 'Pasos', meta: v => 'meta ' + N(v / 1000, 1) + 'k' })}
  <div class="fila-g" style="margin-top:14px"><b>Sueño</b><span>media ${mSue[1] ? N(mSue[1]) + ' h' : '–'} ${flecha(mSue[1], mSue[0])}</span></div>${barras(d14, x => s14[d14.indexOf(x)].sueno, +m.sueno || 7, 'cobalto', { label: 'Sueño', meta: v => 'meta ' + N(v) + ' h' })}
  <div class="fila-g" style="margin-top:14px"><b>Calorías</b><span>media ${mK ? N(mK, 0) : '–'}</span></div>${barras(d14, x => k14[d14.indexOf(x)] > 300 ? k14[d14.indexOf(x)] : 0, ob.kcal, 'ocre', { label: 'Calorías', meta: v => 'objetivo ' + N(v, 0), ok: v => v <= ob.kcal * 1.08 })}
  <div class="fila-g" style="margin-top:14px"><b>Deporte</b><span>${d14.filter(x => minDeporte(ymd(x)) >= 15).length} sesiones en 14 días</span></div>${barras(d14, x => minDeporte(ymd(x)), 45, 'granada', { label: 'Minutos de deporte', meta: v => N(v, 0) + ' min', ok: v => v >= 15 })}</div>

  <div class="sec"><span>Medidas</span><button class="enlace" data-sacc="medidas">Apuntar</button></div>
  <div class="bloque cifras"><div><b>${ultCintura ? N(ultCintura.cintura) : '–'}</b><small>cm de cintura${ultCintura ? ' · ' + esc(fmtD(new Date(ultCintura.fecha))) : ''}</small></div><div><b>${ultFc ? N(ultFc.fc, 0) : '–'}</b><small>pulso en reposo${ultFc ? ' · ' + esc(fmtD(new Date(ultFc.fecha))) : ''}</small></div></div>
  <p class="note">La cintura, una vez al mes. El pulso en reposo («Descansando» en Mi Fitness), una vez a la semana.</p>
  <div class="acts" style="margin-top:16px"><button class="btn s" data-sacc="metas">Mis metas</button></div>`;
}
async function guardarSalud(f, cambios) {
  const prev = diaSalud(f), body = { fecha: f, actualizado: new Date().toISOString(), fuente: prev.fuente || 'manual', ...cambios };
  if (cambios.habitos) body.habitos = { ...(prev.habitos || {}), ...cambios.habitos };
  if (cambios.comidas) body.comidas = { ...(prev.comidas || {}), ...cambios.comidas };
  const i = S.salud.findIndex(x => x.fecha === f); if (i >= 0) S.salud[i] = { ...S.salud[i], ...body }; else S.salud.unshift(body);
  render();
  if (!await guardar(sb.from('salud').upsert(body))) { await cargar('salud'); render() }
}
function anadirComida(mo) {
  const f = diaSel(), lista = RAPIDOS.filter(x => mo === 'otro' || x[0] === mo);
  openS(`<h2>${{ desayuno: 'Desayuno', merienda: 'Merienda', otro: 'Otra cosa' }[mo]}</h2><p class="sub" style="margin-top:6px">Toca lo que has tomado. Puedes tocar varias veces.</p>
  <div class="lista">${lista.map((x, j) => `<button class="fila-r" data-rap="${RAPIDOS.indexOf(x)}"><span class="n">${esc(x[1])}</span><span class="q">${x[2]} kcal</span></button>`).join('')}</div>
  <form id="fotra" class="bloque" style="margin-top:14px"><h3>Otra cosa</h3><input type="text" id="on" placeholder="Ej.: café con leche" style="margin-top:8px"><div class="grid"><label>Calorías<input type="number" id="ok" inputmode="numeric"></label><label>Proteína (g)<input type="number" id="op" inputmode="decimal"></label></div><button class="btn p ancho" style="margin-top:12px">Añadir</button><p class="note" style="margin-top:8px">Si tiene código de barras, en Compra → Escanear ves las calorías por 100 g.</p></form>`);
  const meter = async o => { const c = diaSalud(f).comidas || {}; await guardarSalud(f, { comidas: { otros: [...(c.otros || []), { ...o, mo }] } }); toast('Añadido: ' + o.n) };
  $('#panel').onclick = e => { const b = e.target.closest('[data-rap]'); if (!b) return; const x = RAPIDOS[+b.dataset.rap]; meter({ n: x[1], kcal: x[2], prot: x[3], hc: x[4], grasa: x[5] }) };
  $('#fotra').onsubmit = e => { e.preventDefault(); const n = $('#on').value.trim(), k = +$('#ok').value; if (!n || !k) return toast('Pon nombre y calorías'); meter({ n, kcal: k, prot: +$('#op').value || 0, hc: 0, grasa: 0 }); closeS() };
}
function comidaFuera(m) {
  const f = diaSel();
  openS(`<h2>¿Qué comiste?</h2><p class="sub" style="margin-top:6px">Una estimación es suficiente.</p><div class="lista">${FUERA.map((x, j) => `<button class="fila-r" data-fue="${j}"><span class="n">${x[0]}</span><span class="q">~${x[1]} kcal</span></button>`).join('')}</div>
  <form id="ffue" class="bloque" style="margin-top:14px"><input type="text" id="fn" placeholder="O escribe qué fue"><div class="grid"><label>Calorías aprox.<input type="number" id="fk" inputmode="numeric"></label></div><button class="btn p ancho" style="margin-top:12px">Guardar</button></form>`);
  const poner = async o => { closeS(); await guardarSalud(f, { comidas: { [m + '_fuera']: o, [m]: 0 } }) };
  $('#panel').onclick = e => { const b = e.target.closest('[data-fue]'); if (!b) return; const x = FUERA[+b.dataset.fue]; poner({ n: x[0], kcal: x[1], prot: x[2], hc: x[3], grasa: x[4] }) };
  $('#ffue').onsubmit = e => { e.preventDefault(); const k = +$('#fk').value; if (!k) return toast('Pon las calorías aproximadas'); poner({ n: $('#fn').value.trim() || 'Comida fuera', kcal: k, prot: 0, hc: 0, grasa: 0 }) };
}
function hojaSalud(tipo) {
  const f = diaSel(), d = diaSalud(f), m = M();
  const campo = (n, l, v, step = '0.1') => `<label>${l}<input type="number" step="${step}" inputmode="decimal" name="${n}" value="${esc(v ?? '')}"></label>`;
  const t = { peso: ['Apuntar peso', 'Mejor por la mañana, en ayunas y después de ir al baño. Con una o dos veces por semana basta.', campo('peso', 'Peso (kg)', d.peso)],
    medidas: ['Medidas', 'Cintura a la altura del ombligo, sin apretar. Pulso en reposo: el «Descansando» de Mi Fitness.', campo('cintura', 'Cintura (cm)', d.cintura, '0.5') + campo('fc', 'Pulso en reposo', d.fc, '1')],
    corregir: ['Corregir a mano', 'Solo si el reloj no lo ha mandado bien.', campo('pasos', 'Pasos', d.pasos, '1') + campo('sueno', 'Sueño (h)', d.sueno)],
    metas: ['Mis metas', 'Calorías: unas 500 menos de lo que gastas para bajar ~0,5 kg a la semana. Es una estimación: si en digestivo o un nutricionista te dan otra cifra, ponla aquí.', campo('kcal', 'Calorías al día', m.kcal, '50') + campo('prot', 'Proteína (g/día)', m.prot, '5') + campo('grasa', 'Grasa (g/día)', m.grasa, '5') + campo('peso_inicio', 'Peso al empezar (kg)', m.peso_inicio) + campo('peso_obj', 'Meta de peso (kg)', m.peso_obj) + campo('pasos_inicio', 'Pasos al empezar', m.pasos_inicio, '500') + campo('pasos_final', 'Pasos meta final', m.pasos_final, '500') + campo('sueno', 'Horas de sueño', m.sueno, '0.5') + `<label>A la cama antes de<input type="time" name="cama" value="${esc(m.cama || '00:30')}"></label>`] }[tipo];
  openS(`<h2>${t[0]}</h2><p class="sub" style="margin-top:6px">${t[1]}</p><form id="fsh"><div class="grid">${t[2]}</div><div class="acts" style="margin-top:16px"><button class="btn p">Guardar</button><button type="button" class="btn" data-close>Cancelar</button></div></form>`);
  $('#fsh').onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target), o = {};
    for (const [k, v] of fd) o[k] = k === 'cama' ? v : v === '' ? null : +String(v).replace(',', '.');
    closeS();
    if (tipo === 'metas') { const datos = { ...m, ...o }; if (await guardar(sb.from('metas').upsert({ id: 1, datos, actualizado: new Date().toISOString() }), 'Metas guardadas')) { S.metas = datos; render() } return }
    await guardarSalud(f, o); toast('Guardado');
  };
}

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
  if (S.tab === 'casa') pintarMiembros();
  if (S.tab === 'compra' && S.vista === 'casa') prepDespensa();
}
let saltarPop = 0;
function openS(h) {
  if ($('#sheet').hidden) history.pushState({ hoja: 1 }, '');
  $('#panel').onclick = $('#panel').onchange = null;
  $('#panel').innerHTML = `<button type="button" class="cerrar-h icon" data-close aria-label="Cerrar">${ICON.cerrar}</button>` + h; $('#sheet').hidden = false; $('#panel').scrollTop = 0;
}
function ocultarS() { pararCam(); $('#sheet').hidden = true; $('#panel').onclick = $('#panel').onchange = null; $('#panel').innerHTML = '' }
function closeS() { if ($('#sheet').hidden) return; ocultarS(); if (history.state?.hoja) { saltarPop++; history.back() } }
window.addEventListener('popstate', () => {
  if (saltarPop) { saltarPop--; return }
  if (!$('#cocina').hidden) return salirCocina?.();
  if (!$('#sheet').hidden) ocultarS();
});
$('#sheet').onclick = e => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeS() };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeS() });
$('#tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.tab = b.dataset.t; history.replaceState(null, '', '#' + S.tab); render(); window.scrollTo(0, 0) };
$('#prev').onclick = () => cambiarSemana(-7); $('#next').onclick = () => cambiarSemana(7);

$('#view').addEventListener('click', async e => {
  const t = e.target.closest('button,a') || e.target;
  const r = t.closest && t.closest('[data-r]'); if (r) { modo = r.dataset.modo || 'trad'; return verReceta(r.dataset.r) }
  const sw = t.closest && t.closest('[data-sw]'); if (sw) { const [i, m] = sw.dataset.sw.split('|'); return elegir(+i, m) }
  if (t.dataset && t.dataset.f !== undefined) { filtro = t.dataset.f; render(); return }
  if (t.dataset && t.dataset.vt !== undefined) { S.vt = t.dataset.vt; render(); return }
  if (t.dataset && t.dataset.ti !== undefined) return elegirTienda(+t.dataset.ti);
  const pe = t.closest && t.closest('[data-persona]'); if (pe) return verPersona(pe.dataset.persona);
  if (t.dataset && t.dataset.sdia) { S.sdia = t.dataset.sdia; render(); return }
  if (t.dataset && t.dataset.sacc) return hojaSalud(t.dataset.sacc);
  if (t.dataset && t.dataset.obj) { const f = diaSel(), k = t.dataset.obj, v = objetivoHecho(f, k); return guardarSalud(f, { habitos: { [k]: v === true ? false : v === false ? null : true } }) }
  if (t.dataset && t.dataset.ent) return elegirSesion();
  if (t.dataset && t.dataset.movs) return verMovs();
  if (t.dataset && t.dataset.dtipo) { const f = diaSel(), v = t.dataset.dtipo, a = (diaSalud(f).habitos || {}).deporte_t || []; return guardarSalud(f, { habitos: { deporte_t: a.includes(v) ? a.filter(x => x !== v) : [...a, v] } }) }
  if (t.dataset && t.dataset.dmin) { const f = diaSel(), v = +t.dataset.dmin; return guardarSalud(f, { habitos: { deporte_min: minDeporte(f) === v ? null : v } }) }
  if (t.dataset && t.dataset.barriga) { const v = +t.dataset.barriga, f = diaSel(); return guardarSalud(f, { habitos: { barriga: (diaSalud(f).habitos || {}).barriga === v ? null : v } }) }
  if (t.dataset && (t.dataset.bsin || t.dataset.bcu)) { const f = diaSel(), k = t.dataset.bsin ? 'barriga_s' : 'barriga_c', v = t.dataset.bsin || t.dataset.bcu, a = (diaSalud(f).habitos || {})[k] || []; return guardarSalud(f, { habitos: { [k]: a.includes(v) ? a.filter(x => x !== v) : [...a, v] } }) }
  if (t.dataset && t.dataset.crac) { const [m, v] = t.dataset.crac.split('|'); return guardarSalud(diaSel(), { comidas: { [m]: +v } }) }
  if (t.dataset && t.dataset.cfue) return comidaFuera(t.dataset.cfue);
  if (t.dataset && t.dataset.cfuera !== undefined) { const m = t.dataset.cfuera.split('|')[0]; return guardarSalud(diaSel(), { comidas: { [m + '_fuera']: null, [m]: null } }) }
  if (t.dataset && t.dataset.cadd) return anadirComida(t.dataset.cadd);
  if (t.dataset && t.dataset.cotro !== undefined) { const f = diaSel(), o = [...((diaSalud(f).comidas || {}).otros || [])]; o.splice(+t.dataset.cotro, 1); return guardarSalud(f, { comidas: { otros: o } }) }
  if (t.id === 'esc') return escaner();
  if (t.id === 'tic') return ticket();
  if (t.dataset && t.dataset.vista) { S.vista = t.dataset.vista; render(); return }
  if (t.dataset && t.dataset.cq !== undefined) return cantidad(+t.dataset.cq);
  if (t.dataset && t.dataset.dq !== undefined) return editarDespensa(t.dataset.dq);
  if (t.dataset && t.dataset.dm !== undefined) { const d = S.despensa[t.dataset.dm]; if (d) { await despensaMas(d.n, d.u, -1); await cargar('despensa'); render(); toast(d.n + ': una menos') } return }
  if (t.dataset && t.dataset.d0 !== undefined) { const d = S.despensa[t.dataset.d0]; if (d && await despensaFijar(d.n, d.u, 0)) { await cargar('despensa'); render(); toast(d.n + ': se acabó') } return }
  if (t.dataset && t.dataset.hecho !== undefined) { const [m, v] = t.dataset.hecho.split('|'), fecha = ymd(new Date()); const ok = v === '1' ? await guardar(sb.from('consumos').delete().eq('fecha', fecha).eq('momento', m)) : await guardar(sb.from('consumos').upsert({ fecha, momento: m, receta: (S.menu?.dias[(new Date().getDay() + 6) % 7] || {})[m] || null, hecho: false })); if (ok) { await cargar('consumos'); render() } return }
  if (t.id === 'bas') return basicos();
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
document.addEventListener('change', e => { const fi = e.target.closest && e.target.closest('[data-foto]'); if (fi && fi.files[0]) subirFoto(fi.dataset.foto, fi.files[0]) });
$('#view').addEventListener('change', async e => {
  const c = e.target.closest('[data-ck]'); if (!c) return;
  const i = +c.dataset.ck, x = S.compra.items[i];
  if (c.checked) registrar([{ i, cant: x.comp ?? (x.q || 1), u: x.u || 'ud' }]); else comprar(i, false);
});
$('#view').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'addit') { const n = $('#nit').value.trim(); if (!n) return; guardarItems([...S.compra.items.map(x => ({ ...x })), { k: 'extra|' + Date.now(), n, u: '', q: 0, sec: 'Revisar en casa', ok: false }]); return }
  if (f.id === 'fd') { const v = $('#dsel').value, n = v === '+' ? $('#dn').value.trim() : (catalogo().get(v)?.n || ''); if (!n) return toast('Elige un producto'); const [b, bu] = base($('#dq').value, $('#du').value); if (await despensaFijar(n, bu, b)) { await cargar('despensa'); render(); toast('Apuntado') } return }
  if (f.id === 'addm') {
    const nombre = $('#mn').value.trim(), email = $('#me').value.trim().toLowerCase(); if (!nombre || !email.includes('@')) return toast('Escribe nombre y correo');
    if (await guardar(sb.from('miembros').insert({ nombre, email, rol: 'familia' }), 'Añadido')) render(); return;
  }
  if (f.id === 'fnota') { const fe = diaSel(); await guardarSalud(fe, { notas: $('#nota').value.trim() }); toast('Apuntado') }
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
  sb.rpc('consumir_pasados').then(({ data }) => { if (data > 0) cargar('despensa') });
  sb.channel('casa')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'compras' }, async () => { await cargar('compras'); if (S.tab === 'compra') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, async () => { await cargar('menus'); if (S.tab === 'menu' || S.tab === 'hoy') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'recetas' }, async () => { await cargar('recetas'); render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tiendas' }, async () => { await cargar('tiendas'); if (S.tab === 'compra') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ausencias' }, async () => { await cargar('ausencias'); if (S.tab === 'casa' || S.tab === 'hoy') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'supermercados' }, async () => { await cargar('supers'); if (S.tab === 'compra') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'despensa' }, async () => { await cargar('despensa'); if (S.tab === 'compra' && S.vista === 'casa') render() })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'basicos' }, async () => { await cargar('basicos') })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'personas' }, async () => { await cargar('personas'); if (S.tab !== 'casa') render() })
    .subscribe();
}
let ultimo;
sb.auth.onAuthStateChange((ev, session) => {
  const id = session?.user?.id || null;
  if (id === ultimo && ev !== 'SIGNED_OUT') return;
  ultimo = id; setTimeout(() => entrar(session), 0);
});
if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !window.__recargada) { window.__recargada = 1; location.reload() } });
}
}
