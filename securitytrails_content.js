/**
 * Captura los resultados que SecurityTrails muestra en el navegador del usuario.
 *
 * securitytrails.com protege sus endpoints con Cloudflare, así que la extensión
 * no puede consultarlos directamente. Cuando el usuario abre la pestaña
 * "SecurityTrails" (o navega allí), este content script lee las tablas ya
 * renderizadas y las envía al panel Resumen.
 */
(() => {
  let lastFingerprint = '';
  let lastStatus = '';
  let timer = null;

  // Normaliza "2026-12-21 (3 days)" a "2026-12-21" (ISO 8601)
  const isoDate = (value) => (String(value || '').match(/\d{4}-\d{2}-\d{2}/) || [''])[0];

  function rootFromPath() {
    const match = location.pathname.match(/\/(?:list\/apex_domain|domain)\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1]).toLowerCase() : '';
  }

  /** Distingue login / sesión caída / bloqueo de Cloudflare de una página sin datos. */
  function detectBlockedPage() {
    const title = (document.title || '').toLowerCase();
    const body = (document.body && document.body.innerText || '').slice(0, 1500).toLowerCase();
    const path = location.pathname.toLowerCase();
    if (path.includes('/login') || path.includes('/sign_in') || path.includes('/users/sign_in')
      || title.includes('log in') || title.includes('sign in')
      || body.includes('session expired') || body.includes('sign in to continue')) return 'auth';
    if (title.includes('just a moment') || title.includes('attention required')
      || body.includes('checking your browser') || body.includes('enable javascript and cookies')
      || body.includes('ddos protection by cloudflare')) return 'blocked';
    return '';
  }

  function send(message) {
    try {
      if (!chrome.runtime || !chrome.runtime.id) return;
      chrome.runtime.sendMessage(message, () => { void chrome.runtime.lastError; });
    } catch (e) {
      // Extensión recargada: content script huérfano
    }
  }

  function parseTable() {
    const path = location.pathname;
    const table = document.querySelector('table.ui-table');
    if (!table) return null;

    const rows = [...table.querySelectorAll('tbody tr')];
    if (!rows.length) return null;

    // 1) Listado de subdominios: /list/apex_domain/<dominio>
    const apexMatch = path.match(/\/list\/apex_domain\/([^/?#]+)/i);
    if (apexMatch) {
      const root = decodeURIComponent(apexMatch[1]).toLowerCase();
      const items = rows.map(tr => {
        const cells = [...tr.querySelectorAll('td')].map(td => td.innerText.trim());
        const link = tr.querySelector('a.link');
        const host = (link ? link.textContent.trim() : cells[0]).toLowerCase();
        return {
          host,
          hosting: cells[2] && cells[2] !== '‐' && cells[2] !== '-' ? cells[2] : '',
          mail: cells[3] && cells[3] !== '‐' && cells[3] !== '-' ? cells[3] : ''
        };
      }).filter(item => item.host);
      return items.length ? { type: 'SECURITYTRAILS_SUBDOMAINS', root, items } : null;
    }

    // 2) Historial de registros A: /domain/<dominio>/history/a
    const historyMatch = path.match(/\/domain\/([^/?#]+)\/history\/a/i);
    if (historyMatch) {
      const root = decodeURIComponent(historyMatch[1]).toLowerCase();
      const items = rows.map(tr => {
        const cells = [...tr.querySelectorAll('td')];
        const ips = [...cells[0].querySelectorAll('a')].map(a => a.textContent.trim());
        return {
          ips,
          org: (cells[1]?.innerText || '').trim(),
          firstSeen: isoDate(cells[2]?.innerText),
          lastSeen: isoDate(cells[3]?.innerText),
          duration: (cells[4]?.innerText || '').trim()
        };
      }).filter(item => item.ips.length);
      return items.length ? { type: 'SECURITYTRAILS_HISTORY', root, items: items.slice(0, 100) } : null;
    }

    return null;
  }

  function check() {
    const blocked = detectBlockedPage();
    if (blocked) {
      if (lastStatus === blocked) return;
      lastStatus = blocked;
      send({ type: 'SECURITYTRAILS_STATUS', status: blocked, root: rootFromPath() });
      return;
    }

    const result = parseTable();
    if (!result) {
      // Página real de SecurityTrails pero sin filas: confirma "sin datos"
      const root = rootFromPath();
      if (root && lastStatus !== 'empty') {
        lastStatus = 'empty';
        send({ type: 'SECURITYTRAILS_STATUS', status: 'empty', root });
      }
      return;
    }

    lastStatus = '';
    const fingerprint = `${result.type}|${result.root}|${result.items.length}|${JSON.stringify(result.items[0])}`;
    if (fingerprint === lastFingerprint) return;
    lastFingerprint = fingerprint;
    send(result);
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(check, 800);
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  schedule();
})();
