import test from 'node:test';
import assert from 'node:assert/strict';
import { rotar, diaLocal } from '../src/historial.js';
import { escribirConjunto } from '../src/personales.js';

test('La rotación mantiene 12 días distintos, el cambio anterior, 12 manuales y tres de seguridad', () => {
  let filas = [];
  function crear(tipo, dia) {
    const nueva = { tipo, dia, id: (filas.at(-1)?.id || 0) + 1 };
    const { previa, borrar } = rotar(filas, nueva);
    filas = filas.filter((f) => !borrar.includes(f));
    if (previa) previa.tipo = 'anterior';
    filas.push(nueva);
  }
  for (let n = 1; n <= 16; n++) {
    const dia = diaLocal(new Date(2026, 11, n, 0, 1));
    crear('automatica', dia);
    crear('manual', dia);
    crear('automatica', dia);
    crear('seguridad', dia);
  }
  const autos = filas.filter((f) => f.tipo === 'automatica');
  assert.equal(autos.length, 12);
  assert.equal(autos[0].dia, '2026-12-05');
  assert.equal(new Set(autos.map((f) => f.dia)).size, 12);
  for (const [k, v] of Object.entries({ anterior: 1, seguridad: 3, manual: 12 }))
    assert.equal(filas.filter((f) => f.tipo === k).length, v);
});

test('Si falta espacio a mitad de una restauración se recuperan los valores previos', () => {
  const estado = new Map([
    ['a', '"anterior"'],
    ['b', '"previo"'],
  ]);
  const almacen = {
    getItem: (k) => estado.get(k) ?? null,
    setItem: (k, v) => {
      if (k === 'b') throw Error('sin espacio');
      estado.set(k, v);
    },
    removeItem: (k) => estado.delete(k),
  };
  assert.throws(() => escribirConjunto(almacen, { a: 'a', n: 5, b: 'mucho más largo' }));
  assert.deepEqual(
    [...estado],
    [
      ['a', '"anterior"'],
      ['b', '"previo"'],
    ],
  );
});

import { copiasCesta } from '../src/copiasCesta.js';
import { empty } from '../src/domain.js';
test('Acepta copias completas anteriores y rechaza precios compartidos y otras aplicaciones', async () => {
  const cesta = copiasCesta('prueba', () => assert.fail());
  const archivo = (data) => cesta.archivo(new Blob([JSON.stringify(data)]));
  const vieja = { ...empty(), version: 1, shops: ['Tienda'] };
  assert.deepEqual((await archivo(vieja)).datos.shops, ['Tienda']);
  await assert.rejects(archivo({ ...vieja, app: 'otro' }));
  await assert.rejects(
    archivo({ ...vieja, items: [{ name: 'Sal', pack: '1 kg', qty: 1, prices: [] }] }),
  );
  await assert.rejects(archivo({ ...vieja, items: [{ id: 'p', qty: -1 }] }));
});
