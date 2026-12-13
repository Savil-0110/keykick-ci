<script setup lang="ts">
/**
 * Арена «Tab по защитникам» (Э8.07–09; Момент 18, 13.12): шесть фишек с номерами по замкнутому овалу
 * с пунктирной дорожкой кольца передач (сразу видны короткое плечо и переход через границу); фокус — белое кольцо;
 * щелчок мышью — промах (клавиши — окно).
 */
import { computed } from 'vue';
import { artUrl } from '../../../art/assets';
import type { TabState } from '../../../engine/learn/games/tab';
import type { Miss } from '../../../app/learn/view';
import Piece from './Piece.vue';

const props = defineProps<{ s: TabState; miss: Miss | null; body: string; trim?: string | undefined }>();
const emit = defineEmits<{ click: [] }>();
const CX = 281;
const CY = 160;
const RX = 188;
const RY = 98;
const pts = computed(() => {
  const n = props.s.numbers.length || 1;
  return props.s.numbers.map((num, i) => {
    const a = -Math.PI * (5 / 6) + (i * 2 * Math.PI) / n;
    return { n: num, x: Math.round(CX + RX * Math.cos(a)), y: Math.round(CY + RY * Math.sin(a)) };
  });
});
const K = 562 / 1160;
</script>

<template>
  <svg
    class="art"
    viewBox="0 0 562 320"
    aria-hidden="true"
    @click="(e) => e.detail <= 1 && emit('click')"
  >
    <image
      :href="artUrl('baseFieldGoals')"
      :x="-380 * K"
      :y="-215 * K"
      :width="1920 * K"
      :height="1072 * K"
    />
    <ellipse
      :cx="CX"
      :cy="CY"
      :rx="RX"
      :ry="RY"
      fill="none"
      stroke="#ffffff"
      stroke-opacity=".55"
      stroke-width="3"
      stroke-dasharray="10 8"
    />
    <g
      v-for="(p, i) in pts"
      :key="i"
    >
      <circle
        v-if="i === s.focus && miss"
        :cx="p.x"
        :cy="p.y"
        r="34"
        fill="#e5484d"
        fill-opacity=".45"
        stroke="#ff4d4f"
        stroke-width="3"
      />
      <Piece
        :x="p.x"
        :y="p.y"
        :s="0.86"
        :label="p.n"
        :body="body"
        :trim="trim"
        :ring="i === s.focus ? 'solid' : ''"
      />
    </g>
  </svg>
</template>

<style scoped>
.art { display: block; width: 100%; height: 100%; }
</style>
