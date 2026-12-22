// Shared formatting helpers (Indian number format, dd/mm/yyyy dates).

export function inr(value, decimals = 2) {
  const n = Number(value) || 0;
  return `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

// Compact rupees for KPI tiles: ₹1.2L, ₹3.4Cr, ₹12,345
export function inrCompact(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  return inr(n, 0);
}

export function num(value) {
  return (Number(value) || 0).toLocaleString("en-IN");
}

// Accepts ISO strings and SQLite "YYYY-MM-DD HH:MM:SS" (local time).
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(s) ? s.replace(" ", "T") : s);
  return isNaN(d) ? null : d;
}

const pad = (n) => String(n).padStart(2, "0");

export function fmtDate(value) {
  const d = parseDate(value);
  if (!d) return "";
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function fmtTime(value) {
  const d = parseDate(value);
  if (!d) return "";
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${ampm}`;
}

export function fmtDateTime(value) {
  const d = parseDate(value);
  if (!d) return "";
  return `${fmtDate(d)}, ${fmtTime(d)}`;
}

// Expiry dates are stored as YYYY-MM-DD; displayed as DD-MM-YYYY.
export function fmtExpiry(value) {
  if (!value) return "";
  const [y, m, d] = String(value).split("-");
  if (!y || !m || !d) return String(value);
  return `${d}-${m}-${y}`;
}

export function daysUntil(dateStr) {
  const d = parseDate(dateStr);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const LOW_STOCK_THRESHOLD = 10;
export const EXPIRY_WARN_DAYS = 90;
