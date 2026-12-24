/**
 * Тесты 074 Т6 (К6): 4 под-вкладки `#/parent`, 4-блочный аналитический дашборд навыка (`skillDashboard`),
 * переключатель 4 пресетов строгости (`presetStep`/`presetRules`/`starCeiling`), выбор класса `1–8` при добавлении
 * игрока (`useParentOps.add`) и потолок `ParentScreen.vue < 250` строк.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/app/save/session';
import { SECTIONS } from '../../src/app/save/sections';
import { newDevice } from '../../src/app/save/store';
import { emptyMatch, presetOf, presetRules, starCeiling, STRICT_PRESETS } from '../../src/engine/match';
import { parseParentTab, skillDashboard } from '../../src/engine/parent/dashboard';
import { presetStep, stepRule } from '../../src/engine/parent/view';
import { createPlayer, writePlayer } from '../../src/engine/save/envelope';
import { useParentOps } from '../../src/screens/parent/actions';
import { setup } from '../fixtures/storageKit';

const kid = (pid: string, name: string, patch: Record<string, unknown> = {}) => writePlayer(createPlayer({ pid, name }, SECTIONS), patch);
const ORDER = ['ru.yard.ao', 'ru.yard.fj', 'ru.yard.dk'];

describe('К6 (074 Т6): 4 под-вкладки, дашборд навыка, 4 пресета строгости и класс при добавлении игрока', () => {
  it('К6 parseParentTab: 4 под-вкладки + probe только вне релиза, дефолт stats', () => {
    // Ловит: неверную вкладку по умолчанию или утечку вкладки probe в релиз.
    expect(parseParentTab(undefined, false)).toBe('stats');
    expect(parseParentTab('unknown', true)).toBe('stats');
    expect(parseParentTab('level', false)).toBe('level');
    expect(parseParentTab('saves', false)).toBe('saves');
    expect(parseParentTab('danger', false)).toBe('danger');
    expect(parseParentTab('probe', false)).toBe('stats');
    expect(parseParentTab('probe', true)).toBe('probe');
  });

  it('К6 skillDashboard: собирает 4 блока без миграции; клавиши строго строчные', () => {
    // Ловит: потерю метрик курса/скорости/пальцев/Школы/Базы/Кубка, .toUpperCase() на клавишах или падение на пустом профиле.
    const env = kid('p-a', 'Саша', {
      'course:ru': {
        current: 'ru.yard.dk',
        lessons: {
          'ru.yard.ao': { stars: 3, best: 120, bestAcc: 990, tries: 1, done: '2026-12-10' },
          'ru.yard.fj': { stars: 2, best: 140, bestAcc: 970, tries: 2, done: '2026-12-12' },
        },
        archive: {},
        leaguesDone: {},
      },
      day: {
        played: 7,
        days: 4,
        today: '2026-12-20',
        todayN: 2,
        history: [
          { day: '2026-12-08', ms: [600_000, 0, 0, 0], acc: [960], late: false },
          { day: '2026-12-19', ms: [300_000, 180_000, 0, 0], acc: [975, 985], late: false },
          { day: '2026-12-20', ms: [240_000, 0, 120_000, 0], acc: [990], late: false },
        ],
      },
      form: { fingers: { li: { w: '1111111110', max: 2, cand: { rank: 0, n: 0 } } } },
      coach: {
        keys: {
          а: '1'.repeat(50),
          о: `${'1'.repeat(40)}${'0'.repeat(10)}`,
          д: `${'1'.repeat(45)}${'0'.repeat(5)}`,
        },
      },
      school: {
        knower: 5,
        grade: 4,
        tours: [{ n: 1, kind: 'number', medal: 3, first: 4, day: '2026-12-15' }],
        emblem: 0b101,
        solved: ['t1', 't2', 't3'],
        level: {},
        trainerSkip: [],
      },
      learn: { games: { pairs: { step: 3, plays: 2, best: 30_000, last: '2026-12-18' } }, recent: ['pairs'] },
      base: { day: '2026-12-20', today: 1, records: { keepy: { n: 24, day: '2026-12-20' } }, lastN: {}, played: [], last: null, seen: [] },
      cup: {
        tours: [
          { me: 3, opp: 1, tries: 0 },
          { me: 2, opp: 2, tries: 0 },
          { me: null, opp: null, tries: 0 },
        ],
        ko: {
          r16: { tries: 0, won: false, me: null, opp: null, series: null },
          qf: { tries: 0, won: false, me: null, opp: null, series: null },
          sf: { tries: 0, won: false, me: null, opp: null, series: null },
          f: { tries: 0, won: false, me: null, opp: null, series: null },
        },
        first: { me: 3, opp: 1 },
        packs: [],
        title: null,
        titleDay: null,
        replays: 0,
      },
    });
    const d = skillDashboard(env, ORDER, { 'ru.yard.ao': 'А и О', 'ru.yard.fj': 'Ф и Ж', 'ru.yard.dk': 'Д и К' }, '2026-12-20');
    expect(d.course.passed).toBe(2);
    expect(d.course.stars).toBe(5);
    expect(d.course.starCounts).toEqual({ s3: 1, s2: 1, s1: 0 });
    expect(d.course.weekMin).toBe(24);
    expect(d.course.twoWeeksMin).toBe(24);
    expect(d.pace.avgSpeed).toBe(130);
    expect(d.pace.maxSpeed).toBe(140);
    expect(d.pace.avgAcc).toBe(980);
    expect(d.pace.recentAcc).toEqual([960, 975, 985, 990]);
    expect(d.pace.lessons).toHaveLength(2);
    expect(d.keys.fingers).toHaveLength(8);
    expect(d.keys.hard[0]?.ch).toBe('о');
    expect(d.keys.strong[0]?.ch).toBe('а');
    for (const k of [...d.keys.hard, ...d.keys.strong]) expect(k.ch).toBe(k.ch.toLowerCase());
    expect(d.extras.school).toMatchObject({ grade: 4, solved: 3, knower: 5, tours: 1, emblem: 2, emblemAll: 10 });
    expect(d.extras.learn.medals.gold).toBe(1);
    expect(d.extras.base.records).toEqual([{ id: 'keepy', n: 24 }]);
    expect(d.extras.cup).toEqual({ groupPlayed: 2, koWon: 0, title: null });

    // Край: пустой профиль без разделов не падает
    const empty = skillDashboard({ ...env, sections: {} }, ORDER, {}, '2026-12-20');
    expect(empty.course.passed).toBe(0);
    expect(empty.pace.avgSpeed).toBeNull();
    expect(empty.keys.hard).toEqual([]);
    expect(empty.extras.school.grade).toBeNull();
  });

  it('К6 presetStep: переключение 4 пресетов строгости classic/soft/strict/custom и потолок ★★★', () => {
    // Ловит: неправильные флаги preset/custom, потерянный потолок ★★★ или отказ ручного concedeMin = 7.
    const lesson = { g: 1, c: 5, rows: 3 };
    expect(STRICT_PRESETS).toEqual(['classic', 'soft', 'strict', 'custom']);

    const soft = presetStep(emptyMatch(), 'soft', lesson);
    expect(soft).toEqual({ goalMax: 2, concedeMin: 6, custom: false, preset: 'soft' });
    expect(presetOf(soft!)).toBe('soft');
    expect(starCeiling(lesson.rows, 'soft')).toBeNull();

    const strict = presetStep(soft!, 'strict', lesson);
    expect(strict).toEqual({ goalMax: 1, concedeMin: 4, custom: false, preset: 'strict' });
    expect(starCeiling(lesson.rows, 'strict')).toBe(2);

    const classic = presetStep(strict!, 'classic', lesson);
    expect(classic).toEqual({ goalMax: 1, concedeMin: 5, custom: false, preset: 'classic' });
    expect(starCeiling(lesson.rows, 'classic')).toBe(4);
    expect(presetStep(classic!, 'classic', lesson)).toBeNull(); // холостой повтор

    const custom = presetStep(classic!, 'custom', lesson);
    expect(custom).toEqual({ goalMax: 1, concedeMin: 5, custom: true, preset: 'custom' });
    // Новый профиль (в сохранении 0/3) на уроке 4 строк (классика 2/5): «Свои» наследует показанные 2/5, а не 0/3 (ревью 074 Т12).
    const inherited = presetStep(emptyMatch(), 'custom', { g: 2, c: 5, rows: 4 });
    expect(inherited).toEqual({ goalMax: 2, concedeMin: 5, custom: true, preset: 'custom' });
    const up6 = stepRule(custom!, 'concedeMin', 1);
    const up7 = stepRule(up6, 'concedeMin', 1);
    expect(up7).toEqual({ goalMax: 1, concedeMin: 7, custom: true, preset: 'custom' });
    expect(presetRules({ g: 2, c: 6, rows: 5 }, { preset: 'soft', custom: false })).toEqual({ goalMax: 3, concedeMin: 7, custom: false, preset: 'soft' });
  });

  it('К6 useParentOps.add: выбор класса 1–8 сразу записывает school.grade новому игроку', async () => {
    // Ловит: выбранный класс теряется при создании игрока со страницы родителя.
    const s = setup({});
    const store = s.open(SECTIONS);
    const a = kid('p-a', 'Саша');
    expect(store.savePlayer('p-a', a, null)).toEqual({ ok: true });
    expect(store.saveDevice({ ...newDevice(), rev: 1, players: [{ pid: 'p-a', order: 0 }] }, null)).toEqual({ ok: true });
    const session = createSession({ store, defs: SECTIONS, newPid: () => 'p-b' });
    await session.init({ look: true });
    const ops = useParentOps(session, () => {});
    await ops.add('Миша', 5);
    const added = session.transfer.here().players.find((e) => e.pid === 'p-b');
    expect(added?.name).toBe('Миша');
    expect((added?.sections.school?.data as { grade?: number } | undefined)?.grade).toBe(5);
  });

  it('К6 ParentScreen.vue строго короче 250 строк (потолок Замка v2)', () => {
    // Ловит: разрастание ParentScreen.vue выше потолка 250 строк.
    const lines = readFileSync(new URL('../../src/screens/parent/ParentScreen.vue', import.meta.url), 'utf8').split('\n').length;
    expect(lines).toBeLessThan(250);
  });
});
