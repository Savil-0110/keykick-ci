/**
 * Клавиатурная маршрутизация экрана матча (вынесено из MatchScreen.vue без изменения поведения, Ц4.0c):
 * пенальти, серия ударов Кубка, перерыв, старт и печать атак.
 */
import type { ComputedRef, Ref, ShallowRef } from 'vue';
import type { HalfTwoSource, KeyEvent } from '../../engine/match';
import { clearGoal, type Shown } from './effects';
import type { PenaltyFlow } from './penaltyFlow';
import { feed, keyEventOf, type Run, type UiAction } from './run';

export interface MatchKeyDeps {
  run: ShallowRef<Run | null>;
  started: Ref<boolean>;
  finished: Ref<boolean>;
  phase: ComputedRef<string>;
  flow: Ref<PenaltyFlow | null>;
  shown: Ref<Shown>;
  seriesActive: ComputedRef<boolean>;
  warmOpen: ComputedRef<boolean>;
  learnActive: ComputedRef<boolean>;
  soundOn: Ref<boolean>;
  now: () => number;
  act: (action: UiAction) => void;
  start: () => void;
  secondHalf: (source?: HalfTwoSource, repeat?: boolean) => void;
  answerPenalty: () => void;
  afterPenalty: () => void;
  /** Время перехода пенальти в вердикт (мс): защита `PENALTY_ENTER_GUARD_MS` от удержания Enter (Момент 8, 13.12). */
  penaltyDoneAt?: () => number;
  seriesPress: (ev: KeyEvent, muted: boolean) => void;
  applyFeed: (out: ReturnType<typeof feed>, kicked: boolean, meta: { goalText: string | null; prevScore: number | null }) => void;
}

/** Защита от случайного пролистывания вердикта пенальти тем же удержанным Enter, которым отправили ответ (Момент 8, 13.12). */
export const PENALTY_ENTER_GUARD_MS = 250;

/** Клавиши листа пенальти: Enter — ответить / дальше (с защитой 250 мс), физический Space после ответа — дальше, Esc — пауза. */
function penaltyKey(e: KeyboardEvent, f: PenaltyFlow, deps: MatchKeyDeps): void {
  const onButton = typeof HTMLButtonElement !== 'undefined' && e.target instanceof HTMLButtonElement && e.target.dataset.act !== undefined;
  if (e.key === 'Escape') {
    e.preventDefault();
    deps.act('esc');
    return;
  }
  if (f.stage === 'done') {
    const isSpace = e.code === 'Space' || e.key === ' ';
    const isEnter = e.key === 'Enter';
    if (isSpace || isEnter) {
      e.preventDefault();
      if (e.repeat) return;
      if (isEnter && deps.penaltyDoneAt !== undefined && deps.now() - deps.penaltyDoneAt() < PENALTY_ENTER_GUARD_MS) return;
      deps.afterPenalty();
    }
    return;
  }
  if (e.key === 'Enter' && !onButton) {
    e.preventDefault();
    if (!e.repeat) deps.answerPenalty();
  }
}

/** Клавиши серии ударов Кубка. */
function seriesKeyDown(e: KeyboardEvent, r: Run, deps: MatchKeyDeps): void {
  if (e.defaultPrevented) return;
  if (e.key === 'Escape') {
    if (r.overlay === 'none') {
      e.preventDefault();
      deps.act('esc');
    }
    return;
  }
  if (r.overlay !== 'none') return;
  const ev = keyEventOf({ code: e.code, key: e.key, repeat: e.repeat, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, caps: e.getModifierState('CapsLock') }, deps.now());
  if (!ev || ev.type !== 'key') return;
  e.preventDefault();
  deps.seriesPress(ev, !deps.soundOn.value);
}

/** Создаёт обработчик keydown экрана матча. */
export function createMatchKeyHandler(deps: MatchKeyDeps): (e: KeyboardEvent) => void {
  return (e: KeyboardEvent): void => {
    const r = deps.run.value;
    if (r && deps.seriesActive.value) return seriesKeyDown(e, r, deps);
    if (e.defaultPrevented || !r || deps.finished.value || deps.warmOpen.value || deps.learnActive.value) return;
    if (deps.flow.value !== null && r.overlay === 'none') {
      penaltyKey(e, deps.flow.value, deps);
      return;
    }
    if (e.key === 'Escape') {
      if (r.overlay === 'none') {
        e.preventDefault();
        deps.act('esc');
      }
      return;
    }
    if (r.overlay !== 'none') return;
    if (deps.phase.value === 'break') {
      if (e.key === 'Enter') {
        e.preventDefault();
        deps.secondHalf('keyboard', e.repeat);
      }
      return;
    }
    if (typeof HTMLButtonElement !== 'undefined' && e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
    if (!deps.started.value) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        deps.start();
      }
      return;
    }
    const ev = keyEventOf({ code: e.code, key: e.key, repeat: e.repeat, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, caps: e.getModifierState('CapsLock') }, deps.now());
    if (!ev) return;
    e.preventDefault();
    if (deps.shown.value.shout === 'goal') deps.shown.value = clearGoal(deps.shown.value);
    const before = r.state;
    const scoredLine = before.phase !== 'idle' ? before.typing?.text ?? null : null;
    const prevMe = before.phase !== 'idle' ? before.score.me : null;
    const out = feed(r, ev);
    const kicked = before.phase === 'warmup' && out.run.state.phase !== 'idle' && (out.run.state.phase !== 'warmup' || out.run.state.at !== before.at);
    deps.applyFeed(out, kicked, { goalText: scoredLine, prevScore: prevMe });
  };
}
