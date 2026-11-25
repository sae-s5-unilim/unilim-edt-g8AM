<script setup lang="ts">
import CalendarLeftSidebar from '@/features/calendar/CalendarLeftSidebar.vue';
import CalendarContent from '@/features/calendar/CalendarContent.vue';
import CalendarRightSidebar from '@/features/calendar/CalendarRightSidebar.vue';
import CalendarTopBar from '@/features/calendar/CalendarTopBar.vue';
import AddCalendarPopup from '@/features/calendar/AddCalendarPopup.vue';
import EditCalendarPopup from '@/features/calendar/EditCalendarPopup.vue';
import CalendarCell from '@/features/calendar/CalendarCell.vue';
import CalendarContextMenu from '@/features/calendar/CalendarContextMenu.vue';
import UndoToast from '@/features/calendar/UndoToast.vue';
import { computed, onMounted, provide, ref } from 'vue';
import { Calendar, CalendarGroup, SlotType } from '@/types/models/calendars';
import { api, errorMessage } from '@/api/client';
import RightSidebarHeader from '@/features/calendar/RightSidebarHeader.vue';
import { Teaching } from '@/types/models/teachings';
import { useCalendarStore } from '@/stores/calendar';
import { calendarActionsKey, type CalendarActions } from '@/features/calendar/calendarActions';
import { copySlotPayload } from '@/features/calendar/slotPayload';

const props = withDefaults(defineProps<{ readonly?: boolean }>(), {
  readonly: false,
});

const weeksData = ref<Calendar | null>(null);
const teaching = ref<Teaching | null>(null);
const year = ref(0);

const calendarStore = useCalendarStore();

type LabelCategory = 'promotions' | 'groups' | 'subgroups';

const labelCache: Record<LabelCategory, Map<number, string>> = {
  promotions: new Map(),
  groups: new Map(),
  subgroups: new Map(),
};

const labelEndpoints: Record<LabelCategory, (id: number) => string> = {
  promotions: (id) => `/promotions/${id}`,
  groups: (id) => `/groups/${id}`,
  subgroups: (id) => `/subgroups/${id}`,
};

const collectGroupIds = (calendar?: Calendar | null) => {
  const promotionIds = new Set<number>();
  const groupIds = new Set<number>();
  const subgroupIds = new Set<number>();

  const traverse = (groups?: CalendarGroup[]) => {
    if (!groups) return;
    groups.forEach((group) => {
      if (group.type === SlotType.CM) {
        promotionIds.add(group.id);
      } else if (group.type === SlotType.TD) {
        groupIds.add(group.id);
      } else if (group.type === SlotType.TP) {
        subgroupIds.add(group.id);
      }

      if (group.groups && group.groups.length > 0) {
        traverse(group.groups);
      }
    });
  };

  calendar?.forEach((week) => traverse(week.groups));

  return {
    promotionIds: Array.from(promotionIds),
    groupIds: Array.from(groupIds),
    subgroupIds: Array.from(subgroupIds),
  };
};

const fetchLabels = async (category: LabelCategory, ids: number[]) => {
  const cache = labelCache[category];
  const pendingIds = ids.filter((id) => !cache.has(id));

  if (pendingIds.length === 0) {
    return;
  }

  await Promise.all(
    pendingIds.map(async (id) => {
      try {
        const { data } = await api.get<{ name?: string }>(labelEndpoints[category](id));
        if (data?.name) {
          cache.set(id, data.name);
        }
      } catch (error) {
        console.error(`Erreur lors du chargement du ${category.slice(0, -1)} ${id}`, error);
      }
    }),
  );
};

const assignLabelsToGroups = (groups?: CalendarGroup[]) => {
  if (!groups) return;

  groups.forEach((group) => {
    let label: string | undefined;
    if (group.type === SlotType.CM) {
      label = labelCache.promotions.get(group.id);
    } else if (group.type === SlotType.TD) {
      label = labelCache.groups.get(group.id);
    } else if (group.type === SlotType.TP) {
      label = labelCache.subgroups.get(group.id);
    }

    if (label) {
      group.name = label;
    }

    if (group.groups && group.groups.length > 0) {
      assignLabelsToGroups(group.groups);
    }
  });
};

const hydrateCalendarGroupLabels = async (calendar?: Calendar | null) => {
  if (!calendar || calendar.length === 0) {
    return;
  }

  const { promotionIds, groupIds, subgroupIds } = collectGroupIds(calendar);

  await Promise.all([
    fetchLabels('promotions', promotionIds),
    fetchLabels('groups', groupIds),
    fetchLabels('subgroups', subgroupIds),
  ]);

  calendar.forEach((week) => assignLabelsToGroups(week.groups));
};

const loadCalendar = async (teaching: Teaching) => {
  try {
    weeksData.value = null;
    // Prévisionnel d'un enseignement : axe « Calendrier et EDT » (l'API répond 501 pour l'instant).
    weeksData.value = await api
      // `TeachingPlanning` de l'API, lu sous la forme historique du calendrier (types en `SlotType`).
      .get<{ weeks: Calendar }>(`/teachings/${teaching.id}/planning`)
      .then((response) => response.data.weeks);
    await hydrateCalendarGroupLabels(weeksData.value);
    year.value = 2000;
  } catch (error) {
    console.error('Erreur lors du chargement du calendrier:', error);
  }
};

onMounted(async () => {
  if (teaching.value) {
    await loadCalendar(teaching.value);
  }
});

// Les `biggest*` comptent des créneaux : chaque créneau a la même largeur (une unité),
// quelle que soit sa durée. La colonne d'un type fait la largeur de son plus rempli.
const biggestCM = computed(() => {
  let biggest = 0;
  if (!weeksData.value || weeksData.value.length === 0) return 1;

  weeksData.value.forEach((week) => {
    week.groups.forEach((promotion) => {
      biggest = Math.max(biggest, promotion.contents.length);
    });
  });
  return biggest === 0 ? 1 : biggest;
});

const biggestTD = computed(() => {
  let biggest = 0;
  if (!weeksData.value || weeksData.value.length === 0) return 1;

  weeksData.value.forEach((week) => {
    week.groups.forEach((promotion) => {
      if (!promotion.groups) return;
      promotion.groups.forEach((tdGroup) => {
        biggest = Math.max(biggest, tdGroup.contents.length);
      });
    });
  });
  return biggest === 0 ? 1 : biggest;
});

const biggestTP = computed(() => {
  let biggest = 0;
  if (!weeksData.value || weeksData.value.length === 0) return 1;

  weeksData.value.forEach((week) => {
    week.groups.forEach((promotion) => {
      if (!promotion.groups) return;
      promotion.groups.forEach((tdGroup) => {
        if (!tdGroup.groups) return;
        tdGroup.groups.forEach((tpGroup) => {
          biggest = Math.max(biggest, tpGroup.contents.length);
        });
      });
    });
  });
  return biggest === 0 ? 1 : biggest;
});

const handleTeachingSelected = async (selectedTeaching: Teaching) => {
  weeksData.value = null;
  teaching.value = selectedTeaching;
  await loadCalendar(selectedTeaching);
};

const handleSlotCreated = async () => {
  if (teaching.value) {
    await loadCalendar(teaching.value);
  }
};

// Message bref après une action sur le calendrier, avec « Annuler » quand elle peut se défaire.
const toast = ref<{ id: number; message: string; undo?: () => Promise<void> } | null>(null);
let toastCount = 0;
const showToast = (message: string, undo?: () => Promise<void>) => {
  toast.value = { id: ++toastCount, message, undo };
};
const runToastUndo = async () => {
  const undo = toast.value?.undo;
  toast.value = null;
  if (undo) await undo();
};

const slotAdded = async () => {
  await handleSlotCreated();
  showToast('Créneau ajouté.');
};

// Copie d'un créneau dans une autre case : même enseignement, mêmes heures et enseignants.
const copySlot: CalendarActions['copySlot'] = async (content, target) => {
  if (!teaching.value) return;
  const current = teaching.value;
  try {
    const { data } = await api.post<{ id: number }>(
      '/slots',
      copySlotPayload(content, {
        type: target.type,
        groupData: target.groupData,
        weekId: target.weekData.id,
        teachingId: current.id,
      }),
    );
    await loadCalendar(current);
    showToast('Cours copié.', async () => {
      try {
        await api.delete(`/slots/${data.id}`);
        await loadCalendar(current);
      } catch (error) {
        showToast(`La copie n'a pas pu être annulée : ${errorMessage(error)}`);
      }
    });
  } catch (error) {
    showToast(`La copie a échoué : ${errorMessage(error)}`);
  }
};

provide(calendarActionsKey, { copySlot });
</script>

<template>
  <div class="h-full flex flex-col">
    <AddCalendarPopup
      v-if="!props.readonly && calendarStore.showingAddCalendarPopup && teaching"
      v-model:show="calendarStore.showingAddCalendarPopup"
      v-bind="calendarStore.addCalendarPopupData"
      :teaching="teaching"
      @close="calendarStore.hideAddCalendarPopup"
      @slot-created="slotAdded"
    />
    <EditCalendarPopup
      v-if="!props.readonly && calendarStore.showingEditCalendarPopup"
      @slot-updated="handleSlotCreated"
    />
    <CalendarContextMenu v-if="!props.readonly" />
    <UndoToast
      v-if="toast"
      :key="toast.id"
      :message="toast.message"
      :action-label="toast.undo ? 'Annuler' : undefined"
      @action="runToastUndo"
      @dismiss="toast = null"
    />
    <!-- Top Bar -->
    <CalendarTopBar class="mb-2 ml-12" @teaching-selected="handleTeachingSelected" />
    <p class="mb-3 ml-12 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
      <span class="inline-flex items-center gap-1.5">
        <span class="h-3.5 w-3.5 rounded-sm bg-course-evaluation" aria-hidden="true"></span>
        Évaluation
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span
          class="rounded-full border border-slate-300 bg-white px-1 text-[10px] font-bold leading-[14px] text-ink"
          aria-hidden="true"
          >+⅓</span
        >
        Tiers temps ajouté à la durée
      </span>
    </p>

    <!-- Contenu défilant -->
    <!-- Défilement vertical seulement : le tableau a sa propre barre horizontale (CalendarContent),
         une seconde barre apparaissait ici pour deux pixels de débordement. -->
    <div class="flex-1 relative overflow-y-auto overflow-x-hidden">
      <CalendarLeftSidebar
        :weeks-data="weeksData ?? []"
        class="absolute left-0 top-0 bottom-0 pt-12"
      />
      <div class="relative flex-1">
        <CalendarContent
          v-if="weeksData"
          :weeks-data="weeksData"
          :biggest-c-m="biggestCM"
          :biggest-t-d="biggestTD"
          :biggest-t-p="biggestTP"
          :readonly="props.readonly"
          class="absolute left-12 right-36"
        >
          <template v-for="week in weeksData" :key="week.id">
            <div class="flex flex-col">
              <CalendarCell
                v-for="group in week.groups"
                :key="group.id"
                :group-data="group"
                :biggest-c-m="biggestCM"
                :biggest-t-d="biggestTD"
                :biggest-t-p="biggestTP"
                :week-data="week"
                :readonly="props.readonly"
              >
                <template v-for="subgroup in group.groups" :key="subgroup.id">
                  <CalendarCell
                    :group-data="subgroup"
                    :biggest-c-m="biggestCM"
                    :biggest-t-d="biggestTD"
                    :biggest-t-p="biggestTP"
                    :week-data="week"
                    :readonly="props.readonly"
                  >
                    <template v-for="finalGroup in subgroup.groups" :key="finalGroup.id">
                      <CalendarCell
                        :group-data="finalGroup"
                        :biggest-c-m="biggestCM"
                        :biggest-t-d="biggestTD"
                        :biggest-t-p="biggestTP"
                        :week-data="week"
                        :readonly="props.readonly"
                      />
                    </template>
                  </CalendarCell>
                </template>
              </CalendarCell>
            </div>
          </template>
        </CalendarContent>
        <div class="absolute right-0 top-0 bottom-0 w-36">
          <RightSidebarHeader />
          <CalendarRightSidebar :weeks-data="weeksData ?? []" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scrollbar-visible {
  scrollbar-gutter: stable;
}

.scrollbar-visible::-webkit-scrollbar {
  width: 15px;
  display: block;
}

.scrollbar-visible::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.scrollbar-visible::-webkit-scrollbar-thumb {
  background: #9ca3af;
  border-radius: 5px;
}

.scrollbar-visible::-webkit-scrollbar-thumb:hover {
  background: #555;
}
</style>
