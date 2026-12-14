import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, listPlan, recent, today } from '../src/domain.js';
import { changeShop, saveOffer, renameProduct, toggleList } from '../src/basket.js';
import { loadBasket, storageKey, otherBasket, sharedPrices, readBackup, validate } from '../src/storage.js';

const offer = {
  name: 'Leche desnatada',
  pack: '1 l',
  price: '0,97',
  shop: 'Mercadona',
  ean: '',
  date: today(),
  add: true,
};
test('Se puede empezar la lista sin precio y completar el precio después', () => {
  const data = empty();
  const result = saveOffer(data, { ...offer, price: '', shop: '' }, { allowPending: true });
  assert.equal(listPlan(data).missing, 1);
  saveOffer(data, offer, { itemId: result.id });
  assert.equal(data.items.length, 1);
  assert.equal(listPlan(data).total, 97);
  const it = data.items[0];
  it.qty = 3;
  it.bought = true;
  toggleList(data, it.id);
  assert.deepEqual([it.qty, it.onList, it.bought, it.prices[0].cents], [1, false, false, 97]);
  toggleList(data, it.id);
  assert.equal(listPlan(data).total, 97);
});
test('Las correcciones conservan la identidad del precio y el historial de otra tienda', () => {
  const data = empty();
  const { id } = saveOffer(data, offer, {});
  saveOffer(data, { ...offer, price: '1.09', shop: 'Lidl' }, { itemId: id });
  const priceId = data.items[0].prices[0].id;
  saveOffer(data, { ...offer, price: '1.25' }, { itemId: id, priceId });
  assert.equal(data.items[0].prices.length, 2);
  assert.equal(recent(data.items[0])[0].shop, 'Lidl');
  assert.equal(recent(data.items[0])[1].id, priceId);
  renameProduct(data, id, 'Leche', '1000 ml');
  assert.equal(listPlan(data).total, 109);
});
test('Un cambio de tienda conserva las coordenadas y los precios, con permisos optativos', () => {
  const data = empty(),
    here = { lat: 40, lon: -3 };
  saveOffer(data, offer, { here });
  assert.equal(data.items[0].prices[0].loc, undefined);
  data.gps = true;
  saveOffer(data, offer, { here });
  changeShop(data, 'Mercadona', 'Mercadona Centro');
  assert.equal(data.preferred, 'Mercadona Centro');
  assert.equal(data.items[0].prices[0].shop, data.preferred);
  assert.deepEqual(data.places, { 'mercadona centro': here });
  assert.deepEqual(validate(data), data);
});
test('Los precios enviados excluyen los productos sin importe y la lista personal', () => {
  const data = empty();
  saveOffer(data, offer, {});
  data.items[0].qty = 3;
  data.items[0].bought = true;
  saveOffer(data, { ...offer, name: 'Arroz', price: '', shop: '' }, { allowPending: true });
  const shared = sharedPrices(data);
  assert.equal(shared.items.length, 1);
  assert.equal(shared.items[0].qty, 1);
  assert.ok(!('bought' in shared.items[0] || 'onList' in shared.items[0]));
  assert.equal(validate(shared).items[0].prices[0].cents, 97);
});
test('Datos inválidos o códigos de otro producto no modifican la cesta', async () => {
  const data = empty();
  saveOffer(data, { ...offer, ean: '8480000180551' }, {});
  const { id } = saveOffer(data, { ...offer, name: 'Arroz', pack: '1 kg' }, {});
  const before = structuredClone(data);
  for (const bad of [
    { price: '1,000' },
    { date: '2024-02-31' },
    { shop: '   ' },
    { ean: '12345678' },
    { ean: '8480000180551' },
  ]) {
    assert.throws(() => saveOffer(data, { ...offer, ...bad }, { itemId: id }));
  }
  assert.throws(() => renameProduct(data, id, 'LECHE DESNATADA', '1000 ml'));
  assert.throws(() => changeShop(data, null, 'Mercadona'));
  await assert.rejects(readBackup(new Blob(['{}'])));
  await assert.rejects(readBackup({ size: 7000001 }));
  assert.deepEqual(data, before);
});
test('La copia de CestaAhorro solo se lee y CestaCompra usa su propio directorio', async (t) => {
  const old = storageKey('https://ejemplo.test/CestaAhorro/#lista');
  const current = storageKey('https://ejemplo.test/CestaCompra/index.html?prueba=1#precios');
  assert.notEqual(old, current);
  const data = empty();
  saveOffer(data, offer, {});
  const source = JSON.stringify(data);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => (k === old ? source : null) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  assert.equal(otherBasket(current).key, old);
  const copy = loadBasket(old).data;
  assert.deepEqual(copy, await readBackup(new Blob([source])));
  copy.items[0].bought = true;
  assert.deepEqual(loadBasket(old).data, data);
  assert.deepEqual(loadBasket(current).data, empty());
  assert.equal(validate({ ...data, version: 1 }).version, 2);
});
