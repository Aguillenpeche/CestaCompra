import { Icon } from './ui.jsx';
export function Help() {
  return (
    <div className="guide">
      <article>
        <Icon name="camera" />
        <div>
          <h3>Fotografía una etiqueta</h3>
          <p>
            Elige Escanear etiqueta, toma una foto o abre una de la galería. Revisa el nombre, el formato, la
            tienda y el precio del envase antes de guardar.
          </p>
        </div>
      </article>
      <article>
        <Icon name="tags" />
        <div>
          <h3>Compara el mismo producto</h3>
          <p>
            Toca el producto y registra otro precio en una tienda distinta. Conserva la marca y el formato. Si
            cambian las cantidades, usa el mismo nombre con otro formato para comparar por kilo, litro o
            unidad.
          </p>
        </div>
      </article>
      <article>
        <Icon name="scan-barcode" />
        <div>
          <h3>Usa el código de barras</h3>
          <p>
            La app lee el código EAN de la etiqueta o del envase. Así reconoce el mismo producto en otra
            tienda aunque allí lo llamen distinto.
          </p>
        </div>
      </article>
      <article>
        <Icon name="shopping-basket" />
        <div>
          <h3>Compra en pocas tiendas</h3>
          <p>
            Elige ir como máximo a 1 o 2 tiendas. La app busca la combinación más barata y te dice cuánto
            ahorrarías si fueras a todas, para que decidas si compensa el viaje.
          </p>
        </div>
      </article>
      <article>
        <Icon name="users" />
        <div>
          <h3>Comparte precios</h3>
          <p>
            En Ajustes, envía tus precios a familiares o amigos y añade los suyos. Así la comparación se
            mantiene al día entre todos.
          </p>
        </div>
      </article>
      <article>
        <Icon name="clock" />
        <div>
          <h3>Actualiza los precios</h3>
          <p>
            Los supermercados no envían sus precios a la app. Indicamos cuándo se anotó cada importe. Revisa
            las promociones, los productos al peso y los precios de hace más de 30 días.
          </p>
        </div>
      </article>
    </div>
  );
}
