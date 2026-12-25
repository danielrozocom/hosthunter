/**
 * Panel unificado de HostHunter.
 * Muestra un Resumen centralizado con los datos clave del dominio y ofrece
 * accesos directos que abren cada fuente en su propia pestaña del navegador.
 */

const SOURCES = [
  {
    key: 'summary',
    label: 'Resumen',
    description: 'Datos centralizados del dominio',
    kind: 'summary',
    icon: 'dashboard'
  },
  {
    key: 'whois',
    label: 'Whois',
    description: 'Registro y titularidad del dominio',
    kind: 'external',
    icon: 'fileText',
    build: (url) => `https://www.whois.com/whois/${encodeURIComponent(getRootDomain(url.hostname))}`
  },
  {
    key: 'hosting',
    label: 'Hosting',
    description: 'Proveedor de alojamiento',
    kind: 'external',
    icon: 'server',
    build: (url) => `https://hosting-checker.net/websites/${encodeURIComponent(url.hostname)}`
  },
  {
    key: 'subdomains',
    label: 'Subdominios',
    description: 'Descubrimiento con Digger',
    kind: 'external',
    icon: 'network',
    build: (url) => `https://digger.tools/lookup/${encodeURIComponent(getRootDomain(url.hostname))}/subdomains`
  },
  {
    key: 'securitytrails',
    label: 'SecurityTrails',
    description: 'Historial DNS del dominio raíz',
    kind: 'external',
    icon: 'shield',
    build: (url) => `https://securitytrails.com/list/apex_domain/${encodeURIComponent(getRootDomain(url.hostname))}`
  },
  {
    key: 'webcheck',
    label: 'Web-Check',
    description: 'Análisis técnico completo',
    kind: 'external',
    icon: 'radar',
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

const ICONS = {
  reload: window.HH_ICONS('refresh', 'icon'),
  external: window.HH_ICONS('external', 'icon')
};

const STORAGE_KEY_TARGET = 'hh.target';
const STORAGE_KEY_THEME = 'hh.theme';

const state = { target: null };

const els = {
  form: document.getElementById('target-form'),
  input: document.getElementById('target-input'),
  tabs: document.getElementById('single-tabs'),
  panels: document.getElementById('panels'),
  empty: document.getElementById('empty-state'),
  openWindow: document.getElementById('open-window'),
  reloadExtension: document.getElementById('reload-extension'),
  toggleTheme: document.getElementById('toggle-theme')
};

let summaryPanel = null;

// ── Tema (oscuro / claro) ──────────────────────────────────────────────────

let theme = 'dark';

function applyTheme(next) {
  theme = next === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  const isDark = theme === 'dark';
  els.toggleTheme.innerHTML = `${window.HH_ICONS(isDark ? 'sun' : 'moon', 'icon')}<span class="btn-label">${isDark ? 'Claro' : 'Oscuro'}</span>`;
  els.toggleTheme.title = isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  try {
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  } catch (e) {
    // Almacenamiento no disponible
  }
}

// ── Preferencias y objetivo ────────────────────────────────────────────────

function loadSavedTarget() {
  try {
    return localStorage.getItem(STORAGE_KEY_TARGET) || '';
  } catch (e) {
    return '';
  }
}

function saveTarget(href) {
  try {
    localStorage.setItem(STORAGE_KEY_TARGET, href);
  } catch (e) {
    // Almacenamiento no disponible
  }
}

/** Muestra el dominio como ruta conservando dashboard.html: dashboard.html#/<dominio> */
function setCleanRoute(url) {
  try {
    const route = `${location.pathname}#/${encodeURIComponent(getRootDomain(url.hostname))}`;
    if (location.href !== route) history.replaceState(null, '', route);
  } catch (e) {
    // Si no se puede reescribir, se conserva la URL con ?target=
  }
}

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

// ── Pestañas (abren cada fuente en una pestaña nueva) ──────────────────────

function renderTabs() {
  els.tabs.innerHTML = '';

  SOURCES.forEach(source => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tab';
    button.dataset.key = source.key;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'panels');
    button.title = source.kind === 'summary'
      ? 'Ver el resumen centralizado'
      : `Abrir ${source.label} en una pestaña nueva`;
    button.innerHTML = `<span class="dot" style="--dot:${COLORS[source.key]}"></span>${window.HH_ICONS(source.icon, 'icon')}${source.label}`;

    if (source.kind === 'external') {
      button.setAttribute('aria-selected', 'false');
      button.setAttribute('aria-label', `Abrir ${source.label} en una pestaña nueva`);
      button.insertAdjacentHTML('beforeend', `<span class="tab-external">${ICONS.external}</span>`);
      button.disabled = !state.target;
      button.addEventListener('click', () => {
        if (!state.target) return;
        chrome.tabs.create({ url: source.build(state.target) });
      });
    } else {
      button.setAttribute('aria-selected', 'true');
    }

    els.tabs.appendChild(button);
  });
}

// ── Panel Resumen ──────────────────────────────────────────────────────────

function createSummaryPanel() {
  const section = document.createElement('section');
  section.className = 'panel summary-panel';
  section.dataset.key = 'summary';

  const source = SOURCES[0];
  const head = document.createElement('header');
  head.className = 'panel-head';

  const title = document.createElement('div');
  title.className = 'panel-title';
  title.innerHTML = `<span class="dot" style="--dot:${COLORS.summary}"></span>${window.HH_ICONS(source.icon, 'icon')}<h2>${source.label}</h2><span class="panel-desc">${source.description}</span>`;

  const actions = document.createElement('div');
  actions.className = 'panel-actions';

  const hostEl = document.createElement('span');
  hostEl.className = 'panel-host';

  const reloadButton = document.createElement('button');
  reloadButton.type = 'button';
  reloadButton.className = 'icon-btn';
  reloadButton.title = 'Volver a consultar';
  reloadButton.innerHTML = ICONS.reload;

  const linkEl = document.createElement('a');
  linkEl.className = 'icon-btn';
  linkEl.target = '_blank';
  linkEl.rel = 'noopener';
  linkEl.title = 'Abrir Whois en pestaña';
  linkEl.innerHTML = ICONS.external;

  const body = document.createElement('div');
  body.className = 'summary-body';

  reloadButton.addEventListener('click', () => loadSummary(summaryPanel, true));
  actions.append(hostEl, reloadButton, linkEl);
  head.append(title, actions);
  section.append(head, body);
  els.panels.appendChild(section);

  summaryPanel = { section, body, link: linkEl, host: hostEl };
  return summaryPanel;
}

function refreshPanels(force = false) {
  const hasTarget = Boolean(state.target);
  els.empty.classList.toggle('hidden', hasTarget);
  els.panels.classList.toggle('hidden', !hasTarget);
  renderTabs();

  if (!hasTarget) return;

  maybeAutoCaptureSecurityTrails(getRootDomain(state.target.hostname));
  summaryPanel.host.textContent = state.target.hostname;
  summaryPanel.host.title = state.target.href;
  summaryPanel.link.href = `https://www.whois.com/whois/${encodeURIComponent(getRootDomain(state.target.hostname))}`;
  loadSummary(summaryPanel, force);
}

// ── Resumen centralizado (RDAP + DNS + IP + certificados) ──────────────────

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

/**
 * Devuelve el objeto RDAP, o { notFound: true } si el registro confirma que
 * el dominio no existe (404 con errorCode 404, distinto de "sin servicio RDAP").
 */
async function fetchRdap(rootDomain) {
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let response;
      try {
        response = await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }

      if (response.status === 404) {
        const body = await response.json().catch(() => ({}));
        const noService = /No RDAP service is available/i.test(body.title || '');
        if (!noService) return { notFound: true };
        continue; // Este servidor no cubre el TLD: probar el siguiente
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/** Devuelve el estado DoH (3 = NXDOMAIN) junto con las respuestas. */
async function dnsStatus(name, type) {
  const query = `name=${encodeURIComponent(name)}&type=${type}`;
  try {
    return await fetchJson(`https://cloudflare-dns.com/dns-query?${query}`, {
      headers: { Accept: 'application/dns-json' }
    });
  } catch (e) {
    return await fetchJson(`https://dns.google/resolve?${query}`);
  }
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

const DAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_SHORT_ES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

/**
 * Tiempo transcurrido (o restante) en años, meses, semanas y días.
 * Misma lógica que usa whois_content.js en la página de Whois.
 */
function getRelativeTime(parsedDate) {
  const now = new Date();

  // Normalizar a medianoche para evitar diferencias por horas
  const d1 = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
  const d2 = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const isPast = d2 >= d1;
  const start = isPast ? d1 : d2;
  const end = isPast ? d2 : d1;

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonth.getDate();
    months--;
  }
  if (months < 0) {
    months += 12;
    years--;
  }

  const weeks = Math.floor(days / 7);
  days = days % 7;

  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mes' : 'meses'}`);
  if (weeks > 0) parts.push(`${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`);
  if (days > 0) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);

  if (!parts.length) return 'hoy';

  const diff = parts.length === 1
    ? parts[0]
    : parts.length === 2
      ? parts.join(' y ')
      : parts.slice(0, -1).join(', ') + ' y ' + parts[parts.length - 1];

  return isPast ? `hace ${diff}` : `en ${diff}`;
}

/**
 * Fecha con día de la semana antes de la fecha, seguida del tiempo relativo,
 * p. ej. "Martes 09/OCT/2007 · hace 19 años, 2 meses, 2 semanas y 1 día".
 */
function toCalendarDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // Componentes UTC para no desplazar el día por la zona horaria local
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function formatDate(value) {
  if (!value) return '—';
  const date = toCalendarDate(value);
  if (!date) return String(value);

  const dayName = DAYS_ES[date.getDay()];
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT_ES[date.getMonth()];
  return `${dayName} ${day}/${month}/${date.getFullYear()} · ${getRelativeTime(date)}`;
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

// Estados RDAP/EPP traducidos a español claro
const STATUS_ES = {
  'active': 'Activo',
  'ok': 'Activo',
  'client delete prohibited': 'Eliminación bloqueada por el registrador',
  'client transfer prohibited': 'Transferencia bloqueada por el registrador',
  'client update prohibited': 'Modificación bloqueada por el registrador',
  'client renew prohibited': 'Renovación bloqueada por el registrador',
  'client hold': 'Suspendido por el registrador',
  'server delete prohibited': 'Eliminación bloqueada por el registro',
  'server transfer prohibited': 'Transferencia bloqueada por el registro',
  'server update prohibited': 'Modificación bloqueada por el registro',
  'server renew prohibited': 'Renovación bloqueada por el registro',
  'server hold': 'Suspendido por el registro',
  'add period': 'Periodo inicial de registro',
  'auto renew period': 'Renovación automática en curso',
  'renew period': 'En periodo de renovación',
  'redemption period': 'En periodo de recuperación (caducado)',
  'pending delete': 'Pendiente de eliminación',
  'pending transfer': 'Transferencia en curso',
  'pending update': 'Modificación pendiente',
  'pending create': 'Registro pendiente'
};

function translateStatus(value) {
  const normalized = String(value || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return STATUS_ES[normalized] || value;
}

/** Prioridad visual de cada estado EPP/RDAP para que el más relevante se lea primero. */
function statusTone(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'active' || s === 'ok') return 'ok';
  if (s.includes('hold') || s === 'redemption period' || s === 'pending delete') return 'danger';
  if (s === 'renew period' || s.startsWith('pending ')) return 'warn';
  if (s === 'auto renew period' || s === 'add period') return 'info';
  return 'neutral';
}

const STATUS_TONE_ORDER = { danger: 0, warn: 1, ok: 2, info: 3, neutral: 4 };

/** Un chip independiente por estado, sin pegarse ni superponerse entre sí. */
function statusChipRow(statuses) {
  const sorted = [...statuses].sort((a, b) =>
    (STATUS_TONE_ORDER[statusTone(a)] ?? 9) - (STATUS_TONE_ORDER[statusTone(b)] ?? 9)
  );
  const row = document.createElement('div');
  row.className = 'chip-row status-chips';
  row.setAttribute('aria-label', 'Estados del dominio');
  sorted.forEach(raw => {
    const chip = document.createElement('span');
    chip.className = `chip-item status-chip tone-${statusTone(raw)}`;
    chip.textContent = translateStatus(raw);
    if (String(raw) !== chip.textContent) chip.title = String(raw);
    row.appendChild(chip);
  });
  return row;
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

const CARD_ICONS = {
  'Dominio': 'globe',
  'Alojamiento': 'server',
  'Correo': 'mail',
  'Certificados': 'badgeCheck',
  'Subdominios': 'network'
};

const PROVIDER_LOGO_DOMAIN = 's2.googleusercontent.com';

function providerLogoUrl(domain) {
  if (!domain) return '';
  return `https://${PROVIDER_LOGO_DOMAIN}/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

// Dominios de proveedores conocidos para mostrar su logo real
const PROVIDER_DOMAINS = {
  // Registradores
  'markmonitor': 'markmonitor.com',
  'dondominio': 'dondominio.com',
  'soluciones corporativas': 'dondominio.com',
  'spaceship': 'spaceship.com',
  'namecheap': 'namecheap.com',
  'godaddy': 'godaddy.com',
  'cloudflare': 'cloudflare.com',
  'gandi': 'gandi.net',
  'porkbun': 'porkbun.com',
  'tucows': 'tucows.com',
  'name.com': 'name.com',
  'ionos': 'ionos.com',
  '1&1': 'ionos.com',
  'arsys': 'arsys.es',
  'ovh': 'ovh.com',
  'dynadot': 'dynadot.com',
  'network solutions': 'networksolutions.com',
  'enom': 'enom.com',
  'epik': 'epik.com',
  'register.com': 'register.com',
  // Hosting / servidores
  'vercel': 'vercel.com',
  'netlify': 'netlify.com',
  'aws': 'aws.amazon.com',
  'amazon': 'amazon.com',
  'google cloud': 'cloud.google.com',
  'azure': 'azure.microsoft.com',
  'microsoft': 'microsoft.com',
  'digitalocean': 'digitalocean.com',
  'hostinger': 'hostinger.com',
  'siteground': 'siteground.com',
  'bluehost': 'bluehost.com',
  'fastly': 'fastly.com',
  // Correo
  'google workspace': 'google.com',
  'gmail': 'google.com',
  'microsoft 365': 'microsoft.com',
  'outlook': 'microsoft.com',
  'zoho': 'zoho.com',
  'proton': 'proton.me',
  'yandex': 'yandex.com',
  'mailgun': 'mailgun.com',
  'improvmx': 'improvmx.com',
  'sendgrid': 'sendgrid.com',
  'fastmail': 'fastmail.com',
  'privateemail': 'namecheap.com',
  // Emisores SSL
  "let's encrypt": 'letsencrypt.org',
  'isrg': 'letsencrypt.org',
  'google trust services': 'pki.goog',
  'digicert': 'digicert.com',
  'sectigo': 'sectigo.com',
  'globalsign': 'globalsign.com',
  'comodo': 'comodo.com'
};

function providerDomainFor(name) {
  if (!name) return '';
  const lower = String(name).toLowerCase();
  const key = Object.keys(PROVIDER_DOMAINS)
    .sort((a, b) => b.length - a.length)
    .find(k => lower.includes(k));
  return key ? PROVIDER_DOMAINS[key] : '';
}

function domainFromEmail(email) {
  const match = String(email || '').match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  return match ? match[1].toLowerCase() : '';
}

/** Llena un <dd> con texto, enlace o celda con logo de proveedor. */
function fillCell(dd, value) {
  if (value instanceof Node) {
    dd.appendChild(value);
    return;
  }
  const text = value == null || value === '' ? '—' : value;
  if (value && typeof value === 'object' && (value.logo || value.href)) {
    const wrap = document.createElement(value.href ? 'a' : 'span');
    wrap.className = value.href ? 'provider-cell provider-link' : 'provider-cell';
    if (value.href) {
      wrap.href = value.href;
      wrap.target = '_blank';
      wrap.rel = 'noopener';
      wrap.title = `Abrir ${value.href}`;
    }
    const img = document.createElement('img');
    img.className = 'provider-logo';
    img.src = value.logo;
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', () => img.remove());
    const label = document.createElement('span');
    label.textContent = value.text || '—';
    wrap.append(img, label);
    dd.appendChild(wrap);
  } else if (/^https?:\/\//.test(text)) {
    const a = document.createElement('a');
    a.href = text;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = text;
    a.className = 'card-link';
    dd.appendChild(a);
  } else {
    dd.textContent = text;
    if (typeof text === 'string' && text.includes('\n')) dd.classList.add('is-multiline');
  }
}

function providerCell(text, domain, href) {
  const resolved = domain || providerDomainFor(text);
  const logo = providerLogoUrl(resolved);
  return (logo || href) ? { logo, text, href } : text;
}

function createCard(title, rows) {
  const card = document.createElement('article');
  card.className = 'summary-card';

  const heading = document.createElement('h3');
  heading.innerHTML = `${window.HH_ICONS(CARD_ICONS[title] || 'globe', 'icon')}${title}`;
  card.appendChild(heading);

  const dl = document.createElement('dl');
  rows.forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    fillCell(dd, value);
    dl.append(dt, dd);
  });
  card.appendChild(dl);
  return card;
}

function skeletonLines(container, rows = 4) {
  for (let i = 0; i < rows; i += 1) {
    const row = document.createElement('div');
    row.className = 'sk-row';
    const label = document.createElement('span');
    label.className = 'skeleton sk-label';
    const value = document.createElement('span');
    value.className = 'skeleton sk-value';
    value.style.maxWidth = `${55 + ((i * 17) % 40)}%`;
    row.append(label, value);
    container.appendChild(row);
  }
}

function skeletonCard(title) {
  const card = document.createElement('article');
  card.className = title === 'Subdominios' ? 'summary-card full-width' : 'summary-card';
  const heading = document.createElement('h3');
  heading.innerHTML = `${window.HH_ICONS(CARD_ICONS[title] || 'globe', 'icon')}<span class="skeleton sk-title"></span>`;
  card.appendChild(heading);
  skeletonLines(card, 4);
  return card;
}

/** Estados de whois.com cuando no hay RDAP (las claves conservan el original). */
function fallbackStatuses(whoisFallback) {
  if (!whoisFallback) return [];
  const entry = Object.entries(whoisFallback)
    .find(([key]) => ['status', 'domain status', 'estado'].includes(key.trim().toLowerCase()));
  return entry ? String(entry[1]).split('\n').map(s => s.trim()).filter(Boolean) : [];
}

/** Resumen de salud del dominio, priorizado por severidad, para escaneo en un vistazo. */
function domainHealth(rdap, whoisFallback) {
  const raw = (rdap && rdap.statuses && rdap.statuses.length) ? rdap.statuses : fallbackStatuses(whoisFallback);
  const normalized = raw.map(s => String(s).toLowerCase().trim());
  const find = predicate => normalized.find(predicate);

  const critical = find(s => s.includes('hold') || s.includes('redemption') || s.includes('pending delete'));
  if (critical) {
    return { tone: 'danger', icon: 'alertCircle', title: 'Dominio no operativo', detail: translateStatus(critical) };
  }

  const attention = find(s => s === 'renew period' || s.startsWith('pending '));
  if (attention) {
    return { tone: 'warn', icon: 'alertCircle', title: 'Requiere atención', detail: translateStatus(attention) };
  }

  if (rdap && rdap.expires) {
    const expires = toCalendarDate(rdap.expires);
    const today = toCalendarDate(new Date());
    const days = expires ? Math.ceil((expires - today) / 86400000) : null;
    if (days !== null && days >= 0 && days <= 30) {
      return {
        tone: 'warn',
        icon: 'alertCircle',
        title: 'Caducidad próxima',
        detail: `Expira en ${days} ${days === 1 ? 'día' : 'días'}`
      };
    }
  }

  if (find(s => s === 'active' || s === 'ok')) {
    const autoRenew = Boolean(find(s => s === 'auto renew period'));
    return {
      tone: 'ok',
      icon: 'badgeCheck',
      title: autoRenew ? 'Activo · renovación automática' : 'Activo',
      detail: autoRenew
        ? 'El registrador renueva el dominio automáticamente'
        : 'Registro activo sin bloqueos críticos'
    };
  }

  if (find(s => s === 'auto renew period')) {
    return {
      tone: 'info',
      icon: 'badgeCheck',
      title: 'Renovación automática en curso',
      detail: 'El registro no informa un estado «active» explícito'
    };
  }

  return null;
}

function renderHealthBanner(body, health) {
  if (!health) return;
  const banner = document.createElement('div');
  banner.className = `summary-health tone-${health.tone}`;
  banner.setAttribute('role', 'status');
  banner.innerHTML = window.HH_ICONS(health.icon, 'icon');
  const copy = document.createElement('div');
  copy.className = 'summary-health-copy';
  const title = document.createElement('strong');
  title.textContent = health.title;
  const detail = document.createElement('span');
  detail.textContent = health.detail;
  copy.append(title, detail);
  banner.appendChild(copy);
  body.appendChild(banner);
}

function renderSummaryLoading(panel) {
  panel.body.innerHTML = '';
  const status = document.createElement('div');
  status.className = 'summary-status loading';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Consultando registro, DNS, alojamiento y correo…';
  panel.body.appendChild(status);

  const grid = document.createElement('div');
  grid.className = 'summary-grid';
  ['Dominio', 'Alojamiento', 'Correo', 'Certificados', 'Subdominios'].forEach(title => {
    grid.appendChild(skeletonCard(title));
  });
  panel.body.appendChild(grid);
}

function renderSummary(panel, data) {
  const { hostname, root, pathname, rdap, ips, ipInfo, ns, mx, txt, dmarc, whoisFallback, certsPromise, hostingInfo, st, notRegistered } = data;
  panel.body.innerHTML = '';

  if (notRegistered) {
    const alert = document.createElement('div');
    alert.className = 'summary-alert';
    alert.innerHTML = `${window.HH_ICONS('alertCircle', 'icon')}<span><strong>${root}</strong> no existe o no está registrado.</span>`;
    panel.body.appendChild(alert);
    return;
  }

  const path = pathname && pathname !== '/' ? pathname : '';
  const targetLabel = hostname === root
    ? `${hostname}${path}`
    : `${hostname}${path} · dominio ${root}`;
  const status = document.createElement('div');
  status.className = 'summary-status';
  status.setAttribute('aria-live', 'polite');
  status.textContent = `Información de ${targetLabel} · consultada ${new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
  panel.body.appendChild(status);

  renderHealthBanner(panel.body, domainHealth(rdap, whoisFallback));

  const grid = document.createElement('div');
  grid.className = 'summary-grid';

  // Dominio (registro)
  const domainRows = [];
  if (rdap) {
    domainRows.push(['Dominio', rdap.handle]);
    const registrar = rdap.registrar || 'No informado';
    const registrarDomain = providerDomainFor(registrar) || domainFromEmail(rdap.emails[0]);
    domainRows.push(['Registrador', providerCell(
      registrar,
      registrarDomain,
      registrarDomain ? `https://${registrarDomain}/` : ''
    )]);
    domainRows.push(['Creado', formatDate(rdap.created)]);
    domainRows.push(['Expira', formatDate(rdap.expires)]);
    domainRows.push(['Actualizado', formatDate(rdap.updated)]);
    if (rdap.statuses.length) domainRows.push(['Estado', statusChipRow(rdap.statuses)]);
    if (rdap.nameservers.length) domainRows.push(['Servidores DNS', rdap.nameservers.join('\n')]);
    if (rdap.emails.length) domainRows.push(['Contacto', rdap.emails.join('\n')]);
  } else if (root.toLowerCase().endsWith('.es')) {
    domainRows.push(['Registro', 'Red.es no ofrece RDAP ni WHOIS público por IP no autorizada']);
    domainRows.push(['Datos de alta/caducidad', 'Solo con captcha en el portal oficial']);
    domainRows.push(['Portal oficial', 'https://www.dominios.es/es']);
    domainRows.push(['Alternativa', 'Usa la pestaña Whois o DonDominio para consultar allí']);
  } else if (whoisFallback) {
    domainRows.push(['Fuente', 'whois.com (RDAP no disponible)']);
    Object.entries(whoisFallback).forEach(([label, value]) => {
      if (label.toLowerCase() === 'domain') return;
      const translated = translateWhoisLabel(label);
      const display = translated === 'Registrador'
        ? providerCell(value, providerDomainFor(value), providerDomainFor(value) ? `https://${providerDomainFor(value)}/` : '')
        : translated === 'Estado'
          ? statusChipRow(value.split('\n').map(s => s.trim()).filter(Boolean))
          : value;
      domainRows.push([translated, display]);
    });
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
    if (ipInfo.connection && ipInfo.connection.org) {
      hostingRows.push(['Proveedor', providerCell(ipInfo.connection.org, ipInfo.connection.domain)]);
    }
    if (ipInfo.connection && ipInfo.connection.asn) hostingRows.push(['ASN', `AS${ipInfo.connection.asn}`]);
    if (ipInfo.connection && ipInfo.connection.isp) hostingRows.push(['ISP', providerCell(ipInfo.connection.isp)]);
    const location = [ipInfo.city, ipInfo.region, ipInfo.country].filter(Boolean).join(', ');
    if (location) hostingRows.push(['Ubicación', location]);
  }
  if (hostingInfo && hostingInfo.server) hostingRows.push(['Servidor', providerCell(hostingInfo.server)]);
  hostingRows.push(['Servidores DNS', ns.length ? ns.join('\n') : 'Sin registros NS']);
  grid.appendChild(createCard('Alojamiento', hostingRows));

  // Correo
  const spf = txt.find(record => record.toLowerCase().startsWith('v=spf1'));
  const dmarcRecord = dmarc.find(record => record.toLowerCase().startsWith('v=dmarc1'));
  grid.appendChild(createCard('Correo', [
    ['Proveedor probable', providerCell(inferMailProvider(mx))],
    ['Registros MX', mx.length ? mx.join('\n') : 'Sin MX'],
    ['SPF', spf || 'Sin SPF'],
    ['DMARC', dmarcRecord || 'Sin DMARC']
  ]));

  // Certificados y Subdominios comparten la misma consulta de certificados
  appendCertificatesCard(grid, root, certsPromise, hostingInfo && hostingInfo.issuer);
  appendSubdomainsCard(grid, root, certsPromise, st && st.subdomains, hostname);
  appendHistoryCard(grid, st && st.history, root, st, ips);



  panel.body.appendChild(grid);
}

// ── Capturas guardadas de SecurityTrails ───────────────────────────────────

function getStoredItem(key) {
  return new Promise(resolve => {
    chrome.storage.local.get(key, items => resolve(items[key] || null));
  });
}

/** Dispara la captura automática en segundo plano (máximo una vez cada 30 min por dominio). */
function maybeAutoCaptureSecurityTrails(root) {
  if (!chrome.runtime || !chrome.runtime.sendMessage || !chrome.storage || !chrome.storage.local) return;
  const cacheKey = `hh.st.auto.${root}`;
  const subKey = `hh.st.subdomains.${root}`;
  const histKey = `hh.st.history.${root}`;
  const statusKey = `hh.st.status.${root}`;
  chrome.storage.local.get([cacheKey, subKey, histKey, statusKey], items => {
    const hasBoth = Boolean(items[subKey] && items[histKey]);
    const blocked = items[statusKey] && ['auth', 'blocked'].includes(items[statusKey].status);
    // 30 min si ya se capturó todo, 10 min si hay sesión caducada/bloqueo,
    // 3 min si falló o se cerró antes
    const cooldown = hasBoth ? 30 * 60 * 1000 : blocked ? 10 * 60 * 1000 : 3 * 60 * 1000;
    if (Date.now() - (items[cacheKey] || 0) < cooldown) return;
    chrome.storage.local.set({ [cacheKey]: Date.now() });
    chrome.runtime.sendMessage({ type: 'AUTO_ST', root }, () => { void chrome.runtime.lastError; });
  });
}

async function loadSecurityTrails(root) {
  const [subdomains, history, status] = await Promise.all([
    getStoredItem(`hh.st.subdomains.${root}`),
    getStoredItem(`hh.st.history.${root}`),
    getStoredItem(`hh.st.status.${root}`)
  ]);
  return { subdomains, history, status };
}

function formatShortDate(value) {
  const date = toCalendarDate(value);
  return date
    ? `${String(date.getDate()).padStart(2, '0')}/${MONTHS_SHORT_ES[date.getMonth()]}/${date.getFullYear()}`
    : String(value || '—');
}

/** Duración legible entre alta y última fecha de un registro del historial. */
function formatDuration(from, to) {
  const start = toCalendarDate(from);
  const end = toCalendarDate(to || new Date());
  if (!start || !end) return '—';
  if (end < start) return '—';
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  let days = end.getDate() - start.getDate();
  if (days < 0) {
    months -= 1;
    days += new Date(end.getFullYear(), end.getMonth(), 0).getDate();
  }
  if (months < 0) return '< 1 mes';
  const years = Math.floor(months / 12);
  const rem = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
  if (rem) parts.push(`${rem} ${rem === 1 ? 'mes' : 'meses'}`);
  if (!years && !rem) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);
  return parts.join(', ') || '—';
}

function appendHistoryCard(grid, history, root, st, currentIps = []) {
  const card = document.createElement('article');
  card.className = 'summary-card full-width';
  card.dataset.card = 'history';

  const items = history && Array.isArray(history.items) ? history.items : [];
  const hasStSubdomains = Boolean(st && st.subdomains && st.subdomains.items && st.subdomains.items.length);
  const liveIps = new Set(currentIps.map(ip => String(ip).toLowerCase()));

  const heading = document.createElement('h3');
  heading.innerHTML = `${window.HH_ICONS('history', 'icon')}Historial de hosts · ${root}<span class="sd-mini-count"></span>`;
  heading.querySelector('.sd-mini-count').textContent = items.length ? `${items.length} registros` : 'Sin datos';
  card.appendChild(heading);

  if (!items.length) {
    const status = st && st.status && st.status.status;
    const empty = document.createElement('div');
    empty.className = 'sd-empty';
    const message = document.createElement('div');
    if (hasStSubdomains) {
      message.textContent = `SecurityTrails no arrojó historial de registros A para ${root}.`;
    } else if (status === 'auth') {
      message.textContent = `La sesión de SecurityTrails caducó para ${root}: inicia sesión para capturar los datos.`;
    } else if (status === 'blocked') {
      message.textContent = `SecurityTrails bloqueó la captura automática (Cloudflare) para ${root}.`;
    } else if (status === 'empty') {
      message.textContent = `SecurityTrails no arrojó datos para ${root} (sin subdominios ni historial A).`;
    } else {
      message.textContent = `Aún no se pudo capturar información de SecurityTrails para ${root}.`;
    }
    empty.appendChild(message);
    if (!hasStSubdomains) {
      const link = document.createElement('a');
      link.className = 'card-link st-open';
      link.href = `https://securitytrails.com/list/apex_domain/${encodeURIComponent(root)}`;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = status === 'auth' ? 'Iniciar sesión en SecurityTrails' : 'Abrir SecurityTrails';
      empty.appendChild(link);
    }
    card.appendChild(empty);
    grid.appendChild(card);
    return;
  }

  // Ordenar por última fecha vista (ISO) de más reciente a más antiguo
  const sorted = [...items].sort((a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''));
  const isCurrent = (entry, index) => index === 0
    || (entry.ips || []).some(ip => liveIps.has(String(ip).toLowerCase()));
  const currentCount = sorted.filter(isCurrent).length;
  if (currentCount) {
    const mini = heading.querySelector('.sd-mini-count');
    mini.textContent = `${currentCount} vigente${currentCount === 1 ? '' : 's'} · ${sorted.length} registros`;
  }

  const head = document.createElement('div');
  head.className = 'hist-head';
  head.innerHTML = '<span>IPS</span><span>PROVEEDOR</span><span>RANGO</span><span>DURACIÓN</span>';
  card.appendChild(head);

  const list = document.createElement('ul');
  list.className = 'sd-list hist-list';
  const DEFAULT_ROWS = 5;
  let expanded = false;

  // Tamaño de cada grupo consecutivo del mismo proveedor
  const groupSizes = sorted.map((entry, i) => {
    const org = entry.org || '—';
    let size = 1;
    while (sorted[i + size] && (sorted[i + size].org || '—') === org) size += 1;
    return size;
  });

  const render = () => {
    list.innerHTML = '';
    sorted.slice(0, expanded ? sorted.length : DEFAULT_ROWS).forEach((entry, index) => {
      const ips = entry.ips || [];
      const active = isCurrent(entry, index);
      const org = entry.org || '—';
      const groupStart = index === 0 || (sorted[index - 1].org || '—') !== org;
      const li = document.createElement('li');
      li.className = `sd-item hist-item${active ? ' is-live' : ''}${groupStart && index > 0 ? ' hist-group-start' : ''}`;
      li.innerHTML = '<span class="sd-dot"></span><span class="sd-ip-cell"><span class="sd-ips"></span><span class="sd-badge"></span></span><span class="sd-org"></span><span class="sd-range"></span><span class="sd-duration"></span>';
      li.querySelector('.sd-ips').textContent = ips.join(' · ') || '—';
      const orgCell = li.querySelector('.sd-org');
      if (groupStart) {
        const orgDomain = providerDomainFor(org);
        if (orgDomain) {
          const img = document.createElement('img');
          img.className = 'provider-logo sd-org-logo';
          img.src = providerLogoUrl(orgDomain);
          img.alt = '';
          img.loading = 'lazy';
          img.addEventListener('error', () => img.remove());
          const label = document.createElement('span');
          label.textContent = org;
          orgCell.append(img, label);
        } else {
          orgCell.textContent = org;
        }
        const count = document.createElement('span');
        count.className = 'sd-org-count';
        count.textContent = String(groupSizes[index]);
        count.title = `${groupSizes[index]} registros de ${org}`;
        orgCell.appendChild(count);
      }
      li.querySelector('.sd-badge').textContent = active ? 'Vigente' : '';
      li.querySelector('.sd-range').textContent = [
        entry.firstSeen && formatShortDate(entry.firstSeen),
        entry.lastSeen && formatShortDate(entry.lastSeen)
      ].filter(Boolean).join(' → ') || '—';
      li.querySelector('.sd-duration').textContent = formatDuration(entry.firstSeen, entry.lastSeen);
      list.appendChild(li);
    });
  };
  render();
  card.appendChild(list);

  if (sorted.length > DEFAULT_ROWS) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sd-more';
    const updateLabel = () => {
      toggle.textContent = expanded
        ? 'Mostrar menos'
        : `Mostrar todos (${sorted.length})`;
      toggle.setAttribute('aria-expanded', String(expanded));
    };
    toggle.addEventListener('click', () => {
      expanded = !expanded;
      render();
      updateLabel();
    });
    updateLabel();
    card.appendChild(toggle);
  }

  grid.appendChild(card);
}

// ── Datos extra de hosting-checker.net (logo/servidor/emisor SSL) ──────────

async function fetchHostingChecker(hostname) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`https://hosting-checker.net/websites/${encodeURIComponent(hostname)}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');

    const info = { server: '', provider: '', issuer: '', providerDomain: '' };
    doc.querySelectorAll('dt').forEach(dt => {
      const key = dt.textContent.trim();
      const dd = dt.nextElementSibling;
      if (!dd || dd.tagName !== 'DD') return;
      const value = dd.textContent.trim();
      if (key === 'Server' && !info.server) info.server = value;
      if (key === 'Provider' && !info.provider) info.provider = value;
    });

    // Emisor SSL actual (Let's Encrypt, ISRG Root X2, etc.)
    const heading = [...doc.querySelectorAll('h3')].find(h => h.textContent.trim() === 'Certificate Issuer');
    if (heading && heading.parentElement) {
      const dl = heading.parentElement.querySelector('dl');
      if (dl) {
        const rows = {};
        dl.querySelectorAll('dt').forEach(dt => {
          const dd = dt.nextElementSibling;
          if (dd && dd.tagName === 'DD') rows[dt.textContent.trim()] = dd.textContent.trim();
        });
        const org = rows.Organization || '';
        const name = rows['Certificate Name'] || '';
        info.issuer = [org, name && org !== name ? `(${name})` : ''].filter(Boolean).join(' ').trim();
      }
    }

    return info;
  } finally {
    clearTimeout(timer);
  }
}

// ── Certificados (crt.sh, la misma fuente que usa Domain Digger) ───────────

/**
 * Obtiene certificados transparency log. crt.sh es la fuente principal, pero
 * suele responder 502/timeout; se reintenta y se usa Cert Spotter como respaldo.
 */
async function fetchCertificates(root) {
  const encoded = encodeURIComponent(root);
  const attempts = [
    { url: `https://crt.sh/?Identity=${encoded}&output=json`, source: 'crt.sh' },
    { url: `https://crt.sh/?q=${encoded}&output=json`, source: 'crt.sh' },
    { url: `https://crt.sh/?q=%25.${encoded}&output=json`, source: 'crt.sh' },
    { url: `https://api.certspotter.com/v1/issuances?domain=${encoded}&include_subdomains=true&expand=dns_names`, source: 'Cert Spotter' }
  ];

  let lastError;
  for (const attempt of attempts) {
    try {
      const data = await fetchJson(attempt.url, {}, 10000);
      if (Array.isArray(data)) return { items: data, source: attempt.source };
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

function summarizeCertificates(result, root) {
  const { items, source } = result;
  const names = new Set();
  const issuers = new Set();
  let latest = null;

  items.forEach(cert => {
    // crt.sh usa name_value (texto con saltos de línea); Cert Spotter usa dns_names (array)
    const rawNames = Array.isArray(cert.dns_names)
      ? cert.dns_names
      : String(cert.name_value || '').split(/\n/);

    rawNames.forEach(name => {
      const clean = String(name).trim().toLowerCase().replace(/^\*\./, '');
      if (clean && (clean === root || clean.endsWith(`.${root}`))) names.add(clean);
    });

    if (cert.issuer_name) issuers.add(cert.issuer_name);
    const stamp = Date.parse(cert.entry_timestamp || cert.not_before || '');
    if (!Number.isNaN(stamp) && (!latest || stamp > latest.stamp)) latest = { stamp, cert };
  });

  return { source, total: items.length, issuers: [...issuers], names: [...names].sort(), latest };
}

function appendCertificatesCard(grid, root, certsPromise, currentIssuer) {
  const card = document.createElement('article');
  card.className = 'summary-card';

  const heading = document.createElement('h3');
  heading.innerHTML = `${window.HH_ICONS('badgeCheck', 'icon')}Certificados`;

  const dl = document.createElement('dl');
  const sk = document.createElement('div');
  skeletonLines(sk, 3);
  card.append(heading, sk, dl);
  grid.appendChild(card);

  const addRow = (label, value) => {
    if (!value) return;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    fillCell(dd, value);
    dl.append(dt, dd);
  };

  const addChipRow = (label, values) => {
    if (!values || !values.length) return;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    const wrap = document.createElement('div');
    wrap.className = 'chip-row';
    values.forEach(value => {
      const item = document.createElement('span');
      item.className = 'chip-item';
      item.textContent = value;
      item.title = value;
      wrap.appendChild(item);
    });
    dd.appendChild(wrap);
    dl.append(dt, dd);
  };

  (certsPromise || fetchCertificates(root).catch(() => null))
    .then(result => {
      if (!card.isConnected) return; // El resumen ya se volvió a dibujar
      sk.remove();
      dl.innerHTML = '';
      if (!result) {
        addRow('Estado', 'No disponible (crt.sh y Cert Spotter no respondieron)');
        if (currentIssuer) addRow('Emisor SSL actual', providerCell(currentIssuer));
        return;
      }
      const info = summarizeCertificates(result, root);
      addRow('Fuente', info.source);
      if (currentIssuer) addRow('Emisor SSL actual', providerCell(currentIssuer));
      addRow('Certificados emitidos', String(info.total));
      if (info.latest) {
        addRow('Último emitido', formatDate(new Date(info.latest.stamp).toISOString()));
        addRow('Última expiración', formatDate(info.latest.cert.not_after));
      }
      if (info.issuers.length) addRow('Emisores', info.issuers.slice(0, 3).join(' · '));
    })
    .catch(() => {
      if (!card.isConnected) return;
      sk.remove();
      dl.innerHTML = '';
      addRow('Estado', 'No disponible (crt.sh y Cert Spotter no respondieron)');
      if (currentIssuer) addRow('Emisor SSL actual', providerCell(currentIssuer));
    });
}

// ── Subdominios en el Resumen (vigentes primero, estilo Domain Digger) ─────

async function fetchSubdomainCenter(root) {
  const data = await fetchJson(`https://api.subdomain.center/?domain=${encodeURIComponent(root)}`, {}, 12000);
  return Array.isArray(data) ? data : [];
}

/** HackerTarget hostsearch: DNS pasivo gratuito, devuelve "host,ip" por línea. */
async function fetchHackerTargetHostsearch(root) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`https://api.hackertarget.com/hostsearch/?q=${encodeURIComponent(root)}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    if (/error|api quota|valid key/i.test(text.slice(0, 120))) return [];
    const records = [];
    text.split(/\r?\n/).forEach(line => {
      const [host, ip] = line.split(',').map(s => s.trim().toLowerCase());
      if (host && host.endsWith(`.${root}`) && ip) records.push({ host, ip });
    });
    return records;
  } finally {
    clearTimeout(timer);
  }
}

function extractSubdomainsFromCerts(result, root) {
  if (!result || !Array.isArray(result.items)) return [];
  const found = [];
  result.items.forEach(cert => {
    const rawNames = Array.isArray(cert.dns_names)
      ? cert.dns_names
      : String(cert.name_value || '').split(/\n/);
    rawNames.forEach(name => {
      const clean = String(name).trim().toLowerCase().replace(/^\*\./, '');
      if (clean && clean.endsWith(`.${root}`)) found.push(clean);
    });
  });
  return found;
}

async function resolveLiveRecord(host) {
  for (const type of ['A', 'AAAA', 'CNAME']) {
    try {
      const data = await fetchJson(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
        { headers: { Accept: 'application/dns-json' } },
        5000
      );
      const answer = (data.Answer || []).find(a => a.type === 1 || a.type === 28 || a.type === 5);
      if (answer) return answer.data;
    } catch (e) {
      // Sin respuesta: se considera histórico
    }
  }
  return null;
}

/**
 * Una sola prueba HTTP(S) sin seguir redirecciones: el propio host responde
 * 2xx/3xx/4xx/5xx, o null si falla (TLS, red) o es solo un upgrade HTTP->HTTPS.
 */
async function probeUrl(url, expected, method) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      method,
      redirect: 'manual',
      credentials: 'omit',
      // Evita que Chrome abra el diálogo nativo de usuario/contraseña en hosts con Basic Auth
      headers: { Authorization: 'Basic Zm9vOmJhcg==' },
      signal: controller.signal
    });
    if (method === 'GET') response.body?.cancel().catch(() => {});
    if (response.type === 'opaqueredirect') return url.startsWith('https:') ? 302 : null;

    const status = response.status;
    if (status >= 300 && status < 400) {
      const location = response.headers.get('location');
      if (!location) return status;
      let resolved;
      try { resolved = new URL(location, url); } catch (e) { return status; }
      const sameRoot = getRootDomain(resolved.hostname.toLowerCase()) === getRootDomain(expected);
      // Por HTTP, un salto a HTTPS (upgrade de Cloudflare o redirect ajeno) no
      // prueba nada: solo cuenta si la consulta HTTPS al host realmente responde.
      if (url.startsWith('http:') && (resolved.protocol === 'https:' || !sameRoot)) return null;
    }
    // Cualquier 3xx devuelto por el host por HTTPS (aunque apunte a Notion o
    // al apex) demuestra que el subdominio sí está activo.
    return status;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Comprueba si el host responde realmente por HTTP(S).
 * Usa HEAD y, si falla o no es concluyente, repite con GET antes de darlo por caído.
 * Devuelve el código HTTP confirmado, o null si no respondió ningún esquema.
 */
async function checkHttpStatus(host) {
  const expected = host.toLowerCase();
  for (const scheme of ['https', 'http']) {
    const url = `${scheme}://${host}/`;
    const head = await probeUrl(url, expected, 'HEAD');
    if (head !== null && isHttpAlive(head)) return head;
    const get = await probeUrl(url, expected, 'GET');
    if (get !== null) return get;
    if (head !== null) return head;
  }
  return null;
}

/** Solo se considera vigente si hay una respuesta HTTP confirmada y no es 404/410 ni 5xx. */
function isHttpAlive(status) {
  return status !== null && status !== undefined && ((status < 400) || status === 401 || status === 403);
}

function normalizeHost(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^\*\./, '')
    .replace(/\.$/, '');
}

function appendSubdomainsCard(grid, root, certsPromise, stSubdomains, currentHost = '') {
  const card = document.createElement('article');
  card.className = 'summary-card full-width';
  card.dataset.card = 'subdomains';

  const heading = document.createElement('h3');
  heading.innerHTML = `${window.HH_ICONS('network', 'icon')}Subdominios<span class="sd-mini-count"></span>`;
  const count = heading.querySelector('.sd-mini-count');

  const filter = document.createElement('input');
  filter.type = 'search';
  filter.className = 'sd-filter';
  filter.placeholder = 'Filtrar subdominios…';
  filter.spellcheck = false;

  const sk = document.createElement('div');
  for (let i = 0; i < 4; i += 1) {
    const row = document.createElement('div');
    row.className = 'sk-row';
    const label = document.createElement('span');
    label.className = 'skeleton sk-label';
    const value = document.createElement('span');
    value.className = 'skeleton sk-value';
    value.style.maxWidth = `${45 + i * 12}%`;
    row.append(label, value);
    sk.appendChild(row);
  }

  const list = document.createElement('ul');
  list.className = 'sd-list';

  card.append(heading, filter, sk, list);
  grid.appendChild(card);

  let currentRows = [];

  const render = (rows) => {
    currentRows = rows;
    const needle = filter.value.trim().toLowerCase();
    const seen = new Set();
    const filtered = (needle ? rows.filter(r => r.host.includes(needle)) : rows)
      .filter(r => !seen.has(r.host) && seen.add(r.host));
    list.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('li');
      empty.className = 'sd-empty';
      empty.textContent = needle ? 'Ningún subdominio coincide con el filtro.' : 'No se encontraron subdominios.';
      list.appendChild(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    filtered.forEach(row => {
      const li = document.createElement('li');
      li.className = `sd-item${row.live ? ' is-live' : ''}`;
      li.innerHTML = `<span class="sd-dot"></span><span class="sd-name"></span><span class="sd-ip"></span><span class="sd-ns"></span>${row.live ? '<span class="sd-badge">Vigente</span>' : ''}<a class="icon-btn" target="_blank" rel="noopener"></a>`;
      li.querySelector('.sd-name').textContent = row.host;
      const httpError = row.http !== null && row.http !== undefined && !isHttpAlive(row.http);
      const unverified = !row.checked && Boolean(row.ip);
      const detail = httpError
        ? `HTTP ${row.http}`
        : unverified
          ? 'Sin verificar'
          : (!row.live && row.ip ? 'Sin respuesta HTTP' : '');
      li.querySelector('.sd-ip').textContent = [row.ip, detail].filter(Boolean).join(' · ');
      if (httpError) li.title = `El subdominio resuelve DNS pero responde HTTP ${row.http}`;
      else if (unverified) li.title = 'Fuera del límite de verificación HTTP; no se cuenta como vigente';
      else if (!row.live && row.ip) li.title = 'Resuelve DNS pero no respondió por HTTPS ni HTTP (error TLS o caído)';
      const nsEl = li.querySelector('.sd-ns');
      if (row.ns && row.ns.length) {
        nsEl.textContent = `NS: ${row.ns.join(' · ')}`;
        nsEl.title = row.ns.join('\n');
      }
      const link = li.querySelector('a');
      link.href = `https://${row.host}`;
      link.title = `Abrir ${row.host}`;
      link.innerHTML = ICONS.external;
      // Clic en cualquier parte de la fila abre el subdominio en pestaña nueva
      li.addEventListener('click', (event) => {
        if (event.target.closest('a')) return; // El enlace ya lo abre
        chrome.tabs.create({ url: `https://${row.host}` });
      });
      fragment.appendChild(li);
    });
    list.appendChild(fragment);
  };

  filter.addEventListener('input', () => render(currentRows));

  Promise.all([
    fetchSubdomainCenter(root).catch(() => []),
    fetchHackerTargetHostsearch(root).catch(() => []),
    (certsPromise || fetchCertificates(root).catch(() => null)).then(r => extractSubdomainsFromCerts(r, root)).catch(() => []),
    dnsQuery(root, 'NS').catch(() => [])
  ]).then(([center, hostsearch, certNames, rootNs]) => {
    if (!card.isConnected) return;
    sk.remove();
    const apex = normalizeHost(root);
    const rootNsSet = new Set(rootNs.map(n => String(n).toLowerCase().replace(/\.$/, '')));
    const stItems = stSubdomains && Array.isArray(stSubdomains.items) ? stSubdomains.items : [];
    const knownIps = new Map(hostsearch.map(r => [normalizeHost(r.host), r.ip]));
    const stByHost = new Map(stItems.map(r => [normalizeHost(r.host), r]));
    // Unificar todas las fuentes antes de deduplicar: sin mayúsculas, punto
    // final ni comodines, para que el mismo host no aparezca dos veces.
    const candidates = [...new Set([
      ...stItems.map(r => r.host),
      ...center,
      ...hostsearch.map(r => r.host),
      ...certNames
    ].map(normalizeHost))].filter(h =>
      h && h.endsWith(`.${apex}`) && h !== apex && h !== normalizeHost(currentHost)
    ).sort();
    if (!candidates.length) {
      count.textContent = 'Sin subdominios';
      return;
    }

    const LIMIT = 120;
    // Primero los que ya tienen IP/hosting en fuentes pasivas, para no dejar
    // subdominios activos sin verificar por estar al final del alfabeto.
    const hasPassive = host => knownIps.has(host) || Boolean(stByHost.get(host) && stByHost.get(host).hosting);
    const toCheck = [...candidates]
      .sort((a, b) => Number(hasPassive(b)) - Number(hasPassive(a)) || a.localeCompare(b))
      .slice(0, LIMIT);
    // Solo se marca «Vigente» tras verificar HTTP real; las fuentes pasivas
    // aportan la IP, no garantizan que el sitio siga respondiendo.
    const rows = candidates.map(host => {
      const st = stByHost.get(host);
      return {
        host,
        live: false,
        ip: knownIps.get(host) || (st && st.hosting) || '',
        http: null,
        ns: [],
        checked: false
      };
    });
    const byHost = new Map(rows.map(r => [r.host, r]));
    let next = 0;
    let done = 0;

    async function worker() {
      while (next < toCheck.length && card.isConnected) {
        const host = toCheck[next++];
        const row = byHost.get(host);
        const ip = await resolveLiveRecord(host);
        if (ip) row.ip = ip;

        // Verificación HTTP real para descartar DNS comodín, 404/5xx y fallos TLS,
        // incluso si una fuente pasiva ya había confirmado DNS/IP (pueden estar obsoletos).
        const [status, nsRecords] = await Promise.all([
          checkHttpStatus(host),
          dnsQuery(host, 'NS').catch(() => [])
        ]);
        // Solo NS propios del subdominio (delegación), no los heredados del apex
        row.ns = nsRecords.filter(n => !rootNsSet.has(String(n).toLowerCase().replace(/\.$/, '')));
        row.checked = true;
        row.http = status;
        row.live = Boolean(ip) && isHttpAlive(status);

        done += 1;
        if (!card.isConnected) return;
        rows.sort((a, b) => (b.live - a.live) || a.host.localeCompare(b.host));
        render(rows);
        count.textContent = `${rows.filter(r => r.live).length} vigentes · verificando ${done}/${toCheck.length}`;
      }
    }

    Promise.all(Array.from({ length: 10 }, worker)).then(() => {
      if (!card.isConnected) return;
      count.textContent = `${rows.filter(r => r.live).length} vigentes de ${rows.length} · DNS + HTTP`;
    });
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
    dnsStatus(hostname, 'A'),
    dnsQuery(hostname, 'AAAA'),
    dnsQuery(root, 'NS'),
    dnsQuery(root, 'MX'),
    dnsQuery(root, 'TXT'),
    dnsQuery(`_dmarc.${root}`, 'TXT')
  ]);

  if (requestId !== summaryRequestId) return; // Otra consulta más reciente tomó el control

  const valueOr = (result, fallback) => (result.status === 'fulfilled' ? result.value : fallback);
  const rdapRaw = valueOr(results[0], null);
  const notRegistered = Boolean(rdapRaw && rdapRaw.notFound);
  const rdap = rdapRaw && !rdapRaw.notFound ? extractRdapInfo(rdapRaw) : null;
  const a = (valueOr(results[1], { Answer: [] }).Answer || []).map(answer => answer.data);
  const nxDomain = valueOr(results[1], {}).Status === 3;
  const aaaa = valueOr(results[2], []);
  const ns = valueOr(results[3], []);
  const mx = valueOr(results[4], []);
  const txt = valueOr(results[5], []).map(cleanTxt);
  const dmarc = valueOr(results[6], []).map(cleanTxt);
  const ips = [...a, ...aaaa];

  // Consultas largas en paralelo, compartidas entre las tarjetas del Resumen
  const certsPromise = fetchCertificates(root).catch(() => null);
  const firstIp = ips[0];
  if (notRegistered) {
    renderSummary(panel, { hostname, root, pathname: targetUrl.pathname, notRegistered: true });
    panel.body.dataset.loaded = '1';
    return;
  }

  const [ipInfo, whoisFallback, hostingInfo, st] = await Promise.all([
    firstIp ? fetchIpInfo(firstIp).catch(() => null) : Promise.resolve(null),
    (rdap || root.endsWith('.es') || nxDomain) ? Promise.resolve(null) : fetchWhoisComFallback(root).catch(() => null),
    fetchHostingChecker(hostname).catch(() => null),
    loadSecurityTrails(root).catch(() => ({ subdomains: null, history: null }))
  ]);

  if (requestId !== summaryRequestId) return;

  lastSummaryData = { hostname, root, pathname: targetUrl.pathname, rdap, ips, a, aaaa, ipInfo, ns, mx, txt, dmarc, whoisFallback, certsPromise, hostingInfo, st, notRegistered: nxDomain && !ns.length && !mx.length && !ips.length };
  renderSummary(panel, lastSummaryData);
  panel.body.dataset.loaded = '1';
}

// ── Ventana agrupada ───────────────────────────────────────────────────────

async function openGroupedWindow() {
  if (!state.target) {
    els.input.focus();
    return;
  }

  const urls = SOURCES
    .filter(s => s.kind === 'external')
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
  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem(STORAGE_KEY_THEME) || 'dark';
  } catch (e) {
    // Almacenamiento no disponible
  }
  applyTheme(savedTheme);

  createSummaryPanel();

  const fromQuery = new URLSearchParams(location.search).get('target');
  const fromHash = location.hash.startsWith('#/')
    ? decodeURIComponent(location.hash.slice(2))
    : '';
  const savedUrl = normalizeTarget(loadSavedTarget() || '');
  // Al recargar #/<dominio>, recupera la URL completa guardada si coincide con la ruta
  const initial = normalizeTarget(fromQuery || '')
    || (fromHash && savedUrl && getRootDomain(savedUrl.hostname) === fromHash ? savedUrl : null)
    || normalizeTarget(fromHash || (savedUrl && savedUrl.href) || '');
  if (initial) {
    state.target = initial;
    els.input.value = initial.href;
    document.title = `HostHunter · ${initial.hostname}`;
    setCleanRoute(initial);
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
    document.title = `HostHunter · ${url.hostname}`;
    saveTarget(url.href);
    setCleanRoute(url);
    refreshPanels();
  });

  els.input.addEventListener('input', () => els.input.classList.remove('invalid'));
  els.openWindow.addEventListener('click', openGroupedWindow);

  els.reloadExtension.addEventListener('click', () => chrome.runtime.reload());

  els.toggleTheme.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  // Refrescar la solicitud actual cuando el usuario vuelve a pulsar la acción de la extensión
  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== 'HH_REFRESH') return;
    if (!state.target || !summaryPanel) return;
    refreshPanels(true);
  });

  // Actualizar SOLO Subdominios e Historial cuando llega una captura de
  // SecurityTrails, sin recargar el resto del Resumen
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !state.target || !summaryPanel || summaryPanel.body.dataset.loaded !== '1') return;
    const root = getRootDomain(state.target.hostname);
    const subKey = `hh.st.subdomains.${root}`;
    const histKey = `hh.st.history.${root}`;
    const statusKey = `hh.st.status.${root}`;
    const relevant = (subKey in changes && changes[subKey].newValue)
      || (histKey in changes && changes[histKey].newValue)
      || (statusKey in changes);
    if (!relevant) return;

    const grid = summaryPanel.body.querySelector('.summary-grid');
    if (!grid) return;

    grid.querySelector('[data-card="subdomains"]')?.remove();
    grid.querySelector('[data-card="history"]')?.remove();

    loadSecurityTrails(root).then(st => {
      if (!grid.isConnected) return;
      const certs = lastSummaryData && lastSummaryData.root === root ? lastSummaryData.certsPromise : null;
      appendSubdomainsCard(grid, root, certs, st && st.subdomains,
        lastSummaryData && lastSummaryData.root === root ? lastSummaryData.hostname : '');
      appendHistoryCard(grid, st && st.history, root, st,
        lastSummaryData && lastSummaryData.root === root ? lastSummaryData.ips : []);
    });
  });
})();
