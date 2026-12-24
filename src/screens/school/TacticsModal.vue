<script setup lang="ts">
/**
 * Модальное окно всех 4 тактик мини-футбола (Момент 27, 074 Т7): название, эффект на поле, статус открытия (туры 4, 8, 12, 16)
 * и кнопка перехода «Испытать на Базе ›» (`#/base`, когда База открыта). Обязательный `#head` с `Закрыть · Esc` (`screen-head-and-esc`).
 */
import { fill } from '../../app/home/texts';
import KeyButton from '../../components/kit/KeyButton.vue';
import KitModal from '../../components/panel/KitModal.vue';
import { TACTIC_IDS, tacticTour } from '../../engine/base/games/mini';
import { ru } from '../../i18n/ru';

const props = withDefaults(defineProps<{ open: readonly string[]; canGoBase?: boolean }>(), { canGoBase: false });
const emit = defineEmits<{ close: []; goBase: [] }>();
const t = ru.school.tactics;
const items = ru.base.mini.tactic.items as Record<string, { name: string; what: string; play: string; say: string }>;
const isOpen = (id: string): boolean => props.open.includes(id);
</script>

<template>
  <KitModal
    :title="t.modalTitle"
    :lead="t.modalLead"
    :width="560"
    :top="96"
    left
    @close="emit('close')"
  >
    <template #head>
      <KeyButton
        quiet
        :sub="ru.kit.esc"
        @click="emit('close')"
      >
        {{ ru.kit.close }}
      </KeyButton>
    </template>

    <ul class="tac-list">
      <li
        v-for="id in TACTIC_IDS"
        :key="id"
        class="tac-item"
        :class="{ on: isOpen(id) }"
      >
        <div class="tac-top">
          <b>{{ items[id]?.name ?? id }}</b>
          <span
            class="tac-st"
            :class="{ on: isOpen(id) }"
          >{{ fill(isOpen(id) ? t.openStatus : t.lockedStatus, { n: String(tacticTour(id)) }) }}</span>
        </div>
        <p class="tac-play">
          {{ items[id]?.play ?? '' }}
        </p>
      </li>
    </ul>

    <div
      v-if="canGoBase"
      class="tac-foot"
    >
      <KeyButton
        primary
        @click="emit('goBase')"
      >
        {{ t.tryBase }}
      </KeyButton>
    </div>
  </KitModal>
</template>

<style scoped>
.tac-list { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.tac-item { padding: 10px 12px; border-radius: 10px; background: rgb(255 255 255 / 0.06); border: 1px solid rgb(255 255 255 / 0.14); }
.tac-item.on { background: rgb(143 227 168 / 0.12); border-color: rgb(143 227 168 / 0.4); }
.tac-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.tac-top b { font-size: 16px; color: var(--text); }
.tac-st { font-size: 12.5px; font-weight: 700; color: var(--text-muted); white-space: nowrap; }
.tac-st.on { color: #8fe3a8; }
.tac-play { margin: 4px 0 0; font-size: 13.5px; line-height: 1.35; color: var(--text-muted); }
.tac-item.on .tac-play { color: var(--text); }
.tac-foot { display: flex; justify-content: flex-end; align-items: center; margin-top: 14px; }
</style>
