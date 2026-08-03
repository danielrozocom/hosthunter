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
  const domain = urlObj.hostname.replace(/^www\./, '');

  const param = (toolKey === 'webcheck') ? tab.url : domain;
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