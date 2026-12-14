import { empty, fold, id, today, validEan } from './domain.js';

export function validate(raw) {
  const check = (cond) => {
    if (!cond) throw Error('Copia no válida');
  };
  const text = (s, n) => typeof s === 'string' && s.length <= n;
  const coord = (c) =>
    c &&
    typeof c === 'object' &&
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lon) &&
    Math.abs(c.lat) <= 90 &&
    Math.abs(c.lon) <= 180
      ? { lat: c.lat, lon: c.lon }
      : null;
  const ids = new Set();
  function validKey(k) {
    // Las copias compartidas pueden repetir identificadores: se renuevan.
    if (typeof k !== 'string' || !/^[a-f\d-]{36}$/i.test(k) || ids.has(k)) k = id();
    ids.add(k);
    return k;
  }
  check(
    (raw.version === 1 || raw.version === 2) &&
      Array.isArray(raw.shops) &&
      raw.shops.length <= 5000 &&
      Array.isArray(raw.items) &&
      raw.items.length <= 10000,
  );
  const shops = raw.shops.map((s) => {
    check(text(s, 55) && fold(s));
    return s;
  });
  check(shops.length === new Set(shops.map(fold)).size);
  const items = raw.items.map((it) => {
    check(
      text(it.name, 90) &&
        fold(it.name) &&
        text(it.pack, 30) &&
        Number.isSafeInteger(it.qty) &&
        it.qty > 0 &&
        it.qty <= 999 &&
        Array.isArray(it.prices),
    );
    const prices = it.prices.map((p) => {
      check(
        shops.includes(p.shop) &&
          Number.isSafeInteger(p.cents) &&
          p.cents > 0 &&
          p.cents < 10000000 &&
          typeof p.date === 'string' &&
          /^\d{4}-\d\d-\d\d$/.test(p.date) &&
          p.date <= today() &&
          today(new Date(p.date + 'T12:00:00')) === p.date,
      );
      const entry = { id: validKey(p.id), shop: p.shop, cents: p.cents, date: p.date };
      const loc = coord(p.loc);
      if (loc) entry.loc = loc;
      if (p.shared) entry.shared = true;
      return entry;
    });
    return {
      name: it.name,
      pack: it.pack,
      ean: typeof it.ean === 'string' && validEan(it.ean) ? it.ean : '',
      qty: it.qty,
      onList: !!it.onList,
      bought: !!it.bought,
      id: validKey(it.id),
      prices,
    };
  });
  const places = {};
  for (const [k, v] of Object.entries(raw.places || {})) {
    const loc = coord(v);
    if (loc && shops.some((s) => fold(s) === k)) places[k] = loc;
  }
  return {
    version: 2,
    items,
    shops,
    preferred: shops.includes(raw.preferred) ? raw.preferred : '',
    maxShops: [0, 1, 2].includes(raw.maxShops) ? raw.maxShops : 2,
    gps: !!raw.gps,
    places,
  };
}

// Cada instalación escribe exclusivamente en su propio directorio.
export const storageKey = (url) => 'cesta-ahorro-1:' + new URL('./', url).pathname;
export function loadBasket(key) {
  try {
    const raw = localStorage.getItem(key);
    return { data: raw === null ? empty() : validate(JSON.parse(raw)), saved: true };
  } catch {
    return { data: empty(), saved: false };
  }
}
export function otherBasket(key) {
  try {
    const original = 'cesta-ahorro-1:/CestaAhorro/';
    if (key !== original && localStorage.getItem(original)) {
      const { data, saved } = loadBasket(original);
      if (saved && (data.items.length || data.shops.length)) return { key: original, name: 'Cesta Ahorro' };
    }
    const clara = Object.keys(localStorage).find((k) => k.startsWith('cesta-clara-1:'));
    if (clara) return { key: clara, name: 'Cesta Clara' };
  } catch {}
  return null;
}
export async function readBackup(file) {
  if (file.size > 7000000) throw Error('Copia demasiado grande');
  return validate(JSON.parse(await file.text()));
}
export function sharedPrices(state) {
  return {
    version: 2,
    shops: state.shops,
    places: state.places,
    items: state.items
      .filter((it) => it.prices.length)
      .map(({ name, pack, ean, prices }) => ({ name, pack, ean, qty: 1, prices })),
  };
}
