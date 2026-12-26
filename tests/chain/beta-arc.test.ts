/**
 * Пред-бета автосимулятор полной дуги Двора на 2 профилях (075 Т7, 075-Р7, К7):
 * на одном устройстве (`createStore` + `createSession` со всеми боевыми разделами `SECTIONS`) от чистого создания профиля
 * и вводного комикса проходят весь Двор (`32` урока, `10` ступеней стройки, `8` учебных игр, `18` основных туров Школы +
 * тур `19+` «вперемешку» + `4` тактики, `39` паков форм + призовые, `8` газет, `5` видео, `7` матчей Кубка двора и выкуп
 * всех `11` вещей Лавки на `1 160 ●`) два контрастных профиля:
 * 1) «Отличник 3★» — `96/96 ★`, веха `15 ★` → золотой скин ступеней, веха `20 ★` → двойной кант формы, все награды;
 * 2) «Средний/Слабый 1–2★» — анти-фарм повторов Бронзы/Серебра (`0 ●`), честная доплата разницы (`20 → 50 → 100 %`),
 *    обратная совместимость пред-Ц7 `learn.step = 2 → Золото +50 %` без миграций, `2` провала урока подряд → «Минута тренера»,
 *    ничья в плей-офф Кубка → серия пенальти, достаточность монет (`≥ 1 160 ●`) для полного выкупа Лавки без единого `3★`.
 */
import { describe, expect, it } from 'vitest';
import yardCfg from '../../src/content/yard.json';
import { wornOf } from '../../src/app/base/play';
import { endMinute, minuteOf } from '../../src/app/coach/run';
import { cupRead, cupStart, finishCupRun } from '../../src/app/cup/run';
import { beginSeries, needsSeries, resultOf, seriesKey } from '../../src/app/cup/seriesFlow';
import { homeInputOfData, trainersOfData, type SectionReader } from '../../src/app/home/fromData';
import { factsOf } from '../../src/app/home/input';
import { finishRun as finishMatchRun, matchRead } from '../../src/app/match/finish';
import { feed, prepareLessonRun, startRun, type Run } from '../../src/app/match/run';
import { SECTIONS, walletOf } from '../../src/app/save/sections';
import { createSession, type Session } from '../../src/app/save/session';
import { journalView } from '../../src/app/school/journal';
import { tasks } from '../../src/app/school/tasks';
import { nextRun, openRun, settleRun, startFix, submitFix, submitRun, typeInto } from '../../src/app/school/tour';
import { buyPatch, shopView } from '../../src/app/shop/input';
import { enterHome } from '../../src/app/story/entry';
import { numbersOf } from '../../src/app/story/paperFacts';
import { paperInOf, paperSectionsOf } from '../../src/app/story/paperIn';
import { albumView, markShownTo, pendingPack } from '../../src/engine/album/award';
import { lockerView } from '../../src/engine/album/locker';
import { starsTotal } from '../../src/engine/album/prizes';
import { albumDef, type Album } from '../../src/engine/album/section';
import { TACTIC_IDS } from '../../src/engine/base/games/mini';
import { kantTrim, kantVein } from '../../src/engine/club/milestones';
import { DEFAULT_COACH, DEFAULT_PALETTE, clubFromDraft } from '../../src/engine/club/start';
import { idleMinute, minuteStep } from '../../src/engine/coach/minute';
import { coachDef, type CoachKeys } from '../../src/engine/coach/section';
import { ruCourseDef } from '../../src/engine/course/section';
import { ROUND_KEYS, cupDef, cupMilestones, type Cup, type CupResultView, type RoundKey, type SeriesResult } from '../../src/engine/cup';
import { dayDef, type Day } from '../../src/engine/day/section';
import type { FormState } from '../../src/engine/form/rank';
import { formDef } from '../../src/engine/form/section';
import { stadiumView } from '../../src/engine/home';
import { stadiumDef, type Stadium } from '../../src/engine/home/section';
import { ROUNDS } from '../../src/engine/home/yard';
import { CUM_MEDAL_SHARE, finishLearn, learnPatch } from '../../src/engine/learn/finish';
import { GAMES, type LearnCtx } from '../../src/engine/learn/queue';
import { rateHundredths } from '../../src/engine/learn/rate';
import { learnDef, type Learn } from '../../src/engine/learn/section';
import { startLearn, stepLearn } from '../../src/engine/learn/steps';
import { presetRules, type FinishCtx, type ResultView, type RunningMatch } from '../../src/engine/match';
import { correctInput } from '../../src/engine/school/answers';
import { EMBLEM_FULL } from '../../src/engine/school/medal';
import { schoolDef, type School } from '../../src/engine/school/section';
import { tourPlan } from '../../src/engine/school/tour';
import { shopDef, type Shop } from '../../src/engine/shop/section';
import { COMIC_IDS, PAPER_COUNT, VIDEO_IDS, openVideos, releasedPapers, storyDef, type EntryWindow, type Story } from '../../src/engine/story';
import { expectedHit } from '../../src/engine/typing/typing';
import { courseLessons, dictionary, keymap, yardPack } from '../course/yard';
import { setup } from '../fixtures/storageKit';

const PACK_FACTS = factsOf(yardPack);
const SHOP_TOTAL_PRICE = yardCfg.catalog.reduce((sum, item) => sum + item.price, 0);
const START_UTC = Date.UTC(2026, 11, 1, 10, 0, 0);
const dayStr = (d: number): string => new Date(START_UTC + d * 86_400_000).toISOString().slice(0, 10);
const clockMs = (d: number, seq: number): number => START_UTC + d * 86_400_000 + seq * 60_000;

function activeEnv(session: Session): { pid: string; sections: Readonly<Record<string, { data: unknown } | undefined>> } {
  const p = session.player.value;
  if (p.kind !== 'ok') throw new Error(`active player not ok: ${p.kind}`);
  return { pid: p.pid, sections: p.env.sections };
}

const secOf = <T>(s: Session, def: { name: string; empty(): T }): T => (activeEnv(s).sections[def.name]?.data as T | undefined) ?? def.empty();
const readerOf = (s: Session): SectionReader => <T>(name: string, empty: T): T => (activeEnv(s).sections[name]?.data as T | undefined) ?? empty;
const homeOf = (s: Session, today: string) => homeInputOfData(readerOf(s), activeEnv(s).pid, PACK_FACTS, today);

/** Дренирует все доступные сюжетные окна входа на Дом (комиксы, видео, выпуски газеты) и сохраняет `story`. */
function drainHomeStory(session: Session, today: string, seenWindows: EntryWindow[]): void {
  for (let guard = 0; guard < 16; guard++) {
    const { pid } = activeEnv(session);
    const home = homeOf(session, today);
    const story = secOf(session, storyDef);
    const facts = numbersOf(paperInOf(paperSectionsOf(readerOf(session), pid)));
    const entered = enterHome(story, { cur: home.cur, cup: cupMilestones(secOf(session, cupDef)), day: home.day, facts });
    if (entered.story !== story) expect(session.save({ story: entered.story }).ok).toBe(true);
    if (entered.window === null) break;
    seenWindows.push(entered.window);
  }
}

/** Вскрывает все накопленные паки форм в Раздевалке (`pendingPack` → `markShownTo`). */
function openPendingPacks(session: Session): void {
  let opened = 0;
  let album: Album = secOf(session, albumDef);
  for (let next = pendingPack(album); next !== null; next = pendingPack(album)) {
    album = markShownTo(album, next.k);
    opened++;
  }
  if (opened > 0) expect(session.save({ album }).ok).toBe(true);
}

type MatchMode = 'perfect' | 'weak1' | 'weak2' | 'closeLoss' | 'fail' | 'draw';

/** Прогоняет `Run` через настоящий редьюсер печати `feed` в заданном режиме точности/исхода. */
function playMatchToWhistle(r0: Run, mode: MatchMode, startClock: number): Run {
  let r = r0;
  let t = startClock;
  for (let stepIdx = 0; stepIdx < 12_000 && r.state.phase !== 'result'; stepIdx++) {
    if (r.state.phase === 'idle') throw new Error('match is idle');
    const s: RunningMatch = r.state;
    t += 140;
    if (s.phase === 'break') {
      r = feed(r, { type: 'half2', t: t + 6000 }).run;
      continue;
    }
    if (s.phase === 'penalty') {
      r = feed(r, { type: 'penalty', t, answer: mode === 'perfect' ? 'hit' : 'skip' }).run;
      continue;
    }
    if (!s.typing) continue;

    let targetErrors = 0;
    if (s.phase !== 'warmup') {
      const idx = s.plan[s.at]?.index ?? 0;
      if (mode === 'fail') targetErrors = s.rules.concedeMin;
      else if (mode === 'closeLoss') targetErrors = s.score.me < 2 ? 0 : s.rules.concedeMin;
      else if (mode === 'draw') targetErrors = s.rules.goalMax + 1;
      else if (mode === 'weak1') targetErrors = s.phase === 'half1' && idx === 0 ? s.rules.concedeMin : 0;
      else if (mode === 'weak2') targetErrors = s.phase === 'half1' && idx < 3 ? Math.min(s.rules.concedeMin - 1, Math.max(2, s.rules.goalMax + 1)) : 0;
    }

    const curAttackErrors = s.attackErrors + s.typing.lineErrors;
    if (curAttackErrors < targetErrors && !s.typing.missed.includes(s.typing.pos)) {
      const wrongCh = s.typing.text[s.typing.pos]?.toLowerCase() === 'а' ? 'о' : 'а';
      const wrongHit = expectedHit(keymap, { ...s.typing, text: wrongCh, pos: 0 });
      r = feed(r, { type: 'key', code: wrongHit?.key.code ?? 'KeyF', key: wrongCh, t }).run;
    } else {
      const hit = expectedHit(keymap, s.typing);
      r = feed(r, { type: 'key', code: hit?.key.code ?? '', key: s.typing.text[s.typing.pos] ?? '', t }).run;
    }
  }
  expect(r.state.phase).toBe('result');
  return r;
}

function whistleLesson(session: Session, run: Run, ctx: FinishCtx): ResultView {
  const fin = finishMatchRun(run, ctx, {
    read: () => matchRead(activeEnv(session).sections),
    save: (patch) => session.save(patch),
    readStory: () => secOf(session, storyDef),
    journal: { put: () => Promise.resolve() },
  });
  if (fin.kind !== 'done') throw new Error(`unexpected finish kind: ${fin.kind}`);
  return fin.view;
}

function whistleCup(session: Session, run: Run, ctx: { now: number; day: string; matchId: string; round: RoundKey }, series: SeriesResult | null = null): CupResultView {
  const fin = finishCupRun(run, ctx, {
    read: () => cupRead(activeEnv(session).sections),
    save: (patch) => session.save(patch),
    readStory: () => secOf(session, storyDef),
    journal: { put: () => Promise.resolve() },
  }, series);
  if (fin.kind !== 'cup') throw new Error(`unexpected cup finish kind: ${fin.kind}`);
  return fin.view;
}

function runSchoolTour(session: Session, today: string, seed: number, makeOneMistake = false): void {
  const school: School = secOf(session, schoolDef);
  const wallet = walletOf(activeEnv(session).sections);
  const stadium: Stadium = secOf(session, stadiumDef);
  const plan = tourPlan(school, tasks, school.grade, seed, { trainerDone: trainersOfData(readerOf(session)) });
  expect(plan).not.toBeNull();
  let run = openRun(plan!);
  if (run.stage === 'trainer') run = { ...run, stage: 'ask' };
  let mistook = false;
  while (run.stage === 'ask') {
    const task = run.tour.tasks[run.tour.i]!;
    if (makeOneMistake && !mistook && task.answer.kind === 'integer') {
      mistook = true;
      run = submitRun(typeInto(run, { kind: 'integer', value: '999999' }));
      expect(run.stage).toBe('etalon');
      run = nextRun(run);
      continue;
    }
    run = submitRun(typeInto(run, correctInput(task.answer)));
  }
  expect(run.stage).toBe('result');
  const settled = settleRun(run, { wallet, school, stadium }, today);
  expect(settled.school).not.toBeNull();
  let nextSchool = settled.school!;
  if (mistook) {
    let fixRun = startFix(settled.run);
    expect(fixRun.stage).toBe('fix');
    fixRun = typeInto(fixRun, correctInput(fixRun.tour.tasks[fixRun.fixIdx!]!.answer));
    const fixed = submitFix(fixRun, nextSchool);
    expect(fixed.run.last).toBe('ok');
    nextSchool = fixed.school;
  }
  expect(session.save({ school: nextSchool }).ok).toBe(true);
}

function buyAllShopItems(session: Session, today: string): number {
  let spent = 0;
  for (const item of yardCfg.catalog) {
    const out = buyPatch({ wallet: walletOf(activeEnv(session).sections), shop: secOf<Shop>(session, shopDef) }, item.id, homeOf(session, today).cur);
    expect(out.ok, `buy ${item.id}`).toBe('ok');
    expect(session.save(out.patch!).ok).toBe(true);
    spent += item.price;
  }
  const view = shopView(homeOf(session, today));
  expect(view.all).toBe(true);
  expect(view.dream).toBeNull();
  return spent;
}

describe('К7 (075-Р7): пред-бета симулятор полной дуги Двора на 2 профилях', () => {
  it('К7 проходит полную дугу Двора на одном устройстве для «Отличника 3★» и «Среднего/Слабого 1–2★»', async () => {
    // Ловит: рассинхрон разделов сохранения на длинной дуге 32 уроков + 18/19 туров Школы + 7 раундов Кубка + 8 газет + 5 видео,
    // фарм монет на повторах Бронзы/Серебра учебных игр, поломку доплаты +50 % со старого learn.step=2, несрабатывание
    // «Минуты тренера» после 2 провалов подряд, отсутствие пенальти при ничьей в Кубке и нехватку монет слабому профилю на Лавку 1 160 ●.
    expect(SHOP_TOTAL_PRICE).toBe(1160);
    expect(courseLessons).toHaveLength(32);

    const store = setup().open(SECTIONS);
    let pidSeq = 0;
    const session = createSession({ store, defs: SECTIONS, newPid: () => `p075000${++pidSeq}` });
    await session.init();

    // --- ПРОФИЛЬ 1: «Отличник 3★» ---
    const created1 = await session.create({ name: 'Отличник' });
    expect(created1.ok).toBe(true);
    const p1Pid = (created1 as { ok: true; pid: string }).pid;
    expect(session.save({
      club: clubFromDraft({ name: 'Молния', city: 'Тверь', backName: 'АРТЁМ', backNumber: 10, palette: DEFAULT_PALETTE, coach: DEFAULT_COACH }),
      school: { ...secOf(session, schoolDef), grade: 4 },
    }).ok).toBe(true);

    const p1Windows: EntryWindow[] = [];
    let dayIdx = 0;
    drainHomeStory(session, dayStr(dayIdx), p1Windows);
    expect(p1Windows[0]).toEqual({ kind: 'comic', id: 'intro' });

    for (let gIdx = 0; gIdx < GAMES.length; gIdx++) {
      const g = GAMES[gIdx]!;
      const now = clockMs(dayIdx, 10 + gIdx);
      const lCtx: LearnCtx = { now, day: dayStr(dayIdx), lesson: 32, tour: 18, speeds: [180], learned: [...courseLessons[31]!.keys] };
      const lRun = stepLearn(startLearn(g.id, lCtx, 100 + gIdx), { type: 'finish', at: now + Math.min(4000, g.t * 500) });
      const lSave = { learn: secOf(session, learnDef), wallet: walletOf(activeEnv(session).sections), school: secOf(session, schoolDef), stadium: secOf(session, stadiumDef) };
      const out = finishLearn(lSave, lRun, lCtx, 'base');
      expect(out.view?.step).toBe(3);
      expect(out.view?.coins).toBeGreaterThanOrEqual(1);
      expect(session.save(learnPatch(out.save)).ok).toBe(true);
    }

    let p1GoldSkinChecked = false;
    let p1DoubleKantChecked = false;
    let p1CupPlayed = 0;

    for (let idx = 0; idx < courseLessons.length; idx++) {
      const lesson = courseLessons[idx]!;
      const nextLesson = courseLessons[idx + 1];
      if (idx % 2 === 0) dayIdx++;
      const today = dayStr(dayIdx);
      const now = clockMs(dayIdx, idx + 1);

      const stage = yardCfg.stageOfLesson[idx] ?? 1;
      const run = playMatchToWhistle(prepareLessonRun(lesson, 1000 + idx, activeEnv(session).sections), 'perfect', now);
      const view = whistleLesson(session, run, {
        now: now + 30_000, day: today, lessonId: lesson.id, matchId: `p1-lesson-${lesson.n}`,
        ...(nextLesson === undefined ? {} : { next: nextLesson.id }),
        stage, penaltyTaskId: tasks[idx % tasks.length]!.id,
      });
      expect(view).toMatchObject({ passed: true, stars: 3 });
      openPendingPacks(session);
      drainHomeStory(session, today, p1Windows);

      const totalStars = starsTotal(secOf(session, ruCourseDef));
      if (!p1GoldSkinChecked && totalStars >= 15) {
        const st = stadiumView(homeOf(session, today));
        expect(st.built).toBeGreaterThanOrEqual(2);
        expect(st.golds.length).toBeGreaterThan(0);
        expect(st.goldWaiting).toBe(false);
        p1GoldSkinChecked = true;
      }
      if (!p1DoubleKantChecked && totalStars >= 20) {
        const look = wornOf(activeEnv(session).sections);
        expect(look.deco).toMatchObject({ chest: true, kant: true });
        expect(kantVein(look.kit, kantTrim(look.kit))).toMatch(/^#[0-9a-f]{6}$/i);
        p1DoubleKantChecked = true;
      }

      const roundIdx = ROUNDS.indexOf(lesson.n);
      if (roundIdx >= 0) {
        const round: RoundKey = ROUND_KEYS[roundIdx]!;
        const started = cupStart(round, lesson.n, courseLessons, secOf(session, formDef), 2000 + roundIdx, dictionary, presetRules(lesson));
        expect(started).not.toBeNull();
        const cupRun = playMatchToWhistle(startRun(started!.start).run, 'perfect', now + 50_000);
        expect(whistleCup(session, cupRun, { now: now + 80_000, day: today, matchId: `p1-cup-${round}`, round }).passed).toBe(true);
        p1CupPlayed++;
        openPendingPacks(session);
        drainHomeStory(session, today, p1Windows);
      }
    }

    for (let tourN = 1; tourN <= 19; tourN++) {
      dayIdx++;
      runSchoolTour(session, dayStr(dayIdx), 3000 + tourN, false);
    }

    const p1Today = dayStr(dayIdx);
    const p1Course = secOf(session, ruCourseDef);
    const p1Cup = secOf(session, cupDef);
    const p1School = secOf(session, schoolDef);
    const p1Story = secOf(session, storyDef);
    const p1Album = secOf(session, albumDef);
    const p1Home = homeOf(session, p1Today);
    const p1Stadium = stadiumView(p1Home);
    const p1Journal = journalView(p1School);

    expect(p1GoldSkinChecked && p1DoubleKantChecked).toBe(true);
    expect(p1CupPlayed).toBe(7);
    expect(p1Cup.title).toBe('gold');
    expect(starsTotal(p1Course)).toBe(96);
    expect(p1Home.cur).toBe(33);
    expect(p1Stadium.built).toBe(10);
    expect(p1Stadium.golds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    expect(p1School.tours).toHaveLength(19);
    expect(p1School.tours[18]).toMatchObject({ n: 19, kind: 'mixed' });
    expect(p1Journal).toMatchObject({ emblem: EMBLEM_FULL, done: true, below: 0 });
    expect(p1Journal.tactics.open).toEqual([...TACTIC_IDS]);
    expect(p1Journal.expert.done).toBe(true);

    expect(p1Album).toMatchObject({ packs: 39, shown: 39 });
    expect(albumView(p1Album).full).toBe(13);
    expect(lockerView(p1Album).prizes.every((h) => h.state !== 'locked')).toBe(true);

    expect(releasedPapers(p1Story)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(releasedPapers(p1Story)).toHaveLength(PAPER_COUNT);
    expect(Object.values(p1Story.papers).every((p) => p.shown)).toBe(true);
    expect(openVideos(p1Home.cur, p1Cup.title === 'gold')).toEqual([...VIDEO_IDS]);
    expect(VIDEO_IDS.every((id) => p1Story.videos?.[id] !== undefined)).toBe(true);
    expect(p1Story.comics.intro).toBeDefined();
    expect(p1Story.comics.group).toBeDefined();
    expect(p1Story.comics.final).toBeDefined();
    expect(COMIC_IDS).toContain('intro');

    // Первый проход «Отличника» без переигровок даёт ~1 074 ● (ТЗ-3.11 «точный ≈ 1 020»); остаток на Лавку — повтор финала (ТЗ-8.13).
    const p1FirstPassCoins = walletOf(activeEnv(session).sections).coins;
    expect(p1FirstPassCoins).toBeGreaterThanOrEqual(1000);
    expect(p1FirstPassCoins).toBeLessThan(SHOP_TOTAL_PRICE);
    for (let replayIdx = 1; walletOf(activeEnv(session).sections).coins < SHOP_TOTAL_PRICE; replayIdx++) {
      const started = cupStart('f', 32, courseLessons, secOf(session, formDef), 2900 + replayIdx, dictionary, presetRules(courseLessons[31]!));
      const cupRun = playMatchToWhistle(startRun(started!.start).run, 'perfect', clockMs(dayIdx, 80 + replayIdx * 2));
      const repView = whistleCup(session, cupRun, { now: clockMs(dayIdx, 81 + replayIdx * 2), day: p1Today, matchId: `p1-cup-replay-${replayIdx}`, round: 'f' });
      expect(repView).toMatchObject({ replay: true, pack: false, kits: [] });
      expect(repView.coins).toBeGreaterThan(0);
    }
    expect(secOf(session, albumDef).packs).toBe(39);
    expect(buyAllShopItems(session, p1Today)).toBe(1160);

    // --- ПРОФИЛЬ 2: «Средний/Слабый 1–2★» на том же устройстве ---
    const created2 = await session.create({ name: 'Середняк' });
    expect(created2.ok).toBe(true);
    const p2Pid = (created2 as { ok: true; pid: string }).pid;
    expect(p2Pid).not.toBe(p1Pid);
    expect(session.save({
      club: clubFromDraft({ name: 'Искра', city: 'Тула', backName: 'ИЛЬЯ', backNumber: 7, palette: 2, coach: DEFAULT_COACH }),
      school: { ...secOf(session, schoolDef), grade: 3 },
    }).ok).toBe(true);

    const p2Windows: EntryWindow[] = [];
    let p2Day = 40;
    drainHomeStory(session, dayStr(p2Day), p2Windows);
    expect(p2Windows[0]).toEqual({ kind: 'comic', id: 'intro' });

    // 1) Обратная совместимость пред-Ц7 сохранения: `learn.step = 2` → повторы 0 ●, Золото доплачивает +50 % без миграций.
    const preC7Learn: Learn = { games: { mouse: { step: 2, plays: 2, best: 18_500, last: dayStr(p2Day - 1) } }, recent: ['mouse'], rest: 0 };
    expect(session.save({ learn: preC7Learn }).ok).toBe(true);

    const learnSpeeds = [130];
    const fullRate = rateHundredths(learnSpeeds, GAMES.find((g) => g.id === 'mouse')!.norm);
    const runLearnStep = (gameId: string, targetStep: 1 | 2 | 3, seq: number) => {
      const ctx: LearnCtx = { now: clockMs(p2Day, seq), day: dayStr(p2Day), lesson: 32, tour: 18, speeds: learnSpeeds, learned: [...courseLessons[31]!.keys] };
      const def = GAMES.find((g) => g.id === gameId)!;
      let lr = startLearn(gameId, ctx, 500 + seq);
      if (targetStep === 1) lr = stepLearn(stepLearn(lr, { type: 'miss' }), { type: 'miss' });
      else if (targetStep === 2) lr = stepLearn(lr, { type: 'miss' });
      lr = stepLearn(lr, { type: 'finish', at: ctx.now + (targetStep === 3 ? Math.min(3000, def.t * 500) : def.t * 1000 + 2000) });
      const curSave = { learn: secOf(session, learnDef), wallet: walletOf(activeEnv(session).sections), school: secOf(session, schoolDef), stadium: secOf(session, stadiumDef) };
      const res = finishLearn(curSave, lr, ctx, 'base');
      expect(res.view?.step).toBe(targetStep);
      expect(session.save(learnPatch(res.save)).ok).toBe(true);
      return res.view!;
    };

    expect(runLearnStep('mouse', 2, 1).coins).toBe(0);
    expect(runLearnStep('mouse', 1, 2).coins).toBe(0);
    expect(walletOf(activeEnv(session).sections).coins).toBe(0);
    const expectedHalfHundredths = Math.round(fullRate * (CUM_MEDAL_SHARE[3] - CUM_MEDAL_SHARE[2]));
    expect(runLearnStep('mouse', 3, 3).coins).toBe(Math.max(1, Math.floor(expectedHalfHundredths / 100)));
    expect(secOf(session, learnDef).games.mouse?.step).toBe(3);

    // 2) Остальные 7 учебных игр: честная прогрессия 20 → 50 → 100 % и строго 0 ● за любые повторы Бронзы/Серебра/Золота.
    let seq = 10;
    for (const g of GAMES.filter((x) => x.id !== 'mouse')) {
      expect(runLearnStep(g.id, 1, ++seq).coins).toBeGreaterThanOrEqual(1);
      expect(runLearnStep(g.id, 1, ++seq).coins).toBe(0);
      expect(runLearnStep(g.id, 2, ++seq).coins).toBeGreaterThanOrEqual(1);
      expect(runLearnStep(g.id, 2, ++seq).coins).toBe(0);
      expect(runLearnStep(g.id, 1, ++seq).coins).toBe(0);
      expect(runLearnStep(g.id, 3, ++seq).coins).toBeGreaterThanOrEqual(1);
      expect(runLearnStep(g.id, 3, ++seq).coins).toBe(0);
    }

    // 3) 32 урока на 1–2★ + 2 провала подряд → «Минута тренера» + ничья в плей-офф Кубка → серия пенальти.
    let coachMinuteVerified = false;
    let penaltySeriesVerified = false;
    let p2CupPlayed = 0;
    let p2Retries = 0;

    for (let idx = 0; idx < courseLessons.length; idx++) {
      const lesson = courseLessons[idx]!;
      const nextLesson = courseLessons[idx + 1];
      if (idx % 2 === 0) p2Day++;
      const today = dayStr(p2Day);
      let now = clockMs(p2Day, 20 + idx * 4);

      const stage = yardCfg.stageOfLesson[idx] ?? 1;

      if (!coachMinuteVerified && !lesson.friendly) {
        const fail1 = playMatchToWhistle(prepareLessonRun(lesson, 4100 + idx, activeEnv(session).sections), 'fail', now);
        expect(whistleLesson(session, fail1, { now: now + 20_000, day: today, lessonId: lesson.id, matchId: `p2-fail1-${lesson.n}`, stage })).toMatchObject({ passed: false, help: 'none' });

        now += 30_000;
        const fail2 = playMatchToWhistle(prepareLessonRun(lesson, 4200 + idx, activeEnv(session).sections), 'fail', now);
        expect(whistleLesson(session, fail2, { now: now + 20_000, day: today, lessonId: lesson.id, matchId: `p2-fail2-${lesson.n}`, stage })).toMatchObject({ passed: false, help: 'minute' });
        expect(secOf(session, ruCourseDef).lessons[lesson.id]?.fails).toBe(2);

        const setupMin = minuteOf(secOf<CoachKeys>(session, coachDef), secOf<FormState>(session, formDef), keymap, lesson);
        expect(setupMin.keys.length).toBeGreaterThan(0);
        let mState = minuteStep(idleMinute, { type: 'start', seed: 4300, lesson, keys: setupMin.keys, dict: dictionary, keymap, ms: 3000 }).state;
        let mt = now + 40_000;
        for (let k = 0; k < 2000 && mState.phase === 'run' && mState.typing; k++) {
          mt += 180;
          const hit = expectedHit(keymap, mState.typing);
          mState = minuteStep(mState, { type: 'key', code: hit?.key.code ?? '', key: mState.typing.text[mState.typing.pos] ?? '', t: mt, repeat: false, mod: false, caps: false }).state;
        }
        expect(mState.phase).toBe('done');
        const minOut = endMinute(activeEnv(session).sections, mState, `p2-minute-${lesson.n}`);
        expect(minOut!.view.correct).toBeGreaterThan(0);
        expect(session.save(minOut!.patch).ok).toBe(true);
        now = mt + 10_000;
        coachMinuteVerified = true;
      }

      if (!lesson.friendly && lesson.n % 5 === 0) {
        const lossRun = playMatchToWhistle(prepareLessonRun(lesson, 4800 + idx, activeEnv(session).sections), 'closeLoss', now);
        const lossView = whistleLesson(session, lossRun, { now: now + 20_000, day: today, lessonId: lesson.id, matchId: `p2-retry-${lesson.n}`, stage });
        expect(lossView.passed).toBe(false);
        expect(lossView.coins).toBeGreaterThan(0);
        p2Retries++;
        now += 30_000;
      }

      const run = playMatchToWhistle(prepareLessonRun(lesson, 5000 + idx, activeEnv(session).sections), idx % 2 === 0 ? 'weak1' : 'weak2', now);
      const view = whistleLesson(session, run, {
        now: now + 30_000, day: today, lessonId: lesson.id, matchId: `p2-lesson-${lesson.n}`,
        ...(nextLesson === undefined ? {} : { next: nextLesson.id }), stage,
      });
      expect(view.passed).toBe(true);
      expect(view.stars).toBeGreaterThanOrEqual(1);
      expect(view.stars).toBeLessThanOrEqual(2);
      expect(secOf(session, ruCourseDef).lessons[lesson.id]?.fails).toBe(0);

      openPendingPacks(session);
      drainHomeStory(session, today, p2Windows);

      const roundIdx = ROUNDS.indexOf(lesson.n);
      if (roundIdx >= 0) {
        const round: RoundKey = ROUND_KEYS[roundIdx]!;
        const started = cupStart(round, lesson.n, courseLessons, secOf(session, formDef), 6000 + roundIdx, dictionary, presetRules(lesson));
        expect(started).not.toBeNull();

        if (round === 'r16') {
          const drawRun = playMatchToWhistle(startRun(started!.start).run, 'draw', now + 50_000);
          expect(needsSeries(drawRun, round)).toBe(true);
          let ui = beginSeries(drawRun, started!.lesson, dictionary);
          let st = now + 75_000;
          let ended = false;
          for (let k = 0; k < 500 && !ended && ui.state.phase === 'run' && ui.state.typing !== null; k++) {
            st += 150;
            const hit = expectedHit(keymap, ui.state.typing);
            const stepOut = seriesKey(ui, { code: hit?.key.code ?? '', key: ui.state.typing.text[ui.state.typing.pos] ?? '', t: st, repeat: false, mod: false, caps: false });
            ui = stepOut.ui;
            ended = stepOut.ended;
          }
          expect(ended).toBe(true);
          const seriesRes = resultOf(ui);
          expect(seriesRes?.won).toBe(true);
          const cupViewRes = whistleCup(session, drawRun, { now: st + 5000, day: today, matchId: `p2-cup-${round}`, round }, seriesRes);
          expect(cupViewRes.passed).toBe(true);
          expect(cupViewRes.series?.won).toBe(true);
          penaltySeriesVerified = true;
        } else {
          const cupRun = playMatchToWhistle(startRun(started!.start).run, 'weak1', now + 50_000);
          expect(whistleCup(session, cupRun, { now: now + 80_000, day: today, matchId: `p2-cup-${round}`, round }).passed).toBe(true);
        }
        p2CupPlayed++;
        openPendingPacks(session);
        drainHomeStory(session, today, p2Windows);
      }
    }

    for (let tourN = 1; tourN <= 19; tourN++) {
      p2Day++;
      runSchoolTour(session, dayStr(p2Day), 7000 + tourN, tourN % 2 === 0);
    }

    const p2Today = dayStr(p2Day);
    const p2Course = secOf(session, ruCourseDef);
    const p2Cup: Cup = secOf(session, cupDef);
    const p2School = secOf(session, schoolDef);
    const p2Story: Story = secOf(session, storyDef);
    const p2Album = secOf(session, albumDef);
    const p2DaySec: Day = secOf(session, dayDef);
    const p2Stadium = stadiumView(homeOf(session, p2Today));
    const p2Journal = journalView(p2School);

    expect(coachMinuteVerified && penaltySeriesVerified).toBe(true);
    expect(p2CupPlayed).toBe(7);
    expect(p2Cup.title).toBe('gold');

    const lessonStars = Object.values(p2Course.lessons).map((m) => m.stars);
    expect(lessonStars).toHaveLength(32);
    expect(lessonStars.every((s) => s === 1 || s === 2)).toBe(true);
    expect(starsTotal(p2Course)).toBeGreaterThanOrEqual(32);
    expect(starsTotal(p2Course)).toBeLessThanOrEqual(64);
    expect(p2Stadium.built).toBe(10);
    expect(p2Stadium.golds).toEqual([]);

    expect(p2School.tours).toHaveLength(19);
    expect(p2School.tours[18]).toMatchObject({ n: 19, kind: 'mixed' });
    expect(p2Journal.emblem).toBe(EMBLEM_FULL);
    expect(p2Journal.tactics.open).toEqual([...TACTIC_IDS]);

    expect(p2Album).toMatchObject({ packs: 39, shown: 39 });
    expect(albumView(p2Album).full).toBe(13);
    expect(releasedPapers(p2Story)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(Object.values(p2Story.papers).every((p) => p.shown)).toBe(true);
    expect(VIDEO_IDS.every((id) => p2Story.videos?.[id] !== undefined)).toBe(true);
    expect(p2DaySec.played).toBe(32 + 2 + p2Retries + 7);

    const coinsBeforeShop = walletOf(activeEnv(session).sections).coins;
    expect(coinsBeforeShop).toBeGreaterThanOrEqual(SHOP_TOTAL_PRICE);
    expect(buyAllShopItems(session, p2Today)).toBe(1160);
    expect(walletOf(activeEnv(session).sections).coins).toBe(coinsBeforeShop - 1160);

    await session.choose(p1Pid);
    expect(starsTotal(secOf(session, ruCourseDef))).toBe(96);
    expect(shopView(homeOf(session, p1Today)).all).toBe(true);
  });
});
