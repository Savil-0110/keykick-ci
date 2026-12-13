<script setup lang="ts">
/**
 * Картинка награды в окне «Награды Двора» (072 Т53): форма клуба (кант, блик, знак вехи — те же, что в Раздевалке), объёмная звезда или картинка из арта.
 * Форма красится движком под цвета клуба игрока: ТАБУ 071-Р91 уже внутри палитр, сюда золото не добавляется.
 */
import { computed } from 'vue';
import { lookOf } from '../../app/album/locker';
import type { Thumb } from '../../app/head/rewards';
import { artUrl } from '../../art/assets';
import ShirtView from '../../components/club/ShirtView.vue';
import StarIcon from '../../components/kit/StarIcon.vue';
import { milestoneDeco } from '../../engine/album/locker';
import type { ClubKit } from '../../engine/club/section';

const props = defineProps<{ thumb: Thumb; kit: ClubKit; big?: boolean }>();
const look = computed(() => (props.thumb.kind === 'shirt' ? lookOf(props.thumb.prize, props.kit) : null));
const deco = computed(() => (props.thumb.kind === 'shirt' && look.value ? { ...milestoneDeco(props.thumb.stars), ...look.value.deco } : {}));
</script>

<template>
  <span
    class="thumb"
    :class="[thumb.kind, { big }]"
  >
    <ShirtView
      v-if="thumb.kind === 'shirt' && look"
      :kit="look.kit"
      :deco="deco"
      crop
    />
    <StarIcon
      v-else-if="thumb.kind === 'star'"
      :kind="thumb.star"
      :size="big ? 92 : 46"
      :mark="false"
    />
    <img
      v-else-if="thumb.kind === 'art'"
      :src="artUrl(thumb.art)"
      alt=""
    >
  </span>
</template>

<style scoped>
.thumb { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; min-height: 0; }
.thumb.shirt { padding: 4px 0; box-sizing: border-box; }
.thumb :deep(.shirt) { width: auto; height: 100%; max-width: 100%; }
.thumb.art img { width: 100%; height: 100%; object-fit: cover; }
</style>