// Las firmas de contenido se insertan durante la compilación.
const root = self.registration.scope;
const prefix = 'cesta-ahorro:' + root + ':';
const version = '__SHELL_HASH__';
const shell = prefix + 'app-' + version;
const reader = prefix + 'lector-__READER_HASH__';
const addr = (file) => new URL(file, root).href;
// Solo se guardan las imágenes de arranque solicitadas por este dispositivo.
const startupFiles = new Map(
  '__STARTUP_FILES__'.split(' ').map((file) => [addr(file.split('?')[0]), addr(file)]),
);
const mainFiles = [
  'index.html',
  'app.js',
  'lector-worker.js',
  'gestos.js',
  'style.css',
  'app.webmanifest',
  'manrope.woff2',
  'icons.svg',
  'marca.svg',
  'basket.svg',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable.png',
  'licencias.txt',
].map(addr);
const ocrFiles = [
  'lector/ort.wasm.min.mjs',
  'lector/ort-wasm-simd-threaded.mjs',
  'lector/ort-wasm-simd-threaded.wasm',
  'lector/det.ort',
  'lector/rec.onnx',
  'lector/dict.txt',
  'lector/zxing/share.js',
  'lector/zxing/reader/index.js',
  'lector/zxing/zxing_reader.wasm',
].map(addr);
async function fetchFile(url, cache) {
  // En algunos alojamientos /index.html redirige al directorio de la aplicación.
  // El navegador necesita una respuesta directa para arrancar sin conexión.
  const startup = startupFiles.get(url);
  const source = new URL(url === addr('index.html') ? root : startup || url);
  // Distinguir las versiones en la red, manteniendo las rutas locales sin cambios.
  if (mainFiles.includes(url)) source.searchParams.set('v', version);
  const res = await fetch(source.href, { cache: startup ? 'default' : 'reload' });
  if (
    !res.ok ||
    res.redirected ||
    (url !== addr('index.html') && res.headers.get('content-type')?.includes('text/html'))
  )
    throw Error('Recurso no disponible');
  await cache.put(url, res.clone());
  return res;
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      await Promise.all(mainFiles.map((url) => fetchFile(url, cache)));
      // Solo sustituir la versión anterior cuando esté completa la nueva.
      await self.skipWaiting();
    })(),
  );
});
const versiones = gestionarVersiones(prefix, shell, mainFiles, reader);
self.addEventListener('activate', (event) => event.waitUntil(versiones.activar()));
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  // Solo las rutas exactas de la app. Sin fotos, datos personales ni peticiones ajenas.
  const page = url.origin + url.pathname;
  if (url.search && request.mode !== 'navigate' && startupFiles.get(page) !== url.href) return;
  const key = page === root ? addr('index.html') : page;
  const name =
    mainFiles.includes(key) || startupFiles.has(key) ? shell : ocrFiles.includes(key) ? reader : null;
  if (!name) return;
  event.respondWith(
    (async () => {
      try {
        const actual = await versiones.elegida();
        const cache = await caches.open(name === reader ? actual.lector : actual.nombre);
        return (await cache.match(key)) || (await fetchFile(key, cache));
      } catch {
        return fetch(request);
      }
    })(),
  );
});
async function complete(name, files, download) {
  const cache = await caches.open(name);
  for (const url of files) {
    if (await cache.match(url)) continue;
    if (!download) return false;
    await fetchFile(url, cache);
  }
  return true;
}
self.addEventListener('message', (e) => {
  if (versiones.mensaje(e)) return;
  if (!e.ports[0] || !['status', 'prepare'].includes(e.data)) return;
  e.waitUntil(
    (async () => {
      try {
        const download = e.data === 'prepare';
        const actual = await versiones.elegida();
        const app = await complete(actual.nombre, actual.archivos, download && actual.nombre === shell);
        const ocr = await complete(actual.lector, ocrFiles, download && actual.lector === reader);
        e.ports[0].postMessage({ app, ocr });
      } catch {
        e.ports[0].postMessage({ error: true });
      }
    })(),
  );
});

// El navegador puede activar un servicio nuevo en cuanto se cierran las ventanas.
// La versión que se abre se elige aparte, también tras cerrar la app o reiniciar iOS.
function gestionarVersiones(prefijo, nombre, archivos, lector = '') {
  const publicada = { nombre, archivos, lector };
  const registro = prefijo + 'seleccion';
  const clave = self.registration.scope + '__version-local__';
  let seleccion;

  async function guardar(version) {
    const cache = await caches.open(registro);
    await cache.put(clave, new Response(JSON.stringify(version)));
    seleccion = Promise.resolve(version);
    return version;
  }

  async function leer() {
    const cache = await caches.open(registro);
    const guardada = await cache.match(clave);
    if (guardada) {
      const datos = await guardada.json().catch(() => null);
      if (datos?.nombre?.startsWith(prefijo) && Array.isArray(datos.archivos) &&
          (await caches.keys()).includes(datos.nombre)) return datos;
    }
    // Primer uso o almacenamiento eliminado por el dispositivo.
    return guardar(publicada);
  }

  function elegida() {
    if (!seleccion) seleccion = leer().catch((error) => {
      seleccion = null;
      throw error;
    });
    return seleccion;
  }

  async function activar() {
    const anterior = await elegida();
    const conservar = [registro, nombre, lector, anterior.nombre, anterior.lector];
    const obsoletas = (await caches.keys()).filter((k) => k.startsWith(prefijo) && !conservar.includes(k));
    await Promise.all(obsoletas.map((k) => caches.delete(k)));
    await self.clients.claim();
  }

  async function completa(version) {
    const cache = await caches.open(version.nombre);
    const disponibles = new Set((await cache.keys()).map((r) => r.url));
    return version.archivos.every((url) => disponibles.has(url));
  }

  async function responder(datos) {
    const actual = await elegida();
    if (datos.tipo === 'instalar-version') {
      // Una confirmación pendiente no autoriza otra publicación posterior.
      if (datos.version !== nombre || !(await completa(publicada))) return { ok: false };
      await guardar(publicada);
      return { ok: true };
    }
    if (actual.nombre !== nombre && await completa(publicada)) return { version: nombre };
    return {};
  }

  function mensaje(e) {
    if (!['consultar-version', 'instalar-version'].includes(e.data?.tipo) || !e.ports[0]) return false;
    e.waitUntil(responder(e.data).catch(() => ({ ok: false })).then((datos) => e.ports[0].postMessage(datos)));
    return true;
  }
  return { activar, elegida, completa, mensaje };
}
