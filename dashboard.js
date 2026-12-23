/**
 * Panel unificado de HostHunter.
 * Reúne Whois, Hosting, Subdominios, SecurityTrails y Web-Check en una sola
 * página, mostrando cada fuente por separado (en pestañas o en vista dividida)
 * y un resumen centralizado con los datos clave del dominio.
 */

const SOURCES = [
  {
    key: 'summary',
    label: 'Resumen',
    description: 'Datos centralizados del dominio',
    kind: 'summary'
  },
  {
    key: 'whois',
    label: 'Whois',
    description: 'Registro y titularidad del dominio',
    kind: 'iframe',
    build: (url) => `https://www.whois.com/whois/${url.hostname}`
  },
  {
    key: 'hosting',
    label: 'Hosting',
    description: 'Proveedor de alojamiento',
    kind: 'iframe',
    build: (url) => `https://hosting-checker.net/websites/${url.hostname}`
  },
  {
    key: 'subdomains',
    label: 'Subdominios',
    description: 'Descubrimiento con Digger',
    kind: 'iframe',
    build: (url) => `https://digger.tools/lookup/${getRootDomain(url.hostname)}/subdomains`
  },
  {
    key: 'securitytrails',
    label: 'SecurityTrails',
    description: 'Historial DNS del dominio raíz',
    kind: 'iframe',
    build: (url) => `https://securitytrails.com/list/apex_domain/${getRootDomain(url.hostname)}`
  },
  {
    key: 'webcheck',
    label: 'Web-Check',
    description: 'Análisis técnico completo',
    kind: 'iframe',
    build: (url) => `https://web-check.xyz/check/${encodeURIComponent(url.href)}`
  }
];

const COLORS = {
  summary: '#7dd3fc',
  whois: '#4c8dff',
  hosting: '#22c55e',
  subdomains: '#f59e0b',
  securitytrails: '#a855f7',
  webcheck: '#06b6d4'
};

// Iconos estilo lucide para los botones de los paneles
const ICONS = {
  reload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
  external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>'
};

const STORAGE_KEYS = {
  target: 'hh.target',
  sources: 'hh.sources',
  layout: 'hh.layout',
  active: 'hh.active'
};

const state = {
  target: null, // URL normalizada o null
  selected: new Set(SOURCES.map(s => s.key)),
  layout: 'single',
  active: 'summary'
};

const els = {
  form: document.getElementById('target-form'),
  input: document.getElementById('target-input'),
  chips: document.getElementById('source-chips'),
  tabs: document.getElementById('single-tabs'),
  panels: document.getElementById('panels'),
  empty: document.getElementById('empty-state'),
  layoutButtons: Array.from(document.querySelectorAll('[data-layout]')),
  openWindow: document.getElementById('open-window'),
  reloadExtension: document.getElementById('reload-extension')
};

// key -> { section, frame?, link, host, body? }
const panelMap = new Map();

// ── Preferencias ────────────────────────────────────────────────────────────

function loadPreferences() {
  try {
    const savedSources = JSON.parse(localStorage.getItem(STORAGE_KEYS.sources) || 'null');
    if (Array.isArray(savedSources) && savedSources.length) {
      state.selected = new Set(savedSources.filter(k => SOURCES.some(s => s.key === k)));
    }
    const savedLayout = localStorage.getItem(STORAGE_KEYS.layout);
    if (savedLayout === 'single' || savedLayout === 'split') state.layout = savedLayout;
    const savedActive = localStorage.getItem(STORAGE_KEYS.active);
    if (savedActive) state.active = savedActive;
  } catch (e) {
    // Preferencias corruptas: usar los valores por defecto
  }
  if (!state.selected.size) state.selected = new Set(SOURCES.map(s => s.key));
  if (!state.selected.has(state.active)) state.active = [...state.selected][0];
}

function savePreferences() {
  localStorage.setItem(STORAGE_KEYS.sources, JSON.stringify([...state.selected]));
  localStorage.setItem(STORAGE_KEYS.layout, state.layout);
  localStorage.setItem(STORAGE_KEYS.active, state.active);
  if (state.target) localStorage.setItem(STORAGE_KEYS.target, state.target.href);
}

// ── Objetivo (dominio o URL) ────────────────────────────────────────────────

function normalizeTarget(raw) {
  const value = (raw || '').trim();
  if (!value) return null;

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return url;
  } catch (e) {
    return null;
  }
}

// ── Chips de fuentes y pestañas ─────────────────────────────────────────────

function renderChips() {
  els.chips.innerHTML = '';
  SOURCES.forEach(source => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.dataset.key = source.key;
    button.setAttribute('aria-pressed', String(state.selected.has(source.key)));
    button.innerHTML = `<span class="dot" style="--dot:${COLORS[source.key]}"></span>${source.label}`;
    button.addEventListener('click', () => toggleSource(source.key));
    els.chips.appendChild(button);
  });
}

function toggleSource(key) {
  if (state.selected.has(key)) {
    if (state.selected.size === 1) return; // Siempre debe quedar al menos una fuente
    state.selected.delete(key);
    if (state.active === key) state.active = [...state.selected][0];
  } else {
    state.selected.add(key);
  }
  savePreferences();
  renderChips();
  renderTabs();
  refreshPanels();
}

function renderTabs() {
  els.tabs.innerHTML = '';
  els.tabs.classList.toggle('hidden', state.layout !== 'single');

  SOURCES.filter(s => state.selected.has(s.key)).forEach(source => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tab';
    button.dataset.key = source.key;
    button.setAttribute('aria-selected', String(state.active === source.key));
    button.innerHTML = `<span class="dot" style="--dot:${COLORS[source.key]}"></span>${source.label}`;
    button.addEventListener('click', () => {
      state.active = source.key;
      savePreferences();
      renderTabs();
      refreshPanels();
    });
    els.tabs.appendChild(button);
  });
}

function renderLayout() {
  els.layoutButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.layout === state.layout));
  });
  els.panels.classList.toggle('split', state.layout === 'split');
}

// ── Paneles ─────────────────────────────────────────────────────────────────

function ensurePanel(source) {
  if (panelMap.has(source.key)) return panelMap.get(source.key);
  return source.kind === 'summary' ? createSummaryPanel(source) : createFramePanel(source);
}

function buildPanelHeader(source, { host, reload, link, reloadTitle }) {
  const head = document.createElement('header');
  head.className = 'panel-head';

  const title = document.createElement('div');
  title.className = 'panel-title';
  title.innerHTML = `<span class="dot" style="--dot:${COLORS[source.key]}"></span><h2>${source.label}</h2><span class="panel-desc">${source.description}</span>`;

  const actions = document.createElement('div');
  actions.className = 'panel-actions';

  const hostEl = document.createElement('span');
  hostEl.className = 'panel-host';

  const reloadButton = document.createElement('button');
  reloadButton.type = 'button';
  reloadButton.className = 'icon-btn';
  reloadButton.title = reloadTitle;
  reloadButton.innerHTML = ICONS.reload;

  const linkEl = document.createElement('a');
  linkEl.className = 'icon-btn';
  linkEl.target = '_blank';
  linkEl.rel = 'noopener';
  linkEl.title = 'Abrir en pestaña';
  linkEl.innerHTML = ICONS.external;

  actions.append(hostEl, reloadButton, linkEl);
  head.append(title, actions);

  reloadButton.addEventListener('click', reload);
  return { head, hostEl, linkEl };
}

function createFramePanel(source) {
  const section = document.createElement('section');
  section.className = 'panel';
  section.dataset.key = source.key;

  const frameWrap = document.createElement('div');
  frameWrap.className = 'frame-wrap';

  const frame = document.createElement('iframe');
  frame.title = source.label;
  frame.referrerPolicy = 'no-referrer';

  const note = document.createElement('div');
  note.className = 'frame-note';
  note.innerHTML = '<span>Si el marco aparece vacío, la fuente bloquea la incrustación.</span><span>Usa ↗ para abrirla en pestaña.</span>';

  frameWrap.append(frame, note);

  const { head, hostEl, linkEl } = buildPanelHeader(source, {
    reloadTitle: 'Recargar',
    reload: () => {
      delete frame.dataset.url;
      frame.src = 'about:blank';
      refreshPanels();
    }
  });

  section.append(head, frameWrap);
  els.panels.appendChild(section);

  const panel = { section, frame, link: linkEl, host: hostEl };
  panelMap.set(source.key, panel);
  return panel;
}

function createSummaryPanel(source) {
  const section = document.createElement('section');
  section.className = 'panel summary-panel';
  section.dataset.key = source.key;

  const body = document.createElement('div');
  body.className = 'summary-body';

  const { head, hostEl, linkEl } = buildPanelHeader(source, {
    reloadTitle: 'Volver a consultar',
    reload: () => {
      body.dataset.loaded = '0';
      loadSummary(panel, true);
    }
  });

  section.append(head, body);
  els.panels.appendChild(section);

  const panel = { section, body, link: linkEl, host: hostEl };
  panelMap.set(source.key, panel);
  return panel;
}

/**
 * Muestra u oculta paneles según la selección y la distribución.
 * En modo "una a la vez" solo carga la fuente activa.
 */
function refreshPanels() {
  const hasTarget = Boolean(state.target);
  els.empty.classList.toggle('hidden', hasTarget);
  els.panels.classList.toggle('hidden', !hasTarget);

  SOURCES.forEach(source => {
    const panel = panelMap.get(source.key);
    if (!panel) return;

    const visible = state.selected.has(source.key) &&
      (state.layout === 'split' || state.active === source.key);

    panel.section.classList.toggle('hidden', !visible);
    if (!visible || !hasTarget) return;

    if (source.kind === 'summary') {
      panel.host.textContent = state.target.hostname;
      panel.link.href = `https://www.whois.com/whois/${state.target.hostname}`;
      loadSummary(panel);
      return;
    }

    const url = source.build(state.target);
    panel.link.href = url;
    panel.host.textContent = state.target.hostname;

    if (panel.frame.dataset.url !== url) {
      panel.frame.dataset.url = url;
      panel.frame.src = url;
    }
  });
}

// ── Resumen centralizado (RDAP + DNS + IP) ─────────────────────────────────

let summaryRequestId = 0;
let lastSummaryKey = '';

async function fetchJson(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Consulta DNS over HTTPS (Cloudflare y, si falla, Google).
 * Devuelve los valores de las respuestas (IP, MX, NS, TXT...).
 */
async function dnsQuery(name, type) {
  const query = `name=${encodeURIComponent(name)}&type=${type}`;
  try {
    const data = await fetchJson(`https://cloudflare-dns.com/dns-query?${query}`, {
      headers: { Accept: 'application/dns-json' }
    });
    return (data.Answer || []).map(answer => answer.data);
  } catch (e) {
    const data = await fetchJson(`https://dns.google/resolve?${query}`);
    return (data.Answer || []).map(answer => answer.data);
  }
}

async function fetchRdap(rootDomain) {
  return fetchJson(`https://rdap.org/domain/${encodeURIComponent(rootDomain)}`);
}

async function fetchIpInfo(ip) {
  const data = await fetchJson(`https://ipwho.is/${encodeURIComponent(ip)}`);
  if (!data.success) throw new Error(data.message || 'IP sin datos');
  return data;
}

function extractRdapInfo(data) {
  const events = {};
  (data.events || []).forEach(event => {
    if (event.eventAction) events[event.eventAction] = event.eventDate;
  });

  const nameservers = (data.nameservers || [])
    .map(ns => (ns.ldhName || '').toLowerCase())
    .filter(Boolean);

  const emails = new Set();
  let registrar = '';

  // RDAP anida entidades (registrador -> abuso -> contacto técnico)
  const visit = (entities, parentRoles = []) => {
    (entities || []).forEach(entity => {
      const roles = (entity.roles && entity.roles.length) ? entity.roles : parentRoles;
      const vcard = (entity.vcardArray && entity.vcardArray[1]) || [];

      const fn = vcard.find(item => item[0] === 'fn');
      vcard.filter(item => item[0] === 'email').forEach(item => {
        if (item[3]) emails.add(item[3]);
      });

      if (roles.includes('registrar') && fn && !registrar) registrar = fn[3];
      if (entity.entities) visit(entity.entities, roles);
    });
  };
  visit(data.entities);

  return {
    handle: data.ldhName || data.handle || '',
    registrar,
    created: events.registration || '',
    expires: events.expiration || '',
    updated: events['last changed'] || '',
    statuses: data.status || [],
    nameservers,
    emails: [...emails]
  };
}

function cleanTxt(value) {
  return String(value).replace(/"\s*"/g, '').replace(/^"|"$/g, '').trim();
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es', { dateStyle: 'medium' }).format(date);
}

function inferMailProvider(mxRecords) {
  const joined = mxRecords.join(' ').toLowerCase();
  if (!mxRecords.length) return 'Sin registros MX';
  if (joined.includes('google')) return 'Google Workspace / Gmail';
  if (joined.includes('outlook') || joined.includes('microsoft')) return 'Microsoft 365 / Outlook';
  if (joined.includes('zoho')) return 'Zoho Mail';
  if (joined.includes('proton')) return 'Proton Mail';
  if (joined.includes('yandex')) return 'Yandex Mail';
  if (joined.includes('mailgun')) return 'Mailgun';
  if (joined.includes('improvmx')) return 'ImprovMX';
  if (joined.includes('hostinger')) return 'Hostinger Email';
  if (joined.includes('secureserver') || joined.includes('godaddy')) return 'GoDaddy Email';
  return 'Proveedor personalizado';
}

function createCard(title, rows) {
  const card = document.createElement('article');
  card.className = 'summary-card';

  const heading = document.createElement('h3');
  heading.textContent = title;
  card.appendChild(heading);

  const dl = document.createElement('dl');
  rows.forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value == null || value === '' ? '—' : value;
    dl.append(dt, dd);
  });
  card.appendChild(dl);
  return card;
}

function renderSummaryLoading(panel) {
  panel.body.innerHTML = '';
  const status = document.createElement('div');
  status.className = 'summary-status loading';
  status.textContent = 'Consultando registro, DNS, alojamiento y correo…';
  panel.body.appendChild(status);
}

function renderSummary(panel, data) {
  const { hostname, root, rdap, ips, a, aaaa, ipInfo, ns, mx, txt, dmarc } = data;
  panel.body.innerHTML = '';

  const status = document.createElement('div');
  status.className = 'summary-status';
  status.textContent = `Información de ${root} · consultada ${new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}`;
  panel.body.appendChild(status);

  const grid = document.createElement('div');
  grid.className = 'summary-grid';

  // Dominio (registro)
  const domainRows = [];
  if (rdap) {
    domainRows.push(['Dominio', rdap.handle]);
    domainRows.push(['Registrador', rdap.registrar || 'No informado']);
    domainRows.push(['Creado', formatDate(rdap.created)]);
    domainRows.push(['Expira', formatDate(rdap.expires)]);
    domainRows.push(['Actualizado', formatDate(rdap.updated)]);
    if (rdap.statuses.length) domainRows.push(['Estado', rdap.statuses.join('\n')]);
    if (rdap.emails.length) domainRows.push(['Contacto', rdap.emails.join('\n')]);
  } else {
    domainRows.push(['Registro', 'RDAP no disponible para este dominio']);
    domainRows.push(['Sugerencia', 'Consulta la pestaña Whois']);
  }
  grid.appendChild(createCard('Dominio', domainRows));

  // Alojamiento
  const hostingRows = [
    ['Host', hostname],
    ['Direcciones IP', ips.length ? ips.join('\n') : 'Sin registros A/AAAA']
  ];
  if (ipInfo) {
    if (ipInfo.connection && ipInfo.connection.org) hostingRows.push(['Proveedor', ipInfo.connection.org]);
    if (ipInfo.connection && ipInfo.connection.asn) hostingRows.push(['ASN', `AS${ipInfo.connection.asn}`]);
    if (ipInfo.connection && ipInfo.connection.isp) hostingRows.push(['ISP', ipInfo.connection.isp]);
    const location = [ipInfo.city, ipInfo.region, ipInfo.country].filter(Boolean).join(', ');
    if (location) hostingRows.push(['Ubicación', location]);
  }
  hostingRows.push(['Servidores DNS', ns.length ? ns.join('\n') : 'Sin registros NS']);
  grid.appendChild(createCard('Alojamiento', hostingRows));

  // Correo
  const spf = txt.find(record => record.toLowerCase().startsWith('v=spf1'));
  const dmarcRecord = dmarc.find(record => record.toLowerCase().startsWith('v=dmarc1'));
  grid.appendChild(createCard('Correo', [
    ['Proveedor probable', inferMailProvider(mx)],
    ['Registros MX', mx.length ? mx.join('\n') : 'Sin MX'],
    ['SPF', spf || 'Sin SPF'],
    ['DMARC', dmarcRecord || 'Sin DMARC']
  ]));

  // DNS
  grid.appendChild(createCard('DNS', [
    ['A', a.length ? a.join('\n') : '—'],
    ['AAAA', aaaa.length ? aaaa.join('\n') : '—'],
    ['NS', ns.length ? ns.join('\n') : '—'],
    ['TXT', txt.length ? txt.join('\n') : '—']
  ]));

  panel.body.appendChild(grid);
}

async function loadSummary(panel, force = false) {
  if (!state.target) return;

  const key = state.target.href;
  if (!force && lastSummaryKey === key && panel.body.dataset.loaded === '1') return;

  lastSummaryKey = key;
  const requestId = ++summaryRequestId;
  panel.body.dataset.loaded = '0';
  renderSummaryLoading(panel);

  const targetUrl = state.target;
  const hostname = targetUrl.hostname;
  const root = getRootDomain(hostname);

  const results = await Promise.allSettled([
    fetchRdap(root),
    dnsQuery(hostname, 'A'),
    dnsQuery(hostname, 'AAAA'),
    dnsQuery(root, 'NS'),
    dnsQuery(root, 'MX'),
    dnsQuery(root, 'TXT'),
    dnsQuery(`_dmarc.${root}`, 'TXT')
  ]);

  if (requestId !== summaryRequestId) return; // Otra consulta más reciente tomó el control

  const valueOr = (result, fallback) => (result.status === 'fulfilled' ? result.value : fallback);
  const rdap = results[0].status === 'fulfilled' ? extractRdapInfo(results[0].value) : null;
  const a = valueOr(results[1], []);
  const aaaa = valueOr(results[2], []);
  const ns = valueOr(results[3], []);
  const mx = valueOr(results[4], []);
  const txt = valueOr(results[5], []).map(cleanTxt);
  const dmarc = valueOr(results[6], []).map(cleanTxt);
  const ips = [...a, ...aaaa];

  let ipInfo = null;
  const firstIp = ips[0];
  if (firstIp) {
    try {
      ipInfo = await fetchIpInfo(firstIp);
    } catch (e) {
      ipInfo = null;
    }
  }

  if (requestId !== summaryRequestId) return;

  renderSummary(panel, { hostname, root, rdap, ips, a, aaaa, ipInfo, ns, mx, txt, dmarc });
  panel.body.dataset.loaded = '1';
}

// ── Ventana agrupada (alternativa si las fuentes bloquean iframes) ─────────

async function openGroupedWindow() {
  if (!state.target) {
    els.input.focus();
    return;
  }

  const urls = SOURCES
    .filter(s => s.kind === 'iframe' && state.selected.has(s.key))
    .map(s => s.build(state.target));

  if (!urls.length) return;

  const win = await chrome.windows.create({ url: urls, focused: true });
  const tabIds = (win.tabs || []).map(t => t.id).filter(id => typeof id === 'number');
  if (!tabIds.length || !chrome.tabs.group) return;

  const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: win.id } });
  if (chrome.tabGroups) {
    await chrome.tabGroups.update(groupId, { title: 'HostHunter', color: 'blue' });
  }
}

// ── Inicialización ──────────────────────────────────────────────────────────

(function init() {
  loadPreferences();

  SOURCES.forEach(ensurePanel);
  renderChips();
  renderTabs();
  renderLayout();

  // Objetivo inicial: parámetro de la URL (?target=) o último usado
  const fromQuery = new URLSearchParams(location.search).get('target');
  const stored = localStorage.getItem(STORAGE_KEYS.target);
  const initial = normalizeTarget(fromQuery || stored || '');
  if (initial) {
    state.target = initial;
    els.input.value = initial.href;
    document.title = `HostHunter · ${initial.hostname}`;
  }

  refreshPanels();

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const url = normalizeTarget(els.input.value);
    if (!url) {
      els.input.classList.add('invalid');
      els.input.focus();
      return;
    }
    els.input.classList.remove('invalid');
    state.target = url;
    els.input.value = url.href;
    history.replaceState(null, '', `?target=${encodeURIComponent(url.href)}`);
    document.title = `HostHunter · ${url.hostname}`;
    savePreferences();
    refreshPanels();
  });

  els.input.addEventListener('input', () => els.input.classList.remove('invalid'));

  els.layoutButtons.forEach(button => {
    button.addEventListener('click', () => {
      state.layout = button.dataset.layout;
      savePreferences();
      renderLayout();
      renderTabs();
      refreshPanels();
    });
  });

  els.openWindow.addEventListener('click', openGroupedWindow);

  // Recarga la extensión desde el disco (útil después de un git pull)
  els.reloadExtension.addEventListener('click', () => {
    chrome.runtime.reload();
  });
})();
