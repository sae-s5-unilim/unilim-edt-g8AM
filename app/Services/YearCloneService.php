<?php

namespace App\Services;

use App\Models\Alert;
use App\Models\Groups\Group;
use App\Models\Groups\Promotion;
use App\Models\Groups\Subgroup;
use App\Models\RoomAvailability;
use App\Models\Semester;
use App\Models\Slot;
use App\Models\Teacher;
use App\Models\TeacherAvailability;
use App\Models\Teaching;
use App\Models\TeachingRoomType;
use App\Models\Trimester;
use App\Models\Week;
use App\Models\Year;
use Illuminate\Support\Facades\DB;

class YearCloneService
{
    /**
     * Duplicate an entire academic year with all its associated structure.
     */
    public function duplicateYear(Year $sourceYear, string $newName): Year
    {
        $sourceYear->load([
            'semesters',
            'trimesters',
            'weeks',
            'promotions.academicGroups.subgroups',
            'promotions.semesters',
            'teachers',
            'teachings.teachers',
            'teachings.roomTypeAssignments',
            'alerts',
        ]);

        return DB::transaction(function () use ($sourceYear, $newName) {
            // 1. Create target Year
            $newYear = Year::create([
                'name' => $newName,
                'periodicity' => $sourceYear->periodicity,
            ]);

            // 2. Clone Periods (Semesters / Trimesters)
            $semesterMap = $this->cloneSemesters($sourceYear, $newYear);
            $trimesterMap = $this->cloneTrimesters($sourceYear, $newYear);

            // 3. Clone Weeks
            $weekMap = $this->cloneWeeks($sourceYear, $newYear);

            // 4. Clone Promotions, Groups, Subgroups
            [$promotionMap, $groupMap, $subgroupMap] = $this->clonePromotions($sourceYear, $newYear, $semesterMap);

            // 5. Clone Teachers & Availabilities
            $teacherMap = $this->cloneTeachers($sourceYear, $newYear, $weekMap);

            // 6. Clone Room Availabilities
            $this->cloneRoomAvailabilities($weekMap);

            // 7. Clone Teachings & Assignments
            $teachingMap = $this->cloneTeachings($sourceYear, $newYear, $semesterMap, $trimesterMap, $teacherMap);

            // 8. Clone Slots
            $this->cloneSlots($teachingMap, $teacherMap, $promotionMap, $groupMap, $subgroupMap, $weekMap);

            // 9. Clone Alerts
            $this->cloneAlerts($sourceYear, $newYear);

            return $newYear;
        });
    }

    private function cloneSemesters(Year $sourceYear, Year $newYear): array
    {
        $semesterMap = [];
        if ($sourceYear->periodicity === 'Semestrial') {
            foreach ($sourceYear->semesters as $semester) {
                $newSemester = Semester::create([
                    'semester_number' => $semester->semester_number,
                    'year_id' => $newYear->id,
                ]);
                $semesterMap[$semester->id] = $newSemester->id;
            }
        }
        return $semesterMap;
    }

    private function cloneTrimesters(Year $sourceYear, Year $newYear): array
    {
        $trimesterMap = [];
        if ($sourceYear->periodicity === 'Trimestrial') {
            foreach ($sourceYear->trimesters as $trimester) {
                $newTrimester = Trimester::create([
                    'trimester_number' => $trimester->trimester_number,
                    'year_id' => $newYear->id,
                ]);
                $trimesterMap[$trimester->id] = $newTrimester->id;
            }
        }
        return $trimesterMap;
    }

    private function cloneWeeks(Year $sourceYear, Year $newYear): array
    {
        $weekMap = [];
        foreach ($sourceYear->weeks as $week) {
            $newWeek = Week::create([
                'name' => $week->name,
                'week_number' => $week->week_number,
                'year_id' => $newYear->id,
            ]);
            $weekMap[$week->id] = $newWeek->id;
        }
        return $weekMap;
    }

    private function clonePromotions(Year $sourceYear, Year $newYear, array $semesterMap): array
    {
        $promotionMap = [];
        $groupMap = [];
        $subgroupMap = [];

        foreach ($sourceYear->promotions as $promotion) {
            $newPromotion = Promotion::create([
                'name' => $promotion->name,
                'year_id' => $newYear->id,
            ]);
            $promotionMap[$promotion->id] = $newPromotion->id;

            if (!empty($semesterMap) && $promotion->semesters->isNotEmpty()) {
                $newSemesterIds = $promotion->semesters
                    ->map(fn($s) => $semesterMap[$s->id] ?? null)
                    ->filter()
                    ->values()
                    ->toArray();
                $newPromotion->semesters()->sync($newSemesterIds);
            }

            foreach ($promotion->academicGroups as $group) {
                $newGroup = Group::create([
                    'name' => $group->name,
                    'promotion_id' => $newPromotion->id,
                ]);
                $groupMap[$group->id] = $newGroup->id;

                foreach ($group->subgroups as $subgroup) {
                    $newSubgroup = Subgroup::create([
                        'name' => $subgroup->name,
                        'group_id' => $newGroup->id,
                        'students_count' => $subgroup->students_count ?? 0,
                    ]);
                    $subgroupMap[$subgroup->id] = $newSubgroup->id;
                }
            }
        }

        return [$promotionMap, $groupMap, $subgroupMap];
    }

    private function cloneTeachers(Year $sourceYear, Year $newYear, array $weekMap): array
    {
        $teacherMap = [];
        foreach ($sourceYear->teachers as $teacher) {
            $newTeacher = Teacher::create([
                'user_id' => $teacher->user_id,
                'year_id' => $newYear->id,
            ]);
            $teacherMap[$teacher->id] = $newTeacher->id;

            $availabilities = TeacherAvailability::where('teacher_id', $teacher->id)->get();
            foreach ($availabilities as $avail) {
                TeacherAvailability::create([
                    'teacher_id' => $newTeacher->id,
                    'week_id' => $weekMap[$avail->week_id] ?? $avail->week_id,
                    'day_id_enum' => $avail->day_id_enum,
                    'available_from' => $avail->available_from,
                    'available_to' => $avail->available_to,
                ]);
            }
        }
        return $teacherMap;
    }

    private function cloneRoomAvailabilities(array $weekMap): void
    {
        foreach ($weekMap as $oldWeekId => $newWeekId) {
            $roomAvails = RoomAvailability::where('week_id', $oldWeekId)->get();
            foreach ($roomAvails as $roomAvail) {
                RoomAvailability::create([
                    'room_id' => $roomAvail->room_id,
                    'week_id' => $newWeekId,
                    'day_id_enum' => $roomAvail->day_id_enum,
                    'available_from' => $roomAvail->available_from,
                    'available_to' => $roomAvail->available_to,
                ]);
            }
        }
    }

    private function cloneTeachings(Year $sourceYear, Year $newYear, array $semesterMap, array $trimesterMap, array $teacherMap): array
    {
        $teachingMap = [];
        foreach ($sourceYear->teachings as $teaching) {
            $newTeaching = Teaching::create([
                'title' => $teaching->title,
                'apogee_code' => $teaching->apogee_code,
                'tp_hours_initial' => $teaching->tp_hours_initial,
                'tp_hours_continued' => $teaching->tp_hours_continued,
                'td_hours_initial' => $teaching->td_hours_initial ?? 0,
                'td_hours_continued' => $teaching->td_hours_continued,
                'cm_hours_initial' => $teaching->cm_hours_initial,
                'cm_hours_continued' => $teaching->cm_hours_continued,
                'semester_id' => $teaching->semester_id ? ($semesterMap[$teaching->semester_id] ?? null) : null,
                'trimester_id' => $teaching->trimester_id ? ($trimesterMap[$teaching->trimester_id] ?? null) : null,
                'year_id' => $newYear->id,
            ]);
            $teachingMap[$teaching->id] = $newTeaching->id;

            if ($teaching->teachers->isNotEmpty()) {
                $newTeacherIds = $teaching->teachers
                    ->map(fn($t) => $teacherMap[$t->id] ?? null)
                    ->filter()
                    ->values()
                    ->toArray();
                $newTeaching->teachers()->sync($newTeacherIds);
            }

            foreach ($teaching->roomTypeAssignments as $assignment) {
                TeachingRoomType::create([
                    'teaching_id' => $newTeaching->id,
                    'room_id' => $assignment->room_id,
                    'type_id' => $assignment->type_id,
                ]);
            }
        }
        return $teachingMap;
    }

    private function cloneSlots(
        array $teachingMap,
        array $teacherMap,
        array $promotionMap,
        array $groupMap,
        array $subgroupMap,
        array $weekMap
    ): void {
        if (empty($teachingMap)) {
            return;
        }

        $sourceSlots = Slot::whereIn('teaching_id', array_keys($teachingMap))->get();
        foreach ($sourceSlots as $slot) {
            $newSlot = Slot::create([
                'duration' => $slot->duration,
                'teaching_id' => $teachingMap[$slot->teaching_id] ?? null,
                'substitute_teacher_id' => $slot->substitute_teacher_id ? ($teacherMap[$slot->substitute_teacher_id] ?? null) : null,
                'promotion_id' => $slot->promotion_id ? ($promotionMap[$slot->promotion_id] ?? null) : null,
                'group_id' => $slot->group_id ? ($groupMap[$slot->group_id] ?? null) : null,
                'subgroup_id' => $slot->subgroup_id ? ($subgroupMap[$slot->subgroup_id] ?? null) : null,
                'is_neutralized' => $slot->is_neutralized,
                'is_evaluation' => $slot->is_evaluation,
                'is_replaced' => $slot->is_replaced,
                'week_id' => $slot->week_id ? ($weekMap[$slot->week_id] ?? null) : null,
                'type' => $slot->type,
            ]);

            if ($slot->teachers->isNotEmpty()) {
                $newTeacherIds = $slot->teachers
                    ->map(fn($t) => $teacherMap[$t->id] ?? null)
                    ->filter()
                    ->values()
                    ->toArray();
                $newSlot->teachers()->sync($newTeacherIds);
            }
        }
    }

    private function cloneAlerts(Year $sourceYear, Year $newYear): void
    {
        foreach ($sourceYear->alerts as $alert) {
            Alert::create([
                'message' => $alert->message,
                'year_id' => $newYear->id,
            ]);
        }
    }
}
