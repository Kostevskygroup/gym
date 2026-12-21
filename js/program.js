// Программа и упражнения: доступ с учётом своих правок, редактор (без мутаций), замены.
import {EX} from './data/exercises.js';
import {W} from './data/program.js';
import {EQUIP} from './data/equipment.js';
import {target} from './logic.js';
import {templatePlan} from './data/templates.js';

export const PHASES = ['p1', 'p2', 'p3'];
// Типы упражнений на пресс — чередуются по дням (одно упражнение в конце тренировки).
export const ROLE = {stab: 'Стабилизация', flex: 'Скручивание', side: 'Анти-вращение и бок'};
export const TYPES = {w: 'Вес и повторы', r: 'Только повторы', t: 'Секунды', c: 'Минуты'};
export const GROUPS = {
  quads: 'Передняя поверхность бедра', hams: 'Задняя поверхность бедра', glutes: 'Ягодицы', gmed: 'Боковая ягодичная',
  calves: 'Икры', backv: 'Спина — тяга сверху', backh: 'Спина — тяга к поясу', chest: 'Грудь', press: 'Плечи — жим',
  side: 'Плечи — средняя дельта', rear: 'Задняя дельта', biceps: 'Бицепс', triceps: 'Трицепс', core: 'Пресс и кор', cardio: 'Кардио',
};

// Короткие подписи групп — для ряда фильтров и поиска.
export const GROUP_SHORT = {quads: 'Перед бедра', hams: 'Зад бедра', glutes: 'Ягодицы', gmed: 'Бок ягодиц', calves: 'Икры', backv: 'Тяга сверху', backh: 'Тяга к поясу', chest: 'Грудь', press: 'Жим плечами', side: 'Дельты', rear: 'Задняя дельта', biceps: 'Бицепс', triceps: 'Трицепс', core: 'Пресс', cardio: 'Кардио'};
// Поиск упражнения — по названию, группе мышц (полной и короткой) и тренажёру: «ягодицы», «спина», «гантели» тоже находят.
const searchText = e => [e.n, GROUPS[e.g] || '', GROUP_SHORT[e.g] || '', EQUIP[e.img]?.n || ''].join(' ').toLowerCase();
export const matchQuery = (e, q) => {const ws = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); return !ws.length || ws.every(w => searchText(e).includes(w));};

export const allEx = db => ({...EX, ...(db.custom || {})});
export const exOf = (db, id) => EX[id] || (db.custom || {})[id] || {n: id + ' (удалено)', g: null, img: null, t: 'w', setup: '', how: [], bad: [], gone: 1};
export const planOf = db => db.plan || W;
export const phaseOf = (db, p) => planOf(db)[p] || W[p] || {label: p, sub: '', hint: '', w: {}};
// Тренировок в неделю: своё число у этапа или обычное (3 на первом, 4 дальше).
export const perWeek = (db, p) => phaseOf(db, p).per || target(p);
// Сколько тренировок нужно, чтобы неделя пошла в серию: план минус одна, но не меньше двух.
export const streakNeed = db => Math.max(2, perWeek(db, db.phase) - 1);
export const woKeys = (db, p) => Object.keys(phaseOf(db, p).w);

export const toItem = x => Array.isArray(x) ? {id: x[0], s: x[1], r: String(x[2]), n: x[3] || '', ...(x[4] || {})} : {...x};
// Замена на сегодня: заметка sp относится только к исходному упражнению.
const swapped = ({sp, ...it}, id) => ({...it, id, orig: it.id});
export function itemsOf(db, phase, wo, swap = {}) {
  return (phaseOf(db, phase).w[wo] || []).map(toItem).map(it => swap[it.id] ? swapped(it, swap[it.id]) : it);
}

const STEP_DEFAULT = 2.5;
export const stepOf = (db, id) => (db.exs || {})[id]?.step || EQUIP[exOf(db, id).img]?.step || STEP_DEFAULT;
export const noteOf = (db, id) => (db.exs || {})[id]?.note || '';

// ---- редактор: каждая операция возвращает новый db ----
function editWo(db, ph, wo, fn) {
  const plan = structuredClone(planOf(db));
  if (!plan[ph] || !plan[ph].w[wo]) throw new Error('Нет такой тренировки');
  plan[ph] = {...plan[ph], w: {...plan[ph].w, [wo]: fn(plan[ph].w[wo].map(toItem))}};
  return {...db, plan};
}
// Свои повторы отменяют повторы по неделям (rp).
const patched = ({rp, ...x}, patch) => ({...x, ...(rp && patch.r === undefined ? {rp} : {}), ...patch});
export const setItem = (db, ph, wo, i, patch) => editWo(db, ph, wo, arr => arr.map((x, k) => k === i ? patched(x, patch) : x));
export const removeItem = (db, ph, wo, i) => editWo(db, ph, wo, arr => arr.filter((_, k) => k !== i));
export function moveItem(db, ph, wo, i, dir) {
  return editWo(db, ph, wo, arr => {
    const j = i + dir;
    if (j < 0 || j >= arr.length) return arr;
    const out = [...arr];
    [out[i], out[j]] = [out[j], out[i]];
    return out;
  });
}
export function addItem(db, ph, wo, id) {
  const e = allEx(db)[id];
  if (!e) throw new Error('Упражнение не найдено');
  return editWo(db, ph, wo, arr => {
    if (arr.some(x => x.id === id)) throw new Error('Это упражнение уже есть в тренировке');
    return [...arr, e.t === 'c' ? {id, s: 1, r: '10', n: ''} : {id, s: 3, r: e.t === 't' ? '30' : '10–12', n: ''}];
  });
}
// У программы по неделям запоминаем, что стояло раньше (from): план весов и замена из программы относятся к нему.
function replaced(x, to) {
  if (!x.kg && !x.alt) return {...x, id: to};
  const {from, ...base} = x, first = from || x.id;
  return to === first ? {...base, id: to} : {...base, id: to, from: first};
}
export const replaceItem = (db, ph, wo, from, to) => editWo(db, ph, wo, arr => arr.map(x => x.id === from ? replaced(x, to) : x));
// Программа по неделям возвращается к своему шаблону, а не к общей программе приложения; счёт недель продолжается.
export function resetPlan(db) {
  const cycle = db.plan && Object.values(db.plan).find(p => p.wk);
  if (!cycle) return {...db, plan: null};
  const plan = templatePlan(cycle.tpl || 'ksenia', cycle.from || null);
  if (!plan) return {...db, plan: null};
  // переименованные дни возвращают своё название из шаблона — и тренировки под ними тоже (по порядку дней)
  const own = Object.keys(planOf(db).p1.w), tpl = Object.keys(plan.p1.w);
  const back = own.length === tpl.length ? Object.fromEntries(own.map((d, i) => [d, tpl[i]]).filter(([d, t]) => d !== t && !tpl.includes(d))) : {};
  const sessions = (db.sessions || []).map(s => back[s.wo] && plan[s.phase]?.wk ? {...s, wo: back[s.wo]} : s);
  const wo = back[db.wo] || db.wo, days = Object.keys(plan[db.phase].w);
  return {...db, plan, sessions, wo: days.includes(wo) ? wo : days[0]};
}

export const isGymEquip = eq => Object.prototype.hasOwnProperty.call(EQUIP, eq);

// Своё упражнение — только на оборудовании из зала.
export function addCustom(db, {n, img, t, g}) {
  const name = String(n || '').trim();
  if (!name || name.length > 40) throw new Error('Укажи название до 40 символов');
  if (!isGymEquip(img)) throw new Error('Выбери тренажёр из своего зала');
  if (!TYPES[t]) throw new Error('Выбери тип упражнения');
  if (!GROUPS[g]) throw new Error('Выбери группу мышц');
  const id = 'u_' + Date.now().toString(36);
  const e = {n: name, g, img, t, setup: '', how: [], bad: [], own: 1};
  return {db: {...db, custom: {...(db.custom || {}), [id]: e}}, id};
}

// Список для выбора упражнения: по тренажёрам, в порядке EQUIP.
export function pickerGroups(db) {
  const all = allEx(db);
  return Object.keys(EQUIP)
    .map(eq => ({eq, items: Object.keys(all).filter(id => all[id].img === eq && !all[id].retired)}))
    .filter(x => x.items.length);
}

// ---- дни тренировок: меняются сразу во всех этапах ----
const cleanDay = n => {const s = String(n || '').trim().slice(0, 20); if (!s) throw new Error('Введи название дня'); return s;};
function eachPhase(db, fn) {
  const plan = structuredClone(planOf(db));
  PHASES.forEach(ph => {if (plan[ph]) plan[ph] = {...plan[ph], w: fn(plan[ph].w)};});
  return {...db, plan};
}
export function addDay(db, name) {
  const n = cleanDay(name);
  if (PHASES.some(ph => planOf(db)[ph] && planOf(db)[ph].w[n])) throw new Error('Такой день уже есть');
  const out = eachPhase(db, w => ({...w, [n]: []}));
  // по кругу: новый день встаёт в круг (иначе его нет на главном экране)
  const plan = out.plan && Object.fromEntries(Object.entries(out.plan).map(([ph, p]) => [ph, p.loop && p.wk ? {...p, wk: {...p.wk, [n]: [1]}} : p]));
  return {...out, plan};
}
export function renameDay(db, from, to) {
  const n = cleanDay(to);
  if (n === from) return db;
  if (PHASES.some(ph => planOf(db)[ph] && planOf(db)[ph].w[n])) throw new Error('Такой день уже есть');
  const ren = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k === from ? n : k, v]));
  const out = {...eachPhase(db, ren), wo: db.wo === from ? n : db.wo}, cycle = PHASES.some(ph => out.plan[ph] && out.plan[ph].wk);
  if (!cycle) return out;
  // неделя считается по сделанным тренировкам этого дня — переименовываем день и в них, иначе счёт начнётся заново
  const plan = Object.fromEntries(Object.entries(out.plan).map(([ph, p]) => [ph, p.wk ? {...p, wk: ren(p.wk), min: ren(p.min || {})} : p]));
  return {...out, plan, sessions: db.sessions.map(s => s.wo === from ? {...s, wo: n} : s)};
}
export function removeDay(db, name) {
  if (PHASES.some(ph => {const w = planOf(db)[ph]?.w || {}; return Object.keys(w).length <= 1 && (w[name] || !planOf(db)[ph]?.wk);})) throw new Error('Это последний день — его нельзя удалить');
  const out = eachPhase(db, w => {const {[name]: _, ...rest} = w; return rest;});
  return {...out, wo: db.wo === name ? woKeys(out, db.phase)[0] : db.wo};
}
