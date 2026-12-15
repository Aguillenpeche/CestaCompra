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
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector('[role="listbox"]')?.focus({ preventScroll: true });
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
