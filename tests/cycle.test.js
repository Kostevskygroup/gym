// Программа по неделям: чередование наборов и прогрессия «сначала повторы, потом килограммы».
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {position, cycleWeeks, weekAt, cycleAim, cycleRows, cycleWarm, parseKg, kgLabel, forTime, isPerSet, inCycle} from '../js/cycle.js';
import {templatePlan} from '../js/data/templates.js';
import {cycleRoadmap} from '../js/journey.js';
import * as P from '../js/program.js';
import {EX} from '../js/data/exercises.js';

const plan = templatePlan('ksenia'), T0 = Date.parse('2026-12-21T10:00:00Z'), DAY = 864e5;
let id = 0;
const S = (day, wo, entries = {}, x = {}) => ({id: ++id, date: new Date(T0 + day * DAY).toISOString(), phase: 'p1', wo, entries, pain: {}, ...x});
const rows = (a, ...bs) => bs.map((b, i) => ({a: Array.isArray(a) ? a[i] : a, b}));
const itemOf = (wo, ex, ph = 'p1') => plan[ph].w[wo].find(x => x.id === ex);
const opt = (wo, ex, sessions, x = {}) => {
  const n = x.n ?? sessions.filter(s => s.wo === wo && s.phase === (x.ph || 'p1')).length, item = forTime(itemOf(wo, ex, x.ph), n);
  return {sessions, plan, light: x.ph === 'p2', item, n, t: EX[ex].t, step: item.st, min: 0, zero: 'без веса', load: {}, pains: {}, now: new Date(T0 + (x.day ?? 14) * DAY), ...x};
};

test('weeks alternate: 1-3-5 one set, 2-4-6 the other; a missed workout is not lost', () => {
  const order = [], ss = [];
  for (let i = 0; i < 12; i++) {const p = position(ss, 'p1', plan.p1); order.push(p.week + ' ' + p.wo); ss.push(S(i * 3, p.wo));}
  assert.deepEqual(order, ['1 Низ А', '1 Верх А', '2 Низ Б', '2 Верх Б', '3 Низ А', '3 Верх А', '4 Низ Б', '4 Верх Б', '5 Низ А', '5 Верх А', '6 Низ Б', '6 Верх Б']);
  assert.equal(position(ss, 'p1', plan.p1).finished, true);
  assert.equal(position([S(0, 'Низ А'), S(3, 'Низ Б')], 'p1', plan.p1).wo, 'Верх А');
  assert.equal(weekAt(plan.p1, 'Низ А', 3), 7, 'после плана счёт идёт дальше');
});

test('a programme started again does not count older workouts', () => {
  const ph = {...plan.p1, from: new Date(T0 + 10 * DAY).toISOString()};
  assert.equal(position([S(0, 'Низ А')], 'p1', ph).week, 1);
  assert.equal(position([S(0, 'Низ А')], 'p1', ph).done, 0);
});

test('first time: the weight of the week from the plan, 3 sets of 12', () => {
  const A = cycleAim(opt('Низ А', 'bodybar_squat', []));
  assert.deepEqual([A.w, A.r], [10, 12]);
  assert.deepEqual(cycleRows(opt('Низ А', 'bodybar_squat', [])).map(x => [x.a, x.b]), [[10, 12], [10, 12], [10, 12]]);
  assert.match(cycleAim(opt('Низ А', 'dbbulgarian', [])).txt, /без веса × 12/);
});

test('the example from the document: 12,12,10 holds the weight; 12,12,12 adds', () => {
  const w1 = S(0, 'Низ А', {hipthrust: rows(10, 12, 12, 10)});
  const a3 = cycleAim(opt('Низ А', 'hipthrust', [w1]));
  assert.deepEqual([a3.w, a3.up], [10, false]);
  const w3 = S(14, 'Низ А', {hipthrust: rows(10, 12, 12, 12)});
  const a5 = cycleAim(opt('Низ А', 'hipthrust', [w1, w3], {day: 28}));
  assert.deepEqual([a5.w, a5.up], [15, true], 'неделя 5 по таблице');
});

test('own heavier weight is respected: plan never pulls it down, next step goes up', () => {
  const s = S(0, 'Низ А', {bodybar_squat: rows(14, 12, 12, 12)});
  assert.equal(cycleAim(opt('Низ А', 'bodybar_squat', [s])).w, 16.5);
});

test('a range moves by one step inside it', () => {
  const s = S(0, 'Верх А', {row: rows(7.5, 12, 12, 12)});
  assert.equal(cycleAim(opt('Верх А', 'row', [s])).w, 10);
  assert.deepEqual(parseKg('7.5–10'), {lo: 7.5, hi: 10});
  assert.equal(kgLabel('12.5/12.5/7.5'), '12,5 / 12,5 / 7,5');
});

test('too heavy: fewer than 10 reps takes one step off; three flat workouts take 10% off', () => {
  assert.equal(cycleAim(opt('Низ А', 'bbrdl', [S(0, 'Низ А', {bbrdl: rows(22.5, 12, 9, 8)})])).w, 20);
  const flat = [0, 5, 10].map(d => S(d, 'Низ А', {bbrdl: rows(25, 11, 11, 10)}));
  const A = cycleAim(opt('Низ А', 'bbrdl', flat));
  assert.deepEqual([A.w, A.down], [22.5, true]);
});

test('joint pain stops the growth, strong pain lowers the weight', () => {
  const s = p => [S(0, 'Низ А', {legpress: rows(12.5, 12, 12, 12)}, {pain: {knee: p}})], x = p => ({load: {knee: 1}, pains: {knee: p}});
  assert.equal(cycleAim(opt('Низ А', 'legpress', s(4), x(4))).w, 12.5);
  assert.equal(cycleAim(opt('Низ А', 'legpress', s(7), x(7))).w, 10);
  assert.equal(cycleAim(opt('Низ А', 'legpress', s(1), x(1))).w, 15);
});

test('leg press on even weeks: its own weight for every set', () => {
  const it = itemOf('Низ Б', 'legpress_mix');
  assert.ok(isPerSet(it));
  assert.deepEqual(cycleRows(opt('Низ Б', 'legpress_mix', [])).map(x => x.a), [12.5, 12.5, 7.5]);
  const s = S(7, 'Низ Б', {legpress_mix: rows([12.5, 12.5, 7.5], 12, 12, 12)});
  assert.deepEqual(cycleAim(opt('Низ Б', 'legpress_mix', [s], {day: 21})).ws, [15, 15, 7.5]);
});

test('the replacement from the document takes the planned weight, dumbbells take half of the barbell', () => {
  const it = itemOf('Низ А', 'bbrdl'), sw = {...it, id: 'rdl', orig: 'bbrdl'};
  assert.equal(cycleAim({...opt('Низ А', 'bbrdl', []), item: sw, step: 2, min: 0}).w, 10);
  const hip = {...itemOf('Низ А', 'hipthrust'), id: 'bbhip', orig: 'hipthrust'};
  assert.equal(cycleAim({...opt('Низ А', 'hipthrust', []), item: hip, min: 20}).w, 20, 'не легче грифа');
  assert.equal(cycleAim({...opt('Низ А', 'bbrdl', []), item: {...it, id: 'legcurl', orig: 'bbrdl'}}), null, 'чужая замена — без веса из плана');
});

test('light week: 2 sets, about 30% lighter; the new block does not start from it', () => {
  const s5 = S(28, 'Низ А', {bbrdl: rows(25, 12, 12, 12)}), o = opt('Низ', 'bbrdl', [s5], {ph: 'p2', n: 0, day: 42});
  assert.equal(cycleAim(o).w, 17.5);
  assert.equal(cycleRows(o).length, 2);
  const s7 = S(42, 'Низ', {bbrdl: rows(17.5, 12, 12)}, {phase: 'p2'});
  assert.equal(cycleAim(opt('Низ А', 'bbrdl', [s5, s7], {ph: 'p3', n: 0, day: 49})).w, 25, 'новый блок — с весов недели 5');
  const strong = S(28, 'Низ А', {bbrdl: rows(40, 12, 12, 12)});
  assert.equal(cycleAim(opt('Низ', 'bbrdl', [strong], {ph: 'p2', n: 0, day: 42})).w, 27.5, 'от своего веса, не от таблицы');
});

test('plank and crunches grow by the plan', () => {
  assert.equal(cycleAim(opt('Низ А', 'plank', [])).r, 30);
  assert.equal(cycleAim(opt('Низ А', 'plank', [S(0, 'Низ А', {plank: rows(null, 30, 30, 30)})])).r, 40);
  assert.equal(forTime(itemOf('Верх А', 'revcrunch_mat'), 1).r, '15');
});

test('after a long break the weight is lighter', () => {
  const A = cycleAim(opt('Низ А', 'bbrdl', [S(0, 'Низ А', {bbrdl: rows(25, 12, 12, 12)})], {day: 25}));
  assert.equal(A.w, 22.5);
});

test('warm-up: one light set of the first exercise, Smith bridge has its own', () => {
  assert.deepEqual(cycleWarm({}, true, 10, 2.5), [{a: 5, b: 10}]);
  assert.deepEqual(cycleWarm({}, true, 20, 2.5, 20), [{a: 0, b: 10}]);
  assert.deepEqual(cycleWarm({}, false, 20, 2.5), []);
  assert.deepEqual(cycleWarm({wu: [5, 8]}, false, 10, 2.5), [{a: 5, b: 8}]);
  assert.deepEqual(cycleWarm({wu: [5, 8], orig: 'hipthrust'}, false, 20, 2.5), []);
});

test('roadmap: ranges from the plan, dots per week', () => {
  const ss = [S(0, 'Низ А'), S(3, 'Верх А'), S(7, 'Низ Б')], r = cycleRoadmap(ss, 'p1', plan);
  assert.equal(r.week, 2);
  assert.deepEqual(r.stages.map(x => x.range), [[1, 6], [7, 7], [8, 13]]);
  assert.deepEqual(cycleWeeks(ss, 'p1', plan.p1).map(w => w.count), [2, 1, 0, 0, 0, 0]);
  assert.equal(cycleRoadmap(ss, 'p1', P.planOf({plan: null})), null, 'обычная программа — старая карта');
});

test('editor: renaming a day keeps the week count; replacing keeps the link to the original', () => {
  const db = {plan, phase: 'p1', wo: 'Низ А', sessions: [S(0, 'Низ А')], custom: {}};
  const r = P.renameDay(db, 'Низ А', 'Ноги');
  assert.deepEqual(r.plan.p1.wk['Ноги'], [1, 3, 5]);
  assert.equal(position(r.sessions, 'p1', r.plan.p1).wo, 'Верх А');
  const sw = P.replaceItem(db, 'p1', 'Низ А', 'bodybar_squat', 'smith_squat');
  assert.equal(sw.plan.p1.w['Низ А'][0].from, 'bodybar_squat');
  assert.deepEqual(P.replaceItem(sw, 'p1', 'Низ А', 'smith_squat', 'bodybar_squat').plan, plan);
  const gone = P.removeDay(db, 'Верх А');
  assert.ok(!gone.plan.p1.w['Верх А'] && position([], 'p1', gone.plan.p1).total === 9);
  const add = P.addDay(db, 'Кардио');
  assert.equal(inCycle(add.plan.p1, 'Кардио'), false);
  const own = P.setItem(db, 'p1', 'Низ А', 5, {r: '60'}).plan.p1.w['Низ А'][5];
  assert.ok(!own.rp && own.r === '60');
});

test('reset returns the week programme to its own template, not to the default one', () => {
  const db = {plan: templatePlan('ksenia', '2026-12-20T00:00:00.000Z'), phase: 'p1', wo: 'Низ А', sessions: [], custom: {}};
  const r = P.resetPlan(P.removeItem(P.renameDay(db, 'Низ А', 'Ноги'), 'p1', 'Ноги', 0));
  assert.deepEqual(r.plan, db.plan);
  assert.equal(r.wo, 'Низ А');
});

test('roadmap survives a phase whose week days were all removed', () => {
  let db = P.addDay({plan, phase: 'p1', wo: 'Низ А', sessions: [], custom: {}}, 'Кардио');
  for (const d of ['Низ А', 'Верх А', 'Низ Б', 'Верх Б']) db = P.removeDay(db, d);
  assert.equal(cycleRoadmap([], 'p1', db.plan), null);
});
