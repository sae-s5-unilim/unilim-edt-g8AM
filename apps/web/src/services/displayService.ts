import type { CourseType, CourseTypeStyle } from "@unilim-edt/shared";
import { api } from "@/api/client";
import type { SlotTypeModel } from "@/types/models/slotTypes";

/**
 * Types de cours (CM, TD, TP…) au format historique du front. La position sert d'identifiant :
 * elle est unique, et c'est ainsi que l'ancienne base numérotait ses types.
 */
export const toSlotType = (s: CourseTypeStyle): SlotTypeModel & { courseType: CourseType } => ({
    id: s.position,
    name: s.name,
    acronym: s.courseType,
    color: s.color,
    order: s.position,
    courseType: s.courseType,
});

/** `GET /api/course-type-styles`, trié dans l'ordre d'affichage. */
export async function getSlotTypes(): Promise<(SlotTypeModel & { courseType: CourseType })[]> {
    const styles = (await api.get<CourseTypeStyle[]>("/course-type-styles")).data;
    return styles.map(toSlotType).sort((a, b) => a.order - b.order);
}
