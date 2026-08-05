const tools = {
  whois: {
    id: "open-whois",
    title: "Consultar Whois",
    getUrl: (domain) => `https://www.whois.com/whois/${domain}`,
    match: "*://www.whois.com/whois/*",
    urlPrefix: "https://www.whois.com/whois/"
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
  webcheck: {
    id: "open-webcheck",
    title: "Análisis con Web-Check",
    getUrl: (fullUrl) => `https://web-check.xyz/check/${encodeURIComponent(fullUrl)}`,
    match: "*://web-check.xyz/check/*",
    urlPrefix: "https://web-check.xyz/check/"
  }
};

function getRootDomain(hostname) {
  const parts = hostname.split('.');
  if (parts.length <= 2) return hostname;

  // List of common second-level domains for ccTLDs
  const ccTLDs = new Set([
    'co', 'uk', 'mx', 'ar', 'br', 've', 'pe', 'cl', 'ec', 'bo', 'py', 'uy',
    'gt', 'sv', 'hn', 'ni', 'cr', 'pa', 'do', 'cu', 'es', 'fr', 'us', 'ca',
    'jp', 'cn', 'ru', 'de', 'it', 'nl', 'se', 'no', 'dk', 'fi', 'pt', 'gr',
    'ch', 'at', 'pl', 'hu', 'cz', 'ro', 'bg', 'hr', 'si', 'sk', 'lt', 'lv',
    'ee', 'is', 'ie', 'nz', 'za', 'kr', 'tw', 'hk', 'sg', 'my', 'th', 'id',
    'ph', 'vn', 'in', 'pk', 'bd', 'lk', 'np', 'il', 'ae', 'sa', 'eg', 'ma',
    'dz', 'tn', 'ly', 'ke', 'ng', 'gh', 'tz', 'ug', 'zm', 'zw', 'mu'
  ]);

  const slds = new Set([
    'com', 'co', 'edu', 'ac', 'org', 'or', 'gob', 'gov', 'net', 'ne', 'mil', 'nom', 'me', 'web', 'info'
  ]);

  const last = parts[parts.length - 1];
  const secondLast = parts[parts.length - 2];

  // If it's a ccTLD and a common SLD, it's a 3-part domain (e.g., example.edu.co)
  if (ccTLDs.has(last) && slds.has(secondLast)) {
    return parts.slice(-3).join('.');
  }

  // Otherwise, it's a 2-part domain (e.g., example.com)
  return parts.slice(-2).join('.');
}

// ── Menú contextual ──────────────────────────────────────────────────────────
// Usamos removeAll cada vez que el service worker arranca para evitar
// que los ítems se dupliquen/tripliquen cuando el worker se reinicia.
function buildContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: tools.whois.id,      title: tools.whois.title,      contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.hosting.id,    title: tools.hosting.title,    contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.subdomains.id, title: tools.subdomains.title, contexts: ["action"] });
    chrome.contextMenus.create({ id: "sep", type: "separator",                            contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.webcheck.id,   title: tools.webcheck.title,   contexts: ["action"] });
  });
}

// Se llama al instalar, al arrancar Chrome y al reactivarse el service worker.
chrome.runtime.onInstalled.addListener(buildContextMenus);
chrome.runtime.onStartup.addListener(buildContextMenus);
// Garantía extra: construimos el menú cada vez que el service worker se inicia.
buildContextMenus();

// ── Lógica de pestañas ───────────────────────────────────────────────────────

/**
 * Busca una pestaña existente de la herramienta comparando el prefijo de URL.
 * Más confiable que chrome.tabs.query con pattern, que falla si la pestaña
 * está cargando todavía o ha sufrido redirecciones.
 */
async function findToolTab(tool) {
  const allTabs = await chrome.tabs.query({});
  return allTabs.find(t => t.url && t.url.startsWith(tool.urlPrefix)) || null;
}

/**
 * Espera a que una pestaña nueva termine de cargar la URL de origen y luego
 * navega a la herramienta, dejando historial real para que "Atrás" funcione.
 */
function navigateAfterLoad(tabId, targetUrl) {
  function onUpdated(updatedTabId, changeInfo) {
    if (updatedTabId !== tabId) return;
    if (changeInfo.status === 'complete') {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.update(tabId, { url: targetUrl });
    }
  }
  chrome.tabs.onUpdated.addListener(onUpdated);
}

async function processTab(toolKey, tab) {
  if (!tab.url || !tab.url.startsWith('http')) return;

  const tool = tools[toolKey];
  const urlObj = new URL(tab.url);
  const domain = getRootDomain(urlObj.hostname);

  let param;
  if (toolKey === 'webcheck') {
    param = tab.url;
  } else if (toolKey === 'subdomains') {
    param = domain; // Dominio raíz
  } else {
    param = urlObj.hostname; // Subdominio completo para Whois y Hosting
  }

  const targetUrl = tool.getUrl(param);

  // Buscar pestaña existente por prefijo de URL
  const existingTab = await findToolTab(tool);

  if (existingTab) {
    // Pestaña ya existe: solo actualiza la URL
    chrome.tabs.update(existingTab.id, { url: targetUrl, active: false });
  } else {
    // Nueva pestaña: carga primero el sitio original para crear historial,
    // luego navega a la herramienta cuando la carga termine.
    const newTab = await chrome.tabs.create({ url: tab.url, active: false });
    navigateAfterLoad(newTab.id, targetUrl);
  }
}

// ── Listeners de clic ────────────────────────────────────────────────────────

// Clic izquierdo: abre Whois, Hosting y Subdominios
chrome.action.onClicked.addListener(async (tab) => {
  await processTab('whois', tab);
  await processTab('hosting', tab);
  await processTab('subdomains', tab);
});

// Clic derecho (menú contextual)
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === tools.whois.id)      processTab('whois', tab);
  if (info.menuItemId === tools.hosting.id)    processTab('hosting', tab);
  if (info.menuItemId === tools.subdomains.id) processTab('subdomains', tab);
  if (info.menuItemId === tools.webcheck.id)   processTab('webcheck', tab);
});