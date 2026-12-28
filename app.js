import { aCentimos, aCSV, aTexto, aplicarFrecuentes, aplicarIntereses, buscar, categorias, deCSV, esCorriente, esFecha, estiloCategoria, fechaLocal, gastosPorDia, moverMes, normalizar, ocurrencia, porCategoria, resumen, resumenInicio, saldo, sugerirCategoria, taeDeTin, tinDeTae, vacio, validar } from './logic.js';
import { cifrar, crearLlave, descifrar, esCopia } from './cripto.js';
import { ICONOS_CUENTA, icono } from './iconos.js';

const CLAVE = 'libreta-datos';
const CLAVE_COPIA = 'libreta-copia'; // fecha de la última copia
const CLAVE_DESDE = 'libreta-desde'; // primer uso: cuenta el primer mes sin copia
const CLAVE_NOMBRE = 'libreta-nombre';
const CLAVE_LLAVE = 'libreta-llave'; // para cifrar las copias; la contraseña no se guarda
const CLAVE_DANADO = 'libreta-datos-danados';
const TITULOS = { gasto: 'gasto', ingreso: 'ingreso', transferencia: 'transferencia' };
const CADA = { semana: 'Cada semana', mes: 'Cada mes', año: 'Cada año' };

const $ = (s) => document.querySelector(s);
const vista = $('#vista'), hoja = $('#hoja'), menu = $('#menu'), archivo = $('#archivo');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const eur = (c) => euros.format(c / 100);
const fechaTexto = (f, op) => new Intl.DateTimeFormat('es-ES', { ...op, timeZone: 'UTC' }).format(new Date(f));
const nombreMes = (m) => fechaTexto(`${m}-01`, { month: 'long', year: 'numeric' });
const hoy = () => fechaLocal();

let datos = vacio();
let ilegible = false;
let tab = 'inicio';
let mes = hoy().slice(0, 7);
let filtro = new Set(); // vacío = todas las cuentas
let busca = '';
let todosFrecuentes = false;

function aviso(t) {
  $('#aviso').textContent = t;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => { $('#aviso').textContent = ''; }, 4000);
}

// Trabaja sobre una copia: si el iPhone no puede guardar, no se cambia nada en pantalla.
function guardar(cambio) {
  const copia = structuredClone(datos);
  cambio(copia);
  try {
    if (ilegible) localStorage.setItem(CLAVE_DANADO, localStorage.getItem(CLAVE));
    localStorage.setItem(CLAVE, JSON.stringify(copia));
  } catch {
    alert('No se ha podido guardar: el iPhone no deja espacio a la app. Haz una copia de seguridad.');
    return false;
  }
  datos = copia;
  pintar();
  return true;
}

function ponerAlDia() {
  if (ilegible) return;
  const pendiente = datos.frecuentes.some((f) => ocurrencia(f, f.n) <= hoy()) || datos.cuentas.some((c) => c.interes?.desde < hoy().slice(0, 7));
  if (!pendiente) return pintar();
  let n = 0;
  // Los intereses van después, sobre el saldo ya al día, y no se avisan.
  const ok = guardar((d) => { n = aplicarFrecuentes(d, hoy()); aplicarIntereses(d, hoy()); });
  if (ok && n) aviso(n === 1 ? 'Se ha añadido 1 movimiento recurrente' : `Se han añadido ${n} movimientos recurrentes`);
}

const cuenta = (id) => datos.cuentas.find((c) => c.id === id);
const recientes = (l) => l.map((m, i) => [m, i]).sort(([a, i], [b, j]) => b.fecha.localeCompare(a.fecha) || j - i).map(([m]) => m);
const delMes = (m) => datos.movs.filter((x) => x.fecha.startsWith(m));
const hechos = (l) => l.filter((m) => m.fecha <= hoy());

const corta = (f) => fechaTexto(f, { day: 'numeric', month: 'short' });

function filaMov(m, pie, a = 'editar-mov') {
  const trans = m.tipo === 'transferencia';
  const [ico, color] = trans ? ['transferencia', '#9fada5'] : estiloCategoria(m.tipo, m.cat);
  return `<li><button class="item" data-a="${a}" data-id="${esc(m.id)}">${icono(ico, color)}<span class="fila">
    <span class="txt"><b>${esc(m.desc || (trans ? 'Transferencia' : m.cat))}</b><small>${esc(pie)}</small></span>
    <span class="imp ${m.tipo}">${m.tipo === 'ingreso' ? '+' : trans ? '' : '−'}${eur(m.importe)}</span></span></button></li>`;
}
const donde = (m) => (m.destino ? `${cuenta(m.cuenta).nombre} → ${cuenta(m.destino).nombre}` : cuenta(m.cuenta).nombre);

const flecha = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const selectorMes = (tope) => `<div class="meses">
  <button data-a="mes" data-n="-1" aria-label="Mes anterior">${flecha('M15 5l-7 7 7 7')}</button>
  <button class="mes" data-a="elegir-mes" data-anio="${mes.slice(0, 4)}">${nombreMes(mes).replace(mes.startsWith(hoy().slice(0, 4)) ? / de \d+$/ : / de(?= \d)/, '')} ${flecha('M7 10l5 5 5-5')}</button>
  <button data-a="mes" data-n="1" aria-label="Mes siguiente" ${tope && mes >= hoy().slice(0, 7) ? 'disabled' : ''}>${flecha('M9 5l7 7-7 7')}</button></div>`;

const sinCuentas = () => `<section class="caja"><p>Empieza añadiendo tus cuentas con el saldo que tienen ahora: banco, efectivo, ahorro…</p>
  <button class="principal" data-a="nueva-cuenta">Añadir cuenta</button></section>`;

const dosTotales = ({ ingresos, gastos }) => `<div class="dos"><div><span>Ingresos</span><b class="ingreso">+${eur(ingresos)}</b></div><div><span>Gastos</span><b>−${eur(gastos)}</b></div></div>`;

const copiaPendiente = () => datos.cuentas.length && ocurrencia({ inicio: localStorage.getItem(CLAVE_COPIA) ?? localStorage.getItem(CLAVE_DESDE) ?? hoy(), cada: 'mes' }, 1) <= hoy();

function graficoDias() {
  const dias = gastosPorDia(hechos(delMes(mes)), mes);
  const max = Math.max(...dias, 1);
  const dia = mes === hoy().slice(0, 7) ? Number(hoy().slice(8)) : 0;
  const ult = dias.length;
  const nombre = nombreMes(mes).slice(0, 3);
  return `<div class="dias" role="img" aria-label="Gasto de cada día del mes. El día de más gasto suma ${eur(Math.max(...dias))}">${dias.map((v, i) => `<i class="${i + 1 === dia ? 'hoy' : dia && i + 1 > dia ? 'futuro' : ''}" style="height:${v / max * 85}%"></i>`).join('')}</div>
    <div class="eje" aria-hidden="true">${dia === 1 ? '' : `<span>1 ${nombre}</span>`}<i style="flex:${dia ? dia - 1 : 1}"></i>${dia ? `<b>Hoy · ${dia}</b><i style="flex:${ult - dia}"></i>` : ''}${dia === ult ? '' : `<span>${ult} ${nombre}</span>`}</div>`;
}

function resultados() {
  const buscando = normalizar(busca);
  const lista = recientes(buscando ? buscar(datos, busca) : delMes(mes));
  const dias = new Map();
  for (const m of lista) dias.set(m.fecha, [...(dias.get(m.fecha) ?? []), m]);
  const formato = { weekday: 'long', day: 'numeric', month: 'long', ...(buscando && { year: 'numeric' }) };
  return `${buscando ? `<p class="nota">${lista.length === 1 ? '1 resultado' : `${lista.length} resultados`} en todos los meses</p>` : ''}${dosTotales(resumen(hechos(lista)))}
    ${lista.length ? [...dias].map(([f, ms]) => `<section class="caja"><h2 class="lema">${fechaTexto(f, formato)}</h2><ul class="lista">${ms.map((m) => filaMov(m, `${m.fecha > hoy() ? 'Pendiente · ' : ''}${m.cat ? `${m.cat} · ` : ''}${donde(m)}`)).join('')}</ul></section>`).join('')
      : `<p class="caja nota">${buscando ? 'No hay movimientos que coincidan.' : `No hay movimientos en ${nombreMes(mes)}.`}</p>`}`;
}

const VISTAS = {
  inicio() {
    const actual = mes === hoy().slice(0, 7);
    const r = resumenInicio(datos, hechos(delMes(mes)));
    const quedan = gastosPorDia([], mes).length - Number(hoy().slice(8));
    const ultimos = recientes(hechos(delMes(mes))).slice(0, 3);
    const frec = datos.frecuentes.map((f) => [ocurrencia(f, f.n), f]).sort(([a], [b]) => a.localeCompare(b));
    // En iOS, Safari y la app instalada guardan los datos por separado.
    const instalar = /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches
      ? '<section class="caja"><b>Instálala antes de meter tus datos</b><p class="nota">En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio». Ábrela siempre desde ese icono: lo que apuntes aquí no pasa a la app instalada.</p></section>' : '';
    const nombre = localStorage.getItem(CLAVE_NOMBRE);
    const falta = datos.cuentas.length && !datos.cuentas.some(esCorriente);
    return `<header class="saludo"><h1>Bienvenido${nombre ? `, ${esc(nombre)}` : ''}</h1><button data-a="ajustes" class="${copiaPendiente() ? 'toca' : ''}" aria-label="Ajustes y copia de seguridad">${icono('engranaje')}</button></header>
      ${instalar}<section class="heroe"><div class="cab">${selectorMes(true)}${actual ? `<span class="nota">${quedan ? `Queda${quedan === 1 ? '' : 'n'} ${quedan} día${quedan === 1 ? '' : 's'}` : 'Último día'}</span>` : ''}</div>
        <p class="nota">${actual ? 'Te queda' : 'Te quedó'}</p><p class="total">${eur(r.ingresos - r.gastos)}</p>${graficoDias()}${dosTotales(r)}</section>
      ${falta ? '<p class="caja nota">Aquí solo suman los ingresos de tu «Cuenta corriente». Ponle ese nombre a la cuenta donde cobras.</p>' : ''}
      ${copiaPendiente() ? '<section class="caja"><b>Toca la copia de este mes</b><button class="secundario" data-a="ajustes">Hacer la copia</button></section>' : ''}
      ${!datos.cuentas.length ? sinCuentas() : `<section class="caja"><div class="cab"><h2 class="lema">Últimos movimientos</h2>${ultimos.length ? '<button class="enlace" data-a="tab" data-tab="movimientos">Ver todos →</button>' : ''}</div>
        ${ultimos.length ? `<ul class="lista">${ultimos.map((m) => filaMov(m, `${m.cat ?? donde(m)} · ${corta(m.fecha)}`)).join('')}</ul>` : '<p class="hueco">Pulsa + para apuntar el primero.</p>'}</section>
      <section class="caja"><div class="cab"><h2 class="lema">Recurrentes</h2>${frec.length > 3 ? `<button class="enlace" data-a="ver-frec">${todosFrecuentes ? 'Ver menos' : 'Ver todos'}</button>` : ''}</div>
        ${frec.length ? `<ul class="lista">${frec.slice(0, todosFrecuentes ? undefined : 3).map(([f, x]) => filaMov(x, `${CADA[x.cada]} · ${corta(f)}`, 'editar-frec')).join('')}</ul>` : '<p class="hueco">Tu nómina, el alquiler o un ahorro fijo. Pulsa + y elige cada cuánto se repite.</p>'}</section>`}`;
  },

  movimientos: () => `<h1>Movimientos</h1><input type="search" id="buscar" placeholder="Buscar movimientos" aria-label="Buscar movimientos" autocomplete="off" enterkeyhint="search" value="${esc(busca)}">
    <div id="selector" ${normalizar(busca) ? 'hidden' : ''}>${selectorMes()}</div><div id="resultados" style="display:grid;gap:20px">${resultados()}</div>`,

  patrimonio() {
    const saldos = datos.cuentas.map((c) => saldo(datos, c.id, hoy()));
    return `<h1>Patrimonio</h1><section class="heroe"><p class="nota">Liquidez total</p><p class="total">${eur(saldos.reduce((a, b) => a + b, 0))}</p></section>
      ${datos.cuentas.length ? `<section class="caja"><div class="cab"><h2 class="lema">Cuentas</h2><button class="enlace" data-a="nueva-cuenta">Añadir cuenta</button></div>
        <ul class="lista">${datos.cuentas.map((c, i) => `<li><button class="item" data-a="editar-cuenta" data-id="${esc(c.id)}">${icono(c.icono, '#35d271')}<span class="fila"><span class="txt"><b>${esc(c.nombre)}</b>${c.interes ? `<small>Remunerada · ${aTexto(c.interes.tae)} % TAE</small>` : ''}</span><span class="imp">${eur(saldos[i])}</span></span></button></li>`).join('')}</ul></section>` : sinCuentas()}`;
  },

  analisis() {
    filtro = new Set([...filtro].filter(cuenta));
    const movs = hechos(delMes(mes)).filter((m) => !filtro.size || filtro.has(m.cuenta));
    const r = resumen(movs);
    const bloque = (tipo, titulo, total) => {
      const cats = porCategoria(movs, tipo);
      return `<section class="caja"><div class="cab"><h2 class="lema">${titulo}</h2><span class="imp">${eur(total)}</span></div>
        ${cats.length ? `<ul class="lista">${cats.map(([c, v]) => { const [ico, color] = estiloCategoria(tipo, c); return `<li class="barra"><div>${icono(ico, color)}<span>${esc(c)}</span><span class="imp">${eur(v)}</span><small>${Math.round(v / total * 100)} %</small></div><i style="width:${v / cats[0][1] * 100}%;background:${color}"></i></li>`; }).join('')}</ul>`
          : `<p class="hueco">Sin ${titulo.toLowerCase()} en ${nombreMes(mes)}.</p>`}</section>`;
    };
    return `<h1>Análisis</h1>${selectorMes()}
      <div class="fichas" role="group" aria-label="Cuentas"><button data-a="filtro" data-id="" aria-pressed="${!filtro.size}">Todas</button>${datos.cuentas.map((c) => `<button data-a="filtro" data-id="${esc(c.id)}" aria-pressed="${filtro.has(c.id)}">${icono(c.icono)}${esc(c.nombre)}</button>`).join('')}</div>
      ${bloque('gasto', 'Gastos', r.gastos)}${bloque('ingreso', 'Ingresos', r.ingresos)}
      <p class="queda"><span>${mes < hoy().slice(0, 7) ? 'Te quedó' : 'Te queda para gastar'} en ${nombreMes(mes).split(' ')[0]}</span><b>${eur(r.ingresos - r.gastos)}</b></p>
      <p class="nota">Son todos los ingresos menos los gastos de las cuentas elegidas. En Inicio solo suman los de «Cuenta corriente».</p>`;
  },
};

function hojaMes(anio) {
  hoja.innerHTML = `<div class="cab"><button class="enlace" data-a="elegir-mes" data-anio="${anio - 1}" aria-label="Año anterior">←</button><h2 id="titulo">${anio}</h2>
    <button class="enlace" data-a="elegir-mes" data-anio="${anio + 1}" aria-label="Año siguiente">→</button></div>
    <div class="doce">${Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`).map((m) => `<button data-a="poner-mes" data-mes="${m}" ${m === mes ? 'aria-current="true"' : ''} ${tab === 'inicio' && m > hoy().slice(0, 7) ? 'disabled style="opacity:.35"' : ''}>${fechaTexto(`${m}-01`, { month: 'long' })}</button>`).join('')}</div>
    <button class="secundario" data-a="cerrar">Cancelar</button>`;
  if (!hoja.open) hoja.showModal();
}

function pintar() {
  if (ilegible) {
    vista.innerHTML = `<h1>No se pueden leer tus datos</h1><p>No se ha borrado nada. Importa tu última copia de seguridad para seguir.</p>
      <button class="principal" data-a="restaurar">Importar una copia</button>`;
    return;
  }
  vista.innerHTML = VISTAS[tab]();
  document.querySelectorAll('nav [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

const opciones = (sel) => datos.cuentas.map((c) => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('');

function abrirHoja(titulo, cuerpo, alGuardar, boton = 'Guardar') {
  hoja.innerHTML = `<form novalidate><div class="cab"><h2 id="titulo">${esc(titulo)}</h2><button type="button" class="enlace" data-a="cerrar">Cancelar</button></div>
    ${cuerpo}<p class="error" role="alert"></p><button class="principal">${boton}</button></form>`;
  const form = hoja.querySelector('form');
  const enviar = form.querySelector('.principal');
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (enviar.disabled) return;
    enviar.disabled = true;
    try {
      const error = await alGuardar(form.elements);
      if (error) form.querySelector('.error').textContent = error;
      else if (form.isConnected) hoja.close();
    } finally {
      enviar.disabled = false;
    }
  };
  if (!hoja.open) hoja.showModal();
  return form;
}

function hojaMov(tipo, mov, frec) {
  const previo = mov || frec;
  const trans = tipo === 'transferencia';
  if (!datos.cuentas.length || (trans && datos.cuentas.length < 2)) {
    aviso(trans ? 'Para transferir necesitas al menos dos cuentas' : 'Primero añade una cuenta');
    return hojaCuenta();
  }
  const origen = previo?.cuenta ?? datos.movs.at(-1)?.cuenta ?? datos.cuentas[0].id;
  const destino = previo?.destino ?? datos.cuentas.find((c) => c.id !== origen)?.id;
  const proxima = frec && ocurrencia(frec, frec.n);
  const form = abrirHoja(`${frec ? 'Editar frecuente:' : mov ? 'Editar' : trans ? 'Nueva' : 'Nuevo'} ${TITULOS[tipo]}`, `
    <label>Importe en euros<input class="importe" name="importe" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${previo ? aTexto(previo.importe) : ''}" autofocus></label>
    <label>${trans ? 'Desde' : 'Cuenta'}<select name="cuenta">${opciones(origen)}</select></label>
    ${trans ? `<label>Hacia<select name="destino">${opciones(destino)}</select></label>` : ''}
    <label>Descripción<input name="desc" maxlength="80" autocomplete="off" value="${esc(previo?.desc ?? '')}"></label>
    ${trans ? '' : `<label>Categoría<select name="cat"><option value="">Elige una categoría</option>${categorias(datos, tipo).map((c) => `<option value="${esc(c)}" ${c === previo?.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="+">Escribir categoría</option></select></label>
    <label id="otra" hidden>Nueva categoría<input name="otra" maxlength="30" autocomplete="off"></label>`}
    <label>${frec ? 'Próxima fecha' : 'Fecha'}<input type="date" name="fecha" value="${proxima || mov?.fecha || hoy()}"></label>
    ${mov ? '' : `<label>Se repite<select name="cada">${frec ? '' : '<option value="">No se repite</option>'}${Object.entries(CADA).map(([v, t]) => `<option value="${v}" ${v === frec?.cada ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
    ${previo ? `<button type="button" class="borrar" data-a="${frec ? 'borrar-frec' : 'borrar-mov'}" data-id="${esc(previo.id)}">${frec ? 'Dejar de repetir' : 'Borrar movimiento'}</button>` : ''}`,
  (c) => {
    const importe = aCentimos(c.importe.value);
    const fecha = c.fecha.value, cada = c.cada?.value;
    if (!importe) return 'Escribe un importe válido, por ejemplo 12,50.';
    if (trans && c.cuenta.value === c.destino.value) return 'Elige dos cuentas distintas.';
    let cat = trans ? '' : c.cat.value;
    if (cat === '+') {
      const escrita = c.otra.value.trim();
      if (!escrita) return 'Escribe el nombre de la categoría.';
      cat = categorias(datos, tipo).find((x) => normalizar(x) === normalizar(escrita)) ?? escrita;
    }
    if (!trans && !cat) return 'Elige una categoría.';
    if (!esFecha(fecha)) return 'Elige una fecha válida.';
    const cambiaRitmo = frec && (fecha !== proxima || cada !== frec.cada);
    if (cambiaRitmo && fecha < hoy()) return 'La próxima fecha no puede ser anterior a hoy.';
    const op = { id: previo?.id ?? crypto.randomUUID(), tipo, importe, cuenta: c.cuenta.value, desc: c.desc.value.trim(), ...(trans ? { destino: c.destino.value } : { cat }) };
    let nuevos = 0;
    const ok = guardar((d) => {
      if (elegida && normalizar(op.desc)) d.reglas[`${tipo}:${normalizar(op.desc)}`] = op.cat;
      if (frec) Object.assign(d.frecuentes.find((f) => f.id === frec.id), op, cambiaRitmo ? { cada, inicio: fecha, n: 0 } : {});
      else if (mov) Object.assign(d.movs.find((m) => m.id === mov.id), op, { fecha });
      else if (cada) d.frecuentes.push({ ...op, cada, inicio: fecha, n: 0 });
      else d.movs.push({ ...op, fecha });
      nuevos = aplicarFrecuentes(d, hoy());
    });
    if (!ok) return 'No se ha podido guardar.';
    aviso(nuevos > 1 ? `Guardado: ${nuevos} movimientos hasta hoy` : cada && !nuevos ? `Guardado: se añadirá el ${fechaTexto(fecha, { day: 'numeric', month: 'long' })}` : 'Guardado');
  });
  let elegida = false;
  if (!trans) {
    form.elements.cat.onchange = (e) => {
      elegida = true;
      $('#otra').hidden = e.target.value !== '+';
      if (e.target.value === '+') form.elements.otra.focus();
    };
    if (!previo) form.elements.desc.oninput = (e) => { if (!elegida) form.elements.cat.value = sugerirCategoria(e.target.value, tipo, datos.reglas); };
  }
}

function hojaCuenta(c) {
  const actual = c ? saldo(datos, c.id, hoy()) : 0;
  const usada = c && [...datos.movs, ...datos.frecuentes].some((m) => m.cuenta === c.id || m.destino === c.id);
  const form = abrirHoja(c ? 'Editar cuenta' : 'Nueva cuenta', `
    <label>Nombre<input name="nombre" maxlength="40" autocomplete="off" placeholder="Cuenta corriente, ahorro…" value="${esc(c?.nombre ?? '')}"></label>
    <label>Saldo actual en euros<input class="importe" name="saldo" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${c ? aTexto(actual) : ''}"></label>
    <label class="marca"><input type="checkbox" name="remunerada" ${c?.interes ? 'checked' : ''}>Cuenta remunerada</label>
    <div id="tasas" ${c?.interes ? '' : 'hidden'}><div class="par"><label>TIN %<input name="tin" inputmode="decimal" autocomplete="off" placeholder="2,00" value="${c?.interes ? aTexto(c.interes.tin) : ''}"></label>
      <label>TAE %<input name="tae" inputmode="decimal" autocomplete="off" placeholder="2,02" value="${c?.interes ? aTexto(c.interes.tae) : ''}"></label></div>
      <fieldset><legend>Cómo te paga el banco</legend>
        <label class="marca"><input type="radio" name="retencion" value="si" ${c?.interes?.retencion === false ? '' : 'checked'}>Me retiene el 19 %</label>
        <label class="marca"><input type="radio" name="retencion" value="no" ${c?.interes?.retencion === false ? 'checked' : ''}>Me lo paga íntegro</label></fieldset></div>
    <fieldset><legend>Icono</legend><div class="iconos">${ICONOS_CUENTA.map((i) => `<label><input type="radio" name="icono" value="${i}" aria-label="Icono ${i}" ${i === (ICONOS_CUENTA.includes(c?.icono) ? c.icono : 'banco') ? 'checked' : ''}>${icono(i)}</label>`).join('')}</div></fieldset>
    ${c ? usada ? '<p class="nota">No se puede borrar porque tiene movimientos.</p>' : `<button type="button" class="borrar" data-a="borrar-cuenta" data-id="${esc(c.id)}">Borrar cuenta</button>` : ''}`,
  (f) => {
    const nombre = f.nombre.value.trim();
    // Si no se toca, el saldo se queda como está, aunque sea negativo.
    const nuevo = c && f.saldo.value === aTexto(actual) ? actual : aCentimos(f.saldo.value || '0');
    if (!nombre) return 'Ponle un nombre a la cuenta.';
    if (nuevo === null) return 'Escribe un saldo válido, por ejemplo 1250,00.';
    let interes;
    if (f.remunerada.checked) {
      const tin = aCentimos(f.tin.value), tae = aCentimos(f.tae.value);
      if (!tin || !tae || tin > 10000 || tae > 10000) return 'Escribe el TIN y el TAE, por ejemplo 2,00 y 2,02.';
      interes = { tin, tae, retencion: f.retencion.value === 'si', desde: c?.interes?.desde ?? hoy().slice(0, 7) };
    }
    const ok = guardar((d) => {
      let x = d.cuentas.find((y) => y.id === c?.id);
      if (!x) d.cuentas.push(x = { id: crypto.randomUUID(), inicial: 0 });
      Object.assign(x, { nombre, icono: f.icono.value, inicial: x.inicial + nuevo - actual });
      if (interes) x.interes = interes; else delete x.interes;
    });
    if (!ok) return 'No se ha podido guardar.';
    aviso('Cuenta guardada');
  });
  const { remunerada, tin, tae } = form.elements;
  remunerada.onchange = () => { $('#tasas').hidden = !remunerada.checked; };
  // Al escribir uno se calcula el otro, salvo que ya lo hayas escrito tú.
  let tinPuesto = Boolean(c?.interes), taePuesto = tinPuesto;
  tin.oninput = () => { tinPuesto = true; const v = aCentimos(tin.value); if (!taePuesto) tae.value = v === null ? '' : aTexto(taeDeTin(v)); };
  tae.oninput = () => { taePuesto = true; const v = aCentimos(tae.value); if (!tinPuesto) tin.value = v === null ? '' : aTexto(tinDeTae(v)); };
}

const llave = () => JSON.parse(localStorage.getItem(CLAVE_LLAVE));

function hojaAjustes() {
  const ultima = localStorage.getItem(CLAVE_COPIA);
  const lista = llave();
  const form = abrirHoja('Ajustes', `
    <label>Tu nombre<input name="nombre" maxlength="30" autocomplete="given-name" value="${esc(localStorage.getItem(CLAVE_NOMBRE) ?? '')}"></label>
    <section class="caja"><h2 class="lema">Copia de seguridad</h2>
      <p class="hueco">${lista ? `El archivo va cifrado: sin tu contraseña no se puede leer. Guárdalo en Archivos, dentro de iCloud Drive. ${ultima ? `Última copia: ${fechaTexto(ultima, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Aún no has hecho ninguna.'}` : 'Primero elige una contraseña. Sin ella nadie podrá leer tus copias.'}</p>
      ${lista ? '<button type="button" class="secundario" data-a="copia">Guardar copia</button>' : ''}
      <button type="button" class="secundario" data-a="contrasena">${lista ? 'Cambiar contraseña' : 'Elegir contraseña'}</button>
      <button type="button" class="secundario" data-a="restaurar">Importar una copia</button></section>`,
  () => {});
  // Se guarda al salir del campo, para no perderlo si se pulsa otro botón de esta hoja.
  form.elements.nombre.onchange = (e) => { localStorage.setItem(CLAVE_NOMBRE, e.target.value.trim()); pintar(); };
}

function hojaContrasena() {
  abrirHoja('Contraseña de las copias', `
    <p>Apúntala en un lugar seguro, como la app Contraseñas. <b>Si la olvidas, nadie podrá recuperar tus copias.</b></p>
    <label>Contraseña (10 caracteres o más)<input type="password" name="una" autocomplete="new-password"></label>
    <label>Repítela<input type="password" name="dos" autocomplete="new-password"></label>
    <p class="nota">Las copias que ya tengas seguirán usando la contraseña anterior.</p>`,
  async (f) => {
    if (f.una.value.length < 10) return 'Usa al menos 10 caracteres.';
    if (f.una.value !== f.dos.value) return 'Las dos contraseñas no coinciden.';
    localStorage.setItem(CLAVE_LLAVE, JSON.stringify(await crearLlave(f.una.value)));
    hojaAjustes();
    aviso('Contraseña guardada. Ya puedes hacer la copia.');
  });
}

async function hacerCopia() {
  const nombre = `libreta-${hoy()}.txt`;
  const f = new File([await cifrar(aCSV(datos, hoy()), llave())], nombre, { type: 'text/plain' });
  try {
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: nombre });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  } catch (e) {
    if (e.name !== 'AbortError') alert('No se ha podido guardar la copia. Inténtalo de nuevo.');
    return;
  }
  localStorage.setItem(CLAVE_COPIA, hoy());
  hoja.close();
  pintar();
  aviso('Copia hecha');
}

archivo.onchange = async () => {
  const f = archivo.files[0];
  archivo.value = '';
  if (!f) return;
  const copia = await f.text().catch(() => '');
  if (!esCopia(copia)) return alert('Ese archivo no es una copia de Libreta. Tus datos no han cambiado.');
  abrirHoja('Importar una copia', '<label>Contraseña de la copia<input type="password" name="una" autocomplete="current-password"></label>', async (c) => {
    let nuevo, abierta;
    try {
      abierta = await descifrar(copia, c.una.value);
      nuevo = deCSV(abierta.texto);
    } catch {
      return 'La contraseña no es correcta o el archivo está dañado. Tus datos no han cambiado.';
    }
    if (!confirm(`La copia tiene ${nuevo.cuentas.length} cuentas y ${nuevo.movs.length} movimientos. Sustituirá todo lo que hay ahora en la app. ¿Continuar?`)) return 'No se ha importado nada.';
    if (!guardar((d) => { Object.assign(d, nuevo); })) return 'No se ha podido guardar.';
    ilegible = false;
    localStorage.setItem(CLAVE_LLAVE, JSON.stringify(abierta.llave));
    ponerAlDia();
    aviso('Copia importada');
  }, 'Importar');
};

function borrar(lista, id, pregunta) {
  if (!confirm(pregunta)) return;
  if (guardar((d) => { d[lista] = d[lista].filter((x) => x.id !== id); })) { hoja.close(); aviso('Borrado'); }
}

function abrirMenu(si) {
  if (si) $('#aviso').textContent = '';
  menu.hidden = !si;
  $('#mas').setAttribute('aria-expanded', si);
}

const ACCIONES = {
  menu: () => abrirMenu(menu.hidden),
  nuevo: (b) => hojaMov(b.tipo),
  tab: (b) => { tab = b.tab; mes = hoy().slice(0, 7); busca = ''; pintar(); scrollTo(0, 0); },
  mes: (b) => { mes = moverMes(mes, Number(b.n)); pintar(); },
  'elegir-mes': (b) => hojaMes(Number(b.anio)),
  'poner-mes': (b) => { mes = b.mes; hoja.close(); pintar(); },
  filtro: (b) => { if (!b.id) filtro.clear(); else if (!filtro.delete(b.id)) filtro.add(b.id); pintar(); },
  'ver-frec': () => { todosFrecuentes = !todosFrecuentes; pintar(); },
  cerrar: () => hoja.close(),
  'nueva-cuenta': () => hojaCuenta(),
  'editar-cuenta': (b) => hojaCuenta(cuenta(b.id)),
  'editar-mov': (b) => { const m = datos.movs.find((x) => x.id === b.id); hojaMov(m.tipo, m); },
  'editar-frec': (b) => { const f = datos.frecuentes.find((x) => x.id === b.id); hojaMov(f.tipo, null, f); },
  'borrar-mov': (b) => borrar('movs', b.id, '¿Borrar este movimiento? No se puede deshacer.'),
  'borrar-frec': (b) => borrar('frecuentes', b.id, '¿Dejar de repetirlo? Los movimientos ya apuntados se conservan.'),
  'borrar-cuenta': (b) => borrar('cuentas', b.id, '¿Borrar esta cuenta? No se puede deshacer.'),
  ajustes: hojaAjustes,
  contrasena: hojaContrasena,
  copia: hacerCopia,
  restaurar: () => archivo.click(),
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b?.dataset.a !== 'menu') abrirMenu(false);
  if (b && !(ilegible && !['restaurar', 'cerrar'].includes(b.dataset.a))) ACCIONES[b.dataset.a](b.dataset);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrirMenu(false); });
vista.addEventListener('input', (e) => {
  if (e.target.id !== 'buscar') return;
  busca = e.target.value;
  $('#selector').hidden = Boolean(normalizar(busca));
  $('#resultados').innerHTML = resultados(); // sin repintar el campo, para no perder el teclado
});
// Solo números y una coma con dos decimales, también con teclado físico o al pegar.
hoja.addEventListener('input', (e) => {
  if (!e.target.matches('[inputmode=decimal]')) return;
  const v = e.target.value;
  const pegado = e.inputType === 'insertFromPaste' ? aCentimos(v) : null;
  const [entero, ...resto] = v.replace(/[^\d.,]/g, '').replaceAll('.', ',').split(',');
  const limpio = pegado !== null ? aTexto(pegado) : entero.slice(0, 9) + (resto.length ? `,${resto.join('').slice(0, 2)}` : '');
  if (limpio !== v) e.target.value = limpio;
});
// iOS mantiene la app en memoria varios días: se revisan los frecuentes al volver.
document.addEventListener('visibilitychange', () => { if (!document.hidden) ponerAlDia(); });

try {
  const crudo = localStorage.getItem(CLAVE);
  if (crudo) datos = validar(JSON.parse(crudo));
} catch {
  ilegible = true;
}
if (!localStorage.getItem(CLAVE_DESDE)) localStorage.setItem(CLAVE_DESDE, hoy());
if (ilegible) pintar(); else ponerAlDia();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
