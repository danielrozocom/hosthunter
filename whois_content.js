/**
 * Content script to format dates on whois.com WHOIS lookup pages.
 * Displays dates in Spanish format (e.g., Lunes 01/ENE/2000) and calculates relative time.
 */

function formatDateSpanish(date) {
  const daysOfWeek = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const months = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  
  const dayName = daysOfWeek[date.getDay()];
  const day = String(date.getDate()).padStart(2, '0');
  const monthName = months[date.getMonth()];
  const year = date.getFullYear();
  
  return `${dayName} ${day}/${monthName}/${year}`;
}

function getRelativeTime(parsedDate) {
  const now = new Date();
  
  // Normalize both dates to midnight local time to avoid sub-day discrepancies
  const d1 = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
  const d2 = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const isPast = d2 >= d1;
  const start = isPast ? d1 : d2;
  const end = isPast ? d2 : d1;

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    // Borrow days from previous month of end date
    const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonth.getDate();
    months--;
  }
  if (months < 0) {
    months += 12;
    years--;
  }

  let weeks = Math.floor(days / 7);
  days = days % 7;

  let parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mes' : 'meses'}`);
  if (weeks > 0) parts.push(`${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`);
  if (days > 0) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);

  if (parts.length === 0) {
    return "hoy";
  }

  let diffString = "";
  if (parts.length === 1) {
    diffString = parts[0];
  } else if (parts.length === 2) {
    diffString = parts.join(' y ');
  } else {
    diffString = parts.slice(0, -1).join(', ') + ' y ' + parts[parts.length - 1];
  }

  return isPast ? `hace ${diffString}` : `en ${diffString}`;
}

function formatWhoisDates() {
  const rows = document.querySelectorAll('.df-row');
  if (rows.length === 0) return;

  const targetLabels = ['registered on', 'expires on', 'updated on'];

  rows.forEach(row => {
    const labelEl = row.querySelector('.df-label');
    const valueEl = row.querySelector('.df-value');

    if (!labelEl || !valueEl) return;

    // Avoid reprocessing the same elements
    if (valueEl.dataset.processed) return;

    const labelText = labelEl.textContent.trim().toLowerCase().replace(':', '');
    if (targetLabels.includes(labelText)) {
      const originalText = valueEl.textContent.trim();
      
      // Parse YYYY-MM-DD format
      const match = originalText.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (match) {
        const year = parseInt(match[1], 10);
        const month = parseInt(match[2], 10) - 1; // 0-indexed month
        const day = parseInt(match[3], 10);

        const date = new Date(year, month, day);
        if (!isNaN(date.getTime())) {
          const formattedDate = formatDateSpanish(date);
          const relativeTime = getRelativeTime(date);

          // Mark as processed
          valueEl.dataset.processed = "true";
          valueEl.innerHTML = `${formattedDate} <span style="font-size: 0.85em; color: #555; background-color: #f1f3f5; padding: 2px 6px; border-radius: 4px; margin-left: 8px; font-weight: 500; display: inline-block;">${relativeTime}</span>`;
        }
      }
    }
  });
}

// Run format immediately on script injection
formatWhoisDates();

// Observe mutations in case data blocks are updated/reloaded (e.g. clicking the refresh button)
const observer = new MutationObserver(() => {
  formatWhoisDates();
});

const targetContainer = document.querySelector('main') || document.body;
observer.observe(targetContainer, {
  childList: true,
  subtree: true
});
