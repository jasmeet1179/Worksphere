// Dates are kept as text like "2026-12-15" so timezones can never shift a day.

const parseKey = (key) => new Date(`${key}T00:00:00Z`);
const toKey = (d) => d.toISOString().slice(0, 10);

export function todayKey() {
  const n = new Date();
  const pad = (x) => String(x).padStart(2, '0');
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; // the local date
}

export function addDays(key, n) {
  const d = parseKey(key);
  d.setUTCDate(d.getUTCDate() + n);
  return toKey(d);
}

export function addMonths(key, n) {
  const d = parseKey(key);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  return toKey(d);
}

// Monday of the week that contains this day
export function startOfWeek(key) {
  const dow = parseKey(key).getUTCDay(); // 0 = Sunday
  return addDays(key, -((dow + 6) % 7));
}

export function monthOf(key) {
  return key.slice(0, 7); // "2026-12"
}

// The 42 days (6 weeks) shown in a month grid
export function monthGrid(key) {
  const first = `${monthOf(key)}-01`;
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function weekDays(key) {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

// The date range the backend must return for the current view
export function rangeFor(view, key) {
  if (view === 'month') {
    const g = monthGrid(key);
    return { from: g[0], to: g[41] };
  }
  if (view === 'week') {
    const w = weekDays(key);
    return { from: w[0], to: w[6] };
  }
  return { from: key, to: key };
}

export function stepDate(view, key, direction) {
  if (view === 'month') return addMonths(key, direction);
  if (view === 'week') return addDays(key, 7 * direction);
  return addDays(key, direction);
}

const fmt = (key, options) =>
  parseKey(key).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });

export function titleFor(view, key) {
  if (view === 'month') return fmt(key, { month: 'long', year: 'numeric' });
  if (view === 'week') {
    const w = weekDays(key);
    return `${fmt(w[0], { month: 'short', day: 'numeric' })} - ${fmt(w[6], { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }
  return fmt(key, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export const dayNumber = (key) => Number(key.slice(8, 10));
export const dayLabel = (key) => fmt(key, { weekday: 'short', day: 'numeric' });
export const dayOfTask = (dueDate) => String(dueDate).slice(0, 10);