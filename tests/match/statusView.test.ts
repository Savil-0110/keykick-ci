/**
 * Тесты обратной связи на ошибки и двухслойных шариков запаса (073 Т2, Момент 1):
 * `attackStatusOf`, `statusWarnOf`, `missedListOf`, `fingerPulseOf` и клавиатурный канал `keys.ts`.
 */
import { computed, ref, shallowRef } from 'vue';
import { describe, expect, it } from 'vitest';
import { courseLessons, dictionary } from '../course/yard';
import { quiet } from '../../src/app/match/effects';
import { createMatchKeyHandler, matchKeyFeedback, resetMatchKeyFeedback } from '../../src/app/match/keys';
import { buildStart, startRun } from '../../src/app/match/run';
import { attackStatusOf, fingerPulseOf, missedListOf, statusWarnOf } from '../../src/app/match/statusView';
import { ru } from '../../src/i18n/ru';

const start = (n: number) => buildStart(courseLessons.find((l) => l.n === n)!, 51932, dictionary);

describe('К13 073-Т2: двухслойные шарики запаса, CapsLock / Numpad и блик клавиши в keys.ts', () => {
  it('К13 073-Т2: attackStatusOf делит шарики на голевые (goalMax+1) и сейвы (concedeMin-goalMax-1) строго по rules', () => {
    // Ловит: чтение порогов из lesson.g вместо state.rules и неверные границы зон goal → save → danger → concede.
    const r03 = { goalMax: 0, concedeMin: 3 };
    expect(attackStatusOf(0, r03)).toEqual({
      goalBalls: [false], saveBalls: [false, false], zone: 'goal', label: ru.match.status.zone.goal,
    });
    expect(attackStatusOf(1, r03)).toEqual({
      goalBalls: [true], saveBalls: [false, false], zone: 'save', label: ru.match.status.zone.save,
    });
    expect(attackStatusOf(2, r03)).toEqual({
      goalBalls: [true], saveBalls: [true, false], zone: 'danger', label: ru.match.status.zone.danger,
    });
    expect(attackStatusOf(3, r03)).toEqual({
      goalBalls: [true], saveBalls: [true, true], zone: 'concede', label: ru.match.status.zone.concede,
    });

    // Правила 2-строчной атаки (1/4): 2 голевых мяча и 2 сейва вратаря.
    const r14 = { goalMax: 1, concedeMin: 4 };
    expect(attackStatusOf(1, r14)).toEqual({
      goalBalls: [true, false], saveBalls: [false, false], zone: 'goal', label: ru.match.status.zone.goal,
    });
    expect(attackStatusOf(2, r14).zone).toBe('save');
    expect(attackStatusOf(3, r14).zone).toBe('danger');
    expect(attackStatusOf(4, r14).zone).toBe('concede');

    // Крайний случай: 0 сейвов (concedeMin === goalMax + 1).
    expect(attackStatusOf(1, { goalMax: 0, concedeMin: 1 })).toEqual({
      goalBalls: [true], saveBalls: [], zone: 'concede', label: ru.match.status.zone.concede,
    });
  });

  it('К13 073-Т2: missedListOf читает и Set, и массив; fingerPulseOf учитывает fingerPulse и фолбэк errs >= 2', () => {
    // Ловит: несовместимость с типом missed из Т1 (Set vs array) и потерю фолбэка пульса.
    expect(missedListOf({ missed: new Set([1, 4]) })).toEqual([1, 4]);
    expect(missedListOf({ missed: [0, 3] })).toEqual([0, 3]);
    expect(missedListOf(null)).toEqual([]);

    expect(fingerPulseOf({ fingerPulse: true }, 0)).toBe(true);
    expect(fingerPulseOf({ fingerPulse: false }, 5)).toBe(false);
    expect(fingerPulseOf({ hint: 'finger' }, 1)).toBe(true);
    expect(fingerPulseOf({}, 1)).toBe(false);
    expect(fingerPulseOf({}, 2)).toBe(true);
    // 2 разрозненные ошибки в атаке сбрасывают streak в 0 — на новой позиции пульс выключен.
    expect(fingerPulseOf({ hint: null }, 0)).toBe(false);
  });

  it('К13 073-Т2: createMatchKeyHandler фиксирует фактически нажатую неверную клавишу и предупреждения CapsLock / Numpad', () => {
    // Ловит: потерю wrongCode при промахе и пропуск getModifierState("CapsLock") / DOM_KEY_LOCATION_NUMPAD.
    resetMatchKeyFeedback();
    const runRef = shallowRef(startRun(start(3)).run);
    let clock = 1000;
    const handler = createMatchKeyHandler({
      run: runRef,
      started: ref(true),
      finished: ref(false),
      phase: computed(() => runRef.value.state.phase),
      flow: ref(null),
      shown: ref(quiet()),
      seriesActive: computed(() => false),
      warmOpen: computed(() => false),
      learnActive: computed(() => false),
      soundOn: ref(false),
      now: () => (clock += 200),
      act: () => undefined,
      start: () => undefined,
      secondHalf: () => undefined,
      answerPenalty: () => undefined,
      afterPenalty: () => undefined,
      seriesPress: () => undefined,
      applyFeed: (out) => {
        runRef.value = out.run;
      },
    });
    const mkKey = (code: string, key: string, opts: { caps?: boolean; location?: number } = {}): KeyboardEvent => ({
      code,
      key,
      repeat: false,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      defaultPrevented: false,
      location: opts.location ?? 0,
      target: null,
      preventDefault: () => undefined,
      getModifierState: (m: string) => m === 'CapsLock' && opts.caps === true,
    } as unknown as KeyboardEvent);

    // 1. Сначала верное нажатие, чтобы снять forgive первого нажатия тайма.
    const firstCh = runRef.value.state.phase !== 'idle' ? (runRef.value.state.typing?.text[0] ?? 'а') : 'а';
    const firstCode = runRef.value.state.phase !== 'idle'
      ? ([...runRef.value.state.keymap.byCode.values()].find((k) => k.chars?.['jcuken-win']?.includes(firstCh))?.code ?? 'KeyF')
      : 'KeyF';
    handler(mkKey(firstCode, firstCh));

    // 2. Неверная клавиша (фактически нажатая KeyZ) → фиксирует wrongCode и wrongSeq.
    handler(mkKey('KeyZ', 'я'));
    expect(matchKeyFeedback.value.wrongCode).toBe('KeyZ');
    expect(matchKeyFeedback.value.wrongKey).toBe('я');
    expect(matchKeyFeedback.value.wrongSeq).toBe(1);

    // 3. Caps Lock → предупреждение CapsLock в statusWarnOf.
    handler(mkKey('CapsLock', 'CapsLock', { caps: true }));
    expect(matchKeyFeedback.value.capsLock).toBe(true);
    expect(statusWarnOf(null, matchKeyFeedback.value)).toBe(ru.match.status.caps);

    // 4. Снимаем Caps Lock и жмём цифру на Numpad (location = 3) → предупреждение Numpad.
    handler(mkKey('CapsLock', 'CapsLock', { caps: false }));
    handler(mkKey('Numpad1', '1', { location: 3 }));
    expect(matchKeyFeedback.value.numpad).toBe(true);
    expect(statusWarnOf(null, matchKeyFeedback.value)).toBe(ru.match.status.numpad);

    resetMatchKeyFeedback();
  });
});
