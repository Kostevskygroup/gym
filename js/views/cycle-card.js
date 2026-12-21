// Карточка упражнения в программе по неделям: план веса (или повторов) и замена из программы.
import * as P from '../program.js';
import * as WK from '../workout.js';
import {kgLabel, weekAt, isLoop} from '../cycle.js';
import {esc} from '../format.js';

// «Нед. 1 · 10 → нед. 3 · 12 → нед. 5 · 15 кг» (по кругу — «круг 1, 2, 3»), текущий подсвечен. У замены план не показываем — он не для неё.
export function cyclePlanHtml(db, k, it) {
  const cy = WK.cycleOf(k), list = it.kg || it.rp;
  if (!cy || !list || it.orig || it.from) return '';
  const t = P.exOf(db, it.id).t, unit = it.kg ? 'кг' : t === 't' ? 'с' : 'повт';
  const cell = (v, i) => `<li class="${i === cy.n ? 'on' : i < cy.n ? 'was' : ''}"${i === cy.n ? ' aria-current="step"' : ''}><small>${isLoop(cy.ph) ? 'круг ' + (i + 1) : 'нед. ' + weekAt(cy.ph, cy.wo, i)}</small><b class="n">${esc(it.kg ? kgLabel(v) : v)}</b></li>`;
  const more = cy.ph.light ? '' : cy.n >= list.length || list.length === 1 ? '<p>Дальше: все подходы по 12 — вес растёт на шаг</p>' : '';
  return `<div class="wplan"><span>${isLoop(cy.ph) ? (it.kg ? 'Вес по программе' : 'По программе') : 'План'}, ${unit}</span><ol>${list.map(cell).join('')}</ol>${it.kg ? more : ''}</div>`;
}

export function docAltHtml(db, it) {
  if (!it.alt || it.orig) return '';
  const to = it.id === it.alt ? it.from : it.alt;
  if (!to) return '';
  return `<button class="docalt" data-act="swap"><span>Замена</span><b>${esc(P.exOf(db, to).n)}</b>${it.altn ? `<small>${esc(it.altn)}</small>` : ''}</button>`;
}
