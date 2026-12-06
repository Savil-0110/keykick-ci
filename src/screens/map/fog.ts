/**
 * Хелперы тумана Карты Двора (Ц2.8): определение узлов, открывшихся с прошлого показа Карты (в том числе после размонтирования на время матча).
 */
import type { YardState } from '../../engine/map';

export interface FogNode {
  stage: number;
  state: YardState;
}

/** Ключ области карты по составу узлов (без изменения формата сохранения). */
export const fogScopeOf = (nodes: readonly FogNode[]): string => nodes.map((n) => n.stage).join(',');

/** Идентификаторы узлов, сейчас закрытых туманом. */
export const fogIdsOf = (nodes: readonly FogNode[]): Set<string> => new Set(nodes.filter((n) => n.state === 'fog').map((n) => String(n.stage)));

/**
 * Узлы, которые были в `fog` при прошлом показе Карты, а теперь открыты (`state !== 'fog'`).
 * При первом показе (`prevFog === undefined`) возвращает пустой список — анимация не запускается.
 */
export function findNewlyClearedFog(prevFog: ReadonlySet<string> | undefined, nextNodes: readonly FogNode[]): number[] {
  if (!prevFog) return [];
  const cleared: number[] = [];
  for (const n of nextNodes) {
    if (n.state !== 'fog' && prevFog.has(String(n.stage))) cleared.push(n.stage);
  }
  return cleared;
}
