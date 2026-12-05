/**
 * Конфетти на победе (065 Т10в, кадры Э1.22/.32; 061 Т9): 76 обрывков в полосе поля над сеткой, числа — из генератора кадра
 * (`tools/mock-mk1/extra.mjs: resultConfetti`: общая чистая функция, зерно 7). Первые 38 сохраняют принятую раскладку. Случайности
 * снаружи нет, раскладка всегда одна и та же. Цвета клуба и золото; синего и красного нет (ТАБУ: жёлтое не касается синего).
 */

export interface Piece {
  /** Слева, px сцены (полоса 740 px). */
  left: number;
  /** Сверху, px полосы (высота 160). */
  top: number;
  /** Цвет обрывка. */
  color: string;
  /** Поворот, градусы. */
  rot: number;
}

export const CONFETTI_COLORS = ['#f4c24a', '#ffffff', '#3cb85a', '#e8e8e8', '#7ad67f', '#d9a63a'] as const;

const WAVE_COUNTS = [2, 4, 6, 10, 16, 16, 10, 6, 4, 2] as const;
const LAST_DELAY = 2280;

/** Задержка обрывка, мс: слабое начало, две самые плотные средние волны и спад; конец с slow (520 мс) — 2,8 с (061 Т9). */
export function confettiDelay(index: number): number {
  let start = 0;
  for (const [wave, count] of WAVE_COUNTS.entries()) {
    if (index < start + count) return Math.round((wave * LAST_DELAY) / (WAVE_COUNTS.length - 1));
    start += count;
  }
  return LAST_DELAY;
}

/** Вертикальный сдвиг к низу ворот: итоговый local top детерминированно лежит в 210…230, за карточкой «Победа». */
export function confettiFall(piece: Piece, index: number): number {
  return 210 + ((index * 7) % 21) - piece.top;
}

export function confetti(count = 76): Piece[] {
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const out: Piece[] = [];
  for (let i = 0; i < count; i++) {
    const left = Math.round(rnd() * 720);
    const top = Math.round(4 + rnd() * 140);
    out.push({ left, top, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#ffffff', rot: Math.round(rnd() * 180) });
  }
  return out;
}
