import { toSlotType } from '@/services/adapters';
import type { EditCalendarPopupData } from '@/stores/calendar';
import type { EdtEvent } from '@/types/models/edt';

/** Code affiché d'un enseignant : son acronyme, sinon son code, sinon « ? ». */
const teacherCode = (teacher: EdtEvent['teachers'][number]): string =>
  teacher.user?.acronym ?? teacher.code ?? '?';

/**
 * Données de la fenêtre de modification d'un cours de l'emploi du temps, posé dans une grille ou
 * en zone d'attente : le cours sous la forme du calendrier, sans groupe ni semaine du prévisionnel.
 */
export function toEditPopupData(event: EdtEvent): EditCalendarPopupData {
  return {
    slot: {
      id: event.id,
      hours: Number(event.duration) / 60,
      type: toSlotType(event.type),
      isNeutralized: Boolean(event.is_neutralized),
      isEvaluation: Boolean(event.is_evaluation),
      isExtraTimeIncluded: event.is_extra_time_included ?? true,
      extraTimeMinutes: event.extra_time_minutes ?? null,
      isAutonomous: Boolean(event.is_autonomous),
      isLocked: Boolean(event.is_locked),
      isPostponedCopy: event.postponement?.role === 'COPY',
      teachers: event.teachers.map((teacher) => ({ id: teacher.id, code: teacherCode(teacher) })),
      teacherCodes: event.teachers.map(teacherCode),
      assigned_rooms: event.rooms.map((room) => ({ id: room.id, name: room.name })),
      teacherIds: event.teachers.map((teacher) => teacher.id),
      weekId: event.week_id,
      teachingId: event.teaching_id,
      start: event.start_time,
      day: event.day_id,
      timetableId: event.id,
      groupId: event.group_id,
      subgroupId: event.subgroup_id,
    },
    groupData: {
      id: 0,
      contents: [],
      promotionId: event.promotion_id,
      type: toSlotType(event.type),
    },
    weekData: {
      id: event.week_id,
      week: 0,
      groups: [],
    },
  };
}
