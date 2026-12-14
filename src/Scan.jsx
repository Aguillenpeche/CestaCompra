import { useState, useRef, useLayoutEffect } from 'react';
import { useBasket } from './context.jsx';
import { lookup, titleOf } from './basket.js';
import { barcodes, picture, scan, stopReading } from './scanner.js';
import { Button, Icon, Notice, Sheet } from './ui.jsx';

export function Preview({ photo }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    // El lienzo del lector puede ser grande. Reutilizarlo evita duplicar la foto en memoria.
    const host = ref.current;
    host.appendChild(photo);
    return () => {
      photo.remove();
    };
  }, [photo]);
  return <div id="preview" ref={ref} />;
}
export function Scanner({ itemId }) {
  const { data, show, notify, update, panel } = useBasket();
  const current = lookup(data, itemId);
  const camera = useRef(null),
    gallery = useRef(null),
    barcode = useRef(null);
  const active = useRef(0);
  const [stage, setStage] = useState('options');
  const [photo, setPhoto] = useState(null);
  const [progress, setProgress] = useState({ text: 'Abriendo la imagen…', value: 0 });
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    if (!panel) return;
    return () => {
      active.current++;
      stopReading();
    };
  }, [panel]);
  const manual = () => show('offer', { itemId });
  function resolveCode(code) {
    if (!code) {
      setStage('miss');
      return;
    }
    const known = data.items.find((it) => it.ean === code);
    if (known) {
      notify('Producto encontrado por su código');
      show('detail', { itemId: known.id });
    } else if (current && !current.ean) {
      update((d) => {
        lookup(d, itemId).ean = code;
      });
      notify('Código ' + code + ' asociado a ' + current.name);
      show('detail', { itemId });
    } else show('offer', { read: { ean: code, choices: [], prices: [], code: true } });
  }
  async function select(e) {
    const file = e.target.files?.[0];
    const isCode = e.target.id === 'barcode';
    e.target.value = '';
    if (!file) return;
    const token = ++active.current;
    setStage(isCode ? 'code' : 'reading');
    let source;
    try {
      source = await picture(file);
      if (token !== active.current) return;
      if (isCode) {
        const [code] = await barcodes(source);
        if (token === active.current) resolveCode(code);
        return;
      }
      setPhoto(source);
      const read = await scan(source, (text, value) => {
        if (token === active.current) setProgress({ text, value });
      });
      if (token === active.current) show('offer', { itemId, read, photo: source });
    } catch (err) {
      if (token !== active.current) return;
      if (isCode) {
        setError(err.message);
        setStage('miss');
        return;
      }
      show('offer', {
        itemId,
        photo: source,
        read: {
          error: source
            ? 'No se ha podido leer la etiqueta. Comprueba la conexión o anota los datos a mano.'
            : err.message,
        },
      });
    }
  }
  const title = {
    options: 'Escanear etiqueta',
    code: 'Leyendo el código',
    reading: 'Leyendo etiqueta',
    miss: 'No se ve el código',
  }[stage];
  return (
    <Sheet title={title}>
      <input
        id="camera"
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={select}
      />
      <input id="gallery" ref={gallery} type="file" accept="image/*" hidden onChange={select} />
      <input
        id="barcode"
        ref={barcode}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={select}
      />
      {stage === 'options' && (
        <>
          <p className="lead">
            {current ? 'Añade otro precio para ' + titleOf(current) + '. ' : ''}Encuadra una sola etiqueta de
            frente. Acércate hasta que se vean bien el nombre, el formato y el precio.
          </p>
          <div className="stack">
            <Button className="button primary" icon="camera" onClick={() => camera.current.click()}>
              Hacer una foto
            </Button>
            <Button icon="image" onClick={() => gallery.current.click()}>
              Elegir foto de la galería
            </Button>
            <Button icon="scan-barcode" onClick={() => barcode.current.click()}>
              Leer el código de barras del envase
            </Button>
            <Button className="link centered" icon="pencil" onClick={manual}>
              Anotar a mano
            </Button>
          </div>
          <p className="privacy">
            <Icon name="lock-keyhole" size={17} /> La foto se lee en este dispositivo y la app no la guarda.
          </p>
        </>
      )}
      {stage === 'code' && (
        <>
          <p id="progress-text" role="status">
            Buscando el código de barras…
          </p>
          <progress />
        </>
      )}
      {stage === 'miss' && (
        <>
          <Notice warn>
            {error ||
              'Acerca el móvil hasta que el código de barras ocupe buena parte de la foto, sin reflejos.'}
          </Notice>
          <div className="stack">
            <Button className="button primary" icon="scan-barcode" onClick={() => barcode.current.click()}>
              Probar otra vez
            </Button>
            <Button icon="pencil" onClick={manual}>
              Anotar a mano
            </Button>
          </div>
        </>
      )}
      {stage === 'reading' && (
        <>
          {photo && <Preview photo={photo} />}
          <p id="progress-text" role="status">
            {progress.text}
          </p>
          <progress max="100" value={progress.value} />
          <p className="muted">
            La primera vez se descarga el lector en español. Puede tardar unos segundos.
          </p>
          <Button className="button light full" icon="pencil" onClick={manual}>
            Introducir precio a mano
          </Button>
        </>
      )}
    </Sheet>
  );
}
