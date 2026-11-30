import type { CreateSlot } from '@unilim-edt/shared';
import { SlotType, type CalendarContent, type CalendarGroup } from '@/types/models/calendars';

/** Ce que le calendrier sait d'une case : son type de cours et le groupe qu'elle représente. */
export interface SlotTarget {
  type: SlotType;
  groupData: Pick<CalendarGroup, 'id' | 'promotionId'>;
  weekId: number;
  teachingId: number;
}

export interface NewSlotInput extends SlotTarget {
  hours: number;
  teacherIds: number[];
  substituteTeacherId?: number | null;
  isNeutralized?: boolean;
  isEvaluation?: boolean;
  isExtraTimeIncluded?: boolean;
  extraTimeMinutes?: number | null;
  isAutonomous?: boolean;
  isReplaced?: boolean;
}

/**
 * Corps de `POST /slots`. Un CM s'adresse à la promotion de la case, un TD à son groupe, un TP à
 * son sous-groupe : l'API refuse tout autre public.
 */
export function buildSlotPayload(input: NewSlotInput): CreateSlot {
  const { type, groupData } = input;
  return {
    weekId: input.weekId,
    teachingId: input.teachingId,
    courseType: type,
    durationMinutes: Math.round(input.hours * 60),
    promotionId: type === SlotType.CM ? groupData.promotionId : null,
    groupId: type === SlotType.TD ? groupData.id : null,
    subgroupId: type === SlotType.TP ? groupData.id : null,
    teacherIds: input.teacherIds,
    substituteTeacherId: input.substituteTeacherId ?? null,
    isNeutralized: input.isNeutralized ?? false,
    isEvaluation: input.isEvaluation ?? false,
    isExtraTimeIncluded: input.isExtraTimeIncluded ?? true,
    extraTimeMinutes: input.extraTimeMinutes ?? null,
    isAutonomous: input.isAutonomous ?? false,
    isReplaced: input.isReplaced ?? false,
  };
}

/**
 * Corps de `POST /slots` pour copier un créneau dans une autre case : mêmes heures, mêmes
 * enseignants, mêmes indicateurs ; seuls la semaine et le public viennent de la case visée.
 */
export function copySlotPayload(source: CalendarContent, target: SlotTarget): CreateSlot {
  return buildSlotPayload({
    ...target,
    hours: source.hours,
    teacherIds: source.teacherIds ?? source.teachers.map((teacher) => teacher.id),
    substituteTeacherId: source.substituteId ?? null,
    isNeutralized: source.isNeutralized,
    isEvaluation: source.isEvaluation,
    isExtraTimeIncluded: source.isExtraTimeIncluded,
    extraTimeMinutes: source.extraTimeMinutes,
    isAutonomous: source.isAutonomous,
    isReplaced: source.isReplaced,
  });
}

/** Un créneau ne se copie que dans une case du même type (un CM dans une case CM, un TD dans un TD). */
export function canCopyInto(sourceType: SlotType, targetType: SlotType | null): boolean {
  return targetType !== null && sourceType === targetType;
}
