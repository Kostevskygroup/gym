// Программы по неделям (этап с полем wk: тренировка → номера недель): где ты сейчас и какой вес сегодня.
// Без DOM — проверяется тестами (tests/cycle.test.js). Этапы без wk работают по-старому (logic.js).
import {r1, fmtN} from './format.js';
import {topRep, gapDays, worstPain, painOf, JOINT_SHORT, lastFor} from './logic.js';

const byDate = (a, b) => new Date(a.date) - new Date(b.date);
const num = s => Number(String(s).replace(',', '.'));
const round = (x, step) => Math.max(0, r1(Math.round(x / step) * step));
const floor = (x, step) => Math.max(0, r1(Math.floor(x / step + 1e-9) * step));

export const isCycle = ph => !!(ph && ph.wk);
export const inCycle = (ph, wo) => isCycle(ph) && !!ph.wk[wo];
const inBlock = (s, key, ph) => s.phase === key && !!ph.wk[s.wo] && (!ph.from || new Date(s.date) >= new Date(ph.from));
export const timesDone = (sessions, key, ph, wo) => sessions.filter(s => inBlock(s, key, ph) && s.wo === wo).length;

// Программа по кругу (plan[этап].loop): все тренировки списком, без недель и этапов. Счёт кругов — тот же, что у недель.
export const isLoop = ph => isCycle(ph) && ph.loop === true;
export const loopKeys = ph => Object.keys(ph.w).filter(wo => ph.wk[wo]);
// Следующая по кругу — после последней сделанной; с самого начала — первая.
export function nextLoop(sessions, key, ph) {
  const keys = loopKeys(ph), full = wo => (ph.w[wo] || []).length > 0;
  if (!keys.length) return null;
  const last = [...sessions].sort(byDate).filter(s => inBlock(s, key, ph)).at(-1);
  const from = last ? keys.indexOf(last.wo) + 1 : 0;
  // пустой день (все упражнения убраны) следующим не предлагаем
  return Array.from({length: keys.length}, (_, i) => keys[(from + i) % keys.length]).find(full) || keys[from % keys.length];
}

// Неделя программы для тренировки, сделанной n раз (после плана — дальше с тем же шагом).
export function weekAt(ph, wo, n) {
  const ws = ph.wk[wo];
  if (n < ws.length) return ws[n];
  const step = ws.length > 1 ? ws[1] - ws[0] : 1;
  return ws.at(-1) + step * (n - ws.length + 1);
}

// Следующая тренировка — самая ранняя несделанная: пропущенная не теряется.
export function position(sessions, key, ph) {
  const rows = Object.keys(ph.w).filter(wo => ph.wk[wo]).map((wo, i) => {const n = timesDone(sessions, key, ph, wo); return {wo, i, n, week: weekAt(ph, wo, n)};});
  if (!rows.length) return null;
  const next = [...rows].sort((a, b) => a.week - b.week || a.i - b.i)[0], all = rows.flatMap(x => ph.wk[x.wo]);
  return {
    wo: next.wo, week: next.week, idx: next.n, from: Math.min(...all), to: Math.max(...all), total: all.length,
    done: rows.reduce((a, x) => a + Math.min(x.n, ph.wk[x.wo].length), 0), finished: rows.every(x => x.n >= ph.wk[x.wo].length),
  };
}

// Недели этапа для «Карты программы»: сколько тренировок недели сделано.
export function cycleWeeks(sessions, key, ph) {
  const p = position(sessions, key, ph), wos = Object.keys(ph.w).filter(wo => ph.wk[wo]);
  const nums = [...new Set(wos.flatMap(wo => ph.wk[wo]))].sort((a, b) => a - b);
  return nums.map(n => {
    const list = wos.filter(wo => ph.wk[wo].includes(n));
    return {n, target: list.length, count: list.filter(wo => timesDone(sessions, key, ph, wo) > ph.wk[wo].indexOf(n)).length, cur: !p.finished && n === p.week, future: n > p.week};
  });
}

// '7.5–10' → диапазон, '12.5/12.5/7.5' → по подходам.
export function parseKg(txt) {
  const sets = String(txt).split('/').map(x => x.split('–').map(num)), [lo, hi = lo] = sets[0];
  return sets.length > 1 ? {per: sets.map(x => x[0])} : {lo, hi};
}
export const isPerSet = it => !!(it.kg && it.kg.some(x => x.includes('/')));
export const kgLabel = txt => String(txt).split('/').map(x => x.split('–').map(v => fmtN(num(v))).join('–')).join(' / ');

// План на этот раз: повторы/секунды и вес недели.
export const forTime = (it, n) => it.rp && it.rp.length ? {...it, r: it.rp[Math.min(n, it.rp.length - 1)]} : it;

// История упражнения внутри программы, без лёгкой недели: с неё вес не считаем.
export function blockHistory(sessions, plan, id) {
  return [...sessions].sort(byDate).filter(s => {
    const ph = plan[s.phase];
    return isCycle(ph) && !ph.light && inBlock(s, s.phase, ph) && s.entries[id] && s.entries[id].length;
  });
}

const MISS = 2, STALL = 3, STALL_CUT = 0.9, LIGHT = 0.7, PAUSE = 21, LONG_PAUSE = 35;
const out = (o, ws, r, x = {}) => {
  const same = ws.every(v => v === ws[0]), kg = v => v === 0 ? o.zero || 'без веса' : `${fmtN(v)} кг`;
  return {w: ws[0], ws, r, up: false, txt: same ? `${kg(ws[0])} × ${r}` : `${ws.map(v => fmtN(v)).join(' / ')} кг × ${r}`, ...x};
};

// Упражнение, к которому относится план весов: исходное — null, у замены — то, вместо чего она.
const base = it => it.orig || it.from || null;
const toStep = (v, o) => v ? Math.max(o.min || o.step, floor(v, o.step)) : 0;
// План веса на этот раз. У своей замены из программы — тот же вес (altk — поправка), только на первый раз.
function planKg(o) {
  const {item} = o, txt = item.kg && (o.n < item.kg.length ? item.kg[o.n] : null);
  if (!txt) return null;
  const p = parseKg(txt);
  if (!base(item)) return p;
  if (item.id !== item.alt || blockHistory(o.sessions, o.plan, item.id).length) return null;
  const w = toStep((p.per ? p.per[0] : p.lo) * (item.altk || 1), o);
  return {lo: w, hi: w};
}

// Цель на сегодня. o: {sessions, plan, light, item, n (какой раз), t, step, min, zero, load, pains, now}
// «Сначала повторы, потом килограммы»: 3 × 12 сделано → вес по плану недели или +шаг; не сделано → вес держим.
export function cycleAim(o) {
  const hist = blockHistory(o.sessions, o.plan, o.item.id), last = hist.at(-1), tr = topRep(o.item.r) || 12;
  if (o.t !== 'w') return plainAim(o, last, tr);
  const plan = planKg(o);
  const sets = Array.from({length: o.item.s}), fill = v => sets.map(() => v);
  const planWs = plan && (plan.per ? sets.map((_, i) => plan.per[Math.min(i, plan.per.length - 1)]) : fill(plan.lo));
  if (!last) return plan ? out(o, planWs, tr, {why: base(o.item) ? 'замена: вес как в плане или чуть меньше' : 'вес по программе'}) : seedAim(o, tr, sets);
  const rows = last.entries[o.item.id].slice(0, o.item.s), lastWs = sets.map((_, i) => +(rows[i] || rows.at(-1)).a), top = Math.max(...lastWs);
  if (o.light) return lightAim(o, planWs, lastWs, tr);
  const days = gapDays(o.sessions, o.now || new Date());
  if (days > PAUSE) return out(o, lastWs.map(v => floor(v * (days > LONG_PAUSE ? 0.8 : 0.9), o.step)), tr, {why: 'после перерыва — начни легче'});
  const {pain, joint} = worstPain(o, {pain: painOf(last)}), jl = JOINT_SHORT[joint], minus = ws => ws.map(v => Math.max(0, r1(v - o.step)));
  if (pain >= 6) return out(o, minus(lastWs), tr, {down: true, why: `${jl} ${pain}/10 — легче или замена`});
  const lowest = Math.min(...rows.map(x => +x.b)), hit = rows.length >= o.item.s && lowest >= tr;
  if (!hit) {
    if (lowest < tr - MISS) return out(o, minus(lastWs), tr, {down: true, why: `меньше ${tr - MISS} повторов — убери шаг`});
    if (stalled(hist, o.item.id)) return out(o, lastWs.map(v => stallCut(v, o.step)), tr, {down: true, why: 'три раза без роста — на 10% легче и снова вверх'});
    return out(o, lastWs, Math.min(tr, lowest + 1), {why: `держим вес, пока не выйдет ${o.item.s} × ${tr}`});
  }
  if (pain >= 4) return out(o, lastWs, tr, {why: `${jl} ${pain}/10 — вес не повышаем`});
  const up = ws => out(o, ws, tr, {up: true});
  if (!plan) return up(lastWs.map(v => r1(v + o.step)));
  if (plan.per) {const ws = planWs.map((v, i) => Math.max(v, lastWs[i])); return ws.some((v, i) => v > lastWs[i]) ? up(ws) : hold(o, ws, tr);}
  if (top < plan.lo) return up(planWs);
  if (top < plan.hi) return up(fill(Math.min(plan.hi, r1(top + o.step))));
  return top > plan.hi ? up(fill(r1(top + o.step))) : hold(o, fill(top), tr);
}
// Весов в программе нет (программа Славы): первый раз — от своего прошлого результата в любой программе,
// после перерыва легче. Совсем нового упражнения не было — цели нет, подскажет «Первый раз».
const SEED_PAUSE = 14, SEED_LONG = 28; // как в logic.js: две недели — −10%, месяц — −20%
function seedAim(o, tr, sets) {
  const L = lastFor(o.sessions, o.item.id);
  if (!L) return null;
  const days = ((o.now || new Date()) - new Date(L.date)) / 864e5, k = days > SEED_LONG ? 0.8 : days > SEED_PAUSE ? 0.9 : 1;
  // до ближайшего шага, не вниз: иначе на шаге 5 кг вместо −20% выходит −25–30%
  const rows = L.e.slice(0, o.item.s), ws = sets.map((_, i) => {const v = +(rows[i] || rows.at(-1)).a; return v ? Math.max(o.min || o.step, round(v * k, o.step)) : 0;});
  return out(o, ws, tr, {why: k < 1 ? 'с прошлого раза, после перерыва легче' : 'с прошлого раза'});
}
const hold = (o, ws, tr) => out(o, ws, tr, {why: `по программе; легко — добавь ${fmtN(o.step)} кг`});

// Лёгкая неделя: −30% от своего последнего веса; если выходит рядом с планом — план.
function lightAim(o, planWs, lastWs, tr) {
  const ws = lastWs.map((v, i) => {
    const own = round(v * LIGHT, o.step), p = planWs ? planWs[i] : own;
    return p === 0 || Math.abs(own - p) <= o.step ? p : own;
  });
  return out(o, ws, tr, {why: 'лёгкая неделя — примерно −30%'});
}

// −10% до шага вниз; на лёгком весе шаг — это −25–50%, тогда вес держим.
const STALL_MAX = 0.8;
const stallCut = (v, step) => {const c = floor(v * STALL_CUT, step); return c >= v * STALL_MAX ? c : v;};

// Три раза подряд тот же вес и повторы не растут.
function stalled(hist, id) {
  const l = hist.slice(-STALL).map(s => s.entries[id]);
  if (l.length < STALL) return false;
  const sum = e => e.reduce((a, x) => a + +x.b, 0), w = e => Math.max(...e.map(x => +x.a));
  return l.every(e => w(e) === w(l[0])) && sum(l[2]) <= sum(l[1]) && sum(l[1]) <= sum(l[0]);
}

const SEC_UP = 5, SEC_MAX_JUMP = 10;
function plainAim(o, last, tr) {
  const unit = o.t === 't' ? 'с' : o.t === 'c' ? 'мин' : 'повт', res = r => ({w: null, r, up: false, txt: `${r} ${unit}`});
  if (!last || o.light || o.t === 'c') return res(tr);
  const best = Math.max(...last.entries[o.item.id].map(x => +x.b)), planned = o.item.rp && o.n < o.item.rp.length;
  if (o.t === 't') return res(planned ? Math.min(tr, best + SEC_MAX_JUMP) : best + SEC_UP);
  return res(Math.min(tr, best + 3));
}

// Подходы для карточки по цели.
// По кругу (o.loop): когда пора прибавить, в подходах остаётся свой последний вес, а прибавка — подсказкой.
// Держим или облегчаем (перерыв, боль, не вышло) — в подходах сразу вес цели.
export function cycleRows(o, A = cycleAim(o)) {
  const last = o.loop && o.t === 'w' && (!A || A.up) ? blockHistory(o.sessions, o.plan, o.item.id).at(-1) : null;
  const prev = last ? last.entries[o.item.id] : null, was = i => (prev[i] || prev.at(-1)).a;
  const pick = i => prev && was(i) !== null && was(i) !== '' && Number.isFinite(+was(i)) ? +was(i) : A ? A.ws[i] : '';
  return Array.from({length: o.item.s}, (_, i) => ({a: o.t !== 'w' ? '' : pick(i), b: A ? A.r : topRep(o.item.r) || '', done: false}));
}
// Одна разминка: указанная в программе или лёгкий подход первого упражнения (50% × 10).
export function cycleWarm(it, isFirst, w, step, min = 0) {
  if (it.wu && !base(it)) return [{a: it.wu[0], b: it.wu[1]}];
  const a = Math.max(min, round(w * 0.5, step));
  return isFirst && w > 0 ? [{a: a < w ? a : 0, b: 10}] : []; // легче некуда (пустая штанга) — без веса
}
