/**
 * Курс (спека 016, Т1, Т3; 060-Т9а): разбор уроков лиги по пакету и словаря.
 * Фикстуры — в самом тесте: таблица 32 уроков Двора из design §2.
 * Лестница по настоящим файлам, модель победы и цепочка профилей — в `course.test.ts`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { courseLessons, dictionary, keymap, LAYOUT } from './yard';
import type { Pack } from '../../src/content/schema/pack';
import { CUP_BOOST, cupLesson } from '../../src/engine/cup/lesson';
import { emptyForm } from '../../src/engine/form/rank';
import { ROUNDS } from '../../src/engine/home/yard';
import { checkDictionaryFits, parseDictionary } from '../../src/engine/plan/dictionary';
import type { CourseLesson } from '../../src/engine/plan/lesson';
import { parseLessons } from '../../src/engine/plan/parseLessons';

const STAGES = [
  ['А и О', 'ао'],
  ['В и Л', 'вл'],
  ['Ы и Д', 'ыд'],
  ['Ф и Ж', 'фж'],
  ['П и Р', 'пр'],
  ['Э', 'э'],
  ['Слова ряда', ''],
  ['Ответные матчи', ''],
  ['Фразы', ''],
  ['Финал двора', ''],
];

// [ступень, Т/К, потолок, атаки, строк, g, c, разминка, особое]
type Row = [number, string, string, number[], number, number, number, number, Record<string, unknown>?];
const ROWS: Row[] = [
  [1, 'T', 'letters', [16, 18, 20], 1, 1, 5, 114, { trap: true, ladder: ['letters', 'letters', 'letters'] }],
  [1, '', 'pairs', [16, 18, 20], 1, 1, 5, 168, { ladder: ['letters', 'pairs', 'pairs'] }],
  [2, 'T', 'pairs', [16, 18, 20, 23], 1, 1, 5, 88],
  [2, '', 'combos', [16, 18, 20, 23], 1, 1, 5, 168],
  [2, '', 'words', [18, 19, 20, 22, 23, 24], 1, 1, 5, 168, { ladder: ['pairs', 'combos', 'words', 'words', 'words', 'words'] }],
  [3, 'T', 'pairs', [14, 17, 19], 1, 1, 4, 140, { ladder: ['letters', 'pairs', 'pairs'] }],
  [3, '', 'combos', [14, 17, 19], 1, 1, 4, 168, { ladder: ['pairs', 'combos', 'combos'] }],
  [3, '', 'words', [16, 18, 19, 21], 1, 1, 4, 168],
  [3, '', 'words', [18, 19, 20, 21, 22], 1, 1, 4, 168, { focus: 'авлд', ladder: ['pairs', 'combos', 'words', 'words', 'words'] }],
  [4, 'T', 'pairs', [17, 20, 22], 1, 1, 4, 134, { ladder: ['letters', 'pairs', 'pairs'] }],
  [4, '', 'words', [17, 20, 22], 1, 1, 4, 166, { ladder: ['pairs', 'combos', 'words'] }],
  [4, '', 'combos', [19, 21, 23, 24], 1, 1, 4, 168, { focus: 'фж' }],
  [4, '', 'words', [21, 22, 24, 25, 26], 1, 1, 4, 168, { ladder: ['pairs', 'combos', 'words', 'words', 'words'] }],
  [4, 'K', 'words', [23, 24, 25, 26, 27, 28], 1, 1, 4, 168, { focus: 'фываолдж', ladder: ['pairs', 'combos', 'words', 'words', 'words', 'words'] }],
  [5, 'T', 'pairs', [31, 33, 35, 37], 2, 1, 6, 60],
  [5, '', 'words', [31, 33, 35, 37], 2, 1, 6, 168],
  [5, '', 'words', [34, 35, 36, 37, 39], 2, 1, 6, 168, { ladder: ['pairs', 'combos', 'words', 'words', 'words'] }],
  [5, '', 'words', [36, 37, 38, 39, 41, 42], 2, 1, 6, 168, { ladder: ['pairs', 'combos', 'words', 'words', 'words', 'words'] }],
  [6, 'T', 'combos', [38, 40, 42, 44], 2, 2, 5, 64, { focus: 'эж' }],
  [6, '', 'combos', [38, 40, 42, 44], 2, 2, 5, 168, { focus: 'э' }],
  [6, 'K', 'words', [41, 42, 43, 44, 45, 46], 2, 2, 5, 168, { focus: 'э', ladder: ['pairs', 'combos', 'words', 'words', 'words', 'words'] }],
  [7, '', 'words', [41, 43, 45, 47], 2, 2, 5, 64, { wordLen: [1, 4] }],
  [7, '', 'words', [44, 46, 48, 50], 2, 2, 5, 168, { wordLen: [5, 10] }],
  [7, '', 'words', [48, 49, 50, 51, 53], 2, 2, 5, 168, { ladder: ['pairs', 'combos', 'words', 'words', 'words'] }],
  [8, '', 'words', [50, 51, 53, 55], 2, 2, 5, 168, { focusWeak: 3 }],
  [8, '', 'words', [53, 54, 55, 56, 57], 2, 2, 5, 168, { focusWeak: 3, ladder: ['pairs', 'combos', 'words', 'words', 'words'] }],
  [9, 'T', 'phrases', [53, 55, 57, 59], 3, 2, 5, 64],
  [9, '', 'phrases', [53, 55, 57, 59], 3, 2, 5, 168],
  [9, '', 'phrases', [57, 58, 60, 61, 63], 3, 2, 5, 168, { ladder: ['combos', 'words', 'phrases', 'phrases', 'phrases'] }],
  [9, '', 'combos', [61, 62, 64, 65, 66], 3, 2, 5, 152, { focus: 'фжэпр', focusWeak: 3, noWords: true, ladder: ['pairs', 'combos', 'combos', 'combos', 'combos'] }],
  [10, '', 'phrases', [64, 65, 67, 68, 70], 3, 2, 5, 102, { chants: true, ladder: ['combos', 'words', 'phrases', 'phrases', 'phrases'] }],
  [10, '', 'phrases', [64, 66, 67, 69, 70], 3, 2, 5, 98, { chants: true, ladder: ['combos', 'words', 'phrases', 'phrases', 'phrases'] }],
];

function yardRaw(): Record<string, unknown> {
  return {
    about: 'фикстура', league: 'yard', layout: LAYOUT, rowWidth: 29,
    ladders: {
      letters: ['letters', 'letters', 'letters', 'letters'], pairs: ['letters', 'pairs', 'pairs', 'pairs'],
      combos: ['pairs', 'combos', 'combos', 'combos'], words: ['pairs', 'combos', 'words', 'words'],
      phrases: ['combos', 'words', 'phrases', 'phrases'],
    },
    lengthBands: [
      { stages: [1, 4], min: 220, max: 480 }, { stages: [5, 8], min: 310, max: 730 }, { stages: [9, 10], min: 480, max: 795 },
    ],
    stages: STAGES.map(([name, newKeys], i) => ({ n: i + 1, name, newKeys })),
    lessons: ROWS.map(([stage, tr, material, attacks, rows, g, c, warmup, extra], i) => ({
      id: `ru.yard.fx-${String(i + 1).padStart(2, '0')}`, stage, name: `Урок ${i + 1}`, material, attacks, rows, g, c, warmup,
      tip: ['совет один', 'совет два'],
      ...(tr === 'T' ? { friendly: true } : {}), ...(tr === 'K' ? { control: true } : {}), ...extra,
    })),
  };
}

const edit = (change: (raw: Record<string, unknown>, lessons: Record<string, unknown>[]) => void): unknown => {
  const raw = yardRaw();
  change(raw, raw.lessons as Record<string, unknown>[]);
  return raw;
};
/**
 * Фикстура «прежним видом» (один файл лиги с именами и советами) → пакет: числа — в `lessons.json`, имена и советы — в
 * тексты. Лишние поля уходят в пакет как есть, чтобы разбор их отверг.
 */
function toPack(raw: Record<string, unknown>): Pack {
  const { league, stages, lessons } = raw;
  const root = { ...raw };
  for (const key of ['about', 'league', 'layout', 'stages', 'lessons']) delete root[key];
  const items = lessons as Record<string, unknown>[];
  const textLessons: Record<string, unknown> = {};
  const numbers: Record<string, unknown> = {};
  for (const { id, name, tip, ...rest } of items) {
    numbers[id as string] = rest;
    textLessons[id as string] = { name, tip };
  }
  const st = stages as Record<string, unknown>[];
  return {
    manifest: { id: `ru.${String(league)}`, course: 'ru', league: String(league), access: 'public', rev: 1, shellApi: 1, files: { lessons: 'lessons.json', text: { ru: 'text.ru.json' } } },
    lessons: { ...root, order: items.map((l) => l.id), stages: st.map(({ name: _name, ...rest }) => rest), lessons: numbers },
    text: { ru: { lessons: textLessons, stages: Object.fromEntries(st.map((x) => [String(x.n), x.name])) } },
  } as unknown as Pack;
}
const parseYard = (raw: unknown) =>
  parseLessons(toPack(raw as Record<string, unknown>), { lang: 'ru', layout: (raw as { layout: string }).layout, keymap, league: 'yard', lessons: 32 });

// --- уроки лиги -------------------------------------------------------------------------------------------

describe('уроки лиги: parseLeagueLessons', () => {
  const lessons = parseYard(yardRaw());

  it('читает 32 урока Двора: буквы накапливаются по ступеням, новые — у первого урока ступени', () => {
    // Ловит: «забыл букву» — keys урока не равны накопленным newKeys ступеней; newKeys не у первого урока ступени.
    expect(lessons).toHaveLength(32);
    expect(lessons[0]).toMatchObject({ id: 'ru.yard.fx-01', n: 1, stage: 1, keys: 'ао', newKeys: 'ао', focus: 'ао', trap: true, friendly: true });
    expect(lessons[1]).toMatchObject({ keys: 'ао', newKeys: '', focus: '' });
    expect(lessons[14]).toMatchObject({ keys: 'аовлыдфжпр', newKeys: 'пр' });
    expect(lessons[18]?.keys).toBe('аовлыдфжпрэ');
    expect(lessons[31]?.keys).toBe('аовлыдфжпрэ');
    expect(lessons[13]).toMatchObject({ control: true, focus: 'фываолдж' });
    expect(lessons[29]).toMatchObject({ noWords: true, focusWeak: 3 });
    expect(lessons[21]?.wordLen).toEqual([1, 4]);
    expect(lessons[30]?.chants).toBe(true);
  });

  it('товарищеские — 1, 3, 6, 10, 15, 19, 27; контрольные — 14 и 21', () => {
    // Ловит: флаг friendly/control читается не из того поля или теряется.
    expect(lessons.filter((x) => x.friendly).map((x) => x.n)).toEqual([1, 3, 6, 10, 15, 19, 27]);
    expect(lessons.filter((x) => x.control).map((x) => x.n)).toEqual([14, 21]);
  });

  it('фикстура: разбор принял все 32 урока (полосы проверяет он сам); итог — 15 100 знаков; rowWidth и лесенка в уроке', () => {
    // Ловит: фикстуру, разошедшуюся с таблицей 6 Горок (15 100 знаков); потерянные rowWidth и лесенку материала в уроке.
    expect(lessons.every((x) => x.rowWidth === 29 && x.ladder.length === x.attacks.length)).toBe(true);
    expect(lessons[1]!.ladder).toEqual(['letters', 'pairs', 'pairs']);
    const total = lessons.reduce((s, x) => s + x.warmup + 2 * x.attacks.reduce((a, b) => a + b, 0), 0);
    expect(total).toBe(15100);
  });

  it('отвергает: чужую лигу, число уроков, чужой или повторный id, откат ступени, неизвестную ступень; вставка с новым id проходит', () => {
    // Ловит: файл другой лиги, чужой id или повтор проходят молча; а вставка урока ломает разбор (id после выпуска не меняются, 016-Р4).
    expect(() => parseYard(edit((r) => { r.league = 'district'; }))).toThrow(/league/);
    expect(() => parseYard(edit((_, l) => { l.pop(); }))).toThrow(/expected 32 lessons/);
    expect(() => parseYard(edit((_, l) => { l[4]!.id = 'ru.city.fx-05'; }))).toThrow(/must be <course>\.yard\./);
    expect(() => parseYard(edit((_, l) => { l[4]!.id = 'yard-01'; }))).toThrow(/must be <course>\.yard\./);
    expect(() => parseYard(edit((_, l) => { l[4]!.id = 'ru.yard.fx-01'; }))).toThrow(/duplicate id/);
    expect(parseYard(edit((_, l) => { l[4]!.id = 'ru.yard.fx-77'; }))[4]).toMatchObject({ id: 'ru.yard.fx-77', n: 5 });
    expect(() => parseYard(edit((_, l) => { l[5]!.stage = 1; }))).toThrow(/goes down/);
    expect(() => parseYard(edit((_, l) => { l[5]!.stage = 99; }))).toThrow(/unknown stage/);
  });

  it('отвергает: g ≥ c, атаки вне 3–6, атаку шире строк, матч вне полосы, focus вне букв урока', () => {
    // Ловит: нарушение правил схемы §1.2 — урок с невозможным счётом, обрезанной атакой или фокусом на чужой букве.
    expect(() => parseYard(edit((_, l) => { l[0]!.g = 5; }))).toThrow(/g < c/);
    expect(() => parseYard(edit((_, l) => { l[0]!.attacks = [16, 18]; }))).toThrow(/3\.\.6 attacks/);
    expect(() => parseYard(edit((_, l) => { l[0]!.attacks = [16, 18, 20, 30]; delete l[0]!.ladder; }))).toThrow(/does not fit/);
    expect(() => parseYard(edit((_, l) => { l[0]!.warmup = 10; }))).toThrow(/outside/);
    expect(() => parseYard(edit((_, l) => { l[0]!.focus = 'п'; }))).toThrow(/focus/);
    expect(() => parseYard(edit((_, l) => { l[0]!.material = 'sentences'; }))).toThrow(/bad material/);
    expect(() => parseYard(edit((_, l) => { l[0]!.rows = 4; }))).toThrow(/rows/);
    // trap строится на двух новых буквах: у урока без них (2) ловушка молча стала бы обычной атакой (016-Р10).
    expect(() => parseYard(edit((_, l) => { l[1]!.trap = true; }))).toThrow(/trap needs exactly two new keys/);
    expect(() => parseYard(edit((_, l) => { l[0]!.tip = ['']; }))).toThrow(/tip/);
  });

  it('отвергает: букву не с раскладки, битую лесенку, повтор ступени', () => {
    // Ловит: ступень с буквой, которой нет на раскладке (её не напечатать), и порча общих таблиц файла.
    expect(() => parseYard(edit((r) => { (r.stages as { newKeys: string }[])[0]!.newKeys = 'ao'; }))).toThrow(/not on the jcuken-win layout/);
    expect(() => parseYard(edit((r) => { (r.ladders as Record<string, unknown>).words = ['words']; }))).toThrow(/expected 1 attacks for ladder of words/);
    expect(() => parseYard(edit((r) => { (r.stages as { n: number }[])[1]!.n = 1; }))).toThrow(/duplicate stage/);
  });

  it('отвергает: пустой совет, лишний ключ, нечисловые и нецелые атаки, нет rowWidth, раскладку не из списка, лесенку не по числу атак', () => {
    // Ловит: опечатка в имени поля, пропавшая молча; пустой tip; атаки, не совпадающие с лесенкой материала (design §3).
    expect(() => parseYard(edit((_, l) => { l[0]!.tip = []; }))).toThrow(/tip/);
    expect(() => parseYard(edit((_, l) => { delete l[0]!.tip; }))).toThrow(/tip/);
    expect(() => parseYard(edit((_, l) => { l[0]!.frendly = true; }))).toThrow(/unknown field frendly/);
    expect(() => parseYard(edit((r) => { r.colour = 1; }))).toThrow(/unknown field colour/);
    expect(() => parseYard(edit((r) => { (r.stages as Record<string, unknown>[])[0]!.title = 'x'; }))).toThrow(/unknown field title/);
    expect(() => parseYard(edit((r) => { (r.lengthBands as Record<string, unknown>[])[0]!.top = 1; }))).toThrow(/unknown field top/);
    expect(() => parseYard(edit((_, l) => { l[0]!.attacks = [16, 18, 20.5]; }))).toThrow(/attacks/);
    expect(() => parseYard(edit((_, l) => { l[0]!.attacks = [16, 18, 'x']; }))).toThrow(/attacks/);
    expect(() => parseYard(edit((r) => { delete r.rowWidth; }))).toThrow(/rowWidth/);
    expect(() => parseYard(edit((r) => { r.layout = 'fr'; }))).toThrow(/bad layout/);
    expect(() => parseYard(edit((r, l) => { delete l[0]!.ladder; r.ladders = { ...(r.ladders as object), letters: ['letters', 'letters', 'letters', 'letters'] }; }))).toThrow(/expected 4 attacks/);
    expect(() => parseYard(edit((r) => { (r.ladders as Record<string, unknown>).words = []; }))).toThrow(/ladders\.words/);
    expect(() => parseYard(edit((r) => { (r.ladders as Record<string, unknown>).words = ['words', 'tales']; }))).toThrow(/ladders\.words/);
  });

  it('лесенка не зашита четырьмя: пять атак при лесенке из пяти ступеней проходят', () => {
    // Ловит: число атак, жёстко привязанное к 4, — следующим лигам нужны другие лесенки.
    const five = parseYard(edit((r, l) => {
      delete l[0]!.ladder;
      (r.ladders as Record<string, unknown>).letters = ['letters', 'letters', 'letters', 'letters', 'letters'];
      l[0]!.attacks = [16, 18, 20, 22, 22];
      l[0]!.warmup = 114;
    }));
    expect(five[0]).toMatchObject({ attacks: [16, 18, 20, 22, 22], ladder: ['letters', 'letters', 'letters', 'letters', 'letters'] });
  });

  it('отвергает: флаги не boolean, focusWeak вне 0–5, wordLen не по форме, пустое имя урока и ступени, ступень без полосы', () => {
    // Ловит: «'true'» вместо true, который молча читается как false; focusWeak 9; wordLen [5,1]; безымянный урок; ступень без длины матча.
    for (const key of ['friendly', 'control', 'trap', 'noWords', 'chants']) {
      expect(() => parseYard(edit((_, l) => { l[2]![key] = 'yes'; })), key).toThrow(new RegExp(`boolean ${key}`));
    }
    expect(() => parseYard(edit((_, l) => { l[2]!.focusWeak = 6; }))).toThrow(/focusWeak/);
    expect(() => parseYard(edit((_, l) => { l[2]!.focusWeak = -1; }))).toThrow(/focusWeak/);
    expect(parseYard(edit((_, l) => { l[2]!.focusWeak = 5; }))[2]!.focusWeak).toBe(5);
    for (const w of [[5, 1], [1], [0, 3], [1.5, 3], 'ab']) {
      expect(() => parseYard(edit((_, l) => { l[2]!.wordLen = w; })), JSON.stringify(w)).toThrow(/wordLen/);
    }
    expect(() => parseYard(edit((_, l) => { l[2]!.name = ''; }))).toThrow(/expected name/);
    expect(() => parseYard(edit((r) => { (r.stages as Record<string, unknown>[])[2]!.name = ''; }))).toThrow(/expected name/);
    expect(() => parseYard(edit((r) => { (r.lengthBands as unknown[]).pop(); }))).toThrow(/no length band for stage 9/);
  });

  it('отвергает полосы длины: не [от, до], дробные, от > до, min > max, перекрытие', () => {
    // Ловит: кривая таблица полос, при которой урок попадает не в ту полосу или проверка длины матча молча не срабатывает.
    const band = (change: (b: Record<string, unknown>[]) => void) => edit((r) => change(r.lengthBands as Record<string, unknown>[]));
    expect(() => parseYard(band((b) => { b[0]!.stages = [1]; }))).toThrow(/stages \[from, to\]/);
    expect(() => parseYard(band((b) => { b[0]!.stages = 'ab'; }))).toThrow(/stages \[from, to\]/);
    expect(() => parseYard(band((b) => { b[0]!.stages = [1, 4.5]; }))).toThrow(/integers/);
    expect(() => parseYard(band((b) => { b[0]!.stages = [4, 1]; }))).toThrow(/after to/);
    expect(() => parseYard(band((b) => { b[0]!.min = 500; }))).toThrow(/above max/);
    expect(() => parseYard(band((b) => { b[1]!.stages = [4, 8]; }))).toThrow(/overlap/);
    expect(() => parseYard(band((b) => { b[0]!.min = 0.5; }))).toThrow(/min/);
  });
});

// --- словарь ----------------------------------------------------------------------------------------------

describe('словарь: parseDictionary', () => {
  const dict = (ru: Record<string, unknown>) => ({ ru: { words: ['а', 'ад'], phrases: ['повар подал плов'], chants: ['двор рад'], ...ru } });
  const parse = (ru: Record<string, unknown> = {}) => parseDictionary(dict(ru), keymap, LAYOUT, 'ru');

  it('читает слова, фразы и кричалки', () => {
    // Ловит: разбор путает списки или портит строки.
    expect(parse()).toEqual({ words: ['а', 'ад'], phrases: ['повар подал плов'], chants: ['двор рад'] });
  });

  it('отвергает: повтор, заглавную, пробел в слове, пробел по краям и двойной, длинную фразу, чужой знак', () => {
    // Ловит: в словарь просочились имена собственные, кривые пробелы или фраза, не влезающая в строку.
    expect(() => parse({ words: ['а', 'а'] })).toThrow(/duplicate/);
    expect(() => parse({ words: ['Ад'] })).toThrow(/lowercase/);
    expect(() => parse({ words: ['а д'] })).toThrow(/lowercase/);
    expect(() => parse({ phrases: [' двор рад'] })).toThrow(/spaces/);
    expect(() => parse({ phrases: ['двор рад '] })).toThrow(/spaces/);
    expect(() => parse({ chants: ['двор  рад'] })).toThrow(/spaces/);
    expect(() => checkDictionaryFits(parse({ phrases: ['повар подал плов повар подал плов'] }), 29)).toThrow(/longer/);
    expect(() => checkDictionaryFits(parse({ phrases: ['а б'], chants: ['двор рад'] }), 7)).toThrow(/chants\[0\]/);
    expect(() => checkDictionaryFits(parse(), 29)).not.toThrow();
    expect(() => parse({ words: ['ад1'] })).toThrow(/lowercase/);
    expect(() => parse({ words: ['ab'] })).toThrow(/lowercase/);
    expect(() => parse({ words: [''] })).toThrow(/expected string/);
    expect(() => parseDictionary({ ru: { words: ['а'] } }, keymap, LAYOUT, 'ru')).toThrow(/phrases/);
  });
});

// --- модель A80 -------------------------------------------------------------------------------------------

describe('словарь', () => {
  const raw = JSON.parse(readFileSync(join(__dirname, '../../src/content/dictionary.json'), 'utf8')) as unknown;
  const dict = parseDictionary(raw, keymap, LAYOUT, 'ru');
  const ROW = 'фывапролджэ';
  const fits = (text: string, keys: string) => [...text].every((ch) => ch === ' ' || keys.includes(ch));

  it('разбирается как есть; повтор слова parseDictionary отвергает', () => {
    // Ловит: повтор, заглавную, чужую раскладку, лишний пробел или фразу длиннее 29 знаков в dictionary.json.
    expect(dict.words.length).toBeGreaterThan(0);
    expect(() => parseDictionary({ ru: { ...dict, words: [...dict.words, dict.words[0]] } }, keymap, LAYOUT, 'ru')).toThrow();
  });

  it('фразы и кричалки влезают в самую узкую строку курса (сверка уже прошла при сборке уроков в tests/course/yard.ts)', () => {
    // Ловит: фразу длиннее строки атаки — она переносилась бы посреди слова; и что подготовка отдаёт тот же словарь.
    const width = Math.min(...courseLessons.map((x) => x.rowWidth));
    expect(width).toBe(29);
    expect(() => checkDictionaryFits(dict, width)).not.toThrow();
    expect(dictionary).toEqual(dict);
  });

  it('объём: слов ≥ 200, фраз ≥ 60, кричалок ≥ 10 (016-Р2, Р3)', () => {
    // Ловит: вычеркнули слишком много при вычитке — словарь не хватит на 32 урока.
    expect(dict.words.length).toBeGreaterThanOrEqual(200);
    expect(dict.phrases.length).toBeGreaterThanOrEqual(60);
    expect(dict.chants.length).toBeGreaterThanOrEqual(10);
  });

  it('всё — только из букв основного ряда ФЫВАОЛДЖПРЭ', () => {
    // Ловит: слово с буквой, которой нет во Дворе (е, у, и, я, ё), — урок его не сможет взять.
    for (const w of [...dict.words, ...dict.phrases, ...dict.chants]) expect(fits(w, ROW), w).toBe(true);
  });

  it('пулы по ступеням не пустеют: слов и фраз хватает на уроки со словами и фразами', () => {
    // Ловит: ступень без слов (генератор уйдёт в сочетания, MIN_POOL = 8) и мало фраз для уроков 27–32.
    const pool = (keys: string) => dict.words.filter((w) => fits(w, keys)).length;
    expect(pool('ыдвалоф')).toBeGreaterThanOrEqual(8);
    expect(pool('фываолдж')).toBeGreaterThanOrEqual(30);
    expect(pool('фываолджпр')).toBeGreaterThanOrEqual(150);
    expect(dict.phrases.filter((p) => fits(p, 'фываолджпр')).length).toBeGreaterThanOrEqual(40);
    expect(dict.chants.filter((c) => fits(c, 'фываолджпр')).length).toBeGreaterThanOrEqual(8);
  });

  it('фразы — 2–5 слов, кричалки — 2–3 слова', () => {
    // Ловит: одиночное слово среди фраз или слишком длинная строка, которую ребёнок не удержит в голове.
    for (const p of dict.phrases) expect(p.split(' ').length, p).toBeGreaterThanOrEqual(2);
    for (const p of dict.phrases) expect(p.split(' ').length, p).toBeLessThanOrEqual(5);
    for (const c of dict.chants) expect(c.split(' ').length, c).toBeLessThanOrEqual(3);
  });
});

describe('лестница Двора: файл против фикстуры', () => {
  const yard = courseLessons.filter((x) => x.league === 'yard');

  it('файл Двора совпадает с фикстурой по строгости: ступень, потолок, атаки, строки, g/c, разминка, флаги', () => {
    // Ловит: правку лестницы в файле без правки проверенной фикстуры (или наоборот).
    const fixture = parseYard(yardRaw());
    const key = (x: CourseLesson) => [x.stage, x.material, x.attacks, x.rows, x.g, x.c, x.warmup, x.friendly, x.control];
    expect(yard.map(key)).toEqual(fixture.map(key));
  });

  it('К26.1 «6 турнирных Горок» и CUP_BOOST = 1.225: 6 пиков > долин, ур. 9 focus "авлд", налёт с Кубком 20–21 тыс.', () => {
    const len = (n: number) => {
      const l = yard[n - 1]!;
      return l.warmup + 2 * l.attacks.reduce((a, b) => a + b, 0);
    };
    // 6 выраженных волн: каждая вершина заметно длиннее своей долины и следующего урока полёта.
    const waves: [number, number][] = [[1, 5], [6, 9], [10, 14], [15, 18], [22, 24], [27, 32]];
    for (const [valley, peak] of waves) expect(len(peak), `${valley}->${peak}`).toBeGreaterThan(len(valley) + 120);
    // Урок 9 — прицельная развязка смежных пальцев «авлд».
    expect(yard[8]!.focus).toBe('авлд');
    // Суммарный налёт Двора (32 урока + 7 матчей Кубка с CUP_BOOST = 1.225) в коридоре 20–21 тыс. знаков.
    expect(CUP_BOOST).toBe(1.225);
    const lessonsChars = yard.reduce((s, l) => s + l.warmup + 2 * l.attacks.reduce((a, b) => a + b, 0), 0);
    const cupChars = ROUNDS.reduce((s, anchor) => {
      const cl = cupLesson(anchor, yard, emptyForm())!;
      return s + cl.warmup + 2 * cl.attacks.reduce((a, b) => a + b, 0);
    }, 0);
    expect(lessonsChars + cupChars).toBeGreaterThanOrEqual(20000);
    expect(lessonsChars + cupChars).toBeLessThanOrEqual(21200);
  });
});
