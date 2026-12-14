import { useMemo } from 'react';
import { useBasket } from './context.jsx';
import { listPlan, money, stale, ageText } from './domain.js';
import { count, unitText, takeOff, lookup } from './basket.js';
import { isInstalled } from './pwa.js';
import { Actions, Icon, Button, Circle, Blank, Sheet } from './ui.jsx';
import { Food, Market } from './Food.jsx';
import { ImportPrevious } from './Transfer.jsx';

export function ShoppingList() {
  const { data, show, catalog } = useBasket();
  const plan = useMemo(() => listPlan(data), [data]);
  return (
    <>
      <section className="banner">
        <div>
          <h1>Mi lista de la compra</h1>
          <p>Escanea etiquetas y compara los precios que guardes de cada supermercado.</p>
        </div>
        <img alt="" className="basket" src="./basket.svg" width="430" height="280" />
        <Actions />
      </section>
      {plan.count ? (
        <Plan plan={plan} />
      ) : (
        <Blank
          title="Tu lista está vacía"
          message={
            data.items.length
              ? 'Recupera productos guardados en Precios o añade uno nuevo.'
              : 'Los productos que añadas se agruparán por supermercado.'
          }
        >
          {data.items.length ? (
            <Button icon="tags" onClick={() => catalog()}>
              Ver mis precios
            </Button>
          ) : (
            <ImportPrevious />
          )}
        </Blank>
      )}
      <div className="installrow">
        <Button className="link" icon="smartphone" onClick={() => show('installation')}>
          {isInstalled() ? 'Uso sin conexión' : 'Instalar en el móvil'}
        </Button>
      </div>
    </>
  );
}
function Plan({ plan }) {
  const { data, show, catalog, share, update } = useBasket();
  const clear = useClear();
  const saving = plan.cheapestSingle?.cost - plan.total;
  const summary = plan.elsewhere
    ? count(plan.elsewhere, 'producto solo está', 'productos solo están') + ' en otras tiendas'
    : plan.missing
      ? count(plan.missing, 'producto sin precio', 'productos sin precio')
      : plan.cheapestSingle && data.shops.length > 1
        ? 'Mejor precio registrado por producto'
        : 'Según los precios que has guardado';
  return (
    <>
      <div className="section-title">
        <div className="title-group">
          <h2>Por supermercado</h2>
          <span className="pill">{count(plan.count, 'producto', 'productos')}</span>
        </div>
        <Circle label="Opciones de la lista" icon="ellipsis-vertical" onClick={() => show('menu')} />
      </div>
      {plan.shopCount > 1 && (
        <div className="limits" role="group" aria-label="Número máximo de tiendas">
          <span>Máximo</span>
          {[
            [1, '1 tienda'],
            [2, '2 tiendas'],
            [0, 'Todas'],
          ].map(([n, label]) => (
            <Button
              key={n}
              className={data.maxShops === n ? 'chip on' : 'chip'}
              aria-pressed={data.maxShops === n}
              onClick={() =>
                update((d) => {
                  d.maxShops = n;
                })
              }
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      <div className="summary">
        <div className="sleft">
          <span className="total-label">{plan.missing ? 'Subtotal' : 'Total estimado'}</span>
          <b className="total" key={plan.total}>
            {money(plan.total)}
          </b>
        </div>
        {saving > 0 ? (
          <span className="saving">
            <Icon name="trending-down" size={19} />
            <span>
              <b>Ahorras {money(saving)}</b> frente a comprarlo todo en {plan.cheapestSingle.shop}
            </span>
          </span>
        ) : (
          <span className="muted">{summary}</span>
        )}
        <Circle label="Compartir lista" className="round outline" icon="share-2" onClick={share} />
      </div>
      {plan.limit > 0 && (
        <p className="fieldhint tradeoff">
          <Icon name={plan.extra || plan.elsewhere ? 'route' : 'check'} size={17} />
          {plan.extra > 0
            ? 'Yendo a todas las tiendas ahorrarías ' +
              money(plan.extra) +
              ' más' +
              (plan.elsewhere
                ? ' y tendrías ' + count(plan.elsewhere, 'producto', 'productos') + ' que aquí no hay'
                : '') +
              '.'
            : plan.elsewhere
              ? count(plan.elsewhere, 'producto solo tiene', 'productos solo tienen') +
                ' precio en otras tiendas.'
              : 'Con ' +
                (plan.limit === 1 ? 'una tienda' : 'dos tiendas') +
                ' pagas lo mismo que recorriéndolas todas.'}
        </p>
      )}
      <section className={'stores grid-' + Math.min(3, plan.groups.length)}>
        {plan.groups.map((g) => (
          <Group key={g.shop} group={g} />
        ))}
      </section>
      <div className="footnote">
        <span>
          <Icon name="check-check" size={19} /> {plan.bought} de {plan.count} en la cesta
        </span>
        {plan.bought ? (
          <Button className="link" onClick={() => clear(true)}>
            Quitar comprados
          </Button>
        ) : (
          <Button className="link" onClick={() => catalog()}>
            Ver todos los precios
          </Button>
        )}
      </div>
    </>
  );
}
function Group({ group }) {
  const { data } = useBasket();
  const { shop, total, lines } = group;
  return (
    <article className="card storecard">
      <div className="storehead">
        <Market shop={shop} index={data.shops.indexOf(shop)} />
        <h3>{shop || (lines.some((l) => l.outside) ? 'En otras tiendas' : 'Sin precio')}</h3>
        <b>{shop ? money(total) : '—'}</b>
      </div>
      {lines.map((line) => (
        <ProductLine key={line.it.id} {...line} />
      ))}
    </article>
  );
}
function ProductLine({ it, price, alternatives, outside }) {
  const { show, update } = useBasket();
  const old = price && stale(price.date);
  const caption = [
    it.qty > 1 ? it.qty + ' × ' + (price ? money(price.cents) : 'ud') : '',
    it.pack,
    unitText(it, price),
    outside ? 'Más barato en ' + outside.shop + ' · ' + money(outside.cents) : '',
    old ? 'Precio de ' + ageText(price.date) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className={it.bought ? 'item bought' : 'item'}>
      <button
        className="tick"
        role="checkbox"
        aria-label={'En la cesta, ' + it.name}
        aria-checked={it.bought}
        onClick={() =>
          update((d) => {
            lookup(d, it.id).bought = !it.bought;
          })
        }
      >
        <span>
          <Icon name="check" size={15} />
        </span>
      </button>
      <button className="line" onClick={() => show('detail', { itemId: it.id })}>
        <Food name={it.name} />
        <span className="text">
          <strong>{it.name}</strong>
          <small className={old ? 'old' : ''}>
            {caption || (!price ? 'Anotar precio' : count(alternatives, 'tienda', 'tiendas'))}
          </small>
        </span>
        <b>{price ? money(price.cents * it.qty) : <Icon name="plus" size={18} />}</b>
      </button>
    </div>
  );
}
function useClear() {
  const { confirm, update } = useBasket();
  return (bought) => {
    const label = bought ? 'Quitar comprados' : 'Vaciar lista';
    confirm(label, 'Se conservarán todos los productos y sus precios en la sección Precios.', label, () =>
      update((d) => {
        d.items.filter((it) => it.onList && (!bought || it.bought)).forEach(takeOff);
      }),
    );
  };
}
export function ListMenu() {
  const { share, data, update, close } = useBasket();
  const clear = useClear();
  return (
    <Sheet title="Opciones de la lista">
      <div className="stack">
        <Button icon="share-2" onClick={share}>
          Compartir lista
        </Button>
        {data.items.some((it) => it.onList && it.bought) && (
          <>
            <Button
              icon="rotate-ccw"
              onClick={() => {
                update((d) =>
                  d.items.forEach((it) => {
                    it.bought = false;
                  }),
                );
                close();
              }}
            >
              Desmarcar todo
            </Button>
            <Button icon="check-check" onClick={() => clear(true)}>
              Quitar comprados
            </Button>
          </>
        )}
        <Button icon="trash-2" className="button light danger" onClick={() => clear(false)}>
          Vaciar lista
        </Button>
      </div>
    </Sheet>
  );
}
