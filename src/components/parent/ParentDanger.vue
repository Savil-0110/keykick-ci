<script setup lang="ts">
/**
 * Красная «Опасная зона» (`?tab=danger`, 074-Р7, Момент 2):
 * «Начать заново» (с подтверждением именем), «Удалить игрока», «Очистить корзину», ремонт битых записей (через слот)
 * и очистка резервных копий. Оформление — `--paper-bad-bg` (`#fdeeed`) и акцент `--paper-wrong` (`#b3261e`), без золота.
 */
import { computed, nextTick, ref, watch } from 'vue';
import { normalizePlayerName } from '../../engine/players/name';
import { ru } from '../../i18n/ru';
import KeyButton from '../kit/KeyButton.vue';

const props = withDefaults(
  defineProps<{
    playerPid: string;
    playerName: string;
    hasPlayerCopies: boolean;
    playersWithCopies: number;
    busy?: boolean;
    playersNote?: string;
    copiesNote?: string;
    copiesAllNote?: string;
  }>(),
  { playersNote: '', copiesNote: '', copiesAllNote: '' },
);
const emit = defineEmits<{ restart: []; clearPlayerCopies: [pid: string]; clearAllCopies: [] }>();

const p = ru.parent;
const askMode = ref<'' | 'one' | 'all' | 'restart'>('');
const typed = ref('');
const root = ref<HTMLElement | null>(null);
watch(() => props.playerName, () => {
  if (askMode.value === 'restart') askMode.value = '';
  typed.value = '';
});

const same = (a: string, b: string): boolean => (normalizePlayerName(a) ?? '').toLowerCase() === (normalizePlayerName(b) ?? '').toLowerCase();
const restartConfirmed = computed(() => props.playerName !== '' && same(typed.value, props.playerName));

async function ask(mode: 'one' | 'all' | 'restart'): Promise<void> {
  askMode.value = mode;
  if (mode === 'restart') typed.value = '';
  await nextTick();
  root.value?.querySelector<HTMLElement>('[role="alertdialog"] [data-cancel]')?.focus();
}

function close(): void {
  askMode.value = '';
  typed.value = '';
}

function confirmCopies(): void {
  const mode = askMode.value;
  close();
  if (mode === 'one' && props.playerPid) emit('clearPlayerCopies', props.playerPid);
  if (mode === 'all') emit('clearAllCopies');
}

function confirmRestart(): void {
  if (!restartConfirmed.value || props.busy === true) return;
  close();
  emit('restart');
}
</script>

<template>
  <section
    id="pa-danger"
    ref="root"
    class="pa-blk pa-danger"
    @keydown.esc="close"
  >
    <h2>{{ p.subtabs.danger }}</h2>
    <p class="pa-hint">
      {{ p.danger.lead }}
    </p>

    <div
      v-if="playerName !== ''"
      class="pa-danger-sub"
    >
      <div class="pa-row">
        <KeyButton
          md
          quiet
          class="pa-redline"
          data-opens="restart"
          @click="ask('restart')"
        >
          {{ p.players.stuck.restartAsk }} {{ playerName }}
        </KeyButton>
      </div>
      <p class="pa-hint">
        {{ p.manage.restartHead }} <b>{{ playerName }}</b> {{ p.manage.restartTail }}
      </p>
      <div
        v-if="askMode === 'restart'"
        class="pa-flow"
        role="alertdialog"
      >
        <h3>{{ p.players.stuck.restartAsk }} {{ playerName }}?</h3>
        <p>{{ p.players.stuck.keep }}</p>
        <label class="pa-fld">
          <span class="pa-hint">{{ p.manage.restartLabel }}</span>
          <input
            v-model="typed"
            type="text"
            autocomplete="off"
            @keydown.enter="confirmRestart"
          >
        </label>
        <div class="pa-row">
          <KeyButton
            md
            class="pa-red"
            :state="restartConfirmed && !busy ? undefined : 'off'"
            @click="confirmRestart"
          >
            {{ p.players.stuck.restart }}
          </KeyButton>
          <KeyButton
            md
            quiet
            data-cancel
            @click="close"
          >
            {{ ru.start.club.cancel }}
          </KeyButton>
        </div>
      </div>
      <p
        v-if="playersNote"
        class="pa-note"
        role="status"
      >
        {{ playersNote }}
      </p>
    </div>

    <slot />

    <div
      v-if="(hasPlayerCopies && playerPid) || playersWithCopies > 1 || copiesNote || copiesAllNote"
      id="pa-copies-all"
      class="pa-danger-sub"
    >
      <h3>{{ p.copies.title }}</h3>
      <div class="pa-row">
        <KeyButton
          v-if="hasPlayerCopies && playerPid"
          md
          quiet
          class="pa-redline"
          :state="busy ? 'off' : undefined"
          data-copies="clear-one"
          @click="ask('one')"
        >
          {{ p.copies.clear }}: {{ playerName }}
        </KeyButton>
        <KeyButton
          v-if="playersWithCopies > 1"
          md
          quiet
          class="pa-redline"
          :state="busy ? 'off' : undefined"
          data-copies="clear-all"
          @click="ask('all')"
        >
          {{ p.copies.clearAll }}
        </KeyButton>
      </div>
      <div
        v-if="askMode === 'one' || askMode === 'all'"
        class="pa-flow"
        role="alertdialog"
      >
        <h3>{{ askMode === 'all' ? p.copies.clearAsk : `${p.copies.clear}: ${playerName}?` }}</h3>
        <p>{{ askMode === 'all' ? p.copies.clearTail : p.copies.clearOneTail }}</p>
        <div class="pa-row">
          <KeyButton
            md
            class="pa-red"
            :state="busy ? 'off' : undefined"
            :data-copies="askMode === 'all' ? 'clear-all-yes' : 'clear-one-yes'"
            @click="confirmCopies"
          >
            {{ p.copies.clear }}
          </KeyButton>
          <KeyButton
            md
            quiet
            data-cancel
            @click="close"
          >
            {{ ru.start.club.cancel }}
          </KeyButton>
        </div>
      </div>
      <p
        v-if="copiesNote"
        class="pa-note"
        role="status"
      >
        {{ copiesNote }}
      </p>
      <p
        v-if="copiesAllNote"
        class="pa-note"
        role="status"
      >
        {{ copiesAllNote }}
      </p>
    </div>
  </section>
</template>
