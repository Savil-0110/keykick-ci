/**
 * Двухрежимное меню звука (073 Т6, Момент 9): бегунки режима «Уровни» (`SoundLevels.vue`) и их шаг 5 %
 * для всех 6 каналов в связке с `setChannelLevel` / `toggleChannel` / `shownLevel`.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { setChannelLevel, shownLevel, soundFrom, toggleChannel } from '../../src/engine/sound/settings';

describe('sound: двухрежимное меню и бегунки «Уровни» (073 Т6, Момент 9)', () => {
  it('К13 073 Т6 (Момент 9): бегунок 0–100 % с шагом 5 % меняет громкость каждого из 6 каналов, 0 % выключает с памятью уровня', () => {
    // Ловит: расхождение шага бегунков в SoundLevels.vue с setChannelLevel/shownLevel для любого из 6 каналов.
    const levelsCode = readFileSync(new URL('../../src/components/sound/SoundLevels.vue', import.meta.url), 'utf8');
    expect(levelsCode).toContain('min="0"');
    expect(levelsCode).toContain('max="100"');
    expect(levelsCode).toContain('step="5"');

    const controls = ['on', 'sfx', 'stands', 'music', 'keyClick', 'voice'] as const;
    let s = soundFrom({ on: true, keyClick: true, vol: 0.8, levels: { sfx: 0.7, stands: 0.6, music: 0.5, keyClick: 0.4, voice: 0.9 } });
    for (const key of controls) {
      const patch = setChannelLevel(s, key, 0.35);
      s = soundFrom({ ...s, ...patch, levels: { ...s.levels, ...patch.levels } });
      expect(Math.round(shownLevel(s, key) * 100), `${key} = 35%`).toBe(35);

      const zeroPatch = setChannelLevel(s, key, 0);
      s = soundFrom({ ...s, ...zeroPatch, levels: { ...s.levels, ...zeroPatch.levels } });
      expect(Math.round(shownLevel(s, key) * 100), `${key} = 0%`).toBe(0);

      const backPatch = toggleChannel(s, key);
      s = soundFrom({ ...s, ...backPatch, levels: { ...s.levels, ...backPatch.levels } });
      expect(Math.round(shownLevel(s, key) * 100), `${key} restored 35%`).toBe(35);
    }
  });
});
