/**
 * «Tab по защитникам» (057, игра 3; Момент 18, 13.12): пас игроку с названным номером — Tab, Shift+Tab, Enter/Пробел;
 * пять пасов. В каждой партии детерминированно гарантированы минимум 2 коротких прямых хода (+1/+2 → Tab) и минимум
 * 2 коротких обратных хода (-1/-2 → Shift+Tab) вперемешку.
 * Промах — нажатие, уводящее от нужного номера дальше кратчайшего пути; Enter на чужом; щелчок мышью.
 */
import cfg from '../../../content/learn.json';
import { createRandom, randomInt, shuffle } from '../../random';
import type { Playing } from './common';

export interface TabState extends Playing {
  /** Номера игроков по кругу фокуса. */
  numbers: readonly number[];
  /** Где фокус (индекс). */
  focus: number;
  /** Кому пас (индекс). */
  target: number;
  /** План коротких смещений по кругу на все пасы партии (+1/+2 или -1/-2). */
  deltas: readonly number[];
  /** Сколько пасов отдано. */
  passes: number;
  seed: number;
}

export type TabInput = 'tab' | 'shiftTab' | 'enter' | 'click';

/** Детерминированный план смещений для `total` пасов: ≥ 2 прямых (+1/+2) и ≥ 2 обратных (-1/-2) вперемешку. */
function buildDeltas(total: number, rnd: () => number): number[] {
  const short = (): number => 1 + randomInt(rnd, 2);
  const plan: number[] = [short(), short(), -short(), -short()];
  while (plan.length < total) plan.push((randomInt(rnd, 2) === 0 ? 1 : -1) * short());
  return shuffle(rnd, plan.slice(0, total));
}

function shiftIndex(n: number, focus: number, delta: number): number {
  return (((focus + delta) % n) + n) % n;
}

export function startTab(seed: number): TabState {
  const rnd = createRandom(seed);
  const { players, numberMax, passes: total } = cfg.play.tab;
  const numbers = shuffle(rnd, Array.from({ length: numberMax - 1 }, (_, i) => i + 2)).slice(0, players);
  const deltas = buildDeltas(total, rnd);
  return { numbers, focus: 0, target: shiftIndex(players, 0, deltas[0] ?? 1), deltas, passes: 0, seed, misses: 0, done: false };
}

export function inputTab(s: TabState, input: TabInput): TabState {
  if (s.done) return s;
  const n = s.numbers.length;
  const ahead = (s.target - s.focus + n) % n;
  const back = (s.focus - s.target + n) % n;
  if (input === 'click') return { ...s, misses: s.misses + 1 };
  if (input === 'tab' || input === 'shiftTab') {
    const forward = input === 'tab';
    // фокус уже на цели: любой Tab проскакивает её — промах
    const shortest = ahead !== 0 && (forward ? ahead <= back : back <= ahead);
    return { ...s, focus: (s.focus + (forward ? 1 : n - 1)) % n, misses: s.misses + (shortest ? 0 : 1) };
  }
  if (s.focus !== s.target) return { ...s, misses: s.misses + 1 };
  const passes = s.passes + 1;
  if (passes >= cfg.play.tab.passes) return { ...s, passes, done: true };
  const delta = s.deltas[passes] ?? (1 + randomInt(createRandom(s.seed * 17 + passes), n - 1));
  return { ...s, passes, target: shiftIndex(n, s.focus, delta) };
}
