// Календарь тренировок на главном экране программы по кругу.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthGrid, monthAt, dayKey, dayTitle} from '../js/calendar.js';

const at = (y, m, d, h = 12) => new Date(y, m, d, h).toISOString();

test('month grid starts on Monday and marks the days with workouts', () => {
  const ss = [{date: at(2026, 11, 3), wo: 'Неделя 1 · Низ'}, {date: at(2026, 11, 3, 19), wo: 'Неделя 1 · Верх и ягодицы'}, {date: at(2026, 10, 30), wo: 'Неделя 2 · Низ'}];
  const g = monthGrid(2026, 11, ss, new Date(2026, 11, 21));
  assert.equal(g.title, 'декабрь 2026');
  assert.deepEqual(g.weeks[0].slice(0, 2), [null, {d: 1, key: '2026-12-01', wos: [], today: false}], '1 декабря 2026 — вторник');
  assert.ok(g.weeks.every(w => w.length === 7));
  const d3 = g.weeks.flat().find(c => c && c.d === 3);
  assert.deepEqual(d3.wos, ['Неделя 1 · Низ', 'Неделя 1 · Верх и ягодицы']);
  assert.equal(g.count, 2, 'две тренировки в один день — две; ноябрьская не считается');
  assert.equal(g.weeks.flat().find(c => c && c.today).d, 21);
});

test('months go back across the year; day titles are in the genitive', () => {
  assert.deepEqual(monthAt(new Date(2026, 0, 15), -1), {y: 2025, m: 11});
  assert.equal(dayKey(new Date(2026, 2, 5, 23)), '2026-03-05');
  assert.equal(dayTitle('2026-03-05'), '5 марта');
});
