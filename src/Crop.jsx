import { useRef, useLayoutEffect, useState } from 'react';
import { clamp, fragment, moveRegion } from './recorte.js';
import { scan, stopReading } from './scanner.js';
import { Button, Sheet } from './ui.jsx';
import { useBasket } from './context.jsx';

const handles = {
  move: 'Mover el recuadro con las flechas',
  tl: 'Esquina superior izquierda',
  tr: 'Esquina superior derecha',
  bl: 'Esquina inferior izquierda',
  br: 'Esquina inferior derecha',
};

export function Crop({ photo, area, setArea, finish }) {
  const { panel } = useBasket();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const drag = useRef(null),
    stage = useRef(null),
    active = useRef(false);
  useLayoutEffect(() => {
    if (!panel) return;
    active.current = true;
    return () => {
      active.current = false;
      stopReading();
    };
  }, [panel]);
  useLayoutEffect(() => {
    stage.current.prepend(photo);
    stage.current.querySelector('button').focus({ preventScroll: true });
    return () => photo.remove();
  }, [photo]);
  function start(e) {
    if (!e.isPrimary || busy || e.button !== 0) return;
    const rect = photo.getBoundingClientRect();
    drag.current = { rect, x: e.clientX, y: e.clientY, start: area, handle: e.target.dataset.handle };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!drag.current || !e.isPrimary || busy) return;
    const { rect, handle, x, y, start } = drag.current;
    const dx = (e.clientX - x) / rect.width,
      dy = (e.clientY - y) / rect.height;
    if (handle) {
      setArea(moveRegion(start, handle, dx, dy));
      return;
    }
    const l = (x - rect.left) / rect.width,
      t = (y - rect.top) / rect.height;
    if (Math.abs(dx) >= 0.08 && Math.abs(dy) >= 0.04)
      setArea({
        l: clamp(l + Math.min(0, dx)),
        r: clamp(l + Math.max(0, dx)),
        t: clamp(t + Math.min(0, dy)),
        b: clamp(t + Math.max(0, dy)),
      });
  }
  function arrow(e) {
    if (!e.key.startsWith('Arrow') || busy) return;
    e.preventDefault();
    setArea(
      moveRegion(
        area,
        e.target.dataset.handle,
        e.key === 'ArrowRight' ? 0.01 : e.key === 'ArrowLeft' ? -0.01 : 0,
        e.key === 'ArrowDown' ? 0.01 : e.key === 'ArrowUp' ? -0.01 : 0,
      ),
    );
  }
  async function read() {
    setBusy(true);
    setMessage('Leyendo la selección…');
    try {
      const data = await scan(fragment(photo, area), () => {}, true);
      if (!active.current) return;
      if (data.name) finish(data);
      else
        setMessage(
          'No he podido identificar el producto. Amplía el recuadro o vuelve a la ficha para escribirlo.',
        );
    } catch {
      if (active.current)
        setMessage('No se ha podido leer la selección. Vuelve a intentarlo o escribe el nombre en la ficha.');
    } finally {
      if (active.current) setBusy(false);
    }
  }
  const inset = [area.t, 1 - area.r, 1 - area.b, area.l].map((n) => n * 100 + '%').join(' ');
  return (
    <Sheet title="Señalar el nombre" bodyClass="crop-panel" focusOnOpen={false}>
      <p className="lead" id="crop-help">
        Deja solo el nombre dentro del recuadro. Arrástralo para moverlo y ajusta las esquinas.
      </p>
      <div
        className="crop-stage"
        ref={stage}
        onPointerDown={start}
        onPointerMove={move}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div className="crop-frame" style={{ inset }} onKeyDown={arrow}>
          {Object.entries(handles).map(([handle, label]) => (
            <button
              type="button"
              key={handle}
              data-handle={handle}
              aria-label={label}
              aria-describedby="crop-help"
            />
          ))}
        </div>
      </div>
      <p role="status" className="muted">
        {message}
      </p>
      <div className="stack">
        <Button className="button primary" disabled={busy} onClick={read}>
          Leer selección
        </Button>
        <Button className="link centered" onClick={() => finish()}>
          Volver sin cambiar
        </Button>
      </div>
    </Sheet>
  );
}
