/**
 * Бутсы: любая своя пара (071 Т8, ТЗ-3.15, 049-Р13): выбор в разделе `album`, Дом и Раздевалка берут надетую пару из одного места.
 * У каждого теста строка «Ловит:» — какую поломку он видит.
 */
import { describe, expect, it } from 'vitest';
import { feetOf, lockerOf, teamOf } from '../../src/app/home/team';
import { bootPairs, lockerWearBoots, wornBoots } from '../../src/engine/album/locker';
import { albumDef } from '../../src/engine/album/section';

const BOUGHT = ['boots-yard', 'boots-box'];

describe('бутсы: своя пара (071 Т8)', () => {
  it('Ловит: надел кубковую — Дом в дворовых', () => {
    // Ловит: кубковая пара не доходит до Дома (ноги остаются «коробкой») или падает в кеды; пары кубка в спрайтах нет — игроки в «дворовых».
    const a = { ...albumDef.empty(), boots: 'cup' as const };
    expect(wornBoots(BOUGHT, a.boots, true)).toBe('cup');
    expect(feetOf(BOUGHT, 'cup')).toBe('b');
    expect(teamOf(9, BOUGHT, 1, true, 'cup').map((p) => p.file)).toEqual(teamOf(9, BOUGHT, 1, true, 'yard').map((p) => p.file));
    expect(lockerOf(BOUGHT, 'cup').find((p) => p.key === 'locker-floor')?.filter).toContain('grayscale');
  });

  it('Ловит: надел кеды при купленной «коробке» — Дом остался в зелёных', () => {
    const a = { ...albumDef.empty(), boots: 'basic' as const };
    expect(feetOf(BOUGHT, wornBoots(BOUGHT, a.boots))).toBe('s');
    expect(feetOf(BOUGHT, wornBoots(BOUGHT, null))).toBe('x'); // не выбрана — лучшая купленная, как до выбора
  });

  it('Ловит: чужой, несобранный или неизвестный id пары роняет вид или надевается', () => {
    expect(wornBoots(BOUGHT, 'cup', false)).toBe('box'); // титула нет — кубковой пары нет
    expect(wornBoots([], 'box', false)).toBe('basic'); // не куплена
    expect(wornBoots(BOUGHT, 'neon-pink', true)).toBe('box');
    expect(wornBoots(BOUGHT, 42, true)).toBe('box');
    expect(bootPairs([], null, true).map((b) => b.id)).toEqual(['basic', 'cup']);
    expect(lockerWearBoots(albumDef.empty(), [], false, 'cup').ok).toBe(false);
  });

  it('Ловит: повторное «Надеть» пишет второй раз; новая пара не меняет остальной альбом', () => {
    const a = { ...albumDef.empty(), packs: 3, shown: 3 };
    const r = lockerWearBoots(a, BOUGHT, false, 'yard');
    expect(r).toMatchObject({ ok: true, changed: true, album: { ...a, boots: 'yard' } });
    expect(lockerWearBoots(r.album, BOUGHT, false, 'yard').changed).toBe(false);
    // явный выбор пишется и когда пара совпадает с «лучшей купленной»: выбор переживает покупку новой пары (071-Р43)
    const best = lockerWearBoots(a, BOUGHT, false, 'box');
    expect(best).toMatchObject({ ok: true, changed: true, album: { ...a, boots: 'box' } });
    expect(lockerWearBoots(best.album, BOUGHT, false, 'box').changed).toBe(false);
    expect(wornBoots([...BOUGHT], best.album.boots, false)).toBe('box');
  });

  it('Ловит: Раздевалка Дома без слоя «без бутс» или пара на ступеньке; «коробка» без покупки на полке', () => {
    expect(lockerOf([]).map((p) => p.key)).toEqual(['locker-bare']);
    expect(lockerOf(['boots-yard']).map((p) => p.key)).toEqual(['locker-bare', 'locker-floor']);
    expect(lockerOf(BOUGHT).map((p) => p.key)).toEqual(['locker-bare', 'locker-floor', 'locker-shelf']);
  });
});

describe('albumDef.check: поле boots (071 Т8)', () => {
  it('Ловит: чужой не-id браковал бы раздел не так, а старая запись без поля — вовсе', () => {
    // не-id (число) — отказ по `boots`; чужой, но похожий на id — пропуск (читатели сведут к `null`); нет поля — пропуск
    const ok = { packs: 0, shown: 0, worn: null, prize: [] };
    expect(albumDef.check({ ...ok, boots: 42 })).toEqual(['boots']);
    expect(albumDef.check({ ...ok, boots: 'neon-pink' })).toEqual([]);
    expect(albumDef.check(ok)).toEqual([]);
    expect(albumDef.check({ ...ok, boots: null })).toEqual([]);
  });
});
