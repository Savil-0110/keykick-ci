/**
 * Чистая модель карточек игроков титульной заставки `#/` (072 Т36, макет П17 Э9.01–02).
 * Без Vue, DOM и хранилища: строит список здоровых профилей и выбирает активного игрока по `resolveLastPlayer`.
 */
import { wornLook, type Look } from '../../app/album/locker';
import yard from '../../content/yard.json';
import { starsTotal } from '../../engine/album/prizes';
import { albumDef, type Album } from '../../engine/album/section';
import { clubDef, type Club } from '../../engine/club/section';
import { ruCourseDef } from '../../engine/course/section';
import { resolveLastPlayer, type Device } from '../../engine/save/device';
import type { Envelope } from '../../engine/save/envelope';

export interface SplashPlayerCard {
  pid: string;
  name: string;
  clubName: string;
  stars: number;
  maxStars: number;
  look: Look;
}

const DEFAULT_CLUB = clubDef.empty();
const DEFAULT_ALBUM = albumDef.empty();

/** Строит карточки здоровых игроков устройства в порядке `device.players` (или порядке массива). */
export function buildSplashCards(device: Device | null, envelopes: readonly Envelope[]): SplashPlayerCard[] {
  const byPid = new Map(envelopes.map((e) => [e.pid, e]));
  const ordered =
    device === null
      ? [...envelopes]
      : [...device.players]
          .sort((a, b) => a.order - b.order)
          .map((p) => byPid.get(p.pid))
          .filter((e): e is Envelope => e !== undefined);

  return ordered.map((env) => {
    const club = (env.sections[clubDef.name]?.data as Club | undefined) ?? DEFAULT_CLUB;
    const album = (env.sections[albumDef.name]?.data as Album | undefined) ?? DEFAULT_ALBUM;
    const course = (env.sections[ruCourseDef.name]?.data as { lessons: Record<string, { stars: number }> } | undefined) ?? { lessons: {} };
    const stars = starsTotal(course);
    return {
      pid: env.pid,
      name: env.name,
      clubName: club.name,
      stars,
      maxStars: yard.gold.maxStars,
      look: wornLook(album, club.kit, stars),
    };
  });
}

/**
 * Кого показать на карточке заставки `#/`:
 * 1) явно выбранного в переключателе на заставке (`overridePid`), если он в списке;
 * 2) последнего игравшего на устройстве (`resolveLastPlayer(device, healthyPids)`);
 * 3) первого здорового игрока;
 * 4) `null` — устройство чистое (`Э9.02`).
 */
export function pickSplashPlayer(
  device: Device | null,
  cards: readonly SplashPlayerCard[],
  overridePid?: string,
): SplashPlayerCard | null {
  if (cards.length === 0) return null;
  if (overridePid !== undefined) {
    const picked = cards.find((c) => c.pid === overridePid);
    if (picked !== undefined) return picked;
  }
  if (device !== null) {
    const last = resolveLastPlayer(
      device,
      cards.map((c) => c.pid),
    );
    if (last !== null) {
      const found = cards.find((c) => c.pid === last);
      if (found !== undefined) return found;
    }
  }
  return cards[0] ?? null;
}
