import { Picker } from './Picker.jsx';
import { useBasket } from './context.jsx';
import { fold, recent, money, ageText, stale, displayDate, daysAgo, byUnit } from './domain.js';
import { lookup, titleOf, unitText } from './basket.js';
import { Blank, Actions, Circle, Icon, Button, Sheet, Disclosure, Notice } from './ui.jsx';
import { Food } from './Food.jsx';

export function Prices() {
  const { data, filter, setFilter, query, setQuery, resetFilters, show, toggle } = useBasket();
  const search = fold(query);
  const items = data.items
    .filter(
      (it) => fold(titleOf(it)).includes(search) && (!filter || it.prices.some((p) => p.shop === filter)),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return (
    <>
      <section className="section-title page-heading">
        <div>
          <h1>Mis precios</h1>
          <p>El último precio guardado de cada producto por tienda.</p>
        </div>
        <Actions />
      </section>
      <div className="filters">
        <label className="search">
          <Icon name="search" />
          <input
            id="query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar producto"
            placeholder="Buscar producto"
          />
        </label>
        <Picker
          id="shop-filter"
          title="Filtrar por supermercado"
          value={filter}
          onSelect={setFilter}
          options={[
            { value: '', text: 'Todas las tiendas' },
            ...data.shops.map((s) => ({ value: s, text: s })),
          ]}
        />
      </div>
      <section id="results">
        {!items.length ? (
          <Blank
            icon="tags"
            title={data.items.length ? 'Sin resultados' : 'Aún no has anotado precios'}
            message={
              data.items.length
                ? 'Busca otro nombre o cambia la tienda.'
                : 'Escanea una etiqueta o añade a mano el primer precio.'
            }
          >
            {data.items.length > 0 && <Button onClick={resetFilters}>Quitar filtros</Button>}
          </Blank>
        ) : (
          <div className="card catalog">
            {items.map((it) => {
              const all = recent(it),
                p = filter ? all.find((v) => v.shop === filter) : all[0];
              const old = p && stale(p.date);
              return (
                <div key={it.id} className="item">
                  <button className="line" onClick={() => show('detail', { itemId: it.id })}>
                    <Food name={it.name} />
                    <span className="text">
                      <strong>{titleOf(it)}</strong>
                      <small className={old ? 'old' : ''}>
                        {p ? p.shop + ' · ' + ageText(p.date) : 'Pendiente de precio'}
                        {old ? ' · Revisar' : ''}
                      </small>
                    </span>
                    <span className="right">
                      <b>{p ? money(p.cents) : '—'}</b>
                      <small>{unitText(it, p)}</small>
                    </span>
                  </button>
                  <Circle
                    icon={it.onList ? 'check' : 'plus'}
                    label={it.onList ? 'Quitar de la lista' : 'Añadir a la lista'}
                    className={it.onList ? 'round active' : 'round outline'}
                    onClick={() => toggle(it)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
function PriceRow({ item, p, best }) {
  const { show } = useBasket();
  return (
    <div className="price-row">
      <div className="grow">
        <strong>{p.shop}</strong>
        <small className={stale(p.date) ? 'old' : ''}>
          {displayDate(p.date)}
          {daysAgo(p.date) > 1 && ' · ' + ageText(p.date)}
          {p.shared && ' · Compartido'}
          {p.loc && (
            <>
              {' '}
              · <Icon name="map-pin" size={12} />
            </>
          )}
        </small>
      </div>
      {best && <span className="pill">Mejor precio</span>}
      <div className="right">
        <b>{money(p.cents)}</b>
        <small>{unitText(item, p)}</small>
      </div>
      <Circle
        icon="pencil"
        label={'Editar precio de ' + p.shop}
        onClick={() => show('offer', { itemId: item.id, priceId: p.id })}
      />
    </div>
  );
}
export function Product({ itemId }) {
  const { show, data, update, toggle } = useBasket();
  const item = lookup(data, itemId);
  const all = recent(item),
    first = all[0],
    unit = byUnit(item, first);
  const otherPacks = unit
    ? data.items.filter(
        (it) =>
          it.id !== itemId &&
          fold(it.name) === fold(item.name) &&
          byUnit(it, recent(it)[0])?.base === unit.base,
      )
    : [];
  const previous = item.prices.filter((p) => !all.includes(p)).sort((a, b) => b.date.localeCompare(a.date));
  function step(delta) {
    update((d) => {
      lookup(d, itemId).qty = Math.max(1, Math.min(999, item.qty + delta));
    });
  }
  return (
    <Sheet title="Comparar precios">
      <div className="product-intro">
        <Food name={item.name} />
        <div className="grow">
          <h3>{item.name}</h3>
          <small>
            {[item.pack || 'Sin formato', item.ean ? 'EAN ' + item.ean : ''].filter(Boolean).join(' · ')}
          </small>
        </div>
        {item.onList && (
          <div className="stepper">
            <Circle icon="minus" label="Una unidad menos" disabled={item.qty <= 1} onClick={() => step(-1)} />
            <b key={item.qty}>{item.qty}</b>
            <Circle icon="plus" label="Una unidad más" disabled={item.qty >= 999} onClick={() => step(1)} />
          </div>
        )}
      </div>
      {all.length ? (
        all.map((p) => (
          <PriceRow key={p.id} p={p} item={item} best={all.length > 1 && p.cents === first.cents} />
        ))
      ) : (
        <p>Aún no hay precios guardados.</p>
      )}
      {all.length === 1 && <Notice>Añade el precio de otra tienda para comparar.</Notice>}
      {otherPacks.length > 0 && (
        <>
          <h3 className="subtitle">Otros formatos</h3>
          {otherPacks.map((it) => {
            const p = recent(it)[0];
            return (
              <button
                type="button"
                className="price-row full"
                key={it.id}
                onClick={() => show('detail', { itemId: it.id })}
              >
                <span className="text">
                  <strong>{it.pack}</strong>
                  <small>
                    {p.shop} · {money(p.cents)}
                  </small>
                </span>
                <b>{unitText(it, p)}</b>
              </button>
            );
          })}
        </>
      )}
      {previous.length > 0 && (
        <Disclosure label={'Precios anteriores (' + previous.length + ')'}>
          {previous.map((p) => (
            <PriceRow key={p.id} p={p} item={item} />
          ))}
        </Disclosure>
      )}
      <div className="actions block">
        <Button className="button primary" icon="camera" onClick={() => show('scan', { itemId })}>
          Escanear precio
        </Button>
        <Button icon="plus" onClick={() => show('offer', { itemId })}>
          Anotar precio
        </Button>
      </div>
      <div className="actionstrip">
        <Button className="link" icon={item.onList ? 'minus' : 'plus'} onClick={() => toggle(item)}>
          {item.onList ? 'Quitar de la lista' : 'Añadir a la lista'}
        </Button>
        <Button className="link" icon="pencil" onClick={() => show('rename', { itemId })}>
          Editar producto
        </Button>
      </div>
    </Sheet>
  );
}
