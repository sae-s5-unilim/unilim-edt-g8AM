<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { api } from "@/api/client";
import { getEdtGroups, getEdtWeeks } from "@/services/timetableService";
import MainLayout from "@/Layouts/MainLayout.vue";
import TimetableGrid from "@/Components/EDT/TimetableGrid.vue";
import GroupSelector from "@/Components/EDT/GroupSelector.vue";
import Filter from "@/Components/Filter.vue";
import ConstraintsModal from "@/Components/EDT/ConstraintsModal.vue";
import type { EdtEvent, EdtYearGroups } from "@/types/models/edt";
import HorizontalTimetableGrid from "@/Components/EDT/HorizontalTimetableGrid.vue";
import { TIMETABLE_GENERATION_TIMEOUT } from "@/constants";
import EditCalendarPopup from "@/Features/Popup/Calendar/EditCalendarPopup.vue";
import AddSlotPopup from "@/Features/Popup/Calendar/AddSlotPopup.vue";
import { useCalendarStore } from "@/stores/calendar";
import { Pencil } from "lucide-vue-next";
import { useAuthStore } from "@/stores/authStore";

const auth = useAuthStore();
const isReaderOrExtended = computed(() => auth.isReaderOrExtended);

const calendarStore = useCalendarStore();

const DAY_LABELS = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
    "Dimanche",
];

const parseTime = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
};

const formatTime = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

const addTime = (start: string, duration: number) => formatTime(parseTime(start) + duration);

const transformEdtEvent = (event: EdtEvent): EdtEvent => {
    const salle = event.rooms.length > 0 ? event.rooms.map(r => r.name).join(', ') : 'N/A';
    
    const cible: string[] = [];
    if (event.group_id) {
        const groupLabel = event.group?.name ?? `G${event.group_id}`;
        cible.push(groupLabel);
    }
    if (event.subgroup_id) {
        const subgroupLabel = event.subgroup?.name
            ?? (event.group?.name ? `${event.group.name} · SG${event.subgroup_id}` : `SG${event.subgroup_id}`);
        cible.push(subgroupLabel);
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

type EventDropPayload = {
    event: EdtEvent;
    day: string;
    time: string;
    applyToAllGroups?: boolean;
};

const isEditMode = ref(false);
const stagedEvents = ref<EdtEvent[]>([]);
const externalDraggedEvent = ref<EdtEvent | null>(null);
const placementError = ref<string | null>(null);

const toggleEditMode = () => {
    if (isReaderOrExtended.value) return;
    isEditMode.value = !isEditMode.value;
};

const openAddSlotPopup = () => {
    if (isReaderOrExtended.value || !isEditMode.value) return;
    
    const entity = findSelectedEntity(selectedGroup.value);
    if (!entity || !selectedWeekId.value || !selectedSchoolYearId.value) {
        console.error('Impossible d\'ouvrir la popup: sélection incomplète');
        return;
    }

    calendarStore.showAddSlotPopup({
        weekId: selectedWeekId.value,
        promotionId: entity.type === 'promotion' ? entity.id : (yearGroups.value.find(y => 
            y.groups.some(g => g.id === entity.id && g.type === entity.type)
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

const persistEventPlacement = async (
    payload: { eventId: number; dayLabel: string | null; startTime: string | null; duration?: number },
) => {
    placementError.value = null;

    const body: Record<string, unknown> = {
        dayIndex: payload.dayLabel !== null ? dayLabelToIndex(payload.dayLabel) : null,
        startTime: payload.startTime,
    };

    if (payload.dayLabel === null && payload.startTime === null) {
        body.dayIndex = null;
        body.startTime = null;
    }

    if (payload.duration !== undefined) {
        body.duration = payload.duration;
    }

    try {
        // Emploi du temps : axe « Calendrier et EDT » (l'API répond 501 pour l'instant).
        await api.patch(`/timetable-entries/${payload.eventId}`, body);
    } catch (error: any) {
        console.error("Erreur lors de la mise à jour du créneau:", error);
        const apiMessage = error?.response?.data?.message ?? error?.response?.data?.error;
        placementError.value = apiMessage ?? "Impossible de mettre à jour ce créneau pour le moment.";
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
    const content = {
        id: event.id,
        hours: Number(event.duration) / 60,
        type: event.type as any,
        isNeutralized: Boolean(event.is_neutralized),
        isEvaluation: Boolean(event.is_evaluation),
        teachers: event.teachers.map(t => ({ id: t.id, code: t.user?.acronym ?? t.code ?? '?' })),
        teacherCodes: event.teachers.map(t => t.user?.acronym ?? t.code ?? '?'),
        assigned_rooms: event.rooms.map(r => ({ id: r.id, name: r.name })),
        teacherIds: event.teachers.map(t => t.id),
        weekId: event.week_id,
        teachingId: event.teaching_id,
        start: event.start_time,
        day: event.day_id,
        timetableId: event.id
    };

    calendarStore.showEditCalendarPopup({
        slot: content,
        groupData: { 
            id: 0, 
            contents: [], 
            promotionId: event.promotion_id, 
            type: event.type as any 
        }, 
        weekData: {
             id: event.week_id, 
             week_number: 0, 
             groups: [] 
        }
    });
};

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

type Orientation = "vertical" | "horizontal";
interface OrientationOption {
    id: Orientation;
    label: string;
    description: string;
}

const PROMO_PREFIX = "PROMO::";

interface SchoolYear {
    id: number;
    name: string;
}

interface Week {
    id: number;
    name: string;
    week_number: number;
}

interface GenerationError {
    count: number;
    items: Array<{ slotInfo: string; reason: string }>;
}

const loading = ref(false);
const events = ref<EdtEvent[]>([]);
const yearGroups = ref<EdtYearGroups[]>([]);
const selectedGroup = ref<string | null>(null);
const loadError = ref<string | null>(null);
const orientation = ref<Orientation>("vertical");
const exporting = ref(false);
const timetableWrapperRef = ref<HTMLElement | null>(null);
const exportError = ref<string | null>(null);
const PROMO_VALUE_REGEX = /^PROMO::(.+)$/;
const GROUP_VALUE_REGEX = /^GROUP::(\d+)$/;
const SUBGROUP_VALUE_REGEX = /^SUBGROUP::(\d+)$/;
const isExportingPdf = ref(false);
const generating = ref(false);
const regenerating = ref(false);
const generateError = ref<GenerationError | null>(null);
const generateSuccess = ref<string | null>(null);
const generateTooRestrictive = ref(false);
const showConstraintsModal = ref(false);
const isRegenerateMode = ref(false);
const selectedConstraints = ref<string[]>([]);
const schoolYears = ref<SchoolYear[]>([]);
const selectedSchoolYearIndex = ref(0);
const weeks = ref<Week[]>([]);
const selectedWeekIndex = ref(0);
const selectedPromoIndex = ref(0);

const selectedSchoolYearId = computed(() => {
    return schoolYears.value[selectedSchoolYearIndex.value]?.id ?? null;
});

const selectedSchoolYearName = computed(() => {
    return schoolYears.value[selectedSchoolYearIndex.value]?.name ?? "Aucune année";
});

const selectedPromoId = computed(() => {
    const promo = yearGroups.value[selectedPromoIndex.value];
    return promo?.id ?? null;
});

const selectedPromoDisplayLabel = computed(() => {
    const promo = yearGroups.value[selectedPromoIndex.value];
    return promo?.label ?? "Aucune promotion";
});

const hasMultiplePromos = computed(() => {
    return yearGroups.value.length > 1;
});

const handlePreviousPromo = () => {
    if (selectedPromoIndex.value > 0) {
        selectedPromoIndex.value--;
    }
};

const handleNextPromo = () => {
    if (selectedPromoIndex.value < yearGroups.value.length - 1) {
        selectedPromoIndex.value++;
    }
};

const selectedWeekId = computed(() => {
    return weeks.value[selectedWeekIndex.value]?.id ?? null;
});

const selectedWeekName = computed(() => {
    const week = weeks.value[selectedWeekIndex.value];
    return week ? `Semaine ${week.week_number}` : "Aucune semaine";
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

const handlePreviousWeek = () => {
    if (selectedWeekIndex.value > 0) {
        selectedWeekIndex.value--;
    }
};

const handleNextWeek = () => {
    if (selectedWeekIndex.value < weeks.value.length - 1) {
        selectedWeekIndex.value++;
    }
};

onMounted(async () => {
    loading.value = true;
    loadError.value = null;

    try {
        const yearsResponse = await api.get("/years");
        schoolYears.value = Array.isArray(yearsResponse.data) ? yearsResponse.data : [];
        
        if (schoolYears.value.length > 0) {
            const firstYearId = schoolYears.value[0].id;
            const [groupsResponse, weeksResponse] = await Promise.all([
                getEdtGroups(firstYearId),
                getEdtWeeks(firstYearId),
            ]);

            if (groupsResponse.data?.years) {
                yearGroups.value = groupsResponse.data.years;
            } else {
                yearGroups.value = [];
            }

            weeks.value = Array.isArray(weeksResponse.data) ? weeksResponse.data : [];
        }
    } catch (error) {
        console.error("Erreur lors du chargement des données EDT:", error);
        loadError.value =
            "Une erreur est survenue lors du chargement des emplois du temps.";
    } finally {
        loading.value = false;
    }
});

watch(selectedSchoolYearId, async (newYearId) => {
    if (newYearId) {
        try {
            const [groupsResponse, weeksResponse] = await Promise.all([
                getEdtGroups(newYearId),
                getEdtWeeks(newYearId),
            ]);

            if (groupsResponse.data?.years) {
                yearGroups.value = groupsResponse.data.years;
            } else {
                yearGroups.value = [];
            }

            weeks.value = Array.isArray(weeksResponse.data) ? weeksResponse.data : [];
            selectedWeekIndex.value = 0;
        } catch (error) {
            console.error("Erreur lors du chargement des groupes/semaines:", error);
            yearGroups.value = [];
            weeks.value = [];
        }
    } else {
        yearGroups.value = [];
        weeks.value = [];
    }
});

const findSelectedEntity = (selection: string | null) => {
    if (!selection) return null;
    
    const promoMatch = selection.match(PROMO_VALUE_REGEX);
    if (promoMatch) {
        const label = promoMatch[1];
        const year = yearGroups.value.find(y => y.label === label);
        if (year) return { type: 'promotion', id: year.id };
    }

    const groupMatch = selection.match(GROUP_VALUE_REGEX);
    if (groupMatch) {
        const groupId = parseInt(groupMatch[1], 10);
        for (const year of yearGroups.value) {
            const group = year.groups.find(g => g.id === groupId && g.type === 'group');
            if (group) {
                return { type: 'group', id: groupId };
            }
        }
    }

    const subgroupMatch = selection.match(SUBGROUP_VALUE_REGEX);
    if (subgroupMatch) {
        const subgroupId = parseInt(subgroupMatch[1], 10);
        for (const year of yearGroups.value) {
            const subgroup = year.groups.find(g => g.id === subgroupId && g.type === 'subgroup');
            if (subgroup) {
                return { type: 'subgroup', id: subgroupId };
            }
        }
    }
    
    return null;
};

async function loadEventsForSelection() {
    const currentWeekId = selectedWeekId.value;
    const currentSelection = selectedGroup.value;
    const entity = findSelectedEntity(currentSelection);

    if (!currentWeekId || !entity) {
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
            params.subGroupId = entity.id;
        }

        // Emploi du temps : axe « Calendrier et EDT » (l'API répond 501 pour l'instant).
        const eventsResponse = await api.get("/timetable-entries", { params });
        const allEvents = Array.isArray(eventsResponse.data) ? eventsResponse.data : [];
        const transformedEvents = allEvents.map(transformEdtEvent);
        events.value = transformedEvents.filter((event) => event.start_time);
        stagedEvents.value = transformedEvents.filter((event) => !event.start_time);
    } catch (error) {
        console.error("Erreur lors du chargement des événements:", error);
        events.value = [];
        stagedEvents.value = [];
    } finally {
        loading.value = false;
    }
}

watch(
    [selectedWeekId, selectedGroup],
    () => {
        loadEventsForSelection();
    },
    { immediate: true },
);

watch(
    yearGroups,
    (groups) => {
        if (!selectedGroup.value && groups.length > 0) {
            const firstYear = groups.find((year) => year.groups.length > 0);
            if (firstYear?.groups[0]) {
                const firstItem = firstYear.groups[0];
                if (firstItem.type === 'group') {
                    selectedGroup.value = `GROUP::${firstItem.id}`;
                } else if (firstItem.type === 'subgroup') {
                    selectedGroup.value = `SUBGROUP::${firstItem.id}`;
                }
            }
        }
    },
    { immediate: true },
);

const isPromoSelection = computed(() => {
    if (!selectedGroup.value) {
        return false;
    }

    return PROMO_VALUE_REGEX.test(selectedGroup.value);
});

const selectedPromoLabel = computed(() => {
    if (!isPromoSelection.value || !selectedGroup.value) {
        return null;
    }

    const matches = selectedGroup.value.match(PROMO_VALUE_REGEX);
    return matches ? matches[1] : null;
});

const selectedGroupId = computed(() => {
    if (!selectedGroup.value || isPromoSelection.value) {
        return null;
    }

    const groupMatch = selectedGroup.value.match(GROUP_VALUE_REGEX);
    if (groupMatch) {
        return parseInt(groupMatch[1], 10);
    }

    return null;
});

const selectedSubgroupId = computed(() => {
    if (!selectedGroup.value || isPromoSelection.value) {
        return null;
    }

    const subgroupMatch = selectedGroup.value.match(SUBGROUP_VALUE_REGEX);
    if (subgroupMatch) {
        return parseInt(subgroupMatch[1], 10);
    }

    return null;
});

const selectedPromoGroups = computed(() => {
    if (!isPromoSelection.value || !selectedPromoLabel.value) {
        return [];
    }

    const promo = yearGroups.value.find(
        (year) => year.label === selectedPromoLabel.value,
    );

    return promo?.groups ?? [];
});

const selectedPromoTargets = computed(() => {
    if (!isPromoSelection.value) {
        return new Set<string>();
    }

    const targets = new Set<string>();

    selectedPromoGroups.value.forEach((groupItem) => {
        targets.add(groupItem.name);
        targets.add(extractParentGroup(groupItem.name));
    });

    return targets;
});

const filteredEvents = computed(() => {
    return events.value;
});

const selectedGroupYearLabel = computed(() => {
    if (!selectedGroup.value) {
        return null;
    }

    if (isPromoSelection.value) {
        return yearGroups.value.find(year => year.label === selectedPromoLabel.value)?.label ?? null;
    }

    const groupId = selectedGroupId.value;
    const subgroupId = selectedSubgroupId.value;

    const container = yearGroups.value.find((year) => {
        if (groupId !== null) {
            return year.groups.some(g => g.id === groupId && g.type === 'group');
        }
        if (subgroupId !== null) {
            return year.groups.some(g => g.id === subgroupId && g.type === 'subgroup');
        }
        return false;
    });

    return container?.label ?? null;
});

const orientationOptions: OrientationOption[] = [
    {
        id: "vertical",
        label: "Vue verticale",
        description: "Jours en colonnes",
    },
    {
        id: "horizontal",
        label: "Vue horizontale",
        description: "Jours en lignes",
    },
];

function setOrientation(value: Orientation) {
    orientation.value = value;
}

const availableOrientations = computed(() => {
    if (isPromoSelection.value && selectedPromoGroups.value.length > 0) {
        return orientationOptions;
    }

    return orientationOptions.filter((option) => option.id === "vertical");
});

watch(
    [availableOrientations, isPromoSelection],
    ([options, isPromo]) => {
        if (!options.some((option) => option.id === orientation.value)) {
            orientation.value = options[0]?.id ?? "vertical";
            return;
        }

        if (isPromo && orientation.value !== "horizontal") {
            orientation.value = "horizontal";
        }
    },
    { immediate: true },
);


async function exportPdf() {
    exporting.value = true;
    exportError.value = null;
    isExportingPdf.value = true;

    try {
        await new Promise(resolve => setTimeout(resolve, 200));

        const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
            import("html2canvas"),
            import("jspdf"),
        ]);

        const gridElement = orientation.value === 'vertical' 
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
                    
                    const hiddenSm = legend.querySelectorAll('.hidden.sm\\:inline');
                    hiddenSm.forEach((el: any) => {
                        el.classList.remove('hidden');
                        el.style.display = 'inline';
                    });
                    const smHidden = legend.querySelectorAll('.sm\\:hidden');
                    smHidden.forEach((el: any) => {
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
                backgroundColor: "#ffffff",
                logging: false,
                width: scrollWidth,
                x: 0,
                y: 0,
                scrollX: 0,
                scrollY: 0,
                windowWidth: scrollWidth,
                onclone: (clonedDoc) => {
                    const clonedElement = clonedDoc.querySelector('.horizontal-timetable-wrapper') as HTMLElement;
                    if (clonedElement) {
                        clonedElement.style.overflow = 'visible';
                        clonedElement.style.width = `${scrollWidth}px`;
                        clonedElement.style.height = 'auto';
                        clonedElement.style.maxWidth = 'none';
                        clonedElement.style.display = 'block';
                        
                        injectLegend(clonedDoc, clonedElement);

                        const events = clonedElement.querySelectorAll('.horizontal-event');
                        events.forEach((event: any) => {
                            event.style.overflow = 'visible';
                            event.style.whiteSpace = 'normal';
                            event.style.wordWrap = 'break-word';
                        });
                    }
                }
            });
        } else {
            const scrollWidth = gridElement.scrollWidth;
            canvas = await html2canvas(gridElement as HTMLElement, {
                scale: 2,
                backgroundColor: "#ffffff",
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

                        const events = clonedElement.querySelectorAll('.timetable-event');
                        events.forEach((event: any) => {
                            const originalHeight = event.style.height;
                            event.style.overflow = 'visible';
                            event.style.minHeight = originalHeight;
                            event.style.height = 'auto';
                            event.style.maxHeight = 'none';
                        });

                        const textElements = clonedElement.querySelectorAll('.timetable-event__title, .timetable-event__info, .timetable-event__compact, .timetable-event__prof');
                        textElements.forEach((el: any) => {
                            el.style.overflow = 'visible';
                            el.style.maxHeight = 'none';
                            el.style.whiteSpace = 'normal';
                        });
                    }
                }
            });
        }
        
        const imageData = canvas.toDataURL("image/png", 0.95);
        
        const pdf = new jsPDF({
            orientation: 'landscape',
            unit: "mm",
            format: 'a4',
            compress: true,
        });

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 5;
        const availableWidth = pageWidth - (margin * 2);
        const availableHeight = pageHeight - (margin * 2);
        
        const pxToMm = (px: number) => (px * 25.4) / 96;
        const canvasWidthMm = pxToMm(canvas.width);
        const canvasHeightMm = pxToMm(canvas.height);
        
        const scale = Math.min(
            availableWidth / canvasWidthMm,
            availableHeight / canvasHeightMm,
        );
        
        const printWidth = canvasWidthMm * scale;
        const printHeight = canvasHeightMm * scale;
        const offsetX = (pageWidth - printWidth) / 2;
        const offsetY = (pageHeight - printHeight) / 2;

        pdf.addImage(imageData, "PNG", offsetX, offsetY, printWidth, printHeight);

        let filename = "edt";
        if (isPromoSelection.value && selectedPromoLabel.value) {
            filename = `edt-promo-${selectedPromoLabel.value}`;
        } else if (selectedGroupId.value !== null) {
            const group = yearGroups.value
                .flatMap(y => y.groups)
                .find(g => g.id === selectedGroupId.value && g.type === 'group');
            if (group) filename = `edt-groupe-${group.name}`;
        } else if (selectedSubgroupId.value !== null) {
            const subgroup = yearGroups.value
                .flatMap(y => y.groups)
                .find(g => g.id === selectedSubgroupId.value && g.type === 'subgroup');
            if (subgroup) filename = `edt-subgroupe-${subgroup.name}`;
        }
        
        pdf.save(`${filename}.pdf`);
    } catch (error) {
        console.error("Erreur lors de l'export PDF:", error);
        exportError.value =
            "Impossible de générer le PDF pour le moment. Veuillez réessayer.";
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
    if (isPromoSelection.value) {
        return selectedPromoLabel.value
            ? `Promotion entière – ${selectedPromoLabel.value}`
            : "Promotion entière";
    }

    if (selectedGroupId.value !== null) {
        const group = yearGroups.value
            .flatMap(y => y.groups)
            .find(g => g.id === selectedGroupId.value && g.type === 'group');
        return group ? `Emploi du temps du groupe ${group.name}` : "Emploi du temps";
    }

    if (selectedSubgroupId.value !== null) {
        const subgroup = yearGroups.value
            .flatMap(y => y.groups)
            .find(g => g.id === selectedSubgroupId.value && g.type === 'subgroup');
        return subgroup ? `Emploi du temps du sous-groupe ${subgroup.name}` : "Emploi du temps";
    }

    return null;
});

function extractParentGroup(subgroup: string) {
    if (!subgroup) {
        return subgroup;
    }

    const match = subgroup.match(/^([A-Za-z]+\d+)/);

    if (match) {
        return match[1];
    }

    return subgroup.replace(/[A-Za-z]$/, "");
}

interface GroupRow {
    id: string;
    name: string;
    type: 'promotion' | 'group' | 'subgroup';
    promotionId?: number;
    groupId?: number;
    subgroupId?: number;
}

const PROMO_ROW_ORDER: Record<string, string[]> = {
    A1: [
        'G1', 'G1A', 'G1B',
        'G2', 'G2A', 'G2B',
        'G3', 'G3A', 'G3B',
    ],
    A2: [
        'G4', 'G4A', 'G4B',
        'G5', 'G5A', 'G5B',
    ],
    A3: [
        'G7', 'G7A', 'G7B',
        'G8', 'G8A',
    ],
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

    const pushRow = (item: any) => {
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

    availableItems.forEach((item) => pushRow(item));

    return rows;
});

async function generateEdt() {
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

    isRegenerateMode.value = false;
    showConstraintsModal.value = true;
}

async function regenerateEdt() {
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

    isRegenerateMode.value = true;
    showConstraintsModal.value = true;
}

async function performGeneration(constraints: string[]) {
    selectedConstraints.value = constraints;
    
    const isRegenerate = isRegenerateMode.value;
    if (isRegenerate) {
        regenerating.value = true;
    } else {
        generating.value = true;
    }
    
    generateError.value = null;
    generateSuccess.value = null;
    generateTooRestrictive.value = false;

    // Génération par le solveur : axe « Solveur » (501 pour l'instant). La régénération garde les
    // cours déjà placés.
    const apiEndpoint = "/generations";
    const actionLabel = isRegenerate ? "régénération" : "génération";

    try {
        const response = await api.post(apiEndpoint, {
            yearId: selectedSchoolYearId.value,
            weekId: selectedWeekId.value,
            constraints: constraints,
            keepPlacements: isRegenerate,
        }, {
            timeout: TIMETABLE_GENERATION_TIMEOUT
        });

        if (response.data?.success) {
            const eventCount = response.data?.eventCount ?? 0;
            const errors = response.data?.errors ?? [];

            // If 0 events were placed and there are errors, it's an infeasibility
            if (eventCount === 0 && errors.length > 0) {
                generateTooRestrictive.value = true;
                const errorMessages = errors.map((e: any) => {
                    const reason = e.reason || e.code || 'Raison inconnue';
                    const slotInfo = e.courseCode ? `${e.courseCode} (${e.group})` : (e.slotId ? `Slot #${e.slotId}` : 'Cours');
                    return { slotInfo, reason };
                });
                generateError.value = {
                    count: errors.length,
                    items: errorMessages,
                };
                return;
            }

            // Build success message with event count
            let successMsg = response.data?.message || "Génération terminée.";
            if (eventCount > 0) {
                successMsg = `${eventCount} cours placé(s) avec succès.`;
            }
            generateSuccess.value = successMsg;

            // Show errors if any, even though generation was successful
            if (errors && errors.length > 0) {
                const errorMessages = errors.map((e: any) => {
                    const reason = e.reason || e.code || 'Raison inconnue';
                    const slotInfo = e.courseCode ? `${e.courseCode} (${e.group})` : `Slot #${e.slotId}`;
                    return { slotInfo, reason };
                });
                
                generateError.value = {
                    count: errors.length,
                    items: errorMessages,
                };
            }

            // Reload events after successful generation
            const entity = findSelectedEntity(selectedGroup.value);
            if (selectedWeekId.value && entity) {
                try {
                    const eventsResponse = await api.get("/timetable-entries", {
                        params: {
                            weekId: selectedWeekId.value,
                            ...(entity.type === 'promotion' && { promotionId: entity.id }),
                            ...(entity.type === 'group' && { groupId: entity.id }),
                            ...(entity.type === 'subgroup' && { subGroupId: entity.id }),
                        },
                    });

                    const transformedEvents: Array<EdtEvent> = eventsResponse.data.map(transformEdtEvent);
                    events.value = transformedEvents.filter(event => event.start_time);
                    stagedEvents.value = transformedEvents.filter(event => !event.start_time);
                } catch (error) {
                    console.error("Erreur lors du rechargement des événements:", error);
                }
            }
        } else {
            // Complete failure — check whether it's an infeasibility (constraints too restrictive)
            // or a real system error
            const errors = response.data?.errors ?? [];

            // Solver errors from Python are objects with a `code` field (e.g. INFEASIBLE).
            // System errors from PHP are plain strings.
            const hasSolverErrors = errors.length > 0 && typeof errors[0] === 'object' && errors[0] !== null;
            const hasSystemErrors = errors.length > 0 && typeof errors[0] === 'string';

            if (hasSolverErrors) {
                // The solver ran but couldn't find any valid schedule → constraints too restrictive
                generateTooRestrictive.value = true;
                const errorMessages = errors.map((e: any) => {
                    const reason = e.reason || e.code || 'Raison inconnue';
                    const slotInfo = e.courseCode ? `${e.courseCode} (${e.group})` : `Slot #${e.slotId}`;
                    return { slotInfo, reason };
                });
                generateError.value = {
                    count: errors.length,
                    items: errorMessages,
                };
            } else if (hasSystemErrors) {
                const isRestrictiveMsg = errors.some((msg: string) =>
                    typeof msg === 'string' && (
                        msg.toLowerCase().includes('délai') ||
                        msg.toLowerCase().includes('timeout') ||
                        msg.toLowerCase().includes('restricti')
                    )
                );

                if (isRestrictiveMsg) {
                    generateTooRestrictive.value = true;
                    generateError.value = {
                        count: 0,
                        items: errors.map((msg: string) => ({ slotInfo: 'Délai dépassé', reason: msg })),
                    };
                } else {
                    generateError.value = {
                        count: errors.length,
                        items: errors.map((msg: string) => ({ slotInfo: 'Erreur système', reason: msg })),
                    };
                }
            } else {
                generateTooRestrictive.value = true;
                generateError.value = {
                    count: 0,
                    items: [{ slotInfo: 'Délai dépassé', reason: `Aucune solution trouvée. Essayez avec moins de restrictions.` }],
                };
            }
        }
    } catch (error: any) {
        console.error(`Erreur lors de la ${actionLabel} de l'EDT:`, error);

        const isTimeout =
            error.code === 'ECONNABORTED' ||
            error.message?.toLowerCase().includes('timeout') ||
            error.response?.status === 504;

        const errData = error.response?.data;
        const errList = errData?.errors;

        if (isTimeout) {
            generateTooRestrictive.value = true;
            generateError.value = {
                count: 0,
                items: [{
                    slotInfo: 'Délai dépassé',
                    reason: "Le solveur n'a pas pu trouver de solution dans le temps imparti. Les conditions sélectionnées sont probablement trop restrictives.",
                }],
            };
        } else if (errList && Array.isArray(errList) && errList.length > 0) {
            // Solver errors are objects (with code/reason fields); system errors are plain strings
            const hasSolverErrors = typeof errList[0] === 'object' && errList[0] !== null;

            if (hasSolverErrors) {
                // Constraints too restrictive — same display as the else branch
                generateTooRestrictive.value = true;
                generateError.value = {
                    count: errList.length,
                    items: errList.map((e: any) => ({
                        slotInfo: e.courseCode ? `${e.courseCode} (${e.group})` : `Slot #${e.slotId}`,
                        reason: e.reason || e.code || 'Raison inconnue',
                    })),
                };
            } else {
                const isRestrictiveMsg = errList.some((msg: string) =>
                    typeof msg === 'string' && (
                        msg.toLowerCase().includes('délai') ||
                        msg.toLowerCase().includes('timeout') ||
                        msg.toLowerCase().includes('restricti')
                    )
                );

                if (isRestrictiveMsg) {
                    generateTooRestrictive.value = true;
                    generateError.value = {
                        count: 0,
                        items: errList.map((msg: string) => ({ slotInfo: 'Délai dépassé', reason: msg })),
                    };
                } else {
                    // Plain system error strings
                    generateError.value = {
                        count: errList.length,
                        items: errList.map((msg: string) => ({ slotInfo: 'Erreur système', reason: msg })),
                    };
                }
            }
        } else if (errData?.message) {
            const isMsgRestrictive =
                errData.message.toLowerCase().includes('délai') ||
                errData.message.toLowerCase().includes('timeout') ||
                errData.message.toLowerCase().includes('restricti');

            if (isMsgRestrictive) {
                generateTooRestrictive.value = true;
                generateError.value = {
                    count: 0,
                    items: [{ slotInfo: 'Délai dépassé', reason: errData.message }],
                };
            } else {
                generateError.value = {
                    count: 1,
                    items: [{ slotInfo: 'Erreur', reason: errData.message }],
                };
            }
        } else {
            // Unexpected failure / abort: provide helpful advice to reduce restrictions
            generateTooRestrictive.value = true;
            generateError.value = {
                count: 0,
                items: [{ slotInfo: 'Délai dépassé', reason: `Le solveur n'a pas pu trouver de solution. Essayez avec moins de restrictions.` }],
            };
        }
    } finally {
        generating.value = false;
        regenerating.value = false;
    }
}
</script>

<template>
    <MainLayout>
        <ConstraintsModal 
            :show="showConstraintsModal"
            @close="showConstraintsModal = false"
            @generate="performGeneration"
        />
        <div class="flex h-full flex-col gap-6">
            <GroupSelector
                v-model="selectedGroup"
                :years="yearGroups"
                :loading="loading"
            >
                <template #actions>
                    <Filter
                        v-if="schoolYears.length > 0"
                        :selected-item-name="selectedSchoolYearName"
                        :has-border="true"
                        @previous="handlePreviousYear"
                        @next="handleNextYear"
                    />
                    <Filter
                        v-if="weeks.length > 0"
                        :selected-item-name="selectedWeekName"
                        :has-border="true"
                        @previous="handlePreviousWeek"
                        @next="handleNextWeek"
                    />
                </template>
            </GroupSelector>

            <div
                v-if="loadError"
                class="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700"
            >
                {{ loadError }}
            </div>

            <section
                v-else
                class="rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
                <header
                    class="flex flex-col gap-4 border-b border-slate-200 p-6 lg:flex-row lg:items-center lg:justify-between"
                >
                    <div>
                        <h2 class="text-xl font-semibold text-slate-800">
                            {{ selectedGroupYearLabel ?? "Emploi du temps" }}
                        </h2>
                        <p v-if="headerSubtitle" class="text-sm text-slate-500">
                            {{ headerSubtitle }}
                        </p>
                    </div>
                    <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <button
                            v-if="!isReaderOrExtended"
                            @click="toggleEditMode"
                            class="edit-mode-button"
                            :class="{ 'edit-mode-button--active': isEditMode }"
                        >
                            <div class="flex items-center gap-2">
                                <span v-if="isEditMode">Mode Édition Actif</span>
                                <span v-else>Activer Édition</span>
                            </div>
                        </button>
                        <div
                            v-if="availableOrientations.length > 1"
                            class="flex gap-2"
                        >
                            <button
                                v-for="option in availableOrientations"
                                :key="option.id"
                                type="button"
                                class="orientation-button"
                                :class="{
                                    'orientation-button--active':
                                        orientation === option.id,
                                }"
                                @click="setOrientation(option.id)"
                            >
                                <span class="text-sm font-semibold">
                                    {{ option.label }}
                                </span>
                                <span class="hidden text-xs opacity-70 sm:block">
                                    {{ option.description }}
                                </span>
                            </button>
                        </div>
                        <button
                            type="button"
                            class="export-button"
                            :disabled="exporting"
                            @click="exportPdf"
                        >
                            <span v-if="!exporting">Exporter en PDF</span>
                            <span v-else>Export en cours…</span>
                        </button>
                         <button
                            v-if="!isReaderOrExtended && isEditMode"
                            @click="openAddSlotPopup"
                            type="button"
                            class="add-slot-button"
                        >
                            + Ajouter un cours
                        </button>
                        <button
                            v-if="!isReaderOrExtended"
                            type="button"
                            class="generate-button"
                            :disabled="generating || !selectedSchoolYearId || !selectedWeekId"
                            @click="generateEdt"
                        >
                            <span v-if="!generating">Générer l'EDT</span>
                            <span v-else>Génération en cours…</span>
                        </button>
                    </div>
                </header>

                <p
                    v-if="exportError"
                    class="border-b border-rose-100 bg-rose-50 px-6 py-3 text-sm text-rose-700"
                >
                    {{ exportError }}
                </p>

                <!-- Bloc "conditions trop restrictives" : échec total du solveur -->
                <div
                    v-if="generateTooRestrictive && generateError"
                    class="border-b border-amber-200 bg-amber-50 px-6 py-5 text-sm"
                >
                    <div class="flex items-start gap-4">
                        <div class="mt-0.5 flex-shrink-0 text-amber-500">
                            <!-- Warning icon -->
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                                <path fill-rule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" />
                            </svg>
                        </div>
                        <div class="flex-1">
                            <p class="font-semibold text-amber-800 text-base mb-1">
                                Impossible de générer l'emploi du temps
                            </p>
                            <p class="text-amber-700 mb-3">
                                Les conditions sélectionnées sont trop restrictives : le solveur n'a trouvé aucune
                                solution valide<template v-if="generateError.count > 0"> pour {{ generateError.count }} cours</template><template v-else> dans le délai imparti</template>.
                                Veuillez réessayer avec moins de restrictions ou des conditions plus souples.
                            </p>
                            <details
                                v-if="generateError.count > 0 && generateError.items && generateError.items.length > 0"
                                class="mb-3"
                            >
                                <summary class="cursor-pointer text-amber-700 font-medium hover:text-amber-900 select-none">
                                    Afficher les détails ({{ generateError.count }} cours non placé{{ generateError.count > 1 ? 's' : '' }})
                                </summary>
                                <ul class="mt-2 space-y-1 pl-2 border-l-2 border-amber-300">
                                    <li v-for="(error, index) in generateError.items" :key="index" class="text-amber-800">
                                        <span class="font-medium">{{ error.slotInfo }}</span>
                                        <span class="text-amber-600"> — {{ error.reason }}</span>
                                    </li>
                                </ul>
                            </details>
                            <button
                                v-if="!isReaderOrExtended"
                                type="button"
                                class="generate-button"
                                :disabled="generating || regenerating"
                                @click="isRegenerateMode ? regenerateEdt() : generateEdt()"
                            >
                                Réessayer avec moins de restrictions
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Bloc erreurs standard (erreurs partielles ou système) -->
                <div
                    v-else-if="generateError"
                    class="border-b border-rose-100 bg-rose-50 px-6 py-4 text-sm text-rose-700"
                >
                    <p class="font-semibold mb-3">
                        {{ generateError.count }} erreur{{ generateError.count > 1 ? 's' : '' }}
                    </p>
                    <ul class="space-y-2">
                        <li v-for="(error, index) in generateError.items" :key="index" class="flex gap-2">
                            <span class="font-medium min-w-fit">{{ error.slotInfo }}:</span>
                            <span class="text-rose-600">{{ error.reason }}</span>
                        </li>
                    </ul>
                </div>

                <p
                    v-if="generateSuccess"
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
                        <li class="flex items-center gap-2">
                            <span class="inline-flex h-3 w-3 rounded-sm border border-slate-300" style="background-color: #FFFF0C" />
                            <span class="hidden sm:inline">Cours Magistral</span>
                            <span class="sm:hidden">CM</span>
                        </li>
                        <li class="flex items-center gap-2">
                            <span class="inline-flex h-3 w-3 rounded-sm border border-slate-300" style="background-color: #FFBBB4" />
                            <span class="hidden sm:inline">Travaux Dirigés</span>
                            <span class="sm:hidden">TD</span>
                        </li>
                        <li class="flex items-center gap-2">
                            <span class="inline-flex h-3 w-3 rounded-sm border border-slate-300" style="background-color: #B4FFFF" />
                            <span class="hidden sm:inline">Travaux Pratiques</span>
                            <span class="sm:hidden">TP</span>
                        </li>
                        <li class="flex items-center gap-2">
                            <span class="inline-flex h-3 w-3 rounded-sm border border-slate-300" style="background-color: #A0FFA0" />
                            <span class="hidden sm:inline">Situation d'Apprentissage et d'Évaluation</span>
                            <span class="sm:hidden">SAE</span>
                        </li>
                    </ul>
                </div>

                <div
                    ref="timetableWrapperRef"
                    class="rounded-b-2xl bg-white p-6 flex gap-4"
                    :class="{
                        'timetable-export--landscape': isExportingPdf && orientation === 'horizontal',
                    }"
                >
                    <div class="flex-1 min-w-0">
                        <TimetableGrid
                            v-if="orientation === 'vertical'"
                            :events="filteredEvents"
                            :highlighted-group="selectedGroup"
                            :title="selectedGroupYearLabel ?? 'Emploi du temps'"
                            :is-edit-mode="isEditMode"
                            :external-dragged-event="externalDraggedEvent"
                            @event-drop="handleEventDrop"
                            @refresh="loadEventsForSelection"
                        />
                        <HorizontalTimetableGrid
                            v-else
                            :events="filteredEvents"
                            :group-structure="promoGroupStructure"
                            :promo-label="selectedPromoLabel ?? undefined"
                            :group-rows="groupRows"
                            :is-exporting="isExportingPdf"
                            :is-edit-mode="isEditMode"
                            :external-dragged-event="externalDraggedEvent"
                            @event-drop="handleEventDrop"
                            @refresh="loadEventsForSelection"
                        />
                    </div>

                    <div 
                        v-if="isEditMode" 
                        class="w-72 border-l border-slate-200 pl-6 flex flex-col gap-4 transition-all duration-300"
                        @dragover.prevent
                        @drop="onDropToStaging"
                    >
                        <div class="flex items-center justify-between">
                            <h3 class="font-bold text-slate-700">Zone d'attente</h3>
                            <span class="text-xs bg-slate-100 px-2 py-1 rounded-full text-slate-600">{{ stagedEvents.length }}</span>
                        </div>

                        <!-- Bouton Regénérer l'EDT -->
                        <button
                            type="button"
                            class="regenerate-button"
                            :disabled="regenerating || !selectedSchoolYearId || !selectedWeekId"
                            @click="regenerateEdt"
                        >
                            <span v-if="!regenerating">Regénérer l'EDT</span>
                            <span v-else>Régénération en cours…</span>
                        </button>
                        
                        <div class="flex-1 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 p-3 min-h-[300px] flex flex-col gap-3 overflow-y-auto">
                            <div v-if="stagedEvents.length === 0" class="flex flex-col items-center justify-center h-32 text-slate-400 text-sm text-center italic">
                                <p>Glissez des cours ici pour<br>les mettre en attente</p>
                            </div>
                            
                            <div 
                                v-for="(event, idx) in stagedEvents" 
                                :key="idx"
                                draggable="true"
                                @dragstart="onStagingDragStart($event, event)"
                                @dragend="onStagingDragEnd"
                                @dblclick.stop="openEditPopupForStagedEvent(event)"
                                class="bg-white p-3 rounded-lg shadow-sm border border-slate-200 cursor-move hover:shadow-md transition-shadow group relative"
                            >
                                <!-- Edit Button -->
                                <button
                                    @click.stop="openEditPopupForStagedEvent(event)"
                                    class="absolute top-2 right-2 p-1 bg-white/50 hover:bg-white/80 rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                    title="Modifier le créneau"
                                >
                                    <Pencil :size="12" class="text-gray-700" />
                                </button>
                                <div class="flex justify-between items-start mb-2">
                                    <span class="font-bold text-slate-800 text-sm">{{ event.teaching?.title ?? 'Sans titre' }}</span>
                                    <span class="text-xs font-mono bg-slate-100 px-1.5 py-0.5 rounded">{{ event.type ?? 'N/A' }}</span>
                                </div>
                                <div class="text-xs text-slate-600 mb-1">
                                    <span class="font-medium">Prof:</span> {{ event.teachers?.map(t => t.user?.acronym).join(', ') || 'Non assigné' }}
                                </div>
                                <div class="text-xs text-slate-600 mb-2">
                                    <span class="font-medium">Salle:</span> {{ event.salle || 'Non assignée' }}
                                </div>
                                <div class="text-xs text-slate-500 flex gap-1 flex-wrap">
                                    <span v-for="g in (Array.isArray(event.cible) ? event.cible : [event.cible])" :key="g" class="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-medium">{{ g }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
        <EditCalendarPopup 
             v-if="!isReaderOrExtended && calendarStore.showingEditCalendarPopup"
             @slot-updated="loadEventsForSelection"
        />
        <AddSlotPopup 
             v-if="!isReaderOrExtended && calendarStore.showingAddSlotPopup"
             @slot-created="loadEventsForSelection"
        />
    </MainLayout>
</template>

<style scoped>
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
  
