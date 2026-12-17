/**
 * Расчётная модель и генератор строк «Методики keykick v2.2» для листов Seeloop А1, А2, А6
 * (решение владельца 14.12, Вариант А — 9 одиночных вершин без плато + 7 моторных паттернов референсов).
 *
 *   node tools/lessons-sheet-v21.mjs
 *
 * Пишет docs/analysis/a6-lessons-v21.json. Боевой код src/ не изменяется: биномиальный расчёт
 * (`odds.ts`) и метаданные пакета ru.yard подгружаются через Vite SSR.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { readYardLessons, readYardPack } from './lib/yard-lessons.mjs';
import { V22_RECIPES } from './lib/lessons-v22-recipes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'docs/analysis/a6-lessons-v21.json');
const LEAGUE = 'yard';
const SEED = 1;
const CUP_ANCHORS = new Set([9, 14, 18, 21, 24, 28, 32]);
const PEAKS = [5, 9, 14, 18, 21, 24, 29, 32];
const CUP_BOOST = 1.225;

const readJson = (rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const raw = readYardLessons();
const stageName = new Map(raw.stages.map((s) => [s.n, s.name]));
const stageKeys = (stage) => new Set(raw.stages.filter((s) => s.n <= stage).flatMap((s) => [...s.newKeys]));

/** Отрицательное биномиальное ожидание голов (наших и соперника) за два тайма при точности acc. */
function expectedScore(attacks, g, c, acc) {
  const p = 1 - acc;
  let me = 0;
  let opp = 0;
  for (const len of attacks) {
    let pk = Math.pow(1 - p, len);
    let cdf = 0;
    let goal = 0;
    for (let k = 0; k < c; k++) {
      if (k === g) goal = cdf + pk;
      cdf += pk;
      pk = (pk * (len + k) * p) / (k + 1);
    }
    me += 2 * goal;
    opp += 2 * (1 - cdf);
  }
  return { me: Number(me.toFixed(1)), opp: Number(opp.toFixed(1)) };
}

/** Сумма знаков в массиве строк атаки (включая пробелы на стыках строк). */
const attackLen = (rows) => rows.join(' ').length;

const STOP_TOKENS = new Set([
  'пэр', 'эол', 'джо', 'додж', 'дылда', 'фал', 'фава', 'пава', 'павы', 'подвода', 'жор', 'лорд', 'ражоп',
]);
const STOP_TAILS = [' вы', ' по', ' до', ' да', ' ор', ' про', ' ф', ' ж', ' во'];
const LETTER_LESSONS = new Set([1, 2, 3, 6, 10]);
const PHRASE_LESSONS = new Set([27, 28, 29, 31, 32]);

/** Проверка одного урока v2.3: клавиши, ширина ≤ 29, чистота словаря, хвосты и повторы. */
function validateLesson(l, bad) {
  const allowed = stageKeys(l.stage);
  const all = [
    ...l.warmup.flatMap((kick, i) => kick.map((s) => ({ where: `разминка ${i + 1}`, s }))),
    ...l.half1.flatMap((a, i) => a.rows.map((s) => ({ where: `1-й тайм, атака ${i + 1}`, s }))),
    ...l.half2.flatMap((a, i) => a.rows.map((s) => ({ where: `2-й тайм, атака ${i + 1}`, s }))),
    ...l.extra.rows.map((s) => ({ where: 'доп. атака', s })),
  ];
  for (const { where, s } of all) {
    if (s.length === 0 || s.length > l.rowWidth) bad.push(`${l.id}, ${where}: длина ${s.length} вне 1..${l.rowWidth} («${s}»)`);
    const lost = [...new Set([...s].filter((ch) => ch !== ' ' && !allowed.has(ch)))];
    if (lost.length > 0) bad.push(`${l.id}, ${where}: «${lost.join('')}» не открыты в «${s}»`);
    if (s.toLowerCase().includes('жоп')) bad.push(`${l.id}, ${where}: стоп-подстрока в «${s}»`);
    const toks = s.split(/\s+/).filter(Boolean);
    for (const tok of toks) {
      if (STOP_TOKENS.has(tok)) bad.push(`${l.id}, ${where}: стоп-слово «${tok}» в «${s}»`);
    }
    if (!LETTER_LESSONS.has(l.n)) {
      for (let i = 0; i <= toks.length - 4; i++) {
        if (toks[i].length > 1 && toks[i] === toks[i + 1] && toks[i] === toks[i + 2] && toks[i] === toks[i + 3]) {
          bad.push(`${l.id}, ${where}: слово «${toks[i]}» 4+ раза подряд в «${s}»`);
        }
      }
      const tails = PHRASE_LESSONS.has(l.n) ? [...STOP_TAILS, ' два'] : STOP_TAILS;
      for (const tail of tails) {
        if (s.endsWith(tail)) bad.push(`${l.id}, ${where}: хвост-затычка «${tail.trim()}» в «${s}»`);
      }
    }
  }
  for (const a of [...l.half1, ...l.half2, l.extra]) {
    if (a.rows.length !== l.rows) bad.push(`${l.id}: ${a.rows.length} строк вместо ${l.rows}`);
    if (a.rows.length >= 4 && new Set(a.rows).size === 1) bad.push(`${l.id}: 4 одинаковые строки подряд («${a.rows[0]}»)`);
  }
}

/** Проверка восходящего хребта 8 пиков (≥ +110 зн.) и плавной синусоиды 24*→25→26→27→28→29*. */
function validateHills(lessons, bad) {
  const byN = new Map(lessons.map((l) => [l.n, l.totalChars]));
  let prevPeak = 0;
  for (const p of PEAKS) {
    const val = byN.get(p) ?? 0;
    const left = byN.get(p - 1);
    const right = byN.get(p + 1);
    if (left !== undefined && val - left < 110) bad.push(`пик ${p} (${val}) выше урока ${p - 1} (${left}) только на ${val - left} < 110`);
    if (right !== undefined && val - right < 110) bad.push(`пик ${p} (${val}) выше урока ${p + 1} (${right}) только на ${val - right} < 110`);
    if (val <= prevPeak) bad.push(`пик ${p} (${val}) не выше предыдущего пика (${prevPeak})`);
    prevPeak = val;
  }
  const sineChecks = [
    [24, 25, 140],
    [25, 26, 110],
    [26, 27, 50],
    [28, 27, 170],
    [29, 28, 170],
  ];
  for (const [hi, lo, minGap] of sineChecks) {
    const gap = (byN.get(hi) ?? 0) - (byN.get(lo) ?? 0);
    if (gap < minGap) bad.push(`синусоида 24→29: разрыв ур. ${hi} (${byN.get(hi)}) − ур. ${lo} (${byN.get(lo)}) = ${gap} < ${minGap}`);
  }
}

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, watch: null, hmr: false },
});

let lessons;
try {
  const { parseLessons } = await server.ssrLoadModule('/src/engine/plan/parseLessons.ts');
  const { keymap } = await server.ssrLoadModule('/src/engine/typing/layouts.ts');
  const { accuracyFor, winChance } = await server.ssrLoadModule('/src/engine/plan/odds.ts');

  const course = readJson('src/content/courses/ru/course.json');
  const frame = readJson('src/content/courses/ru/leagues.json').find((f) => f.id === LEAGUE);
  const baseLessons = parseLessons(readYardPack(), { lang: 'ru', layout: course.layout, keymap, league: LEAGUE, lessons: frame.lessons });

  lessons = baseLessons.map((orig) => {
    const rec = V22_RECIPES[orig.id];
    if (!rec) throw new Error(`нет рецепта v2.2 для ${orig.id}`);
    const g = rec.rows - 1;
    const c = rec.rows + 2;
    const half1 = rec.half1.map((rows) => ({ line: rows.join(' '), rows }));
    const half2 = rec.half2.map((rows) => ({ line: rows.join(' '), rows }));
    const extra = { line: rec.extra.join(' '), rows: rec.extra };
    const attacks = rec.half1.map((rows, i) => Math.max(attackLen(rows), attackLen(rec.half2[i])));
    const warmupLength = rec.warmup.flat().reduce((s, r) => s + r.length, 0);
    const scoredChars = [...rec.half1, ...rec.half2].reduce((s, rows) => s + attackLen(rows), 0);
    const totalChars = warmupLength + scoredChars;
    const shape = { attacks, g, c };
    const s95 = expectedScore(attacks, g, c, 0.95);
    const s98 = expectedScore(attacks, g, c, 0.98);
    const ladder = orig.ladder.length === attacks.length ? orig.ladder : Array(attacks.length).fill(orig.material);
    return {
      id: orig.id,
      n: orig.n,
      stage: orig.stage,
      stageName: stageName.get(orig.stage) ?? '',
      name: orig.name,
      archetype: rec.archetype,
      repeatMode: rec.repeatMode,
      material: orig.material,
      ladder,
      newKeys: [...orig.newKeys],
      keys: [...orig.keys],
      focus: [...orig.focus],
      focusWeak: orig.focusWeak,
      g,
      c,
      rows: rec.rows,
      rowWidth: orig.rowWidth,
      trap: orig.trap,
      friendly: orig.friendly,
      control: orig.control,
      noWords: orig.noWords,
      chants: orig.chants,
      wordLen: orig.wordLen ?? null,
      attacks,
      warmupLength,
      scoredChars,
      totalChars,
      warmupShare: Math.round((100 * warmupLength) / totalChars),
      cupAnchor: CUP_ANCHORS.has(orig.n),
      peak: PEAKS.includes(orig.n),
      a80: Number((accuracyFor(shape, 0.8) * 100).toFixed(1)),
      win97: Math.round(winChance(shape, 0.97) * 100),
      score95: `${s95.me}:${s95.opp}`,
      score98: `${s98.me}:${s98.opp}`,
      score98WithPen: `${Number((s98.me + 1).toFixed(1))}:${s98.opp}`,
      warmup: rec.warmup,
      half1,
      half2,
      extra,
      tips: rec.tips ?? orig.tips,
    };
  });
} finally {
  await server.close();
}

const bad = [];
for (const l of lessons) validateLesson(l, bad);
validateHills(lessons, bad);

const warmupTotal = lessons.reduce((s, l) => s + l.warmupLength, 0);
const scoredTotal = lessons.reduce((s, l) => s + l.scoredChars, 0);
const lessonsTotal = warmupTotal + scoredTotal;
const cupScoredOnly = lessons.filter((l) => l.cupAnchor).reduce((s, l) => s + Math.round(l.scoredChars * CUP_BOOST), 0);
const cupTotal = lessons
  .filter((l) => l.cupAnchor)
  .reduce((s, l) => s + l.warmupLength + Math.round(l.scoredChars * CUP_BOOST), 0);
const warmupShare = Number(((100 * warmupTotal) / lessonsTotal).toFixed(1));

let lettersAll = 0;
let yCount = 0;
for (const l of lessons) {
  const lines = [...l.warmup.flat(), ...l.half1.flatMap((a) => a.rows), ...l.half2.flatMap((a) => a.rows)];
  for (const line of lines) {
    for (const ch of line) {
      if (ch !== ' ') {
        lettersAll++;
        if (ch === 'ы') yCount++;
      }
    }
  }
}
const yShare = Number(((100 * yCount) / lettersAll).toFixed(2));
if (lessonsTotal < 15100) bad.push(`lessonsTotal ${lessonsTotal} < 15100`);
if (lessonsTotal + cupScoredOnly < 20500) bad.push(`lessonsTotal+cupScoredOnly ${lessonsTotal + cupScoredOnly} < 20500`);
if (lessonsTotal + cupTotal < 20800) bad.push(`grandTotal ${lessonsTotal + cupTotal} < 20800`);
if (warmupShare < 9.0 || warmupShare > 11.0) bad.push(`warmupShare ${warmupShare}% вне 9..11%`);
if (yShare < 5.8) bad.push(`доля клавиши «ы» ${yShare}% < 5.8%`);

if (bad.length > 0) {
  console.error(`lessons-sheet-v21 (v2.3): нарушений — ${bad.length}\n${bad.join('\n')}`);
  process.exit(1);
}

const summary = {
  warmupTotal,
  scoredTotal,
  lessonsTotal,
  cupTotal,
  grandTotal: lessonsTotal + cupTotal,
  warmupShare,
  yShare,
};

const out = {
  about:
    'Методика keykick v2.4 (решение 17.12): 32 урока Двора — обучающая пила 1–24 + плавная синусоида 24–29, 8 восходящих вершин, чистый словарь и 7 моторных паттернов.',
  built: '2026-12-17',
  seed: SEED,
  summary,
  lessons,
};
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(
  `lessons-sheet-v24: ${lessons.length} уроков → docs/analysis/a6-lessons-v21.json | разминка ${warmupTotal} (${summary.warmupShare}%), таймы ${scoredTotal}, всего ${lessonsTotal}, с Кубком ${summary.grandTotal} (без разм. Кубка ${lessonsTotal + cupScoredOnly}), доля «ы» ${yShare}%`,
);
console.log('волны:', lessons.map((l) => `${l.n}:${l.totalChars}${l.peak ? '*' : ''}`).join(' | '));
