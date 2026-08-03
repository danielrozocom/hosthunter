const tools = {
  whois: {
    id: "open-whois",
    title: "Consultar Whois",
    getUrl: (domain) => `https://www.whois.com/whois/${domain}`,
    match: "*://www.whois.com/whois/*"
  },
  hosting: {
    id: "open-hosting",
    title: "Consultar Hosting",
    getUrl: (domain) => `https://hosting-checker.net/websites/${domain}`,
    match: "*://hosting-checker.net/websites/*"
  },
  subdomains: {
    id: "open-subdomains",
    title: "Consultar Subdominios (Digger)",
    getUrl: (domain) => `https://digger.tools/lookup/${domain}/subdomains`,
    match: "*://digger.tools/lookup/*"
  },
  webcheck: {
    id: "open-webcheck",
    title: "Análisis con Web-Check",
    getUrl: (fullUrl) => `https://web-check.xyz/check/${encodeURIComponent(fullUrl)}`,
    match: "*://web-check.xyz/check/*"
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

// 1. Limpiar y Crear el menú al instalar/actualizar
chrome.runtime.onInstalled.addListener(() => {
  // Primero removemos todo para evitar errores de ID duplicado
  chrome.contextMenus.removeAll(() => {
    // Luego creamos uno por uno
    chrome.contextMenus.create({
      id: tools.whois.id,
      title: tools.whois.title,
      contexts: ["action"]
    });

    chrome.contextMenus.create({
      id: tools.hosting.id,
      title: tools.hosting.title,
      contexts: ["action"]
    });

    chrome.contextMenus.create({
      id: tools.subdomains.id,
      title: tools.subdomains.title,
      contexts: ["action"]
    });

    // Separador
    chrome.contextMenus.create({
      id: "sep",
      type: "separator",
      contexts: ["action"]
    });

    // Web-Check (Solo en clic derecho)
    chrome.contextMenus.create({
      id: tools.webcheck.id,
      title: tools.webcheck.title,
      contexts: ["action"]
    });
  });
});

// Función para procesar las pestañas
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

  const existingTabs = await chrome.tabs.query({ url: tool.match });

  if (existingTabs.length > 0) {
    // Si ya existe la pestaña, solo actualiza la URL
    chrome.tabs.update(existingTabs[0].id, { url: targetUrl, active: false });
  } else {
    // Abre primero el sitio original para que el botón "Atrás" funcione,
    // luego navega a la herramienta (da historial a la pestaña)
    const newTab = await chrome.tabs.create({ url: tab.url, active: false });
    setTimeout(() => {
      chrome.tabs.update(newTab.id, { url: targetUrl });
    }, 300);
  }
}

// 2. Manejo del Clic Izquierdo (Whois → Hosting → Subdominios, en orden)
chrome.action.onClicked.addListener(async (tab) => {
  await processTab('whois', tab);
  await processTab('hosting', tab);
  await processTab('subdomains', tab);
});

// 3. Manejo del Clic Derecho
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === tools.whois.id) processTab('whois', tab);
  if (info.menuItemId === tools.hosting.id) processTab('hosting', tab);
  if (info.menuItemId === tools.subdomains.id) processTab('subdomains', tab);
  if (info.menuItemId === tools.webcheck.id) processTab('webcheck', tab);
});