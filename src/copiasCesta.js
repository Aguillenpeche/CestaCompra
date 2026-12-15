import { copiasPersonales } from './personales.js';
import { empty } from './domain.js';
import { validate } from './storage.js';
import { count } from './basket.js';

export function copiasCesta(clave, actualizar) {
  return copiasPersonales({
    clave,
    nombre: 'cesta-ahorro',
    validar: validate,
    leer: () => {
      const texto = localStorage.getItem(clave);
      return texto === null ? empty() : JSON.parse(texto);
    },
    describir(d) {
      return (
        count(d.items.length, 'producto', 'productos') +
        ' · ' +
        count(d.shops.length, 'tienda', 'tiendas')
      );
    },
    aplicar(datos) {
      localStorage.setItem(clave, JSON.stringify(datos));
      actualizar(datos);
    },
    // Mantener la compatibilidad con los archivos de Cesta Ahorro y Cesta Clara.
    exportar: (datos, fecha) => ({ ...datos, fechaCopia: fecha, app: 'cesta-ahorro' }),
    importar: (datos) => {
      if (datos.app && datos.app !== 'cesta-ahorro') throw Error();
      if (datos.items?.length && !datos.items.some((i) => 'onList' in i || 'bought' in i || 'id' in i))
        throw {
          aviso: 'Este archivo contiene precios. Utiliza «Añadir precios recibidos» en Ajustes y datos.',
        };
      return { datos, fecha: datos.fechaCopia };
    },
  });
}
