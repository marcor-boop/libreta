// Cálculos puros. Importes en céntimos enteros y fechas como 'AAAA-MM-DD'.

// Cada categoría: [icono de iconos.js, color].
export const CATEGORIAS = {
  gasto: {
    Supermercado: ['carrito', '#6fd08c'], Restaurantes: ['cubiertos', '#f2a65a'], Transporte: ['coche', '#6cb4f0'],
    Vivienda: ['casa', '#c9a27a'], Suministros: ['bombilla', '#f0d264'], Compras: ['bolsa', '#c98be0'],
    Ocio: ['entrada', '#f07f8f'], Suscripciones: ['tele', '#9a93f0'], Salud: ['corazon', '#f28b82'],
    Deporte: ['pesa', '#5fd0c5'], Viajes: ['avion', '#7fc8f5'], Educación: ['libro', '#e0b36c'],
    'Impuestos y comisiones': ['recibo', '#a9b8ae'], 'Otros gastos': ['caja', '#a9b8ae'],
  },
  ingreso: {
    Nómina: ['billete', '#34d06f'], 'Bizum y amigos': ['personas', '#5fd0c5'], Ventas: ['etiqueta', '#f2a65a'],
    Devoluciones: ['volver', '#f07fa0'], Intereses: ['grafica', '#6cb4f0'], Ayudas: ['banco', '#e0b36c'],
    Regalos: ['regalo', '#c98be0'], 'Otros ingresos': ['moneda', '#a9d86e'],
  },
};

// Manda lo que haya elegido el usuario; las categorías escritas por él empiezan con una etiqueta.
export function estiloCategoria(tipo, cat, estilos = {}) {
  const e = estilos[`${tipo}:${cat}`];
  return e ? [e.icono, e.color] : (Object.hasOwn(CATEGORIAS[tipo], cat) ? CATEGORIAS[tipo][cat] : ['etiqueta', '#8fd3b0']);
}

export function categorias(datos, tipo) {
  const propias = [...datos.movs, ...datos.frecuentes].filter((m) => m.tipo === tipo).map((m) => m.cat);
  return [...new Set([...Object.keys(CATEGORIAS[tipo]), ...propias.sort((a, b) => a.localeCompare(b, 'es'))])];
}

// Se comparan palabras completas, sin acentos: «gas» no coincide con «gasolina».
const PALABRAS = {
  gasto: {
    Supermercado: 'mercadona,lidl,carrefour,aldi,eroski,dia,alcampo,consum,hipercor,bm,supermercado,super,fruteria,panaderia,carniceria,pescaderia',
    Restaurantes: 'restaurante,bar,cafe,cafeteria,cena,comida,desayuno,almuerzo,cerveza,cervezas,copas,pizza,kebab,hamburguesa,mcdonalds,burger king,telepizza,glovo,just eat,uber eats,pintxos,tapas',
    Suscripciones: 'netflix,spotify,hbo,disney,prime,icloud,youtube,dazn,suscripcion,chatgpt,claude',
    Transporte: 'gasolina,gasolinera,diesel,repsol,cepsa,bp,metro,bus,autobus,tren,renfe,taxi,uber,cabify,parking,aparcamiento,peaje,bilbobus,bizkaibus,barik,taller',
    Vivienda: 'alquiler,hipoteca,comunidad,ikea,leroy merlin,muebles',
    Suministros: 'luz,agua,gas,electricidad,internet,fibra,telefono,movil,iberdrola,endesa,naturgy,movistar,vodafone,orange,euskaltel,digi',
    Salud: 'farmacia,medico,dentista,hospital,clinica,gafas,optica,fisio,psicologo',
    Deporte: 'gimnasio,gym,padel,futbol,decathlon,piscina',
    Viajes: 'vuelo,vuelos,hotel,airbnb,booking,ryanair,vueling,iberia,viaje,hostal',
    Educación: 'universidad,matricula,curso,libro,libros,academia,colegio,master',
    Ocio: 'cine,concierto,entradas,teatro,museo,fiesta,discoteca,steam,playstation,juego,videojuego',
    Compras: 'amazon,zara,ropa,zapatos,zapatillas,zalando,aliexpress,shein,temu,primark,el corte ingles,mediamarkt,regalo,peluqueria',
    'Impuestos y comisiones': 'impuesto,impuestos,hacienda,multa,comision,ibi,seguro',
  },
  ingreso: {
    Nómina: 'nomina,salario,sueldo,paga',
    'Bizum y amigos': 'bizum',
    Ventas: 'venta,wallapop,vinted',
    Devoluciones: 'devolucion,reembolso',
    Intereses: 'intereses,interes,dividendo,dividendos',
    Ayudas: 'beca,ayuda,subsidio,paro,pension',
    Regalos: 'regalo,cumpleanos,navidad',
  },
};

export const vacio = () => ({ v: 1, cuentas: [], movs: [], frecuentes: [], reglas: {}, estilos: {}, sobrante: null });

export const normalizar = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function sugerirCategoria(desc, tipo, reglas) {
  const n = normalizar(desc);
  const clave = `${tipo}:${n}`;
  if (Object.hasOwn(reglas, clave)) return reglas[clave];
  for (const [cat, lista] of Object.entries(PALABRAS[tipo])) {
    if (lista.split(',').some((p) => ` ${n} `.includes(` ${p} `))) return cat;
  }
  return '';
}

export function aCentimos(texto) {
  let t = texto.replace(/[\s€]/g, '');
  if (t.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{1,2}$/.test(t)) return null;
    t = t.replaceAll('.', '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replaceAll('.', '');
  }
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

export const fechaLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const iso = (a, m, d) => new Date(Date.UTC(a, m, d)).toISOString().slice(0, 10);

export function moverMes(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  return iso(a, m - 1 + n, 1).slice(0, 7);
}

// Se calcula siempre desde el inicio para que un día 31 vuelva a ser 31 tras febrero.
export function ocurrencia({ inicio, cada }, k) {
  const [a, m, d] = inicio.split('-').map(Number);
  if (cada === 'semana') return iso(a, m - 1, d + 7 * k);
  const mes = m - 1 + k * (cada === 'año' ? 12 : 1);
  const ultimo = new Date(Date.UTC(a, mes + 1, 0)).getUTCDate();
  return iso(a, mes, Math.min(d, ultimo));
}

// Añade los movimientos vencidos. `n` es el siguiente por generar: así no se duplican.
export function aplicarFrecuentes(datos, hoy) {
  let nuevos = 0;
  for (const f of datos.frecuentes) {
    for (let fecha; (fecha = ocurrencia(f, f.n)) <= hoy; f.n++, nuevos++) {
      const { tipo, importe, cuenta, destino, desc, cat } = f;
      const m = { id: `${f.id}-${fecha}-${crypto.randomUUID()}`, tipo, importe, cuenta, desc, fecha };
      datos.movs.push(tipo === 'transferencia' ? { ...m, destino } : { ...m, cat });
    }
  }
  return nuevos;
}

export function saldo(datos, id, hoy) {
  let s = datos.cuentas.find((c) => c.id === id).inicial;
  for (const m of datos.movs) {
    if (m.fecha > hoy) continue;
    if (m.cuenta === id) s += m.tipo === 'ingreso' ? m.importe : -m.importe;
    if (m.destino === id) s += m.importe;
  }
  return s;
}

const total = (movs, tipo) => movs.reduce((s, m) => s + (m.tipo === tipo ? m.importe : 0), 0);
export const resumen = (movs) => ({ ingresos: total(movs, 'ingreso'), gastos: total(movs, 'gasto') });

export function porCategoria(movs, tipo) {
  const t = new Map();
  for (const m of movs) if (m.tipo === tipo) t.set(m.cat, (t.get(m.cat) ?? 0) + m.importe);
  return [...t].sort((x, y) => y[1] - x[1]);
}

// Ahorro de fin de mes: { origen, destino, ingresos, gastos, desde }. Suma los ingresos de unas cuentas y resta los gastos de otras.
export const resumenSobrante = (s, movs) => ({
  ingresos: total(movs.filter((m) => s.ingresos.includes(m.cuenta)), 'ingreso'),
  gastos: total(movs.filter((m) => s.gastos.includes(m.cuenta)), 'gasto'),
});

// TIN y TAE en centésimas de punto (2,50 % = 250), con abono mensual.
export const taeDeTin = (tin) => Math.round(((1 + tin / 120000) ** 12 - 1) * 10000);
export const tinDeTae = (tae) => Math.round(((1 + tae / 10000) ** (1 / 12) - 1) * 120000);

// Abona cada mes terminado: saldo del último día × TIN / 12, menos el 19 % si el banco lo retiene. `desde` es el siguiente mes por abonar.
export function aplicarIntereses(datos, hoy) {
  let nuevos = 0;
  for (const c of datos.cuentas) {
    if (!c.interes) continue;
    for (; c.interes.desde < hoy.slice(0, 7); c.interes.desde = moverMes(c.interes.desde, 1)) {
      const [a, m] = c.interes.desde.split('-').map(Number);
      const fecha = iso(a, m, 0);
      const bruto = Math.round(saldo(datos, c.id, fecha) * c.interes.tin / 120000);
      const importe = bruto - (c.interes.retencion ? Math.round(bruto * 0.19) : 0);
      if (importe <= 0) continue;
      datos.movs.push({ id: crypto.randomUUID(), tipo: 'ingreso', importe, cuenta: c.id, desc: `Intereses ${c.nombre}`, cat: 'Intereses', fecha });
      nuevos++;
    }
  }
  return nuevos;
}

// Cierra los meses terminados: primero los intereses y, el día 1, pasa lo que sobró de `sobrante.origen` a `sobrante.destino`.
export function aplicarMeses(datos, hoy) {
  const s = datos.sobrante;
  let nuevos = 0;
  for (; s && s.desde < hoy.slice(0, 7); s.desde = moverMes(s.desde, 1)) {
    const fecha = `${moverMes(s.desde, 1)}-01`;
    aplicarIntereses(datos, fecha);
    const { ingresos, gastos } = resumenSobrante(s, datos.movs.filter((m) => m.fecha.startsWith(s.desde)));
    if (ingresos <= gastos) continue;
    datos.movs.push({ id: crypto.randomUUID(), tipo: 'transferencia', importe: ingresos - gastos, cuenta: s.origen, destino: s.destino, desc: 'Ahorro de fin de mes', fecha });
    nuevos++;
  }
  aplicarIntereses(datos, hoy);
  return nuevos;
}

// Total de todas las cuentas al acabar cada mes, un año como mucho. El primer punto, sin mes, son los saldos iniciales.
export function patrimonioMeses(datos, hoy) {
  const actual = hoy.slice(0, 7), tope = moverMes(actual, -11);
  const primero = datos.movs.reduce((a, m) => (m.fecha < a ? m.fecha : a), hoy).slice(0, 7);
  const puntos = primero < tope ? [] : [{ mes: null, total: datos.cuentas.reduce((s, c) => s + c.inicial, 0) }];
  for (let mes = primero < tope ? tope : primero; mes <= actual; mes = moverMes(mes, 1)) {
    const fecha = mes === actual ? hoy : `${mes}-31`;
    puntos.push({ mes, total: datos.cuentas.reduce((s, c) => s + saldo(datos, c.id, fecha), 0) });
  }
  return puntos;
}

const esTexto = (x) => typeof x === 'string';
export const esFecha = (x) => {
  if (!esTexto(x) || !/^(19|20|21)\d\d-\d\d-\d\d$/.test(x)) return false;
  const [a, m, d] = x.split('-').map(Number);
  return m >= 1 && m <= 12 && iso(a, m - 1, d) === x;
};

// Comprueba una copia antes de aceptarla; lanza un error si algo no cuadra.
export function validar(d) {
  const exige = (ok) => { if (!ok) throw new Error('El archivo no es una copia válida de Libreta.'); };
  exige(d && d.v === 1 && [d.cuentas, d.movs, d.frecuentes].every(Array.isArray));
  exige(d.reglas && typeof d.reglas === 'object' && !Array.isArray(d.reglas));
  // Los datos y copias anteriores a esta versión no los traen.
  d.estilos ??= {};
  d.sobrante ??= null;
  exige(typeof d.estilos === 'object' && !Array.isArray(d.estilos));
  // El color acaba dentro de un atributo style: solo se admite #rrggbb.
  const color = (x) => esTexto(x) && /^#[0-9a-f]{6}$/i.test(x);
  const tasa = (x) => Number.isSafeInteger(x) && x >= 0 && x <= 10000;
  const cat = (x) => esTexto(x) && x.trim() !== '';
  const unicos = (l) => l.every((x) => x && esTexto(x.id) && x.id) && new Set(l.map((x) => x.id)).size === l.length;
  exige(unicos(d.cuentas) && unicos(d.movs) && unicos(d.frecuentes));
  exige(d.cuentas.every((c) => esTexto(c.nombre) && esTexto(c.icono) && (c.color === undefined || color(c.color)) && Number.isSafeInteger(c.inicial) &&
    (c.interes === undefined || (tasa(c.interes.tin) && tasa(c.interes.tae) && typeof c.interes.retencion === 'boolean' && esFecha(`${c.interes.desde}-01`)))));
  const ids = new Set(d.cuentas.map((c) => c.id));
  const operacion = (m) =>
    Number.isSafeInteger(m.importe) && m.importe > 0 && ids.has(m.cuenta) && esTexto(m.desc) &&
    (m.tipo === 'transferencia'
      ? ids.has(m.destino) && m.destino !== m.cuenta
      : Object.hasOwn(CATEGORIAS, m.tipo) && cat(m.cat) && m.destino === undefined);
  exige(d.movs.every((m) => operacion(m) && esFecha(m.fecha)));
  exige(d.frecuentes.every((f) =>
    operacion(f) && esFecha(f.inicio) && ['semana', 'mes', 'año'].includes(f.cada) && Number.isSafeInteger(f.n) && f.n >= 0));
  exige(Object.entries(d.reglas).every(([k, c]) => {
    const tipo = k.split(':')[0];
    return Object.hasOwn(CATEGORIAS, tipo) && cat(c);
  }));
  exige(Object.entries(d.estilos).every(([k, e]) => Object.hasOwn(CATEGORIAS, k.split(':')[0]) && e && esTexto(e.icono) && color(e.color)));
  // Antes salía siempre de «Cuenta corriente», con sus ingresos y los gastos de todas: se convierte tal cual.
  if (d.sobrante && d.sobrante.origen === undefined) {
    const corrientes = d.cuentas.filter((c) => ` ${normalizar(c.nombre)} `.includes(' cuenta corriente ')).map((c) => c.id);
    exige(ids.has(d.sobrante.destino));
    d.sobrante = corrientes.length && corrientes[0] !== d.sobrante.destino ? { ...d.sobrante, origen: corrientes[0], ingresos: corrientes, gastos: [...ids] } : null;
  }
  const s = d.sobrante;
  exige(s === null || (ids.has(s.origen) && ids.has(s.destino) && s.origen !== s.destino && esFecha(`${s.desde}-01`) &&
    [s.ingresos, s.gastos].every((l) => Array.isArray(l) && new Set(l).size === l.length && l.every((id) => ids.has(id)))));
  return d;
}

export const aTexto = (c) => `${c < 0 ? '-' : ''}${(Math.abs(c) / 100).toFixed(2).replace('.', ',')}`;

// Copia en un solo CSV. Lo anterior a un año se suma al saldo inicial de cada cuenta: el dinero cuadra y ocupa menos.
const COLUMNAS = ['registro', 'id', 'tipo', 'importe', 'cuenta', 'destino', 'descripcion', 'categoria', 'fecha', 'repite', 'hechos', 'icono', 'tin', 'tae', 'retencion', 'desde', 'color'];
const COLUMNAS_ANTES = COLUMNAS.slice(0, -1); // copias hechas antes de poder elegir color

export function aCSV(datos, hoy) {
  const [a, m, d] = hoy.split('-').map(Number);
  const corte = iso(a - 1, m - 1, d);
  const vispera = iso(a - 1, m - 1, d - 1);
  const op = (x) => ({ id: x.id, tipo: x.tipo, importe: aTexto(x.importe), cuenta: x.cuenta, destino: x.destino, descripcion: x.desc, categoria: x.cat });
  const filas = [
    ...datos.cuentas.map((c) => ({ registro: 'cuenta', id: c.id, descripcion: c.nombre, importe: aTexto(saldo(datos, c.id, vispera)), icono: c.icono, color: c.color,
      ...(c.interes && { tin: aTexto(c.interes.tin), tae: aTexto(c.interes.tae), retencion: c.interes.retencion ? 'si' : 'no', desde: c.interes.desde }) })),
    ...datos.movs.filter((x) => x.fecha >= corte).map((x) => ({ registro: 'movimiento', ...op(x), fecha: x.fecha })),
    ...datos.frecuentes.map((f) => ({ registro: 'frecuente', ...op(f), fecha: f.inicio, repite: f.cada, hechos: f.n })),
    ...Object.entries(datos.reglas).map(([id, categoria]) => ({ registro: 'regla', id, categoria })),
    ...Object.entries(datos.estilos).map(([id, e]) => ({ registro: 'estilo', id, ...e })),
    ...(datos.sobrante ? [{ registro: 'sobrante', cuenta: datos.sobrante.origen, destino: datos.sobrante.destino, desde: datos.sobrante.desde,
      descripcion: JSON.stringify(datos.sobrante.ingresos), categoria: JSON.stringify(datos.sobrante.gastos) }] : []),
  ];
  const celda = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  // El BOM inicial hace que Excel muestre bien los acentos.
  return '\ufeff' + [COLUMNAS, ...filas.map((f) => COLUMNAS.map((c) => f[c]))].map((f) => f.map(celda).join(';')).join('\r\n') + '\r\n';
}

export function deCSV(texto) {
  const filas = [[]];
  for (const [, celda, fin] of texto.replace(/^\ufeff/, '').matchAll(/("(?:[^"]|"")*"|[^;\r\n]*)(;|\r?\n|$)/g)) {
    filas.at(-1).push(celda.startsWith('"') ? celda.slice(1, -1).replaceAll('""', '"') : celda);
    if (fin !== ';') filas.push([]);
  }
  const [cabecera, ...resto] = filas.filter((f) => f.length > 1);
  if (![COLUMNAS, COLUMNAS_ANTES].some((c) => c.join() === cabecera?.join())) throw new Error('No es una copia de Libreta.');
  const d = vacio();
  for (const fila of resto) {
    if (fila.length !== cabecera.length) throw new Error('Hay una fila incompleta.');
    const x = Object.fromEntries(cabecera.map((c, i) => [c, fila[i]]));
    const abs = aCentimos(x.importe.replace(/^-/, ''));
    const importe = abs && x.importe.startsWith('-') ? -abs : abs;
    // Excel puede cambiar las fechas a dd/mm/aaaa al volver a guardar.
    const fecha = x.fecha.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$2-$1');
    const op = { id: x.id, tipo: x.tipo, importe, cuenta: x.cuenta, desc: x.descripcion, ...(x.tipo === 'transferencia' ? { destino: x.destino } : { cat: x.categoria }) };
    if (x.registro === 'cuenta') d.cuentas.push({ id: x.id, nombre: x.descripcion, icono: x.icono, inicial: importe, ...(x.color && { color: x.color }),
      ...(x.desde && { interes: { tin: aCentimos(x.tin), tae: aCentimos(x.tae), retencion: { si: true, no: false }[x.retencion], desde: x.desde } }) });
    else if (x.registro === 'movimiento') d.movs.push({ ...op, fecha });
    else if (x.registro === 'frecuente') d.frecuentes.push({ ...op, cada: x.repite, inicio: fecha, n: /^\d+$/.test(x.hechos) ? Number(x.hechos) : NaN });
    else if (x.registro === 'regla') d.reglas[x.id] = x.categoria;
    else if (x.registro === 'estilo') d.estilos[x.id] = { icono: x.icono, color: x.color };
    else if (x.registro === 'sobrante') d.sobrante = { destino: x.destino, desde: x.desde, ...(x.cuenta && { origen: x.cuenta, ingresos: JSON.parse(x.descripcion), gastos: JSON.parse(x.categoria) }) };
    else throw new Error('Hay una fila desconocida.');
  }
  return validar(d);
}

// Busca todas las palabras, sin distinguir acentos ni mayúsculas.
export function buscar(datos, texto) {
  const palabras = normalizar(texto).split(' ');
  const nombre = (id) => datos.cuentas.find((c) => c.id === id)?.nombre ?? '';
  return datos.movs.filter((m) => {
    const t = normalizar([m.desc, m.cat ?? 'transferencia', nombre(m.cuenta), nombre(m.destino), aTexto(m.importe)].join(' '));
    return palabras.every((p) => t.includes(p));
  });
}

// Círculos sin solaparse para valores ya ordenados de mayor a menor. Devuelve centros y radios en % del ancho, y el alto que ocupan.
export function burbujas(valores) {
  const HUECO = 0.03;
  const puestas = [];
  for (const v of valores) {
    const r = Math.max(Math.sqrt(v / valores[0]), 0.36); // los más pequeños crecen para poder leerse y tocarse
    let mejor = { x: 0, y: 0 }, nota = Infinity;
    const prueba = (x, y) => {
      const n = Math.hypot(x, y * 1.5);
      if (n < nota && puestas.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + r + HUECO - 1e-9)) { nota = n; mejor = { x, y }; }
    };
    // Alrededor de la mayor, para repartirlas a ambos lados.
    if (puestas.length) for (let i = 0; i < 40; i++) prueba(Math.cos(0.45 + i * Math.PI / 20) * (1 + r + HUECO), -Math.sin(0.45 + i * Math.PI / 20) * (1 + r + HUECO));
    // Tocando a la vez a cada pareja ya puesta, por sus dos lados.
    puestas.forEach((a, i) => puestas.slice(i + 1).forEach((b) => {
      const A = a.r + r + HUECO, B = b.r + r + HUECO, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      const t = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(A * A - t * t);
      if (!(h >= 0)) return;
      for (const s of [h, -h]) prueba(a.x + (t * dx - s * dy) / d, a.y + (t * dy + s * dx) / d);
    }));
    puestas.push({ ...mejor, r });
  }
  const lado = (f, g) => g(...puestas.map(f));
  const x0 = lado((p) => p.x - p.r, Math.min), x1 = lado((p) => p.x + p.r, Math.max);
  const y0 = lado((p) => p.y - p.r, Math.min), y1 = lado((p) => p.y + p.r, Math.max);
  const escala = Math.min(100 / (x1 - x0), 88 / (y1 - y0), 30);
  return {
    alto: (y1 - y0) * escala,
    circulos: puestas.map((p) => ({ x: 50 + (p.x - (x0 + x1) / 2) * escala, y: (p.y - y0) * escala, r: p.r * escala })),
  };
}

export function gastosPorDia(movs, mes) {
  const [a, m] = mes.split('-').map(Number);
  const dias = Array(new Date(Date.UTC(a, m, 0)).getUTCDate()).fill(0);
  for (const x of movs) if (x.tipo === 'gasto' && x.fecha.startsWith(mes)) dias[Number(x.fecha.slice(8)) - 1] += x.importe;
  return dias;
}
