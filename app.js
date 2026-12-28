import { leerEuros, leerPorcentaje, leerCartones, leerNumeroCarton, contarCartones, repartir, MAX_CARTONES } from './calc.js';
import { cargar, guardar, validar, partidaNueva, esClave } from './store.js';

const $ = (id) => document.getElementById(id);
const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const euros = (centimos) => eur.format(centimos / 100);
const pct = (n) => `${(n / 100).toLocaleString('es-ES')} %`;
const plural = (n, uno, varios) => `${n.toLocaleString('es-ES')} ${n === 1 ? uno : varios}`;
const CAMPOS = ['precio', 'desde', 'hasta', 'cartones', 'linea', 'bingo'];

function el(tag, clase, ...hijos) {
  const n = document.createElement(tag);
  if (clase) n.className = clase;
  n.append(...hijos);
  return n;
}

const inicio = cargar();
let estado = inicio.estado;

function persistir() {
  if (guardar(estado)) return true;
  avisar('No se ha podido guardar en el dispositivo. Exporta una copia y libera espacio.');
  return false;
}

/* ---------- Animación de entrada ---------- */

// Un toque la salta. Al acabar se retira de la página.
$('intro').addEventListener('click', () => $('intro').classList.add('saltar'));
$('intro').addEventListener('animationend', (e) => { if (e.target === $('intro')) $('intro').remove(); });

/* ---------- Avisos y confirmaciones ---------- */

let temporizador;
function avisar(texto) {
  $('mensaje').textContent = texto;
  $('mensaje').hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { $('mensaje').hidden = true; }, 3500);
}

function confirmar(titulo, texto, accion, peligro = true) {
  const d = $('dialogo');
  if (d.open) return Promise.resolve(false);
  $('d-titulo').textContent = titulo;
  $('d-texto').textContent = texto;
  $('d-si').textContent = accion;
  $('d-si').classList.toggle('peligro', peligro);
  d.returnValue = 'no'; // Escape o cerrar equivale a cancelar
  d.showModal();
  $('d-no').focus();
  return new Promise((r) => { d.addEventListener('close', () => r(d.returnValue === 'si'), { once: true }); });
}

/* ---------- Premios ---------- */

function leerRango(f = estado.partida.form) {
  const desde = leerNumeroCarton(f.desde);
  const hasta = leerNumeroCarton(f.hasta);
  const mal = [f.desde, f.hasta].some((t) => t.trim() !== '' && leerNumeroCarton(t) === null)
    || (desde !== null && hasta !== null && hasta < desde);
  return { desde, hasta, mal, cuantos: mal ? null : contarCartones(desde, hasta) };
}

function leerReparto() {
  const f = estado.partida.form;
  const v = {
    precio: leerEuros(f.precio),
    cartones: leerCartones(f.cartones),
    linea: leerPorcentaje(f.linea),
    bingo: leerPorcentaje(f.bingo),
  };
  const rango = leerRango();
  const suma = v.linea === null || v.bingo === null ? null : v.linea + v.bingo;
  const valido = v.precio !== null && v.cartones !== null && !rango.mal && suma !== null && suma <= 10000;
  return { v, rango, suma, resultado: valido ? repartir(v) : null };
}

function textoSobrante(r) {
  return `Incluye ${r.sobrante === 1 ? '1 céntimo' : `${r.sobrante} céntimos`} de redondeo en el bingo.`;
}

function filasReparto(r, p) {
  const dl = el('dl', 'reparto');
  const filas = [['linea', 'Línea', p.linea], ['bingo', 'Bingo', p.bingo]];
  if (p.linea + p.bingo < 10000) filas.push(['resto', 'Sin repartir', 10000 - p.linea - p.bingo]);
  for (const [k, nombre, parte] of filas) {
    dl.append(el('div', `fila ${k}`, el('dt', '', `${nombre} `, el('small', '', pct(parte))), el('dd', '', euros(r[k]))));
  }
  return dl;
}

function pintarPremios() {
  const f = estado.partida.form;
  for (const k of CAMPOS) if ($(k).value !== f[k]) $(k).value = f[k];
  const { v, rango, suma, resultado } = leerReparto();

  const error = (k, malo, msg) => {
    $(`e-${k}`).textContent = malo ? msg : '';
    $(k).setAttribute('aria-invalid', String(malo));
  };
  error('precio', v.precio === null, 'Escribe un precio entre 0,01 y 1000 €, por ejemplo 1,50.');
  error('cartones', f.cartones.trim() !== '' && v.cartones === null, 'Escribe un número entero entre 1 y 100000.');
  for (const k of ['desde', 'hasta']) $(k).setAttribute('aria-invalid', String(rango.mal));
  $('e-rango').textContent = rango.mal ? 'El último cartón no puede ser menor que el primero. Usa solo números.' : '';
  // El número de vendidos se puede corregir a mano, por si quedó alguno sin vender.
  $('n-cartones').hidden = rango.cuantos === null || v.cartones === null || rango.cuantos === v.cartones;
  $('n-cartones').textContent = rango.cuantos === null ? '' : `Por la numeración serían ${rango.cuantos.toLocaleString('es-ES')}.`;
  for (const k of ['linea', 'bingo']) $(k).setAttribute('aria-invalid', String(v[k] === null || suma > 10000));
  $('suma').classList.toggle('error', suma === null || suma > 10000);
  $('suma').textContent = suma === null ? 'Escribe los dos porcentajes, de 0 a 100, con dos decimales como mucho.'
    : suma > 10000 ? `Suman ${pct(suma)}: sobra un ${pct(suma - 10000)}.`
      : suma < 10000 ? `Suman ${pct(suma)}: queda un ${pct(10000 - suma)} sin repartir.` : 'Suman 100 %.';

  const caja = $('resultado');
  if (resultado) {
    caja.replaceChildren(el('div', 'panel resultado',
      el('p', 'total', el('span', '', 'Recaudado'), el('strong', '', euros(resultado.total))),
      filasReparto(resultado, v),
      ...(resultado.sobrante ? [el('p', 'nota', textoSobrante(resultado))] : [])));
  } else {
    caja.replaceChildren(el('p', 'vacio', f.cartones.trim() === ''
      ? 'Escribe la numeración o los cartones vendidos para ver el reparto.' : 'Revisa los datos marcados para ver el reparto.'));
  }

  $('botes').hidden = !resultado;
  if (resultado) {
    $('botes').replaceChildren(
      el('span', 'linea', 'Línea ', el('strong', '', euros(resultado.linea))),
      el('span', 'bingo', 'Bingo ', el('strong', '', euros(resultado.bingo))));
  }
}

$('form').addEventListener('input', (e) => {
  if (!CAMPOS.includes(e.target.name)) return;
  const f = estado.partida.form;
  const antes = leerRango(f).cuantos;
  f[e.target.name] = e.target.value;
  if (e.target.name === 'desde' || e.target.name === 'hasta') {
    const ahora = leerRango(f).cuantos;
    if (ahora !== null) f.cartones = String(ahora);
    else if (antes !== null && f.cartones === String(antes)) f.cartones = '';
  }
  persistir();
  pintarPremios();
});
$('form').addEventListener('submit', (e) => { e.preventDefault(); document.activeElement.blur(); });
$('form').addEventListener('click', (e) => {
  const paso = Number(e.target.closest('[data-paso]')?.dataset.paso);
  if (!paso) return;
  const n = (leerCartones(estado.partida.form.cartones) || 0) + paso;
  if (n > MAX_CARTONES) return;
  estado.partida.form.cartones = n > 0 ? String(n) : '';
  persistir();
  pintarPremios();
});

/* ---------- Números ---------- */

const celdas = Array.from({ length: 90 }, (_, i) => {
  const b = el('button', '', String(i + 1));
  b.type = 'button';
  b.dataset.n = i + 1;
  return b;
});
$('tablero').append(...celdas);

function pintarNumeros() {
  const c = estado.partida.cantados;
  const ultimo = c.at(-1);
  const marcados = new Set(c);
  celdas.forEach((b, i) => {
    b.setAttribute('aria-pressed', String(marcados.has(i + 1)));
    b.classList.toggle('ultimo', i + 1 === ultimo);
  });
  $('tablero').classList.toggle('grandes', estado.ajustes.grandes);
  $('ultimo').replaceChildren(el('span', 'oculto', ultimo ? 'Último número: ' : 'Sin números'), ultimo ? String(ultimo) : '');
  $('ultimo').classList.toggle('vacia', !ultimo);
  $('cuenta').textContent = c.length === 90 ? 'Han salido los 90'
    : `${plural(c.length, 'cantado', 'cantados')}, ${c.length === 89 ? 'queda' : 'quedan'} ${90 - c.length}`;
  const previos = c.slice(-6, -1).reverse();
  $('previos').replaceChildren(...previos.map((n) => el('li', '', String(n))));
  $('deshacer').disabled = !c.length;
  $('reiniciar').disabled = !c.length;
  $('orden').hidden = !c.length;
  $('orden-lista').textContent = c.join(' · ');
}

$('tablero').addEventListener('click', async (e) => {
  const n = Number(e.target.closest('button')?.dataset.n);
  if (!n) return;
  if (estado.partida.cantados.includes(n)) {
    if (!await confirmar(`¿Quitar el ${n}?`, 'Este número ya está marcado como cantado.', `Quitar el ${n}`)) return;
    estado.partida.cantados = estado.partida.cantados.filter((x) => x !== n);
  } else {
    estado.partida.cantados.push(n);
    estado.partida.inicio ??= new Date().toISOString();
  }
  persistir();
  pintarNumeros();
});

$('deshacer').addEventListener('click', () => {
  const n = estado.partida.cantados.pop();
  if (!n) return;
  persistir();
  pintarNumeros();
  avisar(`Quitado el ${n}.`);
});

$('reiniciar').addEventListener('click', async () => {
  const n = estado.partida.cantados.length;
  if (!await confirmar('¿Reiniciar la partida?',
    `Se ${n === 1 ? 'borrará el número cantado' : `borrarán los ${n} números cantados`} y no se guardará en el historial. El precio, los cartones y los porcentajes se quedan como están.`,
    'Reiniciar')) return;
  estado.partida = partidaNueva(estado.partida.form);
  persistir();
  pintar();
});

$('terminar').addEventListener('click', async () => {
  const { v, rango, resultado } = leerReparto();
  const { cantados, form, inicio: desde } = estado.partida;
  if (!cantados.length && !resultado) {
    avisar('Aún no hay nada que guardar: marca números o rellena el reparto.');
    return;
  }
  const texto = `${plural(cantados.length, 'número cantado', 'números cantados')}. ${resultado
    ? `${rango.cuantos === null ? '' : `Cartones del ${rango.desde} al ${rango.hasta}. `}Línea ${euros(resultado.linea)}, bingo ${euros(resultado.bingo)}.`
    : 'Atención: el reparto está incompleto, así que se guardará sin premios.'} Después empezará una partida nueva con el mismo precio y porcentajes.`;
  if (!await confirmar('¿Terminar la partida?', texto, 'Guardar', false)) return;
  const anterior = estado;
  estado = {
    ...estado,
    historial: [{
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      inicio: desde,
      fin: new Date().toISOString(),
      cantados,
      reparto: resultado && {
        precio: v.precio,
        cartones: v.cartones,
        desde: rango.cuantos === null ? null : rango.desde,
        hasta: rango.cuantos === null ? null : rango.hasta,
        pctLinea: v.linea,
        pctBingo: v.bingo,
        ...resultado,
      },
    }, ...estado.historial],
    partida: partidaNueva({
      ...form,
      cartones: '',
      // La siguiente partida continúa la numeración donde acabó esta.
      desde: rango.cuantos === null ? form.desde : rango.hasta < 999999 ? String(rango.hasta + 1) : '',
      hasta: '',
    }),
  };
  if (!persistir()) { estado = anterior; return; }
  pintar();
  location.hash = '#historial';
  avisar('Partida guardada en el historial.');
});

/* ---------- Historial ---------- */

const fechaHora = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function pintarHistorial() {
  const h = estado.historial;
  $('borrar-todo').hidden = !h.length;
  $('lista').replaceChildren(...(h.length ? h.map((g) => {
    const r = g.reparto;
    const cuando = fechaHora.format(new Date(g.fin));
    const borrar = el('button', 'boton peligro', 'Borrar');
    borrar.type = 'button';
    borrar.dataset.borrar = g.id;
    borrar.setAttribute('aria-label', `Borrar la partida del ${cuando}`);
    const caja = el('article', 'panel partida', el('h3', '', cuando));
    if (r) {
      caja.append(
        el('p', 'total', el('span', '', `${plural(r.cartones, 'cartón', 'cartones')} a ${euros(r.precio)}`), el('strong', '', euros(r.total))),
        ...(r.desde === null ? [] : [el('p', 'nota', `Del nº ${r.desde} al nº ${r.hasta}`)]),
        filasReparto(r, { linea: r.pctLinea, bingo: r.pctBingo }));
      if (r.sobrante) caja.append(el('p', 'nota', textoSobrante(r)));
    } else caja.append(el('p', 'nota', 'Guardada sin reparto de premios.'));
    if (g.cantados.length) {
      caja.append(el('details', '', el('summary', '', plural(g.cantados.length, 'número cantado', 'números cantados')),
        el('p', 'secuencia', g.cantados.join(' · '))));
    } else caja.append(el('p', 'nota', 'Sin números cantados.'));
    caja.append(borrar);
    return caja;
  }) : [el('p', 'vacio', 'Aún no hay partidas. Aparecerán aquí al pulsar «Terminar y guardar partida» en Números.')]));
}

$('lista').addEventListener('click', async (e) => {
  const id = e.target.closest('[data-borrar]')?.dataset.borrar;
  if (!id) return;
  const g = estado.historial.find((x) => x.id === id);
  if (!await confirmar('¿Borrar esta partida?', `Partida del ${fechaHora.format(new Date(g.fin))}. No se puede deshacer.`, 'Borrar')) return;
  estado.historial = estado.historial.filter((x) => x.id !== id);
  persistir();
  pintarHistorial();
});

$('borrar-todo').addEventListener('click', async () => {
  const n = estado.historial.length;
  if (!await confirmar('¿Borrar todo el historial?', `Se ${n === 1 ? 'borrará 1 partida' : `borrarán ${n} partidas`}. No se puede deshacer.`, 'Borrar todo')) return;
  estado.historial = [];
  persistir();
  pintarHistorial();
});

/* ---------- Ajustes y copias ---------- */

function pintarAjustes() {
  const a = estado.ajustes;
  window.ponerTema(a.tema);
  document.querySelector(`[name=tema][value=${a.tema}]`).checked = true;
  document.querySelector(`[name=grandes][value=${a.grandes ? 'si' : 'no'}]`).checked = true;
}

$('ajustes').addEventListener('change', (e) => {
  if (e.target.name === 'tema') estado.ajustes.tema = e.target.value;
  else if (e.target.name === 'grandes') estado.ajustes.grandes = e.target.value === 'si';
  else return;
  persistir();
  pintar();
});

$('exportar').addEventListener('click', async () => {
  const d = new Date();
  const dia = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const nombre = `facelabingo-${dia}.json`;
  const archivo = new File([JSON.stringify({ app: 'FacelaBingo', exportado: d.toISOString(), ...estado }, null, 2)], nombre, { type: 'application/json' });
  // En el iPhone, la hoja de compartir permite «Guardar en Archivos», AirDrop, correo…
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo] });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const a = el('a');
  a.href = URL.createObjectURL(archivo);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  avisar('Copia exportada.');
});

$('importar').addEventListener('click', () => $('archivo').click());
$('archivo').addEventListener('change', async () => {
  const [archivo] = $('archivo').files;
  if (!archivo) return;
  let nuevo;
  try {
    const texto = await archivo.text();
    let json;
    try { json = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia de FacelaBingo.'); }
    nuevo = validar(json);
  } catch (err) {
    avisar(`No se ha importado nada. ${err.message}`);
    return;
  } finally {
    $('archivo').value = '';
  }
  const resumen = (e) => `${plural(e.historial.length, 'partida', 'partidas')} en el historial y ${plural(e.partida.cantados.length, 'número cantado', 'números cantados')}`;
  if (!await confirmar('¿Importar esta copia?',
    `La copia tiene ${resumen(nuevo)}. Sustituirá a lo que hay ahora en el dispositivo: ${resumen(estado)}.`, 'Sustituir')) return;
  const anterior = estado;
  estado = nuevo;
  if (!persistir()) { estado = anterior; return; }
  pintar();
  avisar('Copia importada.');
});

/* ---------- Navegación ---------- */

const secciones = [...document.querySelectorAll('main > section')];
function navegar() {
  const id = secciones.some((s) => `#${s.id}` === location.hash) ? location.hash.slice(1) : 'premios';
  for (const s of secciones) s.hidden = s.id !== id;
  for (const a of document.querySelectorAll('.pestanas a')) {
    if (a.hash === `#${id}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
}
document.querySelector('.pestanas').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  history.replaceState(null, '', a.hash);
  navegar();
});
addEventListener('hashchange', navegar);

function pintar() {
  pintarAjustes();
  pintarPremios();
  pintarNumeros();
  pintarHistorial();
}

// Si la app está abierta también en otra pestaña, las dos ven los mismos datos.
addEventListener('storage', (e) => {
  if (e.key === null || esClave(e.key)) { estado = cargar().estado; pintar(); }
});

pintar();
navegar();
if (inicio.error) avisar('No se han podido leer los datos guardados. Si tienes una copia, impórtala en Ajustes.');
navigator.storage?.persist?.().catch(() => {});

/* ---------- Sin conexión y actualizaciones ---------- */

async function prepararServiceWorker() {
  const sw = navigator.serviceWorker;
  let habiaVersion = Boolean(sw.controller);
  let recargando = false;
  sw.addEventListener('controllerchange', () => {
    pedirVersion();
    // La primera instalación no necesita recargar; un cambio de versión, sí.
    if (habiaVersion && !recargando) { recargando = true; location.reload(); }
    habiaVersion = true;
  });
  const pedirVersion = () => {
    if (!sw.controller) return;
    const canal = new MessageChannel();
    canal.port1.onmessage = (e) => { $('version').textContent = `FacelaBingo ${e.data}. Lista para usar sin conexión.`; };
    sw.controller.postMessage('version', [canal.port2]);
  };
  pedirVersion();

  const reg = await sw.register('sw.js', { updateViaCache: 'none' });
  const ofrecer = () => { if (reg.waiting && sw.controller) $('actualizar').hidden = false; };
  $('btn-actualizar').addEventListener('click', () => reg.waiting?.postMessage('activar'));
  const vigilar = (w) => w?.addEventListener('statechange', ofrecer);
  ofrecer();
  vigilar(reg.installing);
  reg.addEventListener('updatefound', () => vigilar(reg.installing));

  // iOS reanuda la app sin recargarla: hay que buscar versiones al volver a ella.
  const buscar = () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); };
  document.addEventListener('visibilitychange', buscar);
  setInterval(buscar, 60 * 60 * 1000);
}
if ('serviceWorker' in navigator) prepararServiceWorker().catch((e) => console.warn('Sin service worker:', e));
