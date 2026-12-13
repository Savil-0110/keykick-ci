/**
 * Окно «Награды Двора» (072 Т53, лист П18, кадры Э9.09–12): из `milestonesView` (движок: пороги, состояния, остаток) собирает то, что рисует окно —
 * витрину «Следующая награда» выбранной шкалы и сетку 3×3 (7 вех звёзд, затем 2 вехи болельщиков). Чистая: тексты из `ru.rewards`, ничего не считает сама.
 * Звёзды — одна «следующая» веха на шкалу; на шкале выбранной вкладки она подсвечена (`focus`), на другой — просто закрыта.
 */
import type { ArtKey } from '../../art/assets';
import type { FanStepId, MilestonesView, StarStepId } from '../../engine/home/milestones';
import { ru } from '../../i18n/ru';
import { fill } from '../home/texts';

export type RewardTab = 'stars' | 'fans';
/** Что нарисовать в окошке: форма клуба (`prize` — призовая форма, иначе клубная; `stars` — порог знака вехи), объёмная звезда или картинка. */
export type Thumb = { kind: 'shirt'; prize: string | null; stars: number } | { kind: 'star'; star: 'full' | 'new' } | { kind: 'art'; art: ArtKey };

export interface RewardTile {
  id: string;
  scale: RewardTab;
  /** Число на значке: порог звёзд или болельщиков (звезду и значок толпы рисует вид). */
  badge: string;
  name: string;
  where: string;
  foot: string;
  mode: 'done' | 'focus' | 'locked';
  thumb: Thumb;
}
export interface Showcase {
  scale: RewardTab;
  lab: string;
  thumb: Thumb;
  title: string;
  sub: string;
  pct: number;
  num: string;
  left: string;
  note: string;
}
export interface RewardsVm { showcase: Showcase; tiles: RewardTile[]; cup: boolean; allStars: number }

const t = ru.rewards;
const NB = String.fromCharCode(160);
/** Число с пробелом-разделителем тысяч, который не переносится: «18 400». */
export const numNb = (n: number): string => n.toLocaleString('ru-RU').replace(/\s/g, NB);

const STAR_THUMB: Record<StarStepId, (stars: number) => Thumb> = {
  chest: (stars) => ({ kind: 'shirt', prize: null, stars }),
  kant: (stars) => ({ kind: 'shirt', prize: null, stars }),
  form1: (stars) => ({ kind: 'shirt', prize: 'p-star1', stars }),
  sector: () => ({ kind: 'star', star: 'full' }),
  sparks: () => ({ kind: 'star', star: 'new' }),
  form2: (stars) => ({ kind: 'shirt', prize: 'p-star2', stars }),
  plaque: () => ({ kind: 'art', art: 'albumMuseumGold' }),
};
const FAN_THUMB: Record<FanStepId, Thumb> = { stand: { kind: 'art', art: 'shopSeatsClub' }, sector: { kind: 'art', art: 'shopYardWhole' } };

const pct = (n: number, to: number): number => (to > 0 ? Math.max(0, Math.min(100, Math.round((n / to) * 100))) : 100);

export function rewardsOf(ms: MilestonesView, tab: RewardTab, club: string): RewardsVm {
  const last = ms.fans.steps[ms.fans.steps.length - 1];
  const sector = ms.fans.steps.find((s) => s.id === 'sector');
  const vars = { club, total: numNb(last?.fans ?? 0), need: sector?.needStars ?? 0 };
  const focus = tab === 'stars' ? ms.stars.next?.id : ms.fans.next?.id;

  const starTiles = ms.stars.steps.map((s): RewardTile => {
    const x = t.stars[s.id];
    return {
      id: s.id, scale: 'stars', badge: String(s.stars), name: fill(x.name, vars), where: fill(x.where, vars),
      foot: s.state === 'done' ? t.got : fill(t.starLeft, { n: s.stars - ms.stars.n }),
      mode: s.state === 'done' ? 'done' : s.id === focus && tab === 'stars' ? 'focus' : 'locked',
      thumb: STAR_THUMB[s.id](s.stars),
    };
  });
  const fanTiles = ms.fans.steps.map((s): RewardTile => {
    const x = t.fans[s.id];
    const needy = s.needStars !== null && ms.stars.n < s.needStars;
    return {
      id: s.id, scale: 'fans', badge: numNb(s.fans), name: fill(x.name, vars), where: fill(x.where, vars),
      foot: s.state === 'done' ? t.got : fill(needy ? t.fanFootNeed : t.fanFoot, { n: numNb(ms.fans.n), to: numNb(s.fans), need: s.needStars ?? 0 }),
      mode: s.state === 'done' ? 'done' : s.id === focus && tab === 'fans' ? 'focus' : 'locked',
      thumb: FAN_THUMB[s.id],
    };
  });

  const showcase = tab === 'stars' ? starsShowcase(ms, vars) : fansShowcase(ms, vars);
  return { showcase, tiles: [...starTiles, ...fanTiles], cup: ms.stadiumFull, allStars: ms.stars.steps.length };
}

function starsShowcase(ms: MilestonesView, vars: Record<string, string | number>): Showcase {
  const next = ms.stars.next;
  const step = ms.stars.steps.find((s) => s.id === next?.id) ?? ms.stars.steps[ms.stars.steps.length - 1]!;
  const x = t.stars[step.id];
  const done = ms.stars.steps.filter((s) => s.state === 'done').length;
  return {
    scale: 'stars', lab: next ? t.lab.stars : t.lab.starsDone, thumb: STAR_THUMB[step.id](step.stars),
    title: fill('title' in x ? x.title : x.name, vars), sub: fill(x.sub, vars), note: fill(x.note, vars),
    pct: next ? pct(ms.stars.n, next.stars) : 100,
    num: next ? fill(t.starNum, { n: ms.stars.n, to: next.stars, left: next.left }) : fill(t.starAllNum, { n: ms.stars.n }),
    left: next ? fill(t.starOpen, { k: done, all: ms.stars.steps.length }) : t.starAll,
  };
}

function fansShowcase(ms: MilestonesView, vars: Record<string, string | number>): Showcase {
  const next = ms.fans.next;
  const step = ms.fans.steps.find((s) => s.id === next?.id) ?? ms.fans.steps[ms.fans.steps.length - 1]!;
  const x = t.fans[step.id];
  const sector = next?.id === 'sector';
  const left = !next
    ? t.fanAll
    : next.needStars > 0 && next.left === 0
      ? fill(t.fanOnlyStars, { need: next.needStars })
      : next.needStars > 0
        ? fill(t.fanLeftNeed, { left: numNb(next.left), need: next.needStars })
        : sector
          ? fill(t.fanLeftOk, { left: numNb(next.left), n: ms.stars.n, need: step.needStars ?? 0 })
          : fill(t.fanLeft, { left: numNb(next.left) });
  return {
    scale: 'fans', lab: next ? t.lab.fans : t.lab.fansDone, thumb: FAN_THUMB[step.id],
    title: fill(x.name, vars), sub: fill(x.sub, vars), note: fill(x.note, vars),
    pct: next ? pct(ms.fans.n, next.fans) : 100,
    num: next ? fill(t.fanNum, { n: numNb(ms.fans.n), to: numNb(next.fans) }) : fill(t.fanAllNum, { n: numNb(ms.fans.n) }),
    left,
  };
}