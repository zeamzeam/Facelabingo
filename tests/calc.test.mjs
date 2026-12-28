// node --test tests/*.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEuros, leerPorcentaje, leerCartones, leerNumeroCarton, contarCartones, repartir } from '../calc.js';

const caso = (precio, cartones, l, b) => repartir({
  precio: leerEuros(precio), cartones: leerCartones(cartones), linea: leerPorcentaje(l), bingo: leerPorcentaje(b),
});

// [precio, cartones, % línea, % bingo], total, línea, bingo, sin repartir, sobrante (a mano)
const EJEMPLOS = [
  [['1', '40', '20', '80'], 4000, 800, 3200, 0, 0],
  [['1,50', '37', '20', '80'], 5550, 1110, 4440, 0, 0],
  [['0,35', '7', '15', '85'], 245, 36, 209, 0, 1],
  [['2,50', '83', '12,5', '87,5'], 20750, 2593, 18157, 0, 1],
  [['1', '100', '20', '60'], 10000, 2000, 6000, 2000, 0],
  [['0,05', '1', '33,33', '33,33'], 5, 1, 3, 1, 2],
  [['0,01', '1', '20', '80'], 1, 0, 1, 0, 1],
  [['1000', '100000', '20', '80'], 1e10, 2e9, 8e9, 0, 0],
];
for (const [e, ...esperado] of EJEMPLOS) {
  test(e.join(' | '), () => {
    const r = caso(...e);
    assert.deepEqual([r.total, r.linea, r.bingo, r.resto, r.sobrante], esperado);
  });
}

test('200.000 repartos al azar cuadran, comparados con BigInt', () => {
  const az = (n) => Math.floor(Math.random() * (n + 1));
  for (let i = 0; i < 200000; i++) {
    const precio = 1 + az(99999), cartones = 1 + az(99999), linea = az(10000);
    const bingo = i % 2 ? 10000 - linea : az(10000 - linea);
    const r = repartir({ precio, cartones, linea, bingo });
    const T = BigInt(precio) * BigInt(cartones);
    assert.equal(r.linea + r.bingo + r.resto, Number(T));
    assert.equal(BigInt(r.linea), T * BigInt(linea) / 10000n);
    assert.equal(BigInt(r.resto), T * BigInt(10000 - linea - bingo) / 10000n);
    assert.ok(r.sobrante >= 0 && r.sobrante <= 2);
  }
});

test('numeración: cuenta los dos extremos', () => {
  assert.equal(contarCartones(101, 140), 40);
  assert.equal(contarCartones(5, 5), 1);
  assert.equal(contarCartones(leerNumeroCarton('0001'), leerNumeroCarton('0100')), 100);
  assert.equal(contarCartones(10, 9), null);
  assert.equal(contarCartones(10, null), null);
  assert.equal(leerNumeroCarton('12a'), null);
});

test('entradas', () => {
  assert.equal(leerEuros('0,29'), 29);
  assert.equal(leerEuros('1.5'), 150);
  for (const x of ['', '0', '-1', '1,555', '1.500', 'abc', '1e3', '1000,01']) assert.equal(leerEuros(x), null, x);
  for (const x of ['', '0', '1,5', '-3', '100001']) assert.equal(leerCartones(x), null, x);
  for (const x of ['', '100,01', '-1']) assert.equal(leerPorcentaje(x), null, x);
  assert.throws(() => caso('1', '10', '20', '81'));
});
