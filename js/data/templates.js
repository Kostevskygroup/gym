// Готовые программы, которые можно выдать человеку при приглашении или выбрать в анкете.
// Только упражнения зала (тест tests/templates.test.js). Пресс — одно упражнение в конце дня (blk:'core').
import {KSENIA, KS_RENAME} from './ksenia.js';
import {SLAVA} from './slava.js';

export const TEMPLATES = {
  ksenia: {n: 'Программа Ксении · 4 тренировки по кругу', plan: KSENIA},
  slava: {n: 'Программа Славы · упор на верх', plan: SLAVA},
};

// from — с какого момента считать недели (если программу начали заново, старые тренировки не считаются).
export function templatePlan(key, from = null) {
  if (!Object.prototype.hasOwnProperty.call(TEMPLATES, key)) return null;
  const plan = structuredClone(TEMPLATES[key].plan);
  return from ? Object.fromEntries(Object.entries(plan).map(([ph, p]) => [ph, p.wk ? {...p, from} : p])) : plan;
}

// Прежняя «Программа Ксюши · 3 дня» (до 2026-12-20) хранится на телефоне копией — узнаём её по названию этапа и дням.
const OLD_LABEL = 'Программа Ксюши', OLD_DAYS = ['Ноги и ягодицы', 'Спина и плечи', 'Ягодицы и бёдра'];
export const isOldKsenia = plan => !!plan && plan.p1.label === OLD_LABEL && OLD_DAYS.some(d => plan.p1.w[d]);

// Веса по неделям, замена и отдых из шаблона; свои подходы и повторы остаются (свои повторы отменяют рост по плану).
function withWeights(tpl, x) {
  if (!tpl) return x;
  const {rp, ...rest} = tpl;
  return {...rest, ...(rp && x.r === tpl.r ? {rp} : {}), ...x};
}

// Вернуть номера недель и веса программе, у которой их стёрла старая версия приложения (узнаём по названиям этапов и дням).
export function withCycle(plan) {
  if (!plan) return plan;
  const same = t => Object.entries(t.plan).every(([ph, p]) => plan[ph] && plan[ph].label === p.label && Object.keys(p.w).every(wo => plan[ph].w[wo]));
  const t = Object.values(TEMPLATES).find(same);
  if (!t) return plan;
  return Object.fromEntries(Object.entries(plan).map(([ph, p]) => {
    if (p.wk) return [ph, p];
    const {w, ...meta} = structuredClone(t.plan[ph]);
    const days = Object.entries(p.w).map(([wo, items]) => [wo, items.map(x => withWeights((w[wo] || []).find(y => y.id === x.id), x))]);
    return [ph, {...meta, ...p, w: Object.fromEntries(days)}];
  }));
}

// v5: программа Ксении по неделям (этапы «6 недель», «Лёгкая неделя», «Новый блок») → 4 тренировки по кругу.
// Свои правки упражнений остаются, тренировки получают новые названия, история переносится в этап 1
// (лёгкая неделя остаётся в истории как была). Повторно — ничего не меняет.
// Узнаём и копию, у которой старая версия приложения стёрла номера недель (тогда веса и замены — из шаблона).
const KS_DAYS = Object.keys(KS_RENAME);
const isKsCycle = plan => !!plan && !!plan.p1 && ((plan.p1.tpl === 'ksenia' && !!plan.p1.wk) || (plan.p1.label === '6 недель' && KS_DAYS.every(d => plan.p1.w[d])));
const ren = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [KS_RENAME[k] || k, v]));
// Профиль Славы один раз переходит на его новую программу — со старой, в том числе изменённой в редакторе
// (решение владельца 2026-12-21). Слава — владелец по входу в облако или по имени в профиле.
// Пометка в dismissed (синхронизируется) — чтобы потом выбранную им другую программу не перебивать.
// Только если в профиле есть тренировки: иначе пустой новый телефон перебил бы облако.
export const OWNER_MARK = 'slavaPlan';
const OWNER_NAME = /^\s*(слава|святослав|slava)(?!\p{L})/iu;
export const isOwnerProfile = (db, admin) => !!admin || OWNER_NAME.test(String(db.settings?.name || ''));
export function ownerPlan(db, isOwner, now = new Date()) {
  if (!isOwner || (db.dismissed || {})[OWNER_MARK] || !(db.sessions || []).length) return db;
  const at = now.toISOString(), dismissed = {...db.dismissed, [OWNER_MARK]: at};
  if (db.plan?.p1?.tpl === 'slava') return {...db, dismissed};
  const plan = templatePlan('slava', at);
  return {...db, plan, phase: 'p1', wo: Object.keys(plan.p1.w)[0], dismissed};
}

// Черновик идущей тренировки (ключ «этап|день») — за переименованным днём, если такого ключа ещё нет.
export function ksDrafts(dr, plan) {
  if (!plan || !plan.p1 || plan.p1.tpl !== 'ksenia') return dr;
  return Object.fromEntries(Object.entries(dr).map(([k, v]) => {
    const i = k.indexOf('|'), wo = i < 0 ? null : k.slice(i + 1), to = wo && KS_RENAME[wo] && plan.p1.w[KS_RENAME[wo]] ? 'p1|' + KS_RENAME[wo] : null;
    return [to && !dr[to] ? to : k, v];
  }));
}

// Старая версия на втором телефоне стирает пометку «по кругу» — возвращаем её по шаблону (tpl).
export function loopBack(plan) {
  const t = plan && plan.p1 && plan.p1.wk && !plan.p1.loop && Object.prototype.hasOwnProperty.call(TEMPLATES, plan.p1.tpl) ? TEMPLATES[plan.p1.tpl] : null;
  return t && t.plan.p1.loop ? Object.fromEntries(Object.entries(plan).map(([k, p]) => [k, p.wk ? {...p, loop: true} : p])) : plan;
}

export function ksLoop({plan, sessions, phase, wo}) {
  if (!isKsCycle(plan)) return {plan, sessions, phase, wo};
  const {label, sub, hint, tpl, per} = KSENIA.p1, src = plan.p1;
  const w = Object.fromEntries(Object.entries(ren(src.w)).map(([k, items]) => [k, items.map(x => withWeights((KSENIA.p1.w[k] || []).find(y => y.id === (x.from || x.id)), x))]));
  const wk = Object.fromEntries(Object.keys(w).map(k => [k, KSENIA.p1.wk[k] || ren(src.wk)[k]]).filter(([, v]) => v));
  const p1 = {...src, label, sub, hint, tpl, per, loop: true, w, wk, min: {...KSENIA.p1.min, ...ren(src.min)}};
  const moved = s => (s.phase === 'p1' || s.phase === 'p3') && KS_RENAME[s.wo] ? {...s, phase: 'p1', wo: KS_RENAME[s.wo]} : s;
  const nwo = KS_RENAME[wo] || wo;
  return {plan: {p1, p2: p1, p3: p1}, sessions: sessions.map(moved), phase: 'p1', wo: w[nwo] ? nwo : Object.keys(w)[0]};
}
