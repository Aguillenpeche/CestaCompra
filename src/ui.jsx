import { useLayoutEffect, useRef } from 'react';
import { useBasket } from './context.jsx';

export function Icon({ name, size = 21 }) {
  return (
    <svg className="icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      <use href={'./icons.svg#' + name} />
    </svg>
  );
}
export function Button({ icon, children, className = 'button light', type = 'button', ...props }) {
  return (
    <button type={type} className={className} {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
export function Circle({ label, className = 'round', ...props }) {
  return <Button aria-label={label} title={label} className={className} {...props} />;
}
export function Notice({ warn, children }) {
  return (
    <p className={'notice ' + (warn ? 'warn' : 'info')}>
      <Icon name={warn ? 'triangle-alert' : 'info'} size={18} />
      <span>{children}</span>
    </p>
  );
}
export function Blank({ title, message, icon = 'shopping-basket', children }) {
  return (
    <div className="blank">
      <span>
        <Icon name={icon} size={30} />
      </span>
      <h2>{title}</h2>
      <p>{message}</p>
      {children}
    </div>
  );
}
export function Sheet({ title, children, bodyClass = '', focusOnOpen = true }) {
  const { close } = useBasket();
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.scrollTop = 0;
    if (focusOnOpen) node.querySelector('.sheethead button')?.focus({ preventScroll: true });
  }, [title, focusOnOpen]);
  function backdrop(event) {
    if (event.target !== dialog.current) return;
    const rect = dialog.current.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < rect.left || y < rect.top || x > rect.right || y > rect.bottom) close();
  }
  return (
    <dialog
      id="modal"
      aria-labelledby="modal-title"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={backdrop}
    >
      <header className="sheethead">
        <h2 id="modal-title">{title}</h2>
        <Circle label="Cerrar" icon="x" onClick={close} />
      </header>
      <div className={'sheetbody ' + bodyClass}>{children}</div>
    </dialog>
  );
}
export function Actions() {
  const { show } = useBasket();
  return (
    <div className="actions">
      <Button className="button primary" icon="camera" onClick={() => show('scan')}>
        Escanear etiqueta
      </Button>
      <Button icon="plus" onClick={() => show('offer')}>
        Añadir a mano
      </Button>
    </div>
  );
}
