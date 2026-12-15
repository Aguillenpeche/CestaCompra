import { chromium, devices } from 'playwright-core';
import assert from 'node:assert/strict';
import { serve } from '../scripts/serve.mjs';

const { server, url } = await serve();
let browser;
try {
  const executablePath = process.env.CHROMIUM_PATH;
  browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  // Comprobar el primer contenido en modo oscuro antes de recibir React y los estilos.
  const launch = await browser.newPage({
    ...devices['iPhone 15'],
    viewport: { width: 393, height: 852 },
    screen: { width: 393, height: 852 },
    deviceScaleFactor: 3,
    colorScheme: 'dark',
    serviceWorkers: 'block',
  });
  await launch.route(/\/(app\.js|style\.css)$/, (route) => route.abort());
  await launch.goto(url);
  const startup = await launch.evaluate(() => ({
    images: Array.from(document.querySelectorAll('link[rel="apple-touch-startup-image"]'))
      .filter((link) => matchMedia(link.media).matches)
      .map((link) => new URL(link.href).pathname),
    backgrounds: [document.documentElement, document.body, document.getElementById('root')].map(
      (node) => getComputedStyle(node).backgroundColor,
    ),
  }));
  assert.deepEqual(startup.images, ['/CestaCompra/arranque-blanco-1179x2556.png']);
  assert.deepEqual(startup.backgrounds, Array(3).fill('rgb(255, 255, 255)'));
  assert.ok(await launch.locator('#root > svg').isVisible());
  await launch.close();
  console.log('El logotipo aparece sobre blanco en modo oscuro antes de cargar React y los estilos.');

  const installed = await browser.newPage({
    ...devices['iPad Pro 11'],
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
  });
  // Chromium abre una pestaña. Simular las consultas CSS de la app instalada en iPad.
  await installed.route(/\/CestaCompra\/(style\.css)?$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replaceAll('(display-mode: browser)', '(max-width: 0px)')
      .replaceAll('(display-mode: standalone)', '(min-width: 1px)')
      .replaceAll('(-webkit-touch-callout: none)', '(display: grid)')
      .replaceAll('env(safe-area-inset-top, 0px)', '24px');
    await route.fulfill({ response, body });
  });
  await installed.goto(url);
  await installed.locator('.banner').waitFor();
  await installed.evaluate(() => {
    window.framesAtStart = [];
    document.addEventListener('animationstart', ({ animationName }) => {
      if (!/^(sheet|shade)-/.test(animationName)) return;
      const color = (selector) => getComputedStyle(document.querySelector(selector)).backgroundColor;
      window.framesAtStart.push([
        animationName,
        document.querySelector('meta[name=theme-color]').content,
        ...['html', 'body', '#color-estado', '.color-estado-dialogo', 'dialog'].map(color),
        getComputedStyle(document.querySelector('dialog'), '::backdrop').top,
      ]);
    });
  });
  await installed.getByRole('button', { name: 'Escanear etiqueta', exact: true }).first().tap();
  await installed.waitForFunction(() => window.framesAtStart.length > 0);
  await installed.getByRole('button', { name: 'Cerrar', exact: true }).tap();
  await installed.locator('dialog').waitFor({ state: 'detached' });
  const statusBar = ['#fcfcf9', ...Array(4).fill('rgb(252, 252, 249)'), 'rgba(0, 0, 0, 0)', '24px'];
  assert.deepEqual(await installed.evaluate(() => window.framesAtStart), [
    ['sheet-in', ...statusBar],
    ['sheet-out', ...statusBar],
  ]);
  assert.equal(
    await installed.locator('#color-estado').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(252, 252, 249)',
  );
  await installed.close();
  console.log('El escáner deja libre la franja del reloj y la batería al abrir y cerrar.');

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
  // La página saliente queda inerte y ambas se funden sin desplazamiento lateral.
  await page.evaluate(() => {
    window.movements = [];
    window.panelMotion = [];
    document.addEventListener('animationstart', (event) => {
      if (/^(sheet|shade)-/.test(event.animationName)) {
        const style = getComputedStyle(event.target, event.pseudoElement || null);
        window.panelMotion.push([event.animationName, style.animationDuration]);
      }
      if (event.animationName !== 'page-in') return;
      const previous = document.querySelector('.page-out');
      const current = document.querySelector('.page-current');
      window.movements.push({
        from: previous?.dataset.page,
        to: current?.dataset.page,
        inert: previous?.inert,
        duration: getComputedStyle(current).animationDuration,
        outgoing: getComputedStyle(previous).animationDuration,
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
  const fade = { inert: true, gap: 0, duration: '0.235s', outgoing: '0.095s' };
  assert.deepEqual(await page.evaluate(() => window.movements), [
    { from: 'lista', to: 'precios', ...fade },
    { from: 'precios', to: 'tiendas', ...fade },
    { from: 'tiendas', to: 'lista', ...fade },
  ]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await switchTab('precios');
  await switchTab('lista');
  assert.equal(await page.evaluate(() => window.movements.length), 3);
  const closed = () => page.locator('dialog').waitFor({ state: 'detached' });
  const chromeColor = () => page.locator('meta[name=theme-color]').getAttribute('content');
  await tap('Ajustes y datos');
  await tap('Cerrar');
  await closed();
  assert.deepEqual(await page.evaluate(() => window.panelMotion), []);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  console.log('Transiciones de pestañas y movimiento reducido correctos.');

  await tap('Escanear etiqueta');
  const dialog = page.locator('#modal');
  await dialog.waitFor();
  await page.waitForFunction(() => window.panelMotion.some(([name]) => name === 'shade-in'));
  assert.deepEqual(await dialog.boundingBox(), { x: 0, y: 0, ...page.viewportSize() });
  assert.equal(await chromeColor(), '#fcfcf9');
  assert.equal(await page.evaluate(() => document.elementFromPoint(2, 1).id), 'modal');
  await tap('Anotar a mano');
  await page.locator('#offer').waitFor();
  assert.equal(await chromeColor(), '#fcfcf9');
  await page.touchscreen.tap(3, 5);
  await closed();
  assert.equal(await chromeColor(), '#fcfcf9');
  assert.deepEqual(await page.evaluate(() => window.panelMotion.sort()), [
    ['shade-in', '0.245s'],
    ['shade-out', '0.185s'],
    ['sheet-in', '0.33s'],
    ['sheet-out', '0.185s'],
  ]);
  console.log('El diálogo cubre la página y conserva el color del sistema entre fichas.');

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
  await page.locator('#shop-filter').tap();
  await page.getByRole('option', { name: 'Lidl' }).tap();
  await closed();
  assert.equal(await page.locator('#shop-filter').getAttribute('value'), 'Lidl');
  assert.equal(await page.locator('#results .line').count(), 1);
  await tap('Añadir a mano');
  await field('name').fill('Borrador');
  await page.locator('#choose').tap();
  await page.locator('#choose-menu [role="listbox"]').press('Escape');
  await page.locator('#choose-menu').waitFor({ state: 'detached' });
  assert.equal(await chromeColor(), '#fcfcf9');
  assert.equal(await field('name').inputValue(), 'Borrador');
  await tap('Cerrar');
  await closed();
  assert.equal(await chromeColor(), '#fcfcf9');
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
  // Un bloqueo de desplazamiento aplicado a dos contenedores hace que
  // la cabecera sticky desaparezca justo al abrir un producto al final de la lista.
  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key));
    data.items = Array.from({ length: 24 }, (_, i) => ({
      ...data.items[0],
      bought: false,
      id: crypto.randomUUID(),
      name: 'Producto ' + i,
      prices: [],
    }));
    localStorage.setItem(key, JSON.stringify(data));
  }, key);
  await page.reload();
  await page.locator('.line').nth(15).tap();
  await dialog.waitFor();
  const offset = await page.evaluate(() => window.scrollY);
  assert.ok(offset > 0);
  assert.equal((await page.locator('.site').boundingBox()).y, 0);
  await page.keyboard.press('Escape');
  await closed();
  assert.equal(await page.evaluate(() => window.scrollY), offset);
  console.log('La cabecera y la posición se conservan al consultar una lista larga.');
  assert.deepEqual(errors, []);
  console.log('Importación y aislamiento de la aplicación anterior correctos.');
} finally {
  await browser?.close();
  server.close();
}
