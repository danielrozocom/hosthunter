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
    key: 'dondominio',
    label: 'DonDominio',
    description: 'Whois del registrador',
    kind: 'iframe',
    externalOnly: true,
    build: () => 'https://www.dondominio.com/es/whois/'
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
  dondominio: '#fb923c',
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

  let frame = null;
  let noteAction = null;
  let externalLink = null;

  if (source.externalOnly) {
    // La fuente no permite incrustarse: mostramos un acceso directo.
    frameWrap.classList.add('external-only');

    const fallback = document.createElement('div');
    fallback.className = 'frame-fallback';

    const fallbackText = document.createElement('p');
    fallbackText.textContent = `${source.label} no permite mostrar su consulta dentro de otro sitio. Cuando consultes un dominio allí, el resultado aparecerá en el Resumen.`;

    externalLink = document.createElement('a');
    externalLink.className = 'primary';
    externalLink.target = '_blank';
    externalLink.rel = 'noopener';
    externalLink.textContent = `Abrir ${source.label} en pestaña`;

    fallback.append(fallbackText, externalLink);
    frameWrap.appendChild(fallback);
  } else {
    frame = document.createElement('iframe');
    frame.title = source.label;
    frame.referrerPolicy = 'no-referrer';

    const note = document.createElement('div');
    note.className = 'frame-note';

    const noteText = document.createElement('span');
    noteText.textContent = 'Si el marco aparece vacío, la fuente bloquea la incrustación.';

    noteAction = document.createElement('a');
    noteAction.className = 'note-action';
    noteAction.target = '_blank';
    noteAction.rel = 'noopener';
    noteAction.textContent = 'Abrir en pestaña';

    note.append(noteText, noteAction);
    frameWrap.append(frame, note);
  }

  const { head, hostEl, linkEl } = buildPanelHeader(source, {
    reloadTitle: source.externalOnly ? 'Abrir de nuevo' : 'Recargar',
    reload: () => {
      if (source.externalOnly) {
        if (externalLink && externalLink.href) window.open(externalLink.href, '_blank', 'noopener');
        return;
      }
      delete frame.dataset.url;
      frame.src = 'about:blank';
      refreshPanels();
    }
  });

  section.append(head, frameWrap);
  els.panels.appendChild(section);

  const panel = { section, frame, link: linkEl, host: hostEl, noteLink: noteAction, externalLink };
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
    if (panel.noteLink) panel.noteLink.href = url;
    if (panel.externalLink) {
      panel.externalLink.href = url;
      return;
    }

    if (panel.frame.dataset.url !== url) {
      panel.frame.dataset.url = url;
      panel.frame.src = url;
    }
  });
}

// ── Resumen centralizado (RDAP + DNS + IP) ─────────────────────────────────

let summaryRequestId = 0;
let lastSummaryKey = '';
let lastSummaryData = null;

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
  // Algunos proxies/bootstrap fallan con redirecciones entre orígenes o no
  // listan ciertos TLD. Los endpoints directos vienen del proyecto Domain
  // Digger (github.com/wotschofsky/domain-digger).
  const tld = rootDomain.split('.').pop().toLowerCase();
  const direct = {
    com: `https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(rootDomain)}`,
    net: `https://rdap.verisign.com/net/v1/domain/${encodeURIComponent(rootDomain)}`,
    co: `https://rdap.registry.co/co/domain/${encodeURIComponent(rootDomain)}`
  }[tld];

  const attempts = [];
  if (direct) attempts.push(direct);
  attempts.push(`https://rdap.org/domain/${encodeURIComponent(rootDomain)}`);

  let lastError;
  for (const url of attempts) {
    try {
      return await fetchJson(url);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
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

// ── DonDominio (capturado por el content script) ───────────────────────────

function getStoredDonDominio(root) {
  return new Promise(resolve => {
    chrome.storage.local.get(`hh.dondominio.${root}`, items => {
      resolve(items[`hh.dondominio.${root}`] || null);
    });
  });
}

function parseWhoisText(text) {
  const info = { registrar: '', created: '', expires: '', updated: '', nameservers: [], emails: [], statuses: [] };

  String(text).split(/\r?\n/).forEach(line => {
    const match = line.match(/^\s*([A-Za-z][A-Za-z0-9 /_-]*?)\s*:\s*(.+?)\s*$/);
    if (!match) return;

    const key = match[1].trim().toLowerCase();
    const value = match[2].trim();

    if (!info.registrar && (key === 'registrar' || key === 'sponsoring registrar')) info.registrar = value;
    if (!info.created && ['creation date', 'created', 'registered on', 'registration time'].includes(key)) info.created = value;
    if (!info.expires && ['registry expiry date', 'registrar registration expiration date', 'expiration date', 'expires on', 'expiry date', 'expiration time'].includes(key)) info.expires = value;
    if (!info.updated && ['updated date', 'last updated', 'last-update', 'last update'].includes(key)) info.updated = value;
    if (['name server', 'nameserver', 'nserver'].includes(key)) info.nameservers.push(value.toLowerCase());
    if (key.includes('email')) info.emails.push(value);
    if (key === 'domain status' || key === 'status') info.statuses.push(value);
  });

  return info;
}

const uniqueValues = (values) => [...new Set(values.filter(Boolean))];

function createDonDominioCard(record) {
  const card = document.createElement('article');
  card.className = 'summary-card';

  const heading = document.createElement('h3');
  heading.textContent = 'DonDominio';
  card.appendChild(heading);

  if (!record) {
    const empty = document.createElement('p');
    empty.className = 'summary-empty';
    empty.textContent = 'Sin datos capturados. Abre la pestaña DonDominio, consulta el dominio y el resultado se traerá aquí automáticamente.';
    card.appendChild(empty);
    return card;
  }

  const info = parseWhoisText(record.text);
  const rows = [
    ['Consultado', `${record.domain} · ${formatDate(new Date(record.capturedAt).toISOString())}`],
    ['Registrador', info.registrar],
    ['Creado', info.created ? formatDate(info.created) : ''],
    ['Expira', info.expires ? formatDate(info.expires) : ''],
    ['Actualizado', info.updated ? formatDate(info.updated) : ''],
    ['Servidores DNS', uniqueValues(info.nameservers).join('\n')],
    ['Correos', uniqueValues(info.emails).join('\n')],
    ['Estado', uniqueValues(info.statuses).join('\n')]
  ].filter(([, value]) => value);

  const dl = document.createElement('dl');
  rows.forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    dl.append(dt, dd);
  });
  card.appendChild(dl);

  const details = document.createElement('details');
  const detailsSummary = document.createElement('summary');
  detailsSummary.textContent = 'Ver Whois completo';
  const pre = document.createElement('pre');
  pre.className = 'whois-raw';
  pre.textContent = record.text;
  details.append(detailsSummary, pre);
  card.appendChild(details);

  return card;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !state.target || !lastSummaryData) return;

  const key = `hh.dondominio.${getRootDomain(state.target.hostname)}`;
  if (!(key in changes)) return;

  const panel = panelMap.get('summary');
  if (!panel) return;

  lastSummaryData = { ...lastSummaryData, dondominio: changes[key].newValue || null };
  renderSummary(panel, lastSummaryData);
});

// ── Respaldo: HTML de whois.com cuando RDAP no está disponible ─────────────

const WHOIS_LABEL_ES = {
  'registrar': 'Registrador',
  'registered on': 'Creado',
  'creation date': 'Creado',
  'expires on': 'Expira',
  'registry expiry date': 'Expira',
  'expiration date': 'Expira',
  'updated on': 'Actualizado',
  'updated date': 'Actualizado',
  'status': 'Estado',
  'domain status': 'Estado',
  'name servers': 'Servidores DNS',
  'name server': 'Servidores DNS',
  'dnssec': 'DNSSEC',
  'registrant email': 'Correo del titular',
  'admin email': 'Correo admin',
  'tech email': 'Correo técnico',
  'abuse email': 'Correo de abuso',
  'registrant organization': 'Organización',
  'registrant country': 'País'
};

function translateWhoisLabel(label) {
  return WHOIS_LABEL_ES[label.trim().toLowerCase()] || label;
}

/**
 * Lee la página pública de whois.com y extrae sus filas etiqueta/valor.
 * Sirve como respaldo para TLDs sin servicio RDAP (p. ej. .co).
 */
async function fetchWhoisComFallback(rootDomain) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  let html;
  try {
    const response = await fetch(`https://www.whois.com/whois/${encodeURIComponent(rootDomain)}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    html = await response.text();
  } finally {
    clearTimeout(timer);
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');

  const rows = {};
  doc.querySelectorAll('.df-row').forEach(row => {
    const label = row.querySelector('.df-label')?.textContent.trim().replace(/:$/, '');
    const value = row.querySelector('.df-value')?.textContent.trim();
    if (!label || !value) return;
    rows[label] = rows[label] ? `${rows[label]}\n${value}` : value;
  });

  if (!Object.keys(rows).length) {
    const pre = doc.querySelector('pre');
    const text = pre && pre.textContent.trim();
    if (text) rows.Whois = text.slice(0, 4000);
  }

  if (!Object.keys(rows).length) throw new Error('sin datos');
  return rows;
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
  const { hostname, root, rdap, ips, a, aaaa, ipInfo, ns, mx, txt, dmarc, dondominio, whoisFallback } = data;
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
  } else if (whoisFallback) {
    domainRows.push(['Fuente', 'whois.com (RDAP no disponible)']);
    Object.entries(whoisFallback).forEach(([label, value]) => {
      if (label.toLowerCase() === 'domain') return;
      domainRows.push([translateWhoisLabel(label), value]);
    });
  } else {
    domainRows.push(['Registro', 'RDAP no disponible para este dominio']);
    domainRows.push(['Sugerencia', 'Consulta la pestaña Whois']);
  }
  grid.appendChild(createCard('Dominio', domainRows));
  grid.appendChild(createDonDominioCard(dondominio));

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

  // Certificados (se consultan aparte para no retrasar el resto)
  appendCertificatesCard(grid, root);

  panel.body.appendChild(grid);
}

// ── Certificados (crt.sh, la misma fuente que usa Domain Digger) ───────────

async function fetchCertificates(root) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`https://crt.sh/?Identity=${encodeURIComponent(root)}&output=json`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('formato inesperado');
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function summarizeCertificates(certs, root) {
  const names = new Set();
  const issuers = new Set();
  let latest = null;

  certs.forEach(cert => {
    String(cert.name_value || '').split(/\n/).forEach(name => {
      const clean = name.trim().toLowerCase().replace(/^\*\./, '');
      if (clean && (clean === root || clean.endsWith(`.${root}`))) names.add(clean);
    });
    if (cert.issuer_name) issuers.add(cert.issuer_name);
    const stamp = Date.parse(cert.entry_timestamp || cert.not_before || '');
    if (!Number.isNaN(stamp) && (!latest || stamp > latest.stamp)) latest = { stamp, cert };
  });

  return { total: certs.length, issuers: [...issuers], names: [...names].sort(), latest };
}

function appendCertificatesCard(grid, root) {
  const card = document.createElement('article');
  card.className = 'summary-card';

  const heading = document.createElement('h3');
  heading.textContent = 'Certificados';

  const dl = document.createElement('dl');
  card.append(heading, dl);
  grid.appendChild(card);

  const addRow = (label, value) => {
    if (!value) return;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    dl.append(dt, dd);
  };

  addRow('Estado', 'Consultando crt.sh…');

  fetchCertificates(root)
    .then(certs => {
      if (!card.isConnected) return; // El resumen ya se volvió a dibujar
      const info = summarizeCertificates(certs, root);
      dl.innerHTML = '';
      addRow('Certificados emitidos', String(info.total));
      if (info.latest) {
        addRow('Último emitido', formatDate(new Date(info.latest.stamp).toISOString()));
        addRow('Última expiración', formatDate(info.latest.cert.not_after));
      }
      addRow('Emisores', info.issuers.slice(0, 6).join('\n'));
      const shown = info.names.slice(0, 15);
      if (info.names.length > shown.length) shown.push(`… y ${info.names.length - shown.length} más`);
      addRow('Nombres vistos', shown.join('\n'));
    })
    .catch(() => {
      if (!card.isConnected) return;
      dl.innerHTML = '';
      addRow('Estado', 'No disponible (crt.sh no respondió)');
    });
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

  const firstIp = ips[0];
  const [ipInfo, dondominio, whoisFallback] = await Promise.all([
    firstIp ? fetchIpInfo(firstIp).catch(() => null) : Promise.resolve(null),
    getStoredDonDominio(root),
    rdap ? Promise.resolve(null) : fetchWhoisComFallback(root).catch(() => null)
  ]);

  if (requestId !== summaryRequestId) return;

  lastSummaryData = { hostname, root, rdap, ips, a, aaaa, ipInfo, ns, mx, txt, dmarc, dondominio, whoisFallback };
  renderSummary(panel, lastSummaryData);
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
