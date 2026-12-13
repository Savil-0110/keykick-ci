<script setup lang="ts">
/**
 * Сцена матча (065 Т9, макет Б «Сцена», кадры Э1.01–Э1.05): фон-стадион, табло, две стороны, строка набора, статус, возглас,
 * мяч и клавиатура с руками. Только показ: всё приходит готовым из `viewOf` и `shownOf`, ничего не считает. Единицы — базовые px
 * сцены (на 1920 сцена шире: 1137,78; на 1024 — 1024), как в генераторе кадров `tools/mock-mk1/frames-b.mjs`.
 */
import { computed } from 'vue';
import { artUrl } from '../../art/assets';
import ShirtView from '../../components/club/ShirtView.vue';
import KeyboardHands from '../../components/keyboard/KeyboardHands.vue';
import type { ClubKit } from '../../engine/club/section';
import type { KitDeco } from '../../engine/club/paint';
import type { Layout } from '../../engine/typing/keymap';
import { goalLetters, type Shown } from '../../app/match/effects';
import { storyArtUrl } from '../../app/art/storyArt';
import type { StoryArtKey } from '../../app/art/storyArt';
import { cupResultKeeper } from '../../app/cup/resultScene';
import { ru } from '../../i18n/ru';
import KitSprite from '../fun/KitSprite.vue';
import { KEEPER_SPRITES } from '../keeper/keeperGeo';
import ConfettiLayer from './ConfettiLayer.vue';
import SeriesMarks from './SeriesMarks.vue';
import SeriesStatus from './SeriesStatus.vue';
import type { SeriesBoard } from './seriesView';
import type { MatchView } from './view';

const props = defineProps<{
  view: MatchView;
  kit: ClubKit;
  /** Отделка надетой формы (кант вехи, звёзды, блик; 072 Т2, 3.4): рисуется на нашей рубашке в карточке стороны и на табло. */
  deco?: KitDeco | undefined;
  rivalKit: ClubKit;
  us: { name: string; city?: string; backName: string; backNumber: number };
  rival: { name: string; city: string };
  /** Матч Кубка (068 Т6): эмблемы двух команд на табло и у сторон, короткое имя соперника на табло. */
  cup?: { ours: StoryArtKey; rival: StoryArtKey; rivalShort: string } | undefined;
  width: number;
  /** Раскладка клавиатуры; без неё (итог матча) клавиатуры и кнопки «Как держать руки?» нет. */
  layout?: Layout | undefined;
  shout: Shown['shout'];
  bump: Shown['bump'];
  /** Реальная забитая строка в честном регистре для веера букв-«снарядов» гола (072 Т39 Момент 4). */
  goalText?: string | null;
  /** Предыдущий счёт наших до гола — для кроссфейда цифры счёта на табло (Э1.М5). */
  prevScore?: number | null;
  /** Купленное в Лавке улучшение «анимация гола на табло» (072 Т39 Момент 4). */
  goalAnim?: boolean;
  lit?: readonly string[];
  /** Мяч у ворот (не в разминке без удара и не после гола). */
  ball?: boolean;
  /** Вступление (окно «Начать» поверх): строки набора, статуса и цели нет — как в кадре Э1.01 (065 Т9е). */
  intro?: boolean;
  /** Серия ударов Кубка (068 Т6-2, Э5.30–.33): отметки в табло, вратарь в воротах и статус серии вместо запаса ошибок. */
  series?: SeriesBoard | undefined;
  /** Финал Кубка (Э5.36): тот же стадион ночью. */
  night?: boolean;
  /** Победа (итог, Э1.22/.32): конфетти над сеткой и мяч в сетке; без движения — статичный вид кадра. */
  win?: boolean;
  /** Итог Кубка (Г11): вратарь в воротах — грустный, радующийся или стоящий с мячом по исходу. */
  cupResult?: 'win' | 'draw' | 'loss' | undefined;
  /** Итог со строкой тренера (068 Т8в-3, Э6.38–.42): карточка выше на столько px — фон поднят так же, мяч в сетке убран (макет: `ball: false`). */
  lift?: number;
  /** Без табло «Матч окончен · 3:1» — полоса «Итог дня» (Э6.36/.37). */
  noBoard?: boolean;
  /** Скрыть фоновую клавиатуру и чип справки под открытым окном «Как держать руки» (072 Т25, Ц2.5). */
  hideKeyboard?: boolean;
  /** Статичный кадр без моушна М5 (для стенда). */
  staticMotion?: boolean;
}>();
defineEmits<{ help: [] }>();

const t = ru.match;
const big = computed(() => props.width > 1100);
const shirtW = computed(() => (big.value ? 100 : 84));
// фон: линия ворот на 57,5 % высоты картинки стоит на 324 (макет, LINE_AT)
const BG_W = 1900;
const BG_H = Math.round(BG_W * (1536 / 2752));
const bg = computed(() => ({ left: `${Math.round((props.width - BG_W) / 2)}px`, top: `${Math.round(324 - 0.575 * BG_H) - (props.lift ?? 0)}px`, width: `${BG_W}px`, height: `${BG_H}px`, backgroundImage: `url('${artUrl(props.night === true ? 'matchBgFinal' : 'matchBgB')}')` }));
const sideW = computed(() => `calc(var(--stage-work-w, 100%) / 2 - 380px)`);
const cells = (text: string): { ch: string; sp: boolean }[] => [...text].map((ch) => ({ ch, sp: ch === ' ' }));
const shoutText = computed(() => (props.shout === null ? '' : props.shout === 'save' && props.series !== undefined ? t.shoutSeriesSave : t.shout[props.shout]));
const reserve = computed(() => t.status.reserve);
const finger = computed(() => (props.view.target === null ? '' : props.view.target.finger));
const resultKeeper = computed(() => cupResultKeeper(props.cupResult));
const warm = computed(() => props.view.phase === t.phase.warmup);
const flyLetters = computed(() => (props.shout === 'goal' && props.goalText ? goalLetters(props.goalText) : []));
</script>

<template>
  <div
    class="scene"
    :class="{ 'static-motion': staticMotion }"
  >
    <div
      class="bg"
      :style="bg"
    />
    <div class="shade" />
    <KitSprite
      v-if="resultKeeper"
      v-bind="resultKeeper"
      :color="rivalKit.body"
      :x="width / 2 + resultKeeper.dx"
    />
    <KitSprite
      v-else-if="series"
      v-bind="KEEPER_SPRITES[series.keeper.pose]"
      :color="rivalKit.body"
      :height="series.keeper.h"
      :x="width / 2 + series.keeper.dx"
      :bottom="series.keeper.bottom"
    />
    <KitSprite
      v-else-if="cup && !intro"
      v-bind="KEEPER_SPRITES.ready"
      :color="rivalKit.body"
      :height="134"
      :x="width / 2 - 110"
      :bottom="322"
    />
    <img
      v-if="cupResult === 'loss'"
      class="ball"
      :src="artUrl('ball')"
      alt=""
      :style="{ left: `${width / 2 + 49}px`, top: '290px', width: '34px', height: '34px' }"
    >
    <img
      v-if="ball"
      class="ball"
      :src="artUrl('ball')"
      alt=""
      style="left: 50%; margin-left: -14px; top: 286px; width: 28px; height: 28px"
    >

    <div
      v-if="!noBoard"
      class="board"
      :class="{ 'goal-anim': shout === 'goal' && goalAnim }"
    >
      <span class="cap l">{{ view.phase }}</span>
      <span class="team"><span class="mini"><img
        v-if="cup"
        class="em"
        :src="storyArtUrl(cup.ours)"
        alt=""
      ><ShirtView
        v-else
        :kit="kit"
        :deco="deco ?? {}"
      /></span>{{ us.name }}</span>
      <span class="score"><span
        v-if="bump === 'us' && prevScore !== null && prevScore !== undefined && !staticMotion"
        class="score-dig"
      ><span
        class="score-old"
        aria-hidden="true"
      >{{ prevScore }}</span><span class="bump score-new">{{ view.score.me }}</span></span><span
        v-else
        :class="{ bump: bump === 'us' }"
      >{{ view.score.me }}</span> : <span :class="{ 'opp-bump': bump === 'rival' }">{{ view.score.opp }}</span></span>
      <span class="team r">{{ cup ? cup.rivalShort : t.board.rivalShort }}<span class="mini"><img
        v-if="cup"
        class="em"
        :src="storyArtUrl(cup.rival)"
        alt=""
      ><ShirtView
        v-else
        :kit="rivalKit"
      /></span></span>
      <SeriesMarks
        v-if="series && cup"
        :rows="[{ em: cup.ours, list: series.us }, { em: cup.rival, list: series.them }]"
      />
      <span
        v-else
        class="cap r"
      >{{ view.detail }}</span>
    </div>

    <figure
      class="side"
      :style="{ left: 'var(--stage-inset, 0px)', width: sideW }"
    >
      <div class="look">
        <div :style="{ width: `${shirtW}px` }">
          <ShirtView
            crop
            :kit="kit"
            :deco="deco ?? {}"
            :back="{ name: us.backName, number: us.backNumber }"
          />
        </div>
        <div
          v-if="big"
          class="rest"
        >
          <div style="width: 50px">
            <ShirtView
              crop
              part="shorts"
              :kit="kit"
            />
          </div>
          <div style="width: 30px">
            <ShirtView
              crop
              part="socks"
              :kit="kit"
            />
          </div>
        </div>
      </div>
      <figcaption>
        <img
          v-if="cup"
          class="em side-em"
          :src="storyArtUrl(cup.ours)"
          alt=""
        ><br v-if="cup"><span class="role">{{ t.sides.us }}</span><br><b class="name">{{ us.name }}</b>
        <template v-if="us.city">
          <br><span class="city">{{ us.city }}</span>
        </template>
        <slot name="us" />
      </figcaption>
    </figure>
    <figure
      class="side"
      :style="{ right: 'var(--stage-inset, 0px)', width: sideW }"
    >
      <div class="look">
        <div :style="{ width: `${shirtW}px` }">
          <ShirtView
            crop
            :kit="rivalKit"
          />
        </div>
        <div
          v-if="big"
          class="rest"
        >
          <div style="width: 50px">
            <ShirtView
              crop
              part="shorts"
              :kit="rivalKit"
            />
          </div>
          <div style="width: 30px">
            <ShirtView
              crop
              part="socks"
              :kit="rivalKit"
            />
          </div>
        </div>
      </div>
      <figcaption>
        <img
          v-if="cup"
          class="em side-em"
          :src="storyArtUrl(cup.rival)"
          alt=""
        ><br v-if="cup"><span class="role">{{ t.sides.foe }}</span><br><b class="name">{{ rival.name }}</b>
        <template v-if="rival.city">
          <br><span class="city">{{ rival.city }}</span>
        </template>
      </figcaption>
    </figure>

    <div
      v-if="win"
      class="fx"
    >
      <img
        v-if="!lift"
        class="ball"
        :src="artUrl('ball')"
        alt=""
        style="left: 482px; top: 62px; width: 34px; height: 34px"
      >
      <ConfettiLayer />
    </div>
    <div
      v-if="shout"
      class="pitch"
      :class="shout"
    >
      <template v-if="shout === 'save' && series === undefined">
        <img
          class="glove"
          :src="artUrl('savedGlove')"
          alt=""
        >
        <img
          v-if="!staticMotion"
          class="ball save-ball"
          :src="artUrl('ball')"
          alt=""
          style="left: 446px; top: 56px; width: 28px; height: 28px"
        >
      </template>
      <template v-else-if="shout === 'warm'">
        <!-- разминка, как в кадре Э1.02: свечение у мяча, пунктир полёта от центра ворот, мяч в сетке (065-Р151) -->
        <div class="warm-glow" />
        <svg
          class="warm-path"
          width="740"
          height="160"
          aria-hidden="true"
        >
          <path d="M372 150 Q 430 40 488 70" />
        </svg>
        <img
          class="ball warm-ball"
          :src="artUrl('ball')"
          alt=""
          style="left: 474px; top: 56px; width: 30px; height: 30px"
        >
      </template>
      <template v-else-if="shout === 'goal'">
        <div
          class="goal-halo"
          aria-hidden="true"
        />
        <div
          v-if="!staticMotion"
          class="goal-flash"
          aria-hidden="true"
        />
        <div
          class="goal-ripple r1"
          aria-hidden="true"
        />
        <div
          class="goal-ripple r2"
          aria-hidden="true"
        />
        <svg
          class="goal-arc-svg"
          width="740"
          height="160"
          aria-hidden="true"
        >
          <path
            class="goal-arc"
            d="M372 136 Q 410 30 490 62"
          />
        </svg>
        <span
          v-for="(l, i) in flyLetters"
          :key="i"
          class="goal-fly"
          aria-hidden="true"
          :style="{
            left: `${l.x}px`,
            top: `${l.y}px`,
            fontSize: `${l.size}px`,
            '--op': String(l.opacity),
            '--rot': `${l.rot}deg`,
            '--i': String(l.stagger),
          }"
        >{{ l.ch }}</span>
        <span class="goal-ball-wrap">
          <img
            class="ball goal-ball"
            :src="artUrl('ball')"
            alt=""
          >
        </span>
      </template>
      <div
        class="shout"
        :class="{ 'goal-anim': shout === 'goal' && goalAnim }"
      >
        {{ shoutText }}
      </div>
    </div>

    <!-- без клавиатуры (лист пенальти, итог) строки набора и статуса нет: лист перекрывал их не целиком (Т11, Э1.19) -->
    <div
      v-if="view.typed && !intro && layout"
      class="plate"
    >
      <div
        class="row cur"
        :style="{ fontSize: series ? '56px' : '30px' }"
      >
        <span
          v-for="(c, i) in cells(view.typed.text)"
          :key="i"
          class="c"
          :class="{ sp: c.sp, done: i < view.typed.pos, cur: i === view.typed.pos }"
        >{{ c.sp ? '' : c.ch }}</span>
      </div>
      <div
        v-for="(row, k) in view.next.slice(0, 2)"
        :key="k"
        class="row next"
        style="font-size: 20px"
      >
        <img
          class="tag"
          :src="artUrl('ball')"
          alt=""
        >
        <span
          v-for="(c, i) in cells(row)"
          :key="i"
          class="c"
          :class="{ sp: c.sp }"
        >{{ c.sp ? '' : c.ch }}</span>
      </div>
    </div>

    <SeriesStatus
      v-if="series && view.typed && !intro && layout"
      :left="series.left"
      :centre="series.centre"
      :finger="finger"
    />
    <div
      v-else-if="view.typed && !intro && layout"
      class="status"
    >
      <span
        v-if="view.line"
        class="lines"
      >{{ t.status.line }} <b>{{ view.line.n }}</b> {{ t.status.of }} {{ view.line.of }}
        <span class="segs"><i
          v-for="i in view.line.of"
          :key="i"
          :class="{ on: i < view.line.n, now: i === view.line.n }"
        /></span></span>
      <span v-if="warm && !view.layoutHint">{{ t.status.warm }}</span>
      <span
        v-else-if="!warm"
        class="reserve"
      ><img
        v-for="(off, i) in view.balls"
        :key="i"
        class="b"
        :class="{ off }"
        :src="artUrl('ball')"
        alt=""
      ><span v-if="!view.layoutHint">{{ reserve }}</span></span>
      <span
        v-if="view.layoutHint"
        class="hint layout-hint"
        role="status"
      >{{ view.layoutHint }}</span>
      <span
        v-else-if="!warm && finger"
        class="hint"
      >{{ t.status.finger }} <b>{{ finger }}</b></span>
      <span v-else />
    </div>

    <div
      v-if="layout"
      v-show="!hideKeyboard"
      class="kbback"
    />
    <div
      v-if="layout"
      v-show="!hideKeyboard"
      class="kb"
    >
      <KeyboardHands
        typing
        :layout="layout"
        :target="intro ? null : (view.target?.code ?? null)"
        :target-shift="!intro && (view.target?.shift ?? false)"
        :thumb="view.target?.thumb ?? null"
        :lit="lit ?? []"
      />
    </div>
    <button
      v-if="layout && !intro"
      v-show="!hideKeyboard"
      type="button"
      class="chip-help"
      @click="$emit('help')"
    >
      {{ ru.match.helpChip }}
    </button>
  </div>
</template>

<style scoped src="./matchScene.css"></style>
