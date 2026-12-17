<script setup lang="ts">
/**
 * Страница родителя `#/parent` (063 Т11, кадры Э6.47–50, 54): вкладки игроков, прогресс, «Файл сохранения» (выгрузка, загрузка с выбором
 * при совпадении игрока) и «Защита от очистки» (063-Р8) — свои компоненты `ParentFile`, `ParentProtect`; здесь — вкладки, прогресс, версии. На страницу ведёт только набранный адрес (С3). Всё о сохранении — через `session.transfer`.
 * Страница только смотрит (063-Р59): игрока не берёт и замка не держит (`main.ts` → `init({ look })`), числа и выгрузка — с диска,
 * запись файла — `transfer.apply` со своими замками: вкладка ребёнка пишет свободно, а если играет — загрузке скажут «играет в другой вкладке».
 */
import { computed, inject, nextTick, onMounted, ref } from 'vue';
import { yardLessons } from '../../app/packs/usePack';
import type { CopyGroup } from '../../components/parent/types';
import { channelOf, useSession } from '../../app/save/session';
import { oldVersionUrl } from '../../components/shell/footer';
import news from '../../content/news.json';
import { shortVersion } from '../../engine/club/start';
import type { BreakSettings } from '../../engine/break/model';
import type { MatchSettings } from '../../engine/match/section';
import { playerSubtitle } from '../../engine/parent/progress';
import { methodStep, stepRule } from '../../engine/parent/view';
import { deviceRow, stuckRows, type DeviceState, type StuckPlayer } from '../../engine/parent/repair';
import { APP_VERSION, type Envelope } from '../../engine/save/envelope';
import { canDelete } from '../../engine/save/bin';
import { remind } from '../../engine/save/remind';
import { parentNews } from '../../engine/versions/news';
import { ru } from '../../i18n/ru';
import KeyButton from '../../components/kit/KeyButton.vue';
import ParentAttack from '../../components/parent/ParentAttack.vue';
import ParentBreak from '../../components/parent/ParentBreak.vue';
import ParentCopies from '../../components/parent/ParentCopies.vue';
import ParentLesson from '../../components/parent/ParentLesson.vue';
import ParentPlayers from '../../components/parent/ParentPlayers.vue';
import ParentTime from '../../components/parent/ParentTime.vue';
import { useParentOps } from './actions';
import { useParentView } from './useParentView';
import ParentBin from './ParentBin.vue';
import ParentFile from './ParentFile.vue';
import ParentRemind from './ParentRemind.vue';
import ParentStuck from './ParentStuck.vue';
import ParentProtect from './ParentProtect.vue';
import { ProbeBlock } from '../probe/lazy';
import { useOnParentStand, useParentStand } from './stand';
import '../../components/parent/blocks.css';
import './parent.css';

const session = useSession();
const transfer = session.transfer;
const p = ru.parent;
const clock = inject<(() => { now: number; day: string }) | null>('kk-home-clock', null);
const today = (): string => clock?.().day ?? new Date().toLocaleDateString('sv-SE');

const players = ref<Envelope[]>([]);
const order = ref<string[]>([]);
const names = ref<Record<string, string>>({});
/** Пороги атаки уроков (`g`/`c`) для «По методике». */
const lessonRules = ref<Record<string, { g: number; c: number }>>({});
/** Настройки перерыва устройства и копии каждого игрока — с диска при каждом перечитывании. */
const restSettings = ref<BreakSettings>(session.break.settings);
const rawCopies = ref<CopyGroup[]>([]);
/** Подпись клуба и текущего урока под именем на вкладках и в копиях (Момент 5, 13.12). */
function playerSub(env: Envelope): string {
  const s = playerSubtitle(env, order.value);
  if (s.club === '') return p.newClubSub;
  return s.lessonNo === null ? `«${s.club}»` : `«${s.club}» · ${p.lessonShort} ${s.lessonNo}`;
}
const copyGroups = computed<CopyGroup[]>(() =>
  rawCopies.value.map((g) => {
    const env = players.value.find((e) => e.pid === g.pid);
    return env === undefined ? g : { ...g, sub: playerSub(env) };
  }),
);
const currentCopyGroup = computed<CopyGroup | undefined>(() => copyGroups.value.find((g) => g.pid === cur.value));
const playersWithCopies = computed(() => rawCopies.value.filter((g) => g.copies.length > 0).length);
const clearAllAsk = ref(false);
const copiesAllRoot = ref<HTMLElement | null>(null);
async function askClearAll(): Promise<void> {
  clearAllAsk.value = true;
  await nextTick();
  copiesAllRoot.value?.querySelector<HTMLElement>('[role="alertdialog"] [data-cancel]')?.focus();
}
function confirmClearAll(): void {
  clearAllAsk.value = false;
  void ops.clearCopies();
}
const needRemind = ref(false);
const deletable = ref(false);
const exported = ref<unknown>(null);
const cur = ref('');
/** Игроки, которых не открыть, и состояние устройства (063-Р65): страница не пишет «нет игроков», когда игрок есть, а клуб не открывается. */
const stuck = ref<StuckPlayer[]>([]);
const state = ref<DeviceState>('ok');
const deviceNote = ref('');
/** Диск прочитан первый раз: блок «Игроки» трогает хранилище при показе (`settle`), до `session.init()` ему там делать нечего. */
const ready = ref(false);
const file = ref<InstanceType<typeof ParentFile> | null>(null);
/** Счётчик перечитываний диска: блок корзины следит за ним (после «Загрузить» файл корзина меняется не из блока, 063-Р66). */
const rev = ref(0);
// стенд кадров (только в разработке): вкладка кадра берётся, как только игрок появился в списке (после «Вернуть» — позже первого чтения)
const stand = useParentStand();
/** На стенде кадров блока «Проверка» нет: кадры страницы родителя — как на макете (069 Т2). */
const standing = useOnParentStand();
let standTab = stand().tab;

/** Игроки и «последний файл» — с диска (плитки и «Сейчас на компьютере» из одного источника, 063-Р59). */
function refresh(): void {
  rev.value += 1;
  const here = transfer.here();
  players.value = here.players;
  stuck.value = here.stuck;
  state.value = here.state;
  exported.value = here.device?.parent.exported ?? null;
  deletable.value = here.device !== null && canDelete(here.device);
  restSettings.value = session.break.settings;
  rawCopies.value = here.players.map((e) => {
    const got = transfer.copies(e.pid);
    return { pid: e.pid, name: e.name, copies: got.ok ? got.value : [] };
  });
  needRemind.value = here.device !== null && remind(here.device, here.players, today());
  if (!players.value.some((e) => e.pid === cur.value)) cur.value = session.tabPid.value ?? players.value[0]?.pid ?? '';
  if (standTab !== undefined && players.value.some((e) => e.pid === standTab)) {
    cur.value = standTab;
    standTab = undefined;
  }
}
/** «Играет в этой вкладке» — только если вкладка и правда держит игрока (063-Р59: на странице родителя она смотрит; остаток `sessionStorage` метки не даёт). */
const holds = (pid: string): boolean => session.player.value.kind !== 'none' && session.player.value.pid === pid;
const troubleRows = computed(() => stuckRows(stuck.value));
const deviceRows = computed(() => {
  const row = deviceRow(state.value);
  return row ? [row] : [];
});
const { player, facts, tiles, remindDays, clubName, lessonName, courseKey, course, choices, rule, methodLesson, methodOn, dayData, timeView, attackSteps, hard, last, grade } = useParentView({
  players,
  cur,
  order,
  names,
  lessonRules,
  exported,
  today,
});
const ops = useParentOps(session, () => refresh());
const setRule = (next: MatchSettings | null): void => {
  if (player.value && next !== null) void ops.rule(player.value.pid, next);
};

onMounted(async () => {
  await session.init();
  refresh();
  ready.value = true;
  const scrollPlayers = (): void => {
    if (stand().scroll === 'players') void nextTick(() => globalThis.document.getElementById('pa-players')?.scrollIntoView({ block: 'start' }));
  };
  scrollPlayers();
  const lessons = await yardLessons();
  order.value = lessons.order;
  names.value = lessons.names;
  lessonRules.value = lessons.rules;
  scrollPlayers();
});

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const version = shortVersion(APP_VERSION) ?? APP_VERSION;
const next = channelOf(import.meta.env.BASE_URL) === 'next';
const history = parentNews(news, APP_VERSION);
const oldUrl = oldVersionUrl(import.meta.env.BASE_URL);
</script>

<template>
  <main class="pa">
    <div class="pa-page">
      <h1>{{ p.title }}</h1>
      <p class="pa-lead">
        {{ p.lead }}
      </p>

      <ParentRemind
        v-if="needRemind"
        :days="remindDays"
        @changed="refresh"
      />
      <ParentStuck
        :rows="deviceRows"
        @load="file?.pick()"
        @changed="refresh"
        @say="(text) => (deviceNote = text)"
      />
      <p
        v-if="deviceNote"
        class="pa-note"
        role="status"
      >
        {{ deviceNote }}
      </p>
      <p
        v-if="players.length === 0 && stuck.length === 0 && deviceRows.length === 0"
        class="pa-note"
      >
        {{ p.noPlayers }}
      </p>
      <div
        v-if="players.length > 0"
        class="pa-tabs"
        role="tablist"
        :aria-label="p.tabsLabel"
      >
        <button
          v-for="e in players"
          :key="e.pid"
          class="pa-tab"
          :class="{ on: e.pid === cur }"
          role="tab"
          :aria-selected="e.pid === cur"
          @click="cur = e.pid"
        >
          <b>{{ e.name }}</b>
          <small class="pa-tab-sub">{{ playerSub(e) }}</small>
          <small v-if="holds(e.pid)">{{ p.here }}</small>
        </button>
      </div>

      <component
        :is="ProbeBlock"
        v-if="ProbeBlock && ready && !standing"
        :pid="player?.pid ?? ''"
        :players-count="players.length + stuck.length"
        :order="order"
        :names="names"
        @changed="refresh"
      />

      <div class="pa-cols">
        <div>
          <h3
            v-if="player"
            class="pa-colh"
          >
            {{ ru.frame.footer.player }} {{ player.name }}
          </h3>
          <section
            v-if="player && facts"
            class="pa-blk"
          >
            <h2>
              {{ p.progressOf }} {{ player.name }}<template v-if="clubName">
                · {{ p.clubOf }} «{{ clubName }}»
              </template>
            </h2>
            <p
              v-if="facts.lessonNo !== null"
              class="pa-lesson"
            >
              {{ ru.start.lost.lesson }} {{ facts.lessonNo }}<template v-if="facts.lessonsAll !== null">
                {{ ' ' }}{{ ru.match.status.of }} {{ facts.lessonsAll }}
              </template><template v-if="lessonName">
                {{ ': ' }}<b>{{ lessonName }}</b>
              </template>
            </p>
            <dl class="pa-facts">
              <div
                v-for="[label, n] in tiles"
                :key="label"
              >
                <dt>{{ label }}</dt>
                <dd>{{ n }}<small v-if="label === p.facts.stars && facts.lessonsAll !== null"> {{ ru.match.status.of }} {{ facts.lessonsAll * 3 }}</small></dd>
              </div>
            </dl>
            <ParentLesson
              :choices="choices"
              :current="course?.current ?? ''"
              :hard="hard"
              :busy="ops.working.value"
              @set="(id) => course && ops.lesson(player!.pid, courseKey, course, id, order)"
            />
            <p
              v-if="ops.notes.lesson"
              class="pa-note"
              role="status"
            >
              {{ ops.notes.lesson }}
            </p>
            <div class="pa-grade">
              <span class="pa-grade-lbl">{{ ru.school.grade.label }} <small>({{ ru.school.grade.hint }})</small></span>
              <div
                class="pa-gchips"
                role="radiogroup"
                :aria-label="ru.school.grade.label"
              >
                <button
                  v-for="g in GRADES"
                  :key="g"
                  type="button"
                  class="pa-gchip"
                  :class="{ on: grade === g }"
                  role="radio"
                  :aria-checked="grade === g"
                  :disabled="ops.working.value"
                  :data-parent-grade="g"
                  @click="ops.grade(player!.pid, g)"
                >
                  {{ g }}
                </button>
                <small v-if="grade === null">{{ ru.school.grade.unset }}</small>
              </div>
              <p
                v-if="ops.notes.grade"
                class="pa-note"
                role="status"
              >
                {{ ops.notes.grade }}
              </p>
            </div>
          </section>
          <ParentTime
            v-if="player"
            :view="timeView"
            :name="player.name"
            :has-history="(dayData.history?.length ?? 0) > 0"
          />
          <ParentAttack
            v-if="player"
            :rule="rule"
            :steps="attackSteps"
            :name="player.name"
            :lesson="methodLesson"
            :method-on="methodOn && !ops.working.value"
            @step="(f, d) => setRule(stepRule(rule, f, d))"
            @method="setRule(methodStep(rule, methodLesson ?? undefined))"
          />
          <p
            v-if="ops.notes.rule"
            class="pa-note"
            role="status"
          >
            {{ ops.notes.rule }}
          </p>
          <ParentCopies
            v-if="player && currentCopyGroup"
            :group="currentCopyGroup"
            :busy="ops.working.value"
            @file="ops.copyFile"
            @restore="ops.copyRestore"
            @drop="ops.copyDrop"
            @clear="ops.clearCopies"
          />
          <p
            v-if="ops.notes.copies"
            class="pa-note"
            role="status"
          >
            {{ ops.notes.copies }}
          </p>
        </div>

        <div>
          <h3 class="pa-colh">
            {{ p.computerHead }}
          </h3>
          <ParentBreak
            :settings="restSettings"
            :busy="ops.working.value"
            @change="ops.rest"
          />
          <p
            v-if="ops.notes.rest"
            class="pa-note"
            role="status"
          >
            {{ ops.notes.rest }}
          </p>
          <ParentFile
            ref="file"
            :last="last"
            :order="order"
            :player-pid="player?.pid"
            :player-name="player?.name"
            :players-count="players.length"
            @changed="refresh"
          />
          <section
            v-if="playersWithCopies > 1 || ops.notes.copiesAll"
            id="pa-copies-all"
            ref="copiesAllRoot"
            class="pa-blk"
            @keydown.esc="clearAllAsk = false"
          >
            <div
              v-if="playersWithCopies > 1"
              class="pa-row"
            >
              <KeyButton
                md
                quiet
                :state="ops.working.value ? 'off' : undefined"
                data-copies="clear-all"
                @click="askClearAll"
              >
                {{ p.copies.clearAll }}
              </KeyButton>
            </div>
            <div
              v-if="clearAllAsk && playersWithCopies > 1"
              class="pa-flow"
              role="alertdialog"
            >
              <h3>{{ p.copies.clearAsk }}</h3>
              <p>{{ p.copies.clearTail }}</p>
              <div class="pa-row">
                <KeyButton
                  md
                  class="pa-red"
                  :state="ops.working.value ? 'off' : undefined"
                  data-copies="clear-all-yes"
                  @click="confirmClearAll"
                >
                  {{ p.copies.clear }}
                </KeyButton>
                <KeyButton
                  md
                  quiet
                  data-cancel
                  @click="clearAllAsk = false"
                >
                  {{ ru.start.club.cancel }}
                </KeyButton>
              </div>
            </div>
            <p
              v-if="ops.notes.copiesAll"
              class="pa-note"
              role="status"
            >
              {{ ops.notes.copiesAll }}
            </p>
          </section>
          <ParentBin
            v-if="ready"
            :pid="player?.pid ?? ''"
            :name="player?.name ?? ''"
            :deletable="deletable && player !== undefined"
            :stuck="troubleRows"
            :rev="rev"
            @changed="refresh"
            @load="file?.pick()"
            @act="deviceNote = ''"
          >
            <ParentPlayers
              v-if="player"
              :key="player.pid"
              :name="player.name"
              :count="players.length + stuck.length"
              :busy="ops.working.value"
              :note="ops.notes.players"
              @rename="(n) => ops.rename(player!.pid, n)"
              @add="ops.add"
              @restart="ops.restart(player!.pid, player!.name)"
            />
          </ParentBin>
          <ParentProtect />
        </div>
      </div>

      <section class="pa-blk">
        <h2>{{ p.versions.title }}</h2>
        <p>
          {{ p.versions.now }} <b>{{ version }}</b><template v-if="next">
            · {{ p.versions.next }}
          </template>
        </p>
        <p>
          <a
            :href="oldUrl"
            class="pa-link"
          >{{ ru.frame.footer.oldVersion }}</a>
        </p>
        <h3>{{ p.versions.parentNews }}</h3>
        <ul class="pa-news">
          <li
            v-for="n in history"
            :key="n.version"
          >
            <b>{{ n.version }}</b> — {{ [...n.parent].join(' ') }}
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>
