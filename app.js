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
function waLink(txt) { return 'https://wa.me/?text=' + encodeURIComponent(txt) }
function vMenu() {
  if (!S.menu) return `<div class="acts"><button class="btn p" id="gen">Crear el menú de esta semana</button></div><div class="empty">Todavía no hay menú para esta semana.</div>`;
  const hoy = ymd(new Date());
  return `<div class="acts"><button class="btn" id="gen">Rehacer menú</button><a class="btn b" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${waLink(txtMenu())}">Enviar menú por WhatsApp</a></div>` +
    S.menu.dias.map((d, i) => {
      const f = addD(S.week, i);
      return `<section class="day${ymd(f) === hoy ? ' today' : ''}"><h3>${DIAS[i]} <span class="note" style="font-family:Inter">${fmtD(f)}</span></h3>` +
        ['comida', 'cena'].map(m => { const r = R(d[m]); return `<div class="slot"><span class="m">${m === 'comida' ? 'Comida' : 'Cena'}</span><span>${r ? `<a data-r="${esc(r.id)}">${esc(r.nombre)}</a><span class="chip ${esc(r.categoria)}">${esc(CATS[r.categoria] || r.categoria)}</span>` : '<span class="note">Sin plato</span>'}</span><button class="btn s" data-sw="${i}|${m}">Cambiar</button></div>` }).join('') + `</section>`;
    }).join('');
}
function elegir(i, m) {
  const list = S.recetas.filter(r => (r.momento || []).includes(m));
  openS(`<h2>${DIAS[i]} · ${m}</h2><p class="note">Elige el plato.</p><input type="search" id="q" placeholder="Buscar receta"><div id="lst" style="margin-top:10px"></div><div class="acts"><button class="btn" data-close>Cerrar</button></div>`);
  const draw = () => { const q = $('#q').value.toLowerCase(); $('#lst').innerHTML = list.filter(r => r.nombre.toLowerCase().includes(q)).map(r => `<button class="item" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left" data-pick="${esc(r.id)}"><span>${esc(r.nombre)}</span><span class="chip ${esc(r.categoria)}">${esc(CATS[r.categoria] || '')}</span></button>`).join('') || '<p class="note">No hay recetas para este momento.</p>' };
  draw(); $('#q').oninput = draw;
  $('#lst').onclick = async e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const dias = S.menu.dias.map(x => ({ ...x })); dias[i][m] = b.dataset.pick; closeS();
    if (await guardar(sb.from('menus').update({ dias, actualizado: new Date().toISOString() }).eq('semana', wid()), 'Plato cambiado')) { await cargar('menus'); render() }
  };
}

/* ---------- hoy ---------- */
function vHoy() {
  const hoy = new Date(), lunes = mon(hoy), i = (hoy.getDay() + 6) % 7;
  if (ymd(lunes) !== wid()) return `<div class="empty">Vuelve a la semana actual para ver lo de hoy.</div><div class="acts" style="justify-content:center"><button class="btn p" id="irhoy">Ir a hoy</button></div>`;
  if (!S.menu) return `<div class="empty">Todavía no hay menú para esta semana.</div>`;
  const d = S.menu.dias[i] || {};
  const tarjeta = (m, id) => {
    const r = R(id); if (!r) return `<div class="card"><p class="note">${m}</p><h3>Sin plato</h3></div>`;
    const vs = Object.entries(r.variantes || {}).filter(([pid]) => P(pid)?.activo !== false).map(([pid, t]) => `<p class="var"><b>${esc(P(pid)?.nombre || pid)}:</b> ${esc(t)}</p>`).join('');
    return `<div class="card"><p class="note">${m} · ${esc(CATS[r.categoria] || '')}${r.tiempo ? ' · ' + esc(r.tiempo) + ' min' : ''}</p><h3>${esc(r.nombre)}</h3>${vs}<div class="acts" style="margin-bottom:0"><button class="btn p" data-r="${esc(r.id)}" data-modo="trad">Receta tradicional</button><button class="btn b" data-r="${esc(r.id)}" data-modo="tm">Thermomix</button></div></div>`;
  };
  return `<h2 style="margin-bottom:10px">${DIAS[i]}, ${esc(fmtD(hoy))}</h2><div class="hoy">${tarjeta('Comida', d.comida)}${tarjeta('Cena', d.cena)}</div>`;
}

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
function vCompra() {
  if (!S.compra || !(S.compra.items || []).length) return `<div class="acts"><button class="btn p" id="gc">Generar la lista desde el menú</button></div><div class="empty">${S.menu ? 'La lista se calcula con el menú y la ración de cada persona.' : 'Primero crea el menú de la semana.'}</div>`;
  const it = S.compra.items, falta = it.filter(x => !x.ok).length; let sec = '', h = '';
  it.forEach((x, i) => { if (x.sec !== sec) { sec = x.sec; h += `<div class="sec">${esc(sec)}</div>` } h += `<label class="item${x.ok ? ' ok' : ''}"><input type="checkbox" data-ck="${i}"${x.ok ? ' checked' : ''}><span>${esc(x.n)}</span><span class="q">${esc(fmtQ(x.q, x.u))}</span></label>` });
  return `<p class="note">${falta} de ${it.length} por comprar. Cantidades en crudo para ${activos().length} personas.</p><div class="acts"><a class="btn b" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${waLink(txtCompra())}">Enviar por WhatsApp</a><button class="btn" id="cp">Copiar lista</button><button class="btn" id="gc">Recalcular</button></div>
  <form class="row" id="addit" style="margin-bottom:6px"><input type="text" id="nit" placeholder="Añadir algo más (p. ej. papel de cocina)" style="flex:1"><button class="btn s">Añadir</button></form>${h}`;
}
async function guardarItems(items) { if (await guardar(sb.from('compras').update({ items, actualizado: new Date().toISOString() }).eq('semana', wid()))) { S.compra = { ...S.compra, items }; render() } }

/* ---------- recetas ---------- */
let modo = 'trad';
function evita(p, r) { const ws = (p.evita || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean); return ws.find(w => (r.ingredientes || []).some(g => g.n.toLowerCase().includes(w)) || r.nombre.toLowerCase().includes(w)) || '' }
function verReceta(id) {
  const r = R(id); if (!r) return; const PP = activos();
  const main = (r.ingredientes || []).filter(g => (g.grupo === 'proteina' || g.grupo === 'hidrato') && +g.g > 0 && g.u === 'g');
  const draw = () => {
    const steps = (modo === 'tm' ? r.thermomix : r.tradicional) || [];
    const vs = Object.entries(r.variantes || {}).map(([pid, t]) => `<p class="var"><b>${esc(P(pid)?.nombre || pid)}:</b> ${esc(t)}</p>`).join('');
    openS(`<h2>${esc(r.nombre)}</h2><p class="note">${esc(CATS[r.categoria] || '')}${r.tiempo ? ' · ' + esc(r.tiempo) + ' min' : ''}${r.ocasional ? ' · plato ocasional' : ''}</p>${r.salud ? `<p class="warn">${esc(r.salud)}</p>` : ''}${vs}
    <div class="seg"><button data-m="trad" aria-pressed="${modo === 'trad'}">Tradicional</button><button data-m="tm" aria-pressed="${modo === 'tm'}">Thermomix</button></div>
    ${steps.length ? `<ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="note">Sin pasos para este modo.</p>'}${modo === 'tm' ? '<p class="note">Pasos orientativos para TM5/TM6. Ajusta tiempos a tu modelo.</p>' : ''}
    <h3 style="margin-top:16px">En el plato de cada uno</h3>${PP.length && main.length ? `<table><thead><tr><th>Persona</th>${main.map(g => `<th>${esc(g.n)}</th>`).join('')}</tr></thead><tbody>${PP.map(p => `<tr><td>${esc(p.nombre)}${evita(p, r) ? ' <span class="chip carne">evita ' + esc(evita(p, r)) + '</span>' : ''}</td>${main.map(g => `<td class="n">${esc(fmtQ(+g.g * factor(p, g.grupo), 'g'))}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="note">Pesos en crudo. La verdura, sin límite.</p>` : ''}
    <h3 style="margin-top:16px">Ingredientes para ${PP.length || 1}</h3><table><tbody>${(r.ingredientes || []).map(g => `<tr><td>${esc(g.n)}</td><td class="n">${+g.g > 0 ? esc(['g', 'ml', 'ud'].includes(g.u) ? fmtQ(+g.g * PP.reduce((s, p) => s + factor(p, g.grupo), 0) || +g.g, g.u) : (Math.round(+g.g * (PP.length || 1) * 10) / 10) + ' ' + g.u) : 'al gusto'}</td></tr>`).join('')}</tbody></table>
    <div class="acts"><button class="btn" data-close>Cerrar</button>${S.admin ? '<button class="btn s" id="del" style="margin-left:auto">Borrar receta</button>' : ''}</div>`);
    $('#panel').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { modo = b.dataset.m; draw() });
    const del = $('#del');
    if (del) del.onclick = async () => { if (!del.dataset.c) { del.dataset.c = 1; del.textContent = 'Pulsa otra vez para borrar'; return } closeS(); if (await guardar(sb.from('recetas').delete().eq('id', r.id), 'Receta borrada')) { await cargar('recetas'); render() } };
  };
  draw();
}
function vRecetas() {
  const by = {}; S.recetas.forEach(r => (by[r.categoria] = by[r.categoria] || []).push(r));
  const pend = S.pendientes.length ? `<div class="card"><h3>Pendientes de preparar</h3><p class="pend">Claude las completa (receta, Thermomix y raciones) en la próxima revisión.</p>${S.pendientes.map(p => `<p style="margin:6px 0">${esc(p.nombre)}${p.quien ? ' <span class="note">· ' + esc(p.quien) + '</span>' : ''}</p>`).join('')}</div>` : '';
  return `<div class="acts"><button class="btn p" id="nr">Añadir una comida nueva</button></div>${pend}` + (S.recetas.length ? Object.keys(CATS).filter(c => by[c]).map(c => `<div class="sec">${CATS[c]} · ${by[c].length}</div>` + by[c].map(r => `<button class="item" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);text-align:left" data-r="${esc(r.id)}"><span>${esc(r.nombre)}</span><span class="q">${esc((r.momento || []).join(' y '))}</span></button>`).join('')).join('') : '<div class="empty">Aún no hay recetas.</div>');
}
function nuevaReceta() {
  openS(`<h2>Comida nueva</h2><p class="note">Escribe el plato y cómo se hace en casa. Claude lo convierte en receta completa (tradicional, Thermomix y raciones) y la añade a los menús.</p>
  <label>Nombre del plato<input type="text" id="rn" placeholder="Ej.: habas con jamón"></label><label style="margin-top:10px">Cómo lo hacéis en casa (opcional)<textarea id="rd" placeholder="Ingredientes, trucos…"></textarea></label>
  <div class="row" style="margin-top:10px"><label class="hab"><input type="checkbox" id="mc" checked>Comida</label><label class="hab"><input type="checkbox" id="mx">Cena</label></div>
  <div class="acts"><button class="btn p" id="go">Enviar</button><button class="btn" data-close>Cancelar</button></div>`);
  $('#go').onclick = async () => {
    const nombre = $('#rn').value.trim(); if (!nombre) return toast('Escribe el nombre del plato');
    const momento = [$('#mc').checked && 'comida', $('#mx').checked && 'cena'].filter(Boolean);
    const quien = S.miembroNombre || null;
    if (await guardar(sb.from('pendientes').insert({ nombre, notas: $('#rd').value.trim(), momento: momento.length ? momento : ['comida'], quien }), 'Apuntada. Claude la prepara pronto.')) { closeS(); await cargar('pendientes'); render() }
  };
}

/* ---------- casa ---------- */
function vCasa() {
  return `<p class="note">Cada persona tiene su ración: el hidrato (pan, arroz, pasta, patata, legumbre) y la proteína se multiplican por su factor. 1 = ración normal.</p>` +
    S.personas.map(p => `<form class="card" data-p="${esc(p.id)}"><h3>${esc(p.nombre)}</h3><div class="grid" style="margin-top:8px">
  <label>Nombre<input type="text" name="nombre" value="${esc(p.nombre)}"></label><label>Peso (kg)<input type="number" step="0.1" name="peso" value="${esc(p.peso ?? '')}"></label>
  <label>Factor hidrato<input type="number" step="0.05" name="fh" value="${esc(p.fh ?? 1)}"></label><label>Factor proteína<input type="number" step="0.05" name="fp" value="${esc(p.fp ?? 1)}"></label></div>
  <label style="margin-top:8px">No le gusta (separado por comas)<input type="text" name="evita" value="${esc(p.evita || '')}"></label>
  <label style="margin-top:8px">Patologías o notas de salud<input type="text" name="patologias" value="${esc(p.patologias || '')}"></label>
  <div class="row" style="margin-top:10px"><label class="hab"><input type="checkbox" name="activo"${p.activo !== false ? ' checked' : ''}>Come en casa</label><button class="btn s p" style="margin-left:auto">Guardar</button></div></form>`).join('') +
    (S.admin ? `<div class="card"><h3>Quién puede entrar</h3><p class="note">Añade el correo con el que entrará cada persona.</p><div id="miembros"></div><form class="row" id="addm" style="margin-top:8px"><input type="text" id="mn" placeholder="Nombre" style="flex:1"><input type="text" id="me" placeholder="correo@gmail.com" style="flex:2"><button class="btn s p">Añadir</button></form></div>` : '') +
    `<div class="acts"><button class="btn s" id="salir">Cerrar sesión</button></div>`;
}
async function pintarMiembros() {
  const box = $('#miembros'); if (!box) return;
  const { data } = await sb.from('miembros').select('*').order('creado');
  box.innerHTML = (data || []).map(m => `<p style="margin:4px 0">${esc(m.nombre)} · <span class="note">${esc(m.email)}${m.rol === 'admin' ? ' · administra' : ''}</span></p>`).join('');
}

/* ---------- salud ---------- */
function vSalud() {
  if (!S.admin) return '<div class="empty">Esta sección es privada.</div>';
  const hoy = ymd(new Date()), d = S.salud.find(x => x.fecha === hoy) || {}, h = d.habitos || {};
  const last = [...Array(14)].map((_, i) => ymd(addD(new Date(), i - 13)));
  const pct = id => { const x = S.salud.find(s => s.fecha === id); if (!x) return null; return HAB.filter(k => (x.habitos || {})[k[0]]).length / 6 };
  const auto = d.fuente && d.fuente !== 'manual';
  return `<h2>Hoy</h2><p class="note">${auto ? 'Pasos, sueño y pulso llegan solos del reloj.' : 'Pasos, sueño y pulso llegarán solos cuando conectemos el reloj. Mientras, puedes apuntarlos.'}</p>
  <form id="fs"><div class="habits" style="margin:10px 0">${HAB.map(k => `<label class="hab"><input type="checkbox" name="${k[0]}"${h[k[0]] ? ' checked' : ''}>${k[1]}</label>`).join('')}</div>
  <div class="grid"><label>Pasos<input type="number" name="pasos" value="${esc(d.pasos ?? '')}"></label><label>Sueño (h)<input type="number" step="0.1" name="sueno" value="${esc(d.sueno ?? '')}"></label><label>Pulso en reposo<input type="number" name="fc" value="${esc(d.fc ?? '')}"></label><label>Peso (kg)<input type="number" step="0.1" name="peso" value="${esc(d.peso ?? '')}"></label><label>Cintura (cm)<input type="number" step="0.5" name="cintura" value="${esc(d.cintura ?? '')}"></label></div>
  <label style="margin-top:8px">Notas (qué me sentó mal…)<input type="text" name="notas" value="${esc(d.notas || '')}"></label>
  <div class="acts"><button class="btn p">Guardar el día</button></div></form>
  <h3>Últimos 14 días</h3><div class="dots">${last.map(id => { const v = pct(id); return `<span title="${id}" style="background:${v === null ? 'var(--line)' : `color-mix(in srgb,var(--g) ${Math.round(20 + v * 80)}%,var(--bg))`}"></span>` }).join('')}</div>
  <h3 style="margin-top:18px">Peso</h3><div class="fig" id="fw"><svg id="sw"></svg></div>`;
}
function drawPeso() {
  const s = $('#sw'); if (!s) return;
  const pts = S.salud.filter(x => +x.peso > 0).sort((a, b) => a.fecha < b.fecha ? -1 : 1); const W = s.clientWidth, H = s.clientHeight;
  if (pts.length < 2) { s.innerHTML = `<text x="12" y="30" fill="currentColor" font-size="14" opacity=".6">Apunta tu peso al menos dos días para ver la línea.</text>`; return }
  const v = pts.map(p => +p.peso), lo = Math.floor(Math.min(...v) - 1), hi = Math.ceil(Math.max(...v) + 1), x = i => 40 + i * (W - 56) / (pts.length - 1), y = k => 12 + (hi - k) * (H - 36) / (hi - lo);
  s.innerHTML = `<g fill="currentColor" font-size="12" opacity=".6"><text x="0" y="${y(hi) + 4}">${hi}</text><text x="0" y="${y(lo) + 4}">${lo}</text><text x="40" y="${H - 4}">${esc(pts[0].fecha.slice(5))}</text><text x="${W - 40}" y="${H - 4}">${esc(pts.at(-1).fecha.slice(5))}</text></g><polyline fill="none" stroke="var(--g)" stroke-width="2.5" points="${pts.map((p, i) => x(i) + ',' + y(+p.peso)).join(' ')}"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(+p.peso)}" r="3.5" fill="var(--g)"/>`).join('')}<text x="${x(pts.length - 1) - 4}" y="${y(+pts.at(-1).peso) - 10}" text-anchor="end" font-size="14" font-weight="600" fill="var(--g)">${esc(pts.at(-1).peso)} kg</text>`;
}
const roW = new ResizeObserver(drawPeso);

/* ---------- acceso ---------- */
function vLogin(paso, email) {
  if (paso === 'codigo') return `<form class="login" id="fcod"><h2>Revisa tu correo</h2><p class="note">Hemos enviado un mensaje a <b>${esc(email)}</b>. Pulsa el enlace del correo desde este móvil, o escribe aquí el código si te llega uno.</p><label>Código<input type="text" id="cod" inputmode="numeric" autocomplete="one-time-code" placeholder="123456"></label><div class="acts"><button class="btn p">Entrar</button><button class="btn" type="button" id="otro">Usar otro correo</button></div></form>`;
  return `<form class="login" id="flog"><h2>Entrar</h2><p class="note">Escribe tu correo. Te llegará un enlace para entrar, sin contraseña. Solo hace falta la primera vez.</p><label>Correo<input type="text" id="em" inputmode="email" autocomplete="email" placeholder="tucorreo@gmail.com"></label><div class="acts"><button class="btn p">Enviarme el enlace</button></div></form>`;
}
function vNoMiembro() { return `<div class="login"><h2>Falta un paso</h2><p class="note">Has entrado como <b>${esc(S.user?.email)}</b>, pero este correo todavía no está autorizado. Pide a Alejandro que lo añada en la pestaña Casa.</p><div class="acts"><button class="btn" id="salir">Cerrar sesión</button></div></div>` }

/* ---------- render ---------- */
function render() {
  $('#wk').textContent = fmtD(S.week) + ' al ' + fmtD(addD(S.week, 6));
  const dentro = S.user && S.miembro;
  $('#tabs').hidden = !dentro; $('#weekbar').style.display = dentro && (S.tab === 'menu' || S.tab === 'compra') ? 'flex' : 'none';
  $('#tab-salud').hidden = !S.admin;
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.t === S.tab ? 'page' : 'false'));
  if (!S.user) { if (!$('#flog') && !$('#fcod')) $('#view').innerHTML = vLogin(); return }
  if (!S.loaded) { $('#view').innerHTML = '<p class="note">Cargando…</p>'; return }
  if (!S.miembro) { $('#view').innerHTML = vNoMiembro(); return }
  $('#view').innerHTML = { hoy: vHoy, menu: vMenu, compra: vCompra, recetas: vRecetas, casa: vCasa, salud: vSalud }[S.tab]();
  if (S.tab === 'salud' && $('#fw')) { roW.disconnect(); roW.observe($('#fw')) }
  if (S.tab === 'casa') pintarMiembros();
}
function openS(h) { $('#panel').innerHTML = h; $('#sheet').hidden = false }
function closeS() { $('#sheet').hidden = true }
$('#sheet').onclick = e => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeS() };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeS() });
$('#tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; S.tab = b.dataset.t; history.replaceState(null, '', '#' + S.tab); render() };
$('#prev').onclick = () => cambiarSemana(-7); $('#next').onclick = () => cambiarSemana(7);

$('#view').addEventListener('click', async e => {
  const t = e.target;
  const r = t.closest('[data-r]'); if (r) { modo = r.dataset.modo || 'trad'; return verReceta(r.dataset.r) }
  const sw = t.closest('[data-sw]'); if (sw) { const [i, m] = sw.dataset.sw.split('|'); return elegir(+i, m) }
  if (t.id === 'gen') { if (S.menu && !t.dataset.c) { t.dataset.c = 1; t.textContent = 'Pulsa otra vez: se cambia todo el menú'; return } return nuevoMenu() }
  if (t.id === 'gc') { if (S.compra && S.compra.items?.some(x => x.ok) && !t.dataset.c) { t.dataset.c = 1; t.textContent = 'Pulsa otra vez: se borran las marcas'; return } return genCompra() }
  if (t.id === 'cp') { try { await navigator.clipboard.writeText(txtCompra()); toast('Lista copiada') } catch (_) { toast('No se pudo copiar') } }
  if (t.id === 'nr') return nuevaReceta();
  if (t.id === 'irhoy') { S.week = mon(new Date()); await Promise.all([cargar('menus'), cargar('compras')]); render() }
  if (t.id === 'salir') { await sb.auth.signOut(); location.reload() }
  if (t.id === 'otro') { $('#view').innerHTML = vLogin() }
});
$('#view').addEventListener('change', async e => {
  const c = e.target.closest('[data-ck]'); if (!c) return;
  const items = S.compra.items.map(x => ({ ...x })); items[+c.dataset.ck].ok = c.checked; guardarItems(items);
});
$('#view').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'flog') {
    const email = $('#em').value.trim().toLowerCase(); if (!email.includes('@')) return toast('Escribe un correo válido');
    const btn = f.querySelector('button'); btn.disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    btn.disabled = false;
    if (error) { toast(error.status === 429 ? 'Espera un minuto antes de pedir otro enlace' : 'No se pudo enviar. Prueba otra vez.'); return }
    $('#view').innerHTML = vLogin('codigo', email); $('#view').dataset.email = email; return;
  }
  if (f.id === 'fcod') {
    const token = $('#cod').value.trim(); if (!token) return;
    const { error } = await sb.auth.verifyOtp({ email: $('#view').dataset.email, token, type: 'email' });
    if (error) toast('Código no válido o caducado'); return;
  }
  if (f.id === 'addit') { const n = $('#nit').value.trim(); if (!n) return; guardarItems([...S.compra.items.map(x => ({ ...x })), { k: 'extra|' + Date.now(), n, u: '', q: 0, sec: 'Revisar en casa', ok: false }]); return }
  if (f.id === 'addm') {
    const nombre = $('#mn').value.trim(), email = $('#me').value.trim().toLowerCase(); if (!nombre || !email.includes('@')) return toast('Escribe nombre y correo');
    if (await guardar(sb.from('miembros').insert({ nombre, email, rol: 'familia' }), 'Añadido: ya puede entrar')) render(); return;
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
