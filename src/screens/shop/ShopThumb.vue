<script setup lang="ts">
/**
 * Картинка вещи для карточки Лавки (Э2К.01): готовая вырезка из кадра вещи макета (`public/art/shop`, строит `tools/mock-collection/shop_cut.py`),
 * вещь стоит на своём месте во дворе. Бутсы — пара на тёмной подложке (макет: `.ce-cut.boots`).
 * Высота — единицы макета: 70 у плитки, 116 у «мечты» и окна покупки (`tall`).
 */
import { computed, ref, watch } from 'vue';
import { bannerText } from '../../app/home/scene';
import { isShopDecorId } from '../../app/shop/input';
import { artUrl, type ArtKey } from '../../art/assets';
import { decorSprite } from '../../components/home/crowdTint';
import { decorOf, lookKey, needsRepaint } from '../../engine/club/decor';
import type { ClubKit } from '../../engine/club/section';

const props = defineProps<{ id: string; height: number; tall?: boolean; off?: boolean; kit?: ClubKit | null | undefined; clubCity?: string | undefined; clubName?: string | undefined }>();
const ART: Record<string, ArtKey> = {
  'gate-sticker': 'shopGateSticker',
  'center-circle': 'shopCenterCircle',
  'seats-club': 'shopSeatsClub',
  'net-flags': 'shopNetFlags',
  graffiti: 'shopGraffiti',
  drum: 'shopDrum',
  banner: 'shopBanner',
  garland: 'shopGarland',
  'goal-anim': 'shopGoalAnim',
  'yard-whole': 'shopYardWhole',
  'boots-yard': 'shopBootsYard',
  'boots-box': 'shopBootsBox',
};
const boots = computed(() => props.id.startsWith('boots'));
const rawSrc = computed(() => (ART[props.id] ? artUrl(ART[props.id]!) : ''));
const look = computed(() => decorOf(props.kit));
const tag = computed(() => lookKey(look.value));
const repainted = ref<Record<string, string>>({});
watch(() => [props.id, rawSrc.value, tag.value] as const, ([id, s, k]) => {
  if (!s || !isShopDecorId(id) || !needsRepaint(look.value)) return;
  const key = `${k}|${s}`;
  if (repainted.value[key] !== undefined) return;
  const l = look.value;
  void decorSprite(s, l).then((url) => void (repainted.value = { ...repainted.value, [key]: url }));
}, { immediate: true });
const src = computed(() => {
  const s = rawSrc.value;
  if (!s || !isShopDecorId(props.id) || !needsRepaint(look.value)) return s;
  return repainted.value[`${tag.value}|${s}`] ?? s;
});
const bannerLabel = computed(() => (props.id === 'banner' ? bannerText(props.clubCity, props.clubName) : ''));
const bannerSize = computed(() => Math.max(9, Math.min(Math.round(props.height * 0.16), Math.round((props.height * 3.1) / Math.max(10, bannerLabel.value.length)))));
</script>

<template>
  <div
    class="cut"
    :class="{ off, boots, tall }"
    :style="{ height: `${height}px` }"
    aria-hidden="true"
  >
    <img
      v-if="src"
      :class="boots ? 'shoe' : 'pic'"
      :style="boots ? { height: `${height - 8}px` } : undefined"
      :src="src"
      alt=""
    >
    <span
      v-if="bannerLabel"
      class="banner-txt"
      :style="{ fontSize: `${bannerSize}px` }"
    >{{ bannerLabel }}</span>
  </div>
</template>

<style scoped>
/* числа — единицы макета Э2К (collection-e.css: .ce-cut) */
.cut { position: relative; border-radius: 8px; background-color: #11132e; overflow: hidden; }
.cut.tall { margin: 3px 0; }
.cut.off { filter: grayscale(0.6) brightness(0.8); }
.cut.boots { display: grid; place-items: center; background: radial-gradient(ellipse at 50% 45%, #23265d, #11122c 75%); }
.pic { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; }
.shoe { display: block; width: auto; }
.banner-txt { position: absolute; left: 9%; right: 4%; top: 27%; height: 39%; display: flex; align-items: center; justify-content: center; color: #e4e4da; font-weight: 800; line-height: 1; white-space: nowrap; overflow: hidden; text-shadow: 0 1px 2px rgb(0 0 0 / 0.5); transform: rotate(1.1deg); pointer-events: none; }
</style>
