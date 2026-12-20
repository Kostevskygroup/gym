// Готовые программы, которые можно выдать человеку при приглашении или выбрать в анкете.
// Только упражнения зала (тест tests/templates.test.js). Пресс — одно упражнение в конце дня (blk:'core').
import {KSENIA} from './ksenia.js';

export const TEMPLATES = {
  ksenia: {n: 'Программа Ксении · 6 недель', plan: KSENIA},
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
