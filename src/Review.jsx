import { useRef } from 'react';
import { titleOf } from './basket.js';
import { clean, fold } from './domain.js';
import { toggleDetails } from './motion.js';
import { Button, Notice, Disclosure } from './ui.jsx';

export function Review({ read, item }) {
  if (!read) return null;
  if (read.error) return <Notice warn>{read.error}</Notice>;
  if (read.code)
    return <Notice>Código {read.ean} leído. Escribe el nombre del producto nuevo y su precio.</Notice>;
  const warning = read.mismatch
    ? 'El importe no cuadra con el formato y el precio por unidad de medida. Comprueba el precio del envase.'
    : read.perUnit
      ? 'Solo se ha leído un precio por unidad de medida. Revisa la cantidad y el importe antes de guardarlos.'
      : read.promo || read.prices.length > 1
        ? 'Se han detectado varios importes o una promoción. Elige el precio del envase que te corresponde.'
        : '';
  return (
    <>
      <Notice warn={!!warning}>
        {warning ||
          (!read.price || !read.name
            ? 'Lectura parcial. Completa o corrige los datos antes de guardar.'
            : 'Revisa el nombre, el formato y el precio antes de guardar.')}
      </Notice>
      {item && (
        <p className="muted">
          Comprueba que corresponde a {titleOf(item)}. La etiqueta indica «
          {[read.name, read.brand, read.pack].filter(Boolean).join(' ') || 'Sin identificar'}».
        </p>
      )}
    </>
  );
}
export function NameTools({ brand, name, feedback, choices, choose, crop }) {
  const alternatives = useRef(null);
  const names = choices.filter((n) => fold(n) !== fold(name)).slice(0, 3);
  const includes = brand && (' ' + fold(name) + ' ').includes(' ' + fold(brand) + ' ');
  function select(text) {
    if (!text || text.length > 90) return;
    choose(text);
    toggleDetails(alternatives.current, false);
  }
  function toggle() {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    select(
      clean(
        includes
          ? name.replace(new RegExp('(?:^|\\s)' + escaped + '(?=\\s|$)', 'i'), ' ')
          : name + ' ' + brand,
      ),
    );
  }
  return (
    <div id="name-tools">
      <small id="name-feedback" role="status">
        {feedback}
      </small>
      <div className="name-actions">
        <Button id="mark-name" className="link" icon="scan-text" onClick={crop}>
          Señalar el nombre
        </Button>
        {brand && fold(name) && (
          <Button className="link" id="toggle-brand" onClick={toggle}>
            {includes ? 'Quitar ' : 'Añadir '}
            {brand}
          </Button>
        )}
      </div>
      <Disclosure label="Otras lecturas" id="name-choices" ref={alternatives} hidden={!names.length}>
        <div className="choices">
          {names.map((n) => (
            <Button key={n} className="button choice" onClick={() => select(n)}>
              {n}
            </Button>
          ))}
        </div>
      </Disclosure>
    </div>
  );
}
