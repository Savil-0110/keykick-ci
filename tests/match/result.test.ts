/**
 * Вид итога матча (065 Т10а): выбор карточки по `ResultView` — победа, поражение, «Застрял», звёзды без пенальти (М4), рекорд,
 * обмен итогом между экранами (итог один раз). Чистые функции `app/result/card.ts` и `app/match/handoff.ts`, без браузера.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { putFinished, takeFinished, takeMeta } from '../../src/app/match/handoff';
import { cardOf, goalLine, kindOf } from '../../src/app/result/card';
import { CONFETTI_COLORS, confetti, confettiDelay, confettiFall } from '../../src/app/result/confetti';
import type { ResultView } from '../../src/engine/match';
import { chainNext, cupPackShown, escChain, nextStep, READY_STEPS, rememberCupPack, STEP_PATH } from '../../src/app/result/chain';
import { routes } from '../../src/app/router/routes';
import type { Step } from '../../src/engine/day/chain';
import { MemStorage, P } from '../fixtures/storageKit';

const base: ResultView = {
  verdict: 'win',
  total: { me: 3, opp: 1 },
  stars: 1,
  starsAll: 1,
  newStars: 1,
  record: { kind: 'beaten', delta: 1, best: { cpm: 13, permille: 920 } },
  permille: 920,
  cpm: 13,
  correct: 552,
  coins: 27,
  fans: 552,
  grew: [],
  missing: { kind: 'clean' },
  replay: null,
  passed: true,
  help: 'none',
  rest: false,
  back: false,
  knower: false,
};
const lost: ResultView = { ...base, verdict: 'loss', total: { me: 1, opp: 3 }, stars: 0, starsAll: 0, newStars: 0, passed: false, replay: 'half2', missing: { kind: 'goals', n: 3 }, record: { kind: 'kept', delta: 0, best: { cpm: 12, permille: 900 } } };

describe('вид итога', () => {
  it('К7 победа — «Победа!», звёзды и кнопка «Дальше» ведёт на карту', () => {
    const c = cardOf(base);
    expect(kindOf(base)).toBe('win');
    expect(c.title).toBe('Победа!');
    expect(c.stars).toBe(1);
    expect(c.primary).toEqual({ label: 'Дальше', go: 'map' });
    expect(c.record?.badge).toBe('Новый рекорд!');
    expect(c.record?.line).toBe('быстрее прошлого на 1 знак в минуту');
    expect(c.stats).toEqual({ acc: '92 %', cpm: '13' });
    expect(c.note).toEqual({ lead: '+1 новая звезда.', text: 'До ★★ — выиграть, не пропустив ни одного гола.' });
  });

  it('М4 победа только за счёт пенальти: звёзд ноль, «новой звезды» нет — карточка берёт звёзды движка, не счёт', () => {
    const penaltyWin: ResultView = { ...base, total: { me: 2, opp: 1 }, stars: 0, starsAll: 2, newStars: 0, missing: null };
    const c = cardOf(penaltyWin);
    expect(c.title).toBe('Победа!');
    expect(c.stars).toBe(0);
    expect(c.note).toBeNull();
  });

  it('К7 поражение — «Не беда!», «Ещё 3 гола — и победа», «Переиграть тайм», рекорд без значка', () => {
    const c = cardOf(lost, { half1: { me: 1, opp: 1 } });
    expect(kindOf(lost)).toBe('loss');
    expect(c.title).toBe('Не беда!');
    expect(c.goal).toBe('Ещё 3 гола — и победа');
    expect(c.primary).toEqual({ label: 'Переиграть тайм', go: 'replay' });
    expect(c.record).toEqual({ badge: null, line: 'Рекорд: 12 знаков в минуту' });
    expect(c.note?.text).toBe('1-й тайм — 1 : 1, его счёт сохранится. Переиграй только второй.');
  });

  it('край: счёт 1-го тайма движок в вид не кладёт — строка без счёта, а не «undefined : undefined»', () => {
    expect(cardOf(lost).note?.text).toBe('1-й тайм сохранится. Переиграй только второй.');
    expect(cardOf({ ...lost, replay: 'both' }).primary.label).toBe('Переиграть матч');
  });

  it('К7 «Застрял»: провал с помощью дальше — вторая карточка со счётом, помощью и «На сегодня хватит»', () => {
    const stuck: ResultView = { ...lost, total: { me: 2, opp: 3 }, missing: { kind: 'goals', n: 2 }, help: 'reserve', rest: true, replay: 'both' };
    const c = cardOf(stuck);
    expect(kindOf(stuck)).toBe('stuck');
    expect(c.stars).toBeNull();
    expect(c.side).toBe('2 : 3 · Ещё 2 гола — и победа');
    expect(c.help).toEqual({ label: 'С запасом', note: '+1 ошибка в каждой атаке · звёзды до ★★' });
    expect(c.primary.label).toBe('Переиграть матч');
    expect(kindOf({ ...stuck, help: 'coach' })).toBe('stuck');
    expect(cardOf({ ...stuck, help: 'coach' }).help?.label).toBe('С тренером');
    expect(kindOf({ ...stuck, help: 'minute' })).toBe('loss'); // минута тренера — Т10б
  });

  it('К13 Р282: кнопка «Минута тренера» — только при провале с советом minute/coach; reserve, none и победа — без неё (кадры Э1.23, Э1.24)', () => {
    // Ловит: кнопку минуты на принятых кадрах (reserve, «Не беда» без совета) или на победе с хвостом помощи.
    const stuck: ResultView = { ...lost, total: { me: 2, opp: 3 }, missing: { kind: 'goals', n: 2 }, help: 'reserve', rest: true, replay: 'both' };
    expect(cardOf({ ...lost, help: 'minute' }).minute).toBe('Минута тренера');
    expect(cardOf({ ...stuck, help: 'coach' }).minute).toBe('Минута тренера');
    expect(cardOf(stuck).minute).toBeNull();
    expect(cardOf(lost).minute).toBeNull();
    expect(cardOf({ ...base, help: 'minute' }).minute).toBeNull();
    expect(cardOf({ ...base, help: 'coach' }).minute).toBeNull();
  });

  it('край: засчитанная ничья (товарищеский) — «Ничья!», проход; склонение голов', () => {
    expect(cardOf({ ...base, verdict: 'draw', total: { me: 1, opp: 1 } }).title).toBe('Ничья!');
    expect(goalLine({ kind: 'goals', n: 1 })).toBe('Ещё 1 гол — и победа');
    expect(goalLine({ kind: 'goals', n: 5 })).toBe('Ещё 5 голов — и победа');
    expect(goalLine(null)).toBe('');
  });

  it('К7 итог забирается один раз: второй заход (F5, повтор) — пусто, экран идёт в Дом', () => {
    putFinished({ kind: 'done', view: base, saved: true }, { lesson: 'ru.yard.ao', no: 1 });
    expect(takeFinished().kind).toBe('done');
    expect(takeMeta().lesson).toBe('ru.yard.ao');
    expect(takeFinished()).toEqual({ kind: 'none' });
    expect(takeMeta().lesson).toBe('');
  });

  it('К13 Т9: 76 обрывков, первые 38 байт-в-байт прежние, раскладка детерминирована и без запретных цветов', () => {
    const a = confetti();
    expect(a).toHaveLength(76);
    expect(a.slice(0, 38)).toEqual(confetti(38));
    expect(confetti()).toEqual(a);
    expect(a[0]).toEqual({ left: 353, top: 83, color: '#f4c24a', rot: 21 });
    expect(a.every((p) => p.left >= 0 && p.left <= 720 && p.top >= 4 && p.top <= 144)).toBe(true);
    for (const c of CONFETTI_COLORS) {
      const [r = 0, g = 0, b = 0] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
      expect(b <= Math.max(r, g)).toBe(true); // синее не главный канал: нет синих обрывков
      expect(r > g + 100 && r > b + 100).toBe(false); // и нет красных
    }
  });

  it('К13 Т9: волны нарастают к середине и спадают, весь цикл — 2,8 с без новой случайности', () => {
    // Ловит: прежние одинаковые волны, одновременный выброс всех обрывков и зависший конечный кадр.
    const delays = confetti().map((_, i) => confettiDelay(i));
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(delays.filter((d) => d === delays[0])).toHaveLength(2);
    expect(Math.max(...delays) + 520).toBe(2800);
    const waves = [...new Set(delays)];
    const counts = waves.map((delay) => delays.filter((d) => d === delay).length);
    expect(counts).toEqual([2, 4, 6, 10, 16, 16, 10, 6, 4, 2]);
    expect(confetti().map((_, i) => confettiDelay(i))).toEqual(delays);
  });

  it('К13 Т9: каждый обрывок падает к низу ворот, локальная цель 210…230 px', () => {
    const pieces = confetti();
    const falls = pieces.map((p, i) => confettiFall(p, i));
    expect(falls).toEqual(pieces.map((p, i) => confettiFall(p, i)));
    expect(pieces.every((p, i) => p.top + falls[i]! >= 210 && p.top + falls[i]! <= 230)).toBe(true);
    expect(new Set(pieces.map((p, i) => p.top + falls[i]!)).size).toBeGreaterThan(1);
  });
});

describe('К6: цепочка после итога (067 Т12, К-Б)', () => {
  const day = (todayN: number) => ({ todayN });
  /** Все звенья готовы — порядок цепочки, каким он станет после Т16 и волны 5. */
  const ALL: readonly Step[] = ['pack', 'celebrate', 'tourWaits', 'kicks'];
  const cup = { view: { pack: true } };
  let session: MemStorage;
  beforeEach(() => {
    session = new MemStorage();
    session.map.set(`${P}tab`, 'p1');
    vi.stubGlobal('sessionStorage', session);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('К6 порядок: пак → «Тур ждёт» (первый матч дня) → конец; пак показан — звено уходит', () => {
    // Ловит: перестановку звеньев, пак после тура, повторный показ показанного пака.
    const s = { album: { packs: 5, shown: 4 }, day: day(1) };
    expect(chainNext(s, true, null, 0, ALL)?.step).toBe('pack');
    expect(chainNext(s, true, 'pack', 0, ALL)?.step).toBe('tourWaits');
    expect(chainNext(s, true, 'tourWaits', 0, ALL)).toBeNull();
    expect(chainNext({ ...s, album: { packs: 5, shown: 5 } }, true, null, 0, ALL)?.step).toBe('tourWaits');
    expect(chainNext({ ...s, day: day(2) }, true, 'pack', 0, ALL)?.step).toBe('kicks');
    expect(chainNext(s, false, 'pack', 0, ALL)).toBeNull();
  });

  it('К6 Р70: каждое звено цепочки ведёт на готовый экран, а не на заглушку «строится»; без звеньев — Карта остаётся целью', () => {
    // Ловит: со дня 2 после каждой победы ребёнка уводило на /school/kicks (заглушка), а Карта — цель «Дальше» — терялась.
    const stub = (path: string) => routes.find((r) => r.path === path)?.props !== undefined; // у заглушек есть `props.title`, у живых экранов нет
    for (const packs of [0, 1, 5]) {
      for (const todayN of [1, 2, 4]) {
        for (const open of [true, false]) {
          const s = { album: { packs, shown: 0 }, day: day(todayN) };
          for (const after of [null, 'pack', 'tourWaits', 'kicks'] as const) {
            const next = chainNext(s, open, after, 0);
            if (next === null) continue;
            expect(READY_STEPS, `${packs}/${todayN}/${open}/${after}`).toContain(next.step);
            expect(stub(next.path), next.path).toBe(false);
          }
        }
      }
    }
    expect(Object.entries(STEP_PATH).filter(([step]) => READY_STEPS.includes(step as Step)).every(([, path]) => routes.some((r) => r.path === path && r.props === undefined))).toBe(true);
    // «Штрафные» — живое звено (Т16, Р131): со дня 2 при открытой Школе цепочка ведёт на них.
    expect(chainNext({ album: { packs: 3, shown: 3 }, day: day(2) }, true, null, 0)).toEqual({ step: 'kicks', path: '/school/kicks' });
    // День 1: «Тур ждёт» — живое звено, адрес из STEP_PATH (мутант адреса)
    expect(chainNext({ album: { packs: 3, shown: 3 }, day: day(1) }, true, null, 0)).toEqual({ step: 'tourWaits', path: '/school/waits' });
    // Карта — цель без звеньев: Школа закрыта (Дом не собран) — звеньев нет, цепочка кончается сразу.
    expect(chainNext({ album: { packs: 3, shown: 3 }, day: day(2) }, false, null, 0)).toBeNull();
  });

  it('4.17: переход от итога Кубка несёт источник пака в адресе, обычный итог — прежний адрес', () => {
    // Ловит: потерю источника между итогом и паком — экран снова подписывает награду Кубка номером урока.
    const s = { album: { packs: 5, shown: 4 }, day: day(2) };
    expect(chainNext(s, true, null, 0, ALL, cup)).toEqual({ step: 'pack', path: '/pack?source=cup' });
    expect(chainNext(s, true, null, 0, ALL)).toEqual({ step: 'pack', path: '/pack' });
  });

  it('К13 4.17: без нового пака Кубка накопленный обычный не получает кубковый источник', () => {
    // Ловит: повтор засчитанного раунда или поражение подписывает старый обычный пак как награду Кубка.
    const s = { album: { packs: 5, shown: 4 }, day: day(2) };
    expect(chainNext(s, true, null, 0, ALL, { view: { pack: false } })).toEqual({ step: 'pack', path: '/pack' });
  });

  it('К13 4.17: в очереди кубковым отмечен только выданный сейчас последний пак', () => {
    // Ловит: кубковую подпись у старшего обычного пака и потерю признака до перехода к настоящему паку Кубка.
    const s = { album: { packs: 5, shown: 3 }, day: day(2) };
    expect(chainNext(s, true, null, 0, ALL, cup)).toEqual({ step: 'pack', path: '/pack?cupPack=5' });
    expect(chainNext({ ...s, album: { ...s.album, shown: 4 } }, true, null, 0, ALL, cup)).toEqual({ step: 'pack', path: '/pack?source=cup' });
  });

  it('К13 4.17: Esc на закрытом → повтор без пака → кубковая подпись сохранилась', () => {
    // Ловит: Esc помнит непоказанный пак, но обычный итог и повтор Кубка без награды возвращают чистый `/pack` и подпись урока.
    const s = { album: { packs: 5, shown: 4 }, day: day(2) };
    expect(chainNext(s, true, null, 0, ALL, cup)?.path).toBe('/pack?source=cup');
    rememberCupPack(5);
    escChain();
    expect([
      chainNext(s, true, null, 0, ALL),
      chainNext(s, true, null, 0, ALL, { view: { pack: false } }),
    ]).toEqual([
      { step: 'pack', path: '/pack?source=cup' },
      { step: 'pack', path: '/pack?source=cup' },
    ]);

    const queued = { album: { packs: 5, shown: 3 }, day: day(2) };
    expect(chainNext(queued, true, null, 0, ALL, cup)?.path).toBe('/pack?cupPack=5');
    rememberCupPack(5);
    escChain();
    expect(chainNext(queued, true, null, 0, ALL)?.path).toBe('/pack?cupPack=5');
    expect(chainNext({ ...queued, album: { ...queued.album, shown: 4 } }, true, null, 0, ALL)?.path).toBe('/pack?source=cup');
  });

  it('К13 4.17: Esc → F5 на Доме → повтор без пака возвращает кубковый источник из sessionStorage', async () => {
    // Ловит: источник живёт только в переменной модуля и исчезает при перезагрузке вкладки на Доме.
    const s = { album: { packs: 5, shown: 4 }, day: day(2) };
    expect(chainNext(s, true, null, 0, ALL, cup)?.path).toBe('/pack?source=cup');
    rememberCupPack(5);
    escChain();
    vi.resetModules(); // новый модуль при том же sessionStorage — то же, что F5 в этой вкладке
    const fresh = await import('../../src/app/result/chain');
    expect(fresh.chainNext(s, true, null, 0, ALL, { view: { pack: false } })).toEqual({ step: 'pack', path: '/pack?source=cup' });
  });

  it('К13 4.17: A → B → A не отдаёт и не стирает кубковый источник другого pid', () => {
    // Ловит: общую для игроков память вкладки; ключ обязан включать pid, канал и мажор из префикса.
    const s = { album: { packs: 5, shown: 4 }, day: day(2) };
    expect(chainNext(s, true, null, 0, ALL, cup)?.path).toBe('/pack?source=cup');
    rememberCupPack(5);
    escChain();
    session.map.set(`${P}tab`, 'p2');
    expect(chainNext(s, true, null, 0, ALL, { view: { pack: false } })).toEqual({ step: 'pack', path: '/pack' });
    expect(session.map.get(`${P}cupPack.p1`)).toBe('5');
    session.map.set(`${P}tab`, 'p1');
    expect(chainNext(s, true, null, 0, ALL, { view: { pack: false } })).toEqual({ step: 'pack', path: '/pack?source=cup' });
  });

  it('К13 4.17: после показа кубкового пака его pending-ключ очищается', () => {
    // Ловит: показанный пак оставляет pending в sessionStorage и позже подписывает обычную очередь как кубковую.
    session.map.set(`${P}cupPack.p1`, '5');
    cupPackShown(5);
    expect(session.map.has(`${P}cupPack.p1`)).toBe(false);
    session.map.set(`${P}cupPack.p1`, '5');
    const shown = { album: { packs: 5, shown: 5 }, day: day(2) };
    chainNext(shown, true, null, 0, ALL);
    expect(session.map.has(`${P}cupPack.p1`)).toBe(false);
  });

  it('К6 Esc на звене: Дом, пак не потерян (следующий заход снова с пака)', () => {
    // Ловит: потерю звена на Esc (Esc не пишет в сохранение, звенья считаются от него заново).
    const s = { album: { packs: 5, shown: 4 }, day: day(1) };
    expect(escChain()).toBe('/home');
    expect(chainNext(s, true, null, 0)?.step).toBe('pack');
    expect(nextStep(['kicks', 'pack'], null)).toBe('pack');
    expect(nextStep(['pack'], 'pack')).toBeNull();
  });
});
