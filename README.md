# Cesta Ahorro en React

Este proyecto corresponde a **CestaCompra**. Mantiene el nombre Cesta Ahorro en el móvil, la ilustración, la tipografía, los iconos y las secciones Mi lista, Precios y Tiendas. Parte de la revisión `14dc752` de [CestaAhorro](https://github.com/Aguillenpeche/CestaAhorro).

## Ejecución local

Si tienes la carpeta compilada `dist/`, basta con Node.js 24 y el siguiente comando.

```sh
npm run preview
```

Abre [Cesta Ahorro en local](http://127.0.0.1:4173/CestaCompra/). La aplicación necesita un servidor web para cargar los módulos, el lector y el servicio sin conexión. El servidor de prueba escucha solo en el equipo local.

Para trabajar a partir del código fuente, instala las dependencias, compila y ejecuta las pruebas.

```sh
npm ci --ignore-scripts
npm test
npm run preview
```

Después de editar el código, `npm run dev` recompila y sirve la nueva versión. Para ejecutar la prueba adicional de la interfaz, usa `npm run test:browser` con Chrome instalado o define `CHROMIUM_PATH` con la ruta al ejecutable de Chromium.

## Actualizaciones

Cuando hay una versión nueva lista, al abrir la app o volver a ella puedes elegir **Actualizar ahora** o **Más tarde**. Si lo dejas para más tarde, seguirás usando la misma versión aunque cierres la app. Se te volverá a preguntar al abrirla. La primera instalación no muestra este aviso.

## Datos anteriores

- CestaCompra guarda la lista localmente por directorio. La aplicación original conserva su propia copia.
- Si la cesta está vacía y el navegador permite leer la copia de CestaAhorro en el mismo dominio, aparece **Traer mis datos de Cesta Ahorro**. El botón copia los datos una sola vez cuando confirmas la operación. También admite las copias anteriores de Cesta Clara.
- Para pasar los datos entre instalaciones separadas, abre **Ajustes y datos → Descargar una copia** en la original y **Ajustes y datos → Copias de seguridad → Abrir archivo** en la nueva. La restauración pide confirmación y sustituye los datos de la instalación de destino.
- **Añadir precios recibidos** combina precios y mantiene tu lista. Al compartir precios se incluyen las ubicaciones guardadas con ellos.
- En **Instalación y uso sin conexión** pulsa **Preparar sin conexión** para descargar el lector. Las fotos se procesan en el dispositivo y se descartan al cerrar la ficha.

## Código y publicación

Los componentes JSX y el estado de React están en `src/`. La compilación con esbuild genera la interfaz y un trabajador independiente para el reconocimiento de texto. Los recursos de la pantalla de inicio y la caché están en `web/`. Las pruebas de cálculos, etiquetas, datos y uso sin red están en `tests/`.

`npm run build` genera `dist/`, que se puede servir directamente por HTTPS en la ruta `/CestaCompra/`. `npm run pages` genera el mismo contenido en `docs/`. La [aplicación publicada](https://aguillenpeche.github.io/CestaCompra/) se actualiza al cambiar el código, los recursos, la compilación o las dependencias en `main`. El flujo de GitHub Pages también admite ejecución manual. Comprueba la aplicación antes de publicar el contenido compilado de `dist/`.

## Copias de seguridad

En **Ajustes y datos → Copias de seguridad** puedes crear una copia o elegir una fecha para restaurarla. Mientras usas la app, la copia del día se actualiza al cambiar la lista, precios, tiendas y ajustes. El historial del dispositivo conserva 12 días de uso, 12 copias manuales, el cambio anterior y 3 copias previas a restaurar.

Usa **Descargar copia** antes de borrar la app o cambiar de móvil y **Abrir archivo** para recuperarla. Guarda el archivo en un lugar privado porque incluye las ubicaciones de las tiendas si las has registrado. Los archivos de precios de otras personas se añaden desde **Añadir precios recibidos**.
