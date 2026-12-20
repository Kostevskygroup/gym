import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TEMPLATES, templatePlan} from '../js/data/templates.js';
import {EX} from '../js/data/exercises.js';
import {EQUIP} from '../js/data/equipment.js';
import {readRemote, normalizeDB, emptyDB} from '../js/backup.js';

for (const [key, t] of Object.entries(TEMPLATES)) {
  test(`template ${key}: gym exercises only, one core at the end of each day`, () => {
    for (const [ph, p] of Object.entries(t.plan)) for (const [wo, items] of Object.entries(p.w)) {
      for (const it of items) {
        assert.ok(EX[it.id], `${ph}/${wo}: нет упражнения ${it.id}`);
        assert.ok(EQUIP[EX[it.id].img], `${it.id}: не оборудование зала`);
      }
      const core = items.filter(x => x.blk === 'core');
      assert.equal(core.length, 1, `${ph}/${wo}: один пресс`);
      assert.equal(items.at(-1).blk, 'core', `${ph}/${wo}: пресс в конце`);
    }
  });

  test(`template ${key}: survives normalizeDB and is a fresh copy each time`, () => {
    const plan = templatePlan(key), db = normalizeDB({...emptyDB(), plan});
    assert.deepEqual(Object.keys(db.plan.p1.w), Object.keys(t.plan.p1.w));
    assert.equal(db.plan.p1.w[Object.keys(t.plan.p1.w)[0]].length, t.plan.p1.w[Object.keys(t.plan.p1.w)[0]].length);
    plan.p1.w[Object.keys(plan.p1.w)[0]].pop();
    assert.notEqual(templatePlan(key).p1.w[Object.keys(plan.p1.w)[0]].length, plan.p1.w[Object.keys(plan.p1.w)[0]].length);
  });
}

test('ksenia: two workouts a week, odd and even weeks alternate, week 7 is light', () => {
  const {p1, p2, p3} = TEMPLATES.ksenia.plan;
  assert.deepEqual(p1.wk, {'Низ А': [1, 3, 5], 'Верх А': [1, 3, 5], 'Низ Б': [2, 4, 6], 'Верх Б': [2, 4, 6]});
  assert.ok(Object.values(p1.w).flat().every(x => x.s === 3), 'везде 3 подхода');
  assert.deepEqual(Object.entries(p1.w).map(([, w]) => w.length), [6, 9, 5, 10]);
  assert.ok(Object.values(p2.w).flat().every(x => x.s === 2) && p2.light, 'лёгкая неделя — 2 подхода');
  assert.equal(p3.per, 2);
});

test('ksenia: every exercise has its replacement in the catalog and a full technique card', () => {
  for (const p of Object.values(TEMPLATES.ksenia.plan)) for (const it of Object.values(p.w).flat()) {
    assert.ok(EX[it.alt] && it.alt !== it.id, `${it.id}: замена`);
    for (const id of [it.id, it.alt]) assert.ok(EX[id].setup && EX[id].how.length && EX[id].g, id);
    if (EX[it.id].t === 'w') assert.ok(it.kg && it.st, `${it.id}: веса и шаг`);
  }
});

test('ksenia: the plan keeps every field through normalizeDB', () => {
  assert.deepEqual(normalizeDB({...emptyDB(), plan: templatePlan('ksenia')}).plan, TEMPLATES.ksenia.plan);
});

const oldPlan = () => {const ph = label => ({label, sub: '', hint: '', w: {'Ноги и ягодицы': [{id: 'legpress', s: 3, r: '12', n: ''}]}}); return {p1: ph('Программа Ксюши'), p2: ph('Основа'), p3: ph('Прогресс')};};
test('migration v4: the old Ksenia plan becomes the new one, history stays', () => {
  const s = {id: 1, date: '2026-11-01T10:00:00.000Z', phase: 'p1', wo: 'Ноги и ягодицы', entries: {legpress: [{a: 20, b: 12}]}};
  const db = normalizeDB({...emptyDB(), v: 3, phase: 'p2', wo: 'Ноги и ягодицы', plan: oldPlan(), sessions: [s]});
  assert.deepEqual(db.plan, TEMPLATES.ksenia.plan);
  assert.equal(db.phase + db.wo, 'p1Низ А');
  assert.equal(db.sessions.length, 1);
  assert.deepEqual(normalizeDB(db), db, 'второй раз ничего не меняет');
});

test('migration v4 leaves other people alone: standard and own plans are untouched', () => {
  assert.equal(normalizeDB({...emptyDB(), v: 3, plan: null, phase: 'p2', wo: 'Верх 1'}).plan, null);
  assert.equal(normalizeDB({...emptyDB(), v: 3, plan: null, phase: 'p2', wo: 'Верх 1'}).wo, 'Верх 1');
  const own = oldPlan(); own.p1.label = 'Втягивание';
  assert.deepEqual(normalizeDB({...emptyDB(), v: 3, plan: own}).plan, own);
});

test('a copy stripped by the old app version gets its week numbers back', () => {
  const plan = templatePlan('ksenia');
  const stripped = Object.fromEntries(Object.entries(plan).map(([k, {label, sub, hint, w}]) => [k, {label, sub, hint, w: Object.fromEntries(Object.entries(w).map(([wo, xs]) => [wo, xs.map(({id, s, r, n, ss, blk}) => ({id, s, r, n, ...(ss ? {ss} : {}), ...(blk ? {blk} : {})}))]))}]));
  assert.deepEqual(normalizeDB({...emptyDB(), v: 3, plan: stripped}).plan, TEMPLATES.ksenia.plan);
});

test('broken cycle fields are dropped, not trusted', () => {
  const plan = templatePlan('ksenia'), it = plan.p1.w['Низ А'][0];
  Object.assign(it, {kg: ['abc'], rest: 'x', wu: [1]});
  plan.p1.wk['Нет такого'] = [1]; plan.p1.wk['Верх А'] = ['x'];
  const p = normalizeDB({...emptyDB(), plan}).plan.p1, x = p.w['Низ А'][0];
  assert.ok(!('kg' in x) && !('rest' in x) && !('wu' in x));
  assert.deepEqual(Object.keys(p.wk), ['Низ А', 'Низ Б', 'Верх Б']);
});

test('a copy from a phone with the old version does not move the updated phone back', () => {
  const local = {...normalizeDB({...emptyDB(), plan: templatePlan('ksenia')}), phase: 'p2', wo: 'Верх'};
  const r = readRemote({...emptyDB(), v: 3, phase: 'p3', wo: 'Ноги и ягодицы', plan: oldPlan(), updatedAt: 9e15}, local);
  assert.deepEqual([r.phase, r.wo, r.plan], ['p2', 'Верх', local.plan]);
  const std = readRemote({...emptyDB(), v: 3, phase: 'p2', wo: 'Б'}, normalizeDB(emptyDB()));
  assert.deepEqual([std.phase, std.wo, std.plan], ['p2', 'Б', null], 'обычная программа — как раньше');
});
