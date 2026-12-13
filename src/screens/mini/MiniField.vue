<script setup lang="ts">
/**
 * Поле Мини-футбола сверху (кадры Э4.21–25, 42, 43): растр по ступени «Коробки» и вещи кольца, золото ворот, фишки с буквами, пунктир пасов, мяч, зона удара.
 * Фишки наших — цвет формы клуба, соперников — цвет команды урока (`rival`, 067-Р239). Состояние матча приходит снаружи; здесь только рисунок.
 */
import { computed } from 'vue';
import ClassicBallSvg from '../../components/kit/ClassicBallSvg.vue';
import { pieceRim } from '../../engine/club/paint';
import { RIVAL_TRIM } from '../../engine/club/rival';
import { ru } from '../../i18n/ru';
import { at, ballAt, PIECE_SCALE, SPOTS, VIEW, WING_SPOTS, ZONE } from './miniGeo';
import MiniTurf from './MiniTurf.vue';

const props = defineProps<{
  built: number;
  gold: boolean;
  team: readonly string[];
  holder: number;
  zone: boolean;
  /** Фланг: после паса крайнему показать выдвижение до удара или отбора (067-Р289). */
  prepared?: boolean;
  ours: string;
  /** Второй цвет формы клуба для канта фишки (Момент 6, 13.12). */
  trim?: string | undefined;
  ink: string;
  rival: string;
  /** Доля оставшегося времени удержания мяча у текущего игрока (0…1; Момент 25, 13.12). */
  holdLeft?: number | undefined;
  /** Поле целиком в блоке любого отношения сторон (превью на старте), иначе — с обрезкой краёв. */
  meet?: boolean;
}>();

const HOLD_R = 39;
const HOLD_C = 2 * Math.PI * HOLD_R;
const ourRim = computed(() => pieceRim(props.ours, props.trim));
const holdDashOffset = computed(() => (props.holdLeft === undefined ? 0 : HOLD_C * (1 - Math.max(0, Math.min(1, props.holdLeft)))));
const holdStroke = computed(() => (props.holdLeft !== undefined && props.holdLeft <= 0.35 ? '#ff6b6b' : '#6fd89c'));
const forwardIndex = computed(() => props.team.length - 1);

const spots = computed(() => SPOTS[props.team.length] ?? SPOTS[2]!);
const our = computed(() => (props.prepared ? (WING_SPOTS[props.team.length] ?? WING_SPOTS[2]!) : spots.value.our).map(at));
const foes = computed(() => spots.value.rv.map(at));
const carrier = computed(() => our.value[props.holder] ?? { x: 0, y: 0 });
const ball = computed(() => ballAt(carrier.value));
const pieceStyle = (p: { x: number; y: number }): { transform: string } => ({ transform: `translate(${p.x}px, ${p.y}px) scale(${PIECE_SCALE})` });
const ballStyle = computed(() => ({ transform: `translate(${ball.value.x}px, ${ball.value.y}px)` }));
</script>

<template>
  <svg
    class="fsvg"
    :viewBox="VIEW"
    :preserveAspectRatio="`xMidYMid ${meet ? 'meet' : 'slice'}`"
    aria-hidden="true"
  >
    <MiniTurf
      :built="built"
      :gold="gold"
    />
    <rect
      :x="ZONE.x"
      :y="ZONE.y"
      :width="ZONE.w"
      :height="ZONE.h"
      rx="12"
      fill="#6fd89c"
      :fill-opacity="zone ? 0.34 : 0.1"
      stroke="#6fd89c"
      :stroke-width="zone ? 6 : 4"
      :stroke-dasharray="zone ? undefined : '14 10'"
      :stroke-opacity="zone ? 0.95 : 0.65"
    />
    <text
      :x="ZONE.x + ZONE.w / 2"
      :y="ZONE.y - 16"
      text-anchor="middle"
      font-size="28"
      font-weight="800"
      fill="#ffffff"
      :opacity="zone ? 1 : 0.65"
    >{{ ru.base.keepy.zone }}</text>
    <template
      v-for="(p, i) in our"
      :key="`l${i}`"
    >
      <path
        v-if="i !== holder"
        :d="`M${carrier.x} ${carrier.y}L${p.x} ${p.y}`"
        stroke="#ffffff"
        stroke-width="5"
        stroke-dasharray="13 11"
        opacity=".85"
      />
    </template>
    <g
      v-for="(p, i) in foes"
      :key="`r${i}`"
      class="pc"
      :style="pieceStyle(p)"
    >
      <circle
        r="25"
        :fill="rival"
        :stroke="RIVAL_TRIM"
        stroke-width="5"
      />
      <path
        d="M-9 -23V23M9 -23V23"
        :stroke="RIVAL_TRIM"
        stroke-width="7"
      />
    </g>
    <g
      v-for="(p, i) in our"
      :key="`o${i}`"
      class="pc"
      :style="pieceStyle(p)"
    >
      <circle
        v-if="i === holder && holdLeft !== undefined"
        :r="HOLD_R"
        fill="none"
        :stroke="holdStroke"
        stroke-width="5"
        stroke-linecap="round"
        :stroke-dasharray="HOLD_C"
        :stroke-dashoffset="holdDashOffset"
        transform="rotate(-90)"
      />
      <circle
        r="34"
        fill="none"
        stroke="#ffffff"
        :stroke-width="i === holder ? 4 : 3"
        :stroke-dasharray="i === holder ? undefined : '6 5'"
      />
      <circle
        r="25"
        :fill="ours"
        :stroke="ourRim"
        stroke-width="3.5"
      />
      <text
        y="10"
        text-anchor="middle"
        font-size="28"
        font-weight="800"
        :fill="ink"
      >{{ team[i] ?? '' }}</text>
      <g
        v-if="i === forwardIndex"
        transform="translate(22 -22)"
      >
        <circle
          r="10"
          fill="#15181f"
          stroke="#ffffff"
          stroke-width="2"
        />
        <circle
          r="4.5"
          fill="none"
          stroke="#6fd89c"
          stroke-width="2"
        />
        <path
          d="M0 -7V7M-7 0H7"
          stroke="#6fd89c"
          stroke-width="1.8"
          stroke-linecap="round"
        />
      </g>
    </g>
    <g
      class="ball"
      :style="ballStyle"
    >
      <ClassicBallSvg
        :x="0"
        :y="0"
        :r="17"
      />
    </g>
  </svg>
</template>

<style scoped>
.fsvg { display: block; width: 100%; height: 100%; }
.pc { transition: transform 0.2s; }
.ball { transition: transform 0.18s ease-out; }
</style>
