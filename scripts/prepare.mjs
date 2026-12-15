import { cpSync, writeFileSync, readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { build } from 'esbuild';
import sharp from 'sharp';
const out = process.argv[2] === '--pages' ? 'docs' : 'dist';
rmSync(out, { recursive: true, force: true });
cpSync('web', out, { recursive: true });

// El iPhone elige un PNG estático antes de cargar la página. Generar los dos
// sentidos en la compilación, en puntos CSS y a la escala de cada pantalla.
// [ancho, alto, escala]
const screens = [
  [440, 956, 3],
  [430, 932, 3],
  [402, 874, 3],
  [393, 852, 3],
  [428, 926, 3],
  [390, 844, 3],
  [375, 812, 3],
  [414, 896, 3],
  [414, 896, 2],
  [375, 667, 2],
  [414, 736, 3],
  [320, 568, 2],
  [320, 693, 3],
  [320, 694, 3],
  [375, 667, 3],
  [375, 812, 2],
  [420, 912, 3],
  [820, 1180, 2],
  [834, 1194, 2],
  [1024, 1366, 2],
  [810, 1080, 2],
  [744, 1133, 2],
  [768, 1024, 2],
];
const logo = readFileSync('src/logotipo.svg', 'utf8').trim();
const startupLinks = [];
const startupFiles = [];
for (const [width, height, scale] of screens) {
  const size = Math.min(width * 0.7, 392);
  const logoHeight = (size * 180) / 320;
  for (const orientation of ['portrait', 'landscape']) {
    const [w, h] = orientation === 'portrait' ? [width, height] : [height, width];
    const file = 'arranque-blanco-' + w * scale + 'x' + h * scale + '.png';
    const media = `screen and (device-width:${width}px) and (device-height:${height}px) and (-webkit-device-pixel-ratio:${scale}) and (orientation:${orientation})`;
    const mark = logo.replace(
      '<svg ',
      `<svg x="${(w - size) / 2}" y="${(h - logoHeight) / 2}" width="${size}" height="${logoHeight}" `,
    );
    const screen = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="white"/>${mark}</svg>`;
    await sharp(Buffer.from(screen))
      .removeAlpha()
      .png()
      .toFile(out + '/' + file);
    // La URL que guarda iOS se renueva al cambiar el PNG, no al editar la lista.
    const url = file + '?v=' + signature(out, [file]);
    startupFiles.push(url);
    startupLinks.push(`<link rel="apple-touch-startup-image" media="${media}" href="./${url}" />`);
  }
}
writeFileSync(
  out + '/index.html',
  readFileSync('web/index.html', 'utf8')
    .replace('<!-- arranque-ios -->', startupLinks.join('\n    '))
    .replace('<!-- marca -->', logo),
);

// React y los módulos de la aplicación van en un único fichero.
// Los modelos y el motor de reconocimiento se descargan solo cuando se necesitan.
await build({
  entryPoints: { app: 'src/main.jsx', 'lector-worker': 'src/lector-worker.js' },
  outdir: out,
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  target: ['safari16', 'chrome100'],
  minify: true,
  external: ['./lector/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
});
mkdirSync(out + '/lector/zxing/reader', { recursive: true });
const copy = (from, to) => cpSync('node_modules/' + from, out + '/' + to);
// Motor ONNX Runtime para WebAssembly (sin hilos: GitHub Pages no permite aislamiento entre orígenes).
for (const name of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
  copy('onnxruntime-web/dist/' + name, 'lector/' + name);
// Modelos PP-OCRv5 móviles (detección y reconocimiento multilingüe) y su diccionario.
copy('pdfmarkdown-ppocrv5-models/detection/PP-OCRv5_mobile_det_infer.ort', 'lector/det.ort');
copy('pdfmarkdown-ppocrv5-models/recognition/PP-OCRv5_mobile_rec_infer.onnx', 'lector/rec.onnx');
copy('pdfmarkdown-ppocrv5-models/recognition/ppocrv5_dict.txt', 'lector/dict.txt');
// Lector de códigos de barras (ZXing en WebAssembly).
copy('zxing-wasm/dist/es/share.js', 'lector/zxing/share.js');
copy('zxing-wasm/dist/es/reader/index.js', 'lector/zxing/reader/index.js');
copy('zxing-wasm/dist/reader/zxing_reader.wasm', 'lector/zxing/zxing_reader.wasm');
copy('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'manrope.woff2');
const icons =
  'list-checks tags store circle-help smartphone wifi-off settings settings-2 camera pencil plus scan-line shopping-basket image share-2 check list-plus chevron-down chevron-right chevron-left check-check circle-check search tag clock calendar-days triangle-alert x trash-2 minus arrow-up-down circle-plus wallet badge-euro shopping-cart clipboard-list notebook-pen boxes package milk cup-soda egg croissant apple wheat beef carrot fish banana coffee bean drumstick salad cooking-pot popcorn pizza cookie candy leaf cherry ice-cream-cone package-open milk-off package-plus lock-keyhole shield-check download upload file-json book-open lightbulb list-restart flask-conical eye-off eye scan-text receipt-text copy archive-restore rotate-ccw ellipsis-vertical history trending-down map-pin info file-down archive utensils circle-x square-pen scan-barcode barcode locate map-pinned users route sparkles sandwich soup beer wine cake-slice ham citrus grape nut popsicle baby bath spray-can dog cat pill shirt'.split(
    ' ',
  );
const symbols = icons
  .map((name) => {
    const file = 'node_modules/lucide-static/icons/' + name + '.svg';
    if (!existsSync(file)) {
      console.log('Icono ausente', name);
      return '';
    }
    return (
      '<symbol id="' +
      name +
      '" viewBox="0 0 24 24">' +
      readFileSync(file, 'utf8')
        .split(/<svg[^>]*>/)[1]
        .split('</svg>')[0] +
      '</symbol>'
    );
  })
  .join('');
writeFileSync(out + '/icons.svg', '<svg xmlns="http://www.w3.org/2000/svg">' + symbols + '</svg>');
let licenses =
  'Cesta Ahorro · Componentes de terceros\n\nModelos PP-OCRv5 de PaddleOCR (Apache-2.0), redistribuidos en el paquete pdfmarkdown-ppocrv5-models. ONNX Runtime Web (MIT). ZXing-C++ y zxing-wasm (Apache-2.0 / MIT).\n';
for (const path of [
  'pdfmarkdown-ppocrv5-models/LICENSE',
  'onnxruntime-web/LICENSE',
  'zxing-wasm/LICENSE',
  'lucide-static/LICENSE',
  'react/LICENSE',
  'react-dom/LICENSE',
  'scheduler/LICENSE',
  '@fontsource-variable/manrope/LICENSE',
  'idb-keyval/LICENCE',
  'zlibjs/LICENSE',
]) {
  const file = 'node_modules/' + path;
  if (existsSync(file)) licenses += '\n\n' + path + '\n' + readFileSync(file, 'utf8');
}
writeFileSync(out + '/licencias.txt', licenses);
writeFileSync(out + '/.nojekyll', '');

import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
function signature(dir, files) {
  const hash = createHash('sha256');
  for (const f of files.sort()) hash.update(f).update(readFileSync(dir + '/' + f));
  return hash.digest('hex').slice(0, 16);
}
const shellHash = signature(
  out,
  readdirSync(out).filter((f) => f !== 'lector'),
);
const ocrHash = signature(
  out + '/lector',
  readdirSync(out + '/lector', { recursive: true }).filter(
    (f) => !statSync(out + '/lector/' + f).isDirectory(),
  ),
);
writeFileSync(
  out + '/sw.js',
  readFileSync(out + '/sw.js', 'utf8')
    .replace('__STARTUP_FILES__', startupFiles.join(' '))
    .replace('__SHELL_HASH__', shellHash)
    .replace('__READER_HASH__', ocrHash),
);
