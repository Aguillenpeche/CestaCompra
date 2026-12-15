import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const html = readFileSync('dist/index.html', 'utf8');
const links = [...html.matchAll(/<link rel="apple-touch-startup-image" media="([^"]+)" href="\.\/([^"]+)"/g)];

test('iOS recibe un PNG estático por pantalla, escala y orientación, sin ejecutar React', async () => {
  assert.equal(links.length, 46);
  const screens = new Set();
  for (const [, media, url] of links) {
    assert.match(url, /\.png\?v=[0-9a-f]{16}$/);
    const [file] = url.split('?');
    const [, width, height, dpr, orientation] = media.match(
      /device-width:(\d+)px.*device-height:(\d+)px.*pixel-ratio:(\d+).*orientation:(portrait|landscape)/,
    );
    const shape = [width * dpr, height * dpr];
    if (orientation === 'landscape') shape.reverse();
    assert.equal(file, 'arranque-blanco-' + shape.join('x') + '.png');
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
  assert.equal(screens.size, links.length);
  assert.ok(screens.has('arranque-blanco-1179x2556.png'));
  assert.ok(screens.has('arranque-blanco-2556x1179.png'));
});

test('El fondo blanco y el modo claro se fijan antes de pedir el primer recurso', () => {
  const initial = html.slice(0, html.indexOf('<link'));
  assert.match(initial, /name="color-scheme" content="only light"/);
  assert.match(initial, /name="theme-color" content="#ffffff"/);
  assert.match(initial, /:root\s*\{[^}]*color-scheme: only light;[^}]*background-color: #fff/);
  assert.match(initial, /body\s*\{[^}]*background-color: #fff/);
  assert.match(initial, /#root:has\(> svg\)\s*\{[^}]*background-color: #fff/);
});

test('El primer contenido está en el HTML y React puede sustituirlo sin una pantalla intermedia', () => {
  const logo = readFileSync('src/logotipo.svg', 'utf8').trim();
  assert.ok(html.includes(logo));
  assert.ok(html.indexOf(logo) < html.indexOf('<link rel="stylesheet"'));
  assert.match(html, /<div id="root">\s*<svg/);
  assert.doesNotMatch(html, /class="opening"|iphone\.html/);
  const manifest = JSON.parse(readFileSync('dist/app.webmanifest', 'utf8'));
  assert.equal(manifest.background_color, '#ffffff');
  assert.equal(manifest.theme_color, '#ffffff');
  assert.equal(manifest.start_url, './');
});
