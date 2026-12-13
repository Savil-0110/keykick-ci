/**
 * Вычисляемые представления выбранного игрока для страницы родителя (вынесено из ParentScreen.vue, Ц4.0c).
 */
import { computed, type Ref } from 'vue';
import type { AttackSteps, TimeView } from '../../components/parent/types';
import { hardKeys } from '../../engine/coach/keys';
import type { Day } from '../../engine/day/section';
import { emptyMatch, matchDef, type MatchSettings } from '../../engine/match/section';
import { lastFile, progressFacts } from '../../engine/parent/progress';
import { timeSummary } from '../../engine/parent/time';
import { barSegments, canStep, courseOf, isSubMinute, isTotalSubMinute, lessonChoices, methodStep, minutesOf, totalMinutes } from '../../engine/parent/view';
import type { Envelope } from '../../engine/save/envelope';
import { isObj } from '../../engine/save/snapshot';
import { plural } from '../../i18n/plural';
import { ru } from '../../i18n/ru';

export function useParentView(deps: {
  players: Ref<Envelope[]>;
  cur: Ref<string>;
  order: Ref<string[]>;
  names: Ref<Record<string, string>>;
  lessonRules: Ref<Record<string, { g: number; c: number }>>;
  exported: Ref<unknown>;
  today: () => string;
}) {
  const p = ru.parent;
  const player = computed(() => deps.players.value.find((e) => e.pid === deps.cur.value));
  const facts = computed(() => (player.value ? progressFacts(player.value, deps.order.value) : null));
  const tiles = computed(() => {
    const f = facts.value;
    if (!f) return [];
    const list: [string, number | null][] = [[ru.start.lost.coins, f.coins], [p.facts.stars, f.stars], [p.facts.matches, f.matches], [p.facts.days, f.days], [p.facts.passed, f.passed]];
    return list.filter((t): t is [string, number] => t[1] !== null);
  });
  const remindDays = computed(() => {
    const l = lastFile(deps.exported.value, deps.today());
    return l.kind === 'ago' ? l.days : null;
  });
  const clubName = computed(() => {
    const club = player.value?.sections.club?.data;
    return isObj(club) && typeof club.name === 'string' ? club.name : '';
  });
  const lessonName = computed(() => {
    const cur = player.value?.sections[`course:${player.value.course}`]?.data;
    return isObj(cur) && typeof cur.current === 'string' ? (deps.names.value[cur.current] ?? '') : '';
  });
  const section = (name: string): unknown => (player.value !== undefined && Object.hasOwn(player.value.sections, name) ? player.value.sections[name]?.data : undefined);
  const courseKey = computed(() => `course:${player.value?.course ?? ''}`);
  const course = computed(() => courseOf(section(courseKey.value)));
  const choices = computed(() => lessonChoices(course.value, deps.order.value, deps.names.value));
  const rule = computed<MatchSettings>(() => {
    const d = section(matchDef.name);
    return matchDef.check(d).length === 0 ? (d as MatchSettings) : emptyMatch();
  });
  const methodLesson = computed(() => {
    const id = course.value?.current;
    const r = id === undefined ? undefined : deps.lessonRules.value[id];
    return id === undefined || r === undefined ? null : { no: deps.order.value.indexOf(id) + 1, ...r };
  });
  const methodOn = computed(() => methodStep(rule.value, methodLesson.value ?? undefined) !== null);
  const dayData = computed(() => (section('day') ?? {}) as Day);
  const summary = computed(() => timeSummary(dayData.value, deps.today()));
  const timeView = computed<TimeView>(() => {
    const s = summary.value;
    const segs = barSegments(s.days);
    return {
      rows: s.today.map((ms, i) => ({
        todayMin: minutesOf(ms),
        weekMin: minutesOf(s.week[i] ?? 0),
        todayLess: isSubMinute(ms),
        weekLess: isSubMinute(s.week[i] ?? 0),
      })),
      totalTodayMin: totalMinutes(s.today),
      totalWeekMin: totalMinutes(s.week),
      totalTodayLess: isTotalSubMinute(s.today),
      totalWeekLess: isTotalSubMinute(s.week),
      days: s.days.map((d, i) => ({ day: d.day, minutes: minutesOf(d.totalMs), less: isSubMinute(d.totalMs), px: segs[i]?.px ?? [] })),
      marks: s.marks,
    };
  });
  const attackSteps = computed<AttackSteps>(() => ({
    goalMax: { minus: canStep(rule.value, 'goalMax', -1), plus: canStep(rule.value, 'goalMax', 1) },
    concedeMin: { minus: canStep(rule.value, 'concedeMin', -1), plus: canStep(rule.value, 'concedeMin', 1) },
  }));
  const hard = computed(() => {
    const c = section('coach') as { keys?: Record<string, string> } | undefined;
    return c?.keys === undefined ? [] : hardKeys({ keys: c.keys }, 3).map((k) => ({ ch: k.ch, misses: k.misses }));
  });
  const last = computed(() => {
    const l = lastFile(deps.exported.value, deps.today());
    if (l.kind === 'never') return p.file.never;
    return l.kind === 'today' ? ru.map.today : `${l.days} ${plural(l.days, p.file.ago)}`;
  });
  const grade = computed<number | null>(() => {
    const s = section('school');
    return isObj(s) && typeof s.grade === 'number' && Number.isInteger(s.grade) && s.grade >= 1 && s.grade <= 8 ? s.grade : null;
  });

  return { player, facts, tiles, remindDays, clubName, lessonName, courseKey, course, choices, rule, methodLesson, methodOn, dayData, timeView, attackSteps, hard, last, grade };
}
