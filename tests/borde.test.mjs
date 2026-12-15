import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const codigo = readFileSync(new URL('../src/borde-ios.js', import.meta.url), 'utf8');
function entorno(instalada) {
  const window = new EventTarget();
  window.visualViewport = new EventTarget();
  const document = new EventTarget();
  const cuadros = [];
  const capa = () => ({ style: { removeProperty(k) { delete this[k]; } } });
  const principal = capa(), dialogo = capa();
  document.getElementById = (id) => id === 'color-estado' && principal;
  document.querySelectorAll = () => [dialogo];
  runInNewContext(codigo, {
    document, window,
    requestAnimationFrame: (fn) => cuadros.push(fn),
    getComputedStyle: () => ({ position: instalada ? 'fixed' : 'static' }),
  });
  return { document, window, cuadros, principal, dialogo };
}

test('Al volver se actualiza una sola vez el borde del documento y el del diálogo', () => {
  const { window, document, cuadros, principal, dialogo } = entorno(true);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(cuadros.length, 0);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('focus'));
  window.visualViewport.dispatchEvent(new Event('resize'));
  assert.equal(cuadros.length, 1);
  cuadros.shift()();
  for (const capa of [principal, dialogo]) assert.ok(capa.style.height);
  cuadros.shift()();
  for (const capa of [principal, dialogo]) assert.equal(capa.style.height, undefined);
  assert.equal(cuadros.length, 0);
});

test('El primer toque tras la descarga cubre la vuelta sin evento de foco', () => {
  for (const instalada of [true, false]) {
    const { document, window, cuadros } = entorno(instalada);
    document.closest = (selector) => selector.includes('a[download]');
    document.dispatchEvent(new Event('click'));
    while (cuadros.length) cuadros.shift()();
    window.dispatchEvent(new Event('pointerdown'));
    assert.equal(cuadros.length, instalada ? 1 : 0);
    while (cuadros.length) cuadros.shift()();
    window.dispatchEvent(new Event('pointerdown'));
    assert.equal(cuadros.length, 0);
  }
});
