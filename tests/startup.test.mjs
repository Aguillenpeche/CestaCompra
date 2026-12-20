import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const html = readFileSync('dist/index.html', 'utf8');
const anteriores = readdirSync('dist').filter((file) => file.startsWith('arranque-blanco-'));

test('Se conservan los PNG anteriores sin duplicar la marca al abrir la aplicación', async () => {
  assert.doesNotMatch(html, /apple-touch-startup-image/);
  assert.equal(anteriores.length, 46);
  const screens = new Set();
  for (const file of anteriores) {
    const [, w, h] = file.match(/^arranque-blanco-(\d+)x(\d+)\.png$/);
    const shape = [Number(w), Number(h)];
    assert.ok(anteriores.includes('arranque-blanco-' + h + 'x' + w + '.png'));
    const { data, info } = await sharp('dist/' + file)
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [...shape, 3]);
    // Medir los márgenes blancos y localizar tanto la cesta como el nombre.
    let left = info.width,
      right = 0,
      top = info.height,
      bottom = 0;
    const colors = new Set([0x14855e, 0xf3a528, 0x172f28, 0x16815f]);
    for (let y = 0; y < info.height; y += 2) {
      for (let x = 0; x < info.width; x += 2) {
        const offset = (y * info.width + x) * 3;
        const pixel = data[offset] * 65536 + data[offset + 1] * 256 + data[offset + 2];
        if (pixel === 0xffffff) continue;
        colors.delete(pixel);
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    assert.equal(colors.size, 0, file);
    assert.ok(left > info.width * 0.18 && top > info.height * 0.28, file);
    assert.ok(Math.abs(left + right - info.width) <= 5, file);
    assert.ok(Math.abs(top + bottom - info.height) <= 6, file);
    screens.add(file);
  }
  assert.equal(screens.size, anteriores.length);
  assert.ok(screens.has('arranque-blanco-1179x2556.png'));
  assert.ok(screens.has('arranque-blanco-2556x1179.png'));
});

test('El fondo blanco y el modo claro se fijan antes de pedir el primer recurso', () => {
  const initial = html.slice(0, html.indexOf('<link'));
  assert.match(initial, /name="color-scheme" content="only light"/);
  assert.match(initial, /name="theme-color" content="#ffffff"/);
  assert.match(initial, /:root\s*\{[^}]*color-scheme: only light;[^}]*background-color: #fff/);
  assert.match(initial, /body\s*\{[^}]*background-color: #fff/);
  assert.match(initial, /prefers-color-scheme: dark/);
});

test('El primer contenido está en el HTML y se desvanece fuera de React', () => {
  const logo = readFileSync('web/marca.svg', 'utf8').trim();
  assert.ok(html.includes(logo));
  assert.ok(html.indexOf(logo) < html.indexOf('<link rel="stylesheet"'));
  assert.ok(html.indexOf('id="apertura"') < html.indexOf('id="root"'));
  assert.match(html, /apagar-identidad 150ms/);
  assert.match(html, /opacity 135ms ease-in-out 150ms/);
  assert.doesNotMatch(html, /html\[data-(?:abriendo|mostrando)\]/);
  assert.match(html, /prefers-reduced-motion/);
  assert.doesNotMatch(html, /class="opening"|iphone\.html/);
  const manifest = JSON.parse(readFileSync('dist/app.webmanifest', 'utf8'));
  assert.equal(manifest.background_color, '#ffffff');
  assert.equal(manifest.theme_color, '#ffffff');
  assert.equal(manifest.start_url, './');
});
