// Datos guardados en el dispositivo, y validación de las copias importadas.

// GitHub Pages comparte almacenamiento entre todos los repositorios de un
// mismo usuario, así que la clave lleva el nombre de la app.
const CLAVE = 'facelabingo.datos';
const FORMATO = 2;

export const formInicial = () => ({
  precio: '1', desde: '', hasta: '', cartones: '', linea: '20', bingo: '80',
});
export const partidaNueva = (form = formInicial()) => ({ inicio: null, form, cantados: [] });
export const estadoInicial = () => ({
  formato: FORMATO,
  partida: partidaNueva(),
  historial: [],
  ajustes: { tema: 'auto', grandes: false },
});

const falla = (msg) => { throw new Error(msg); };
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const fecha = (x) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : falla('Hay una fecha no válida.'));
const entero = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : falla('Hay un importe no válido.'));

function cantados(x) {
  if (!Array.isArray(x) || new Set(x).size !== x.length
    || !x.every((n) => Number.isInteger(n) && n >= 1 && n <= 90)) falla('Hay números cantados no válidos.');
  return [...x];
}

function reparto(x) {
  if (x === null) return null;
  if (!esObjeto(x)) falla('Hay un reparto no válido.');
  const r = {};
  for (const k of ['precio', 'cartones', 'pctLinea', 'pctBingo', 'total', 'linea', 'bingo', 'resto', 'sobrante']) r[k] = entero(x[k]);
  const numerados = x.desde !== null && x.hasta !== null;
  r.desde = numerados ? entero(x.desde) : null;
  r.hasta = numerados ? entero(x.hasta) : null;
  if (r.pctLinea + r.pctBingo > 10000 || (numerados && r.hasta < r.desde)) falla('Hay un reparto no válido.');
  if (r.precio * r.cartones !== r.total || r.linea + r.bingo + r.resto !== r.total) {
    falla('Hay un reparto que no cuadra con su total.');
  }
  return r;
}

// Las copias de la versión 1.0 tenían una parte para la organización: pasa a «resto».
function desdeFormato1(x) {
  return {
    ...x,
    formato: FORMATO,
    historial: x.historial.map((h) => (!esObjeto(h) || !esObjeto(h.reparto) ? h : {
      ...h,
      reparto: {
        ...h.reparto, resto: h.reparto.organizacion, desde: null, hasta: null,
        sobrante: h.reparto.destino === 'bingo' ? h.reparto.sobrante : 0,
      },
    })),
  };
}

/** Devuelve un estado limpio, o lanza un error explicando qué falla. */
export function validar(x) {
  if (!esObjeto(x) || !esObjeto(x.partida) || !Array.isArray(x.historial)) falla('El archivo no es una copia de FacelaBingo.');
  if (x.formato === 1) x = desdeFormato1(x);
  if (x.formato !== FORMATO) falla('La copia es de otra versión de la app. Actualiza FacelaBingo e inténtalo de nuevo.');
  const form = formInicial();
  if (esObjeto(x.partida.form)) {
    for (const k of Object.keys(form)) {
      const v = x.partida.form[k];
      if (typeof v === 'string' && v.length <= 12) form[k] = v;
    }
  }
  const ids = new Set();
  const historial = x.historial.map((h) => {
    if (!esObjeto(h) || typeof h.id !== 'string' || !h.id || ids.has(h.id)) falla('Hay una partida del historial no válida.');
    ids.add(h.id);
    return {
      id: h.id,
      inicio: h.inicio === null ? null : fecha(h.inicio),
      fin: fecha(h.fin),
      cantados: cantados(h.cantados),
      reparto: reparto(h.reparto),
    };
  });
  const a = esObjeto(x.ajustes) ? x.ajustes : {};
  return {
    formato: FORMATO,
    partida: {
      inicio: x.partida.inicio === null ? null : fecha(x.partida.inicio),
      form,
      cantados: cantados(x.partida.cantados),
    },
    historial,
    ajustes: { tema: ['auto', 'claro', 'oscuro'].includes(a.tema) ? a.tema : 'auto', grandes: a.grandes === true },
  };
}

export function cargar() {
  let texto = null;
  try {
    texto = localStorage.getItem(CLAVE);
    return { estado: texto ? validar(JSON.parse(texto)) : estadoInicial(), error: false };
  } catch {
    // No se pisan datos ilegibles sin dejar antes una copia aparte.
    try { if (texto) localStorage.setItem(`${CLAVE}.ilegible`, texto); } catch { /* sin espacio */ }
    return { estado: estadoInicial(), error: true };
  }
}

export function guardar(estado) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

export const esClave = (k) => k === CLAVE;
