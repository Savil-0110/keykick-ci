/**
 * Шапка из одного места (071 Т1, О8): числа строки экрана считает `app/head/useHead.headOf`, окна оболочки живут в адресе (`?win=`).
 * Чистые функции — без Vue и роутера; вид (монеты → Лавка, чип «Лист лиги», плашка сеанса) — кадры и e2e.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { headOf, NO_CLUB } from '../../src/app/head/useHead';
import { seasonOf, windowOf, withWindow } from '../../src/app/head/windows';
import { awardsQuery, awardsTabOf, defaultSelectedIndex, goldThumb, goldTile, legacyAwardsRedirect, rewardsOf, safeAwardsFrom } from '../../src/app/head/rewards';
import { dreamText } from '../../src/app/home/texts';
import { previewInputOf } from '../../src/app/home/preview';
import { homeView } from '../../src/engine/home';
import { milestonesView } from '../../src/engine/home/milestones';
import { ru } from '../../src/i18n/ru';
import { starParts } from '../../src/i18n/starParts';

const order = (JSON.parse(readFileSync(new URL('../../src/content/packs/ru.yard/lessons.json', import.meta.url), 'utf8')) as { order: string[] }).order;
const today = '2026-11-20';

describe('шапка: данные строки', () => {
  it.each([1, 9, 17, 32])('К1 вход на уроке %i: звёзды, болельщики, монеты и мечта — те же, что у вида Дома', (lesson) => {
    // Ловит: экран считает звёзды/монеты сам и расходится с Домом (копия шапки вернулась).
    const input = previewInputOf(order, lesson, today);
    const view = homeView(input);
    const h = headOf(input, NO_CLUB);
    expect(h.stars).toBe(`${view.stars.n}/${view.stars.of}`);
    expect(h.fans).toBe(view.fans.n);
    expect(h.coins).toBe(view.coins);
    expect(h.dream).toEqual(dreamText(view));
    expect(h.view).toEqual(view);
  });

  it('К1 край: города и имени нет — «Тверь» и «Прогресс» на любом экране; есть — свои', () => {
    // Ловит: «—» вместо города на Доме и Пути, имя клуба вместо города на восьми экранах (расхождение подписи, Г.32).
    const input = previewInputOf(order, 5, today);
    expect(headOf(input, NO_CLUB)).toMatchObject({ city: ru.map.defaultCity, club: ru.home.defaultClub });
    expect(headOf(input, { name: 'Метеор', city: 'Омск' })).toMatchObject({ city: 'Омск', club: 'Метеор' });
  });

  it('К1 край: входа ещё нет — строки нет (null), а не нули', () => {
    // Ловит: строка с нулевыми звёздами и монетами, пока пакет грузится.
    expect(headOf(null, NO_CLUB)).toBeNull();
  });

  it('К13 Момент 17: чип монет — честный процент закрытой Мечты, вторая строка об открытой покупке и флаг canBuy', () => {
    // Ловит: пустую полоску при закрытой Мечте и отсутствие подсказки/точки о доступной открытой вещи Лавки.
    const input = { ...previewInputOf(order, 6, today), cur: 6, day: 2, coins: 45, bought: ['gate-sticker'] };
    const h = headOf(input, NO_CLUB);
    expect(h.dream.pct).toBe(38);
    expect(h.dream.canBuy).toBe(true);
    expect(h.dream.text).toContain('бутсы «дворовые» — с урока 10');
    expect(h.dream.text).toContain('В Лавке можно купить: круг');
    const saving = headOf({ ...input, coins: 35 }, NO_CLUB);
    expect(saving.dream.pct).toBe(29);
    expect(saving.dream.canBuy).toBe(false);
    expect(saving.dream.text).toContain('В Лавке открыто: круг — ещё 5');
  });

  it('К13 Момент 11: seasonOf собирает 6 живых показателей блока «Твой сезон»', () => {
    // Ловит: потерю голов, решённых задач, точности последних матчей или времени активности в Листе лиги.
    const sections: Record<string, unknown> = {
      day: {
        played: 12,
        days: 4,
        today,
        todayN: 2,
        last: 1,
        typedMs: 900_000,
        todayMs: 120_000,
        msDay: today,
        history: [{ day: today, ms: [180_000, 60_000, 30_000, 0], acc: [950, 970], late: false }],
      },
      stadium: { fans: 1200, goals: 34 },
      school: { solved: ['t1', 't2', 't3'], tours: {}, emblem: 2 },
      'course:ru': { lessons: { a: { stars: 3, best: 48, tries: 1 } }, archive: {} },
    };
    const data = <T,>(name: string, empty: T): T => (sections[name] as T | undefined) ?? empty;
    expect(seasonOf(data, today)).toEqual({
      matches: 12,
      days: 4,
      goals: 34,
      tasks: 3,
      bestSpeed: 48,
      accuracy: 96,
      todayMs: 270_000,
      totalMs: 900_000,
    });
  });
});

describe('окна оболочки: ключ адреса', () => {
  it('К1 «Лист лиги» и «Клуб» — из адреса; чужое значение — окна нет', () => {
    // Ловит: ?win=что-угодно открывает окно; F5 с ?win=sheet теряет окно.
    expect(windowOf('sheet')).toBe('sheet');
    expect(windowOf('club')).toBe('club');
    expect(windowOf('x')).toBeNull();
    expect(windowOf(undefined)).toBeNull();
    expect(windowOf(['sheet'])).toBeNull();
  });

  it('К1 открыть окно поверх экрана — остальные ключи адреса целы; закрыть — только win уходит (Esc возвращает на тот же экран)', () => {
    // Ловит: окно сбрасывает ?tab=bracket Кубка или ?lesson= Карты; закрытие оставляет win в адресе.
    expect(withWindow({ tab: 'bracket' }, 'sheet')).toEqual({ tab: 'bracket', win: 'sheet' });
    expect(withWindow({ tab: 'bracket', win: 'sheet' }, null)).toEqual({ tab: 'bracket' });
    expect(withWindow({ win: 'club' }, 'sheet')).toEqual({ win: 'sheet' });
    expect(withWindow({}, null)).toEqual({});
  });
});

describe('полноэкранный зал «Награды Двора» #/awards (073 Т5, Моменты 4–6)', () => {
  const vm = (stars: number, fans: number, tab: 'stars' | 'fans' = 'stars', cupWon = false) => rewardsOf(milestonesView({ stars, fans, cupWon }), tab, 'Фрегат');
  const tile = (v: ReturnType<typeof vm>, id: string) => v.tiles.find((x) => x.id === id)!;

  it('К13 защита от петли Esc: safeAwardsFrom отвергает /awards, /shop и чужие пути; старые ?win=stars|fans редиректят на #/awards', () => {
    // Ловит: петлю Esc между #/awards и #/shop, открытый редирект и потерю старых ссылок ?win=stars|fans.
    expect(windowOf('stars')).toBeNull();
    expect(windowOf('fans')).toBeNull();
    expect(safeAwardsFrom('/map')).toBe('/map');
    expect(safeAwardsFrom('/cup?tab=bracket')).toBe('/cup?tab=bracket');
    expect(safeAwardsFrom('/awards')).toBe('/home');
    expect(safeAwardsFrom('/awards?tab=fans')).toBe('/home');
    expect(safeAwardsFrom('/shop')).toBe('/home');
    expect(safeAwardsFrom('/shop?from=%2Fmap')).toBe('/home');
    expect(safeAwardsFrom('//evil.example')).toBe('/home');
    expect(safeAwardsFrom('https://evil.example')).toBe('/home');
    expect(safeAwardsFrom('')).toBe('/home');
    expect(safeAwardsFrom(undefined)).toBe('/home');

    expect(awardsTabOf('fans')).toBe('fans');
    expect(awardsTabOf('stars')).toBe('stars');
    expect(awardsTabOf('other')).toBe('stars');
    expect(awardsQuery('stars', '/home')).toEqual({ tab: 'stars' });
    expect(awardsQuery('fans', '/map')).toEqual({ tab: 'fans', from: '/map' });
    expect(awardsQuery('stars', '/shop')).toEqual({ tab: 'stars' });

    expect(legacyAwardsRedirect({ path: '/home', query: { win: 'stars' } })).toEqual({ path: '/awards', query: { tab: 'stars' }, replace: true });
    expect(legacyAwardsRedirect({ path: '/cup', query: { tab: 'bracket', win: 'fans' } })).toEqual({
      path: '/awards',
      query: { tab: 'fans', from: '/cup?tab=bracket' },
      replace: true,
    });
    expect(legacyAwardsRedirect({ path: '/shop', query: { win: 'stars' } })).toEqual({ path: '/awards', query: { tab: 'stars' }, replace: true });
    expect(legacyAwardsRedirect({ path: '/home', query: { win: 'sheet' } })).toBeNull();
  });

  it('К13 выбор по умолчанию и инспектор любой карточки: ближайшая неоткрытая, при всех открытых — последняя; клик по любой даёт свой detail', () => {
    // Ловит: неверный стартовый выбор при смене вкладки и залипший инспектор при выборе произвольной карточки 4×3 (с 15 ★ · Золотой стадион).
    const msMid = milestonesView({ stars: 24, fans: 8400, cupWon: false });
    expect(defaultSelectedIndex(msMid, 'stars')).toBe(3);
    expect(defaultSelectedIndex(msMid, 'fans')).toBe(8);

    const msAll = milestonesView({ stars: 96, fans: 22_000, cupWon: true });
    expect(defaultSelectedIndex(msAll, 'stars')).toBe(7);
    expect(defaultSelectedIndex(msAll, 'fans')).toBe(9);

    const v = vm(24, 8400);
    expect(tile(v, 'chest').detail).toMatchObject({ pct: 100, lab: ru.rewards.lab.got });
    expect(tile(v, 'gold').detail.list).toHaveLength(10);
    expect(tile(v, 'form2').detail).toMatchObject({ pct: 30, lab: ru.rewards.lab.starsLocked, num: '★ 24 из 80 — ещё 56 ★' });
  });

  it('К13 превью 45 ★ / 60 ★, перекраска трибун и ракурс спины 80 ★ / 10 ★ (Моменты 4, 5 ч. 3, 6)', () => {
    // Ловит: возврат 3D-звёзд-заглушек на 45 ★ / 60 ★, отсутствие перекраски трибун или передний ракурс на 80 ★.
    const v = vm(24, 8400);
    expect(tile(v, 'sector').thumb).toEqual({ kind: 'art', art: 'awardStarSector', sq: 'awardStarSectorSq' });
    expect(tile(v, 'sparks').thumb).toEqual({ kind: 'art', art: 'awardEntrySparks', sq: 'awardEntrySparksSq' });
    expect(tile(v, 'form2').thumb).toEqual({ kind: 'shirt', prize: 'p-star2', stars: 80, defaultView: 'back', flippable: true });
    expect(tile(v, 'chest').thumb).toEqual({ kind: 'shirt', prize: null, stars: 10, defaultView: 'front', flippable: true });
    expect(tile(v, 'kant').thumb).toEqual({ kind: 'shirt', prize: null, stars: 20 });

    const fanStand = v.tiles.find((x) => x.scale === 'fans' && x.id === 'stand')!;
    const fanSector = v.tiles.find((x) => x.scale === 'fans' && x.id === 'sector')!;
    expect(fanStand.thumb).toEqual({ kind: 'art', art: 'shopSeatsClub', sq: 'shopSeatsClubSq', repaint: true });
    expect(fanSector.thumb).toEqual({ kind: 'art', art: 'shopYardWhole', sq: 'shopYardWholeSq', repaint: true });
  });

  it('К-П18 сетка 3×3: семь вех звёзд, затем две вехи болельщиков; ближайшая цель выбранной шкалы — одна, в рамке', () => {
    // Ловит: две подсвеченные плитки сразу или потерянная веха (074 Т3, Момент 13: 10 карточек на сетке 4×3).
    const v = vm(24, 8400);
    expect(v.tiles.map((x) => x.id)).toEqual(['chest', 'gold', 'kant', 'form1', 'sector', 'sparks', 'form2', 'plaque', 'stand', 'sector']);
    expect(v.tiles.filter((x) => x.mode === 'focus').map((x) => `${x.scale}:${x.id}`)).toEqual(['stars:form1']);
    expect(v.tiles.slice(0, 3).every((x) => x.mode === 'done')).toBe(true);
    expect(vm(24, 8400, 'fans').tiles.filter((x) => x.mode === 'focus').map((x) => `${x.scale}:${x.id}`)).toEqual(['fans:stand']);
  });

  it('К-П18 витрина звёзд: «24 из 30 — ещё 6», полоса 80 %, остаток на плитке', () => {
    // Ловит: полоса от порога предыдущей вехи вместо нуля и расхождение остатка с плиткой.
    const v = vm(24, 8400);
    expect(v.showcase).toMatchObject({ scale: 'stars', pct: 80, num: '★ 24 из 30 — ещё 6 ★' });
    expect(tile(v, 'form1').foot).toBe('ещё 6 ★');
    expect(tile(v, 'chest').foot).toBe(ru.rewards.got);
  });

  it('К-П18 болельщики: трибуна выполнена, сектор ждёт звёзд — на плитке «нужно 45 ★», в витрине «ещё N · нужно ещё M ★»', () => {
    // Ловит: сектор показан как доступный, пока звёзд меньше порога (макет Э9.11: 18 400 из 22 000).
    const v = vm(24, 18_400, 'fans');
    const sector = v.tiles.find((x) => x.scale === 'fans' && x.id === 'sector')!;
    expect(sector.foot).toContain('нужно 45 ★');
    expect(v.showcase.left).toContain('нужно ещё 21 ★');
    const ok = vm(52, 18_400, 'fans');
    expect(ok.showcase.left.replaceAll('\u00a0', ' ')).toBe('ещё 3 600 · звёзд хватает (52 из 45 ★ ✓)');
    expect(ok.showcase.pct).toBe(84);
  });

  it('К-П18 край: всё получено — полоса полная, подпись «все награды», фокуса нет; золотой Кубок — полоса стадиона', () => {
    // Ловит: пустая витрина или «ещё 0 ★», когда следующей награды нет; потерянная полоса «Стадион достроен за Кубок».
    const v = vm(96, 22_000, 'stars', true);
    expect(v.tiles.every((x) => x.mode === 'done')).toBe(true);
    expect(v.showcase).toMatchObject({ pct: 100, lab: ru.rewards.lab.starsDone, left: ru.rewards.starAll });
    expect(v.cup).toBe(true);
    expect(vm(0, 0).cup).toBe(false);
  });

  it('К-П18 край: ни звёзд, ни болельщиков — первая веха в рамке, остаток — весь порог', () => {
    // Ловит: деление на ноль и отрицательный остаток у нового игрока.
    const v = vm(0, 0);
    expect(v.showcase).toMatchObject({ pct: 0, num: '★ 0 из 10 — ещё 10 ★' });
    expect(tile(v, 'chest').mode).toBe('focus');
  });

  it('К3 (074 Т3): goldTile и goldThumb — до 15 ★ закрыто с mapGold1; с 15 ★ открыто и показывает старшую золотую ступень', () => {
    // Ловит: превью 15 ★ не меняется по старшей золотой ступени или карточка открыта до порога 15 ★.
    const lockedMs = milestonesView({ stars: 10, fans: 0, cupWon: false, golds: [1, 4] });
    expect(goldThumb(lockedMs)).toEqual({ kind: 'art', art: 'mapGold1' });
    const locked = goldTile(lockedMs, (id) => id);
    expect(locked).toMatchObject({ id: 'gold', badge: '15', mode: 'locked', foot: 'ещё 5 ★' });
    expect(locked.detail.list?.every((r) => !r.done)).toBe(true);

    const openMs = milestonesView({ stars: 24, fans: 0, cupWon: false, golds: [1, 5] });
    expect(goldThumb(openMs)).toEqual({ kind: 'art', art: 'mapGold5' });
    const open = goldTile(openMs, (id) => id);
    expect(open).toMatchObject({ id: 'gold', mode: 'done', foot: 'золотых: 2 из 10' });
    expect(open.detail.pct).toBe(20);
    expect(open.detail.list?.filter((r) => r.done)).toHaveLength(2);
  });
});

describe('звёзды внутри фраз (Момент 15)', () => {
  it('К15 строка режется на текст и серии ★: каждую серию рисует StarIcon', () => {
    // Ловит: ★ в подсказках остаётся плоским символом, а «★★★» рассыпается на три куска.
    expect(starParts('★ 24 из 30 — ещё 6 ★')).toEqual([{ kind: 'star', n: 1 }, { kind: 'text', text: ' 24 из 30 — ещё 6 ' }, { kind: 'star', n: 1 }]);
    expect(starParts('на ★★★: 2 из 2')).toEqual([{ kind: 'text', text: 'на ' }, { kind: 'star', n: 3 }, { kind: 'text', text: ': 2 из 2' }]);
    expect(starParts('без звёзд')).toEqual([{ kind: 'text', text: 'без звёзд' }]);
    expect(starParts('')).toEqual([]);
  });
});