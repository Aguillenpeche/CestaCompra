import { Picker } from './Picker.jsx';
import { useEffect, useRef, useState } from 'react';
import { useBasket } from './context.jsx';
import { cents, clean, distance, fold, money, productKey, today } from './domain.js';
import { lookup, saveOffer, titleOf, unitText } from './basket.js';
import { initialRegion } from './recorte.js';
import { needsReview } from './scanner.js';
import { Button, Icon, Sheet, Disclosure } from './ui.jsx';
import { Preview } from './Scan.jsx';
import { Crop } from './Crop.jsx';
import { Review, NameTools } from './Review.jsx';

const priceText = (value) => (value ? (value / 100).toFixed(2).replace('.', ',') : '');

function useLocation(data, enabled, initial) {
  const [shop, setShop] = useState(initial);
  const [note, setNote] = useState('Buscando tu ubicación…');
  const [here, setHere] = useState(null);
  const edited = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const failed = () => {
      if (active) setNote('Sin ubicación. Puedes guardar igualmente.');
    };
    if (!navigator.geolocation) {
      failed();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active) return;
        const coords = { lat: +pos.coords.latitude.toFixed(5), lon: +pos.coords.longitude.toFixed(5) };
        setHere(coords);
        const near = Object.entries(data.places)
          .map(([k, v]) => ({ shop: data.shops.find((s) => fold(s) === k), d: distance(coords, v) }))
          .filter((x) => x.shop && x.d < 400)
          .sort((a, b) => a.d - b.d)[0];
        if (near && !edited.current) setShop(near.shop);
        setNote(
          near
            ? 'Estás en ' + near.shop + ' (a ' + Math.round(near.d) + ' m)'
            : 'Se guardará la ubicación con el precio',
        );
      },
      failed,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
    return () => {
      active = false;
    };
  }, [enabled, data]);
  return {
    here,
    note,
    shop,
    choose: (value) => {
      edited.current = true;
      setShop(value);
    },
  };
}
export function Offer({ itemId, priceId, read, photo }) {
  const { data, tab, show, confirm, catalog, notify, update, close } = useBasket();
  const item = lookup(data, itemId) || (read?.ean ? data.items.find((it) => it.ean === read.ean) : undefined);
  const price = item?.prices.find((p) => p.id === priceId);
  const pending = !read && !item;
  const perUnitMismatch =
    item && read?.perUnit && productKey(item.name, item.pack) !== productKey(item.name, read.pack);
  const [amount, setAmount] = useState(() =>
    priceText(price?.cents ?? (perUnitMismatch ? null : read?.price)),
  );
  const [picked, setPicked] = useState('');
  const selected = item || lookup(data, picked);
  const [name, setName] = useState(read?.name || '');
  const [pack, setPack] = useState(read?.pack || '');
  const [ean, setEan] = useState(read?.ean || '');
  const [date, setDate] = useState(price?.date || today());
  const [add, setAdd] = useState(!item || item.onList);
  const [error, setError] = useState('');
  const [brand, setBrand] = useState(read?.brand || '');
  const [choices, setChoices] = useState(() => [...new Set((read?.choices || []).map((c) => c.name))]);
  const [cropping, setCropping] = useState(false);
  const [area, setArea] = useState(() => (photo ? initialRegion(photo, read?.choices?.[0]?.box) : null));
  const [feedback, setFeedback] = useState(() => {
    if (!read || read.error || !needsReview(read)) return '';
    return !read.name && read.brand
      ? 'Solo se reconoce la marca ' + read.brand + '. Señala el nombre en la foto o escríbelo.'
      : 'Comprueba el nombre. Puedes señalarlo en la foto o escribirlo.';
  });
  const locate = data.gps && !price;
  const { here, note, shop, choose } = useLocation(data, locate, price?.shop || data.preferred);
  const product = selected?.name ?? name,
    format = selected?.pack ?? pack,
    code = selected?.ean || ean;
  const value = cents(amount);
  const unit = unitText({ pack: format }, value ? { cents: value } : null);
  const heading = price
    ? 'Editar precio'
    : read
      ? 'Revisar etiqueta'
      : item
        ? 'Anotar otro precio'
        : 'Añadir producto';
  function chooseName(next, extra = []) {
    setChoices((prior) => [...new Set([clean(name), ...extra, ...prior].filter(Boolean))]);
    setName(next);
    setFeedback('Nombre elegido · ' + next);
  }
  function finish(data) {
    setCropping(false);
    if (data) {
      if (!brand) setBrand(data.brand);
      chooseName(
        data.name,
        data.choices.map((c) => c.name),
      );
    }
    requestAnimationFrame(() => {
      const button = document.getElementById('mark-name');
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'center' });
    });
  }
  function submit(e) {
    e.preventDefault();
    let result;
    try {
      result = update((d) =>
        saveOffer(
          d,
          { name: product, pack: format, ean: code, price: amount, shop, date, add },
          { itemId: selected?.id, priceId, allowPending: pending, here },
        ),
      );
    } catch (err) {
      setError(err.message);
      return;
    }
    if (price) {
      show('detail', { itemId: result.id });
      return;
    }
    close();
    if (!result.onList && tab === 'lista') catalog();
    notify(result.message);
  }
  function remove() {
    confirm(
      'Eliminar precio',
      'El precio anterior de esa tienda, si existe, volverá a usarse en la comparación.',
      'Eliminar',
      () =>
        update((d) => {
          const target = lookup(d, item.id);
          target.prices = target.prices.filter((p) => p.id !== priceId);
        }),
    );
  }
  if (cropping) return <Crop {...{ photo, area, setArea, finish }} />;
  return (
    <Sheet title={heading}>
      {photo && <Preview photo={photo} />}
      <Review read={read} item={item} />
      <form id="offer" onSubmit={submit}>
        {!item && data.items.length > 0 && (
          <label>
            Producto guardado
            <Picker
              id="choose"
              title="Producto guardado"
              value={picked}
              onSelect={setPicked}
              options={[
                { value: '', text: 'Nuevo o detectado en la etiqueta' },
                ...data.items.map((it) => ({ value: it.id, text: titleOf(it) })),
              ]}
            />
          </label>
        )}
        <label>
          Producto
          <input
            name="name"
            type="text"
            autoComplete="off"
            maxLength={90}
            required
            placeholder="Nombre del producto"
            readOnly={!!selected}
            value={product}
            onChange={(e) => {
              setName(e.target.value);
              setFeedback('');
            }}
          />
        </label>
        {photo && !selected && (
          <NameTools
            name={name}
            brand={brand}
            choices={choices}
            feedback={feedback}
            choose={chooseName}
            crop={() => setCropping(true)}
          />
        )}
        <label className="ean">
          Código de barras (opcional)
          <input
            name="ean"
            inputMode="numeric"
            autoComplete="off"
            maxLength={13}
            pattern="[0-9]{8}|[0-9]{12,13}"
            placeholder="8, 12 o 13 cifras"
            readOnly={!!selected?.ean}
            value={code}
            onChange={(e) => setEan(e.target.value)}
          />
        </label>
        <div className="pair">
          <label>
            Formato
            <input
              name="pack"
              autoComplete="off"
              maxLength={30}
              placeholder="Cantidad y unidad"
              value={format}
              readOnly={!!selected}
              onChange={(e) => setPack(e.target.value)}
            />
          </label>
          <label>
            Precio del envase (€)
            <input
              name="price"
              inputMode="decimal"
              maxLength={10}
              placeholder="0,00"
              required={!pending}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
        </div>
        {(read?.prices?.length > 1 || read?.promo) && (
          <div className="choices">
            {read.prices.map((p) => (
              <Button key={p} className="button choice" onClick={() => setAmount(priceText(p))}>
                {money(p)}
              </Button>
            ))}
          </div>
        )}
        <p className="fieldhint" id="cost-unit">
          {unit && 'Precio por unidad de medida · ' + unit}
        </p>
        <label>
          Supermercado
          <input
            name="shop"
            type="text"
            autoComplete="off"
            maxLength={55}
            list="stores"
            value={shop}
            placeholder="Nombre de la tienda"
            required={!pending}
            onChange={(e) => choose(e.target.value)}
          />
        </label>
        <datalist id="stores">
          {data.shops.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {data.shops.length > 0 && (
          <div className="choices">
            {data.shops.slice(0, 6).map((s) => (
              <Button className="button choice" key={s} onClick={() => choose(s)}>
                {s}
              </Button>
            ))}
          </div>
        )}
        {locate && (
          <p className="fieldhint" id="gps-state">
            <Icon name={here ? 'map-pin' : 'locate'} size={15} />
            {note}
          </p>
        )}
        <label>
          Fecha del precio
          <input
            name="date"
            type="date"
            required
            value={date}
            max={today()}
            min="1990-01-01"
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {pending && <p className="fieldhint">Si aún no sabes el precio, deja ese campo en blanco.</p>}
        {read?.text && (
          <Disclosure label="Texto leído">
            <pre>{read.text}</pre>
          </Disclosure>
        )}
        {!price && (
          <label className="inline">
            <input name="add" type="checkbox" checked={add} onChange={(e) => setAdd(e.target.checked)} />{' '}
            Incluir en mi lista de la compra
          </label>
        )}
        <p role="alert" className="error">
          {error}
        </p>
        <Button className="button primary full" type="submit" icon="check">
          {price ? 'Guardar cambios' : item ? 'Guardar precio' : 'Guardar producto'}
        </Button>
        {price ? (
          <Button icon="trash-2" className="link centered danger" onClick={remove}>
            Eliminar este precio
          </Button>
        ) : read ? (
          <Button icon="camera" className="link centered" onClick={() => show('scan', { itemId: item?.id })}>
            Repetir foto
          </Button>
        ) : null}
      </form>
    </Sheet>
  );
}
