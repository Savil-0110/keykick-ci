<script setup lang="ts">
/**
 * Меню звука у кнопки шапки (071-Р16, Момент 14): общий и раздельные каналы с компактным ползунком 0–100 %
 * в одну строку и запоминанием прошлого уровня при выключении тумблера.
 */
import KitToggle from '../kit/KitToggle.vue';
import { setChannelLevel, shownLevel, toggleChannel, type SoundControl } from '../../engine/sound/settings';
import { ru } from '../../i18n/ru';
import { setSound, soundSettings } from './sound';

const master = { key: 'on', label: ru.sound.all } as const;

const channels = [
  { key: 'sfx', label: ru.sound.sfx },
  { key: 'stands', label: ru.sound.stands },
  { key: 'music', label: ru.sound.music },
  { key: 'keyClick', label: ru.sound.keyClick },
  { key: 'voice', label: ru.sound.voice },
] as const;

function percentOf(key: SoundControl): number {
  return Math.round(shownLevel(soundSettings.value, key) * 100);
}
function percentText(key: SoundControl): string {
  return ru.sound.percent.replace('{n}', String(percentOf(key)));
}
function toggle(key: SoundControl): void {
  setSound(toggleChannel(soundSettings.value, key));
}
function onSlide(key: SoundControl, e: Event): void {
  const input = e.currentTarget as HTMLInputElement;
  setSound(setChannelLevel(soundSettings.value, key, Number(input.value) / 100));
}
</script>

<template>
  <section
    class="sound-menu"
    :aria-label="ru.sound.title"
  >
    <strong>{{ ru.sound.title }}</strong>
    <div class="row master">
      <KitToggle
        :on="soundSettings.on"
        @toggle="toggle(master.key)"
      >
        {{ master.label }}
      </KitToggle>
      <input
        type="range"
        min="0"
        max="100"
        step="5"
        :value="percentOf(master.key)"
        :aria-label="ru.sound.volume"
        :aria-valuetext="percentText(master.key)"
        @input="onSlide(master.key, $event)"
      >
      <output>{{ percentText(master.key) }}</output>
    </div>
    <div
      v-for="row in channels"
      :key="row.key"
      class="row"
      :class="{ muted: !soundSettings.on }"
    >
      <KitToggle
        :on="soundSettings[row.key]"
        @toggle="toggle(row.key)"
      >
        {{ row.label }}
      </KitToggle>
      <input
        type="range"
        min="0"
        max="100"
        step="5"
        :value="percentOf(row.key)"
        :aria-label="row.label"
        :aria-valuetext="percentText(row.key)"
        @input="onSlide(row.key, $event)"
      >
      <output>{{ percentText(row.key) }}</output>
    </div>
  </section>
</template>

<style scoped>
.sound-menu {
  position: absolute;
  z-index: 40;
  top: 36px;
  right: 0;
  width: 292px;
  box-sizing: border-box;
  padding: 12px;
  display: grid;
  gap: 10px;
  border-radius: 10px;
  background: rgb(21 20 58 / 0.97);
  border: 1.5px solid var(--border);
  box-shadow: 0 6px 16px rgb(0 0 0 / 0.45);
  color: var(--text);
  font-size: 13px;
  white-space: nowrap;
}
.sound-menu strong {
  font-size: 15px;
}
.row {
  display: grid;
  grid-template-columns: minmax(136px, 1fr) 74px 36px;
  align-items: center;
  gap: 7px;
}
.row.master {
  padding-bottom: 9px;
  border-bottom: 1px solid var(--border);
  font-weight: 700;
}
.row.muted {
  opacity: 0.55;
}
.row :deep(.toggle) {
  min-width: 0;
  gap: 6px;
}
input {
  min-width: 0;
  width: 100%;
  accent-color: var(--accent);
  cursor: pointer;
}
input:focus-visible {
  outline: 3px solid var(--text);
  outline-offset: 2px;
}
output {
  min-width: 36px;
  text-align: right;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
</style>
