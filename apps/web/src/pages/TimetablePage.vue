<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import {
  type Generation,
  type GenerationParameters,
  type PreferenceScore,
  type Teacher,
  type TimetableEntry,
  type WaitingCounts,
} from '@unilim-edt/shared';
import { api, errorDetails, errorMessage } from '@/api/client';
import { toLegacyEdtEvent, toPlacementPayload } from '@/services/adapters';
import { useConfirmPlacement } from '@/composables/useConfirmPlacement';
import { useGenerationCheck } from '@/composables/useGenerationCheck';
import { useCancelGeneration } from '@/composables/useCancelGeneration';
import CancelGenerationPopup from '@/features/timetable/CancelGenerationPopup.vue';
import GenerationCheckPopup from '@/features/timetable/GenerationCheckPopup.vue';
import ConfirmViolationsPopup from '@/features/timetable/ConfirmViolationsPopup.vue';
import Popup from '@/ui/popup/PopupComponent.vue';
import GenerationReport from '@/features/timetable/GenerationReport.vue';
import type {
  GenerationError,
  GenerationErrorItem,
  ReportPermissions,
} from '@/features/timetable/generationReport';
import {
  getEdtGroups,
  getEdtWeeks,
  deleteEntry,
  getWaitingCounts,
  hasPlacedCourses,
  postponeEntry,
  setWeekCompleted,
  getWeekComparisonSources,
  getWeekGenerations,
  getWeekEntryCounts,
} from '@/services/timetableService';
import { useHolidaysService } from '@/services/holidaysService';
import {
  hasRunningGeneration,
  runningBatchIds,
  isGenerationBusy as computeGenerationBusy,
} from '@/features/timetable/activeGeneration';
import { previousWeek } from '@/features/timetable/previousWeek';
import {
  currentWeekIndex,
  localIsoDate,
  openingWeekIndex,
  weekNumberFromQuery,
} from '@/features/timetable/currentWeek';
import type { Vacation } from '@/features/timetable/weekPicker';
import WeekPicker, { type WeekMarker } from '@/features/timetable/WeekPicker.vue';
import { postponedPlacementLabel } from '@/features/timetable/postponement';
import { durationLabel } from '@/features/timetable/courseDuration';
import type { PlacementRefusal } from '@/features/timetable/placementRefusal';
import PlacementRefusalToast from '@/features/timetable/PlacementRefusalToast.vue';
import MainLayout from '@/layouts/MainLayout.vue';
import TimetableGrid from '@/features/timetable/TimetableGrid.vue';
import GroupSelector from '@/features/timetable/GroupSelector.vue';
import Filter from '@/ui/Filter.vue';
import ConstraintsModal from '@/features/timetable/ConstraintsModal.vue';
import { buildConstraintMap } from '@/features/timetable/generationConstraints';
import { promotionsToGenerate } from '@/features/timetable/generationPromotions';
import { pdfLayout } from '@/features/timetable/pdfLayout';
import NyanOverlay from '@/features/timetable/NyanOverlay.vue';
import { toEditPopupData } from '@/features/timetable/editPopupData';
import { formatTime, parseTimeToMinutes, shadeColor } from '@/features/timetable/gridTime';
import {
  courseBackground,
  courseColorKey,
  useCourseTypeColors,
} from '@/composables/useCourseTypeColors';
import ComparisonPanel from '@/features/timetable/ComparisonPanel.vue';
import {
  compareWeek,
  readComparisonPanelPreference,
  saveComparisonPanelPreference,
  type ComparisonPromotion,
  type WeekComparison,
} from '@/features/timetable/weekComparison';
import type {
  EdtEvent,
  EdtGroupItem,
  EdtYearGroups,
  EventDropPayload,
  GroupRow,
} from '@/types/models/edt';
import HorizontalTimetableGrid from '@/features/timetable/HorizontalTimetableGrid.vue';
import {
  displaySizes,
  readCompactPreference,
  saveCompactPreference,
} from '@/features/timetable/displaySizes';
import { TIMETABLE_GENERATION_TIMEOUT } from '@/constants';
import EditCalendarPopup from '@/features/calendar/EditCalendarPopup.vue';
import AddSlotPopup from '@/features/calendar/AddSlotPopup.vue';
import { useCalendarStore } from '@/stores/calendar';
import { Pencil } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/authStore';
import { useDragAutoScroll } from '@/composables/useDragAutoScroll';
import { buildPromoValue } from '@/features/timetable/selectedGroupDisplay';
import { latestYearIndex } from '@/stores/yearsStore';

// La page défile quand on glisse un cours près du haut ou du bas de la fenêtre.
useDragAutoScroll();

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const currentTeacher = ref<Teacher | null>(null);
const isTeacherLoading = ref(false);
const isTeacherView = ref(false);

const calendarStore = useCalendarStore();

const DAY_LABELS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

const addTime = (start: string, duration: number) =>
  formatTime(parseTimeToMinutes(start) + duration);

const transformEdtEvent = (event: EdtEvent): EdtEvent => {
  const salle = event.rooms.length > 0 ? event.rooms.map((r) => r.name).join(', ') : 'N/A';

  const cible: string[] = [];
  const promoName = event.promotion?.name;
  if (event.group_id) {
    const groupLabel = event.group?.name ?? `G${event.group_id}`;
    cible.push(isTeacherView.value && promoName ? `${promoName} · ${groupLabel}` : groupLabel);
  }
  if (event.subgroup_id) {
    const subgroupLabel =
      event.subgroup?.name ??
      (event.group?.name
        ? `${event.group.name} · SG${event.subgroup_id}`
        : `SG${event.subgroup_id}`);
    cible.push(
      isTeacherView.value && promoName ? `${promoName} · ${subgroupLabel}` : subgroupLabel,
    );
  }
  if (isTeacherView.value && !event.group_id && !event.subgroup_id && promoName) {
    cible.push(promoName);
  }

  const jour = DAY_LABELS[event.day_id] ?? 'N/A';

  const debut = event.start_time ? event.start_time.substring(0, 5) : undefined;
  const fin = event.start_time ? addTime(event.start_time, event.duration) : undefined;

  return {
    ...event,
    salle,
    cible,
    jour,
    debut,
    fin,
  };
};

const isEditMode = ref(false);
const stagedEvents = ref<EdtEvent[]>([]);
// Pastilles du sélecteur : cours en attente de la semaine, par public.
const waitingCounts = ref<WaitingCounts | null>(null);
const externalDraggedEvent = ref<EdtEvent | null>(null);
const placementError = ref<string | null>(null);
// Refus d'un placement, affiché en bas de l'écran ; la clé recrée le message à chaque refus.
const placementRefusal = ref<PlacementRefusal | null>(null);
const placementRefusalKey = ref(0);
const showPlacementRefusal = (refusal: PlacementRefusal) => {
  placementRefusal.value = refusal;
  placementRefusalKey.value += 1;
};

const toggleEditMode = () => {
  if (isReaderOrExtended.value || isWeekCompleted.value) return;
  isEditMode.value = !isEditMode.value;
};

const openAddSlotPopup = () => {
  if (isReaderOrExtended.value || !isEditMode.value) return;

  const entity = findSelectedEntity(selectedGroup.value);
  if (!entity || !selectedWeekId.value || !selectedSchoolYearId.value) {
    console.error("Impossible d'ouvrir la popup: sélection incomplète");
    return;
  }

  calendarStore.showAddSlotPopup({
    weekId: selectedWeekId.value,
    promotionId:
      entity.type === 'promotion'
        ? entity.id
        : (yearGroups.value.find((y) =>
            y.groups.some((g) => g.id === entity.id && g.type === entity.type),
          )?.id ?? 0),
    groupId: entity.type === 'group' ? entity.id : undefined,
    subgroupId: entity.type === 'subgroup' ? entity.id : undefined,
    yearId: selectedSchoolYearId.value,
  });
};

const dayLabelToIndex = (dayLabel: string): number => {
  const index = DAY_LABELS.indexOf(dayLabel);
  if (index === -1) {
    throw new Error(`Jour invalide: ${dayLabel}`);
  }
  return index;
};

// Un placement qui enfreint une règle qu'on peut passer outre (enseignant indisponible) est
// soumis à confirmation avant d'être enregistré.
const placementConfirmation = useConfirmPlacement();
// Avertit, avant de générer, des cours passés non placés et des groupes à volume inégal
const generationCheck = useGenerationCheck();

const persistEventPlacement = async (payload: {
  eventId: number;
  dayLabel: string | null;
  startTime: string | null;
  duration?: number;
}) => {
  placementError.value = null;

  const body = toPlacementPayload({
    dayIndex: payload.dayLabel !== null ? dayLabelToIndex(payload.dayLabel) : null,
    startTime: payload.startTime,
    duration: payload.duration,
  });

  try {
    await placementConfirmation.saveWithConfirmation((force) =>
      api.patch(`/timetable-entries/${payload.eventId}`, force ? { ...body, force } : body),
    );
  } catch (error) {
    console.error('Erreur lors de la mise à jour du créneau:', error);
    // L'API refuse avec une phrase par règle enfreinte ; le cours ne bouge pas.
    const details = errorDetails(error);
    showPlacementRefusal({
      title:
        payload.dayLabel === null
          ? 'Impossible de mettre ce cours en attente'
          : 'Impossible de placer ce cours ici',
      reasons: details.length > 0 ? details : [errorMessage(error)],
    });
    throw error;
  }
};

const onDropToStaging = async (event: DragEvent) => {
  if (!isEditMode.value) {
    return;
  }

  event.preventDefault();
  const data = event.dataTransfer?.getData('application/json');
  if (!data) return;
  const edtEvent = JSON.parse(data) as EdtEvent;

  try {
    await persistEventPlacement({
      eventId: edtEvent.id,
      dayLabel: null,
      startTime: null,
    });
    await loadEventsForSelection();
  } catch (err) {
    console.error('Erreur lors de la mise en attente du créneau:', err);
  } finally {
    externalDraggedEvent.value = null;
  }
};

/** Semaines où un cours en attente peut être reporté : toutes, sauf la sienne. */
const postponeTargets = computed(() => weeks.value.filter((w) => w.id !== selectedWeekId.value));

/** Un cours dont la copie existe est gelé : on ne le modifie ni ne le glisse. */
const isFrozenReference = (event: EdtEvent) => event.postponement?.role === 'REFERENCE';

// Couleurs des types de cours, les mêmes que dans les grilles et le prévisionnel.
const { colors: courseTypeColors } = useCourseTypeColors();

/** Légende des grilles, reprise par l'export PDF. */
const LEGEND_ITEMS = [
  { key: 'CM', label: 'Cours Magistral', short: 'CM' },
  { key: 'TD', label: 'Travaux Dirigés', short: 'TD' },
  { key: 'TP', label: 'Travaux Pratiques', short: 'TP' },
  { key: 'SAE', label: "Situation d'Apprentissage Évaluée", short: 'SAE' },
] as const;
const legendItems = computed(() => [
  ...LEGEND_ITEMS.map((item) => ({
    ...item,
    color: courseBackground(courseTypeColors.value, item.key),
  })),
  {
    key: 'EVAL',
    label: 'Évaluation',
    short: 'Éval.',
    color: courseBackground(courseTypeColors.value, 'CM', true),
  },
]);

/** Couleur d'un cours en attente : celle qu'il a dans la grille, et un bord plus foncé. */
const stagedEventColors = (event: EdtEvent) => {
  const background = courseBackground(
    courseTypeColors.value,
    courseColorKey(event.type, event.teaching?.title),
    Boolean(event.is_evaluation),
  );
  return { background, border: shadeColor(background, -18) };
};

/** Reporte un cours en attente à la semaine choisie : une copie y apparaît, l'original est gelé. */
const postponeStagedEvent = async (event: EdtEvent, targetWeekId: number) => {
  placementError.value = null;
  try {
    await postponeEntry(event.id, targetWeekId);
    await loadEventsForSelection();
  } catch (err) {
    placementError.value = errorMessage(err);
  }
};

/** Va à la semaine de l'autre cours du report (la copie, ou la référence). */
const goToPostponedWeek = (event: EdtEvent) => {
  const index = weeks.value.findIndex((w) => w.id === event.postponement?.weekId);
  if (index >= 0) goToWeek(index);
};

/** Supprime la copie : la référence, dans l'autre semaine, redevient modifiable. */
const deletePostponedCopy = async (event: EdtEvent) => {
  placementError.value = null;
  try {
    await deleteEntry(event.id);
    await loadEventsForSelection();
  } catch (err) {
    placementError.value = errorMessage(err);
  }
};

const onStagingDragStart = (event: DragEvent, item: EdtEvent) => {
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/json', JSON.stringify(item));
    event.dataTransfer.setData('source', 'staging');
  }
  externalDraggedEvent.value = item;
};

const onStagingDragEnd = () => {
  externalDraggedEvent.value = null;
};

const openEditPopupForStagedEvent = (event: EdtEvent) => {
  calendarStore.showEditCalendarPopup(toEditPopupData(event));
};

/** Panneau de génération : ce que l'écran permet de faire d'un cours non placé. */
const reportPermissions = computed<ReportPermissions>(() => ({
  canShowWaitingZone: !isReaderOrExtended.value && !isTeacherView.value,
  canEdit: !isReaderOrExtended.value,
  canPostpone: !isReaderOrExtended.value && postponeTargets.value.length > 0,
}));

const stagingList = ref<HTMLElement | null>(null);
const highlightedStagedId = ref<number | null>(null);
let highlightTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Ouvre la zone d'attente (mode édition) si besoin, fait défiler jusqu'à la carte du cours et la
 * met en évidence un court instant.
 */
const revealStagedEvent = async (event: EdtEvent): Promise<HTMLElement | null> => {
  if (!isEditMode.value) isEditMode.value = true;
  await nextTick();
  const card =
    stagingList.value?.querySelector<HTMLElement>(`[data-staged-id="${event.id}"]`) ?? null;
  if (!card) return null;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  highlightedStagedId.value = event.id;
  clearTimeout(highlightTimer);
  highlightTimer = setTimeout(() => {
    highlightedStagedId.value = null;
  }, 1500);
  return card;
};

/** Amène la carte du cours et donne le focus à son sélecteur « Reporter à la semaine… ». */
const postponeFromReport = async (event: EdtEvent) => {
  const card = await revealStagedEvent(event);
  card?.querySelector<HTMLSelectElement>('[data-postpone-select]')?.focus({ preventScroll: true });
};

onBeforeUnmount(() => clearTimeout(highlightTimer));

const handleEventDrop = async ({ event: sourceEvent, day, time }: EventDropPayload) => {
  if (!isEditMode.value) {
    return;
  }

  if (!time || !day) {
    return;
  }

  try {
    await persistEventPlacement({
      eventId: sourceEvent.id,
      dayLabel: day,
      startTime: time,
    });
    await loadEventsForSelection();
  } catch (err) {
    console.error('Erreur lors du déplacement du créneau:', err);
  } finally {
    externalDraggedEvent.value = null;
  }
};

type Orientation = 'vertical' | 'horizontal';
interface OrientationOption {
  id: Orientation;
  label: string;
  description: string;
}

interface SchoolYear {
  id: number;
  name: string;
}

interface Week {
  id: number;
  name: string;
  week_number: number;
  startDate?: string | null;
  endDate?: string | null;
  /** Semaine réalisée : son emploi du temps ne se modifie plus. */
  isCompleted: boolean;
}

const loading = ref(false);
const events = ref<EdtEvent[]>([]);
const yearGroups = ref<EdtYearGroups[]>([]);
const selectedGroup = ref<string | null>(null);
const loadError = ref<string | null>(null);
const orientation = ref<Orientation>('vertical');
const exporting = ref(false);
const timetableWrapperRef = ref<HTMLElement | null>(null);
const exportError = ref<string | null>(null);
const PROMO_VALUE_REGEX = /^PROMO::(.+)$/;
const GROUP_VALUE_REGEX = /^GROUP::(\d+)$/;
const SUBGROUP_VALUE_REGEX = /^SUBGROUP::(\d+)$/;
const isExportingPdf = ref(false);
const generating = ref(false);
const regenerating = ref(false);
// Seul l'administrateur génère : les lecteurs et responsables ne suivent pas les générations.
const canGenerate = computed(() => !isReaderOrExtended.value);
const hasActiveServerGeneration = ref(false);
// Annulation : le lancement suivi par cette page (une fois toutes ses demandes déposées), ou ceux
// qui tournent sur le serveur
const cancellation = useCancelGeneration();
const followedBatchId = ref<string | null>(null);
const serverBatchIds = ref<string[]>([]);
const isGenerationBusy = computed(() =>
  computeGenerationBusy({
    canGenerate: canGenerate.value,
    followingLocally: generating.value || regenerating.value,
    runningOnServer: hasActiveServerGeneration.value,
  }),
);
let activeGenerationPollTimer: ReturnType<typeof setInterval> | null = null;
// Une réponse arrivée après le départ de la page ne doit pas relancer la relecture.
let isPageUnmounted = false;
const isGenerationLeaveWarningOpen = ref(false);
let resolveLeaveGuard: ((allow: boolean) => void) | null = null;

const stopActiveGenerationPolling = () => {
  if (activeGenerationPollTimer !== null) {
    clearInterval(activeGenerationPollTimer);
    activeGenerationPollTimer = null;
  }
};

const syncActiveGenerationForWeek = async (weekId: number | null) => {
  if (!weekId || !canGenerate.value || isPageUnmounted) {
    hasActiveServerGeneration.value = false;
    stopActiveGenerationPolling();
    return;
  }
  try {
    const generations = await getWeekGenerations(weekId);
    if (isPageUnmounted || selectedWeekId.value !== weekId) return;
    const running = hasRunningGeneration(generations);
    const wasBusy = hasActiveServerGeneration.value;
    hasActiveServerGeneration.value = running;
    serverBatchIds.value = runningBatchIds(generations);
    if (running) {
      if (activeGenerationPollTimer === null) {
        activeGenerationPollTimer = setInterval(() => {
          void syncActiveGenerationForWeek(selectedWeekId.value);
        }, 2000);
      }
    } else {
      stopActiveGenerationPolling();
      if (wasBusy && !(generating.value || regenerating.value)) {
        await loadEventsForSelection(true, weekId).catch(() => {});
      }
    }
  } catch {
    // Erreur de relecture ignorée : la suivante, ou un rechargement de la page, rattrapera l'état.
  }
};

/** Après confirmation : le suivi en cours voit l'annulation ; sinon on relit l'état du serveur. */
const confirmCancelGeneration = async () => {
  const cancelled = await cancellation.confirm();
  if (cancelled && !(generating.value || regenerating.value)) {
    await syncActiveGenerationForWeek(selectedWeekId.value);
  }
};

const confirmLeaveDuringGeneration = () => {
  isGenerationLeaveWarningOpen.value = false;
  resolveLeaveGuard?.(true);
  resolveLeaveGuard = null;
};

const cancelLeaveDuringGeneration = () => {
  isGenerationLeaveWarningOpen.value = false;
  resolveLeaveGuard?.(false);
  resolveLeaveGuard = null;
};

onBeforeRouteLeave(() => {
  if (!isGenerationBusy.value) return true;
  isGenerationLeaveWarningOpen.value = true;
  return new Promise<boolean>((resolve) => {
    resolveLeaveGuard = resolve;
  });
});

const handleBeforeUnloadDuringGeneration = (event: BeforeUnloadEvent) => {
  if (!isGenerationBusy.value) return;
  event.preventDefault();
  event.returnValue = '';
};

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnloadDuringGeneration);
});

onBeforeUnmount(() => {
  isPageUnmounted = true;
  window.removeEventListener('beforeunload', handleBeforeUnloadDuringGeneration);
  stopActiveGenerationPolling();
  resolveLeaveGuard?.(false);
  resolveLeaveGuard = null;
});
const generateError = ref<GenerationError | null>(null);
const generateSuccess = ref<string | null>(null);
const showConstraintsModal = ref(false);
// Contraintes impossibles pour la génération demandée, avec leur raison (case grisée).
const disabledGenerationConstraints = ref<Record<string, string>>({});
const isRegenerateMode = ref(false);
const selectedConstraints = ref<string[]>([]);
const schoolYears = ref<SchoolYear[]>([]);
const selectedSchoolYearIndex = ref(0);
const weeks = ref<Week[]>([]);
const selectedWeekIndex = ref(0);

const selectedSchoolYearId = computed(() => {
  return schoolYears.value[selectedSchoolYearIndex.value]?.id ?? null;
});

const selectedSchoolYearName = computed(() => {
  return schoolYears.value[selectedSchoolYearIndex.value]?.name ?? 'Aucune année';
});

const selectedWeekId = computed(() => {
  return weeks.value[selectedWeekIndex.value]?.id ?? null;
});

// Semaine réalisée : son emploi du temps ne se modifie plus (édition et génération désactivées).
// Seul un administrateur la marque ou la rouvre, à volonté.
const isWeekCompleted = computed(() => weeks.value[selectedWeekIndex.value]?.isCompleted ?? false);
const togglingCompletion = ref(false);

watch(isWeekCompleted, (completed) => {
  if (completed) isEditMode.value = false;
});

async function toggleWeekCompleted() {
  const week = weeks.value[selectedWeekIndex.value];
  if (!week || togglingCompletion.value) return;
  togglingCompletion.value = true;
  placementError.value = null;
  try {
    const updated = await setWeekCompleted(week.id, !week.isCompleted);
    week.isCompleted = updated.isCompleted;
  } catch (error) {
    placementError.value = errorMessage(error);
  } finally {
    togglingCompletion.value = false;
  }
}

watch(
  [selectedWeekId, canGenerate],
  ([weekId]) => {
    stopActiveGenerationPolling();
    hasActiveServerGeneration.value = false;
    void syncActiveGenerationForWeek(weekId);
  },
  { immediate: true },
);

/**
 * « Mêmes créneaux que la semaine précédente » n'a rien à reproduire en semaine 1, ni quand la
 * semaine précédente n'a aucun cours placé : la case est alors grisée dans la fenêtre des
 * contraintes. Vérifié à chaque ouverture, la semaine précédente ayant pu être générée entre-temps.
 */
const SAME_AS_PREVIOUS_WEEK = 'USE_PREF_SAME_AS_PREVIOUS_WEEK';

async function refreshDisabledGenerationConstraints() {
  const previous = previousWeek(weeks.value, weeks.value[selectedWeekIndex.value]);
  if (!previous) {
    disabledGenerationConstraints.value = {
      [SAME_AS_PREVIOUS_WEEK]: 'Pas de semaine précédente : c’est la première semaine de l’année.',
    };
    return;
  }
  try {
    const promotionIds = yearGroups.value.map((promotion) => promotion.id);
    const generated = await hasPlacedCourses(previous.id, promotionIds);
    disabledGenerationConstraints.value = generated
      ? {}
      : {
          [SAME_AS_PREVIOUS_WEEK]: `La semaine ${previous.week_number} n’a pas encore d’emploi du temps.`,
        };
  } catch (error) {
    // Sans réponse, on laisse la case disponible : le solveur ignore une semaine vide.
    console.error('Erreur lors de la vérification de la semaine précédente :', error);
    disabledGenerationConstraints.value = {};
  }
}

watch(showConstraintsModal, (visible) => {
  if (visible) void refreshDisabledGenerationConstraints();
});

const selectedWeekName = computed(() => {
  const week = weeks.value[selectedWeekIndex.value];
  if (!week) return 'Aucune semaine';
  if (week.startDate && week.endDate) {
    const formatDate = (iso: string) => {
      const parts = iso.split('-');
      return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
    };
    return `Semaine ${week.week_number} (${formatDate(week.startDate)} au ${formatDate(week.endDate)})`;
  }
  return `Semaine ${week.week_number}`;
});

const handlePreviousYear = () => {
  if (selectedSchoolYearIndex.value > 0) {
    selectedSchoolYearIndex.value--;
  }
};

const handleNextYear = () => {
  if (selectedSchoolYearIndex.value < schoolYears.value.length - 1) {
    selectedSchoolYearIndex.value++;
  }
};

const route = useRoute();
const router = useRouter();
/** Date du jour, lue une fois : la semaine en cours ne change pas pendant la consultation. */
const today = localIsoDate(new Date());
const currentWeek = computed(() => currentWeekIndex(weeks.value, today));
/**
 * Semaine demandée dans l'adresse (`?semaine=12`) : elle sert au chargement des semaines de
 * l'année affichée et s'oublie quand on change d'année.
 */
let requestedWeekNumber = weekNumberFromQuery(route.query.semaine);

/** Affiche les semaines d'une année, sur celle de l'adresse, sinon sur la semaine en cours. */
function applyWeeks(list: Week[]) {
  weeks.value = list;
  selectedWeekIndex.value = openingWeekIndex(list, today, requestedWeekNumber);
}

/** Va à la semaine choisie et la garde dans l'adresse : F5 ou un lien partagé la rouvrent. */
function goToWeek(index: number) {
  const week = weeks.value[index];
  if (!week) return;
  selectedWeekIndex.value = index;
  requestedWeekNumber = week.week_number;
  if (weekNumberFromQuery(route.query.semaine) !== week.week_number) {
    void router.replace({ query: { ...route.query, semaine: String(week.week_number) } });
  }
}

// Retour arrière, ou « EDT » dans le menu : l'adresse change sans que la page soit recréée.
watch(
  () => route.query.semaine,
  (value) => {
    requestedWeekNumber = weekNumberFromQuery(value);
    if (weeks.value.length === 0) return;
    const index = openingWeekIndex(weeks.value, today, requestedWeekNumber);
    if (index !== selectedWeekIndex.value) selectedWeekIndex.value = index;
  },
);

const { getHolidays } = useHolidaysService();
/** Vacances de l'année affichée : intercalaires de la liste des semaines. */
const vacations = ref<Vacation[]>([]);

async function loadVacations(yearId: number) {
  try {
    const holidays = await getHolidays(yearId);
    vacations.value = holidays
      .filter((holiday) => holiday.isVacation && holiday.isActive)
      .map(({ name, startDate, endDate }) => ({ name, startDate, endDate }));
  } catch (error) {
    // Sans elles, la liste s'affiche sans intercalaires.
    console.error('Erreur lors du chargement des vacances :', error);
    vacations.value = [];
  }
}

/** Repères de la liste : semaines où la promotion affichée (ou l'enseignant) a des cours. */
const weekMarkers = ref<Record<number, WeekMarker> | null>(null);
let markersRequest = 0;

async function loadWeekMarkers() {
  const request = ++markersRequest;
  if (isTeacherView.value) {
    weekMarkers.value = Object.fromEntries(
      teacherActiveWeekIds.value.map((id): [number, WeekMarker] => [id, 'placed']),
    );
    return;
  }
  const yearId = selectedSchoolYearId.value;
  const promotion = comparisonPromotion.value;
  weekMarkers.value = null;
  if (!yearId || !promotion) return;
  try {
    const counts = await getWeekEntryCounts(yearId, promotion.id);
    if (request !== markersRequest) return;
    weekMarkers.value = Object.fromEntries(
      counts
        .filter((count) => count.placed + count.waiting > 0)
        .map((count): [number, WeekMarker] => [
          count.weekId,
          count.waiting > 0 ? 'waiting' : 'placed',
        ]),
    );
  } catch (error) {
    // Les repères sont un plus : sans réponse, la liste s'affiche sans eux.
    if (request === markersRequest) {
      console.error('Erreur lors du chargement des repères des semaines :', error);
    }
  }
}

const checkCurrentTeacher = async (yearId?: number | null) => {
  const targetYearId = yearId ?? selectedSchoolYearId.value;
  if (!auth.user || !targetYearId) {
    currentTeacher.value = null;
    if (isTeacherView.value) {
      isTeacherView.value = false;
    }
    return;
  }
  isTeacherLoading.value = true;
  try {
    const res = await api.get<Teacher>(`/years/${targetYearId}/teachers/user/${auth.user.id}`, {
      cache: false,
    });
    currentTeacher.value = res.data;
  } catch {
    currentTeacher.value = null;
    if (isTeacherView.value) {
      isTeacherView.value = false;
    }
  } finally {
    isTeacherLoading.value = false;
  }
};

const teacherActiveWeekIds = ref<number[]>([]);

const toggleTeacherView = async () => {
  isTeacherView.value = !isTeacherView.value;
  if (isTeacherView.value) {
    isEditMode.value = false;
    if (currentTeacher.value && selectedSchoolYearId.value) {
      try {
        const res = await api.get<number[]>(
          `/years/${selectedSchoolYearId.value}/teachers/${currentTeacher.value.id}/active-weeks`,
          { cache: false, forceRefresh: true },
        );
        // On reste sur la semaine affichée, même sans cours : le message de semaine vide
        // donne les semaines où l'enseignant a cours.
        teacherActiveWeekIds.value = Array.isArray(res.data) ? res.data : [];
      } catch (err) {
        console.error('Erreur lors du chargement des semaines actives de l’enseignant:', err);
      }
    }
  }
  await loadEventsForSelection();
};

const otherActiveWeeksSummary = computed(() => {
  if (!isTeacherView.value || teacherActiveWeekIds.value.length === 0) {
    return null;
  }
  const currentId = selectedWeekId.value;
  const otherWeekIds = teacherActiveWeekIds.value.filter((id) => id !== currentId);
  if (otherWeekIds.length === 0) {
    return null;
  }
  const weekNumbers = otherWeekIds
    .map((id) => {
      const w = weeks.value.find((week) => week.id === id);
      return w ? `S${w.week_number}` : null;
    })
    .filter(Boolean);
  if (weekNumbers.length === 0) return null;
  return `Cours programmés pour cet enseignant en semaine : ${weekNumbers.join(', ')}`;
});

const emptyTimetableMessage = computed(() => {
  if (isTeacherView.value) {
    if (otherActiveWeeksSummary.value) {
      return `Aucun cours cette semaine pour cet enseignant (${otherActiveWeeksSummary.value}).`;
    }
    return 'Aucun cours programmé pour cet enseignant sur cette semaine.';
  }
  return 'Aucun créneau disponible pour la sélection actuelle.';
});

const activeGroup = computed({
  get: () => (isTeacherView.value ? null : selectedGroup.value),
  set: (val: string | null) => {
    isTeacherView.value = false;
    selectedGroup.value = val;
  },
});

const teacherBadgeLabel = computed(() => {
  if (!isTeacherView.value) return null;
  if (auth.user) {
    const acronym = currentTeacher.value?.acronym || auth.user.acronym;
    const acronymStr = acronym ? ` (${acronym})` : '';
    return `${auth.user.firstName} ${auth.user.lastName}${acronymStr}`;
  }
  return 'Mon emploi du temps';
});

onMounted(async () => {
  loading.value = true;
  loadError.value = null;

  try {
    if (!auth.isInitialized) {
      await auth.load();
    }
    const yearsResponse = await api.get('/years');
    schoolYears.value = Array.isArray(yearsResponse.data) ? yearsResponse.data : [];

    if (schoolYears.value.length > 0) {
      // L'EDT s'ouvre sur l'année la plus récente, comme les autres pages.
      selectedSchoolYearIndex.value = Math.max(0, latestYearIndex(schoolYears.value));
      const yearId = schoolYears.value[selectedSchoolYearIndex.value].id;
      const [groupsResponse, weeksResponse] = await Promise.all([
        getEdtGroups(yearId),
        getEdtWeeks(yearId),
        checkCurrentTeacher(yearId),
      ]);

      if (groupsResponse.data?.years) {
        yearGroups.value = groupsResponse.data.years;
      } else {
        yearGroups.value = [];
      }

      applyWeeks(Array.isArray(weeksResponse.data) ? weeksResponse.data : []);
    }
  } catch (error) {
    console.error('Erreur lors du chargement des données EDT:', error);
    loadError.value = 'Une erreur est survenue lors du chargement des emplois du temps.';
  } finally {
    loading.value = false;
  }
});

watch(selectedSchoolYearId, async (newYearId, oldYearId) => {
  if (newYearId) {
    // Changement d'année demandé : la semaine de l'adresse appartenait à l'autre année.
    if (oldYearId) requestedWeekNumber = null;
    void loadVacations(newYearId);
    try {
      const [groupsResponse, weeksResponse] = await Promise.all([
        getEdtGroups(newYearId),
        getEdtWeeks(newYearId),
        checkCurrentTeacher(newYearId),
      ]);

      if (groupsResponse.data?.years) {
        yearGroups.value = groupsResponse.data.years;
      } else {
        yearGroups.value = [];
      }

      applyWeeks(Array.isArray(weeksResponse.data) ? weeksResponse.data : []);
      if (oldYearId && route.query.semaine !== undefined) {
        const { semaine: _semaine, ...query } = route.query;
        void router.replace({ query });
      }
    } catch (error) {
      console.error('Erreur lors du chargement des groupes/semaines:', error);
      yearGroups.value = [];
      weeks.value = [];
    }
  } else {
    yearGroups.value = [];
    weeks.value = [];
    currentTeacher.value = null;
    isTeacherView.value = false;
  }
});

watch(
  () => auth.user,
  async () => {
    await checkCurrentTeacher();
  },
);

const findSelectedEntity = (selection: string | null) => {
  if (!selection) return null;

  const promoMatch = selection.match(PROMO_VALUE_REGEX);
  if (promoMatch) {
    const label = promoMatch[1];
    const year = yearGroups.value.find((y) => y.label === label || y.id.toString() === label);
    if (year) return { type: 'promotion', id: year.id };
  }

  const groupMatch = selection.match(GROUP_VALUE_REGEX);
  if (groupMatch) {
    const groupId = Number.parseInt(groupMatch[1], 10);
    for (const year of yearGroups.value) {
      const group = year.groups.find((g) => g.id === groupId && g.type === 'group');
      if (group) {
        return { type: 'group', id: groupId };
      }
    }
  }

  const subgroupMatch = selection.match(SUBGROUP_VALUE_REGEX);
  if (subgroupMatch) {
    const subgroupId = Number.parseInt(subgroupMatch[1], 10);
    for (const year of yearGroups.value) {
      const subgroup = year.groups.find((g) => g.id === subgroupId && g.type === 'subgroup');
      if (subgroup) {
        return { type: 'subgroup', id: subgroupId };
      }
    }
  }

  return null;
};

async function loadEventsForSelection(force = false, targetWeekId?: number) {
  if (!force && (generating.value || regenerating.value)) {
    return;
  }
  const currentWeekId = targetWeekId ?? selectedWeekId.value;
  if (!currentWeekId) {
    events.value = [];
    stagedEvents.value = [];
    return;
  }

  if (isTeacherView.value) {
    if (!currentTeacher.value) {
      events.value = [];
      stagedEvents.value = [];
      return;
    }

    if (
      teacherActiveWeekIds.value.length === 0 &&
      selectedSchoolYearId.value &&
      currentTeacher.value
    ) {
      try {
        const res = await api.get<number[]>(
          `/years/${selectedSchoolYearId.value}/teachers/${currentTeacher.value.id}/active-weeks`,
          { cache: false, forceRefresh: true },
        );
        teacherActiveWeekIds.value = Array.isArray(res.data) ? res.data : [];
      } catch (err) {
        console.error('Erreur lors du chargement des semaines actives de l’enseignant:', err);
      }
    }

    loading.value = true;
    try {
      const eventsResponse = await api.get<TimetableEntry[]>('/timetable-entries', {
        params: {
          weekId: currentWeekId,
          teacherId: currentTeacher.value.id,
        },
        cache: false,
        forceRefresh: true,
      });
      const allEvents = Array.isArray(eventsResponse.data) ? eventsResponse.data : [];
      const transformedEvents = allEvents.map(toLegacyEdtEvent).map(transformEdtEvent);
      events.value = transformedEvents.filter((event) => event.start_time);
      stagedEvents.value = transformedEvents.filter((event) => !event.start_time);
    } catch (error) {
      console.error('Erreur lors du chargement des événements enseignant:', error);
      events.value = [];
      stagedEvents.value = [];
    } finally {
      loading.value = false;
    }
    return;
  }

  const currentSelection = selectedGroup.value;
  const entity = findSelectedEntity(currentSelection);

  if (!entity) {
    events.value = [];
    stagedEvents.value = [];
    return;
  }

  loading.value = true;
  try {
    const params: Record<string, number> = {
      weekId: currentWeekId,
    };

    if (entity.type === 'promotion') {
      params.promotionId = entity.id;
    } else if (entity.type === 'group') {
      params.groupId = entity.id;
    } else if (entity.type === 'subgroup') {
      params.subgroupId = entity.id;
    }

    const eventsResponse = await api.get<TimetableEntry[]>('/timetable-entries', {
      params,
      cache: false,
      forceRefresh: true,
    });
    const allEvents = Array.isArray(eventsResponse.data) ? eventsResponse.data : [];
    const transformedEvents = allEvents.map(toLegacyEdtEvent).map(transformEdtEvent);
    events.value = transformedEvents.filter((event) => event.start_time);
    stagedEvents.value = transformedEvents.filter((event) => !event.start_time);
  } catch (error) {
    console.error('Erreur lors du chargement des événements:', error);
    events.value = [];
    stagedEvents.value = [];
  } finally {
    loading.value = false;
  }
  // Rechargées avec les cours : génération, déplacement et remise en attente passent tous ici.
  await Promise.all([loadWaitingCounts(), loadComparison()]);
}

async function loadWaitingCounts() {
  const weekId = selectedWeekId.value;
  if (!weekId) {
    waitingCounts.value = null;
    return;
  }
  try {
    waitingCounts.value = await getWaitingCounts(weekId);
  } catch (error) {
    console.error('Erreur lors du chargement des cours en attente :', error);
    waitingCounts.value = null;
  }
}

watch(
  [selectedWeekId, selectedGroup, isTeacherView],
  async ([weekId], [previousWeekId]) => {
    // Les messages de la sélection précédente ne concernent plus l'EDT affiché.
    generateError.value = null;
    generateSuccess.value = null;
    placementError.value = null;

    await loadEventsForSelection();

    // Une semaine sans EDT généré n'a rien à éditer : on quitte le mode édition,
    // sinon « Placer les cours en attente/absents » répond « Aucun cours à générer pour cette semaine ».
    const weekChanged = weekId !== previousWeekId;
    if (weekChanged && events.value.length === 0 && stagedEvents.value.length === 0) {
      isEditMode.value = false;
    }
  },
  { immediate: true },
);

watch(
  yearGroups,
  (groups) => {
    // Sans choix, l'EDT s'ouvre sur la première promotion entière (et non sur son premier groupe).
    if (!selectedGroup.value && groups.length > 0) {
      const firstYear = groups.find((year) => year.groups.length > 0) ?? groups[0];
      selectedGroup.value = buildPromoValue(firstYear.label);
    }
  },
  { immediate: true },
);

const isPromoSelection = computed(() => {
  if (isTeacherView.value || !selectedGroup.value) {
    return false;
  }

  return PROMO_VALUE_REGEX.test(selectedGroup.value);
});

const selectedPromoLabel = computed(() => {
  if (!isPromoSelection.value || !selectedGroup.value) {
    return null;
  }

  const matches = selectedGroup.value.match(PROMO_VALUE_REGEX);
  if (!matches) return null;
  const raw = matches[1];
  const year = yearGroups.value.find((y) => y.label === raw || y.id.toString() === raw);
  return year?.label ?? raw;
});

const selectedGroupId = computed(() => {
  if (isTeacherView.value || !selectedGroup.value || isPromoSelection.value) {
    return null;
  }

  const groupMatch = selectedGroup.value.match(GROUP_VALUE_REGEX);
  if (groupMatch) {
    return Number.parseInt(groupMatch[1], 10);
  }

  return null;
});

const selectedSubgroupId = computed(() => {
  if (isTeacherView.value || !selectedGroup.value || isPromoSelection.value) {
    return null;
  }

  const subgroupMatch = selectedGroup.value.match(SUBGROUP_VALUE_REGEX);
  if (subgroupMatch) {
    return Number.parseInt(subgroupMatch[1], 10);
  }

  return null;
});

const selectedPromoGroups = computed(() => {
  if (!isPromoSelection.value || !selectedPromoLabel.value) {
    return [];
  }

  const promo = yearGroups.value.find(
    (year) =>
      year.label === selectedPromoLabel.value || year.id.toString() === selectedPromoLabel.value,
  );

  return promo?.groups ?? [];
});

const filteredEvents = computed(() => {
  if (generating.value || regenerating.value) {
    return [];
  }
  return events.value;
});

const selectedGroupYearLabel = computed(() => {
  if (isTeacherView.value) {
    if (auth.user) {
      return `${auth.user.firstName} ${auth.user.lastName}`;
    }
    return 'Mon emploi du temps';
  }

  if (!selectedGroup.value) {
    return null;
  }

  if (isPromoSelection.value) {
    return (
      yearGroups.value.find(
        (year) =>
          year.label === selectedPromoLabel.value ||
          year.id.toString() === selectedPromoLabel.value,
      )?.label ?? null
    );
  }

  const groupId = selectedGroupId.value;
  const subgroupId = selectedSubgroupId.value;

  const container = yearGroups.value.find((year) => {
    if (groupId !== null) {
      return year.groups.some((g) => g.id === groupId && g.type === 'group');
    }
    if (subgroupId !== null) {
      return year.groups.some((g) => g.id === subgroupId && g.type === 'subgroup');
    }
    return false;
  });

  return container?.label ?? null;
});

const orientationOptions: OrientationOption[] = [
  {
    id: 'vertical',
    label: 'Vue verticale',
    description: 'Jours en colonnes',
  },
  {
    id: 'horizontal',
    label: 'Vue horizontale',
    description: 'Jours en lignes',
  },
];

function setOrientation(value: Orientation) {
  orientation.value = value;
}

// Vue compacte : la semaine ou toute la promotion tient plus facilement à l'écran (#286, #287).
const isCompact = ref(
  readCompactPreference(typeof window === 'undefined' ? undefined : window.localStorage),
);

function toggleCompact() {
  isCompact.value = !isCompact.value;
  saveCompactPreference(
    typeof window === 'undefined' ? undefined : window.localStorage,
    isCompact.value,
  );
}

// Prévu / EDT : le prévisionnel de la semaine comparé aux cours de la promotion affichée. Réservé à
// ceux qui préparent l'EDT (administrateur, responsable) ; un écart n'est qu'un avertissement.
const canCompare = computed(
  () => (auth.isAdmin || auth.user?.role === 'SUPERVISOR') && !isTeacherView.value,
);
const showComparison = ref(
  readComparisonPanelPreference(typeof window === 'undefined' ? undefined : window.localStorage),
);
const comparison = ref<WeekComparison | null>(null);
const comparisonLoading = ref(false);
const comparisonError = ref<string | null>(null);
let comparisonRequest = 0;

/** Promotion du public affiché : un groupe ou un sous-groupe montre le damier de sa promotion. */
const comparisonPromotion = computed<ComparisonPromotion | null>(() => {
  const entity = findSelectedEntity(selectedGroup.value);
  if (!entity) return null;
  const year = yearGroups.value.find((y) =>
    entity.type === 'promotion'
      ? y.id === entity.id
      : y.groups.some((g) => g.id === entity.id && g.type === entity.type),
  );
  if (!year) return null;
  const pick = (type: 'group' | 'subgroup') =>
    year.groups.filter((g) => g.type === type).map(({ id, name }) => ({ id, name }));
  return { id: year.id, name: year.label, groups: pick('group'), subgroups: pick('subgroup') };
});

function toggleComparison() {
  showComparison.value = !showComparison.value;
  saveComparisonPanelPreference(
    typeof window === 'undefined' ? undefined : window.localStorage,
    showComparison.value,
  );
}

async function loadComparison() {
  const request = ++comparisonRequest;
  const weekId = selectedWeekId.value;
  const promotion = comparisonPromotion.value;
  if (!canCompare.value || !weekId || !promotion) {
    comparison.value = null;
    comparisonError.value = null;
    return;
  }
  comparisonLoading.value = true;
  try {
    const { slots, entries } = await getWeekComparisonSources(weekId, promotion.id);
    if (request !== comparisonRequest) return;
    comparison.value = compareWeek(slots, entries, promotion);
    comparisonError.value = null;
  } catch (error) {
    if (request !== comparisonRequest) return;
    comparison.value = null;
    comparisonError.value = `Comparaison impossible : ${errorMessage(error)}`;
  } finally {
    if (request === comparisonRequest) comparisonLoading.value = false;
  }
}

const availableOrientations = computed(() => {
  if (!isTeacherView.value && isPromoSelection.value && selectedPromoGroups.value.length > 0) {
    return orientationOptions;
  }

  return orientationOptions.filter((option) => option.id === 'vertical');
});

watch(
  [availableOrientations, isPromoSelection],
  ([options, isPromo]) => {
    if (!options.some((option) => option.id === orientation.value)) {
      orientation.value = options[0]?.id ?? 'vertical';
      return;
    }

    if (isPromo && orientation.value !== 'horizontal') {
      orientation.value = 'horizontal';
    }
  },
  { immediate: true },
);

async function exportPdf() {
  exporting.value = true;
  exportError.value = null;
  isExportingPdf.value = true;

  try {
    await new Promise((resolve) => setTimeout(resolve, 200));

    const [{ default: html2canvas }, jspdfModule] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);
    const jsPDF =
      jspdfModule.jsPDF ??
      (jspdfModule as unknown as { default: typeof jspdfModule.jsPDF }).default;

    const gridElement =
      orientation.value === 'vertical'
        ? document.querySelector('.timetable-wrapper')
        : document.querySelector('.horizontal-timetable-wrapper');

    if (!gridElement) {
      throw new Error('Élément EDT non trouvé');
    }

    const legendElement = document.querySelector('.timetable-legend');
    const legendHtml = legendElement ? legendElement.outerHTML : '';

    const injectLegend = (clonedDoc: Document, container: HTMLElement) => {
      if (legendHtml) {
        const legendContainer = clonedDoc.createElement('div');
        legendContainer.innerHTML = legendHtml;
        const legend = legendContainer.firstElementChild as HTMLElement;
        if (legend) {
          legend.style.marginBottom = '1rem';
          legend.style.borderBottom = 'none';
          legend.style.paddingLeft = '0';

          const hiddenSm = legend.querySelectorAll<HTMLElement>('.hidden.sm\\:inline');
          hiddenSm.forEach((el) => {
            el.classList.remove('hidden');
            el.style.display = 'inline';
          });
          const smHidden = legend.querySelectorAll<HTMLElement>('.sm\\:hidden');
          smHidden.forEach((el) => {
            el.style.display = 'none';
          });
        }
        container.insertBefore(legendContainer, container.firstChild);
      }
    };

    let canvas;
    if (orientation.value === 'horizontal') {
      const scrollWidth = gridElement.scrollWidth;

      canvas = await html2canvas(gridElement as HTMLElement, {
        scale: 2.5,
        backgroundColor: '#ffffff',
        logging: false,
        width: scrollWidth,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        windowWidth: scrollWidth,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.querySelector(
            '.horizontal-timetable-wrapper',
          ) as HTMLElement;
          if (clonedElement) {
            clonedElement.style.overflow = 'visible';
            clonedElement.style.width = `${scrollWidth}px`;
            clonedElement.style.height = 'auto';
            clonedElement.style.maxWidth = 'none';
            clonedElement.style.display = 'block';

            injectLegend(clonedDoc, clonedElement);

            const lanes = clonedElement.querySelectorAll<HTMLElement>('.horizontal-row__lanes');
            lanes.forEach((lane) => {
              lane.style.backgroundImage =
                'linear-gradient(to right, rgba(203, 213, 225, 0.5) 1px, rgba(255, 255, 255, 0) 1px)';
              // L'export se fait toujours en vue normale (la vue compacte est désactivée pendant l'export)
              lane.style.backgroundSize = `${displaySizes(false).slotWidth}px 100%`;
            });

            const events = clonedElement.querySelectorAll<HTMLElement>('.horizontal-event');
            events.forEach((event) => {
              event.style.overflow = 'visible';
              event.style.whiteSpace = 'normal';
              event.style.wordWrap = 'break-word';
            });
          }
        },
      });
    } else {
      const scrollWidth = gridElement.scrollWidth;
      canvas = await html2canvas(gridElement as HTMLElement, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        width: scrollWidth,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        windowWidth: scrollWidth,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.querySelector('.timetable-wrapper') as HTMLElement;
          if (clonedElement) {
            clonedElement.style.overflow = 'visible';
            clonedElement.style.width = `${scrollWidth}px`;
            clonedElement.style.height = 'auto';
            clonedElement.style.maxWidth = 'none';
            clonedElement.style.maxHeight = 'none';
            clonedElement.style.display = 'block';

            injectLegend(clonedDoc, clonedElement);

            const events = clonedElement.querySelectorAll<HTMLElement>('.timetable-event');
            events.forEach((event) => {
              const originalHeight = event.style.height;
              event.style.overflow = 'visible';
              event.style.minHeight = originalHeight;
              event.style.height = 'auto';
              event.style.maxHeight = 'none';
            });

            const textElements = clonedElement.querySelectorAll<HTMLElement>(
              '.timetable-event__title, .timetable-event__info, .timetable-event__compact, .timetable-event__prof',
            );
            textElements.forEach((el) => {
              el.style.overflow = 'visible';
              el.style.maxHeight = 'none';
              el.style.whiteSpace = 'normal';
            });
          }
        },
      });
    }

    const imageData = canvas.toDataURL('image/png', 0.95);

    // La page prend le rapport de l'image (voir pdfLayout) : elle ne flotte plus au milieu d'une
    // page A4 vide (#331).
    const layout = pdfLayout(canvas.width, canvas.height);
    const pdf = new jsPDF({
      orientation: layout.orientation,
      unit: 'mm',
      format: layout.page,
      compress: true,
    });

    pdf.addImage(imageData, 'PNG', layout.x, layout.y, layout.width, layout.height);

    let filename = 'edt';
    if (isTeacherView.value && auth.user) {
      filename = `edt-enseignant-${auth.user.acronym || auth.user.lastName}`;
    } else if (isPromoSelection.value && selectedPromoLabel.value) {
      filename = `edt-promo-${selectedPromoLabel.value}`;
    } else if (selectedGroupId.value !== null) {
      const group = yearGroups.value
        .flatMap((y) => y.groups)
        .find((g) => g.id === selectedGroupId.value && g.type === 'group');
      if (group) filename = `edt-groupe-${group.name}`;
    } else if (selectedSubgroupId.value !== null) {
      const subgroup = yearGroups.value
        .flatMap((y) => y.groups)
        .find((g) => g.id === selectedSubgroupId.value && g.type === 'subgroup');
      if (subgroup) filename = `edt-subgroupe-${subgroup.name}`;
    }

    pdf.save(`${filename}.pdf`);
  } catch (error) {
    console.error("Erreur lors de l'export PDF:", error);
    exportError.value = 'Impossible de générer le PDF pour le moment. Veuillez réessayer.';
  } finally {
    isExportingPdf.value = false;
    exporting.value = false;
  }
}

const promoGroupStructure = computed(() => {
  if (!isPromoSelection.value) {
    return [];
  }

  const structureMap = new Map<string, string[]>();

  selectedPromoGroups.value.forEach((groupItem) => {
    const parent = extractParentGroup(groupItem.name);
    if (!structureMap.has(parent)) {
      structureMap.set(parent, []);
    }

    const list = structureMap.get(parent)!;
    if (!list.includes(groupItem.name)) {
      list.push(groupItem.name);
    }
  });

  return Array.from(structureMap.entries()).map(([group, subgroups]) => ({
    group,
    subgroups,
  }));
});

const headerSubtitle = computed(() => {
  const weekInfo = selectedWeekName.value;
  let base = '';
  if (isTeacherView.value) {
    const acronym = auth.user?.acronym ? ` (${auth.user.acronym})` : '';
    base = `Emploi du temps enseignant${acronym}`;
  } else if (isPromoSelection.value) {
    base = selectedPromoLabel.value
      ? `Promotion entière – ${selectedPromoLabel.value}`
      : 'Promotion entière';
  } else if (selectedGroupId.value !== null) {
    const group = yearGroups.value
      .flatMap((y) => y.groups)
      .find((g) => g.id === selectedGroupId.value && g.type === 'group');
    base = group ? `Emploi du temps du groupe ${group.name}` : 'Emploi du temps';
  } else if (selectedSubgroupId.value !== null) {
    const subgroup = yearGroups.value
      .flatMap((y) => y.groups)
      .find((g) => g.id === selectedSubgroupId.value && g.type === 'subgroup');
    base = subgroup ? `Emploi du temps du sous-groupe ${subgroup.name}` : 'Emploi du temps';
  }

  if (!base) return weekInfo;
  return `${base} · ${weekInfo}`;
});

function extractParentGroup(subgroup: string) {
  if (!subgroup) {
    return subgroup;
  }

  const match = subgroup.match(/^([A-Za-z]+\d+)/);

  if (match) {
    return match[1];
  }

  return subgroup.replace(/[A-Za-z]$/, '');
}

const PROMO_ROW_ORDER: Record<string, string[]> = {
  A1: ['G1', 'G1A', 'G1B', 'G2', 'G2A', 'G2B', 'G3', 'G3A', 'G3B'],
  A2: ['G4', 'G4A', 'G4B', 'G5', 'G5A', 'G5B'],
  A3: ['G7', 'G7A', 'G7B', 'G8', 'G8A'],
};

const groupRows = computed<GroupRow[]>(() => {
  if (!isPromoSelection.value || !selectedPromoLabel.value) {
    return [];
  }

  const promoLabel = selectedPromoLabel.value;
  const promo = yearGroups.value.find((year) => year.label === promoLabel);

  if (!promo) {
    return [];
  }

  const rows: GroupRow[] = [
    {
      id: `promotion-${promo.id ?? promoLabel}`,
      name: promoLabel,
      type: 'promotion',
      promotionId: promo.id,
    },
  ];

  const availableItems = selectedPromoGroups.value;
  const itemsByName = new Map(availableItems.map((item) => [item.name, item]));
  const orderedNames = PROMO_ROW_ORDER[promoLabel] ?? [];
  const addedKeys = new Set<string>();

  const pushRow = (item: EdtGroupItem | undefined) => {
    if (!item) {
      return;
    }

    const key = `${item.type}-${item.id}`;
    if (addedKeys.has(key)) {
      return;
    }

    rows.push({
      id: `${item.type}-${item.id}`,
      name: item.name,
      type: item.type,
      groupId: item.type === 'group' ? item.id : undefined,
      subgroupId: item.type === 'subgroup' ? item.id : undefined,
    });

    addedKeys.add(key);
  };

  orderedNames.forEach((name) => {
    const item = itemsByName.get(name);
    if (item) {
      pushRow(item);
    }
  });

  const sortedItems = [...availableItems].sort((a, b) => {
    return a.name.localeCompare(b.name, undefined, { numeric: true });
  });

  sortedItems.forEach((item) => pushRow(item));

  return rows;
});

function generateEdt() {
  if (isGenerationBusy.value || isWeekCompleted.value) return;

  if (!selectedSchoolYearId.value) {
    generateError.value = {
      count: 1,
      items: [{ slotInfo: 'Sélection', reason: 'Veuillez sélectionner une année scolaire.' }],
    };
    return;
  }

  if (!selectedWeekId.value) {
    generateError.value = {
      count: 1,
      items: [{ slotInfo: 'Sélection', reason: 'Veuillez sélectionner une semaine.' }],
    };
    return;
  }

  if (!yearGroups.value || yearGroups.value.length === 0) {
    generateError.value = {
      count: 1,
      items: [
        { slotInfo: 'Sélection', reason: 'Aucune promotion trouvée pour cette année scolaire.' },
      ],
    };
    return;
  }

  isRegenerateMode.value = false;
  showConstraintsModal.value = true;
}

function regenerateEdt() {
  if (isGenerationBusy.value || isWeekCompleted.value) return;

  if (!selectedSchoolYearId.value) {
    generateError.value = {
      count: 1,
      items: [{ slotInfo: 'Sélection', reason: 'Veuillez sélectionner une année scolaire.' }],
    };
    return;
  }

  if (!selectedWeekId.value) {
    generateError.value = {
      count: 1,
      items: [{ slotInfo: 'Sélection', reason: 'Veuillez sélectionner une semaine.' }],
    };
    return;
  }

  if (!yearGroups.value || yearGroups.value.length === 0) {
    generateError.value = {
      count: 1,
      items: [
        { slotInfo: 'Sélection', reason: 'Aucune promotion trouvée pour cette année scolaire.' },
      ],
    };
    return;
  }

  isRegenerateMode.value = true;
  showConstraintsModal.value = true;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Dernier état relu de la demande, pour distinguer « pas commencée » de « toujours en cours ». */
const derniereDemande = ref<Generation | null>(null);

interface GenerationSummaryPromo {
  promoLabel: string;
  placedCount: number;
  unplacedCount: number;
  solverStatus: string | null;
  solverStatusLabel: string | null;
  durationSeconds: number | null;
  objectiveValue: number | null;
  preferenceScores: Record<string, PreferenceScore> | null;
}

interface GenerationSummary {
  status: 'optimal' | 'meilleur trouvé dans le temps imparti' | 'aucune solution';
  statusRaw: string;
  totalDurationSeconds: number;
  totalPlaced: number;
  totalUnplaced: number;
  objectiveValue: number | null;
  promos: GenerationSummaryPromo[];
  aggregatedScores: Record<string, { name: string; score: number; count: number; unit?: string }>;
}

const generationSummary = ref<GenerationSummary | null>(null);
const showPreferenceDetails = ref(false);

interface PromoGenerationProgress {
  id: number;
  label: string;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELLED' | 'TIMEOUT';
}

const promoProgressList = ref<PromoGenerationProgress[]>([]);

const completedPromosCount = computed(() => {
  return promoProgressList.value.filter((p) => p.status === 'DONE').length;
});
const totalPromosCount = computed(() => {
  return promoProgressList.value.length || yearGroups.value.length || 3;
});

/**
 * Retire l'écran de génération et relit l'emploi du temps enregistré de la semaine. Une génération
 * qui échoue (solveur absent, délai dépassé, erreur) ne supprime rien : on affiche ce qui existe.
 */
async function showStoredTimetable(weekId: number) {
  generating.value = false;
  regenerating.value = false;
  await loadEventsForSelection(true, weekId).catch(() => {});
}

/**
 * Demande une génération et suit son avancement.
 *
 * L'API dépose une demande et répond aussitôt : c'est le worker qui résout, puis écrit les
 * cours placés. On relit donc la demande jusqu'à ce qu'elle soit terminée, au lieu d'attendre
 * une réponse qui ne viendrait pas avant plusieurs minutes.
 * Les emplois du temps n'apparaissent qu'une fois toutes les promotions traitées. Rien n'est jamais
 * supprimé ici : quand une génération échoue, l'écran relit ce que la base contient.
 * Seules les promotions cochées dans la fenêtre sont générées ; les autres gardent leur emploi du
 * temps.
 */
async function performGeneration(
  constraints: string[],
  promotionIds: number[],
  parameters: Partial<GenerationParameters> = {},
) {
  selectedConstraints.value = constraints;

  // Un avertissement, pas un blocage : avant de vider l'écran, on laisse le choix de continuer
  const checkedWeekId = selectedWeekId.value;
  if (
    checkedWeekId &&
    !(await generationCheck.confirmBeforeGenerating(checkedWeekId, promotionIds))
  ) {
    return;
  }

  const isRegenerate = isRegenerateMode.value;
  if (isRegenerate) {
    regenerating.value = true;
  } else {
    generating.value = true;
  }

  // Vider les créneaux : aucun EDT partiel ou obsolète ne doit apparaître pendant le calcul
  events.value = [];
  stagedEvents.value = [];

  generateError.value = null;
  generateSuccess.value = null;
  generationSummary.value = null;

  const weekId = selectedWeekId.value;
  const promotions = promotionsToGenerate(yearGroups.value, promotionIds);

  if (!weekId || promotions.length === 0) {
    generateError.value = {
      count: 1,
      items: [
        {
          slotInfo: 'Sélection',
          reason: 'Veuillez sélectionner une année scolaire et une semaine.',
        },
      ],
    };
    generating.value = false;
    regenerating.value = false;
    return;
  }

  // Initialiser la progression visuelle de chaque promotion
  promoProgressList.value = promotions.map((p) => ({
    id: p.id,
    label: p.label,
    status: 'PENDING',
  }));

  try {
    const constraintMap = buildConstraintMap(constraints);
    // Commun aux demandes de ce clic : on les annule ensemble
    const batchId = crypto.randomUUID();
    cancellation.error.value = null;

    // Déposer les demandes une par une, dans l'ordre des promotions (A1, A2, A3) : le worker les
    // traite dans leur ordre d'arrivée, et chaque promotion occupe des enseignants et des salles
    // pour les suivantes. Envoyées en même temps, elles arriveraient dans un ordre aléatoire.
    // On n'attend que l'enregistrement de chaque demande, pas la fin de son calcul.
    const createdResults: Array<{ promo: (typeof promotions)[number]; ticket: Generation }> = [];
    for (const promo of promotions) {
      const created = await api.post<Generation>('/generations', {
        weekId,
        promotionId: promo.id,
        // Régénérer conserve les cours déjà placés et complète autour.
        fromScratch: !isRegenerate,
        constraints: constraintMap,
        parameters,
        batchId,
      });
      createdResults.push({ promo, ticket: created.data });
    }
    // Le bouton n’apparaît qu’une fois tout déposé : une demande envoyée après une annulation lui
    // échapperait
    followedBatchId.value = batchId;

    // Suivre l'avancement de toutes les demandes
    const results = await Promise.all(
      createdResults.map(async ({ promo, ticket }) => {
        const { generation, lastStatus } = await followGeneration(ticket.id, promo.id);
        return { promo, generation, lastStatus };
      }),
    );

    if (results.some((r) => r.generation?.status === 'CANCELLED')) {
      await showStoredTimetable(weekId);
      generateSuccess.value =
        'Génération annulée : l’emploi du temps est revenu à son état d’avant.';
      return;
    }

    const hasAnyCompletedOrRunning = results.some(
      (r) => r.generation !== null || r.lastStatus === 'RUNNING',
    );
    const missingSolver =
      !hasAnyCompletedOrRunning && results.every((r) => r.lastStatus === 'PENDING');
    if (missingSolver) {
      await showStoredTimetable(weekId);
      generateError.value = {
        count: 0,
        items: [
          {
            slotInfo: 'Solveur absent',
            reason:
              "Personne n'a pris les demandes en charge : le solveur ne tourne pas. Lancez-le (voir solver/README.md), les demandes seront traitées.",
          },
        ],
      };
      return;
    }

    const timedOut = results.some((r) => r.generation === null);
    if (timedOut) {
      await showStoredTimetable(weekId);
      generateError.value = {
        count: 0,
        items: [
          {
            slotInfo: 'Calcul trop long',
            reason:
              "Le calcul a dépassé le délai d'attente de l'écran et se poursuit pour certaines promotions. L'emploi du temps affiché est celui déjà enregistré : rouvrez cet écran dans un moment pour voir le résultat.",
          },
        ],
      };
      return;
    }

    let totalPlaced = 0;
    const allErrors: GenerationErrorItem[] = [];

    for (const { promo, generation } of results) {
      if (!generation) continue;
      if (generation.status === 'FAILED') {
        if (
          generation.failureReason ===
          'Aucun créneau prévisionnel à placer pour cette promotion cette semaine.'
        ) {
          continue;
        }
        allErrors.push({
          slotInfo: `Promotion ${promo.label}`,
          reason: generation.failureReason ?? "La génération n'a pas abouti pour cette promotion.",
        });
        continue;
      }

      const placed = generation.placedCount ?? 0;
      totalPlaced += placed;

      const unplaced = generation.errors ?? [];
      for (const err of unplaced) {
        allErrors.push({
          slotInfo: `[${promo.label}] ${err.courseCode ? `${err.courseCode} (${err.group ?? ''})` : `Créneau #${err.slotId ?? '?'}`}`,
          reason: err.reason || err.code,
          course: {
            slotId: err.slotId,
            promoLabel: promo.label,
            courseCode: err.courseCode,
            group: err.group,
            courseType: err.courseType,
          },
        });
      }
    }

    // Aucun cours placé : on le dit, et l'écran relit ce que la base contient (rien n'est supprimé).
    if (totalPlaced === 0) {
      await showStoredTimetable(weekId);
      generateError.value = {
        count: allErrors.length,
        placed: 0,
        items:
          allErrors.length > 0
            ? allErrors
            : [{ slotInfo: 'Aucun cours placé', reason: 'Essayez avec moins de restrictions.' }],
      };
      return;
    }

    // Une promotion peut échouer sans emporter les autres : ses erreurs sont affichées plus bas, et
    // les promotions qui ont abouti gardent leur emploi du temps.
    const doneLabels = results
      .filter((r) => r.generation?.status === 'DONE')
      .map((r) => r.promo.label);
    const allDone = doneLabels.length === promotions.length;
    generateSuccess.value = allDone
      ? `${totalPlaced} cours placés pour l'ensemble des promotions (${doneLabels.join(', ')}).`
      : `${totalPlaced} cours placés pour les promotions terminées (${doneLabels.join(', ')}).`;

    // Construire le résumé détaillé de la résolution (statut CP-SAT, durée, scores par préférence)
    const validGenerations = results
      .map((r) => r.generation)
      .filter((g): g is Generation => g !== null && g.status === 'DONE');

    if (validGenerations.length > 0) {
      const promosSummary: GenerationSummaryPromo[] = results.map(({ promo, generation }) => ({
        promoLabel: promo.label,
        placedCount: generation?.placedCount ?? 0,
        unplacedCount: generation?.errors?.length ?? 0,
        solverStatus: generation?.solverStatus ?? null,
        solverStatusLabel: generation?.solverStatusLabel ?? null,
        durationSeconds: generation?.durationSeconds ?? null,
        objectiveValue: generation?.objectiveValue ?? null,
        preferenceScores: generation?.preferenceScores ?? null,
      }));

      let globalStatus: 'optimal' | 'meilleur trouvé dans le temps imparti' | 'aucune solution' =
        'optimal';
      if (totalPlaced === 0) {
        globalStatus = 'aucune solution';
      } else if (
        validGenerations.some(
          (g) => g.solverStatusLabel === 'meilleur trouvé dans le temps imparti',
        )
      ) {
        globalStatus = 'meilleur trouvé dans le temps imparti';
      } else if (validGenerations.every((g) => g.solverStatusLabel === 'optimal')) {
        globalStatus = 'optimal';
      } else {
        globalStatus =
          validGenerations[0]?.solverStatusLabel === 'optimal'
            ? 'optimal'
            : 'meilleur trouvé dans le temps imparti';
      }

      const totalDuration = validGenerations.reduce((sum, g) => sum + (g.durationSeconds ?? 0), 0);
      const totalObj = validGenerations.reduce((sum, g) => sum + (g.objectiveValue ?? 0), 0);

      const aggregatedScores: Record<
        string,
        { name: string; score: number; count: number; unit?: string }
      > = {};

      for (const g of validGenerations) {
        if (!g.preferenceScores) continue;
        for (const [key, pref] of Object.entries(g.preferenceScores)) {
          if (!aggregatedScores[key]) {
            aggregatedScores[key] = {
              name: pref.name,
              score: pref.score,
              count: pref.count ?? 0,
              unit: pref.unit,
            };
          } else {
            aggregatedScores[key].score += pref.score;
            aggregatedScores[key].count += pref.count ?? 0;
          }
        }
      }

      generationSummary.value = {
        status: globalStatus,
        statusRaw: validGenerations[0]?.solverStatus ?? 'DONE',
        totalDurationSeconds: Math.round(totalDuration * 10) / 10,
        totalPlaced,
        totalUnplaced: allErrors.length,
        objectiveValue: Math.round(totalObj),
        promos: promosSummary,
        aggregatedScores,
      };
    }

    // Afficher les cours qui n'ont pas pu être placés et qui vont dans la zone d'attente
    if (allErrors.length > 0) {
      generateError.value = {
        count: allErrors.length,
        placed: totalPlaced,
        items: allErrors,
      };
    }

    // Toutes les promotions sont traitées : on retire l'état de génération et on charge les emplois du temps de la semaine sélectionnée
    await showStoredTimetable(weekId);
  } catch (error) {
    await showStoredTimetable(weekId);
    generateError.value = {
      count: 1,
      items: [{ slotInfo: 'Erreur', reason: errorMessage(error) }],
    };
  } finally {
    generating.value = false;
    regenerating.value = false;
    followedBatchId.value = null;
    cancellation.dismiss();
  }
}

/**
 * Relit la demande jusqu'à ce qu'elle aboutisse. Renvoie null si elle tourne encore au bout du
 * délai d'attente : le travail continue côté serveur, seul l'écran cesse d'attendre.
 */
async function followGeneration(
  id: number,
  promoId?: number,
): Promise<{ generation: Generation | null; lastStatus: string | null }> {
  const deadline = Date.now() + TIMETABLE_GENERATION_TIMEOUT;
  let lastStatus: string | null = null;
  while (Date.now() < deadline) {
    const { data } = await api.get<Generation>(`/generations/${id}`);
    lastStatus = data.status;
    derniereDemande.value = data;
    if (promoId) {
      const item = promoProgressList.value.find((p) => p.id === promoId);
      if (item) {
        if (
          data.status === 'FAILED' &&
          data.failureReason ===
            'Aucun créneau prévisionnel à placer pour cette promotion cette semaine.'
        ) {
          item.status = 'DONE';
        } else {
          item.status = data.status || 'RUNNING';
        }
      }
    }
    if (data.status === 'DONE' || data.status === 'FAILED' || data.status === 'CANCELLED') {
      return { generation: data, lastStatus: data.status };
    }
    await wait(1500);
  }
  if (promoId) {
    const item = promoProgressList.value.find((p) => p.id === promoId);
    if (item) {
      item.status = 'TIMEOUT';
    }
  }
  return { generation: null, lastStatus };
}
</script>

<template>
  <MainLayout>
    <NyanOverlay :actif="generating || regenerating" />
    <ConstraintsModal
      :show="showConstraintsModal"
      :promotions="yearGroups"
      :disabled-constraints="disabledGenerationConstraints"
      @close="showConstraintsModal = false"
      @generate="performGeneration"
    />
    <div class="flex h-full flex-col gap-6">
      <GroupSelector
        v-model="activeGroup"
        :years="yearGroups"
        :loading="loading"
        :waiting-counts="waitingCounts"
        :custom-badge="teacherBadgeLabel"
        :class="{ 'pointer-events-none opacity-60': generating || regenerating }"
      >
        <template #actions>
          <Filter
            v-if="schoolYears.length > 0"
            :selected-item-name="selectedSchoolYearName"
            :has-border="true"
            @previous="handlePreviousYear"
            @next="handleNextYear"
          />
          <WeekPicker
            v-if="weeks.length > 0"
            :model-value="selectedWeekIndex"
            :weeks="weeks"
            :label="selectedWeekName"
            :current-index="currentWeek"
            :vacations="vacations"
            :markers="weekMarkers"
            :teacher-markers="isTeacherView"
            @update:model-value="goToWeek"
            @open="loadWeekMarkers"
          />
        </template>
      </GroupSelector>

      <div
        v-if="loadError"
        class="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700"
      >
        {{ loadError }}
      </div>

      <section v-else class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header
          class="flex flex-col gap-4 border-b border-slate-200 p-4 sm:p-6 xl:flex-row xl:items-center xl:justify-between"
        >
          <div>
            <h2 class="text-lg sm:text-xl font-semibold text-slate-800">
              {{ selectedGroupYearLabel ?? 'Emploi du temps' }} — {{ selectedWeekName }}
            </h2>
            <p v-if="headerSubtitle" class="text-xs sm:text-sm text-slate-500">
              {{ headerSubtitle }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 sm:gap-3">
            <span
              v-if="isWeekCompleted"
              class="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900"
              >Semaine réalisée</span
            >
            <button
              v-if="!isReaderOrExtended && !isTeacherView && !isWeekCompleted"
              class="edit-mode-button"
              :class="{ 'edit-mode-button--active': isEditMode }"
              @click="toggleEditMode"
            >
              <div class="flex items-center gap-2">
                <span v-if="isEditMode">Mode Édition Actif</span>
                <span v-else>Activer Édition</span>
              </div>
            </button>
            <button
              v-if="auth.isAdmin && weeks.length > 0"
              type="button"
              class="edit-mode-button"
              :disabled="togglingCompletion"
              :aria-pressed="isWeekCompleted"
              @click="toggleWeekCompleted"
            >
              {{ isWeekCompleted ? 'Rouvrir la semaine' : 'Marquer la semaine réalisée' }}
            </button>
            <div
              v-if="!isTeacherView && availableOrientations.length > 1"
              class="flex gap-1.5 sm:gap-2"
            >
              <button
                v-for="option in availableOrientations"
                :key="option.id"
                type="button"
                class="orientation-button"
                :class="{
                  'orientation-button--active': orientation === option.id,
                }"
                @click="setOrientation(option.id)"
              >
                <span class="text-xs sm:text-sm font-semibold">
                  {{ option.label }}
                </span>
                <span class="hidden text-xs opacity-70 md:block">
                  {{ option.description }}
                </span>
              </button>
            </div>
            <button
              v-if="currentTeacher"
              type="button"
              class="teacher-view-button text-xs sm:text-sm px-3 py-2"
              :class="{ 'teacher-view-button--active': isTeacherView }"
              @click="toggleTeacherView"
            >
              <span v-if="isTeacherView">Vue par groupe</span>
              <span v-else>Mon emploi du temps</span>
            </button>
            <button
              type="button"
              class="orientation-button"
              :class="{ 'orientation-button--active': isCompact }"
              :aria-pressed="isCompact"
              title="Rapproche les créneaux pour voir plus de choses à l'écran ; le détail reste au survol"
              @click="toggleCompact"
            >
              <span class="text-xs sm:text-sm font-semibold">Vue compacte</span>
              <span class="hidden text-xs opacity-70 md:block">Tout voir d'un coup d'œil</span>
            </button>
            <button
              v-if="canCompare"
              type="button"
              class="export-button comparison-button text-xs sm:text-sm px-3 py-2"
              :class="{ 'comparison-button--open': showComparison }"
              :aria-expanded="showComparison"
              aria-controls="week-comparison-panel"
              :title="
                comparison
                  ? `${comparison.gapCount} case(s) du prévisionnel en écart avec l'EDT`
                  : undefined
              "
              @click="toggleComparison"
            >
              Prévu / EDT
              <span
                v-if="comparison"
                class="comparison-count"
                :class="{ 'comparison-count--none': comparison.gapCount === 0 }"
              >
                {{ comparison.gapCount }}
              </span>
            </button>
            <button
              type="button"
              class="export-button text-xs sm:text-sm px-3 py-2"
              :disabled="exporting"
              @click="exportPdf"
            >
              <span v-if="!exporting">Exporter en PDF</span>
              <span v-else>Export en cours…</span>
            </button>
            <button
              v-if="!isReaderOrExtended && isEditMode && !isTeacherView"
              type="button"
              class="add-slot-button text-xs sm:text-sm px-3 py-2"
              @click="openAddSlotPopup"
            >
              + Ajouter un cours
            </button>
            <button
              v-if="!isReaderOrExtended && !isTeacherView && !isWeekCompleted"
              type="button"
              class="generate-button text-xs sm:text-sm px-3 py-2"
              :disabled="isGenerationBusy || !selectedSchoolYearId || !selectedWeekId"
              @click="generateEdt"
            >
              <span v-if="!isGenerationBusy">Générer l'EDT</span>
              <span v-else>Génération en cours…</span>
            </button>
            <button
              v-if="
                canGenerate &&
                !isTeacherView &&
                !(generating || regenerating) &&
                hasActiveServerGeneration &&
                serverBatchIds.length > 0
              "
              type="button"
              class="cancel-generation-button text-xs sm:text-sm px-3 py-2"
              :disabled="cancellation.cancelling.value"
              @click="cancellation.ask(serverBatchIds)"
            >
              Annuler la génération
            </button>
          </div>
        </header>

        <p
          v-if="cancellation.error.value"
          role="alert"
          class="border-b border-rose-100 bg-rose-50 px-6 py-3 text-sm text-rose-700"
        >
          {{ cancellation.error.value }}
        </p>

        <p
          v-if="exportError"
          class="border-b border-rose-100 bg-rose-50 px-6 py-3 text-sm text-rose-700"
        >
          {{ exportError }}
        </p>

        <!-- Cours non placés et erreurs de la dernière génération -->
        <GenerationReport
          v-if="generateError"
          :error="generateError"
          :staged-events="stagedEvents"
          :permissions="reportPermissions"
          @close="generateError = null"
          @edit="openEditPopupForStagedEvent"
          @show="revealStagedEvent"
          @postpone="postponeFromReport"
        />

        <!-- Bilan enrichi de la génération (statut CP-SAT, durée, score par préférence) -->
        <div
          v-if="generationSummary"
          class="border-b border-indigo-100 bg-gradient-to-r from-slate-50 via-indigo-50/20 to-slate-50 px-6 py-4"
        >
          <div class="flex flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-3">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider"
                  :class="{
                    'border border-emerald-300 bg-emerald-100 text-emerald-800':
                      generationSummary.status === 'optimal',
                    'border border-sky-300 bg-sky-100 text-sky-800':
                      generationSummary.status === 'meilleur trouvé dans le temps imparti',
                    'border border-rose-300 bg-rose-100 text-rose-800':
                      generationSummary.status === 'aucune solution',
                  }"
                >
                  <span
                    class="h-2 w-2 rounded-full"
                    :class="{
                      'bg-emerald-500': generationSummary.status === 'optimal',
                      'bg-sky-500':
                        generationSummary.status === 'meilleur trouvé dans le temps imparti',
                      'bg-rose-500': generationSummary.status === 'aucune solution',
                    }"
                  />
                  {{ generationSummary.status }}
                </span>

                <span class="text-xs text-slate-600">
                  Durée :
                  <strong class="text-slate-800"
                    >{{ generationSummary.totalDurationSeconds }}s</strong
                  >
                </span>

                <span class="text-xs text-slate-600">
                  Cours :
                  <strong class="text-slate-800">{{ generationSummary.totalPlaced }} placés</strong>
                  <template v-if="generationSummary.totalUnplaced > 0">
                    (
                    <span class="font-medium text-amber-700">
                      {{ generationSummary.totalUnplaced }} non placé{{
                        generationSummary.totalUnplaced > 1 ? 's' : ''
                      }}
                    </span>
                    )
                  </template>
                </span>

                <span
                  v-if="generationSummary.objectiveValue !== null"
                  class="text-xs text-slate-500"
                >
                  Score global :
                  <strong class="text-slate-700">{{ generationSummary.objectiveValue }}</strong>
                </span>
              </div>

              <div class="flex items-center gap-3">
                <button
                  v-if="Object.keys(generationSummary.aggregatedScores).length > 0"
                  type="button"
                  class="text-xs font-medium text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
                  @click="showPreferenceDetails = !showPreferenceDetails"
                >
                  {{
                    showPreferenceDetails
                      ? 'Masquer le score par préférence'
                      : 'Afficher le score par préférence'
                  }}
                </button>
                <button
                  type="button"
                  class="text-sm text-slate-400 hover:text-slate-600"
                  title="Fermer ce bilan"
                  @click="generationSummary = null"
                >
                  ✕
                </button>
              </div>
            </div>

            <!-- Détail des scores par préférence -->
            <div
              v-if="
                showPreferenceDetails && Object.keys(generationSummary.aggregatedScores).length > 0
              "
              class="mt-1 rounded-lg border border-slate-200 bg-white/90 p-3 shadow-xs"
            >
              <div class="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                <h4 class="text-xs font-semibold tracking-wider text-slate-600 uppercase">
                  Score par préférence
                </h4>
                <span class="text-xs text-ink-muted">Score de 0 = 100% satisfaite</span>
              </div>

              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <div
                  v-for="(pref, key) in generationSummary.aggregatedScores"
                  :key="key"
                  class="flex items-center justify-between rounded-md border p-2 text-xs"
                  :class="
                    pref.score === 0
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                      : 'border-amber-200 bg-amber-50/60 text-amber-900'
                  "
                >
                  <div class="flex flex-col pr-2">
                    <span class="text-xs leading-tight font-medium">{{ pref.name }}</span>
                    <span v-if="pref.unit && pref.count > 0" class="text-xs opacity-80">
                      {{ pref.count }} {{ pref.unit }}
                    </span>
                  </div>
                  <span
                    class="rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
                    :class="
                      pref.score === 0
                        ? 'bg-emerald-200/80 text-emerald-800'
                        : 'bg-amber-200/80 text-amber-800'
                    "
                  >
                    {{ pref.score === 0 ? '✓ 0' : `+${pref.score}` }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p
          v-if="generateSuccess && !generationSummary"
          class="border-b border-green-100 bg-green-50 px-6 py-3 text-sm text-green-700"
        >
          {{ generateSuccess }}
        </p>

        <p
          v-if="placementError"
          class="border-b border-amber-100 bg-amber-50 px-6 py-3 text-sm text-amber-900"
        >
          {{ placementError }}
        </p>

        <div class="timetable-legend border-b border-slate-200 px-6 py-4">
          <ul class="flex flex-wrap gap-3 text-xs text-slate-600">
            <li v-for="item in legendItems" :key="item.key" class="flex items-center gap-2">
              <span
                class="inline-flex h-3 w-3 rounded-sm border border-slate-300"
                :style="{ backgroundColor: item.color }"
              />
              <span class="hidden sm:inline">{{ item.label }}</span>
              <span class="sm:hidden">{{ item.short }}</span>
            </li>
          </ul>
        </div>

        <!-- Hors de `.timetable-legend` : l'export PDF reprend cette légende-là, pas celle-ci. -->
        <div v-if="isEditMode" class="border-b border-slate-200 px-6 py-3">
          <ul class="flex flex-wrap gap-4 text-xs text-slate-600">
            <li class="flex items-center gap-2">
              <span
                class="inline-flex h-3 w-4 rounded-sm border-2"
                style="
                  background-color: rgba(34, 197, 94, 0.15);
                  border-color: rgba(34, 197, 94, 0.6);
                "
              />
              Placement possible
            </li>
            <li class="flex items-center gap-2">
              <span
                class="inline-flex h-3 w-4 rounded-sm border-2 border-dashed"
                style="
                  background-color: rgba(245, 158, 11, 0.15);
                  border-color: rgba(245, 158, 11, 0.7);
                "
              />
              Possible après confirmation (une règle est enfreinte)
            </li>
          </ul>
        </div>

        <div
          ref="timetableWrapperRef"
          class="rounded-b-2xl bg-white p-3 sm:p-5 flex flex-col xl:flex-row gap-4 sm:gap-6"
          :class="{
            'timetable-export--landscape': isExportingPdf && orientation === 'horizontal',
          }"
        >
          <!-- Écran de progression pendant la génération : aucun EDT n'apparaît tant que toutes les promotions ne sont pas traitées -->
          <div
            v-if="generating || regenerating"
            class="flex-1 flex flex-col items-center justify-center py-20 px-6 bg-slate-50/80 rounded-xl border border-slate-200 text-center"
          >
            <!-- Animation Spinner -->
            <div class="relative mb-6 flex items-center justify-center">
              <div
                class="h-16 w-16 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"
              />
              <div class="absolute h-8 w-8 rounded-full bg-indigo-50" />
            </div>

            <h3 class="text-lg font-bold text-slate-800 mb-1">
              {{
                regenerating
                  ? 'Placement des cours en attente en cours…'
                  : "Génération de l'emploi du temps en cours…"
              }}
            </h3>
            <p class="text-sm text-slate-500 max-w-md mb-6">
              Les emplois du temps apparaîtront uniquement lorsque toutes les promotions seront
              traitées.
            </p>

            <!-- Barre de progression -->
            <div class="w-full max-w-md bg-slate-200 rounded-full h-2.5 mb-6 overflow-hidden">
              <div
                class="bg-indigo-600 h-2.5 rounded-full transition-all duration-500 ease-out"
                :style="{
                  width: `${totalPromosCount > 0 ? (completedPromosCount / totalPromosCount) * 100 : 0}%`,
                }"
              />
            </div>

            <!-- Cartes des promotions -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-lg">
              <div
                v-for="promo in promoProgressList"
                :key="promo.id"
                class="flex flex-col items-center p-3 rounded-lg border text-xs transition-all duration-300"
                :class="{
                  'border-emerald-300 bg-emerald-50 text-emerald-900 shadow-xs':
                    promo.status === 'DONE',
                  'border-indigo-300 bg-indigo-50 text-indigo-900 animate-pulse shadow-xs':
                    promo.status === 'RUNNING',
                  'border-rose-300 bg-rose-50 text-rose-900':
                    promo.status === 'FAILED' || promo.status === 'TIMEOUT',
                  'border-slate-200 bg-white text-slate-600': promo.status === 'PENDING',
                }"
              >
                <span class="font-bold text-sm mb-1">{{ promo.label }}</span>
                <span
                  v-if="promo.status === 'DONE'"
                  class="inline-flex items-center gap-1 font-semibold text-emerald-700"
                >
                  <span class="h-2 w-2 rounded-full bg-emerald-500" /> Prêt ✓
                </span>
                <span
                  v-else-if="promo.status === 'RUNNING'"
                  class="inline-flex items-center gap-1 font-semibold text-indigo-700"
                >
                  <span class="h-2 w-2 rounded-full bg-indigo-500 animate-ping" /> En calcul…
                </span>
                <span
                  v-else-if="promo.status === 'FAILED'"
                  class="inline-flex items-center gap-1 font-semibold text-rose-700"
                >
                  <span class="h-2 w-2 rounded-full bg-rose-500" /> Échec
                </span>
                <span
                  v-else-if="promo.status === 'TIMEOUT'"
                  class="inline-flex items-center gap-1 font-semibold text-amber-700"
                >
                  <span class="h-2 w-2 rounded-full bg-amber-500" /> Délai dépassé
                </span>
                <span
                  v-else-if="promo.status === 'CANCELLED'"
                  class="inline-flex items-center gap-1 font-semibold text-slate-500"
                >
                  <span class="h-2 w-2 rounded-full bg-slate-400" /> Annulée
                </span>
                <span v-else class="inline-flex items-center gap-1 text-slate-400">
                  <span class="h-2 w-2 rounded-full bg-slate-300" /> En attente
                </span>
              </div>
            </div>

            <button
              v-if="followedBatchId"
              type="button"
              class="cancel-generation-button mt-6 text-sm px-4 py-2"
              :disabled="cancellation.cancelling.value"
              @click="cancellation.ask([followedBatchId])"
            >
              {{ cancellation.cancelling.value ? 'Annulation…' : 'Annuler la génération' }}
            </button>
          </div>

          <div
            v-else
            class="flex-1 min-w-0 overflow-x-auto"
            :class="{ 'week-frozen': isWeekCompleted }"
          >
            <TimetableGrid
              v-if="orientation === 'vertical'"
              :events="filteredEvents"
              :highlighted-group="isTeacherView ? null : selectedGroup"
              :title="selectedGroupYearLabel ?? 'Emploi du temps'"
              :is-edit-mode="isEditMode && !isTeacherView"
              :compact="isCompact && !isExportingPdf"
              :frozen="isWeekCompleted"
              :is-exporting="isExportingPdf"
              :external-dragged-event="externalDraggedEvent"
              :group-rows="groupRows"
              :empty-message="emptyTimetableMessage"
              @event-drop="handleEventDrop"
              @placement-refused="showPlacementRefusal"
              @refresh="loadEventsForSelection"
            />
            <HorizontalTimetableGrid
              v-else
              :events="filteredEvents"
              :group-structure="promoGroupStructure"
              :promo-label="selectedPromoLabel ?? undefined"
              :group-rows="groupRows"
              :is-exporting="isExportingPdf"
              :compact="isCompact"
              :frozen="isWeekCompleted"
              :is-edit-mode="isEditMode && !isTeacherView"
              :external-dragged-event="externalDraggedEvent"
              :empty-message="emptyTimetableMessage"
              @event-drop="handleEventDrop"
              @placement-refused="showPlacementRefusal"
              @refresh="loadEventsForSelection"
            />
          </div>

          <ComparisonPanel
            v-if="canCompare && showComparison && !isExportingPdf"
            :comparison="comparison"
            :subtitle="`${comparisonPromotion?.name ?? ''} · ${selectedWeekName}`"
            :loading="comparisonLoading"
            :error="comparisonError"
            @close="toggleComparison"
          />

          <div
            v-if="isEditMode && !isTeacherView"
            class="w-full xl:w-72 xl:border-l border-t xl:border-t-0 border-slate-200 pt-4 xl:pt-0 xl:pl-6 flex flex-col gap-4 transition-all duration-300 flex-shrink-0"
            @dragover.prevent
            @drop="onDropToStaging"
          >
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-slate-700">Zone d'attente</h3>
              <span class="text-xs bg-slate-100 px-2 py-1 rounded-full text-slate-600">{{
                stagedEvents.length
              }}</span>
            </div>

            <!-- Bouton « Placer les cours en attente/absents » : relance la génération en complétant -->
            <button
              type="button"
              class="regenerate-button"
              :disabled="
                isGenerationBusy ||
                !selectedSchoolYearId ||
                !selectedWeekId ||
                isWeekCompleted ||
                stagedEvents.length === 0
              "
              @click="regenerateEdt"
            >
              <span>Placer les cours en attente/absents</span>
            </button>

            <div
              ref="stagingList"
              class="flex-1 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 p-3 min-h-[300px] flex flex-col gap-3 overflow-y-auto"
            >
              <div
                v-if="stagedEvents.length === 0"
                class="flex flex-col items-center justify-center h-32 text-ink-muted text-sm text-center italic"
              >
                <p>Glissez des cours ici pour<br />les mettre en attente</p>
              </div>

              <div
                v-for="(event, idx) in stagedEvents"
                :key="idx"
                :draggable="!isFrozenReference(event)"
                :data-staged-id="event.id"
                class="bg-white p-3 rounded-lg shadow-sm border border-l-4 border-slate-200 hover:shadow-md transition-shadow group relative"
                :style="{ borderLeftColor: stagedEventColors(event).border }"
                :class="[
                  isFrozenReference(event) ? 'opacity-60' : 'cursor-move',
                  highlightedStagedId === event.id && 'ring-2 ring-brand-ink ring-offset-2',
                ]"
                @dragstart="!isFrozenReference(event) && onStagingDragStart($event, event)"
                @dragend="onStagingDragEnd"
                @dblclick.stop="!isFrozenReference(event) && openEditPopupForStagedEvent(event)"
              >
                <!-- En bas à droite pour ne pas recouvrir le type du cours, et toujours visible
                     pour rester accessible au clavier et au toucher (maquette). -->
                <button
                  v-if="!isFrozenReference(event)"
                  type="button"
                  class="absolute bottom-1.5 right-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
                  title="Modifier le créneau"
                  aria-label="Modifier le créneau"
                  @click.stop="openEditPopupForStagedEvent(event)"
                >
                  <Pencil :size="14" />
                </button>
                <div class="flex justify-between items-start mb-2">
                  <span class="font-bold text-slate-800 text-sm">{{
                    event.teaching?.title ?? 'Sans titre'
                  }}</span>
                  <span
                    class="badge-course flex-none"
                    :style="{
                      backgroundColor: stagedEventColors(event).background,
                      borderLeftColor: stagedEventColors(event).border,
                    }"
                    >{{ event.type ?? 'N/A' }}</span
                  >
                </div>
                <div class="text-xs text-slate-600 mb-1">
                  <span class="font-medium">Prof:</span>
                  {{
                    event.is_autonomous
                      ? '-'
                      : event.teachers?.map((t) => t.user?.acronym).join(', ') || 'Non assigné'
                  }}
                </div>
                <div class="text-xs text-slate-600 mb-1">
                  <span class="font-medium">Salle:</span> {{ event.salle || 'Non assignée' }}
                </div>
                <div class="text-xs text-slate-600 mb-2">
                  <span class="font-medium">Durée:</span>
                  {{ durationLabel(event.duration, Boolean(event.is_evaluation)) }}
                </div>
                <p
                  v-if="event.unplaced_reason"
                  class="text-xs text-amber-800 bg-amber-50 rounded px-1.5 py-1 mb-2"
                  title="Motif donné par la dernière génération"
                >
                  {{ event.unplaced_reason }}
                </p>
                <div class="text-xs text-slate-500 flex gap-1 flex-wrap pr-8">
                  <span
                    v-for="g in Array.isArray(event.cible) ? event.cible : [event.cible]"
                    :key="g"
                    class="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-medium"
                    >{{ g }}</span
                  >
                </div>

                <!-- Report vers une autre semaine : référence gelée, copie, ou cours reportable.
                     Marge à droite : le crayon « Modifier » est dans le coin inférieur droit. -->
                <div
                  v-if="event.postponement"
                  class="mt-2 mr-9 text-xs text-violet-800 bg-violet-50 rounded px-1.5 py-1 flex flex-col gap-1"
                >
                  <span>
                    {{
                      event.postponement.role === 'REFERENCE'
                        ? `Reporté en ${event.postponement.weekName} (gelé tant que la copie existe)`
                        : `Reporté depuis ${event.postponement.weekName}`
                    }}
                  </span>
                  <!-- Une fois la copie placée, où la retrouver dans la semaine de report -->
                  <span v-if="postponedPlacementLabel(event.postponement)" class="font-medium">
                    {{ postponedPlacementLabel(event.postponement) }}
                  </span>
                  <div class="flex gap-2 flex-wrap">
                    <button
                      type="button"
                      class="underline hover:no-underline"
                      @click.stop="goToPostponedWeek(event)"
                    >
                      {{
                        event.postponement.role === 'REFERENCE'
                          ? 'Aller à la copie'
                          : 'Aller à la référence'
                      }}
                    </button>
                    <button
                      v-if="event.postponement.role === 'COPY'"
                      type="button"
                      class="underline hover:no-underline text-red-700"
                      @click.stop="deletePostponedCopy(event)"
                    >
                      Supprimer la copie
                    </button>
                  </div>
                </div>
                <select
                  v-else-if="!isReaderOrExtended && postponeTargets.length > 0"
                  data-postpone-select
                  class="mt-2 w-[calc(100%-2.25rem)] text-xs border border-slate-200 rounded px-1.5 py-1 bg-white"
                  aria-label="Reporter ce cours à une autre semaine"
                  @click.stop
                  @change="
                    postponeStagedEvent(event, Number(($event.target as HTMLSelectElement).value))
                  "
                >
                  <option value="" selected disabled>Reporter à la semaine…</option>
                  <option v-for="w in postponeTargets" :key="w.id" :value="w.id">
                    {{ w.name }}
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
    <CancelGenerationPopup
      v-if="cancellation.toConfirm.value"
      :show="true"
      @confirm="confirmCancelGeneration"
      @cancel="cancellation.dismiss"
    />
    <GenerationCheckPopup
      v-if="generationCheck.check.value"
      :show="true"
      :check="generationCheck.check.value"
      @confirm="generationCheck.confirm"
      @cancel="generationCheck.cancel"
    />
    <PlacementRefusalToast
      v-if="placementRefusal"
      :key="placementRefusalKey"
      :refusal="placementRefusal"
      @dismiss="placementRefusal = null"
    />
    <ConfirmViolationsPopup
      v-if="placementConfirmation.reasons.value"
      :show="true"
      :reasons="placementConfirmation.reasons.value"
      @confirm="placementConfirmation.confirm"
      @cancel="placementConfirmation.cancel"
    />
    <EditCalendarPopup
      v-if="!isReaderOrExtended && calendarStore.showingEditCalendarPopup"
      @slot-updated="loadEventsForSelection"
    />
    <AddSlotPopup
      v-if="!isReaderOrExtended && calendarStore.showingAddSlotPopup"
      @slot-created="loadEventsForSelection"
    />
    <Popup
      v-if="isGenerationLeaveWarningOpen"
      :show="true"
      title="Génération en cours"
      @close="cancelLeaveDuringGeneration"
    >
      <div class="flex flex-col gap-4">
        <p class="text-sm text-ink">
          Une génération d'emploi du temps est actuellement en cours. Si vous quittez cette page
          maintenant, vous perdrez le suivi en direct de la génération (celle-ci continuera
          toutefois en arrière-plan). Voulez-vous vraiment quitter cette page ?
        </p>
        <div class="flex justify-end gap-2">
          <button type="button" class="btn" @click="cancelLeaveDuringGeneration">
            Rester sur la page
          </button>
          <button type="button" class="btn btn-danger" @click="confirmLeaveDuringGeneration">
            Quitter la page
          </button>
        </div>
      </div>
    </Popup>
  </MainLayout>
</template>

<style scoped>
/* Semaine réalisée : fond légèrement bleuté, comme gelé, pour la distinguer d'une semaine modifiable */
.week-frozen {
  background-color: #eaf1fb;
  box-shadow: inset 0 0 0 1px #c7d8f0;
}

.edit-mode-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  font-size: 0.875rem;
  color: #374151;
  transition: all 0.2s ease;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.edit-mode-button:hover {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.edit-mode-button--active {
  border-color: black;
  background: #ffd8e4;
  color: black;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-1px);
}

.add-slot-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid black;
  background: #ffd8e4;
  font-weight: 600;
  font-size: 0.875rem;
  color: black;
  transition: all 0.2s ease;
  cursor: pointer;
}

.add-slot-button:hover {
  background: #ffc4d6;
  transform: translateY(-1px);
}

.orientation-button {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  color: #374151;
  transition: all 0.2s ease;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  gap: 0.1rem;
}

.orientation-button:hover {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.orientation-button--active {
  border-color: black;
  background: #ffd8e4;
  color: black;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-1px);
}

.teacher-view-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  font-size: 0.875rem;
  color: #374151;
  transition: all 0.2s ease;
  cursor: pointer;
}

.teacher-view-button:hover:enabled {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.teacher-view-button--active {
  border-color: black;
  background: #ffd8e4;
  color: black;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-1px);
}

.teacher-view-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.export-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  background: white;
  font-weight: 600;
  font-size: 0.875rem;
  color: #374151;
  transition: all 0.2s ease;
  cursor: pointer;
}

.export-button:hover:enabled {
  border-color: black;
  background: rgb(197, 195, 195);
  color: black;
  transform: translateY(-1px);
}

.export-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.comparison-button--open {
  border-color: #d97706;
  background: #fffbeb;
  color: #92400e;
}

.comparison-count {
  display: inline-grid;
  place-items: center;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.375rem;
  border-radius: 9999px;
  background: #d97706;
  color: white;
  font-size: 0.6875rem;
  font-weight: 700;
}

.comparison-count--none {
  background: #166534;
}

.generate-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid black;
  background: #ffd8e4;
  font-weight: 600;
  font-size: 0.875rem;
  color: black;
  transition: all 0.2s ease;
  cursor: pointer;
}

.generate-button:hover:enabled {
  background: #ffc4d6;
  transform: translateY(-1px);
}

.cancel-generation-button {
  border-radius: 0.5rem;
  border: 1px solid #be123c;
  background: white;
  font-weight: 600;
  color: #be123c;
  cursor: pointer;
}

.cancel-generation-button:hover:enabled {
  background: #fff1f2;
}

.cancel-generation-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.generate-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.regenerate-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid black;
  background: #ffd8e4;
  font-weight: 600;
  font-size: 0.875rem;
  color: black;
  transition: all 0.2s ease;
  cursor: pointer;
  width: 100%;
}

.regenerate-button:hover:enabled {
  background: #ffc4d6;
  transform: translateY(-1px);
}

.regenerate-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.timetable-export--landscape {
  max-width: 297mm;
  min-height: 210mm;
  margin: 0 auto;
}
</style>
