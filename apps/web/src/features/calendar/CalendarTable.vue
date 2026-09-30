<script setup lang="ts">
import CalendarLeftSidebar from "@/features/calendar/CalendarLeftSidebar.vue";
import CalendarContent from "@/features/calendar/CalendarContent.vue";
import CalendarRightSidebar from "@/features/calendar/CalendarRightSidebar.vue";
import CalendarTopBar from "@/features/calendar/CalendarTopBar.vue";
import AddCalendarPopup from "@/features/calendar/AddCalendarPopup.vue";
import EditCalendarPopup from "@/features/calendar/EditCalendarPopup.vue";
import CalendarCell from "@/features/calendar/CalendarCell.vue";
import { computed, onMounted, ref } from "vue";
import { Calendar, CalendarGroup, SlotType } from "@/types/models/calendars";
import { api } from "@/api/client";
import RightSidebarHeader from "@/features/calendar/RightSidebarHeader.vue";
import { Teaching } from "@/types/models/teachings";
import { useCalendarStore } from "@/stores/calendar";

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
                const { data } = await api.get(labelEndpoints[category](id));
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
            .get(`/teachings/${teaching.id}/planning`)
            .then((response) => response.data?.weeks ?? []);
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

const biggestCM = computed(() => {
    let biggest = 0;
    if (!weeksData.value || weeksData.value.length === 0) return 1;

    weeksData.value.forEach((week) => {
        week.groups.forEach((promotion) => {
            let contentSize = 0;
            promotion.contents.forEach((content) => {
                contentSize += content.hours;
            });
            if (contentSize > biggest) {
                biggest = contentSize;
            }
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
                let contentSize = 0;
                tdGroup.contents.forEach((content) => {
                    contentSize += content.hours;
                });
                if (contentSize > biggest) {
                    biggest = contentSize;
                }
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
                    let contentSize = 0;
                    tpGroup.contents.forEach((content) => {
                        contentSize += content.hours;
                    });
                    if (contentSize > biggest) {
                        biggest = contentSize;
                    }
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
</script>

<template>
    <div class="h-full flex flex-col">
        <AddCalendarPopup
            v-if="!props.readonly && calendarStore.showingAddCalendarPopup && teaching"
            v-model:show="calendarStore.showingAddCalendarPopup"
            v-bind="calendarStore.addCalendarPopupData"
            @close="calendarStore.hideAddCalendarPopup"
            @slot-created="handleSlotCreated"
            :teaching="teaching"
        />
        <EditCalendarPopup
            v-if="!props.readonly && calendarStore.showingEditCalendarPopup"
            @slot-updated="handleSlotCreated"
        />
        <!-- Top Bar -->
        <CalendarTopBar @teaching-selected="handleTeachingSelected" class="mb-4 ml-12" />
        
        <!-- Contenu défilant -->
        <div class="flex-1 relative overflow-y-auto">
            <CalendarLeftSidebar
                :weeks-data="weeksData ?? []"
                class="absolute left-0 top-0 bottom-0 pt-12"
            />
            <div class="relative flex-1">
                <CalendarContent
                    v-if="weeksData"
                    :weeks-data="weeksData"
                    :biggestCM="biggestCM"
                    :biggestTD="biggestTD"  
                    :biggestTP="biggestTP"
                    class="absolute left-12 right-36"
                >
                    <template v-for="week in weeksData" :key="week.id">
                        <div class="flex flex-col">
                            <CalendarCell
                                v-for="group in week.groups"
                                :key="group.id"
                                :groupData="group"
                                :biggestCM="biggestCM"
                                :biggestTD="biggestTD"
                                :biggestTP="biggestTP"
                                :week-data="week"
                                :readonly="props.readonly"
                            >
                                <template v-for="subgroup in group.groups" :key="subgroup.id">
                                    <CalendarCell
                                        :groupData="subgroup"
                                        :biggestCM="biggestCM"
                                        :biggestTD="biggestTD"
                                        :biggestTP="biggestTP"
                                        :week-data="week"
                                        :readonly="props.readonly"
                                    >
                                        <template v-for="finalGroup in subgroup.groups" :key="finalGroup.id">
                                            <CalendarCell
                                                :groupData="finalGroup"
                                                :biggestCM="biggestCM"
                                                :biggestTD="biggestTD"
                                                :biggestTP="biggestTP"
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
