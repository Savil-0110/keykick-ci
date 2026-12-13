<script setup lang="ts">
/**
 * Плитка награды в сетке 3×3 окна «Награды Двора» (кадры Э9.09–12): значок порога, картинка, название, «где», состояние.
 * `done` — получено (зелёная кромка), `focus` — ближайшая цель выбранной шкалы (белая рамка), `locked` — дальше. Цвета — как на принятом макете.
 */
import type { RewardTile } from '../../app/head/rewards';
import StarIcon from '../../components/kit/StarIcon.vue';
import StarText from '../../components/kit/StarText.vue';
import type { ClubKit } from '../../engine/club/section';
import RewardThumb from './RewardThumb.vue';

defineProps<{ tile: RewardTile; kit: ClubKit }>();
</script>

<template>
  <div
    class="tile"
    :class="tile.mode"
    :data-reward="`${tile.scale}-${tile.id}`"
  >
    <span
      class="badge"
      :class="tile.scale"
    >
      <StarIcon
        v-if="tile.scale === 'stars'"
        :size="14"
      />
      <svg
        v-else
        class="crowd"
        viewBox="0 0 16 16"
        aria-hidden="true"
      ><circle
        cx="5.5"
        cy="5.2"
        r="2.3"
        fill="currentColor"
      /><path
        d="M1.5 13c0-2.2 1.8-3.8 4-3.8s4 1.6 4 3.8"
        fill="currentColor"
      /><circle
        cx="11.2"
        cy="6"
        r="1.9"
        fill="currentColor"
      /><path
        d="M9.6 9.5c.5-.2 1-.3 1.6-.3 1.9 0 3.3 1.3 3.3 3.3v.5h-4.1"
        fill="currentColor"
      /></svg>{{ tile.badge }}
    </span>
    <div class="pic">
      <RewardThumb
        :thumb="tile.thumb"
        :kit="kit"
      />
    </div>
    <div class="name">
      {{ tile.name }}
    </div>
    <div class="where">
      <StarText
        :text="tile.where"
        :size="12"
      />
    </div>
    <div class="state">
      <StarText
        :text="tile.foot"
        :size="12"
      />
    </div>
  </div>
</template>

<style scoped>
.tile { position: relative; display: flex; flex-direction: column; gap: 1px; min-width: 0; padding: 5px 7px; border-radius: 11px; background: #1a1c45; border: 1.5px solid #2b2f72; box-sizing: border-box; }
.tile.done { border-color: #5fae7d; background: #1b2848; }
/* ближайшая цель — белая рамка (белое с синим допустимо, ТАБУ 071-Р91); золотой обводки у синей плашки нет */
.tile.focus { border-color: #fff; outline: 2.5px solid #fff; outline-offset: 1px; background: #282c6e; }
.tile.locked { opacity: 0.9; }
.badge { position: absolute; left: 10px; top: 10px; z-index: 2; display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px; background: rgb(14 16 44 / 0.88); color: var(--accent); font-size: 11px; font-weight: 800; line-height: 1.35; }
.badge.fans { background: rgb(16 74 96 / 0.94); color: #d8f5ff; border: 1px solid rgb(132 224 245 / 0.48); }
.crowd { width: 12px; height: 12px; flex: none; }
.pic { height: 52px; border-radius: 8px; overflow: hidden; background: radial-gradient(ellipse at 50% 45%, #252862, #11122c 76%); }
.tile.locked .pic { filter: grayscale(0.75) brightness(0.78); opacity: 0.88; }
.name { margin-top: 2px; font-size: 12.5px; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.where { font-size: 11px; color: #c8d0f2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.state { margin-top: auto; padding-top: 2px; font-size: 11px; font-weight: 800; color: #ced6f7; }
.tile.done .state { color: #8ef0ae; }
.tile.focus .state { color: var(--accent); }
</style>