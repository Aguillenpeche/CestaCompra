import { Copias } from './Copias.jsx';
import { version } from '../package.json';
import { useEffect, useRef, useState } from 'react';
import { count } from './basket.js';
import { mergeData, today } from './domain.js';
import { otherBasket, loadBasket, readBackup, sharedPrices } from './storage.js';
import { useBasket } from './context.jsx';
import { FONDOS, fondoElegido, guardarFondo } from './fondo.js';
import { Button, Icon, Sheet } from './ui.jsx';

function download(data, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(data);
  link.download = name;
  (document.querySelector('dialog[open]') || document.body).append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 20000);
}
export function ImportPrevious() {
  const { storageKey, data, replace, confirm, notify } = useBasket();
  if (data.shops.length || data.items.length) return null;
  const previous = otherBasket(storageKey);
  if (!previous) return null;
  function bring() {
    const old = loadBasket(previous.key);
    if (!old.saved || (!old.data.items.length && !old.data.shops.length)) {
      notify('No se han podido leer los datos de ' + previous.name);
      return;
    }
    const label = count(old.data.items.length, 'producto', 'productos');
    confirm(
      'Traer mis datos',
      'Se copiarán tu lista, tus tiendas y los precios de ' +
        label +
        '. La aplicación original conservará sus datos.',
      'Copiar',
      () => {
        replace(old.data);
        notify('Datos de ' + previous.name + ' copiados');
      },
    );
  }
  return (
    <Button icon="archive-restore" onClick={bring}>
      Traer mis datos de {previous.name}
    </Button>
  );
}
export function ShareList({ text }) {
  const { notify, close } = useBasket();
  const field = useRef(null);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    if (manual) {
      field.current.focus();
      field.current.select();
    }
  }, [manual]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      if (!field.current?.closest('dialog:not([inert])')) return;
      close();
      notify('Lista copiada');
    } catch {
      setManual(true);
      field.current?.select();
    }
  }
  return (
    <Sheet title="Compartir lista">
      <textarea id="sharetext" ref={field} readOnly={!manual} rows={10} defaultValue={text} />
      <Button className="button primary full" onClick={copy} icon="copy">
        Copiar lista
      </Button>
      <p role="status" id="shareinfo">
        {manual ? 'Pulsa Copiar para llevarte el texto de la lista.' : ''}
      </p>
    </Sheet>
  );
}
export function Backups() {
  const { copias, saved } = useBasket();
  return (
    <Sheet title="Copias de seguridad">
      {saved ? (
        <Copias servicio={copias} contenido="La copia del día se actualiza al cambiar la lista, precios, tiendas y ajustes. Incluye las ubicaciones guardadas." />
      ) : <p role="alert">Hay cambios sin guardar. Libera espacio antes de hacer o restaurar copias.</p>}
    </Sheet>
  );
}

export function Settings() {
  const { data, show, update, close, notify } = useBasket();
  const merge = useRef(null);
  const [message, setMessage] = useState('');
  const [fondo, setFondo] = useState(fondoElegido);
  function gps(e) {
    const checked = e.target.checked;
    update((d) => {
      d.gps = checked;
    });
    if (checked)
      navigator.geolocation?.getCurrentPosition(
        () => {},
        () => setMessage('El navegador no ha dado permiso de ubicación'),
      );
  }
  async function receive(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const field = e.target;
    try {
      const other = await readBackup(file);
      if (!field.isConnected || field.closest('[inert]')) return;
      const { added, created } = update((d) => mergeData(d, other));
      close();
      notify(
        added
          ? count(added, 'precio añadido', 'precios añadidos') +
              (created ? ' · ' + count(created, 'producto nuevo', 'productos nuevos') : '')
          : 'No había precios nuevos',
      );
    } catch {
      if (field.isConnected && !field.closest('[inert]'))
        show('warning', {
          heading: 'No se pueden añadir',
          text: 'Selecciona un archivo JSON de Cesta Ahorro o Cesta Clara de hasta 7 MB. Tus datos no han cambiado.',
        });
    }
  }
  async function send() {
    const payload = sharedPrices(data);
    if (!payload.items.length) {
      setMessage('Aún no tienes precios que compartir');
      return;
    }
    const name = 'precios-cesta-ahorro-' + today() + '.json';
    const file = new File([JSON.stringify(payload)], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Precios de Cesta Ahorro',
          text: 'Ábrelo en Cesta Ahorro → Ajustes → Añadir precios recibidos.',
        });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    download(file, name);
    setMessage('Archivo descargado. Envíalo por WhatsApp o correo.');
  }
  return (
    <Sheet title="Ajustes y datos">
      <input id="merge" type="file" ref={merge} accept=".json,application/json" hidden onChange={receive} />
      <p className="lead">Tus productos, precios y tiendas se guardan solo en este móvil.</p>
      <h3 className="subtitle">Fondo de pantalla</h3>
      <div className="fondos" role="group" aria-label="Fondo de pantalla">
        {FONDOS.map(([v, n]) => (
          <button
            key={v}
            type="button"
            aria-pressed={fondo === v}
            title={v === 'auto' ? 'Claro u oscuro según el iPhone' : undefined}
            onClick={() => {
              guardarFondo(v);
              setFondo(v);
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="nota-ajuste">Con «Auto», la app se pone oscura cuando el iPhone está en modo oscuro.</p>
      <h3 className="subtitle">Ubicación</h3>
      <label className="inline switch">
        <input id="gps-toggle" type="checkbox" checked={data.gps} onChange={gps} /> Guardar la ubicación con
        cada precio
      </label>
      <p className="nota-ajuste">
        Sirve para reconocer la tienda en la que estás. Si compartes precios o exportas una copia, el archivo
        incluirá las ubicaciones guardadas.
      </p>
      <h3 className="subtitle">Compartir precios</h3>
      <p className="nota-ajuste arriba">
        Los precios caducan pronto. Si varias personas comparten lo que anotan, la comparación está al día.
      </p>
      <div className="stack">
        <Button icon="users" className="button primary" onClick={send}>
          Enviar mis precios
        </Button>
        <Button icon="archive-restore" onClick={() => merge.current.click()}>
          Añadir precios recibidos
        </Button>
      </div>
      <p role="status" className="nota-ajuste">
        {message ||
          'Los precios recibidos se añaden a tus productos por código de barras o por nombre y formato. Se conserva tu lista.'}
      </p>
      <h3 className="subtitle">Copia de seguridad</h3>
      <p className="nota-ajuste arriba">
        Cada día se guarda una copia en este dispositivo. Puedes descargar un archivo o restaurar una copia por
        fecha.
      </p>
      <Button icon="archive-restore" className="button light full" onClick={() => show('backups')}>
        Copias de seguridad
      </Button>
      <h3 className="subtitle">Aplicación</h3>
      <div className="stack">
        <ImportPrevious />
        <Button icon="smartphone" onClick={() => show('installation')}>
          Instalación y uso sin conexión
        </Button>
        <Button icon="circle-help" onClick={() => show('help')}>
          Cómo funciona
        </Button>
      </div>
      <p className="privacy">
        <Icon name="shield-check" size={19} /> La lectura es local. Las fotos no se envían a ningún servicio
        de reconocimiento.
      </p>
      <p className="muted">
        Cesta Ahorro · Versión {version} ·{' '}
        <a target="_blank" rel="noopener" href="./licencias.txt">
          Licencias
        </a>
      </p>
    </Sheet>
  );
}
