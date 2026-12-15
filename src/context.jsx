import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { storageKey, loadBasket, validate } from './storage.js';
import { copiasCesta } from './copiasCesta.js';
import { toggleList } from './basket.js';
import { shoppingText } from './domain.js';

export const Basket = createContext(null);
export const useBasket = () => useContext(Basket);
const key = storageKey(location.href);
function getTab() {
  const tab = location.hash.slice(1);
  return ['tiendas', 'precios'].includes(tab) ? tab : 'lista';
}

export function BasketProvider({ children }) {
  const [{ data, saved }, setBasket] = useState(() => loadBasket(key));
  const [panel, setPanel] = useState(null);
  const [toast, setToast] = useState(null);
  const [tab, setTab] = useState(getTab);
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const timer = useRef(null);
  const nextShop = useRef('');
  const close = useCallback(() => setPanel(null), []);
  const show = useCallback((view, props = {}) => setPanel({ view, ...props }), []);
  const notify = useCallback((text) => {
    clearTimeout(timer.current);
    setToast({ text, visible: true });
    timer.current = setTimeout(() => {
      // Mantener el texto hasta que el aviso haya acabado de desvanecerse.
      setToast({ text, visible: false });
      timer.current = setTimeout(() => setToast(null), 200);
    }, 3100);
  }, []);
  const resetFilters = useCallback(() => {
    setQuery('');
    setFilter('');
  }, []);
  const [copias] = useState(() => copiasCesta(key, (datos) => {
    setBasket({ data: datos, saved: true });
    resetFilters();
  }));
  useEffect(() => copias.iniciar(), [copias]);
  const replace = useCallback((next) => {
    let saved = true;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      void copias.automatica();
    } catch {
      saved = false;
    }
    setBasket({ data: next, saved });
  }, [copias]);
  // Las operaciones se aplican sobre una copia. Si falla la validación se descarta entera.
  const update = useCallback(
    (change) => {
      const draft = structuredClone(data);
      const result = change(draft);
      replace(draft);
      return result;
    },
    [data, replace],
  );
  useEffect(() => {
    function navigate() {
      close();
      const destination = getTab();
      setTab(destination);
      // Los resultados que están saliendo mantienen su búsqueda hasta desaparecer.
      if (destination === 'precios') {
        setQuery('');
        setFilter(nextShop.current);
      }
      nextShop.current = '';
    }
    window.addEventListener('hashchange', navigate);
    return () => {
      window.removeEventListener('hashchange', navigate);
      clearTimeout(timer.current);
    };
  }, [close]);
  useEffect(() => {
    document.title = { lista: 'Mi lista', precios: 'Precios', tiendas: 'Tiendas' }[tab] + ' · Cesta Ahorro';
  }, [tab]);
  useEffect(() => {
    function sync(e) {
      if (e.key !== key || !e.newValue || panel) return;
      try {
        setBasket({ data: validate(JSON.parse(e.newValue)), saved: true });
      } catch {}
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [panel]);
  const catalog = (shop = '') => {
    if (tab === 'precios') {
      setQuery('');
      setFilter(shop);
      close();
      return;
    }
    nextShop.current = shop;
    location.hash = 'precios';
  };
  const confirm = (heading, text, label, run) => show('confirm', { heading, text, label, run });
  const toggle = (it) => {
    update((draft) => toggleList(draft, it.id));
    close();
    notify(it.onList ? 'Fuera de la lista. Precio conservado.' : 'Producto añadido a tu lista');
  };
  const share = async () => {
    close();
    const text = shoppingText(data);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    show('share', { text });
  };
  return (
    <Basket.Provider
      value={{
        data,
        saved,
        copias,
        storageKey: key,
        replace,
        update,
        panel,
        show,
        close,
        notify,
        tab,
        filter,
        setFilter,
        query,
        setQuery,
        resetFilters,
        catalog,
        confirm,
        toggle,
        share,
      }}
    >
      {children}
      <div id="toast" role="status" aria-live="polite" className={toast?.visible ? 'visible' : ''}>
        {toast?.text}
      </div>
    </Basket.Provider>
  );
}
