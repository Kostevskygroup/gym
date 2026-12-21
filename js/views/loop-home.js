// Главный экран программы по кругу: все тренировки списком (следующая подсвечена) и календарь сделанных.
import {$, ICON} from '../ui.js';
import {updDB} from '../store.js';
import * as P from '../program.js';
import {esc, plural} from '../format.js';
import {loopKeys, nextLoop} from '../cycle.js';
import {monthAt, monthGrid, dayTitle} from '../calendar.js';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MIN_PER_SET = 2.5, ROUND_MIN = 5;
let shift = 0, picked = null;

// «Неделя 1 · Низ» → группа «Неделя 1», название «Низ». Свой день без « · » — в общей группе.
const SEP = ' · ';
const split = wo => wo.includes(SEP) ? [wo.slice(0, wo.indexOf(SEP)), wo.slice(wo.indexOf(SEP) + SEP.length)] : ['', wo];

function minutes(db, ph, wo) {
  if (ph.min?.[wo]) return ph.min[wo];
  const items = P.itemsOf(db, db.phase, wo);
  return Math.round(items.reduce((s, x) => s + (P.exOf(db, x.id).t === 'c' ? +x.r || 10 : x.s * MIN_PER_SET), 0) / ROUND_MIN) * ROUND_MIN;
}

function cardHtml(db, ph, wo, next) {
  const on = wo === next;
  return `<button class="loopc${on ? ' next' : ''}" data-lwo="${esc(wo)}"${on ? ' aria-current="step"' : ''}>
    <span class="t">${on ? '<small class="tag">Следующая</small>' : ''}<b>${esc(split(wo)[1])}</b><small>≈ ${minutes(db, ph, wo)} мин</small></span>${ICON.chev}</button>`;
}

function calHtml(sessions) {
  const {y, m} = monthAt(new Date(), shift), g = monthGrid(y, m, sessions);
  const cell = c => !c ? '<i class="e"></i>' : `<button class="${c.wos.length ? 'y' : ''}${c.today ? ' td' : ''}${c.key === picked ? ' pk' : ''}" data-day="${c.key}"${c.wos.length ? '' : ' disabled'} aria-label="${c.d}${c.wos.length ? ': ' + esc(c.wos.join(', ')) : ''}">${c.d}</button>`;
  const day = picked && g.weeks.flat().find(c => c && c.key === picked);
  return `<div class="sec"><b>Календарь</b><span>${g.count} ${plural(g.count, 'тренировка', 'тренировки', 'тренировок')} за месяц</span></div>
  <div class="card cal" id="cal"><div class="calh"><button class="iconbtn" data-cm="-1" aria-label="Прошлый месяц">‹</button><b>${g.title}</b><button class="iconbtn" data-cm="1" aria-label="Следующий месяц"${shift >= 0 ? ' disabled' : ''}>›</button></div>
  <div class="calg">${WEEKDAYS.map(d => `<small>${d}</small>`).join('')}${g.weeks.flat().map(cell).join('')}</div>
  <p class="cald">${day ? `<b>${dayTitle(day.key)}:</b> ${esc(day.wos.join(', '))}` : 'Нажми на отмеченный день — покажу, какая была тренировка.'}</p></div>`;
}

export function loopHtml(db) {
  const ph = P.phaseOf(db, db.phase), keys = loopKeys(ph), next = nextLoop(db.sessions, db.phase, ph);
  const groups = [...new Set(keys.map(wo => split(wo)[0]))];
  let h = `<div class="sec"><b>Тренировки</b><span>по кругу</span></div>`;
  h += groups.map(g => `<div class="loopg">${g ? `<small class="eyebrow">${esc(g)}</small>` : ''}${keys.filter(wo => split(wo)[0] === g).map(wo => cardHtml(db, ph, wo, next)).join('')}</div>`).join('');
  return h + calHtml(db.sessions);
}

// Календарь открывается на текущем месяце, когда возвращаешься на «Сегодня».
export const resetCal = () => {shift = 0; picked = null;};

export function bindLoop(go, rerender) {
  document.querySelectorAll('#v-home [data-lwo]').forEach(b => b.onclick = () => {updDB(d => ({...d, wo: b.dataset.lwo})); go('train', true);});
  const cal = $('#cal');
  if (!cal) return;
  cal.onclick = e => {
    const m = e.target.closest('[data-cm]'), d = e.target.closest('[data-day]');
    if (m && !m.disabled) {shift = Math.min(0, shift + +m.dataset.cm); picked = null; rerender();}
    else if (d && !d.disabled) {picked = picked === d.dataset.day ? null : d.dataset.day; rerender();}
  };
}
