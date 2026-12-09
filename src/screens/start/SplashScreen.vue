<script setup lang="ts">
/**
 * Титульная заставка входа v2 на `#/` (072 Т36, Моменты 12, 15, 17; принятый макет П17 `Э9.01–04`).
 * - Есть здоровый игрок (`resolveLastPlayer(device)` / `lastPid`): карточка игрока с надетой формой `wornLook` в `<ShirtView>`,
 *   главная кнопка «Играть! · Enter» → `session.choose(pid)` (обновляет `lastPid`) → `#/home`, встроенный переключатель игроков.
 * - Чистое устройство (нет игроков): приветственная карточка первого входа с кнопкой создания клуба → `#/start?step=club`.
 * - Кнопка «Что нового» и чип версии `v2.0 · Двор` открывают единое окно `WhatsNewModal` (`Э9.03`).
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { hasV1Keys } from '../../app/players/v1';
import { useSession } from '../../app/save/session';
import { browserLocal, createKeyValue } from '../../app/save/storage';
import { openWhatsNew, whatsNewOpen } from '../../app/versions/whatsNew';
import type { BackgroundScene } from '../../app/sound/music';
import { artUrl } from '../../art/assets';
import ShirtView from '../../components/club/ShirtView.vue';
import KeyButton from '../../components/kit/KeyButton.vue';
import KitModal from '../../components/panel/KitModal.vue';
import { ENTER_DELAY, enterAllowed } from '../../components/panel/focusCycle';
import { useLayerKeys } from '../../components/panel/useLayerKeys';
import SoundButton from '../../components/shell/SoundButton.vue';
import { oldVersionUrl } from '../../components/shell/footer';
import { useBackgroundSound } from '../../components/shell/sound';
import { MAX_PLAYERS } from '../../engine/players/entry';
import { APP_VERSION } from '../../engine/save/envelope';
import { shortVersionOf } from '../../engine/versions/news';
import { ru } from '../../i18n/ru';
import { buildSplashCards, pickSplashPlayer } from './splashModel';

const session = useSession();
const router = useRouter();
useBackgroundSound(computed<BackgroundScene>(() => 'menu'));

const version = shortVersionOf(APP_VERSION);
const fromV1 = hasV1Keys(createKeyValue(browserLocal()));
const selectedPid = ref<string | undefined>(undefined);
const pickerOpen = ref(false);
const busy = ref(false);
const openedAt = globalThis.performance.now();

const snapshot = computed(() => {
  // Реактивная зависимость от устройства и игрока сеанса: после удаления/добавления карточка обновится сама.
  void session.device.value;
  void session.player.value;
  return session.transfer.here();
});

const cards = computed(() => buildSplashCards(snapshot.value.device, snapshot.value.players));
const active = computed(() => pickSplashPlayer(snapshot.value.device, cards.value, selectedPid.value));
const canAdd = computed(() => cards.value.length < MAX_PLAYERS);
const oldUrl = computed(() => oldVersionUrl(import.meta.env.BASE_URL, active.value?.name || undefined));
const blurred = computed(() => whatsNewOpen.value || pickerOpen.value);

async function play(): Promise<void> {
  const target = active.value;
  if (busy.value || target === null) return;
  busy.value = true;
  try {
    await session.choose(target.pid);
    await router.push('/home');
  } finally {
    busy.value = false;
  }
}

function startNew(): void {
  if (busy.value) return;
  pickerOpen.value = false;
  void router.push({ path: '/start', query: { step: 'club' } });
}

function loadLost(): void {
  if (busy.value) return;
  void router.push({ path: '/start', query: { step: 'load' } });
}

function selectPlayer(pid: string): void {
  selectedPid.value = pid;
  pickerOpen.value = false;
}

function onKey(e: KeyboardEvent): void {
  if (whatsNewOpen.value || pickerOpen.value) return;
  if (e.key !== 'Enter') return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'BUTTON' || tag === 'A') return;
  if (!enterAllowed({ repeat: e.repeat, openedAt, now: e.timeStamp, delay: ENTER_DELAY })) {
    e.preventDefault();
    return;
  }
  e.preventDefault();
  if (active.value !== null) void play();
  else startNew();
}
useLayerKeys(onKey);
</script>

<template>
  <main class="w3-root">
    <img
      class="w3-bg"
      :class="{ 'w3-blur': blurred }"
      :src="artUrl('splashBg')"
      alt=""
    >
    <div class="w3-scrim" />

    <div class="w3-sound-pos">
      <SoundButton />
    </div>

    <section
      v-if="!whatsNewOpen"
      class="w3-splash"
      :aria-label="ru.frame.logoAlt"
    >
      <img
        class="w3-logo"
        :src="artUrl('logo')"
        :alt="ru.frame.logoAlt"
      >

      <template v-if="active !== null">
        <div class="w3-pill">
          <div class="w3-shirt-wrap">
            <ShirtView
              class="w3-shirt-img"
              :kit="active.look.kit"
              :deco="active.look.deco"
              :label="active.clubName || active.name"
            />
          </div>
          <div class="w3-pill-meta">
            <div class="w3-pill-lbl">
              {{ ru.start.splash.activeLabel }}
            </div>
            <div class="w3-pill-name">
              {{ active.name }} · {{ ru.league.names.yard }}
            </div>
            <div class="w3-pill-sub">
              <span v-if="active.clubName">«{{ active.clubName }}»</span>
              <span class="w3-gold">★ {{ active.stars }}&nbsp;/&nbsp;{{ active.maxStars }}</span>
            </div>
          </div>
          <button
            type="button"
            class="w3-btn-quiet"
            @click="pickerOpen = true"
          >
            {{ ru.club.swap.go }}
          </button>
        </div>

        <div class="w3-acts">
          <KeyButton
            class="w3-cta"
            primary
            :disabled="busy"
            :sub="ru.kit.enter"
            @click="play"
          >
            {{ ru.start.splash.play }}
          </KeyButton>
          <div class="w3-subrow">
            <button
              type="button"
              class="w3-btn-quiet"
              @click="openWhatsNew"
            >
              {{ ru.frame.footer.news }}
            </button>
            <a
              class="w3-btn-quiet"
              :href="oldUrl"
            >{{ ru.start.splash.oldVersion }}</a>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="w3-pill w3-welcome">
          <div class="w3-pill-meta">
            <div class="w3-pill-name">
              {{ ru.start.fresh.title }}
            </div>
            <div class="w3-pill-sub">
              {{ fromV1 ? ru.start.fresh.lead : ru.start.fresh.leadNew }}
            </div>
          </div>
        </div>

        <div class="w3-acts">
          <KeyButton
            class="w3-cta"
            primary
            :sub="ru.kit.enter"
            @click="startNew"
          >
            {{ ru.start.fresh.go }}
          </KeyButton>
          <div class="w3-subrow">
            <button
              type="button"
              class="w3-btn-quiet"
              @click="openWhatsNew"
            >
              {{ ru.frame.footer.news }}
            </button>
            <button
              type="button"
              class="w3-btn-quiet"
              @click="loadLost"
            >
              {{ ru.start.lost.title }}
            </button>
          </div>
          <a
            v-if="fromV1"
            class="w3-btn-quiet w3-v1-link"
            :href="oldUrl"
          >{{ ru.start.splash.oldVersion }}</a>
        </div>
      </template>
    </section>

    <button
      v-if="!whatsNewOpen"
      type="button"
      class="w3-ver-pill"
      @click="openWhatsNew"
    >
      v{{ version }} · {{ ru.league.names.yard }}
    </button>

    <KitModal
      v-if="pickerOpen"
      left
      :title="ru.start.splash.pickTitle"
      :lead="ru.start.splash.pickLead"
      :width="560"
      :top="104"
      :enter-delay="ENTER_DELAY"
      dim-color="rgb(10 9 32 / 0.78)"
      @close="pickerOpen = false"
    >
      <template #head>
        <KeyButton
          quiet
          :sub="ru.kit.esc"
          @click="pickerOpen = false"
        >
          {{ ru.kit.close }}
        </KeyButton>
      </template>

      <div class="w3-pick-list">
        <button
          v-for="card in cards"
          :key="card.pid"
          type="button"
          class="w3-pick-row"
          :class="{ on: active?.pid === card.pid }"
          @click="selectPlayer(card.pid)"
        >
          <div class="w3-pick-shirt">
            <ShirtView
              class="w3-shirt-sm"
              :kit="card.look.kit"
              :deco="card.look.deco"
              :label="card.clubName || card.name"
            />
          </div>
          <div class="w3-pill-meta">
            <div class="w3-pick-top">
              <span class="w3-pick-name">{{ card.name }}</span>
              <span
                v-if="active?.pid === card.pid"
                class="w3-badge-ok"
              >{{ ru.start.splash.playingNow }}</span>
            </div>
            <div class="w3-pill-sub">
              <span v-if="card.clubName">«{{ card.clubName }}»</span>
              <span class="w3-gold">★ {{ card.stars }}&nbsp;/&nbsp;{{ card.maxStars }}</span>
            </div>
          </div>
        </button>

        <button
          v-if="canAdd"
          type="button"
          class="w3-pick-add"
          @click="startNew"
        >
          {{ ru.start.splash.newPlayer }}
        </button>
        <p
          v-else
          class="w3-pick-full"
        >
          {{ ru.start.splash.slotsFull }}
        </p>
      </div>
    </KitModal>
  </main>
</template>

<style scoped>
.w3-root {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font);
  color: var(--text);
}
.w3-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: filter 180ms ease-out;
}
.w3-blur {
  filter: blur(6px) brightness(0.56) saturate(0.95);
  transform: scale(1.04);
}
.w3-scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(96deg, rgb(14 15 42 / 0.56) 0%, rgb(16 17 48 / 0.24) 44%, rgb(16 17 48 / 0.04) 72%, rgb(14 14 38 / 0.22) 100%),
    linear-gradient(180deg, rgb(14 14 40 / 0.22) 0%, transparent 24%, transparent 78%, rgb(12 12 34 / 0.54) 100%);
}
.w3-sound-pos {
  position: absolute;
  top: 14px;
  right: 16px;
  z-index: 6;
}
.w3-splash,
.w3-splash * {
  box-sizing: border-box;
}
.w3-splash {
  position: absolute;
  left: calc(var(--stage-inset, 0px) + 38px);
  top: 50%;
  transform: translateY(-50%);
  width: 432px;
  padding: 22px 24px 20px;
  border-radius: 20px;
  background: rgb(22 24 68 / 0.84);
  backdrop-filter: blur(10px);
  border: 1.5px solid rgb(255 255 255 / 0.22);
  box-shadow: 0 22px 54px rgb(6 7 26 / 0.64);
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.w3-logo {
  width: 320px;
  height: auto;
  display: block;
  filter: drop-shadow(0 6px 16px rgb(0 0 0 / 0.52));
}
.w3-pill {
  width: 100%;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgb(16 18 52 / 0.78);
  border: 1px solid rgb(255 255 255 / 0.22);
  display: flex;
  align-items: center;
  gap: 12px;
}
.w3-welcome {
  padding: 14px 16px;
}
.w3-shirt-wrap {
  width: 74px;
  height: 74px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.w3-shirt-img {
  width: 74px;
  height: 74px;
  filter: drop-shadow(0 5px 10px rgb(0 0 0 / 0.45));
}
.w3-pill-meta {
  flex: 1;
  min-width: 0;
}
.w3-pill-lbl {
  font-size: 11px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
}
.w3-pill-name {
  margin-top: 2px;
  font-size: 18px;
  font-weight: 800;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.w3-pill-sub {
  margin-top: 3px;
  font-size: 13px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.w3-gold {
  color: var(--accent);
  font-weight: 800;
}
.w3-acts {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.w3-cta {
  width: 100%;
  min-height: 56px;
  font-size: 23px;
}
.w3-subrow {
  display: flex;
  gap: 10px;
  width: 100%;
}
.w3-btn-quiet {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  min-height: 38px;
  border-radius: 10px;
  border: 1.5px solid rgb(232 236 255 / 0.56);
  background: rgb(30 33 84 / 0.86);
  color: var(--text);
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.w3-btn-quiet:hover {
  background: rgb(42 46 112 / 0.94);
  border-color: #ffffff;
}
.w3-btn-quiet:focus-visible,
.w3-ver-pill:focus-visible,
.w3-pick-row:focus-visible,
.w3-pick-add:focus-visible {
  outline: 3px solid var(--text);
  outline-offset: 2px;
}
.w3-subrow .w3-btn-quiet {
  flex: 1;
  border-color: rgb(255 255 255 / 0.26);
}
.w3-v1-link {
  width: 100%;
}
.w3-ver-pill {
  position: absolute;
  right: calc(var(--stage-inset, 0px) + 20px);
  bottom: 16px;
  z-index: 4;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgb(20 22 62 / 0.84);
  backdrop-filter: blur(8px);
  border: 1px solid rgb(255 255 255 / 0.22);
  color: rgb(235 240 255 / 0.92);
  font-family: inherit;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  box-shadow: 0 6px 18px rgb(6 7 26 / 0.45);
  cursor: pointer;
}
.w3-ver-pill:hover {
  border-color: #ffffff;
  color: #ffffff;
}
.w3-pick-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.w3-pick-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1.5px solid rgb(164 174 238 / 0.34);
  background: rgb(34 34 88 / 0.94);
  color: var(--text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.w3-pick-row.on {
  border: 2px solid #ffffff;
  background: rgb(44 48 120 / 0.96);
}
.w3-pick-row:hover {
  border-color: #ffffff;
}
.w3-pick-shirt {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.w3-shirt-sm {
  width: 52px;
  height: 52px;
}
.w3-pick-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.w3-pick-name {
  font-size: 17px;
  font-weight: 800;
  color: #ffffff;
}
.w3-badge-ok {
  padding: 2px 8px;
  border-radius: 999px;
  background: #22a855;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}
.w3-pick-add {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 2px dashed rgb(232 236 255 / 0.65);
  background: rgb(28 30 78 / 0.72);
  color: #8ef0ae;
  font-family: inherit;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
}
.w3-pick-add:hover {
  border-color: #ffffff;
  background: rgb(38 42 104 / 0.9);
}
.w3-pick-full {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}
</style>
