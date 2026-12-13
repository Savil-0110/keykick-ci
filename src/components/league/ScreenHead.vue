<script setup lang="ts">
/**
 * Строка экрана под шапкой (ЭБ.09, ЭБ.10) — `screenHead` из kit.mjs: «название · город», ★, болельщики, монеты с копилкой, ярлыки.
 * Числа, мечта, имя клуба и город считает `useHead` (071 Т1) — экран передаёт только вход правил, название, вариант подписи и свои ярлыки.
 * Монеты — вход в Лавку на любом экране, кроме самой Лавки (`:coins-link="false"`); ярлык «Лист лиги» (`league`) открывает окно поверх экрана.
 * Копилка — подсказкой по наведению. ★ и болельщики открывают окно «Награды Двора» (072 Т53).
 */
import { useRoute, useRouter } from 'vue-router';
import { useHead, type ClubFacts } from '../../app/head/useHead';
import { numNb } from '../../app/head/rewards';
import { useHeadWin, type HeadWindow } from '../../app/head/windows';
import { shopAddress } from '../../app/shop/input';
import type { HomeInput } from '../../engine/home';
import { plural } from '../../i18n/plural';
import { ru } from '../../i18n/ru';
import KitChip from '../kit/KitChip.vue';
import StarIcon from '../kit/StarIcon.vue';
import CoinIcon from '../kit/CoinIcon.vue';

const props = withDefaults(
  defineProps<{
    /** Вход правил экрана; `null` — ещё не собран (строки нет). */
    input: HomeInput | null;
    /** Название слева; нет — «имя клуба» (Дом). */
    title?: string | undefined;
    /** Подпись после точки: город (по умолчанию) или имя клуба в кавычках — вариант по О8, разница одним параметром. */
    sub?: 'city' | 'club';
    /** Клуб витрины вместо клуба игрока (подложка первого запуска). */
    club?: ClubFacts | undefined;
    /** Ярлык «Лист лиги» первым — открывает окно `?win=sheet` поверх текущего экрана. */
    league?: boolean;
    /** Свои ярлыки экрана (`chip` — какой нажат). */
    chips?: string[];
    /** Монеты — вход в Лавку. */
    coinsLink?: boolean;
  }>(),
  { title: undefined, sub: 'city', club: undefined, league: false, chips: () => [], coinsLink: true },
);
defineEmits<{ chip: [name: string] }>();
const route = useRoute();
const router = useRouter();
const head = useHead(() => props.input, () => props.club);
const { win, open, swap } = useHeadWin();
const NB = String.fromCharCode(160);
const fansLine = (n: number): string => `${numNb(n)}${NB}${plural(n, ru.home.fansWord)}`;
/** ★ и болельщики открывают окно «Награды Двора» на своей шкале; если оно уже открыто — переключают шкалу, не копя историю. */
const rewards = (name: HeadWindow): void => (win.value === 'stars' || win.value === 'fans' ? swap(name) : open(name));
const toShop = (): void => void router.push(shopAddress(route.fullPath));
</script>

<template>
  <div
    v-if="head"
    class="kb-head"
  >
    <h1>{{ title ?? `«${head.club}»` }} <span>· {{ sub === 'club' ? `«${head.club}»` : head.city }}</span></h1>
    <div class="kb-stats">
      <b
        class="st link"
        :class="{ over: win === 'stars' }"
        role="button"
        tabindex="0"
        :title="ru.rewards.tabs.stars"
        @click="rewards('stars')"
        @keydown.enter.stop.prevent="rewards('stars')"
      ><StarIcon :size="18" />{{ head.stars }}</b>
      <b
        class="fa link"
        :class="{ over: win === 'fans' }"
        role="button"
        tabindex="0"
        :title="ru.rewards.tabs.fans"
        @click="rewards('fans')"
        @keydown.enter.stop.prevent="rewards('fans')"
      ><span :title="ru.home.fansTitle"><svg
        class="fan-ic"
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
      ><circle
        cx="5"
        cy="4.5"
        r="2.6"
      /><circle
        cx="11.5"
        cy="5.5"
        r="2.2"
      /><path d="M0.5 15c0-3.3 2-5.6 4.5-5.6S9.5 11.7 9.5 15z" /><path d="M8.8 10.3c.8-.8 1.7-1.2 2.7-1.2 2.2 0 4 2 4 5H10.3c-.2-1.5-.7-2.8-1.5-3.8z" /></svg>{{ fansLine(head.fans) }}</span></b>
      <b
        class="co shop"
        :class="{ link: coinsLink }"
        :title="head.dream.text"
        :role="coinsLink ? 'button' : undefined"
        :tabindex="coinsLink ? 0 : undefined"
        @click="coinsLink && toShop()"
        @keydown.enter.stop.prevent="coinsLink && toShop()"
      ><CoinIcon :size="16" />{{ head.coins }}<i class="bar"><u :style="{ width: `${head.dream.pct}%` }" /></i><i
        v-if="head.dream.canBuy"
        class="co-dot"
        aria-hidden="true"
      /></b>
      <KitChip
        v-if="league"
        :class="{ over: win === 'sheet' }"
        :on="win === 'sheet'"
        @click="open('sheet')"
      >
        {{ ru.home.leagueSheet }}
      </KitChip>
      <KitChip
        v-for="c in chips"
        :key="c"
        @click="$emit('chip', c)"
      >
        {{ c }}
      </KitChip>
    </div>
  </div>
</template>

<style scoped>
/* монеты — вход в Лавку (049, 068-Р108): рука на числе; точка-индикатор — фирменный зелёный (ТАБУ) */
.co.link, .st.link, .fa.link { cursor: pointer; }
.co { position: relative; }
.co-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-left: 5px;
  border-radius: 50%;
  background: #6fe09b;
  box-shadow: 0 0 0 1.5px #102a1d;
  vertical-align: 1px;
}
/* значок болельщиков — как FAN_ICON в kit.mjs: рядом с числом, не отдельным блоком */
.fan-ic {
  vertical-align: -2px;
  margin-right: 4px;
}
/* ярлык открытого окна — над затемнением, золотой (Э2.30) */
.over {
  position: relative;
  z-index: 11;
}
</style>
