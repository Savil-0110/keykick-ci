/**
 * Выбор строк из режиссёрских рецептов `recipes.json` (Методика keykick v2.4, 073 Т1).
 * Чистые функции: случайность от `seed` и номера попытки `attempt`, адаптация — от `stats?.keyErrors`.
 * При `attempt === 0` и пустых ошибках всегда отдаёт канон `[0]` (`V22_RECIPES`).
 */
import type { PackLessonRecipe, RecipeSlot } from '../../content/schema/pack';
import { createRandom, randomInt } from '../random';
import type { Keymap, Layout } from '../typing/keymap';
import type { TypingStats } from '../typing/typing';
import type { CourseLesson } from './lesson';

const SALT_WARMUP = 0x5eed;
const SALT_SECOND = 0x51ed27;
const SALT_EXTRA = 0x2c9277b5;

/** Нормализует слот рецепта (`string | string[]`) в непустой список вариантов. */
export function slotVariants(slot: RecipeSlot): readonly string[] {
  return Array.isArray(slot) ? slot : [slot];
}

/** Ошибки игрока по строчным буквам раскладки из `stats.keyErrors`. */
function errorCharWeights(layout: Layout, map: Keymap, stats?: TypingStats): Map<string, number> {
  const out = new Map<string, number>();
  if (!stats) return out;
  for (const [code, count] of Object.entries(stats.keyErrors)) {
    if (!count || count <= 0) continue;
    const ch = map.byCode.get(code)?.chars?.[layout]?.[0]?.toLowerCase();
    if (ch) out.set(ch, (out.get(ch) ?? 0) + count);
  }
  return out;
}

/** Оценка строки по суммарному весу ошибочных букв игрока. */
function errorScore(line: string, errChars: ReadonlyMap<string, number>): number {
  let score = 0;
  for (const ch of line) score += errChars.get(ch.toLowerCase()) ?? 0;
  return score;
}

/**
 * Выбор одного варианта из слота рецепта:
 * - `attempt === 0` и нет ошибок — всегда канон `[0]`;
 * - есть ошибки — приоритет вариантам с наибольшим покрытием проблемных клавиш + детерминированный сдвиг от `errHash`;
 * - при `attempt > 0` (переигровка) — детерминированный выбор из пула от `seed + attempt`.
 */
export function pickSlot(
  slot: RecipeSlot,
  seed: number,
  attempt: number,
  slotIndex: number,
  errChars: ReadonlyMap<string, number>,
): string {
  const variants = slotVariants(slot);
  if (variants.length <= 1) return variants[0] ?? '';
  if (attempt <= 0 && errChars.size === 0) return variants[0]!;

  let pool: readonly string[] = variants;
  let errHash = 0;
  if (errChars.size > 0) {
    for (const [ch, count] of errChars) {
      errHash = (Math.imul(errHash ^ ch.charCodeAt(0), 16777619) + count) >>> 0;
    }
    const scores = variants.map((v) => errorScore(v, errChars));
    const best = Math.max(...scores);
    const worst = Math.min(...scores);
    if (best > worst) pool = variants.filter((_, i) => scores[i] === best);
  }
  if (pool.length === 1) return pool[0]!;
  const mix = (Math.imul(seed ^ errHash ^ (attempt * 2654435761), 1664525) + slotIndex * 1013904223) >>> 0;
  const rnd = createRandom(mix);
  return pool[randomInt(rnd, pool.length)]!;
}

/** Разминка по рецепту урока (если рецепт есть); `null` — рецепта нет, работать по генератору. */
export function recipeWarmup(lesson: CourseLesson, seed: number, map: Keymap, stats?: TypingStats): string[][] | null {
  if (!lesson.recipe) return null;
  if (lesson.warmup <= 0) return [];
  const attempt = lesson.attempt ?? 0;
  const errChars = errorCharWeights(lesson.layout, map, stats);
  return lesson.recipe.warmup.map((block, bi) =>
    block.map((slot, si) => pickSlot(slot, seed ^ SALT_WARMUP, attempt, bi * 16 + si, errChars)),
  );
}

/** Атаки одного тайма по рецепту урока (массив атак, каждая атака — точный массив строк без переупаковки). */
export function recipeHalf(
  lesson: CourseLesson,
  seed: number,
  map: Keymap,
  stats: TypingStats | undefined,
  second: boolean,
): string[][] | null {
  if (!lesson.recipe) return null;
  const attempt = lesson.attempt ?? 0;
  const errChars = errorCharWeights(lesson.layout, map, stats);
  const blocks = second ? lesson.recipe.half2 : lesson.recipe.half1;
  const halfSeed = second ? seed + SALT_SECOND : seed;
  return blocks.map((block, bi) =>
    block.map((slot, si) => pickSlot(slot, halfSeed, attempt, bi * 16 + si, errChars)),
  );
}

/** Доп. время по рецепту урока (точный массив строк атаки). */
export function recipeExtra(lesson: CourseLesson, seed: number, map: Keymap, stats?: TypingStats): string[] | null {
  if (!lesson.recipe) return null;
  const attempt = lesson.attempt ?? 0;
  const errChars = errorCharWeights(lesson.layout, map, stats);
  return lesson.recipe.extra.map((slot, si) => pickSlot(slot, seed + SALT_EXTRA, attempt, si, errChars));
}

/** Собирает уникальные слоты из рецептов всех пройденных уроков до якоря для добора строк Кубка. */
function collectPassedSlots(course: readonly CourseLesson[], anchor: number): RecipeSlot[] {
  const seen = new Set<string>();
  const out: RecipeSlot[] = [];
  for (const l of course) {
    if (l.n > anchor || !l.recipe) continue;
    const blocks = [...l.recipe.half1, ...l.recipe.half2, l.recipe.extra];
    for (const block of blocks) {
      for (const slot of block) {
        const key = slotVariants(slot)[0] ?? '';
        if (key && !seen.has(key)) {
          seen.add(key);
          out.push(slot);
        }
      }
    }
  }
  return out;
}

/** Выбирает лучший слот из пула пройденных уроков под целевую длину `need` и слабые клавиши `weakChars`. */
function bestExtraSlot(
  pool: readonly RecipeSlot[],
  need: number,
  weakChars: string,
  used: ReadonlySet<string>,
  offset: number,
): RecipeSlot {
  let best = pool[offset % pool.length]!;
  let bestRank = -Infinity;
  for (let i = 0; i < pool.length; i++) {
    const slot = pool[(i + offset) % pool.length]!;
    const head = slotVariants(slot)[0] ?? '';
    const lenDiff = Math.abs(head.length - need);
    let weakHits = 0;
    for (const ch of head) if (weakChars.includes(ch)) weakHits++;
    const freshBonus = used.has(head) ? -8 : 4;
    const rank = freshBonus + weakHits * 1.5 - lenDiff * 1.2;
    if (rank > bestRank) {
      bestRank = rank;
      best = slot;
    }
  }
  return best;
}

/**
 * Рецепт матча Кубка (`×1,225` по рецептам без `distinctWord`/`pseudoWord`, 073 Т1):
 * берёт строки якоря и добирает по 1 вычитанной строке из пройденных уроков с упором на слабые пальцы.
 */
export function cupRecipe(
  base: CourseLesson,
  course: readonly CourseLesson[],
  weakChars: string,
  targetAttacks: readonly number[],
): PackLessonRecipe | undefined {
  if (!base.recipe) return undefined;
  const pool = collectPassedSlots(course, base.n);
  if (pool.length === 0) return base.recipe;

  const used = new Set<string>();
  const boostBlock = (block: readonly RecipeSlot[], target: number, salt: number): RecipeSlot[] => {
    const baseLen = block.map((s) => slotVariants(s)[0] ?? '').join(' ').length;
    const need = Math.max(8, Math.min(base.rowWidth, target - baseLen - 1));
    const added = bestExtraSlot(pool, need, weakChars, used, salt);
    used.add(slotVariants(added)[0] ?? '');
    return [...block, added];
  };

  const half1 = base.recipe.half1.map((b, i) => boostBlock(b, targetAttacks[i] ?? base.attacks[i] ?? 29, i * 3 + 1));
  const half2 = base.recipe.half2.map((b, i) => boostBlock(b, targetAttacks[i] ?? base.attacks[i] ?? 29, i * 3 + 17));
  const extraTarget = targetAttacks.at(-1) ?? base.attacks.at(-1) ?? 29;
  const extra = boostBlock(base.recipe.extra, extraTarget, 41);
  return {
    rows: base.recipe.rows + 1,
    warmup: base.recipe.warmup,
    half1,
    half2,
    extra,
  };
}
