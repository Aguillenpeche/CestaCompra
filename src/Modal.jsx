import { useLayoutEffect, useRef, useState } from 'react';
import { Basket, useBasket } from './context.jsx';
import { canAnimate } from './motion.js';

// Las fichas comparten el mismo diálogo para que al cambiar de una a otra
// ni el fondo ni el foco vuelvan a la página de la lista.
export function Modal({ dialogs }) {
  const basket = useBasket();
  return (
    <Layer id="modal" value={basket.panel && basket} close={basket.close}>
      {(snapshot, closing) => {
        const { panel } = snapshot;
        const Content = dialogs[panel.view];
        // Mantener los datos de la ficha al salir, pero detener la lectura ya.
        return (
          <Basket.Provider value={closing ? { ...snapshot, panel: null } : snapshot}>
            <Content key={panel.itemId || panel.view} {...panel} />
          </Basket.Provider>
        );
      }}
    </Layer>
  );
}

export function Layer({ id, value, close, children }) {
  const [last, remember] = useState(null);
  useLayoutEffect(() => {
    if (value) remember(value);
  }, [value]);
  useLayoutEffect(() => {
    if (value || !last) return;
    if (!canAnimate()) {
      remember(null);
      return;
    }
    // Si el sistema interrumpe la animación, no dejar la página bloqueada.
    const timer = setTimeout(() => remember(null), 230);
    return () => clearTimeout(timer);
  }, [value, last]);

  const visible = value || last;
  if (!visible) return null;
  return (
    <Surface id={id} close={close} closing={!value} finish={() => remember(null)}>
      {children(visible, !value)}
    </Surface>
  );
}

function Surface({ id, close, children, closing, finish }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const sheet = dialog.querySelector('.sheet');
    const theme = document.querySelector('meta[name="theme-color"]');
    const original = theme.content;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector('[role="listbox"]')?.focus({ preventScroll: true });
    // iOS puede reservar la zona del reloj fuera de los límites del diálogo.
    theme.content = getComputedStyle(document.documentElement).getPropertyValue('--shaded-paper').trim();
    const measure = () => {
      sheet.dataset.height = sheet.offsetHeight;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sheet);
    const viewport = window.visualViewport;
    const fit = () => {
      const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      dialog.style.setProperty('--keyboard', covered + 'px');
      dialog.style.setProperty('--visible', viewport.height + 'px');
    };
    if (viewport && id !== 'modal') {
      fit();
      viewport.addEventListener('resize', fit);
      viewport.addEventListener('scroll', fit);
    }
    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      observer.disconnect();
      dialog.close();
      if (!document.querySelector('dialog[open]')) {
        theme.content =
          getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || original;
      }
      if (trigger instanceof HTMLButtonElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [id]);
  return (
    <dialog
      id={id}
      aria-labelledby={id + '-title'}
      ref={ref}
      className={closing ? 'closing' : undefined}
      inert={closing}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onAnimationEnd={(event) => {
        if (closing && event.animationName === 'sheet-out') finish();
      }}
    >
      <span className="color-estado-dialogo" aria-hidden="true" />
      <div className="sheet">{children}</div>
    </dialog>
  );
}
