import { createReader } from './paddle.js';

// El lector PaddleOCR se carga una vez y se libera tras un rato sin uso.
const base = new URL('./lector/', import.meta.url).href;
let engine = null;
function start(progress) {
  if (!engine) {
    progress('Cargando el lector…', 8);
    engine = (async () => {
      const ort = await import('./lector/ort.wasm.min.mjs');
      ort.env.wasm.wasmPaths = base;
      ort.env.wasm.numThreads = globalThis.crossOriginIsolated
        ? Math.min(4, navigator.hardwareConcurrency || 2)
        : 1;
      const get = async (file, type) => {
        const res = await fetch(base + file);
        if (!res.ok) throw Error('No se pudo descargar el lector');
        return type === 'text' ? res.text() : new Uint8Array(await res.arrayBuffer());
      };
      const [det, rec, dict] = await Promise.all([get('det.ort'), get('rec.onnx'), get('dict.txt', 'text')]);
      return createReader(ort, det, rec, dict, {
        session: { executionProviders: ['wasm'], graphOptimizationLevel: 'all' },
      });
    })();
    engine.catch(() => (engine = null));
  }
  return engine;
}

export async function recognize(image, progress) {
  const reader = await start(progress);
  progress('Buscando el texto…', 30);
  return reader.lines(image, (f) => progress('Leyendo la etiqueta…', Math.round(35 + 55 * f)));
}

export function forgetReader() {
  engine = null;
}
