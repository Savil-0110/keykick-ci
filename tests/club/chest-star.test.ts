/**
 * Момент 19 (072 Т53, Ц4.2): знак первой звёздной вехи 10 ★ на надетой форме — на груди спереди и над фамилией на спине.
 * ТАБУ 071-Р91: золото на обычных палитрах, серебро у синего семейства, у красных и бордовых — мини-щит вместо звезды.
 * У каждого теста строка «Ловит:».
 */
import { describe, expect, it } from 'vitest';
import { kitColors, prizeOf } from '../../src/engine/album/kit';
import { CHEST_STAR_FROM, KANT_FROM, milestoneDeco } from '../../src/engine/album/locker';
import { KIT_IDS, PRIZE_IDS } from '../../src/engine/album/order';
import { EMBROIDER_BRONZE, EMBROIDER_DARK, STAR_PLATINUM, fabricAt, hasRed, hexToRgb, hue, isBluish, isBluishColor, kantTrim, KANT_GOLD, KANT_SILVER, markStyle, milestoneMarks, paintKit, starTrim, type KitDeco, type KitLayers } from '../../src/engine/club/paint';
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

  it('К13 перебор «все палитры × 13 форм альбома × призовые × вехи 10/20/80 ★ × грудь/спина»: 0 нарушений ТАБУ 071-Р91 (уточнено 17.12)', () => {
    // Ловит: золото знака на синей ткани (u, v); золото канта на синем корпусе/рукаве; красное со звездой.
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
    const isYellow = (hex: string): boolean => {
      const h = hue(hex);
      return h !== null && h >= 38 && h <= 62;
    };
    for (const { name, kit, deco } of kits) {
      const sleeves = kit.sleeves === 'split' ? [kit.body, kit.alt ?? kit.body] : [kit.sleeves];
      const kantOnBlue = isBluishColor(kit.body) || sleeves.some(isBluishColor);
      for (const kant of [false, true]) {
        const d: KitDeco = { ...deco, chest: true, ...(kant ? { kant: true } : {}) };
        for (const front of [true, false]) {
          const where = `${name}${kant ? ' + кант' : ''} ${front ? 'грудь' : 'спина'}`;
          const marks = milestoneMarks(kit, d, front);
          if (marks.some((m) => !m.shield) && hasRed(kit)) bad.push(`${where}: красное со звездой`);
          if (kant && kantOnBlue && isYellow(kantTrim(kit))) bad.push(`${where}: золотой кант на синем корпусе/рукаве`);
          for (const m of marks) {
            const st = markStyle(kit, m, !front);
            const localBlue = isBluishColor(fabricAt(kit, m.u, m.v, !front));
            if (localBlue && (isYellow(st.fill) || isYellow(st.rim))) bad.push(`${where}: золотой знак на синей ткани (${m.u}, ${m.v})`);
          }
          if (kant && kantOnBlue) {
            const base = paintKit(layer(n, [0, 0, 255]), kit, boxOf(n, !front), deco);
            if (gold(paintKit(layer(n, [0, 0, 255]), kit, boxOf(n, !front), { ...d, chest: false }), base)) bad.push(`${where}: на зоне канта золотой пиксель у синей формы`);
          }
          const allLocalBlue = marks.length > 0 && marks.every((m) => isBluishColor(fabricAt(kit, m.u, m.v, !front)));
          if (allLocalBlue) {
            const base = paintKit(layer(n, [255, 0, 0]), kit, boxOf(n, !front), deco);
            if (gold(paintKit(layer(n, [255, 0, 0]), kit, boxOf(n, !front), d), base)) bad.push(`${where}: на синей ткани золотой пиксель знака`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('К13 Момент 5 (17.12): локальная ткань (u, v) и вышитый ободок ~1.5 px — золото с тёмным ободком на № 5 «Гром», платина с тёмным ободком на синей № 1', () => {
    // Ловит: золото на белом полотне № 5 «Гром» ошибочно гасится в серебро; отсутствует вышитый ободок знака; золото на сплошной синей груди.
    const n = 200;
    const grom = PALETTES.find((p) => p.body === '#f4f4f4')!;
    const blue = PALETTES.find((p) => p.body === '#2f6fe0')!;
    const gromOut = paintKit(layer(n, [255, 0, 0]), grom, boxOf(n, false), { chest: true });
    const cx = Math.round(0.68 * n);
    const cy = Math.round(0.24 * n);
    const rad = Math.round(0.055 * n);
    // Центр звезды на белом полотне № 5 «Гром» — тёпло-золотой
    expect(pixel(gromOut, n, cx, cy)).toEqual(rgbOf(KANT_GOLD));
    // В области ободка вокруг звезды есть тёмно-бронзовые пиксели (значительно темнее белой ткани #f4f4f4)
    let bronzeRimPixels = 0;
    const bronze = rgbOf(EMBROIDER_BRONZE);
    for (let y = cy - rad - 3; y <= cy + rad + 3; y++) {
      for (let x = cx - rad - 3; x <= cx + rad + 3; x++) {
        const px = pixel(gromOut, n, x, y);
        if (Math.abs(px[0]! - bronze[0]!) <= 20 && Math.abs(px[1]! - bronze[1]!) <= 20 && Math.abs(px[2]! - bronze[2]!) <= 20) bronzeRimPixels++;
      }
    }
    expect(bronzeRimPixels).toBeGreaterThan(10);
    // На сплошной синей груди № 1 — платиново-белая звезда с глубоким тёмным ободком
    const blueOut = paintKit(layer(n, [255, 0, 0]), blue, boxOf(n, false), { chest: true });
    expect(pixel(blueOut, n, cx, cy)).toEqual(rgbOf(STAR_PLATINUM));
    let darkRimPixels = 0;
    const dark = rgbOf(EMBROIDER_DARK);
    for (let y = cy - rad - 3; y <= cy + rad + 3; y++) {
      for (let x = cx - rad - 3; x <= cx + rad + 3; x++) {
        const px = pixel(blueOut, n, x, y);
        if (Math.abs(px[0]! - dark[0]!) <= 20 && Math.abs(px[1]! - dark[1]!) <= 20 && Math.abs(px[2]! - dark[2]!) <= 20) darkRimPixels++;
      }
    }
    expect(darkRimPixels).toBeGreaterThan(10);
  });

  it('К13 Момент 5 (17.12): кант 20 ★ kantTrim не сливается белым по белому на № 5 «Гром» и даёт графит на светло-голубом рукаве', () => {
    // Ловит: кант 20 ★ на № 5 «Гром» превращает синий воротник в белый по белому (#ffffff на #f4f4f4); золото на голубом рукаве.
    const grom = PALETTES.find((p) => p.body === '#f4f4f4')!;
    expect(kantTrim(grom)).toBe(KANT_GOLD);
    const comet = kitColors('comet')!;
    expect(kantTrim(comet)).toBe(KANT_GOLD);
    const skySleeve: ClubKit = { pattern: 'plain', body: '#7fc8f0', sleeves: '#7fc8f0', trim: '#1d4fa0' };
    const skyTrim = kantTrim(skySleeve);
    expect(skyTrim).not.toBe(KANT_GOLD);
    expect(skyTrim).not.toBe('#ffffff');
    const blue = PALETTES.find((p) => p.body === '#2f6fe0')!;
    expect(kantTrim(blue)).toBe('#ffffff');
  });

  it('К13 Момент 8 ч. 2 (17.12): bluish сужен до 195..255° — бирюза и фиолет получают настоящее золото', () => {
    // Ловит: широкий bluish 176..300° лишает бирюзовые (№ 9, p-turq) и фиолетовые (№ 7) клубы золота.
    const violet = PALETTES.find((p) => p.body === '#6a2c91')!;
    const turq = PALETTES.find((p) => p.body === '#12a4a8')!;
    const prizeTurq = prizeOf('p-turq')!.kit!;
    for (const kit of [violet, turq, prizeTurq]) {
      expect(isBluish(kit), kit.body).toBe(false);
      expect(starTrim(kit), kit.body).toBe(KANT_GOLD);
      expect(kantTrim(kit), kit.body).toBe(KANT_GOLD);
    }
  });
});

describe('двойной наградной кант 20 ★ (074 Т3, Момент 12, 20.12)', () => {
  /** Слой `n`×`n`: полоса канта (зона B) в строках 20…39, остальное — без зон; непрозрачно, без тени и блика. */
  function bandLayer(n: number): KitLayers {
    const zones = new Uint8ClampedArray(n * n * 4);
    const shade = new Uint8ClampedArray(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const y = Math.floor(i / n);
      zones.set(y >= 20 && y < 40 ? [0, 0, 255, 255] : [0, 0, 0, 0], i * 4);
      shade.set([255, 0, 255, 255], i * 4);
    }
    return { width: n, height: n, zones, shade };
  }

  it('К13 прожилка идёт посередине полосы канта: середина — цвет прожилки, край — цвет канта, без канта прожилки нет', () => {
    // Ловит: кант 20 ★ снова однотонный (прожилки нет) или прожилка сползла к краю полосы / появилась без `kant`.
    const n = 100;
    const on = paintKit(bandLayer(n), GREEN, boxOf(n, false), { kant: true });
    expect(pixel(on, n, 50, 29)).toEqual(rgbOf(EMBROIDER_BRONZE));
    expect(pixel(on, n, 50, 30)).toEqual(rgbOf(EMBROIDER_BRONZE));
    expect(pixel(on, n, 50, 22)).toEqual(rgbOf(KANT_GOLD));
    expect(pixel(on, n, 50, 37)).toEqual(rgbOf(KANT_GOLD));
    const off = paintKit(bandLayer(n), GREEN, boxOf(n, false), {});
    expect(pixel(off, n, 50, 29)).toEqual(rgbOf(GREEN.trim));
  });

  it('К13 на синем семействе кант светлый платиново-белый, прожилка глубокая тёмно-синяя, золота нет (ТАБУ)', () => {
    // Ловит: белый или золотой кант на синей форме; прожилка слилась с полосой.
    const n = 100;
    const blue = PALETTES.find((p) => p.body === '#2f6fe0')!;
    const out = paintKit(bandLayer(n), blue, boxOf(n, false), { kant: true });
    expect(pixel(out, n, 50, 29)).toEqual(rgbOf(EMBROIDER_DARK));
    expect(pixel(out, n, 50, 22)).toEqual(rgbOf('#ffffff'));
    expect(isBluish(blue)).toBe(true);
  });

  it('К13 звёздная окантовка подола: звёзды цвета канта при `kant`, на красной форме и без `kant` их нет', () => {
    // Ловит: окантовка рисуется без канта; звёзды на красной/бордовой форме (ТАБУ); цвет звёзд не из `kantTrim`.
    const n = 600;
    const cx = Math.round(0.15 * n);
    const cy = Math.round(0.98 * n);
    const on = paintKit(layer(n, [255, 0, 0]), GREEN, boxOf(n, false), { kant: true });
    expect(pixel(on, n, cx, cy)).toEqual(rgbOf(KANT_GOLD));
    const off = paintKit(layer(n, [255, 0, 0]), GREEN, boxOf(n, false), {});
    expect(pixel(off, n, cx, cy)).not.toEqual(rgbOf(KANT_GOLD));
    const red = paintKit(layer(n, [255, 0, 0]), RED, boxOf(n, false), { kant: true });
    expect(red).toEqual(paintKit(layer(n, [255, 0, 0]), RED, boxOf(n, false), {}));
    const rows = paintKit(layer(n, [255, 0, 0]), GREEN, boxOf(n, false), { kant: true });
    expect(pixel(rows, n, Math.round(0.5 * n), Math.round(0.92 * n))).not.toEqual(rgbOf(KANT_GOLD));
  });

  it('К3 (074 Т3): подол палитры № 5 «Гром» — на синей ленте sash звезда платиновая, на белой ткани — золотая (ТАБУ)', () => {
    // Ловит: hemStars красит все звёзды подола общим kantTrim, сажая золотую звезду прямо на синюю диагональную ленту sash.
    const n = 600;
    const grom = PALETTES.find((p) => p.body === '#f4f4f4')!;
    const cy = Math.round(0.98 * n);
    const front = paintKit(layer(n, [255, 0, 0]), grom, boxOf(n, false), { kant: true });
    // спереди: u = 0.85 попадает на синюю ленту sash (#2f6fe0) — платина; u = 0.15 на белой ткани — золото
    expect(pixel(front, n, Math.round(0.85 * n), cy)).toEqual(rgbOf(STAR_PLATINUM));
    expect(pixel(front, n, Math.round(0.85 * n), cy)).not.toEqual(rgbOf(KANT_GOLD));
    expect(pixel(front, n, Math.round(0.15 * n), cy)).toEqual(rgbOf(KANT_GOLD));
    const back = paintKit(layer(n, [255, 0, 0]), grom, boxOf(n, true), { kant: true });
    // со спины: лента зеркалится — u = 0.15 на синей ленте (платина), u = 0.85 на белой ткани (золото)
    expect(pixel(back, n, Math.round(0.15 * n), cy)).toEqual(rgbOf(STAR_PLATINUM));
    expect(pixel(back, n, Math.round(0.15 * n), cy)).not.toEqual(rgbOf(KANT_GOLD));
    expect(pixel(back, n, Math.round(0.85 * n), cy)).toEqual(rgbOf(KANT_GOLD));
  });
});
