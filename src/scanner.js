import { readLabel, fold, validEan } from './domain.js';
import { toTsv, toText } from './paddle.js';

import { forgetReader, recognize } from './recognition.js';

const base = new URL('./lector/', import.meta.url).href;
let worker, running, idleTimer;
function release() {
  clearTimeout(idleTimer);
  worker?.terminate();
  worker = null;
  forgetReader();
}
export function stopReading() {
  if (!running) return;
  const cancel = running;
  running = null;
  release();
  cancel(new DOMException('Lectura cancelada', 'AbortError'));
}
function readText(photo, progress) {
  stopReading();
  clearTimeout(idleTimer);
  return new Promise((resolve, reject) => {
    running = reject;
    const fallback = () => {
      if (running !== reject) return;
      release();
      recognize(pixels(photo), progress).then(resolve, reject);
    };
    try {
      worker ??= new Worker(new URL('./lector-worker.js', import.meta.url), { type: 'module' });
      worker.onerror = (e) => {
        e.preventDefault();
        fallback();
      };
      worker.onmessage = ({ data }) => {
        if (running !== reject) return;
        if (data.error) reject(Error(data.error));
        else if (data.lines) resolve(data.lines);
        else progress(data.text, data.value);
      };
      const image = pixels(photo);
      worker.postMessage({ data: image.data, width: image.width, height: image.height }, [image.data.buffer]);
    } catch {
      fallback();
    }
  }).then(
    (lines) => {
      running = null;
      // Evitar que el trabajador retenga el lienzo y el formulario entre lecturas.
      if (worker) worker.onmessage = worker.onerror = null;
      idleTimer = setTimeout(release, 120000);
      return lines;
    },
    (err) => {
      if (err.name !== 'AbortError') {
        running = null;
        release();
      }
      throw err;
    },
  );
}

export async function picture(file) {
  if (!file || file.size > 35 * 1024 * 1024) throw Error('Usa una foto de menos de 35 MB.');
  const url = URL.createObjectURL(file);
  const photo = new Image();
  try {
    await new Promise((ok, fail) => {
      photo.onload = ok;
      photo.onerror = () => fail(Error('No se pudo abrir la imagen. Prueba con una foto JPG o PNG.'));
      photo.src = url;
    });
    // Resolución suficiente para leer letra pequeña sin agotar la memoria del móvil.
    const ratio = Math.min(1, 2200 / Math.max(photo.naturalWidth, photo.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(photo.naturalWidth * ratio);
    canvas.height = Math.round(photo.naturalHeight * ratio);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
const pixels = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);

// Códigos de barras EAN/UPC con ZXing (funciona también en iPhone, que no tiene BarcodeDetector).
let zxing;
export async function barcodes(canvas) {
  try {
    zxing ||= import('./lector/zxing/reader/index.js').then((m) => {
      m.prepareZXingModule({
        overrides: {
          locateFile: (path, prefix) => (path.endsWith('.wasm') ? base + 'zxing/' + path : prefix + path),
        },
      });
      return m;
    });
    const { readBarcodes } = await zxing;
    const found = await readBarcodes(pixels(canvas), {
      formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'],
      tryHarder: true,
      tryRotate: true,
      maxNumberOfSymbols: 4,
    });
    const codes = found.filter((b) => b.isValid).map((b) => (b.text.length === 12 ? '0' + b.text : b.text));
    return [...new Set(codes)].filter(validEan);
  } catch {
    return [];
  }
}

export function needsReview(result) {
  const [best, next] = result.choices || [];
  return !best || best.confidence < 75 || best.score < 38 || (next && best.score - next.score <= 6);
}

export async function scan(photo, progress, nameOnly = false) {
  progress('Preparando el lector…', 5);
  const lines = await readText(photo, progress);
  const result = { ...readLabel(toText(lines), toTsv(lines)), text: toText(lines) };
  if (!nameOnly) {
    progress('Buscando el código de barras…', 94);
    const codes = await barcodes(photo);
    // El código del dibujo tiene prioridad sobre los números impresos debajo.
    if (codes.length === 1) result.ean = codes[0];
    else if (codes.length > 1 && !codes.includes(result.ean)) result.ean = '';
  }
  return result;
}
export { fold };
