import { useEffect, useLayoutEffect, useState } from 'react';
import { useBasket } from './context.jsx';
import { Notice } from './ui.jsx';

// Solo hay dos páginas durante el desplazamiento. Cada una conserva su propia
// clave y la que se retira deja de recibir pulsaciones y foco inmediatamente.
export function Pages({ sections }) {
  const { tab, saved } = useBasket();
  const [frame, setFrame] = useState(() => ({ current: tab }));
  const { current, previous, offset } = frame;
  const order = Object.keys(sections);
  const direction = order.indexOf(current) > order.indexOf(previous) ? 'next' : 'back';

  useLayoutEffect(() => {
    if (tab === current) return;
    const instant = document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const offset = Math.max(0, window.scrollY);
    setFrame(instant ? { current: tab } : { current: tab, previous: current, offset });
    window.scrollTo(0, 0);
  }, [tab, current]);

  useEffect(() => {
    if (!previous) return;
    // Si Safari cancela la animación al pasar a segundo plano, libera la página.
    const timer = setTimeout(() => setFrame((active) => (active === frame ? { current } : active)), 650);
    return () => clearTimeout(timer);
  }, [frame, previous, current]);

  function finish(event) {
    if (event.target !== event.currentTarget || event.animationName !== 'page-in') return;
    setFrame((active) => (active === frame ? { current } : active));
  }

  return (
    <main id="app" data-direction={previous ? direction : undefined}>
      {[previous, current].filter(Boolean).map((id) => {
        const Page = sections[id].component;
        const leaving = id === previous;
        return (
          <div
            key={id}
            data-page={id}
            className={leaving ? 'page page-out' : 'page page-current'}
            inert={leaving}
            aria-hidden={leaving || undefined}
            style={leaving ? { top: -offset } : undefined}
            onAnimationEnd={leaving ? undefined : finish}
          >
            <div className="wrap">
              {!saved && (
                <Notice warn>
                  El navegador no ha podido leer o guardar los datos. Descarga una copia en Ajustes antes de
                  cerrar.
                </Notice>
              )}
              <Page />
            </div>
          </div>
        );
      })}
    </main>
  );
}
