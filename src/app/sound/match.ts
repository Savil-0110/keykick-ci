/**
 * Звуки событий матча (071 Т13, ТЗ-11.24): клавиша и ошибка — синтезом, остальное — локальными файлами.
 * У каждого файла есть запасной синтез на случай сбоя загрузки. Проигрывание идёт через общие настройки `app/sound/play`.
 */
import type { Effect, SoundName } from '../../engine/match';
import { notifyStandsSurge, notifyStandsTyping } from './music';
import { playFile, playSynth } from './play';
import type { SynthName } from './synth';

export const MATCH_SFX: Readonly<Partial<Record<SoundName, string>>> = {
  goal: 'goal.mp3',
  concede: 'groan.mp3',
  save: 'kick.mp3',
  whistle: 'whistle-end.mp3',
};

const FALLBACK: Readonly<Record<SoundName, SynthName>> = {
  key: 'key',
  miss: 'boom',
  goal: 'fanfare',
  concede: 'boom',
  save: 'click',
  whistle: 'fanfare',
};

export type MatchCue = { synth: SynthName } | { file: string; fallback: SynthName };

/** Эффекты движка → команды проигрывателю; не-звуковые эффекты пропускаются. */
export function matchCues(effects: readonly Effect[]): MatchCue[] {
  const out: MatchCue[] = [];
  for (const e of effects) {
    if (e.kind !== 'sound') continue;
    const file = MATCH_SFX[e.sound];
    out.push(file === undefined ? { synth: FALLBACK[e.sound] } : { file, fallback: FALLBACK[e.sound] });
  }
  return out;
}

const SURGE_SOUNDS = new Set<SoundName>(['goal', 'save', 'whistle']);
const TYPING_SOUNDS = new Set<SoundName>(['key', 'miss']);
const SURGE_FILES = new Set<string>(['goal.mp3', 'kick.mp3', 'keeper-save.mp3', 'whistle-start.mp3', 'whistle-end.mp3']);

/** Сыграть все звуки шага движка в их порядке и передать сигналы auto-ducking фону трибун. */
export function playMatchEffects(effects: readonly Effect[]): void {
  for (const e of effects) {
    if (e.kind !== 'sound') continue;
    if (SURGE_SOUNDS.has(e.sound)) notifyStandsSurge();
    else if (TYPING_SOUNDS.has(e.sound)) notifyStandsTyping();
  }
  for (const cue of matchCues(effects)) {
    if ('synth' in cue) playSynth(cue.synth);
    else playFile(cue.file, cue.fallback);
  }
}

const FILE_FALLBACK = new Map<string, SynthName>();
for (const name of Object.keys(MATCH_SFX) as SoundName[]) {
  const file = MATCH_SFX[name];
  if (file !== undefined) FILE_FALLBACK.set(file, FALLBACK[name]);
}

/** Звуки серии пенальти приходят списком файлов из `seriesPress`; запасной синтез тот же, что у событий матча. */
export function playMatchFiles(files: readonly string[]): void {
  for (const file of files) {
    if (SURGE_FILES.has(file)) notifyStandsSurge();
    playFile(file, FILE_FALLBACK.get(file) ?? 'boom');
  }
}
