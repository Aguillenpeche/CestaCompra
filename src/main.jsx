import { createRoot } from 'react-dom/client';
import { BasketProvider, useBasket } from './context.jsx';
import { Circle, Icon, Button, Sheet, Notice } from './ui.jsx';
import { ShoppingList, ListMenu } from './List.jsx';
import { Product, Prices } from './Catalog.jsx';
import { ProductEditor, ShopEditor, Shops } from './Shops.jsx';
import { Offer } from './Offer.jsx';
import { Scanner } from './Scan.jsx';
import { Installation } from './Installation.jsx';
import { Help } from './Help.jsx';
import { Settings, ShareList } from './Transfer.jsx';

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
        <nav aria-label="Secciones principales">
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
  const { panel, saved, tab } = useBasket();
  const Page = sections[tab].component;
  const Dialog = panel && dialogs[panel.view];
  return (
    <>
      <Header />
      <main className="wrap" id="app" key={tab}>
        {!saved && (
          <Notice warn>
            El navegador no ha podido leer o guardar los datos. Descarga una copia en Ajustes antes de cerrar.
          </Notice>
        )}
        <Page />
      </main>
      {Dialog && <Dialog key={panel.itemId || panel.view} {...panel} />}
    </>
  );
}
createRoot(document.getElementById('root')).render(
  <BasketProvider>
    <App />
  </BasketProvider>,
);
