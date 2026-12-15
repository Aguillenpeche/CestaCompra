import './borde-ios.js';
import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BasketProvider, useBasket } from './context.jsx';
import { Circle, Icon, Button, Sheet, Notice } from './ui.jsx';
import { ShoppingList, ListMenu } from './List.jsx';
import { Pages } from './Pages.jsx';
import { Modal } from './Modal.jsx';
import { Product, Prices } from './Catalog.jsx';
import { ProductEditor, ShopEditor, Shops } from './Shops.jsx';
import { Offer } from './Offer.jsx';
import { Scanner } from './Scan.jsx';
import { Installation } from './Installation.jsx';
import { Help } from './Help.jsx';
import { Settings, ShareList, Backups } from './Transfer.jsx';

const sections = {
  lista: { text: 'Mi lista', icon: 'list-checks', component: ShoppingList },
  precios: { text: 'Precios', icon: 'tags', component: Prices },
  tiendas: { text: 'Tiendas', icon: 'store', component: Shops },
};
const dialogs = {
  menu: ListMenu,
  detail: Product,
  shop: ShopEditor,
  rename: ProductEditor,
  scan: Scanner,
  offer: Offer,
  settings: Settings,
  backups: Backups,
  share: ShareList,
  installation: Installation,
  help: () => (
    <Sheet title="Cómo funciona">
      <Help />
    </Sheet>
  ),
  warning: ({ heading, text }) => (
    <Sheet title={heading}>
      <Notice warn>{text}</Notice>
    </Sheet>
  ),
  confirm: Confirmation,
};
function Confirmation({ heading, text, label, run }) {
  const { close } = useBasket();
  return (
    <Sheet title={heading}>
      <p className="lead">{text}</p>
      <div className="actions">
        <Button onClick={close}>Cancelar</Button>
        <Button
          id="do-confirm"
          className="button caution"
          onClick={() => {
            close();
            run();
          }}
        >
          {label}
        </Button>
      </div>
    </Sheet>
  );
}
function Header() {
  const { tab, show } = useBasket();
  return (
    <header className="site">
      <div className="wrap top">
        <a className="brand" href="#lista" aria-label="Cesta Ahorro, mi lista">
          <img width="40" height="40" alt="" src="./marca.svg" />
          <span>
            Cesta<span>Ahorro</span>
          </span>
        </a>
        <nav aria-label="Secciones principales" style={{ '--selected': Object.keys(sections).indexOf(tab) }}>
          {Object.entries(sections).map(([id, { icon, text }]) => (
            <a key={id} href={'#' + id} data-tab={id} aria-current={tab === id ? 'page' : undefined}>
              <Icon name={icon} />
              {text}
            </a>
          ))}
        </nav>
        <div className="tools">
          <Circle icon="circle-help" label="Cómo funciona" onClick={() => show('help')} />
          <Circle icon="settings" label="Ajustes y datos" onClick={() => show('settings')} />
        </div>
      </div>
    </header>
  );
}
function App() {
  useLayoutEffect(() => {
    // Al sustituir el logotipo, la barra del sistema pasa al tono de la lista.
    const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
    if (paper) document.querySelector('meta[name="theme-color"]').content = paper;
  }, []);
  return (
    <>
      <Header />
      <Pages sections={sections} />
      <Modal dialogs={dialogs} />
    </>
  );
}
createRoot(document.getElementById('root')).render(
  <BasketProvider>
    <App />
  </BasketProvider>,
);
