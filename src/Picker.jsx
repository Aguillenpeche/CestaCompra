import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fold } from './domain.js';
import { Layer } from './Modal.jsx';
import { Icon, Sheet } from './ui.jsx';

export function Picker({ id, title, value, options, onSelect }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const current = options.find((opt) => opt.value === value) || options[0];
  const menu = id + '-menu';
  return (
    <>
      <button
        type="button"
        id={id}
        className="picker"
        value={current.value}
        aria-label={title + ', ' + current.text}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? menu : undefined}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <span>{current.text}</span>
        <Icon name="chevron-down" size={19} />
      </button>
      {createPortal(
        <Layer id={menu} value={open} close={close}>
          {() => (
            <Sheet title={title} id={menu} dismiss={close} bodyClass="picker-body">
              <Options
                id={menu}
                options={options}
                value={value}
                choose={(next) => {
                  onSelect(next);
                  close();
                }}
              />
            </Sheet>
          )}
        </Layer>,
        document.body,
      )}
    </>
  );
}

function Options({ id, value, options, choose }) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(value);
  const list = useRef(null);
  const search = fold(query);
  const matches = search ? options.filter((o) => fold(o.text).includes(search)) : options;
  const index = Math.max(
    0,
    matches.findIndex((o) => o.value === cursor),
  );
  const active = matches[index] && id + '-' + index;
  useLayoutEffect(() => {
    const node = list.current;
    const show = () => {
      const row = node.children[index];
      if (!row) return;
      const top = row.offsetTop,
        bottom = top + row.offsetHeight;
      if (top < node.scrollTop || bottom > node.scrollTop + node.clientHeight)
        node.scrollTop = top - (node.clientHeight - row.offsetHeight) / 2;
    };
    const observer = new ResizeObserver(show);
    observer.observe(node);
    show();
    return () => observer.disconnect();
  }, [index, search]);
  function navigate(event) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    const inList = event.target === list.current;
    let next;
    if (key === 'ArrowDown') next = Math.min(index + 1, matches.length - 1);
    else if (key === 'ArrowUp') next = Math.max(0, index - 1);
    else if (key === 'Enter' || (inList && key === ' ')) {
      event.preventDefault();
      if (matches[index]) choose(matches[index].value);
      return;
    } else if (inList && key === 'Home') next = 0;
    else if (inList && key === 'End') next = matches.length - 1;
    else if (inList && key.length === 1) {
      const cycle = matches.slice(index + 1).concat(matches.slice(0, index + 1));
      const hit = cycle.find((o) => fold(o.text).startsWith(fold(key)));
      if (hit) setCursor(hit.value);
      return;
    } else return;
    event.preventDefault();
    if (matches[next]) setCursor(matches[next].value);
  }
  return (
    <>
      {options.length >= 8 && (
        <input
          type="text"
          role="combobox"
          inputMode="search"
          enterKeyHint="go"
          aria-label="Buscar opción"
          aria-expanded="true"
          aria-controls={id + '-list'}
          aria-activedescendant={active}
          autoComplete="off"
          placeholder="Buscar…"
          value={query}
          onKeyDown={navigate}
          onChange={(event) => {
            setQuery(event.target.value);
            setCursor(event.target.value ? null : value);
          }}
        />
      )}
      <div
        role="listbox"
        ref={list}
        id={id + '-list'}
        tabIndex={0}
        aria-labelledby={id + '-title'}
        aria-activedescendant={active}
        onKeyDown={navigate}
      >
        {matches.map((opt, i) => (
          <div
            role="option"
            key={opt.value}
            id={id + '-' + i}
            aria-selected={value === opt.value}
            data-current={i === index}
            onClick={() => choose(opt.value)}
          >
            <span>{opt.text}</span>
            {value === opt.value && <Icon name="check" />}
          </div>
        ))}
      </div>
      {!matches.length && <p role="status">No hay coincidencias</p>}
    </>
  );
}
