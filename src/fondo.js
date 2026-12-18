// Fondo de pantalla: Auto (según el iPhone), Blanco, Claro o Noche. Se guarda solo en este dispositivo.
const CLAVE = 'cesta-fondo';
export const FONDOS = [
  ['auto', 'Auto'],
  ['blanco', 'Blanco'],
  ['claro', 'Claro'],
  ['noche', 'Noche'],
];
const COLOR = { blanco: '#ffffff', claro: '#f6f2e8', noche: '#0d1311' };
const oscuro = () => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function fondoElegido() {
  try {
    const v = localStorage.getItem(CLAVE);
    return FONDOS.some(([k]) => k === v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}
export function aplicarFondo(eleccion = fondoElegido()) {
  const fondo = eleccion === 'auto' ? (oscuro() ? 'noche' : 'blanco') : eleccion;
  const raiz = document.documentElement;
  raiz.dataset.fondo = fondo;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOR[fondo]);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', fondo === 'noche' ? 'only dark' : 'only light');
  return fondo;
}
export function guardarFondo(eleccion) {
  try {
    localStorage.setItem(CLAVE, eleccion);
  } catch {}
  aplicarFondo(eleccion);
}
// Con «Auto», cambia al momento cuando el iPhone pasa a modo oscuro o claro.
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (fondoElegido() === 'auto') aplicarFondo('auto');
});
