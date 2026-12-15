import { vigilarActualizaciones } from './actualizaciones.js';
let installation = null;
const sw = 'serviceWorker' in navigator && window.isSecureContext;
// Pedir los dos PNG también desde Safari antes de añadir la app a Inicio.
// Al activarse el servicio quedan disponibles además sin conexión.
function cacheStartup() {
  if (!('standalone' in navigator)) return;
  const w = screen.width * devicePixelRatio;
  const h = screen.height * devicePixelRatio;
  for (const size of [`${w}x${h}`, `${h}x${w}`]) {
    const link = document.querySelector(
      `link[rel="apple-touch-startup-image"][href^="./arranque-blanco-${size}.png"]`,
    );
    if (link) fetch(link.href).catch(() => {});
  }
}
async function connect() {
  const service = navigator.serviceWorker;
  service.addEventListener('controllerchange', cacheStartup);
  const registration = await service.register('./sw.js', { scope: './', updateViaCache: 'none' });
  vigilarActualizaciones(registration, 'Cesta Ahorro');
  return service.ready;
}
cacheStartup();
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
