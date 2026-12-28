// Cálculos de FacelaBingo. Todo el dinero va en céntimos enteros y los
// porcentajes en centésimas de punto (20 % = 2000), nunca en decimales.

export const MAX_PRECIO = 100000; // 1.000,00 €
export const MAX_CARTONES = 100000;

function aCentesimas(texto) {
  const m = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(texto).trim());
  return m ? Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0')) : null;
}

/** "1,50" o "1.50" → 150 céntimos. null si no es válido. */
export function leerEuros(texto) {
  const n = aCentesimas(texto);
  return n !== null && n > 0 && n <= MAX_PRECIO ? n : null;
}

/** "12,5" → 1250. null si no es válido. */
export function leerPorcentaje(texto) {
  const n = aCentesimas(texto);
  return n !== null && n <= 10000 ? n : null;
}

export function leerCartones(texto) {
  const t = String(texto).trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= MAX_CARTONES ? n : null;
}

/** Número impreso en un cartón: "0101" → 101. null si no es válido. */
export function leerNumeroCarton(texto) {
  const t = String(texto).trim();
  return /^\d{1,6}$/.test(t) ? Number(t) : null;
}

/** Cuántos cartones hay del primero al último, ambos incluidos. null si no cuadra. */
export function contarCartones(desde, hasta) {
  return desde !== null && hasta !== null && hasta >= desde ? hasta - desde + 1 : null;
}

/**
 * Cada parte se redondea hacia abajo al céntimo y los céntimos que sobran van
 * siempre al bingo. Si línea y bingo no llegan al 100 %, la diferencia queda en
 * «resto» (sin repartir). linea + bingo + resto suman siempre el total.
 */
export function repartir({ precio, cartones, linea, bingo }) {
  for (const n of [precio, cartones, linea, bingo]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Valor no válido');
  }
  if (linea + bingo > 10000) throw new RangeError('Los porcentajes no pueden pasar de 100');
  const total = precio * cartones;
  if (!Number.isSafeInteger(total * 10000)) throw new RangeError('Importe demasiado grande');
  const parte = (pct) => {
    const x = total * pct;
    return (x - (x % 10000)) / 10000;
  };
  const r = { total, linea: parte(linea), bingo: parte(bingo), resto: parte(10000 - linea - bingo) };
  const sobrante = total - r.linea - r.bingo - r.resto;
  r.bingo += sobrante;
  return { ...r, sobrante };
}
