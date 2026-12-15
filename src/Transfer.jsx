import { version } from '../package.json';
import { useEffect, useRef, useState } from 'react';
import { count } from './basket.js';
import { mergeData, today } from './domain.js';
import { otherBasket, loadBasket, readBackup, sharedPrices } from './storage.js';
import { useBasket } from './context.jsx';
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
export function Settings() {
  const { data, show, confirm, update, replace, close, notify, resetFilters } = useBasket();
  const merge = useRef(null),
    backup = useRef(null);
  const [message, setMessage] = useState('');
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
    const file = e.target.files[0],
      combine = e.target.id === 'merge';
    e.target.value = '';
    if (!file) return;
    const field = e.target;
    try {
      const other = await readBackup(file);
      if (!field.isConnected || field.closest('[inert]')) return;
      if (combine) {
        const { added, created } = update((d) => mergeData(d, other));
        close();
        notify(
          added
            ? count(added, 'precio añadido', 'precios añadidos') +
                (created ? ' · ' + count(created, 'producto nuevo', 'productos nuevos') : '')
            : 'No había precios nuevos',
        );
      } else {
        confirm(
          'Restaurar copia',
          'Se reemplazarán los datos de esta aplicación por los de la copia (' +
            count(other.items.length, 'producto', 'productos') +
            ').',
          'Restaurar',
          () => {
            replace(other);
            resetFilters();
            notify('Copia restaurada');
          },
        );
      }
    } catch {
      if (field.isConnected && !field.closest('[inert]'))
        show('warning', {
          heading: combine ? 'No se pueden añadir' : 'No se puede restaurar',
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
  function exportFile() {
    download(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      'cesta-ahorro-' + today() + '.json',
    );
  }
  return (
    <Sheet title="Ajustes y datos">
      <input id="merge" type="file" ref={merge} accept=".json,application/json" hidden onChange={receive} />
      <input id="backup" type="file" ref={backup} accept=".json,application/json" hidden onChange={receive} />
      <p className="lead">
        Tus datos se guardan en este navegador. Exporta una copia para conservarlos si cambias de móvil o
        borras los datos de navegación.
      </p>
      <h3 className="subtitle">Ubicación</h3>
      <label className="inline switch">
        <input id="gps-toggle" type="checkbox" checked={data.gps} onChange={gps} /> Guardar la ubicación con
        cada precio
      </label>
      <p className="fieldhint">
        Sirve para reconocer la tienda en la que estás. Si compartes precios o exportas una copia, el archivo
        incluirá las ubicaciones guardadas.
      </p>
      <h3 className="subtitle">Compartir precios con otras personas</h3>
      <p className="lead">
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
      <p role="status" className="fieldhint">
        {message ||
          'Los precios recibidos se añaden a tus productos por código de barras o por nombre y formato. Se conserva tu lista.'}
      </p>
      <h3 className="subtitle">Copia y aplicación</h3>
      <div className="stack">
        <ImportPrevious />
        <Button icon="smartphone" onClick={() => show('installation')}>
          Instalación y uso sin conexión
        </Button>
        <Button icon="download" onClick={exportFile}>
          Descargar una copia
        </Button>
        <Button icon="upload" onClick={() => backup.current.click()}>
          Restaurar una copia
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
