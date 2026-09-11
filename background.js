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
    chrome.contextMenus.create({ id: tools.whois.id,          title: tools.whois.title,          contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.hosting.id,        title: tools.hosting.title,        contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.subdomains.id,     title: tools.subdomains.title,     contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.securitytrails.id, title: tools.securitytrails.title, contexts: ["action"] });
    chrome.contextMenus.create({ id: "sep", type: "separator",                                contexts: ["action"] });
    chrome.contextMenus.create({ id: tools.webcheck.id,       title: tools.webcheck.title,       contexts: ["action"] });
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

async function processTab(toolKey, currentTab, targetIndex) {
  if (!currentTab.url || !currentTab.url.startsWith('http')) return;

  const tool = tools[toolKey];
  const urlObj = new URL(currentTab.url);
  const domain = getRootDomain(urlObj.hostname);

  let param;
  if (toolKey === 'webcheck') {
    param = currentTab.url;
  } else if (toolKey === 'subdomains' || toolKey === 'securitytrails') {
    param = domain; // Dominio raíz (apex domain)
  } else {
    param = urlObj.hostname; // Subdominio completo para Whois y Hosting
  }

  const targetUrl = tool.getUrl(param);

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

// ── Listeners de clic ────────────────────────────────────────────────────────

// Clic izquierdo: abre Whois, Hosting, Subdominios y SecurityTrails ordenadas al lado de la pestaña activa
chrome.action.onClicked.addListener(async (tab) => {
  const baseIndex = tab.index + 1;
  const toolKeys = ['whois', 'hosting', 'subdomains', 'securitytrails'];
  
  for (let i = 0; i < toolKeys.length; i++) {
    await processTab(toolKeys[i], tab, baseIndex + i);
  }
});

// Clic derecho (menú contextual)
chrome.contextMenus.onClicked.addListener((info, tab) => {
  const targetIndex = tab.index + 1;
  if (info.menuItemId === tools.whois.id)          processTab('whois', tab, targetIndex);
  if (info.menuItemId === tools.hosting.id)        processTab('hosting', tab, targetIndex);
  if (info.menuItemId === tools.subdomains.id)     processTab('subdomains', tab, targetIndex);
  if (info.menuItemId === tools.securitytrails.id) processTab('securitytrails', tab, targetIndex);
  if (info.menuItemId === tools.webcheck.id)       processTab('webcheck', tab, targetIndex);
});