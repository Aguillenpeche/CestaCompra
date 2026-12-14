import { useState } from 'react';
import { useBasket } from './context.jsx';
import { fold, recent } from './domain.js';
import { count, lookup, changeShop, renameProduct } from './basket.js';
import { Button, Circle, Blank, Sheet } from './ui.jsx';
import { Market } from './Food.jsx';

export function Shops() {
  const { data, show, catalog, update, notify } = useBasket();
  function prefer(name) {
    update((d) => {
      d.preferred = name;
    });
    notify('Tienda actual actualizada');
  }
  function erase(name) {
    update((d) => {
      if (d.items.some((i) => i.prices.some((p) => p.shop === name))) return;
      d.shops = d.shops.filter((s) => s !== name);
      if (d.preferred === name) d.preferred = '';
      delete d.places[fold(name)];
    });
  }
  return (
    <>
      <section className="section-title page-heading">
        <div>
          <h1>Mis tiendas</h1>
          <p>Elige tu tienda actual para las próximas etiquetas.</p>
        </div>
        <Button className="button primary" icon="plus" onClick={() => show('shop')}>
          Nueva tienda
        </Button>
      </section>
      {!data.shops.length ? (
        <Blank
          icon="store"
          title="Añade tu primer supermercado"
          message="Puedes distinguir dos tiendas de la misma cadena indicando el barrio o el municipio."
        />
      ) : (
        <div className="stores grid-3">
          {data.shops.map((shop, index) => {
            const items = data.items.filter((it) => it.prices.some((p) => p.shop === shop));
            const cheapest = items.filter((it) => {
              const offers = recent(it);
              return offers.length > 1 && offers.some((p) => p.shop === shop && p.cents === offers[0].cents);
            }).length;
            return (
              <article className="card shop-card" key={shop}>
                <div className="storehead">
                  <Market shop={shop} index={index} />
                  <h3>{shop}</h3>
                  <Circle icon="pencil" label="Editar tienda" onClick={() => show('shop', { shop })} />
                </div>
                <p>
                  {count(items.length, 'producto', 'productos')} · {cheapest} con el mejor precio entre varias
                  tiendas
                </p>
                <div className="shop-actions">
                  {data.preferred === shop ? (
                    <span className="pill">Tienda actual</span>
                  ) : (
                    <Button className="link" onClick={() => prefer(shop)}>
                      Elegir tienda
                    </Button>
                  )}
                  {items.length ? (
                    <Button className="link" onClick={() => catalog(shop)}>
                      Ver precios
                    </Button>
                  ) : (
                    <Button className="link danger" onClick={() => erase(shop)}>
                      Eliminar
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
export function ShopEditor({ shop }) {
  const [error, setError] = useState('');
  const { close, update } = useBasket();
  function submit(e) {
    e.preventDefault();
    const name = e.currentTarget.elements.shop.value;
    try {
      update((d) => changeShop(d, shop, name));
      close();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <Sheet title={shop ? 'Editar tienda' : 'Nueva tienda'}>
      <form id="update" onSubmit={submit}>
        <label>
          Nombre del supermercado
          <input
            name="shop"
            required
            maxLength={55}
            placeholder="Cadena y localidad"
            defaultValue={shop || ''}
          />
        </label>
        <p className="fieldhint">Para distinguir dos sucursales, incluye el municipio o la calle.</p>
        <p className="error" role="alert">
          {error}
        </p>
        <Button type="submit" className="button primary full">
          Guardar tienda
        </Button>
      </form>
    </Sheet>
  );
}
export function ProductEditor({ itemId }) {
  const [error, setError] = useState('');
  const { data, update, show, confirm } = useBasket();
  const item = lookup(data, itemId);
  function submit(e) {
    e.preventDefault();
    const fields = e.currentTarget.elements;
    try {
      update((d) => renameProduct(d, itemId, fields.name.value, fields.pack.value));
      show('detail', { itemId });
    } catch (err) {
      setError(err.message);
    }
  }
  const remove = () =>
    confirm(
      'Eliminar producto',
      'Se eliminarán ' + item.name + ' y todos sus precios guardados.',
      'Eliminar',
      () =>
        update((d) => {
          d.items = d.items.filter((i) => i.id !== itemId);
        }),
    );
  return (
    <Sheet title="Editar producto">
      <form id="edit" onSubmit={submit}>
        <label>
          Nombre del producto
          <input name="name" required maxLength={90} defaultValue={item.name} />
        </label>
        <label>
          Formato
          <input name="pack" maxLength={30} defaultValue={item.pack} />
        </label>
        <p className="fieldhint">El cambio se aplica a todos los precios guardados de este producto.</p>
        <p className="error" role="alert">
          {error}
        </p>
        <Button className="button primary full" type="submit">
          Guardar cambios
        </Button>
        <Button className="link danger centered" icon="trash-2" onClick={remove}>
          Eliminar producto y precios
        </Button>
      </form>
    </Sheet>
  );
}
