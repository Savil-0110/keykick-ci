<script setup lang="ts">
/**
 * Управление игроками (`?tab=level`, Э6.47, 071-Т65-Р7, 074-Р7 Момент 2):
 * переименование текущего игрока и добавление нового сразу с выбором класса `1–8`.
 * Сброс «Начать заново» вынесен в красную «Опасную зону» (`ParentDanger.vue`).
 */
import { computed, ref, watch } from 'vue';
import { MAX_PLAYERS } from '../../engine/players/entry';
import { normalizePlayerName } from '../../engine/players/name';
import { GRADES } from '../../engine/school/level';
import { ru } from '../../i18n/ru';
import KeyButton from '../kit/KeyButton.vue';

const props = withDefaults(
  defineProps<{ name: string; count: number; busy?: boolean; note?: string }>(),
  { note: '' },
);
const emit = defineEmits<{ rename: [name: string]; add: [name: string, grade: number | null] }>();

const t = ru.parent.manage;
const renameText = ref(props.name);
const addText = ref('');
const addGrade = ref<number | null>(null);
watch(() => props.name, (n) => { renameText.value = n; });

const canRename = computed(() => normalizePlayerName(renameText.value) !== null && normalizePlayerName(renameText.value) !== props.name);
const canAdd = computed(() => props.count < MAX_PLAYERS && normalizePlayerName(addText.value) !== null);

function add(): void {
  if (!canAdd.value || props.busy === true) return;
  emit('add', addText.value, addGrade.value);
  addText.value = '';
  addGrade.value = null;
}
</script>

<template>
  <div class="pa-manage">
    <div class="pa-rowf">
      <label class="pa-fld">
        <span class="pa-hint">{{ t.renameLabel }}</span>
        <input
          v-model="renameText"
          type="text"
          autocomplete="off"
          @keydown.enter="canRename && !busy && emit('rename', renameText)"
        >
      </label>
      <KeyButton
        md
        quiet
        :state="canRename && !busy ? undefined : 'off'"
        @click="emit('rename', renameText)"
      >
        {{ t.rename }}
      </KeyButton>
    </div>
    <div class="pa-rowf">
      <label class="pa-fld">
        <span class="pa-hint">{{ t.addLabel }}</span>
        <input
          v-model="addText"
          type="text"
          autocomplete="off"
          :disabled="count >= MAX_PLAYERS"
          @keydown.enter="add"
        >
      </label>
      <label class="pa-fld">
        <span class="pa-hint">{{ ru.school.grade.label }}</span>
        <select
          v-model="addGrade"
          class="pa-select pa-grade-sel"
          :disabled="count >= MAX_PLAYERS"
          data-add-grade
        >
          <option :value="null">
            {{ ru.school.grade.unset }}
          </option>
          <option
            v-for="g in GRADES"
            :key="g"
            :value="g"
          >
            {{ g }}
          </option>
        </select>
      </label>
      <KeyButton
        md
        quiet
        :state="canAdd && !busy ? undefined : 'off'"
        @click="add"
      >
        {{ t.add }}
      </KeyButton>
    </div>
    <p
      v-if="count >= MAX_PLAYERS"
      class="pa-hint"
    >
      {{ t.addLimit }}
    </p>
    <p
      v-if="note"
      class="pa-note"
      role="status"
    >
      {{ note }}
    </p>
  </div>
</template>
