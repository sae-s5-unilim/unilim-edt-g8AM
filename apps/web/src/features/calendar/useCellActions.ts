import { computed, inject, ref, type Ref } from 'vue';
import { CalendarGroup, CalendarWeek, SlotType } from '@/types/models/calendars';
import { useCalendarStore } from '@/stores/calendar';
import { calendarActionsKey } from '@/features/calendar/calendarActions';
import { canCopyInto } from '@/features/calendar/slotPayload';

/**
 * Gestes d'une case du calendrier prévisionnel, communs aux deux dispositions (semaines en lignes,
 * semaines en colonnes) : ajout par clic, Entrée ou clic droit, dépôt d'un créneau glissé.
 */
export function useCellActions(
  groupData: Ref<CalendarGroup>,
  weekData: Ref<CalendarWeek>,
  readonly: Ref<boolean>,
) {
  const calendarStore = useCalendarStore();
  const calendarActions = inject(calendarActionsKey, null);
  const isDragOver = ref(false);

  const groupType = computed<SlotType | null>(() => {
    if (groupData.value.type) return groupData.value.type;
    return groupData.value.contents?.[0]?.type ?? null;
  });

  const groupLabel = computed(
    () => groupData.value.name ?? groupData.value.label ?? groupData.value.code ?? null,
  );

  // Un cours glissé ne se dépose que dans une case du même type.
  const draggedSlot = computed(() => calendarStore.draggedSlot);
  const dropAllowed = computed(() =>
    draggedSlot.value ? canCopyInto(draggedSlot.value.type, groupType.value) : false,
  );
  const dropState = computed<'ok' | 'no' | null>(() => {
    if (!draggedSlot.value || readonly.value) return null;
    return dropAllowed.value ? 'ok' : 'no';
  });

  const handleDragOver = (event: DragEvent) => {
    if (readonly.value || !draggedSlot.value) return;
    if (!dropAllowed.value) {
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    isDragOver.value = true;
  };

  const handleDragLeave = () => {
    if (!readonly.value) isDragOver.value = false;
  };

  const handleDrop = (event: DragEvent) => {
    isDragOver.value = false;
    if (readonly.value) return;
    const dragged = draggedSlot.value;
    if (!dragged) return;
    event.preventDefault();
    calendarStore.endSlotDrag();
    const type = groupType.value;
    if (type && canCopyInto(dragged.type, type)) {
      void calendarActions?.copySlot(dragged.content, {
        type,
        groupData: groupData.value,
        weekData: weekData.value,
      });
    }
  };

  const canAdd = computed(() => !readonly.value && groupType.value !== null);

  const addLabel = computed(
    () =>
      `Ajouter un créneau ${groupType.value ?? ''}${groupLabel.value ? ` · ${groupLabel.value}` : ''}`,
  );

  const isInsideSlot = (target: EventTarget | null): boolean =>
    target instanceof Element && target.closest('.calendar-slot') !== null;

  // La fenêtre d'ajout s'ouvre sur la case : type de cours, groupe et semaine sont déjà choisis.
  const openAddWindow = () => {
    const type = groupType.value;
    if (!type) return;
    calendarStore.showAddCalendarPopup({
      type,
      groupData: groupData.value,
      weekData: weekData.value,
      teacherIds: [],
    });
  };

  const handleClick = (event: MouseEvent) => {
    if (!canAdd.value || isInsideSlot(event.target)) return;
    openAddWindow();
  };

  const handleKeydown = (event: KeyboardEvent) => {
    if (!canAdd.value || event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openAddWindow();
  };

  const handleContextMenu = (event: MouseEvent) => {
    // Le menu d'un créneau est ouvert par le créneau lui-même.
    if (!canAdd.value || isInsideSlot(event.target)) return;
    const type = groupType.value;
    if (!type) return;
    event.preventDefault();
    calendarStore.showContextMenu({
      x: event.clientX,
      y: event.clientY,
      type,
      groupData: groupData.value,
      weekData: weekData.value,
    });
  };

  return {
    groupType,
    groupLabel,
    draggedSlot,
    dropAllowed,
    dropState,
    isDragOver,
    canAdd,
    addLabel,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleClick,
    handleKeydown,
    handleContextMenu,
  };
}
