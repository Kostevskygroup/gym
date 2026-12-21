// Календарь тренировок: месяц по неделям (с понедельника), в каждом дне — какие тренировки сделаны.
// Без DOM — проверяется тестами (tests/calendar.test.js).
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const DAYS_IN_WEEK = 7;

// '2026-12-03' → '3 декабря'.
export const dayTitle = key => {const [, m, d] = key.split('-').map(Number); return `${d} ${MONTHS_OF[m - 1]}`;};

// Дата по местному времени телефона: '2026-12-03'.
export const dayKey = d => {const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;};

// Месяц со сдвигом от текущего: shift = -1 — прошлый.
export function monthAt(now, shift = 0) {
  const d = new Date(now.getFullYear(), now.getMonth() + shift, 1);
  return {y: d.getFullYear(), m: d.getMonth()};
}

// {title, weeks: [[ячейка|null × 7]], count} — ячейка: {d, key, wos, today}.
export function monthGrid(y, m, sessions, now = new Date()) {
  const byDay = new Map();
  sessions.forEach(s => {const k = dayKey(s.date); byDay.set(k, [...(byDay.get(k) || []), s.wo]);});
  const first = (new Date(y, m, 1).getDay() + 6) % DAYS_IN_WEEK, days = new Date(y, m + 1, 0).getDate(), today = dayKey(now);
  const cells = [...Array(first).fill(null), ...Array.from({length: days}, (_, i) => {
    const key = dayKey(new Date(y, m, i + 1));
    return {d: i + 1, key, wos: byDay.get(key) || [], today: key === today};
  })];
  while (cells.length % DAYS_IN_WEEK) cells.push(null);
  const weeks = Array.from({length: cells.length / DAYS_IN_WEEK}, (_, i) => cells.slice(i * DAYS_IN_WEEK, (i + 1) * DAYS_IN_WEEK));
  return {title: `${MONTHS[m]} ${y}`, weeks, count: cells.reduce((a, c) => a + (c ? c.wos.length : 0), 0)};
}
