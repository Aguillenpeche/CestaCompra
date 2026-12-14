let installation = null;
const sw = 'serviceWorker' in navigator && window.isSecureContext;
// Preparar únicamente los dos PNG del dispositivo si WebKit ya ha instalado la app.
// La interfaz y la instalación del trabajador no esperan a estas descargas.
function cacheStartup() {
  if (!('standalone' in navigator) || !navigator.serviceWorker.controller) return;
  const w = screen.width * devicePixelRatio;
  const h = screen.height * devicePixelRatio;
  for (const size of [`${w}x${h}`, `${h}x${w}`]) {
    const link = document.querySelector(
      `link[rel="apple-touch-startup-image"][href="./arranque-blanco-${size}.png"]`,
    );
    if (link) fetch(link.href, { credentials: 'omit' }).catch(() => {});
  }
}
async function connect() {
  const service = navigator.serviceWorker;
  let controlled = !!service.controller;
  service.addEventListener('controllerchange', cacheStartup);
  if (controlled) cacheStartup();
  let pending = false;
  let active = false;
  const markActive = () => {
    active = true;
  };
  for (const type of ['pointerdown', 'keydown', 'input']) {
    window.addEventListener(type, markActive, true);
  }
  // No interrumpir una foto, un formulario o una búsqueda al cambiar de versión.
  function applyUpdate() {
    if (!pending || active || document.hidden) return;
    if (document.querySelector('dialog[open]') || document.querySelector('#query')?.value) return;
    pending = false;
    window.location.reload();
  }
  service.addEventListener('controllerchange', () => {
    if (!service.controller) return;
    pending = controlled; // La primera instalación no necesita recargar.
    controlled = true;
    applyUpdate();
  });
  const registration = await service.register('./sw.js', { scope: './', updateViaCache: 'none' });
  // Una app de la pantalla de inicio puede reanudarse sin navegar.
  const check = () => {
    if (!document.hidden && navigator.onLine && !registration.installing) {
      registration.update().catch(() => {});
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    active = false;
    if (pending) applyUpdate();
    else check();
  });
  window.addEventListener('online', check);
  return service.ready;
}
const canRun = sw ? connect().catch(() => null) : Promise.resolve(null);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installation = event;
  window.dispatchEvent(new Event('cesta-install'));
});
window.addEventListener('appinstalled', () => {
  installation = null;
  window.dispatchEvent(new Event('cesta-install'));
});
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
export const hasPrompt = () => !!installation;
export async function promptInstall() {
  if (!installation) return false;
  const event = installation;
  installation = null;
  window.dispatchEvent(new Event('cesta-install'));
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}
export async function offline(prepare = false) {
  let timeout, port;
  const ask = async () => {
    const registration = await canRun;
    if (!registration?.active) return { error: true };
    const channel = new MessageChannel();
    port = channel.port1;
    return new Promise((resolve) => {
      port.onmessage = (e) => resolve(e.data);
      registration.active.postMessage(prepare ? 'prepare' : 'status', [channel.port2]);
    });
  };
  try {
    return await Promise.race([
      ask(),
      new Promise(
        (resolve) => (timeout = setTimeout(() => resolve({ error: true }), prepare ? 90000 : 10000)),
      ),
    ]);
  } catch {
    return { error: true };
  } finally {
    clearTimeout(timeout);
    port?.close();
  }
}
