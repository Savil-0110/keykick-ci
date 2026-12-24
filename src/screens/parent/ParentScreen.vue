<script setup lang="ts">
/**
 * Страница родителя `#/parent` (074-Р7, Моменты 2, 10, 24 ч. 3): 4 под-вкладки `?tab=stats|level|saves|danger` (+ `probe` вне релиза),
 * чистая бумажная палитра `--paper-*`, 4-блочный дашборд навыка, 4 пресета строгости и красная «Опасная зона».
 */
import { ref } from 'vue';
import ParentCopies from '../../components/parent/ParentCopies.vue';
import ParentDanger from '../../components/parent/ParentDanger.vue';
import ParentDashboard from '../../components/parent/ParentDashboard.vue';
import ParentFooter from '../../components/parent/ParentFooter.vue';
import ParentLevelTab from '../../components/parent/ParentLevelTab.vue';
import ParentTime from '../../components/parent/ParentTime.vue';
import { ProbeBlock } from '../probe/lazy';
import ParentBin from './ParentBin.vue';
import ParentFile from './ParentFile.vue';
import ParentProtect from './ParentProtect.vue';
import ParentRemind from './ParentRemind.vue';
import ParentStuck from './ParentStuck.vue';
import { useParentScreen } from './useParentView';
import '../../components/parent/blocks.css';
import './parent.css';

const file = ref<InstanceType<typeof ParentFile> | null>(null);
const {
  p, players, order, names, needRemind, deletable, cur, stuck, deviceNote, ready, rev,
  showProbe, subtabs, activeTab, selectTab, openFilePicker, playerSub, currentCopyGroup,
  refresh, holds, troubleRows, deviceRows, ops, setPreset, stepAttack, methodAttack,
  levelProps, dangerProps, version, next, history, oldUrl,
  player, dash, remindDays, clubName, lessonName, courseKey, course, dayData, timeView, last,
} = useParentScreen(() => { file.value?.pick(); }, Boolean(ProbeBlock));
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
        @load="openFilePicker"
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

      <nav
        class="pa-subtabs"
        role="tablist"
        :aria-label="p.subtabs.aria"
      >
        <button
          v-for="t in subtabs"
          :key="t"
          type="button"
          class="pa-subtab"
          :class="{ on: activeTab === t, danger: t === 'danger' }"
          role="tab"
          :aria-selected="activeTab === t"
          :data-subtab="t"
          @click="selectTab(t)"
        >
          {{ p.subtabs[t] }}
        </button>
      </nav>

      <div
        v-if="activeTab === 'stats'"
        class="pa-cols"
      >
        <ParentDashboard
          v-if="player && dash"
          :dash="dash"
          :name="player.name"
          :club-name="clubName"
          :lesson-name="lessonName"
        />
        <ParentTime
          v-if="player"
          :view="timeView"
          :name="player.name"
          :has-history="(dayData.history?.length ?? 0) > 0"
        />
      </div>

      <ParentLevelTab
        v-else-if="activeTab === 'level'"
        v-bind="levelProps"
        @set-lesson="(id) => course && player && ops.lesson(player.pid, courseKey, course, id, order)"
        @set-grade="(g) => player && ops.grade(player.pid, g)"
        @set-preset="setPreset"
        @step-rule="stepAttack"
        @method-rule="methodAttack"
        @set-rest="ops.rest"
        @rename="(n) => player && ops.rename(player.pid, n)"
        @add-player="ops.add"
      />

      <div
        v-else-if="activeTab === 'saves'"
        class="pa-cols"
      >
        <div>
          <ParentFile
            ref="file"
            :last="last"
            :order="order"
            :player-pid="player?.pid"
            :player-name="player?.name"
            :players-count="players.length"
            @changed="refresh"
          />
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
          <ParentProtect />
          <ParentBin
            v-if="ready"
            mode="saves"
            :pid="player?.pid ?? ''"
            :name="player?.name ?? ''"
            :deletable="false"
            :stuck="[]"
            :rev="rev"
            @changed="refresh"
            @load="openFilePicker"
            @act="deviceNote = ''"
          />
        </div>
      </div>

      <ParentDanger
        v-else-if="activeTab === 'danger'"
        v-bind="dangerProps"
        @restart="player && ops.restart(player.pid, player.name)"
        @clear-player-copies="ops.clearCopies"
        @clear-all-copies="() => ops.clearCopies()"
      >
        <ParentBin
          v-if="ready"
          mode="danger"
          :pid="player?.pid ?? ''"
          :name="player?.name ?? ''"
          :deletable="deletable && player !== undefined"
          :stuck="troubleRows"
          :rev="rev"
          @changed="refresh"
          @load="openFilePicker"
          @act="deviceNote = ''"
        />
      </ParentDanger>

      <component
        :is="ProbeBlock"
        v-else-if="activeTab === 'probe' && showProbe"
        :pid="player?.pid ?? ''"
        :players-count="players.length + stuck.length"
        :order="order"
        :names="names"
        @changed="refresh"
      />

      <ParentFooter
        :version="version"
        :next="next"
        :old-url="oldUrl"
        :history="history"
      />
    </div>
  </main>
</template>
