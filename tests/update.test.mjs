import test from 'node:test';
import assert from 'node:assert/strict';

test('La PWA busca versiones al volver y respeta los cambios sin guardar', async (t) => {
  let checks = 0, reloads = 0, modal = false, query = '';
  const registration = { update: async () => { checks++; } };
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: null,
    ready: Promise.resolve(registration),
    register: async () => registration,
  });
  const window = Object.assign(new EventTarget(), {
    isSecureContext: true,
    location: { reload: () => { reloads++; } },
  });
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    getElementById: () => null,
    querySelector: (selector) => selector === '#query' ? { value: query } : modal,
  });
  for (const [key, value] of Object.entries({
    window, document, navigator: { serviceWorker, onLine: true },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  await import('../src/pwa.js');
  assert.equal(checks, 1, 'buscar al abrir');
  const activate = () => {
    serviceWorker.controller = {};
    serviceWorker.dispatchEvent(new Event('controllerchange'));
  };
  const resume = () => {
    document.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  activate();
  assert.equal(reloads, 0, 'primer arranque');
  resume();
  assert.equal(checks, 2);
  window.dispatchEvent(new Event('online'));
  assert.equal(checks, 3);
  window.dispatchEvent(new Event('pointerdown'));
  activate();
  assert.equal(reloads, 0, 'no interrumpir mientras se usa la app');
  modal = true;
  resume();
  assert.equal(reloads, 0, 'formulario o cámara en uso');
  modal = false;
  query = 'leche';
  resume();
  assert.equal(reloads, 0, 'búsqueda en curso');
  query = '';
  resume();
  assert.equal(reloads, 0, 'la actualización necesita confirmación');
  resume();
  assert.equal(reloads, 0, 'no recargar al volver');
  activate();
  assert.equal(reloads, 0, 'el cambio de servicio no puede recargar la app');
});
