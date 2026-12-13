/**
 * Момент 19 (072 Т53, Ц4.2): знак первой звёздной вехи 10 ★ на надетой форме — на груди спереди и над фамилией на спине.
 * ТАБУ 071-Р91: золото на обычных палитрах, серебро у синего семейства, у красных и бордовых — мини-щит вместо звезды.
 * У каждого теста строка «Ловит:».
 */
import { describe, expect, it } from 'vitest';
import { kitColors, prizeOf } from '../../src/engine/album/kit';
import { CHEST_STAR_FROM, KANT_FROM, milestoneDeco } from '../../src/engine/album/locker';
import { KIT_IDS, PRIZE_IDS } from '../../src/engine/album/order';
import { hasRed, hexToRgb, hue, isBluish, kantTrim, KANT_GOLD, KANT_SILVER, milestoneMarks, paintKit, starTrim, yellowWithBlue, type KitDeco, type KitLayers } from '../../src/engine/club/paint';
import type { ClubKit } from '../../src/engine/club/section';
import { PALETTES } from '../../src/engine/club/start';
import { STAR_STEPS } from '../../src/engine/home/milestones';

/** Слой `n`×`n`: весь корпус (R) или кант (B), всё непрозрачное, без тени и блика. */
function layer(n: number, zone: [number, number, number]): KitLayers {
  const zones = new Uint8ClampedArray(n * n * 4);
  const shade = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    zones.set([...zone, 255], i * 4);
    shade.set([255, 0, 255, 255], i * 4);
  }
  return { width: n, height: n, zones, shade };
}
const boxOf = (n: number, back: boolean) => ({ x0: 0, y0: 0, sx: 1 / n, sy: 1 / n, ...(back ? { mirror: true } : {}) });
const rgbOf = (hex: string): number[] => hexToRgb(hex).map((c) => Math.round(c * 255));
const pixel = (px: Uint8ClampedArray, n: number, x: number, y: number): number[] => [...px.slice((y * n + x) * 4, (y * n + x) * 4 + 3)];
const GREEN: ClubKit = { pattern: 'plain', body: '#2f9a27', sleeves: '#ffffff', trim: '#ffffff' };
const RED: ClubKit = { pattern: 'plain', body: '#c8102e', sleeves: '#c8102e', trim: '#ffffff' };

describe('знак вехи 10 ★ на форме (Момент 19)', () => {
  it('К13 порог 10 ★ один на весь код: milestoneDeco, окно вех и кант 20 ★ не разъехались', () => {
    // Ловит: вторая копия числа 10 (окно вех и форма расходятся) или знак вехи на 9 ★ / без знака на 10 ★.
    expect(CHEST_STAR_FROM).toBe(10);
    expect(STAR_STEPS[0]).toEqual({ id: 'chest', stars: CHEST_STAR_FROM });
    expect(milestoneDeco(CHEST_STAR_FROM - 1)).toEqual({});
    expect(milestoneDeco(CHEST_STAR_FROM)).toEqual({ chest: true });
    expect(milestoneDeco(KANT_FROM - 1)).toEqual({ chest: true });
    expect(milestoneDeco(KANT_FROM)).toEqual({ chest: true, kant: true });
  });

  it('К13 спереди знак вехи — звезда на груди, золото на зелёной; без признака вехи спереди пусто', () => {
    // Ловит: звезда груди не рисуется спереди; рисуется без признака; цвет не из `starTrim`.
    const n = 200;
    const plain = paintKit(layer(n, [255, 0, 0]), GREEN, boxOf(n, false));
    const chest = paintKit(layer(n, [255, 0, 0]), GREEN, boxOf(n, false), { chest: true });
    expect(pixel(chest, n, Math.round(0.68 * n), Math.round(0.24 * n))).toEqual(rgbOf(starTrim(GREEN)));
    expect(rgbOf(starTrim(GREEN))).toEqual(rgbOf(KANT_GOLD));
    expect(pixel(plain, n, Math.round(0.68 * n), Math.round(0.24 * n))).not.toEqual(rgbOf(KANT_GOLD));
    expect(paintKit(layer(n, [255, 0, 0]), GREEN, boxOf(n, false), { chest: false })).toEqual(plain);
  });

  it('К13 на спине знак вехи — одна звезда над фамилией; свои звёзды призовой её заменяют, не складываются', () => {
    // Ловит: на спине знака 10 ★ нет; он наезжает на звёзды «Звёздной» или рисуется при двух её звёздах рядом.
    const n = 200;
    const back = boxOf(n, true);
    const plain = paintKit(layer(n, [255, 0, 0]), GREEN, back);
    const chest = paintKit(layer(n, [255, 0, 0]), GREEN, back, { chest: true });
    expect(pixel(chest, n, n / 2, Math.round(0.07 * n))).toEqual(rgbOf(KANT_GOLD));
    expect(pixel(plain, n, n / 2, Math.round(0.07 * n))).not.toEqual(rgbOf(KANT_GOLD));
    const own = paintKit(layer(n, [255, 0, 0]), GREEN, back, { stars: 2 });
    expect(paintKit(layer(n, [255, 0, 0]), GREEN, back, { stars: 2, chest: true })).toEqual(own);
    expect(pixel(own, n, n / 2, Math.round(0.07 * n))).not.toEqual(rgbOf(KANT_GOLD)); // две звезды по бокам от оси
  });

  it('К13 ТАБУ 071-Р91: у красной и бордовой формы вместо звезды — мини-щит (спереди и сзади), у синей — серебро', () => {
    // Ловит: красное со звездой (звезда вехи на красной форме); щит нарисован звездой; серебро у синих не включилось.
    const n = 200;
    for (const body of ['#c8102e', '#7a1020']) {
      const kit: ClubKit = { ...RED, body, sleeves: body };
      for (const front of [true, false]) {
        const marks = milestoneMarks(kit, { chest: true }, front);
        expect(marks, body).toHaveLength(1);
        expect(marks[0]!.shield, body).toBe(true);
        const box = boxOf(n, !front);
        const out = paintKit(layer(n, [255, 0, 0]), kit, box, { chest: true });
        const plain = paintKit(layer(n, [255, 0, 0]), kit, box);
        const m = marks[0]!;
        const cx = Math.round(m.u * n);
        const cy = Math.round(m.v * n);
        const r = Math.round(m.r * n);
        const white = rgbOf(starTrim(kit));
        const corner = [cx + Math.round(0.7 * r), cy - Math.round(0.9 * r)] as const;
        expect(pixel(out, n, cx, cy), body).toEqual(white); // центр щита закрашен
        expect(pixel(out, n, ...corner), body).toEqual(white); // верхний угол щита — у звезды там ткань
        expect(pixel(plain, n, ...corner), body).not.toEqual(white);
      }
    }
    const blue = PALETTES.find((p) => p.body === '#2f6fe0')!;
    expect(starTrim(blue)).toBe(KANT_SILVER);
    expect(milestoneMarks(blue, { chest: true }, true)[0]!.shield).toBe(false);
  });

  it('К13 перебор «все палитры × 13 форм альбома × призовые × кант 20 ★ × грудь/спина»: 0 нарушений ТАБУ 071-Р91', () => {
    // Ловит: золото знака или канта касается синего (серебро не включилось, в том числе по синему канту/полосам); красное со звездой.
    const kits: Array<{ name: string; kit: ClubKit; deco: KitDeco }> = [];
    for (const p of PALETTES) kits.push({ name: `палитра ${p.body}`, kit: p, deco: {} });
    expect(KIT_IDS).toHaveLength(13);
    for (const id of KIT_IDS) kits.push({ name: `форма ${id}`, kit: kitColors(id)!, deco: {} });
    for (const id of PRIZE_IDS) {
      const prize = prizeOf(id)!;
      for (const base of prize.kit === null ? PALETTES : [prize.kit]) kits.push({ name: `приз ${id} на ${base.body}`, kit: base, deco: prize.deco });
    }
    expect(kits.length).toBeGreaterThan(30);
    const bad: string[] = [];
    const n = 60;
    /** Есть ли у `px` золотой пиксель (оттенок 38…62°), которого нет в `base` — то есть добавленный знаком или кантом вехи (своя отделка формы не считается). */
    const gold = (px: Uint8ClampedArray, base: Uint8ClampedArray): boolean => {
      for (let i = 0; i < px.length; i += 4) {
        if ((px[i + 3] ?? 0) === 0 || [0, 1, 2].every((c) => px[i + c] === base[i + c])) continue;
        const h = hue(`#${[0, 1, 2].map((c) => (px[i + c] ?? 0).toString(16).padStart(2, '0')).join('')}`);
        if (h !== null && h >= 38 && h <= 62) return true;
      }
      return false;
    };
    for (const { name, kit, deco } of kits) {
      for (const kant of [false, true]) {
        const d: KitDeco = { ...deco, chest: true, ...(kant ? { kant: true } : {}) };
        for (const front of [true, false]) {
          const where = `${name}${kant ? ' + кант' : ''} ${front ? 'грудь' : 'спина'}`;
          const marks = milestoneMarks(kit, d, front);
          if (marks.some((m) => !m.shield) && hasRed(kit)) bad.push(`${where}: красное со звездой`);
          if (marks.length > 0 && yellowWithBlue({ ...kit, trim: starTrim(kit) })) bad.push(`${where}: цвет знака касается синего`);
          if (kant && yellowWithBlue({ ...kit, trim: kantTrim(kit) })) bad.push(`${where}: кант касается синего`);
          if (isBluish(kit) && marks.length > 0 && starTrim(kit) !== KANT_SILVER) bad.push(`${where}: у синего не серебро`);
          if (!isBluish(kit)) continue;
          for (const zone of [[255, 0, 0], [0, 0, 255]] as Array<[number, number, number]>) {
            // знак лежит на корпусе (зона R); на зоне канта (B) проверяем один кант — край знака по своей жёлтой окантовке палитры не считаем
            const base = paintKit(layer(n, zone), kit, boxOf(n, !front), deco);
            const test = zone[0] === 255 ? d : { ...d, chest: false };
            if (gold(paintKit(layer(n, zone), kit, boxOf(n, !front), test), base)) bad.push(`${where}: на холсте золотой пиксель у синей формы`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
});