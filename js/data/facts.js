// Для шторки «Техника»: какие ещё мышцы работают (also) и что приготовить, если нужен не один снаряд (kit).
// Основная группа мышц и тренажёр берутся из каталога (g, img).
export const FACTS = {
  bodybar_squat: {also: 'ягодицы'}, smith_squat: {also: 'ягодицы'},
  bbrdl: {also: 'ягодицы'}, rdl: {also: 'ягодицы'}, smith_good_morning: {also: 'ягодицы, мышцы спины'}, db_sl_rdl: {also: 'ягодицы, мышцы равновесия'},
  dbbulgarian: {also: 'ягодицы', kit: 'Скамья, гантели по желанию'}, dbrevlunge: {also: 'передняя поверхность бедра'}, smith_split_squat: {also: 'ягодицы', kit: 'Машина Смита, коврик под колено'},
  legpress: {also: 'ягодицы'}, legpress_mix: {also: 'ягодицы'},
  hipthrust: {also: 'задняя поверхность бедра', kit: 'Машина Смита, скамья, мягкая накладка на гриф'}, bbhip: {also: 'задняя поверхность бедра', kit: 'Штанга, скамья, валик на гриф'},
  onelegbridge: {also: 'задняя поверхность бедра'}, kickback: {kit: 'Кроссовер, манжета на щиколотку'}, abduct: {kit: 'Кроссовер, манжета на щиколотку'},
  cable_side_kick: {also: 'боковая ягодичная', kit: 'Кроссовер, манжета на щиколотку, коврик'},
  lat: {also: 'бицепс'}, lat_neutral: {also: 'бицепс, середина спины'}, row: {also: 'бицепс, задняя дельта'}, row_wide: {also: 'задняя дельта, бицепс'}, dbrow: {also: 'бицепс', kit: 'Гантель, скамья'},
  pecfly: {also: 'передняя дельта'}, pecfly_rev: {also: 'середина спины'}, dbreardelt: {also: 'середина спины', kit: 'Гантели, наклонная скамья'}, dbfly_incline: {also: 'передняя дельта', kit: 'Гантели, скамья под 30°'},
  incline_pushup: {also: 'трицепс, пресс'}, smith_bar_pushup: {also: 'трицепс, пресс'},
  bodybar_upright: {also: 'трапеции, бицепс'}, cable_upright: {also: 'трапеции, бицепс', kit: 'Кроссовер, прямая рукоять'}, cable_lateral_1arm: {kit: 'Кроссовер, D-рукоять'},
  tri_bar: {kit: 'Кроссовер, прямая рукоять'}, dbtrikick: {kit: 'Гантель, скамья'}, dbcurl: {also: 'предплечья'}, cablecurl: {also: 'предплечья', kit: 'Кроссовер, прямая рукоять'},
  plank: {also: 'ягодицы, плечи'}, sideplank: {also: 'косые мышцы живота'}, revcrunch_mat: {also: 'нижняя часть пресса'}, deadbug: {also: 'мышцы спины'},
};
