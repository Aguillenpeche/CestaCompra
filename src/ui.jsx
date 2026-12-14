import { revealSheet, toggleDetails } from './motion.js';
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
      {icon && <Icon key={icon} name={icon} />}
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
export function Sheet({ title, children, bodyClass = '', focusOnOpen = true, id = 'modal', dismiss }) {
  const { close } = useBasket();
  const body = useRef(null);
  useLayoutEffect(() => revealSheet(body.current, focusOnOpen), [title, focusOnOpen]);
  return (
    <>
      <header className="sheethead">
        <h2 id={id + '-title'}>{title}</h2>
        <Circle label="Cerrar" icon="x" onClick={dismiss || close} />
      </header>
      <div ref={body} className={'sheetbody ' + bodyClass}>
        {children}
      </div>
    </>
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

export function Disclosure({ label, children, ...props }) {
  function toggle(event) {
    event.preventDefault();
    toggleDetails(event.currentTarget.parentElement);
  }
  return (
    <details {...props}>
      <summary onClick={toggle}>{label}</summary>
      {children}
    </details>
  );
}
