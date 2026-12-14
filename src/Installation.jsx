import { useEffect, useRef, useState } from 'react';
import { hasPrompt, isInstalled, offline, promptInstall } from './pwa.js';
import { Button, Icon, Notice, Sheet } from './ui.jsx';

export function Installation() {
  const [available, setAvailable] = useState(hasPrompt);
  const [installed, setInstalled] = useState(isInstalled);
  const [requested, setRequested] = useState(false);
  const [state, setState] = useState('checking');
  const job = useRef(0);
  async function check(download) {
    const token = ++job.current;
    if (download) setState('downloading');
    const info = await offline(download);
    if (token === job.current) setState(info.error || !info.app ? 'error' : info.ocr ? 'ready' : 'app');
  }
  useEffect(() => {
    check(false);
    function changed() {
      setAvailable(hasPrompt());
      setInstalled(isInstalled());
    }
    window.addEventListener('cesta-install', changed);
    return () => {
      job.current++;
      window.removeEventListener('cesta-install', changed);
    };
  }, []);
  const text = {
    checking: 'Comprobando los archivos…',
    downloading: 'Descargando el lector. Mantén abierta la app…',
    error:
      'No se ha podido preparar el modo sin conexión. Comprueba el espacio disponible, la conexión y abre el enlace en Safari o Chrome.',
    ready: 'La lista y el lector están listos para usarse sin conexión.',
    app: 'La lista está disponible sin conexión. Falta descargar el lector de etiquetas.',
  }[state];
  return (
    <Sheet title="Instalar en el móvil">
      {installed ? (
        <Notice>Ya has abierto Cesta Ahorro como aplicación.</Notice>
      ) : (
        <>
          <div className="guide">
            <article>
              <Icon name="smartphone" />
              <div>
                <h3>iPhone</h3>
                <p>
                  Abre el enlace en Safari y toca Compartir. Selecciona «Añadir a pantalla de inicio», activa
                  «Abrir como app web» si aparece y toca «Añadir».
                </p>
              </div>
            </article>
            <article>
              <Icon name="smartphone" />
              <div>
                <h3>Android</h3>
                <p>
                  Abre el enlace en Chrome. En el menú de los tres puntos, elige «Instalar y crear acceso
                  directo» y después «Instalar». En algunas versiones aparece «Añadir a pantalla de inicio».
                </p>
              </div>
            </article>
          </div>
          {available && (
            <Button
              id="install-app"
              icon="download"
              className="button primary full"
              onClick={async () => setRequested(await promptInstall().catch(() => false))}
            >
              Instalar Cesta Ahorro
            </Button>
          )}
          {requested && <Notice>Instalación solicitada</Notice>}
          <p className="fieldhint installtip">
            Después, abre la app desde su icono. Guarda los precios siempre en la misma app o navegador.
          </p>
        </>
      )}
      <h3 className="subtitle">Compra sin cobertura</h3>
      <p className="lead">
        Descarga el lector con conexión desde el dispositivo en el que vayas a usarlo. Ocupa unos 37 MB.
      </p>
      <p className={state === 'error' ? 'notice warn' : 'notice'} role="status" id="offline-state">
        {text}
      </p>
      {(state === 'app' || state === 'error') && (
        <Button className="button primary full" id="prepare" icon="download" onClick={() => check(true)}>
          Preparar sin conexión
        </Button>
      )}
      <p className="privacy">
        Si el navegador borra los archivos por falta de espacio, vuelve a descargarlos.
      </p>
    </Sheet>
  );
}
