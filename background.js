importScripts('domain-utils.js');

const tools = {
  whois: {
    id: "open-whois",
    title: "Consultar Whois",
    getUrl: (domain) => `https://www.whois.com/whois/${domain}`,
    match: "*://www.whois.com/whois/*",
    urlPrefix: "https://www.whois.com/whois/"
  },
  dondominio: {
    id: "open-dondominio",
    title: "Consultar Whois (DonDominio)",
    getUrl: () => `https://www.dondominio.com/es/whois/`,
    match: "*://www.dondominio.com/*",
    urlPrefix: "https://www.dondominio.com/es/whois/"
  },
  hosting: {
    id: "open-hosting",
    title: "Consultar Hosting",
    getUrl: (domain) => `https://hosting-checker.net/websites/${domain}`,
    match: "*://hosting-checker.net/websites/*",
    urlPrefix: "https://hosting-checker.net/websites/"
  },
  subdomains: {
    id: "open-subdomains",
    title: "Consultar Subdominios (Digger)",
    getUrl: (domain) => `https://digger.tools/lookup/${domain}/subdomains`,
    match: "*://digger.tools/lookup/*",
    urlPrefix: "https://digger.tools/lookup/"
  },
  securitytrails: {
    id: "open-securitytrails",
    title: "Consultar SecurityTrails",
    getUrl: (domain) => `https://securitytrails.com/list/apex_domain/${domain}`,
    match: "*://securitytrails.com/list/apex_domain/*",
    urlPrefix: "https://securitytrails.com/list/apex_domain/"
  },
  webcheck: {
    id: "open-webcheck",
    title: "Análisis con Web-Check",
    getUrl: (fullUrl) => `https://web-check.xyz/check/${encodeURIComponent(fullUrl)}`,
    match: "*://web-check.xyz/check/*",
    urlPrefix: "https://web-check.xyz/check/"
  }
};

const ALL_TOOL_KEYS = ['whois', 'dondominio', 'hosting', 'subdomains', 'securitytrails', 'webcheck'];

// ── Menú contextual ──────────────────────────────────────────────────────────
// El menú se reconstruye al instalar, al arrancar Chrome y al reactivarse el
// service worker. Como removeAll es asíncrono, dos llamadas seguidas podrían
// solaparse y crear ítems duplicados (runtime.lastError). Con este bloqueo nos
// aseguramos de que solo haya una reconstrucción en curso a la vez.
let menuBuildInFlight = false;

function buildContextMenus() {
  if (menuBuildInFlight) return;
  menuBuildInFlight = true;

  chrome.contextMenus.removeAll(() => {
    const items = [
      { id: "open-dashboard",      title: "Abrir panel HostHunter",    contexts: ["action"] },
      { id: "open-grouped-window", title: "Abrir todas en una ventana", contexts: ["action"] },
      { id: "sep-1", type: "separator",                                contexts: ["action"] },
      { id: tools.whois.id,          title: tools.whois.title,          contexts: ["action"] },
      { id: tools.dondominio.id,      title: tools.dondominio.title,      contexts: ["action"] },
      { id: tools.hosting.id,        title: tools.hosting.title,        contexts: ["action"] },
      { id: tools.subdomains.id,     title: tools.subdomains.title,     contexts: ["action"] },
      { id: tools.securitytrails.id, title: tools.securitytrails.title, contexts: ["action"] },
      { id: "sep-2", type: "separator",                                contexts: ["action"] },
      { id: tools.webcheck.id,       title: tools.webcheck.title,       contexts: ["action"] }
    ];

    let remaining = items.length;
    const done = () => {
      remaining -= 1;
      if (remaining <= 0) menuBuildInFlight = false;
    };

    items.forEach(item => {
      chrome.contextMenus.create(item, () => {
        void chrome.runtime.lastError; // Ignora duplicados residuales de versiones anteriores
        done();
      });
    });
  });
}

// Se llama al instalar, al arrancar Chrome y al reactivarse el service worker.
chrome.runtime.onInstalled.addListener(buildContextMenus);
chrome.runtime.onStartup.addListener(buildContextMenus);
// Garantía extra: construimos el menú cada vez que el service worker se inicia.
buildContextMenus();

// ── Lógica de pestañas ───────────────────────────────────────────────────────

/**
 * Busca una pestaña existente para la herramienta dada.
 * Revisa el prefijo de URL y el origen (hostname) por si el sitio redireccionó (p.ej. de HTTP a HTTPS o a login/subRuta).
 */
async function findToolTab(tool) {
  const allTabs = await chrome.tabs.query({});
  const toolHost = new URL(tool.urlPrefix).hostname;
  return allTabs.find(t => {
    if (!t.url) return false;
    if (t.url.startsWith(tool.urlPrefix)) return true;
    try {
      const u = new URL(t.url);
      return u.hostname === toolHost || u.hostname.endsWith('.' + toolHost);
    } catch (e) {
      return false;
    }
  }) || null;
}

/**
 * Calcula el valor que cada herramienta espera recibir:
 * - webcheck: URL completa
 * - subdomains / securitytrails: dominio raíz
 * - whois / hosting: hostname completo (subdominio incluido)
 */
function getQueryParam(toolKey, urlObj) {
  if (toolKey === 'webcheck') return urlObj.href;
  if (toolKey === 'subdomains' || toolKey === 'securitytrails') return getRootDomain(urlObj.hostname);
  return urlObj.hostname;
}

async function processTab(toolKey, currentTab, targetIndex) {
  if (!currentTab.url || !currentTab.url.startsWith('http')) return;

  const tool = tools[toolKey];
  const urlObj = new URL(currentTab.url);
  const targetUrl = tool.getUrl(getQueryParam(toolKey, urlObj));

  // Buscar pestaña existente por prefijo u origen
  const existingTab = await findToolTab(tool);

  if (existingTab) {
    // Pestaña ya existe: solo recarga/actualiza la URL si es distinta para evitar recargas innecesarias
    if (existingTab.url !== targetUrl) {
      await chrome.tabs.update(existingTab.id, { url: targetUrl, active: false });
    }
    if (typeof targetIndex === 'number' && existingTab.windowId === currentTab.windowId) {
      await chrome.tabs.move(existingTab.id, { index: targetIndex });
    }
  } else {
    // Nueva pestaña: se crea en la posición especificada al lado de la pestaña actual
    const createOptions = { url: targetUrl, active: false };
    if (typeof targetIndex === 'number' && currentTab.windowId !== undefined) {
      createOptions.index = targetIndex;
      createOptions.windowId = currentTab.windowId;
    }
    await chrome.tabs.create(createOptions);
  }
}

// ── Panel unificado ─────────────────────────────────────────────────────────

const DASHBOARD_PATH = 'dashboard.html';

/**
 * Abre (o reutiliza) una única pestaña con el panel HostHunter,
 * pasando el dominio actual como parámetro.
 */
async function openDashboard(tab) {
  const dashboardBase = chrome.runtime.getURL(DASHBOARD_PATH);
  const target = tab && tab.url && tab.url.startsWith('http') ? tab.url : '';
  const url = `${dashboardBase}?target=${encodeURIComponent(target)}`;

  const allTabs = await chrome.tabs.query({});
  const existing = allTabs.find(t => t.url && t.url.startsWith(dashboardBase));

  if (existing) {
    await chrome.tabs.update(existing.id, { url, active: true });
    await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url, index: tab ? tab.index + 1 : undefined });
  }
}

/**
 * Abre todas las fuentes en UNA sola ventana y las agrupa como pestañas.
 * Útil cuando los sitios no permiten incrustarse en el panel.
 */
async function openGroupedWindow(tab, toolKeys = ALL_TOOL_KEYS) {
  if (!tab || !tab.url || !tab.url.startsWith('http')) return;

  const urlObj = new URL(tab.url);
  const urls = toolKeys.map(key => tools[key].getUrl(getQueryParam(key, urlObj)));

  const win = await chrome.windows.create({ url: urls, focused: true });
  const tabIds = (win.tabs || []).map(t => t.id).filter(id => typeof id === 'number');
  if (!tabIds.length) return;

  const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: win.id } });
  await chrome.tabGroups.update(groupId, { title: 'HostHunter', color: 'blue' });
}

// ── Capturas de DonDominio ───────────────────────────────────────────────────
// El content script de dondominio.com envía el Whois que el usuario consulta
// allí; lo guardamos para mostrarlo en el Resumen del panel.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'DONDOMINIO_WHOIS') return;
  if (!sender.url || !sender.url.startsWith('https://www.dondominio.com/')) return;

  const domain = String(message.domain || '').trim().toLowerCase();
  const text = String(message.text || '');
  if (!domain || !text) return;

  const root = getRootDomain(domain);
  const record = { domain, root, text, capturedAt: message.capturedAt || Date.now() };
  chrome.storage.local.set({ [`hh.dondominio.${root}`]: record });
  sendResponse({ ok: true });
});

// ── Listeners de clic ────────────────────────────────────────────────────────

// Clic izquierdo: abre el panel unificado con todas las fuentes para la pestaña activa
chrome.action.onClicked.addListener((tab) => {
  openDashboard(tab);
});

// Clic derecho (menú contextual)
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'open-dashboard')      return openDashboard(tab);
  if (info.menuItemId === 'open-grouped-window') return openGroupedWindow(tab);

  const targetIndex = tab.index + 1;
  if (info.menuItemId === tools.whois.id)          processTab('whois', tab, targetIndex);
  if (info.menuItemId === tools.dondominio.id)      processTab('dondominio', tab, targetIndex);
  if (info.menuItemId === tools.hosting.id)        processTab('hosting', tab, targetIndex);
  if (info.menuItemId === tools.subdomains.id)     processTab('subdomains', tab, targetIndex);
  if (info.menuItemId === tools.securitytrails.id) processTab('securitytrails', tab, targetIndex);
  if (info.menuItemId === tools.webcheck.id)       processTab('webcheck', tab, targetIndex);
});
