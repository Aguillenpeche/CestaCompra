import React, { useEffect, useRef, useState } from 'react';

const nombres = {
  automatica: 'Automática',
  anterior: 'Cambio anterior',
  manual: 'Manual',
  seguridad: 'Antes de restaurar',
  semanal: 'Semanal del grupo',
};
function fechaDe(fila) {
  if (fila.tipo === 'semanal') return fila.dia.split('-').reverse().join('/');
  return fila.fecha
    ? new Date(fila.fecha).toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Archivo seleccionado';
}
function descargar({ datos, nombre }) {
  const blob = new Blob([JSON.stringify(datos)], { type: 'application/json' });
  if (blob.size > 7000000) throw Error();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  (document.querySelector('dialog[open]') || document.body).append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

export function Copias({ servicio, contenido, grupo = false }) {
  const [filas, poner] = useState([]);
  const [aviso, avisar] = useState('');
  const [estado, informar] = useState('');
  const [esperando, esperar] = useState(false);
  const [seleccion, elegir] = useState(null);
  const [todas, ampliar] = useState(false);
  const archivo = useRef(null);
  const titulo = useRef(null);
  const ocupado = useRef(false);

  async function hacer(accion, mensaje) {
    if (ocupado.current) return;
    ocupado.current = true;
    esperar(true);
    informar('');
    try {
      await accion();
    } catch (e) {
      informar(e?.aviso || mensaje);
    } finally {
      ocupado.current = false;
      esperar(false);
    }
  }
  async function actualizar() {
    const lista = await servicio.listar();
    poner(lista.filas);
    avisar(lista.aviso || '');
  }
  const consultar = () =>
    hacer(actualizar, 'No se pudo leer el historial. Comprueba el almacenamiento e inténtalo de nuevo.');
  useEffect(() => {
    consultar();
  }, []);
  useEffect(() => {
    if (seleccion) {
      titulo.current?.focus({ preventScroll: true });
      titulo.current?.scrollIntoView({ block: 'center' });
    }
  }, [seleccion]);
  function crear() {
    hacer(async () => {
      await servicio.crear();
      informar('Copia guardada en este dispositivo.');
      await actualizar();
    }, 'No se pudo crear la copia. Comprueba el espacio disponible.');
  }
  function restaurar() {
    hacer(async () => {
      await servicio.restaurar(seleccion);
      elegir(null);
      informar('Copia restaurada. Para deshacer el cambio, elige «Antes de restaurar».');
      await actualizar();
    }, 'No se pudo restaurar. Revisa los datos y el espacio disponible.');
  }
  function recibir(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (file)
      hacer(
        async () => elegir(await servicio.archivo(file)),
        'El archivo no es válido para esta aplicación. Elige una copia de hasta 7 MB.',
      );
  }
  if (seleccion)
    return (
      <section className="historial" aria-busy={esperando}>
        <h3 ref={titulo} tabIndex={-1}>
          ¿Restaurar esta copia?
        </h3>
        <div className="hist-dato">
          <strong>{fechaDe(seleccion)}</strong>
          <span>{seleccion.detalle}</span>
        </div>
        <p>
          {grupo
            ? 'Se sustituirán los datos de todo el grupo, incluidas las fichas y los cambios de otras familias.'
            : 'Se sustituirán los datos actuales de esta aplicación en este dispositivo.'}{' '}
          Antes guardaremos una copia para poder volver atrás.
        </p>
        {estado && <p role="alert">{estado}</p>}
        <button type="button" className="hist-principal" disabled={esperando} onClick={restaurar}>
          {esperando ? 'Restaurando…' : 'Confirmar restauración'}
        </button>
        <button
          type="button"
          disabled={esperando}
          onClick={() => {
            elegir(null);
            informar('');
          }}
        >
          Cancelar
        </button>
      </section>
    );
  return (
    <section className="historial" aria-busy={esperando}>
      <p>{contenido}</p>
      <button type="button" className="hist-principal" disabled={esperando} onClick={crear}>
        Crear copia ahora
      </button>
      <div className="hist-archivos">
        <button
          type="button"
          disabled={esperando}
          onClick={() =>
            hacer(async () => descargar(await servicio.descargar()), 'No se pudo descargar la copia.')
          }
        >
          Descargar copia
        </button>
        <button type="button" disabled={esperando} onClick={() => archivo.current.click()}>
          Abrir archivo
        </button>
        <input
          hidden
          ref={archivo}
          aria-label="Seleccionar copia"
          type="file"
          accept=".json,application/json"
          onChange={recibir}
        />
      </div>
      {estado && <p role="status">{estado}</p>}
      {aviso && <p role="alert">{aviso}</p>}
      <div className="hist-titulo">
        <h3>Historial</h3>
        <button type="button" disabled={esperando} onClick={consultar}>
          Actualizar lista
        </button>
      </div>
      {!filas.length && !aviso && <p>{esperando ? 'Buscando copias…' : 'Todavía no hay copias.'}</p>}
      <div className="hist-lista">
        {(todas ? filas : filas.slice(0, 4)).map((f) => (
          <div className="hist-fila" key={f.id}>
            <div className="hist-dato">
              <strong>{fechaDe(f)}</strong>
              <span>
                {nombres[f.tipo]}
                {f.detalle ? ' · ' + f.detalle : ''}
              </span>
            </div>
            <button
              type="button"
              disabled={esperando}
              onClick={() =>
                hacer(async () => {
                  const datos = await servicio.preparar(f);
                  elegir({ ...datos, fecha: f.fecha, tipo: f.tipo, dia: f.dia });
                }, 'No se pudo abrir esta copia. Actualiza la lista o elige otra fecha.')
              }
            >
              Restaurar
            </button>
          </div>
        ))}
      </div>
      {filas.length > 4 && (
        <button type="button" onClick={() => ampliar(!todas)}>
          {todas ? 'Ver menos' : 'Ver las ' + filas.length + ' copias'}
        </button>
      )}
      <p>
        {grupo
          ? 'Se guardan aquí las 12 últimas copias manuales y las 3 previas a restaurar. Al borrar la app puedes perderlas. Descarga una copia para conservarla.'
          : 'En este dispositivo se conservan 12 copias diarias, 12 manuales, el cambio anterior y 3 previas a restaurar. Guarda un archivo en un lugar privado antes de borrar la app o cambiar de móvil.'}
      </p>
    </section>
  );
}
