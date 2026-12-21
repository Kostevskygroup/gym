// Программа по неделям: чередование наборов и прогрессия «сначала повторы, потом килограммы».
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {position, nextLoop, isLoop, cycleWeeks, weekAt, cycleAim, cycleRows, cycleWarm, parseKg, kgLabel, forTime, isPerSet, inCycle} from '../js/cycle.js';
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
  const N1 = 'Неделя 1 · Низ', V1 = 'Неделя 1 · Верх и ягодицы', N2 = 'Неделя 2 · Низ', V2 = 'Неделя 2 · Верх и ягодицы';
  assert.deepEqual(order, [N1, V1, N2, V2, N1, V1, N2, V2, N1, V1, N2, V2].map((wo, i) => `${Math.floor(i / 2) + 1} ${wo}`), 'круг считается по неделям документа');
  assert.equal(position(ss, 'p1', plan.p1).finished, true);
  assert.equal(position([S(0, 'Неделя 1 · Низ'), S(3, 'Неделя 2 · Низ')], 'p1', plan.p1).wo, 'Неделя 1 · Верх и ягодицы');
  assert.equal(weekAt(plan.p1, 'Неделя 1 · Низ', 3), 7, 'после плана счёт идёт дальше');
});

test('a programme started again does not count older workouts', () => {
  const ph = {...plan.p1, from: new Date(T0 + 10 * DAY).toISOString()};
  assert.equal(position([S(0, 'Неделя 1 · Низ')], 'p1', ph).week, 1);
  assert.equal(position([S(0, 'Неделя 1 · Низ')], 'p1', ph).done, 0);
});

test('first time: the weight of the week from the plan, 3 sets of 12', () => {
  const A = cycleAim(opt('Неделя 1 · Низ', 'bodybar_squat', []));
  assert.deepEqual([A.w, A.r], [10, 12]);
  assert.deepEqual(cycleRows(opt('Неделя 1 · Низ', 'bodybar_squat', [])).map(x => [x.a, x.b]), [[10, 12], [10, 12], [10, 12]]);
  assert.match(cycleAim(opt('Неделя 1 · Низ', 'dbbulgarian', [])).txt, /без веса × 12/);
});

test('the example from the document: 12,12,10 holds the weight; 12,12,12 adds', () => {
  const w1 = S(0, 'Неделя 1 · Низ', {hipthrust: rows(10, 12, 12, 10)});
  const a3 = cycleAim(opt('Неделя 1 · Низ', 'hipthrust', [w1]));
  assert.deepEqual([a3.w, a3.up], [10, false]);
  const w3 = S(14, 'Неделя 1 · Низ', {hipthrust: rows(10, 12, 12, 12)});
  const a5 = cycleAim(opt('Неделя 1 · Низ', 'hipthrust', [w1, w3], {day: 28}));
  assert.deepEqual([a5.w, a5.up], [15, true], 'неделя 5 по таблице');
});

test('own heavier weight is respected: plan never pulls it down, next step goes up', () => {
  const s = S(0, 'Неделя 1 · Низ', {bodybar_squat: rows(14, 12, 12, 12)});
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'bodybar_squat', [s])).w, 16.5);
});

test('a range moves by one step inside it', () => {
  const s = S(0, 'Неделя 1 · Верх и ягодицы', {row: rows(7.5, 12, 12, 12)});
  assert.equal(cycleAim(opt('Неделя 1 · Верх и ягодицы', 'row', [s])).w, 10);
  assert.deepEqual(parseKg('7.5–10'), {lo: 7.5, hi: 10});
  assert.equal(kgLabel('12.5/12.5/7.5'), '12,5 / 12,5 / 7,5');
});

test('too heavy: fewer than 10 reps takes one step off; three flat workouts take 10% off', () => {
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'bbrdl', [S(0, 'Неделя 1 · Низ', {bbrdl: rows(22.5, 12, 9, 8)})])).w, 20);
  const flat = [0, 5, 10].map(d => S(d, 'Неделя 1 · Низ', {bbrdl: rows(25, 11, 11, 10)}));
  const A = cycleAim(opt('Неделя 1 · Низ', 'bbrdl', flat));
  assert.deepEqual([A.w, A.down], [22.5, true]);
});

test('joint pain stops the growth, strong pain lowers the weight', () => {
  const s = p => [S(0, 'Неделя 1 · Низ', {legpress: rows(12.5, 12, 12, 12)}, {pain: {knee: p}})], x = p => ({load: {knee: 1}, pains: {knee: p}});
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'legpress', s(4), x(4))).w, 12.5);
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'legpress', s(7), x(7))).w, 10);
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'legpress', s(1), x(1))).w, 15);
});

test('leg press on even weeks: its own weight for every set', () => {
  const it = itemOf('Неделя 2 · Низ', 'legpress_mix');
  assert.ok(isPerSet(it));
  assert.deepEqual(cycleRows(opt('Неделя 2 · Низ', 'legpress_mix', [])).map(x => x.a), [12.5, 12.5, 7.5]);
  const s = S(7, 'Неделя 2 · Низ', {legpress_mix: rows([12.5, 12.5, 7.5], 12, 12, 12)});
  assert.deepEqual(cycleAim(opt('Неделя 2 · Низ', 'legpress_mix', [s], {day: 21})).ws, [15, 15, 7.5]);
});

test('the replacement from the document takes the planned weight, dumbbells take half of the barbell', () => {
  const it = itemOf('Неделя 1 · Низ', 'bbrdl'), sw = {...it, id: 'rdl', orig: 'bbrdl'};
  assert.equal(cycleAim({...opt('Неделя 1 · Низ', 'bbrdl', []), item: sw, step: 2, min: 0}).w, 10);
  const hip = {...itemOf('Неделя 1 · Низ', 'hipthrust'), id: 'bbhip', orig: 'hipthrust'};
  assert.equal(cycleAim({...opt('Неделя 1 · Низ', 'hipthrust', []), item: hip, min: 20}).w, 20, 'не легче грифа');
  assert.equal(cycleAim({...opt('Неделя 1 · Низ', 'bbrdl', []), item: {...it, id: 'legcurl', orig: 'bbrdl'}}), null, 'чужая замена — без веса из плана');
});

test('loop: the next workout comes after the last one done, in a circle', () => {
  const [N1, V1, N2, V2] = Object.keys(plan.p1.w);
  assert.ok(isLoop(plan.p1) && !isLoop({...plan.p1, loop: undefined}));
  assert.equal(nextLoop([], 'p1', plan.p1), N1);
  assert.equal(nextLoop([S(0, N1)], 'p1', plan.p1), V1);
  assert.equal(nextLoop([S(0, N1), S(3, V2)], 'p1', plan.p1), N1, 'после последней — снова первая');
  assert.equal(nextLoop([S(0, N2)], 'p1', plan.p1), V2, 'выбрала не по порядку — следующая за ней');
  assert.equal(nextLoop([S(0, N1, {}, {phase: 'p2'})], 'p1', plan.p1), N1, 'чужой этап не считается');
});

test('loop: sets start from the last weight; the aim stays a hint', () => {
  const s = S(0, 'Неделя 1 · Низ', {bbrdl: rows([20, 20, 17.5], 12, 12, 12)});
  const o = {...opt('Неделя 1 · Низ', 'bbrdl', [s]), loop: true};
  assert.deepEqual(cycleRows(o).map(x => x.a), [20, 20, 17.5], 'как в прошлый раз, по подходам');
  assert.equal(cycleAim(o).up, true, 'подсказка — прибавить');
  assert.deepEqual(cycleRows({...opt('Неделя 1 · Низ', 'bbrdl', []), loop: true}).map(x => x.a), [20, 20, 20], 'первый раз — вес из документа');
});

test('plank and crunches grow by the plan', () => {
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'plank', [])).r, 30);
  assert.equal(cycleAim(opt('Неделя 1 · Низ', 'plank', [S(0, 'Неделя 1 · Низ', {plank: rows(null, 30, 30, 30)})])).r, 40);
  assert.equal(forTime(itemOf('Неделя 1 · Верх и ягодицы', 'revcrunch_mat'), 1).r, '15');
});

test('after a long break the weight is lighter', () => {
  const A = cycleAim(opt('Неделя 1 · Низ', 'bbrdl', [S(0, 'Неделя 1 · Низ', {bbrdl: rows(25, 12, 12, 12)})], {day: 25}));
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
  const ss = [S(0, 'Неделя 1 · Низ'), S(3, 'Неделя 1 · Верх и ягодицы'), S(7, 'Неделя 2 · Низ')], r = cycleRoadmap(ss, 'p1', plan);
  assert.equal(r.week, 2);
  assert.deepEqual(r.stages.map(x => x.range), [[1, 6], [1, 6], [1, 6]]);
  assert.deepEqual(cycleWeeks(ss, 'p1', plan.p1).map(w => w.count), [2, 1, 0, 0, 0, 0]);
  assert.equal(cycleRoadmap(ss, 'p1', P.planOf({plan: null})), null, 'обычная программа — старая карта');
});

test('editor: renaming a day keeps the week count; replacing keeps the link to the original', () => {
  const db = {plan, phase: 'p1', wo: 'Неделя 1 · Низ', sessions: [S(0, 'Неделя 1 · Низ')], custom: {}};
  const r = P.renameDay(db, 'Неделя 1 · Низ', 'Ноги');
  assert.deepEqual(r.plan.p1.wk['Ноги'], [1, 3, 5]);
  assert.equal(position(r.sessions, 'p1', r.plan.p1).wo, 'Неделя 1 · Верх и ягодицы');
  const sw = P.replaceItem(db, 'p1', 'Неделя 1 · Низ', 'bodybar_squat', 'smith_squat');
  assert.equal(sw.plan.p1.w['Неделя 1 · Низ'][0].from, 'bodybar_squat');
  assert.deepEqual(P.replaceItem(sw, 'p1', 'Неделя 1 · Низ', 'smith_squat', 'bodybar_squat').plan, plan);
  const gone = P.removeDay(db, 'Неделя 1 · Верх и ягодицы');
  assert.ok(!gone.plan.p1.w['Неделя 1 · Верх и ягодицы'] && position([], 'p1', gone.plan.p1).total === 9);
  const add = P.addDay(db, 'Кардио');
  assert.equal(inCycle(add.plan.p1, 'Кардио'), true, 'по кругу новый день встаёт в круг');
  const own = P.setItem(db, 'p1', 'Неделя 1 · Низ', 5, {r: '60'}).plan.p1.w['Неделя 1 · Низ'][5];
  assert.ok(!own.rp && own.r === '60');
});

test('reset returns the week programme to its own template, not to the default one', () => {
  const db = {plan: templatePlan('ksenia', '2026-12-20T00:00:00.000Z'), phase: 'p1', wo: 'Неделя 1 · Низ', sessions: [], custom: {}};
  const r = P.resetPlan(P.removeItem(P.renameDay(db, 'Неделя 1 · Низ', 'Ноги'), 'p1', 'Ноги', 0));
  assert.deepEqual(r.plan, db.plan);
  assert.equal(r.wo, 'Неделя 1 · Низ');
});

test('roadmap survives a phase whose week days were all removed', () => {
  const weekly = Object.fromEntries(Object.entries(plan).map(([k, p]) => [k, {...p, loop: false}])); // программа по неделям, не по кругу
  let db = P.addDay({plan: weekly, phase: 'p1', wo: 'Неделя 1 · Низ', sessions: [], custom: {}}, 'Кардио');
  for (const d of ['Неделя 1 · Низ', 'Неделя 1 · Верх и ягодицы', 'Неделя 2 · Низ', 'Неделя 2 · Верх и ягодицы']) db = P.removeDay(db, d);
  assert.equal(cycleRoadmap([], 'p1', db.plan), null);
});

test('no weights in the programme: the first time starts from the last result anywhere, lighter after a break', () => {
  const sp = templatePlan('slava'), it = sp.p1.w['Верх А'][0], old = {id: 900, date: new Date(T0 - 40 * DAY).toISOString(), phase: 'p2', wo: 'Верх 1', entries: {smithbench: rows(60, 8, 8, 7)}, pain: {}};
  const o = {sessions: [old], plan: sp, light: false, loop: true, item: it, n: 0, t: 'w', step: 5, min: 0, zero: 'без веса', load: {}, pains: {}, now: new Date(T0)};
  const A = cycleAim(o);
  assert.deepEqual(A.ws, [50, 50, 50], '60 × 0,8 = 48 → до ближайшего шага 5');
  assert.match(A.why, /после перерыва/);
  assert.deepEqual(cycleRows(o).map(x => x.a), [50, 50, 50], 'в подходах — то же');
  assert.equal(cycleAim({...o, sessions: [{...old, date: new Date(T0 - 5 * DAY).toISOString()}]}).w, 60, 'без перерыва — как было');
  assert.equal(cycleAim({...o, sessions: []}), null, 'упражнения не было — без цели');
  const db = {plan: sp, phase: 'p1', wo: 'Верх Б', sessions: [], custom: {}};
  assert.deepEqual(P.resetPlan(P.removeItem(db, 'p1', 'Верх Б', 0)).plan, sp, 'вернуть исходную — к своей программе, не к чужой');
});

test('loop: after a break or a miss the sets start lighter, not from the old weight', () => {
  const [N1] = Object.keys(plan.p1.w), it = itemOf(N1, 'bbrdl');
  const s = S(0, N1, {bbrdl: rows(25, 12, 12, 12)});
  const o = {...opt(N1, 'bbrdl', [s], {day: 40}), loop: true};
  assert.equal(cycleAim(o).why, 'после перерыва — начни легче');
  assert.deepEqual(cycleRows(o).map(x => x.a), [20, 20, 20], 'в подходах — облегчённый вес цели');
  const miss = {...opt(N1, 'bbrdl', [S(0, N1, {bbrdl: rows(25, 12, 8, 8)})]), loop: true};
  assert.equal(cycleAim(miss).down, true);
  assert.deepEqual(cycleRows(miss).map(x => x.a), cycleAim(miss).ws);
  const odd = {...opt(N1, 'bbrdl', [S(0, N1, {bbrdl: rows(null, 12, 12, 12)})]), loop: true, item: it};
  assert.ok(cycleRows(odd).every(x => x.a !== 0), 'пустой вес в истории не превращается в 0 кг');
});

test('loop: a day added in the editor joins the circle', () => {
  const db = {plan: templatePlan('slava'), phase: 'p1', wo: 'Верх А', sessions: [], custom: {}};
  const out = P.addDay(db, 'Кардио');
  assert.deepEqual(out.plan.p1.wk['Кардио'], [1]);
  assert.equal(nextLoop([S(0, 'Верх Б')], 'p1', out.plan.p1), 'Верх А', 'пустой новый день пропускаем');
  const filled = P.addItem(out, 'p1', 'Кардио', 'bike');
  assert.equal(nextLoop([S(0, 'Верх Б')], 'p1', filled.plan.p1), 'Кардио', 'с упражнением — встаёт в круг');
  assert.equal(P.addDay({plan: null, phase: 'p1', wo: 'А', sessions: [], custom: {}}, 'Новый').plan.p1.wk, undefined, 'обычной программе недели не добавляем');
});

test('the cut after a break stays near 20%, a stall never drops a light weight by a whole big step', () => {
  const sp = templatePlan('slava'), it = sp.p1.w['Верх Б'].find(x => x.id === 'cable_lateral_1arm');
  const old = {id: 901, date: new Date(T0 - 40 * DAY).toISOString(), phase: 'p2', wo: 'Верх 1', entries: {cable_lateral_1arm: rows(17.5, 15, 15, 15)}, pain: {}};
  const o = {sessions: [old], plan: sp, light: false, loop: true, item: it, n: 0, t: 'w', step: 2.5, min: 0, zero: 'без веса', load: {}, pains: {}, now: new Date(T0)};
  assert.deepEqual(cycleAim(o).ws, [15, 15, 15], '17,5 × 0,8 = 14 → 15, а не 12,5');
  const [N1] = Object.keys(plan.p1.w);
  const st = [0, 1, 2].map(i => S(i, N1, {bbrdl: rows(5, 10, 10, 10)}));
  const A = cycleAim({...opt(N1, 'bbrdl', st), step: 2.5});
  assert.ok(!A || A.ws.every(v => v >= 4), 'с 5 кг не падаем до 2,5');
});

test('next in the loop skips a day with no exercises; reset after renaming keeps the workouts', () => {
  const sp = templatePlan('slava'), empty = {...sp.p1, w: {...sp.p1.w, 'Ноги, плечи и руки': []}};
  assert.equal(nextLoop([S(0, 'Верх А')], 'p1', empty), 'Верх Б');
  let db = {plan: sp, phase: 'p1', wo: 'Верх Б', sessions: [S(0, 'Верх Б')], custom: {}};
  db = P.renameDay(db, 'Верх Б', 'Мой день');
  db = P.resetPlan(db);
  assert.equal(db.sessions[0].wo, 'Верх Б');
  assert.equal(db.wo, 'Верх Б');
  assert.equal(nextLoop(db.sessions, 'p1', db.plan.p1), 'Верх А');
});
