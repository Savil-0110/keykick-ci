<script setup lang="ts">
/**
 * «Копии сохранений» (Э6.47, 071-Т65-Р7): существующее кольцо c1…c3 каждого игрока. Показываем только то, что есть в записи
 * (слот, имя, номер записи, версия игры) — даты и причины создания копии в формате нет и не выдумываются.
 * «Восстановить» спрашивает подтверждение здесь же; сама запись — на странице (`transfer.plan/apply`, обычные замки).
 */
import { computed, nextTick, ref } from 'vue';
import { ru } from '../../i18n/ru';
import KeyButton from '../kit/KeyButton.vue';
import type { CopyGroup } from './types';

export type { CopyGroup };

const props = defineProps<{ groups: readonly CopyGroup[]; busy?: boolean }>();
const emit = defineEmits<{ file: [pid: string, slot: 1 | 2 | 3]; restore: [pid: string, slot: 1 | 2 | 3]; clear: [] }>();

const t = ru.parent.copies;
const asking = ref('');
const root = ref<HTMLElement | null>(null);
const hasCopies = computed(() => props.groups.some((g) => g.copies.length > 0));
const key = (pid: string, slot: number): string => `${pid}:${slot}`;
async function askKey(next: string): Promise<void> {
  asking.value = next;
  await nextTick();
  root.value?.querySelector<HTMLElement>('[role="alertdialog"] [data-cancel]')?.focus();
}
const ask = (pid: string, slot: 1 | 2 | 3): Promise<void> => askKey(key(pid, slot));
function confirm(pid: string, slot: 1 | 2 | 3): void {
  asking.value = '';
  emit('restore', pid, slot);
}
function confirmClear(): void {
  asking.value = '';
  emit('clear');
}
</script>

<template>
  <section
    id="pa-copies"
    ref="root"
    class="pa-blk"
    @keydown.esc="asking = ''"
  >
    <h2>{{ t.title }}</h2>
    <p class="pa-hint">
      {{ t.lead }}
    </p>
    <div class="pa-grps">
      <div
        v-for="g in groups"
        :key="g.pid"
        class="pa-grp"
      >
        <h4>{{ g.name }}<small v-if="g.sub"> · {{ g.sub }}</small></h4>
        <p
          v-if="g.copies.length === 0"
          class="pa-hint"
        >
          {{ t.none }}
        </p>
        <ul v-else>
          <li
            v-for="c in g.copies"
            :key="c.slot"
          >
            <span>{{ t.slot }} {{ c.slot }}</span>
            <em v-if="c.state === 'ok'">{{ c.name }} · {{ t.rev }} {{ c.rev }}<template v-if="c.app"> · {{ ru.start.lost.version }} {{ c.app }}</template></em>
            <em v-else>{{ c.state === 'broken' ? ru.parent.players.stuck.tail : t.states[c.state] }}</em>
            <template v-if="c.state === 'ok'">
              <KeyButton
                md
                quiet
                :state="busy ? 'off' : undefined"
                @click="emit('file', g.pid, c.slot)"
              >
                {{ t.saveFile }}
              </KeyButton>
              <KeyButton
                md
                quiet
                :state="busy ? 'off' : undefined"
                @click="ask(g.pid, c.slot)"
              >
                {{ t.restore }}
              </KeyButton>
            </template>
            <div
              v-if="asking === key(g.pid, c.slot)"
              class="pa-flow"
              role="alertdialog"
            >
              <h3>{{ t.restoreAsk }} {{ c.slot }}: {{ g.name }}?</h3>
              <p>{{ t.restoreTail }}</p>
              <div class="pa-row">
                <KeyButton
                  md
                  class="pa-red"
                  :state="busy ? 'off' : undefined"
                  @click="confirm(g.pid, c.slot)"
                >
                  {{ t.restore }}
                </KeyButton>
                <KeyButton
                  md
                  quiet
                  data-cancel
                  @click="asking = ''"
                >
                  {{ ru.start.club.cancel }}
                </KeyButton>
              </div>
            </div>
          </li>
        </ul>
      </div>
    </div>
    <div
      v-if="hasCopies"
      class="pa-row"
    >
      <KeyButton
        md
        quiet
        :state="busy ? 'off' : undefined"
        data-copies="clear"
        @click="askKey('clear')"
      >
        {{ t.clear }}
      </KeyButton>
    </div>
    <div
      v-if="asking === 'clear'"
      class="pa-flow"
      role="alertdialog"
    >
      <h3>{{ t.clearAsk }}</h3>
      <p>{{ t.clearTail }}</p>
      <div class="pa-row">
        <KeyButton
          md
          class="pa-red"
          :state="busy ? 'off' : undefined"
          data-copies="clear-yes"
          @click="confirmClear"
        >
          {{ t.clear }}
        </KeyButton>
        <KeyButton
          md
          quiet
          data-cancel
          @click="asking = ''"
        >
          {{ ru.start.club.cancel }}
        </KeyButton>
      </div>
    </div>
  </section>
</template>
