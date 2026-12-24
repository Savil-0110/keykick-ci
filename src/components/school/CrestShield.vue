<script setup lang="ts">
/**
 * Щит эмблемы «Школы» (067 Т14, Э3.09–14, Э3.20): герб клуба `iconCrest`, поделённый на 10 долей (сетка 2×5, как в макете `shield`).
 * Собранная доля — герб виден, пустая — крем с пунктиром; целый щит (10/10) — без сетки. Какая доля собрана — по виду тура, а не по счёту.
 * Щит всегда на светлой плашке: золото и синий на вещах не касаются (ТАБУ).
 */
import { computed, useId } from 'vue';
import { artUrl } from '../../art/assets';
import { ru } from '../../i18n/ru';

const props = withDefaults(defineProps<{ on: readonly boolean[]; height?: number; fresh?: number; animate?: boolean }>(), { height: 170, fresh: -1, animate: false });
const uid = `cs${useId()}`;
const VH = 118.5; // высота viewBox: герб 128×152 при ширине 100
const CH = VH / 5;
const cell = (i: number): { x: number; y: number } => ({ x: (i % 2) * 50, y: Math.floor(i / 2) * CH });
const full = computed(() => props.on.length >= 10 && props.on.every(Boolean));
const flyFresh = computed(() => props.animate && props.fresh >= 0 && props.on[props.fresh] === true);
const count = computed(() => props.on.filter(Boolean).length);
const w = computed(() => (props.height * 100) / VH);
const label = computed(() => ru.home.emblem.replace('{n}', String(count.value)));
</script>

<template>
  <span class="plate">
    <svg
      :width="w"
      :height="height"
      :viewBox="`0 0 100 ${VH}`"
      role="img"
      :aria-label="label"
    >
      <defs>
        <mask
          :id="`${uid}m`"
          mask-type="alpha"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="100"
          :height="VH"
        >
          <image
            :href="artUrl('iconCrest')"
            x="0"
            y="0"
            width="100"
            :height="VH"
            preserveAspectRatio="none"
          />
        </mask>
        <clipPath :id="`${uid}c`">
          <template
            v-for="(got, i) in on"
            :key="`c${i}`"
          >
            <rect
              v-if="got && (!flyFresh || i !== fresh)"
              :x="cell(i).x"
              :y="cell(i).y"
              width="50"
              :height="CH + 0.2"
            />
          </template>
        </clipPath>
        <clipPath
          v-if="flyFresh"
          :id="`${uid}f`"
        >
          <rect
            :x="cell(fresh).x"
            :y="cell(fresh).y"
            width="50"
            :height="CH + 0.2"
          />
        </clipPath>
      </defs>
      <g
        v-if="full"
        :class="{ 'm14-full': animate }"
      >
        <image
          :href="artUrl('iconCrest')"
          x="0"
          y="0"
          width="100"
          :height="VH"
          preserveAspectRatio="none"
        />
      </g>
      <g
        v-else
        class="body"
      >
        <g :mask="`url(#${uid}m)`">
          <template
            v-for="(got, i) in on"
            :key="`o${i}`"
          >
            <rect
              v-if="!got"
              class="off"
              :x="cell(i).x + 0.8"
              :y="cell(i).y + 0.8"
              width="48.4"
              :height="CH - 1.6"
            />
          </template>
          <image
            :href="artUrl('iconCrest')"
            x="0"
            y="0"
            width="100"
            :height="VH"
            preserveAspectRatio="none"
            :clip-path="`url(#${uid}c)`"
          />
          <g
            v-if="flyFresh"
            class="m14-piece"
          >
            <image
              :href="artUrl('iconCrest')"
              x="0"
              y="0"
              width="100"
              :height="VH"
              preserveAspectRatio="none"
              :clip-path="`url(#${uid}f)`"
            />
          </g>
        </g>
        <template
          v-for="(got, i) in on"
          :key="`l${i}`"
        >
          <rect
            v-if="got"
            :class="['line', { fresh: i === fresh, 'm14-burst': flyFresh && i === fresh }]"
            :x="cell(i).x"
            :y="cell(i).y"
            width="50"
            :height="CH"
          />
        </template>
      </g>
    </svg>
  </span>
</template>

<style scoped>
.plate { display: inline-block; padding: 6px; border-radius: 8px; background: var(--award-plate); line-height: 0; }
.body { filter: drop-shadow(0 0 0.8px #766e60); }
.off { fill: #f8f5ec; stroke: var(--paper-border); stroke-width: 1.3; stroke-dasharray: 3 2.5; }
.line { fill: none; stroke: #fff; stroke-width: 1.1; }
.line.fresh { stroke: #14683a; stroke-width: 2.2; }
/* М14 (1,4 с, ease-back): влёт новой доли щита и мягкий золотой всплеск по контуру; учёт --motion-k и reduced-motion */
.m14-piece {
  transform-box: fill-box;
  transform-origin: center;
  animation: m14-fly calc(1400ms * var(--motion-k, 1)) var(--motion-ease-back, cubic-bezier(0.34, 1.56, 0.64, 1)) both;
}
.line.m14-burst {
  animation: m14-burst calc(1400ms * var(--motion-k, 1)) ease-out both;
}
.m14-full {
  transform-box: fill-box;
  transform-origin: center;
  animation: m14-full calc(1400ms * var(--motion-k, 1)) var(--motion-ease-back, cubic-bezier(0.34, 1.56, 0.64, 1)) both;
}
@keyframes m14-fly {
  0% {
    opacity: 0;
    transform: translate(calc(24px * var(--motion-k, 1)), calc(-20px * var(--motion-k, 1))) scale(calc(1 + 0.42 * var(--motion-k, 1)));
  }
  58% {
    opacity: 1;
    transform: translate(0, 0) scale(calc(1 + 0.08 * var(--motion-k, 1)));
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) scale(1);
  }
}
@keyframes m14-burst {
  0%, 42% { stroke: #f4c24a; stroke-width: 2.2; filter: drop-shadow(0 0 0 rgb(244 194 74 / 0)); }
  66% { stroke: #f4c24a; stroke-width: 4; filter: drop-shadow(0 0 6px rgb(244 194 74 / 0.85)); }
  100% { stroke: #14683a; stroke-width: 2.2; filter: drop-shadow(0 0 0 rgb(244 194 74 / 0)); }
}
@keyframes m14-full {
  0% { transform: scale(calc(1 - 0.1 * var(--motion-k, 1))); filter: drop-shadow(0 0 0 rgb(244 194 74 / 0)); }
  55% { transform: scale(calc(1 + 0.06 * var(--motion-k, 1))); filter: drop-shadow(0 0 8px rgb(244 194 74 / 0.85)); }
  100% { transform: scale(1); filter: drop-shadow(0 0 0 rgb(244 194 74 / 0)); }
}
@media (prefers-reduced-motion: reduce) {
  .m14-piece, .line.m14-burst, .m14-full { animation: none; }
}
</style>
