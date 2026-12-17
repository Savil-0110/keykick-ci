/**
 * Раздел `club` (063-Р6, К8): пустое значение, проверка полей, форма из палитр. У каждого теста строка «Ловит:».
 */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { homeSpriteKind, isDecorFile } from '../../src/app/home/scene';
import clubs from '../../src/content/clubs.json';
import homeArt from '../../src/content/home-art.json';
import { hsv } from '../../src/engine/club/crowd';
import { repaintDecor, repaintGoldLayer } from '../../src/engine/club/decor';
import { BACK_NAME_MAX, CITY_MAX, NAME_MAX, NUMBER_MAX, clubDef, defaultKit } from '../../src/engine/club/section';
import { pieceRim, shirtInk } from '../../src/engine/club/paint';
import { migrateSection } from '../../src/engine/save/section';

const full = () => ({
  name: 'Метеор',
  kit: { pattern: 'stripes', body: '#c8102e', alt: '#ffffff', sleeves: '#c8102e', trim: '#16161a' },
  city: 'Тверь',
  coach: 'young',
  backName: 'САША',
  backNumber: 10,
});

describe('раздел club (К8)', () => {
  it('К8: пустой раздел годен по собственной проверке, а форма по умолчанию — первая палитра clubs.json', () => {
    // Ловит: новый игрок создаётся с разделом, который не проходит `check` (запись игрока отказала бы с `invalid`); форма по умолчанию уехала из палитры.
    expect(clubDef.check(clubDef.empty())).toEqual([]);
    expect(clubDef.empty().kit).toEqual(defaultKit());
    expect(defaultKit()).toMatchObject({ pattern: clubs.palettes[0]!.pattern, body: clubs.palettes[0]!.body });
  });

  it('К8: заполненный клуб, форма с `split` в рукавах и без `alt`, и все палитры clubs.json — годны', () => {
    // Ловит: проверка строже содержимого: настоящие палитры (рукава `split`, нет `alt`) объявлены битыми.
    expect(clubDef.check(full())).toEqual([]);
    for (const p of clubs.palettes) expect(clubDef.check({ ...full(), kit: p })).toEqual([]);
  });

  it('К8: границы длины — на пределе годно, на единицу больше — код поля', () => {
    // Ловит: потолок длины сдвинут (длинное имя ломает табло) или проверка длины забыта.
    expect(clubDef.check({ ...full(), name: 'а'.repeat(NAME_MAX), city: 'б'.repeat(CITY_MAX), backName: 'в'.repeat(BACK_NAME_MAX) })).toEqual([]);
    expect(clubDef.check({ ...full(), name: 'а'.repeat(NAME_MAX + 1) })).toEqual(['name']);
    expect(clubDef.check({ ...full(), city: 'б'.repeat(CITY_MAX + 1) })).toEqual(['city']);
    expect(clubDef.check({ ...full(), backName: 'в'.repeat(BACK_NAME_MAX + 1) })).toEqual(['backName']);
  });

  it('К8: номер на спине — целое 0–99', () => {
    // Ловит: номер 100, дробь, строка или NaN попадают в сохранение.
    for (const n of [0, 1, NUMBER_MAX]) expect(clubDef.check({ ...full(), backNumber: n })).toEqual([]);
    for (const n of [-1, NUMBER_MAX + 1, 1.5, '7', Number.NaN, null]) expect(clubDef.check({ ...full(), backNumber: n })).toEqual(['backNumber']);
  });

  it('К8: чужая форма данных — коды ошибок без падения (не объект, массив, цвет не #rrggbb, лишний тип полей)', () => {
    // Ловит: `check` бросает на мусоре (игрок станет `check-failed`) или пропускает цвет, который нечем нарисовать.
    for (const bad of [null, undefined, 7, 'x', [], [full()]]) expect(clubDef.check(bad)).toEqual(['shape']);
    expect(clubDef.check({ ...full(), kit: { ...full().kit, body: 'red' } })).toEqual(['kit:body']);
    expect(clubDef.check({ ...full(), kit: { ...full().kit, sleeves: '#fff' } })).toEqual(['kit:sleeves']);
    expect(clubDef.check({ ...full(), kit: { ...full().kit, alt: 5 } })).toEqual(['kit:alt']);
    expect(clubDef.check({ ...full(), kit: null })).toEqual(['kit']);
    expect(clubDef.check({ ...full(), name: 5, coach: null })).toEqual(['name', 'coach']);
  });

  it('К8: версия 1 — шагов `up` нет, миграция с v1 возвращает данные как есть', () => {
    // Ловит: версия поднята без шага `up` (раздел старых игроков станет `no-up` и игрок — битым).
    expect(Object.keys(clubDef.up)).toEqual([]);
    const data = full();
    expect(migrateSection(clubDef as never, 1, data)).toEqual({ ok: true, data });
  });

  it('К13 (Момент 6): shirtInk(body) и pieceRim(body, trim) — контрастные номера на белой/светлой форме, клубный кант и ТАБУ 071-Р91', () => {
    // Ловит: белые цифры на белой/жёлтой форме; слияние ободка с белым полотном; жёлтый/золотой кант на синей фишке (ТАБУ).
    expect(shirtInk('#ffffff').fill).toBe('#1f1f1f');
    expect(shirtInk('#f5c524').fill).toBe('#1f1f1f');
    expect(shirtInk('#2f9a27').fill).toBe('#ffffff');
    expect(shirtInk('#1e50b8').fill).toBe('#ffffff');
    expect(pieceRim('#ffffff', '#d43a3a')).toBe('#d43a3a');
    expect(pieceRim('#ffffff', '#f5f5f5')).toBe('#1f1f1f');
    expect(pieceRim('#ffffff')).toBe('#1f1f1f');
    expect(pieceRim('#2f9a27', '#ffffff')).toBe('#ffffff');
    expect(pieceRim('#1e50b8', '#f5c524')).toBe('#ffffff');
  });
});

describe('Моменты 20–21: перекраска наклейки ворот и сплошное серебрение gold-*.webp', () => {
  it('К13 Момент 20: item-sticker на полупрозрачной сетке (s = 0.20..0.40) красится в чистый цвет клуба без зелёного отлива', () => {
    // Ловит: слабый вес перекраски на s = 0.20..0.40 оставляет зелёный отлив на наклейке ворот.
    const data = new Uint8ClampedArray([140, 200, 140, 255, 240, 240, 240, 255]);
    repaintDecor(data, { hue: 218, metal: 'silver', star: true });
    expect(data[2]!).toBeGreaterThan(data[1]!);
    expect([...data.slice(4, 8)]).toEqual([240, 240, 240, 255]);
  });

  it('К13 Момент 21 / Момент 8 (17.12): repaintGoldLayer серебрит только gold-*-8.webp; 3D-позолота gold-1..7,9,10 остаётся золотой у всех клубов', () => {
    // Ловит: пятнистое серебрение (остаются оранжевые/медные тени), перекраска зелёной травы, лишнее серебрение железа gold-1..7,9,10 или пропуск gold-*-8.webp.
    const samples = [
      [245, 196, 0, 255],
      [180, 95, 50, 255],
      [110, 72, 35, 255],
      [230, 215, 175, 255],
      [190, 55, 70, 255],
    ];
    const data = new Uint8ClampedArray([...samples.flat(), 70, 145, 55, 255, 125, 155, 55, 255]);
    repaintGoldLayer(data);
    for (let i = 0; i < samples.length; i++) {
      const [r, g, b] = [data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!];
      expect(b, `sample ${i}`).toBeGreaterThanOrEqual(r);
      const [, s] = hsv(r / 255, g / 255, b / 255);
      expect(s, `sample ${i} sat`).toBeLessThan(0.15);
    }
    expect([...data.slice(samples.length * 4, samples.length * 4 + 4)]).toEqual([70, 145, 55, 255]);
    expect([...data.slice((samples.length + 1) * 4, (samples.length + 1) * 4 + 4)]).toEqual([125, 155, 55, 255]);
    const disk = readdirSync(new URL('../../public/art/home/', import.meta.url)).filter((f) => f.startsWith('gold-') && f.endsWith('.webp')).sort();
    const json = [...new Set(homeArt.golds.map((g) => g.file.replace('art/home/', '')))].sort();
    expect(disk.length).toBeGreaterThanOrEqual(50);
    expect(json).toEqual(disk);
    const flagStars = disk.filter((f) => /-8\.webp$/.test(f));
    const ironGolds = disk.filter((f) => !/-8\.webp$/.test(f));
    expect(flagStars.length).toBeGreaterThanOrEqual(2);
    expect(ironGolds.length).toBeGreaterThanOrEqual(48);
    for (const f of flagStars) expect(homeSpriteKind(`art/home/${f}`), f).toBe('gold');
    for (const f of ironGolds) {
      expect(homeSpriteKind(`art/home/${f}`), f).toBeNull();
      expect(isDecorFile(`art/home/${f}`), f).toBe(false);
    }
  });
});
