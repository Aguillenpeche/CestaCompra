import { crearHistorial, diaLocal } from './historial.js';

export function copiasPersonales({
  clave,
  leer,
  validar,
  describir,
  aplicar,
  exportar,
  importar,
  nombre,
}) {
  const local = crearHistorial(clave);
  let fallo = false;
  let cola = Promise.resolve();
  function instantanea(tipo) {
    const actual = validar(leer());
    const txt = JSON.stringify(actual);
    return local.guardar(tipo, txt, describir(actual));
  }
  function automatica() {
    cola = cola
      .then(() => instantanea('automatica'))
      .then(
        () => {
          fallo = false;
        },
        () => {
          fallo = true;
        },
      );
    return cola;
  }
  function iniciar() {
    const alVolver = () => {
      if (!document.hidden) automatica();
    };
    automatica();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }
  return {
    iniciar,
    automatica,
    async listar() {
      await cola;
      return {
        filas: await local.listar(),
        aviso: fallo
          ? 'No se pudo guardar la copia automática. Descarga un archivo para conservar tus datos.'
          : '',
      };
    },
    crear: () => instantanea('manual'),
    async preparar(fila) {
      const datos = validar(JSON.parse(await local.leer(fila.id)));
      return { datos, detalle: describir(datos), fecha: fila.fecha };
    },
    async archivo(file) {
      if (!file.size || file.size > 7000000) throw Error();
      const { datos, fecha } = importar(JSON.parse(await file.text()));
      const validados = validar(datos);
      return {
        datos: validados,
        detalle: describir(validados),
        fecha: Number.isSafeInteger(fecha) && fecha > 0 && fecha <= 8640000000000000 ? fecha : null,
      };
    },
    descargar() {
      const fecha = Date.now();
      const datos = exportar(validar(leer()), fecha);
      return {
        datos,
        nombre:
          nombre +
          '-' +
          diaLocal(fecha) +
          '-' +
          new Date(fecha).toTimeString().slice(0, 8).replaceAll(':', '') +
          '.json',
      };
    },
    async restaurar(copia) {
      const datos = validar(copia.datos);
      const antes = validar(leer());
      const texto = JSON.stringify(antes);
      await local.guardar('seguridad', texto, describir(antes));
      if (JSON.stringify(validar(leer())) !== texto) throw Error('Cambio simultáneo');
      aplicar(datos);
      await automatica();
    },
  };
}

// Si una escritura falla por falta de espacio, deshacer solo las que se completaron.
export function escribirConjunto(almacen, valores) {
  const cambios = Object.entries(valores).map(([k, v]) => [k, JSON.stringify(v), almacen.getItem(k)]);
  // Liberar espacio antes de escribir los valores que crecen.
  const aumento = ([, nuevo, anterior]) => nuevo.length - (anterior?.length || 0);
  cambios.sort((a, b) => aumento(a) - aumento(b));
  const hechas = [];
  try {
    for (const [k, v, previo] of cambios) {
      almacen.setItem(k, v);
      hechas.push([k, previo]);
    }
  } catch (e) {
    for (const [k, previo] of hechas.reverse()) {
      if (previo === null) almacen.removeItem(k);
      else almacen.setItem(k, previo);
    }
    throw e;
  }
}
