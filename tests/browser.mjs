import { chromium, devices } from 'playwright-core';
import assert from 'node:assert/strict';
import { serve } from '../scripts/serve.mjs';

const { server, url } = await serve();
let browser;
try {
  const executablePath = process.env.CHROMIUM_PATH;
  browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  const context = await browser.newContext({
    ...devices['iPhone 15'],
    locale: 'es-ES',
    reducedMotion: 'no-preference',
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const field = (name) => page.locator('dialog input[name="' + name + '"]');
  const tap = (name) => page.getByRole('button', { name, exact: true }).first().tap();
  const total = (value) => page.locator('.total').filter({ hasText: value }).waitFor();
  const key = 'cesta-ahorro-1:/CestaCompra/';
  const oldKey = 'cesta-ahorro-1:/CestaAhorro/';
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  await page.goto(url);
  await page.locator('.banner').waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
  // Los dos desplazamientos deben coincidir y la antigua pantalla queda inerte.
  await page.evaluate(() => {
    window.movements = [];
    document.addEventListener('animationstart', (event) => {
      if (event.animationName !== 'page-in') return;
      const previous = document.querySelector('.page-out');
      const current = document.querySelector('.page-current');
      window.movements.push({
        from: previous?.dataset.page,
        to: current?.dataset.page,
        inert: previous?.inert,
        motion: document.querySelector('main').dataset.direction,
        gap: Math.round(current.getBoundingClientRect().left - previous.getBoundingClientRect().left),
      });
    });
  });
  const switchTab = async (name) => {
    await page.locator('[data-tab="' + name + '"]').tap();
    await page.locator('main:not([data-direction]) .page-current[data-page="' + name + '"]').waitFor();
    assert.equal(await page.locator('.page').count(), 1);
  };
  await switchTab('precios');
  await switchTab('tiendas');
  await switchTab('lista');
  const width = page.viewportSize().width;
  assert.deepEqual(await page.evaluate(() => window.movements), [
    { from: 'lista', to: 'precios', inert: true, motion: 'next', gap: width },
    { from: 'precios', to: 'tiendas', inert: true, motion: 'next', gap: width },
    { from: 'tiendas', to: 'lista', inert: true, motion: 'back', gap: -width },
  ]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await switchTab('precios');
  await switchTab('lista');
  assert.equal(await page.evaluate(() => window.movements.length), 3);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  console.log('Transiciones de ida, vuelta y movimiento reducido correctas.');
  await tap('Añadir a mano');
  for (const [name, value] of Object.entries({
    name: 'Leche desnatada',
    pack: '1 l',
    price: '1,20',
    shop: 'Mercadona',
  }))
    await field(name).fill(value);
  await tap('Guardar producto');
  await total('1,20');
  await page.locator('button.line').first().tap();
  await tap('Una unidad más');
  await tap('Anotar precio');
  await field('price').fill('0.97');
  await field('shop').fill('Lidl');
  await tap('Guardar precio');
  await total('1,94');
  assert.equal((await state()).items[0].qty, 2);
  await page.locator('[data-tab="precios"]').tap();
  await page.locator('#query').fill('léche');
  await page.locator('#shop-filter').selectOption({ label: 'Lidl' });
  assert.equal(await page.locator('#results .line').count(), 1);
  await page.locator('[data-tab="lista"]').tap();
  await tap('Instalar en el móvil');
  await page.locator('#prepare').tap();
  await page.locator('#offline-state').filter({ hasText: 'están listos' }).waitFor();
  await tap('Cerrar');
  await context.setOffline(true);
  await page.reload();
  await total('1,94');
  console.log('Lista, cantidades, precios por tienda y reapertura sin red correctos.');
  await tap('Escanear etiqueta');
  await page.locator('#gallery').setInputFiles('tests/leche-desnatada.png');
  await page.locator('#offer').waitFor({ timeout: 60000 });
  assert.equal(await field('name').inputValue(), 'Leche desnatada');
  assert.equal(await field('price').inputValue(), '0,97');
  await tap('Añadir Hacendado');
  assert.equal(await field('name').inputValue(), 'Leche desnatada Hacendado');
  await field('price').fill('0,92');
  await field('shop').fill('Tercera tienda');
  await tap('Señalar el nombre');
  await page.locator('[data-handle="move"]').press('ArrowDown');
  await tap('Leer selección');
  await page.locator('#offer').waitFor();
  assert.equal(await field('price').inputValue(), '0,92');
  assert.equal(await field('shop').inputValue(), 'Tercera tienda');
  await tap('Cerrar');
  await tap('Escanear etiqueta');
  await page.locator('#gallery').setInputFiles('tests/atun-giras.jpg');
  await page.locator('#offer').waitFor();
  assert.equal(await field('price').inputValue(), '4,50');
  assert.equal(await field('ean').inputValue(), '8480000180551');
  await tap('Cerrar');
  console.log('Lectura local de dos etiquetas y recorte con datos pendientes correctos.');
  const source = await page.evaluate(
    ([key, oldKey]) => {
      const current = localStorage.getItem(key);
      localStorage.setItem(oldKey, current);
      localStorage.removeItem(key);
      return current;
    },
    [key, oldKey],
  );
  await page.reload();
  await tap('Traer mis datos de Cesta Ahorro');
  await tap('Copiar');
  await total('1,94');
  await page.getByRole('checkbox').tap();
  assert.equal((await state()).items[0].bought, true);
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), oldKey), source);
  assert.deepEqual(errors, []);
  console.log('Importación y aislamiento de la aplicación anterior correctos.');
} finally {
  await browser?.close();
  server.close();
}
