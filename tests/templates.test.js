import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TEMPLATES, templatePlan, ksDrafts, loopBack, ownerPlan, isOwnerProfile} from '../js/data/templates.js';
import {EX} from '../js/data/exercises.js';
import {EQUIP} from '../js/data/equipment.js';
import {readRemote, normalizeDB, emptyDB} from '../js/backup.js';
import {CORE_ROLES} from '../js/builder.js';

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

test('ksenia: four workouts in a loop — week 1 and week 2, each «Низ» and «Верх и ягодицы»; no light week', () => {
  const {p1, p2, p3} = TEMPLATES.ksenia.plan;
  assert.deepEqual(p1.wk, {'Неделя 1 · Низ': [1, 3, 5], 'Неделя 1 · Верх и ягодицы': [1, 3, 5], 'Неделя 2 · Низ': [2, 4, 6], 'Неделя 2 · Верх и ягодицы': [2, 4, 6]});
  assert.ok(p1.loop && p1.per === 2);
  assert.ok(Object.values(p1.w).flat().every(x => x.s === 3), 'везде 3 подхода');
  assert.deepEqual(Object.entries(p1.w).map(([, w]) => w.length), [6, 9, 5, 10]);
  assert.ok(Object.values(p1.w).flat().every(x => !x.kg || x.kg.length === 3), 'веса из документа — на три круга');
  assert.deepEqual([p2, p3], [p1, p1], 'этапов нет: формат из трёх этапов — копии');
});

test('migration v5: Ksenia\'s weekly programme becomes the loop; own edits, history and the day stay', () => {
  const v4 = structuredClone(TEMPLATES.ksenia.plan.p1);
  const back = {'Неделя 1 · Низ': 'Низ А', 'Неделя 1 · Верх и ягодицы': 'Верх А', 'Неделя 2 · Низ': 'Низ Б', 'Неделя 2 · Верх и ягодицы': 'Верх Б'};
  const old = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [back[k], v]));
  const p1 = {...v4, label: '6 недель', loop: undefined, w: old(v4.w), wk: old(v4.wk), min: old(v4.min), from: '2026-12-20T00:00:00.000Z'};
  delete p1.loop;
  p1.w['Низ А'][0] = {...p1.w['Низ А'][0], s: 4};
  const plan = {p1, p2: {label: 'Лёгкая неделя', sub: '', hint: '', w: {'Низ': [], 'Верх': []}, wk: {'Низ': [7], 'Верх': [7]}, light: true, tpl: 'ksenia'}, p3: {...p1, label: 'Новый блок'}};
  const ss = [
    {id: 1, date: '2026-12-20T10:00:00.000Z', phase: 'p1', wo: 'Низ А', entries: {}},
    {id: 2, date: '2026-12-21T10:00:00.000Z', phase: 'p2', wo: 'Низ', entries: {}},
    {id: 3, date: '2026-12-22T10:00:00.000Z', phase: 'p3', wo: 'Верх Б', entries: {}},
  ];
  const db = normalizeDB({...emptyDB(), v: 4, phase: 'p3', wo: 'Верх А', plan, sessions: ss});
  assert.ok(db.plan.p1.loop);
  assert.deepEqual(Object.keys(db.plan.p1.w), Object.keys(TEMPLATES.ksenia.plan.p1.w));
  assert.equal(db.plan.p1.w['Неделя 1 · Низ'][0].s, 4, 'свои правки остаются');
  assert.equal(db.plan.p1.from, p1.from);
  assert.deepEqual(db.sessions.map(s => s.phase + ' ' + s.wo), ['p1 Неделя 1 · Низ', 'p2 Низ', 'p1 Неделя 2 · Верх и ягодицы']);
  assert.equal(db.phase + db.wo, 'p1Неделя 1 · Верх и ягодицы');
  assert.deepEqual(normalizeDB(db), db, 'второй раз ничего не меняет');
  assert.deepEqual(normalizeDB({...emptyDB(), v: 4, plan: null}).plan, null, 'чужие программы не трогает');
});

test('migration v5: a loop copy that lost its mark on an old phone gets it back', () => {
  const plan = structuredClone(TEMPLATES.ksenia.plan);
  Object.values(plan).forEach(p => delete p.loop);
  assert.deepEqual(normalizeDB({...emptyDB(), v: 4, plan}).plan, TEMPLATES.ksenia.plan);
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
  assert.equal(db.phase + db.wo, 'p1Неделя 1 · Низ');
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
  const plan = templatePlan('ksenia'), it = plan.p1.w['Неделя 1 · Низ'][0];
  Object.assign(it, {kg: ['abc'], rest: 'x', wu: [1]});
  plan.p1.wk['Нет такого'] = [1]; plan.p1.wk['Неделя 1 · Верх и ягодицы'] = ['x'];
  const p = normalizeDB({...emptyDB(), plan}).plan.p1, x = p.w['Неделя 1 · Низ'][0];
  assert.ok(!('kg' in x) && !('rest' in x) && !('wu' in x));
  assert.deepEqual(Object.keys(p.wk), ['Неделя 1 · Низ', 'Неделя 2 · Низ', 'Неделя 2 · Верх и ягодицы']);
});

test('a copy from a phone with the old version does not move the updated phone back', () => {
  const local = {...normalizeDB({...emptyDB(), plan: templatePlan('ksenia')}), phase: 'p2', wo: 'Верх'};
  const r = readRemote({...emptyDB(), v: 3, phase: 'p3', wo: 'Ноги и ягодицы', plan: oldPlan(), updatedAt: 9e15}, local);
  assert.deepEqual([r.phase, r.wo, r.plan], ['p2', 'Верх', local.plan]);
  const std = readRemote({...emptyDB(), v: 3, phase: 'p2', wo: 'Б'}, normalizeDB(emptyDB()));
  assert.deepEqual([std.phase, std.wo, std.plan], ['p2', 'Б', null], 'обычная программа — как раньше');
});

test('slava: three workouts in a loop, upper body first, one core at the end with all three core types', () => {
  const {p1, p2, p3} = TEMPLATES.slava.plan;
  assert.ok(p1.loop && p1.per === 3 && p1.tpl === 'slava');
  assert.deepEqual([p2, p3], [p1, p1]);
  assert.deepEqual(Object.keys(p1.w), ['Верх А', 'Ноги, плечи и руки', 'Верх Б']);
  const cores = Object.values(p1.w).map(w => w.at(-1));
  assert.deepEqual(cores.map(x => EX[x.id].cr).sort(), [...CORE_ROLES].sort(), 'типы пресса по дням разные');
  const all = Object.values(p1.w).flat(), sets = g => all.filter(x => EX[x.id].g === g).reduce((a, x) => a + x.s, 0);
  const upper = ['chest', 'backv', 'backh', 'press', 'side', 'rear', 'biceps', 'triceps'].reduce((a, g) => a + sets(g), 0);
  const legs = ['quads', 'hams', 'glutes', 'gmed', 'calves'].reduce((a, g) => a + sets(g), 0);
  assert.ok(upper >= 3 * legs, `верх ${upper} подходов, ноги ${legs}`);
  assert.ok(sets('chest') >= 10 && sets('backv') + sets('backh') >= 10, 'грудь и спина — от 10 подходов в неделю');
  for (const it of all) {
    assert.ok(EX[it.alt] && it.alt !== it.id && EQUIP[EX[it.alt].img], `${it.id}: замена`);
    assert.ok(!(EX[it.id].load?.knee >= 2), `${it.id}: без тяжёлой нагрузки на колени`);
  }
  assert.deepEqual(normalizeDB({...emptyDB(), plan: templatePlan('slava')}).plan, TEMPLATES.slava.plan, 'все поля переживают сохранение');
});

test('a workout in progress during the update follows its renamed day', () => {
  const plan = TEMPLATES.ksenia.plan, d = {ex: {}};
  assert.deepEqual(Object.keys(ksDrafts({'p1|Низ А': d, 'p3|Верх Б': d, 'p1|Свой день': d, rest: {}}, plan)),
    ['p1|Неделя 1 · Низ', 'p1|Неделя 2 · Верх и ягодицы', 'p1|Свой день', 'rest']);
  assert.deepEqual(ksDrafts({'p1|Низ А': d}, null), {'p1|Низ А': d}, 'чужие программы не трогает');
});

test('a loop programme that lost its mark on an old phone gets it back by its template', () => {
  const plan = structuredClone(TEMPLATES.slava.plan);
  Object.values(plan).forEach(p => delete p.loop);
  assert.deepEqual(loopBack(plan), TEMPLATES.slava.plan);
  assert.deepEqual(normalizeDB({...emptyDB(), v: 4, plan}).plan, TEMPLATES.slava.plan);
  assert.equal(loopBack(null), null);
});

test('Slava opens straight into his new programme, once, even after editing the old one', () => {
  const now = new Date('2026-12-21T09:00:00Z'), done = {...emptyDB(), sessions: [{id: 1, date: '2026-11-10T10:00:00Z', phase: 'p2', wo: 'Верх 1', entries: {}, pain: {}}]};
  const out = ownerPlan(done, true, now);
  assert.equal(out.plan.p1.tpl, 'slava');
  assert.equal(out.plan.p1.from, now.toISOString());
  assert.deepEqual([out.phase, out.wo], ['p1', 'Верх А']);
  assert.equal(out.sessions, done.sessions, 'история остаётся');
  assert.equal(ownerPlan(done, false, now), done, 'остальных не трогаем');
  assert.equal(ownerPlan(out, true, now), out, 'второй раз ничего не делает');
  const edited = {...done, plan: structuredClone(TEMPLATES.ksenia.plan)};
  delete edited.plan.p1.tpl;
  assert.equal(ownerPlan(edited, true, now).plan.p1.tpl, 'slava', 'старую изменённую тоже заменяем');
  const later = {...out, plan: structuredClone(TEMPLATES.ksenia.plan)};
  assert.equal(ownerPlan(later, true, now), later, 'потом выбранную другую не перебиваем');
  assert.equal(normalizeDB(out).dismissed.slavaPlan, now.toISOString(), 'пометка переживает загрузку');
  const fresh = emptyDB();
  assert.equal(ownerPlan(fresh, true, now), fresh, 'пустой новый телефон ждёт облако');
  assert.ok(isOwnerProfile({settings: {name: 'Слава'}}, false) && isOwnerProfile({settings: {name: 'Святослав'}}, false));
  assert.ok(isOwnerProfile({settings: {name: 'Ксюша'}}, true) && !isOwnerProfile({settings: {name: 'Ксюша'}}, false));
});
