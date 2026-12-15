// La nueva versión ya está completa en el dispositivo cuando se ofrece el cambio.
function consultar(servicio, datos) {
  return new Promise((resolve) => {
    const canal = new MessageChannel();
    const terminar = (valor) => {
      clearTimeout(limite);
      canal.port1.close();
      resolve(valor);
    };
    const limite = setTimeout(() => terminar(null), 6000);
    canal.port1.onmessage = (e) => terminar(e.data);
    try {
      servicio.postMessage(datos, [canal.port2]);
    } catch {
      terminar(null);
    }
  });
}

function aviso(nombre, instalar) {
  const panel = document.createElement('dialog');
  panel.id = 'actualizar-app';
  panel.setAttribute('aria-labelledby', 'actualizar-titulo');
  panel.setAttribute('aria-describedby', 'actualizar-texto');
  panel.innerHTML = `
    <style>
      #actualizar-app[open] {
        display:block;position:fixed;inset:0;margin:auto;box-sizing:border-box;
        width:min(340px,calc(100% - 36px));height:fit-content;max-height:calc(100dvh - 40px);
        padding:24px 20px 20px;overflow:auto;text-align:center;font-family:inherit;
        border:0;border-radius:24px;box-shadow:0 12px 48px #07172933;
        background:var(--paper,var(--bg,#fff));color:var(--ink,var(--text,#13243a));
        animation:none;
      }
      #actualizar-app::backdrop {background:var(--sombra-aviso,rgba(8,21,39,.48))}
      #actualizar-app strong {display:block;font-size:20px;line-height:1.28;font-weight:750;outline:0}
      #actualizar-app p {font:inherit;font-size:15px;line-height:1.55;text-align:center;
        color:var(--soft,var(--sub,inherit));margin:10px 0 20px;letter-spacing:normal;text-wrap:balance}
      #actualizar-app button {display:block;width:100%;margin:0;padding:12px 8px;min-height:48px;text-align:center;box-sizing:border-box;
        border:0;border-radius:14px;cursor:pointer;font:inherit;font-weight:700;font-size:16px;
        color:inherit;background:transparent;line-height:1.4;touch-action:manipulation}
      #actualizar-app button:first-of-type {
        color:var(--on-action,var(--frente,var(--sobre-oro,#fff)));
        background:var(--green,var(--action,var(--dorado,var(--gold,#805719))));
        margin-bottom:10px}
      #actualizar-app button:last-of-type {border:1px solid var(--line,#ddd)}
      #actualizar-app button:active {opacity:.76}
      @media(prefers-reduced-motion:no-preference) {
        #actualizar-app[open] {animation:mostrar-aviso-app .22s ease-out}
        @keyframes mostrar-aviso-app {from {opacity:0;transform:translateY(8px) scale(.98)}}
      }
    </style>
    <strong id="actualizar-titulo" tabindex="-1" autofocus>Actualización disponible</strong>
    <p id="actualizar-texto" role="status"></p>
    <button type="button">Actualizar ahora</button>
    <button type="button">Más tarde</button>`;
  const texto = panel.querySelector('p');
  texto.textContent = nombre + ' tiene una nueva versión. ¿Quieres instalarla ahora?';
  const [ahora, despues] = panel.querySelectorAll('button');
  let aplicando = false;
  despues.onclick = () => panel.close();
  panel.oncancel = (e) => { if (aplicando) e.preventDefault(); };
  panel.onclose = () => panel.remove();
  ahora.onclick = async () => {
    if (aplicando) return;
    aplicando = true;
    ahora.disabled = despues.disabled = true;
    ahora.textContent = 'Actualizando…';
    if (await instalar()) {
      window.location.reload();
    } else {
      texto.textContent = 'No se ha podido actualizar. Puedes seguir usando la versión actual.';
      ahora.style.display = 'none';
      despues.textContent = 'Continuar';
      despues.disabled = aplicando = false;
      despues.focus();
    }
  };
  document.body.append(panel);
  panel.showModal();
}

// Una sola pregunta por apertura. Al volver del segundo plano se comprueba de nuevo.
// Esperamos a la siguiente apertura si se está escribiendo o hay otra ventana abierta.
export function vigilarActualizaciones(registro, nombre) {
  if (!registro) return () => {};
  const servicio = navigator.serviceWorker;
  let ofrecida = false;
  let enUso = false;
  let editando;
  const actividad = (e) => {
    enUso = true;
    if (e.type === 'input') editando = e.target;
  };
  const ocupada = () => document.hidden || ofrecida || enUso || editando?.isConnected ||
    document.activeElement?.matches('input, textarea, [contenteditable=true]') ||
    document.querySelector('dialog[open], #ajustes, [role=dialog]:not([hidden])') ||
    document.querySelector('#query')?.value || window.speechSynthesis?.speaking;
  async function comprobar() {
    const actual = registro.active;
    if (!actual || ocupada()) return;
    const pendiente = await consultar(actual, { tipo: 'consultar-version' });
    if (!pendiente?.version || registro.active !== actual || ocupada()) return;
    ofrecida = true;
    aviso(nombre, async () => {
      const r = await consultar(registro.active, { tipo: 'instalar-version', version: pendiente.version });
      return r?.ok === true;
    });
  }
  function buscar() {
    if (document.hidden) return;
    void comprobar();
    if (navigator.onLine && !registro.installing) registro.update().catch(() => {});
  }
  function volver() {
    if (document.hidden) return;
    ofrecida = !!document.getElementById('actualizar-app');
    enUso = false;
    buscar();
  }
  document.addEventListener('visibilitychange', volver);
  window.addEventListener('online', buscar);
  servicio.addEventListener('controllerchange', comprobar);
  for (const tipo of ['pointerdown', 'keydown', 'input']) window.addEventListener(tipo, actividad, true);
  buscar();
  return () => {
    ofrecida = true;
    document.removeEventListener('visibilitychange', volver);
    window.removeEventListener('online', buscar);
    servicio.removeEventListener('controllerchange', comprobar);
    for (const tipo of ['pointerdown', 'keydown', 'input']) window.removeEventListener(tipo, actividad, true);
  };
}
