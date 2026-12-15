// Un historial por instalación. El listado no necesita cargar el contenido de las copias.
const limites = { automatica: 12, manual: 12, anterior: 1, seguridad: 3 };
export function diaLocal(fecha) {
  const d = new Date(fecha);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}
export function rotar(filas, nueva) {
  const anteriores = filas.filter((f) => f.tipo === 'automatica' && f.dia === nueva.dia);
  const previa = nueva.tipo === 'automatica' ? anteriores.at(-1) : null;
  const mismoTipo = filas.filter((f) => f.tipo === nueva.tipo && f !== previa);
  const borrar = mismoTipo.slice(0, Math.max(0, mismoTipo.length + 1 - limites[nueva.tipo]));
  if (previa) borrar.push(...filas.filter((f) => f.tipo === 'anterior'));
  return { previa, borrar };
}

export function crearHistorial(clave) {
  const nombre = 'copias-v1:' + clave;
  function transaccion(modo, tarea) {
    return new Promise((resolve, reject) => {
      const peticion = indexedDB.open(nombre, 1);
      const tiempo = setTimeout(() => fallo(), 9000);
      let vencida = false;
      const fallo = () => {
        vencida = true;
        clearTimeout(tiempo);
        reject(new Error('No se pudo acceder al historial.'));
      };
      peticion.onerror = peticion.onblocked = fallo;
      peticion.onupgradeneeded = () => {
        peticion.result.createObjectStore('indice', { keyPath: 'id', autoIncrement: true });
        peticion.result.createObjectStore('contenido');
      };
      peticion.onsuccess = () => {
        clearTimeout(tiempo);
        const db = peticion.result;
        if (vencida) return db.close();
        try {
          const tx = db.transaction(['indice', 'contenido'], modo);
          tx.onabort = fallo;
          const resultado = tarea(tx.objectStore('indice'), tx.objectStore('contenido'));
          tx.oncomplete = () => resolve(resultado());
        } catch {
          fallo();
        } finally {
          db.close();
        }
      };
    });
  }
  function guardar(tipo, contenido, detalle = '', fecha = Date.now()) {
    if (!Object.hasOwn(limites, tipo) || !contenido) throw Error('Copia incompleta.');
    const fila = { tipo, fecha, dia: diaLocal(fecha), detalle };
    // La rotación y la escritura son atómicas. Si no hay espacio no se pierde ninguna copia.
    return transaccion('readwrite', (indice, datos) => {
      const todas = indice.getAll();
      let id;
      todas.onsuccess = () => {
        const { previa, borrar } = rotar(todas.result, fila);
        function escribir() {
          for (const f of borrar) {
            indice.delete(f.id);
            datos.delete(f.id);
          }
          if (previa) indice.put({ ...previa, tipo: 'anterior' });
          const alta = indice.add(fila);
          alta.onsuccess = () => {
            id = alta.result;
            datos.add(contenido, id);
          };
        }
        if (!previa) return escribir();
        const antigua = datos.get(previa.id);
        antigua.onsuccess = () => {
          if (antigua.result === contenido) id = previa.id;
          else escribir();
        };
      };
      return () => id;
    });
  }
  return {
    guardar,
    listar: () =>
      transaccion('readonly', (indice) => {
        const r = indice.getAll();
        return () => r.result.reverse();
      }),
    leer: (id) =>
      transaccion('readonly', (_, datos) => {
        const r = datos.get(id);
        return () => r.result;
      }),
  };
}
