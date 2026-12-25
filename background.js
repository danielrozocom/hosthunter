importScripts('domain-utils.js');

const DASHBOARD_PATH = 'dashboard.html';

// ── Menú contextual ──────────────────────────────────────────────────────────
// Solo una opción: abrir el panel unificado. El bloqueo evita duplicados
// cuando onInstalled, onStartup y el arranque del service worker coinciden.
let menuBuildInFlight = false;

function buildContextMenus() {
  if (menuBuildInFlight) return;
  menuBuildInFlight = true;

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'open-dashboard',
      title: 'Abrir panel HostHunter',
      contexts: ['action']
    }, () => {
      void chrome.runtime.lastError;
      menuBuildInFlight = false;
    });
  });
}

chrome.runtime.onInstalled.addListener(buildContextMenus);
chrome.runtime.onStartup.addListener(buildContextMenus);
buildContextMenus();

// ── Panel unificado ─────────────────────────────────────────────────────────

/**
 * Abre (o reutiliza) una única pestaña con el panel HostHunter,
 * pasando el dominio actual como parámetro.
 */
async function openDashboard(tab) {
  const dashboardBase = chrome.runtime.getURL(DASHBOARD_PATH);
  const target = tab && tab.url && tab.url.startsWith('http') ? tab.url : '';
  const url = `${dashboardBase}?target=${encodeURIComponent(target)}`;

  const allTabs = await chrome.tabs.query({});
  // El panel puede estar en dashboard.html?target=... o en la ruta limpia /<dominio>
  const extensionOrigin = chrome.runtime.getURL('');
  const existing = allTabs.find(t =>
    t.url && t.url.startsWith(extensionOrigin) && t.url !== extensionOrigin
  );

  if (existing) {
    // Si ya estoy en el panel y la solicitud es la misma (o se abrió desde el propio panel),
    // refrescar la solicitud actual en lugar de navegar de nuevo.
    let sameRequest = false;
    try {
      const requestedHost = target ? getRootDomain(new URL(target).hostname) : '';
      const existingUrl = new URL(existing.url);
      const hashHost = existingUrl.hash.startsWith('#/')
        ? decodeURIComponent(existingUrl.hash.slice(2)).toLowerCase()
        : '';
      const targetParam = new URLSearchParams(existingUrl.search).get('target');
      const existingHost = hashHost || (targetParam && targetParam.startsWith('http')
        ? getRootDomain(new URL(targetParam).hostname)
        : '');
      sameRequest = !requestedHost || requestedHost.toLowerCase() === existingHost.toLowerCase();
    } catch (e) {
      sameRequest = !target;
    }

    if (sameRequest) {
      try {
        await chrome.tabs.sendMessage(existing.id, { type: 'HH_REFRESH' });
      } catch (e) {
        // Si el panel no responde (p. ej. recargando), recargar la pestaña como respaldo.
        await chrome.tabs.update(existing.id, { url: existing.url });
      }
      await chrome.tabs.update(existing.id, { active: true });
      await chrome.windows.update(existing.windowId, { focused: true });
      return;
    }

    await chrome.tabs.update(existing.id, { url, active: true });
    await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url, index: tab ? tab.index + 1 : undefined });
  }
}

// ── Listeners de clic ────────────────────────────────────────────────────────

// ── Capturas automáticas de SecurityTrails ───────────────────────────────────
// SecurityTrails bloquea fetch directo con Cloudflare, así que abrimos sus dos
// páginas en pestañas de fondo: el content script lee las tablas y las cerramos.
// tabId -> dominio raíz que se estaba capturando en esa pestaña
const autoTabs = new Map();

chrome.tabs.onRemoved.addListener(tabId => autoTabs.delete(tabId));

function autoCaptureSecurityTrails(root) {
  const encoded = encodeURIComponent(root);
  const urls = [
    `https://securitytrails.com/list/apex_domain/${encoded}`,
    `https://securitytrails.com/domain/${encoded}/history/a`
  ];
  urls.forEach(url => {
    chrome.tabs.create({ url, active: false }, tab => {
      if (tab && tab.id !== undefined) autoTabs.set(tab.id, root);
    });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === 'AUTO_ST' && message.root) {
    autoCaptureSecurityTrails(String(message.root).toLowerCase());
    sendResponse({ ok: true });
    return;
  }

  if (!message || !sender.url || !sender.url.startsWith('https://securitytrails.com/')) return;

  if (message.type === 'SECURITYTRAILS_STATUS') {
    const tabId = sender.tab && sender.tab.id;
    const root = String(message.root || (typeof tabId === 'number' && autoTabs.get(tabId)) || '').toLowerCase();
    if (!root || !['auth', 'blocked', 'empty'].includes(message.status)) return;
    chrome.storage.local.set({ [`hh.st.status.${root}`]: { status: message.status, capturedAt: Date.now() } });
    sendResponse({ ok: true });
    return;
  }

  if (message.type === 'SECURITYTRAILS_SUBDOMAINS' || message.type === 'SECURITYTRAILS_HISTORY') {
    const key = message.type === 'SECURITYTRAILS_SUBDOMAINS'
      ? `hh.st.subdomains.${String(message.root || '').toLowerCase()}`
      : `hh.st.history.${String(message.root || '').toLowerCase()}`;
    // Fusionar con lo ya guardado para no perder datos si la tabla se carga
    // por partes o se cierra la pestaña antes de terminar
    chrome.storage.local.get(key, existing => {
      const prev = existing[key] && Array.isArray(existing[key].items) ? existing[key].items : [];
      const isSubdomains = message.type === 'SECURITYTRAILS_SUBDOMAINS';
      const identity = item => isSubdomains
        ? String(item.host || '').trim().toLowerCase().replace(/^\*\./, '').replace(/\.$/, '')
        : `${(item.ips || []).join(',')}|${item.firstSeen || ''}`;

      const byId = new Map();
      [...prev, ...message.items].forEach(item => byId.set(identity(item), item));
      const merged = [...byId.values()];

      chrome.storage.local.set({ [key]: { items: merged, capturedAt: Date.now() } }, () => {
        // Los datos reales descartan cualquier aviso previo de sesión/sin datos
        chrome.storage.local.remove(`hh.st.status.${String(message.root || '').toLowerCase()}`);
        // Si la pestaña la abrió la extensión, se cierra al terminar la captura
        const tabId = sender.tab && sender.tab.id;
        if (typeof tabId === 'number' && autoTabs.has(tabId)) {
          autoTabs.delete(tabId);
          setTimeout(() => chrome.tabs.remove(tabId), 400);
        }
      });
    });
    sendResponse({ ok: true });
  }
});

// ── Listeners de clic ────────────────────────────────────────────────────────

chrome.action.onClicked.addListener(tab => openDashboard(tab));
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'open-dashboard') openDashboard(tab);
});
