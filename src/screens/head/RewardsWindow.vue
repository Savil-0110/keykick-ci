<script setup lang="ts">
/**
 * Окно «Награды Двора» поверх любого экрана меню (072 Т53, лист П18, кадры Э9.09–12; 068-Р107): вход — ★ и болельщики строки экрана (`?win=stars|fans`).
 * Слева витрина «Следующая награда» выбранной шкалы, справа сетка 3×3: 7 вех звёзд и 2 вехи болельщиков; при золотом Кубке сверху полоса «стадион достроен».
 * Ничего не считает: вехи — `engine/home/milestones`, подписи и состояния плиток — `app/head/rewards`. Esc и «Закрыть» — закрыть, вкладки — переключить шкалу.
 */
import { computed, inject } from 'vue';
import { rewardsOf, type RewardTab } from '../../app/head/rewards';
import { useHead } from '../../app/head/useHead';
import { fill } from '../../app/home/texts';
import { useHomeInput } from '../../app/home/useHomeInput';
import { artUrl } from '../../art/assets';
import KeyButton from '../../components/kit/KeyButton.vue';
import KitChip from '../../components/kit/KitChip.vue';
import StarText from '../../components/kit/StarText.vue';
import KitModal from '../../components/panel/KitModal.vue';
import { clubDef, type Club } from '../../engine/club/section';
import type { HomeInput } from '../../engine/home';
import { milestonesView } from '../../engine/home/milestones';
import { ru } from '../../i18n/ru';
import RewardThumb from './RewardThumb.vue';
import RewardTile from './RewardTile.vue';

const props = defineProps<{ tab: RewardTab }>();
defineEmits<{ close: []; tab: [name: RewardTab] }>();
const t = ru.rewards;
const stand = inject<(() => { over?: Partial<HomeInput> } | null) | null>('kk-home-stand', null)?.() ?? null;
const { input, data } = useHomeInput(stand?.over);
const head = useHead(input);
const kit = computed(() => data<Club>(clubDef.name, clubDef.empty()).kit);
const vm = computed(() => {
  if (!input.value || !head.value) return null;
  const ms = milestonesView({ stars: head.value.view.stars.n, fans: head.value.fans, cupWon: input.value.end });
  return rewardsOf(ms, props.tab, head.value.club);
});
const title = computed(() => fill(t.title, { club: head.value?.club ?? '' }));
const lead = computed(() => fill(t.sub, { n: vm.value?.allStars ?? 0 }));
</script>

<template>
  <KitModal
    v-if="vm"
    :title="title"
    :lead="lead"
    :width="960"
    :top="54"
    left
    @close="$emit('close')"
  >
    <template #head>
      <div
        class="tabs"
        role="group"
        :aria-label="t.tabs.label"
      >
        <KitChip
          :on="tab === 'stars'"
          @click="$emit('tab', 'stars')"
        >
          {{ t.tabs.stars }}
        </KitChip>
        <KitChip
          :on="tab === 'fans'"
          @click="$emit('tab', 'fans')"
        >
          {{ t.tabs.fans }}
        </KitChip>
      </div>
      <KeyButton
        quiet
        :sub="ru.kit.esc"
        @click="$emit('close')"
      >
        {{ ru.kit.close }}
      </KeyButton>
    </template>
    <div
      v-if="vm.cup"
      class="cup"
    >
      <img
        :src="artUrl('albumCupYardGold')"
        alt=""
      >
      <b>{{ t.cup.title }}</b>
      <span>{{ t.cup.sub }}</span>
    </div>
    <div
      class="layout"
      :class="{ cupped: vm.cup }"
    >
      <div class="showcase">
        <div class="lab">
          {{ vm.showcase.lab }}
        </div>
        <div class="showcase-pic">
          <RewardThumb
            :thumb="vm.showcase.thumb"
            :kit="kit"
            big
          />
        </div>
        <div class="stitle">
          {{ vm.showcase.title }}
        </div>
        <div class="ssub">
          <StarText
            :text="vm.showcase.sub"
            :size="12"
          />
        </div>
        <div class="track">
          <i
            :class="vm.showcase.scale"
            :style="{ width: `${vm.showcase.pct}%` }"
          />
        </div>
        <div class="snum">
          <StarText
            :text="vm.showcase.num"
            :size="15"
          />
        </div>
        <div class="sleft">
          <StarText
            :text="vm.showcase.left"
            :size="13"
          />
        </div>
        <div class="note">
          {{ vm.showcase.note }}
        </div>
      </div>
      <div class="grid">
        <RewardTile
          v-for="x in vm.tiles"
          :key="`${x.scale}:${x.id}`"
          :tile="x"
          :kit="kit"
        />
      </div>
    </div>
  </KitModal>
</template>

<style scoped>
.tabs { display: flex; gap: 8px; margin-right: 10px; }
.cup { display: flex; align-items: center; gap: 10px; width: 100%; padding: 5px 14px; border-radius: 11px; box-sizing: border-box; background: linear-gradient(90deg, rgb(24 96 54 / 0.96), rgb(36 122 70 / 0.94)); border: 1.5px solid #8ef0ae; font-size: 15px; color: #fff; }
.cup img { width: 25px; height: 25px; object-fit: contain; }
.cup span { margin-left: auto; font-size: 12px; font-weight: 700; color: #d6fbe2; }
.layout { display: flex; gap: 12px; align-items: stretch; width: 100%; }
.showcase { flex: 0 0 264px; display: flex; flex-direction: column; gap: 4px; padding: 9px 12px; border-radius: 14px; box-sizing: border-box; background: rgb(28 30 76 / 0.96); border: 1.5px solid rgb(164 174 238 / 0.34); text-align: left; }
.lab { font-size: 11px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #9fe3b8; }
.showcase-pic { height: 116px; margin: 2px 0; border-radius: 11px; overflow: hidden; background: radial-gradient(ellipse at 50% 45%, #262a68, #11132e 78%); border: 1px solid rgb(164 174 238 / 0.22); }
.cupped .showcase-pic { height: 96px; }
.stitle { font-size: 17px; font-weight: 800; color: #fff; line-height: 1.15; }
.ssub { font-size: 12px; color: #c8d0f2; line-height: 1.25; }
.track { height: 8px; margin: 3px 0 2px; border-radius: 999px; overflow: hidden; background: rgb(14 15 42 / 0.88); border: 1px solid rgb(164 174 238 / 0.34); }
.track i { display: block; height: 100%; }
.track i.stars { background: linear-gradient(90deg, #df9c24, #ffd96a); }
.track i.fans { background: linear-gradient(90deg, #27b45f, #74e89b); }
.snum { font-size: 13.5px; font-weight: 800; color: var(--accent); }
.sleft { font-size: 11.5px; font-weight: 700; color: #9fe3b8; }
.note { margin-top: auto; padding: 6px 9px; border-radius: 9px; background: rgb(18 20 54 / 0.88); border: 1px solid rgb(164 174 238 / 0.24); font-size: 11.5px; color: #d6dcf8; line-height: 1.3; }
.grid { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(3, 1fr); gap: 6px; }
.cupped .grid :deep(.pic) { height: 42px; }
</style>