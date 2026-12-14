const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const easing = 'cubic-bezier(.22,.75,.22,1)';
export const canAnimate = () => !reduced.matches && !document.hidden;

// La altura se mide sin la animación anterior. El contenido nuevo entra
// sobre el mismo panel, sin cerrar el diálogo ni perder el foco del teclado.
export function revealSheet(body, focusOnOpen) {
  const sheet = body.parentElement;
  if (!sheet.closest('dialog').open) return;
  sheet.scrollTop = 0;
  if (focusOnOpen) sheet.querySelector('.sheethead button').focus({ preventScroll: true });
  if (!canAnimate()) return;
  const before = Number(sheet.dataset.height);
  const after = sheet.offsetHeight;
  const options = { duration: 270, easing };
  const resize =
    before && before !== after
      ? sheet.animate([{ height: before + 'px' }, { height: after + 'px' }], options)
      : null;
  const fade = body.animate([{ opacity: 0 }, { opacity: 1 }], options);
  return () => {
    resize?.cancel();
    fade.cancel();
  };
}

const animations = new WeakMap();
export function toggleDetails(details, open) {
  const current = animations.get(details);
  const expanding = open ?? !(current?.expanding ?? details.open);
  if (!current && expanding === details.open) return;
  const from = details.offsetHeight;
  current?.animation.cancel();
  animations.delete(details);
  details.open = expanding;
  if (!canAnimate()) return;
  const to = details.offsetHeight;
  // Mantener los hijos visibles durante el repliegue. Una segunda pulsación
  // puede invertir el movimiento desde la altura en la que se encuentra.
  details.open = true;
  const animation = details.animate(
    [
      { height: from + 'px', overflow: 'hidden' },
      { height: to + 'px', overflow: 'hidden' },
    ],
    { duration: expanding ? 310 : 225, easing },
  );
  animations.set(details, { animation, expanding });
  animation.onfinish = () => {
    if (animations.get(details)?.animation !== animation) return;
    animations.delete(details);
    details.open = expanding;
  };
}
