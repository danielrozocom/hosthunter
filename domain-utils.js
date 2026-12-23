/**
 * Utilidades de dominio compartidas entre el service worker (background.js)
 * y el panel unificado (dashboard.js).
 */

/**
 * Devuelve el dominio raíz (apex domain) de un hostname.
 * Ej: www.ejemplo.com -> ejemplo.com, sub.ejemplo.edu.co -> ejemplo.edu.co
 */
function getRootDomain(hostname) {
  const parts = hostname.split('.');
  if (parts.length <= 2) return hostname;

  // Lista de dominios de segundo nivel comunes para ccTLDs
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

  // Si es un ccTLD y un SLD común, el dominio tiene 3 partes (ej. ejemplo.edu.co)
  if (ccTLDs.has(last) && slds.has(secondLast)) {
    return parts.slice(-3).join('.');
  }

  // En caso contrario, es un dominio de 2 partes (ej. ejemplo.com)
  return parts.slice(-2).join('.');
}
