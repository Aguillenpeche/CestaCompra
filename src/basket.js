import {
  cents,
  clean,
  fold,
  id,
  productKey,
  recent,
  record,
  today,
  validEan,
  byUnit,
  money,
} from './domain.js';

export const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
export const titleOf = (it) => it.name + (it.pack ? ' · ' + it.pack : '');
export const lookup = (data, key) => data.items.find((x) => x.id === key);
export function unitText(it, price) {
  const u = byUnit(it, price);
  return u ? money(Math.round(u.cost)) + '/' + u.base : '';
}
export function takeOff(item) {
  item.onList = false;
  item.bought = false;
  item.qty = 1;
}
export function toggleList(data, key) {
  const item = lookup(data, key);
  if (item.onList) takeOff(item);
  else item.onList = true;
}
export function changeShop(data, prior, raw) {
  const name = clean(raw);
  if (!fold(name) || data.shops.some((s) => s !== prior && fold(s) === fold(name)))
    throw Error('Escribe un nombre nuevo para esta tienda.');
  if (prior) {
    for (const it of data.items) for (const p of it.prices) if (p.shop === prior) p.shop = name;
    data.shops[data.shops.indexOf(prior)] = name;
    if (data.preferred === prior) data.preferred = name;
    if (fold(prior) !== fold(name) && Object.hasOwn(data.places, fold(prior))) {
      data.places[fold(name)] = data.places[fold(prior)];
      delete data.places[fold(prior)];
    }
  } else {
    data.shops.push(name);
    data.preferred = name;
  }
}
export function renameProduct(data, key, name, pack) {
  name = clean(name);
  pack = clean(pack);
  if (
    !fold(name) ||
    data.items.some((it) => it.id !== key && productKey(it.name, it.pack) === productKey(name, pack))
  )
    throw Error('Comprueba que el nombre sea válido y que el producto no esté repetido.');
  Object.assign(lookup(data, key), { name, pack });
}
export function saveOffer(data, fields, { itemId, priceId, allowPending, here }) {
  const item = lookup(data, itemId);
  const price = item?.prices.find((p) => p.id === priceId);
  const name = clean(fields.name),
    pack = clean(fields.pack),
    ean = fields.ean.trim();
  const amount = fields.price.trim(),
    shopName = clean(fields.shop),
    date = fields.date;
  if (ean && !validEan(ean)) throw Error('El código de barras no es válido. Revísalo o déjalo en blanco.');
  if (!fold(name)) throw Error('Escribe el nombre del producto.');
  if ((!amount && !allowPending) || (amount && !cents(amount)))
    throw Error('Introduce un precio válido con dos decimales como máximo.');
  if (amount && !fold(shopName)) throw Error('Indica en qué supermercado has visto ese precio.');
  if (!date || date < '1990-01-01' || date > today() || today(new Date(date + 'T12:00:00')) !== date)
    throw Error('Revisa la fecha del precio.');
  if (!price && !fields.add && !amount) throw Error('Incluye el producto en la lista o anota un precio.');
  const owner = ean && data.items.find((x) => x.ean === ean);
  if (owner && item && owner !== item) throw Error('Ese código ya pertenece a ' + owner.name + '.');
  let target = item || owner || data.items.find((x) => productKey(x.name, x.pack) === productKey(name, pack));
  if (!target) {
    target = { id: id(), name, pack, ean, onList: false, qty: 1, bought: false, prices: [] };
    data.items.unshift(target);
  }
  if (ean && !target.ean) target.ean = ean;
  if (!price && fields.add) target.onList = true;
  const previousBest = recent(target)[0];
  if (amount) {
    const shop = data.shops.find((s) => fold(s) === fold(shopName)) || shopName;
    if (!data.shops.includes(shop)) data.shops.push(shop);
    if (!price) data.preferred = shop;
    const entry = { id: price?.id || id(), shop, date, cents: cents(amount) };
    if (price?.loc) entry.loc = price.loc;
    if (here && data.gps && !price) {
      entry.loc = here;
      if (!Object.hasOwn(data.places, fold(shop))) data.places[fold(shop)] = here;
    }
    record(target, entry);
  }
  const best = recent(target)[0];
  return {
    id: target.id,
    onList: target.onList,
    message:
      best && previousBest
        ? 'Mejor precio en ' + best.shop + ' · ' + money(best.cents)
        : target.onList
          ? 'Producto guardado en tu lista'
          : 'Precio guardado',
  };
}
