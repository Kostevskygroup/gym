// Рисунки техники для упражнений из data/library2.js. Формат — tools/ANIM_GUIDE.md.
// bodybar_squat — в smith.js (там поза «гриф на спине»), db_sl_rdl и cable_* — рядом со своими снарядами здесь.
import {STAND_F, ANKLE_Y} from './kit.js';
import {M as CABLE1, tower, cab, BAR, fitT} from './cable1.js';
import {M as MACHINES2} from './machines2.js';
import {bench, INC_HX, INC, DBS} from './bench.js';

const DB2 = [{k: 'db', at: 'hn2', z: 2}, {k: 'db', at: 'hn', z: 7}];
const HIGH = 24, LOW = 198;
// Протяжка спереди: кисти чуть шире плеч, вверху — у груди, локти выше кистей.
const UP_A = {...STAND_F, a: [191, 191], a2: [169, 169]}, UP_B = {...STAND_F, a: [262, 140], a2: [98, 220]};
const SL = {root: 'an', at: [180, ANKLE_Y]};
const MAT = {k: 'mat', x: 40, w: 240, z: -1};
const SIDE = {at: [170, 193], t: 270, hd: -6, a: [96, 94], a2: [252, 268], l2: [99, 95, 112]};
const FLOOR = {root: 'sh', at: [116, 196], a: [92, 92]};

export const M = {
  bodybar_upright: {v: 'f', s: [{k: 'bar', a: 'hn', b: 'hn2', ext: 34, plates: false, z: 8}], a: UP_A, b: UP_B, la: 'У бёдер', lb: 'У груди'},
  cable_upright: {
    v: 'f',
    s: [{k: 'rect', x: 178, y: 20, w: 16, h: 191, c: 'hi', z: -2}, {k: 'line', p: [[146, 211], [226, 211]], w: 6, z: -1}, {k: 'rect', x: 177, y: 190, w: 18, h: 18, c: 'dark', z: -1},
      {k: 'pulley', x: 186, y: 198, z: 8}, {k: 'bar', a: 'hn', b: 'hn2', ext: 6, plates: false, z: 8},
      {k: 'cable', from: [186, 198], to: {p: 'hn', d: [27, 0]}, handle: false, z: 8}],
    a: UP_A, b: UP_B, la: 'У бёдер', lb: 'У груди',
  },
  row_wide: {...MACHINES2.row_rear, m: ['lats', 'rear']},
  tri_bar: {...CABLE1.rope, s: [...tower(244, HIGH), cab(244, HIGH, 'hn', 8, false), BAR], fit: fitT(244)},
  db_sl_rdl: {
    s: DB2, la: 'Вверху', lb: 'Внизу',
    a: {...SL, t: 2, hd: 0, l: [172, 188, 90], l2: [178, 255, 170], a: [182, 180]},
    b: {...SL, t: 82, hd: -14, l: [150, 170, 90], l2: [262, 262, 178], a: [180, 180]},
  },
  dbfly_incline: {
    m: ['chest'], s: [...bench(INC_HX, 30), ...DBS], la: 'Над грудью', lb: 'Руки в стороны',
    a: {at: INC, t: 300, hd: 6, ik: {l: [INC_HX + 58, ANKLE_Y]}, l: [0, 0, 90], a: [6, 0], a2: [12, 6]},
    b: {at: INC, t: 300, hd: 6, ik: {l: [INC_HX + 58, ANKLE_Y]}, l: [0, 0, 90], a: [98, 84], a2: [290, 304]},
  },
  cable_side_kick: {
    // блок со стороны головы: трос натягивается, когда нога выпрямляется
    s: [MAT, ...tower(28, LOW, 1), cab(28, LOW, 'an', 0, false), {k: 'handle', at: 'an', r: 5.2, z: 8}], fit: fitT(28, 1),
    la: 'Нога согнута', lb: 'Нога прямая',
    a: {...SIDE, l: [40, 140, 160]}, b: {...SIDE, l: [66, 66, 86]},
  },
  revcrunch_mat: {
    s: [{k: 'mat', x: 40, w: 250, z: -1}], la: 'Таз на полу', lb: 'Колени к груди',
    a: {...FLOOR, t: 270, l: [40, 160, 90]}, b: {...FLOOR, t: 252, hd: 10, l: [-50, 40, 10]},
  },
};
