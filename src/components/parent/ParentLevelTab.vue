<script setup lang="ts">
/**
 * Под-вкладка «Уровень и режим» (`?tab=level`, 074-Р7, Моменты 2 и 24 ч. 3):
 * «Поставить урок», «Класс 1–8», «Правило атаки» (4 пресета строгости), «Перерыв по таймеру»,
 * «Переименовать» и «Добавить игрока» сразу с выбором класса `1–8`.
 */
import type { BreakSettings } from '../../engine/break/model';
import type { MatchSettings, StrictPreset } from '../../engine/match/section';
import { GRADES } from '../../engine/school/level';
import { ru } from '../../i18n/ru';
import ParentAttack from './ParentAttack.vue';
import ParentBreak from './ParentBreak.vue';
import ParentLesson from './ParentLesson.vue';
import ParentPlayers from './ParentPlayers.vue';
import type { AttackSteps, LessonItem } from './types';

defineProps<{
  playerPid: string;
  playerName: string;
  playersCount: number;
  choices: readonly LessonItem[];
  lessonId: string;
  grade: number | null;
  rule: MatchSettings;
  attackSteps: AttackSteps;
  methodLesson: { no: number; g: number; c: number; rows: number } | null;
  methodOn: boolean;
  restSettings: BreakSettings;
  busy: boolean;
  notes: { lesson: string; grade: string; rule: string; rest: string; players: string };
}>();

const emit = defineEmits<{
  setLesson: [id: string];
  setGrade: [grade: number];
  setPreset: [preset: StrictPreset];
  stepRule: [field: 'goalMax' | 'concedeMin', delta: 1 | -1];
  methodRule: [];
  setRest: [settings: BreakSettings];
  rename: [name: string];
  addPlayer: [name: string, grade: number | null];
}>();

const p = ru.parent;
</script>

<template>
  <div class="pa-cols">
    <div>
      <section
        v-if="playerPid"
        class="pa-blk"
      >
        <h2>{{ p.lesson.label }} · {{ playerName }}</h2>
        <ParentLesson
          :choices="choices"
          :current="lessonId"
          :show-hard="false"
          :busy="busy"
          @set="(id) => emit('setLesson', id)"
        />
        <p
          v-if="notes.lesson"
          class="pa-note"
          role="status"
        >
          {{ notes.lesson }}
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
              :disabled="busy"
              :data-parent-grade="g"
              @click="emit('setGrade', g)"
            >
              {{ g }}
            </button>
            <small v-if="grade === null">{{ ru.school.grade.unset }}</small>
          </div>
          <p
            v-if="notes.grade"
            class="pa-note"
            role="status"
          >
            {{ notes.grade }}
          </p>
        </div>
      </section>
      <ParentAttack
        v-if="playerPid"
        :rule="rule"
        :steps="attackSteps"
        :name="playerName"
        :lesson="methodLesson"
        :method-on="methodOn && !busy"
        :busy="busy"
        @preset="(id) => emit('setPreset', id)"
        @step="(f, d) => emit('stepRule', f, d)"
        @method="emit('methodRule')"
      />
      <p
        v-if="notes.rule"
        class="pa-note"
        role="status"
      >
        {{ notes.rule }}
      </p>
    </div>

    <div>
      <ParentBreak
        :settings="restSettings"
        :busy="busy"
        @change="(s) => emit('setRest', s)"
      />
      <p
        v-if="notes.rest"
        class="pa-note"
        role="status"
      >
        {{ notes.rest }}
      </p>
      <section
        v-if="playerPid"
        id="pa-players"
        class="pa-blk"
      >
        <h2>{{ p.players.title }}</h2>
        <ParentPlayers
          :key="playerPid"
          :name="playerName"
          :count="playersCount"
          :busy="busy"
          :note="notes.players"
          @rename="(n) => emit('rename', n)"
          @add="(n, g) => emit('addPlayer', n, g)"
        />
      </section>
    </div>
  </div>
</template>
