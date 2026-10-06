<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Slot;
use App\Models\Week;
use App\Models\Teaching;
use App\Models\TeachingRoomType;
use App\Models\SlotType;
use App\Models\Groups\Promotion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CalendarController extends Controller
{
    /**
     * Récupère les slots pour une semaine donnée
     */
    public function getSlots($week_id): JsonResponse
    {
        try {
            $week = Week::with(['slots' => function ($query) {
                $query->with(['teachers.user', 'substituteTeacher', 'teaching', 'promotion', 'group', 'subgroup']);
            }])->findOrFail($week_id);

            $slots = $week->slots->map(function ($slot) {
                return $this->formatSlotWithRoomWhitelist($slot);
            });

            return response()->json([
                'message' => 'Slots récupérés avec succès',
                'slots' => $slots
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Crée un nouveau slot dans l'emploi du temps
     */
    public function storeSlot(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'duration' => 'required|numeric|min:0',
                'teacher_ids' => 'required|array|min:1',
                'teacher_ids.*' => 'exists:teachers,id',
                'teaching_id' => 'required|exists:teachings,id',
                'substitute_teacher_id' => 'nullable|exists:teachers,id',
                'promotion_id' => 'nullable|exists:promotions,id',
                'group_id' => 'nullable|exists:groups,id',
                'subgroup_id' => 'nullable|exists:subgroups,id',
                'is_evaluation' => 'nullable|boolean',
                'is_replaced' => 'nullable|boolean',
                'is_neutralized' => 'nullable|boolean',
                'week_id' => 'required|exists:weeks,id',
                'type' => 'required|in:CM,TD,TP'
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'error' => 'Données invalides',
                    'messages' => $validator->errors()
                ], 422);
            }

            // TODO: Lot of exploits checks
            if ($request->type === 'CM' && !$request->promotion_id) {
                return response()->json([
                    'error' => 'La promotion_id est requise pour un cours de type CM'
                ], 422);
            }

            if ($request->type === 'TD' && !$request->group_id) {
                return response()->json([
                    'error' => 'La group_id est requise pour un cours de type TD'
                ], 422);
            }

            if ($request->type === 'TP' && !$request->subgroup_id) {
                return response()->json([
                    'error' => 'La subgroup_id est requise pour un cours de type TP'
                ], 422);
            }

            // Vérifier que l'enseignant n'a pas déjà un cours à ce moment
            // $existingSlot = Slot::where('week_id', $request->week_id)
            //     ->where(function ($query) use ($request) {
            //         $query->where('teacher_id', $request->teacher_id)
            //             ->orWhere('substitute_teacher_id', $request->teacher_id);
            //     })
            //     ->first();

            // if ($existingSlot) {
            //     return response()->json([
            //         'error' => 'L\'enseignant a déjà un cours prévu à ce moment'
            //     ], 422);
            // }

            $slotData = $request->only([
                'duration',
                'teaching_id',
                'substitute_teacher_id',
                'promotion_id',
                'group_id',
                'subgroup_id',
                'is_evaluation',
                'is_replaced',
                'is_neutralized',
                'week_id',
                'type',
            ]);

            $slot = Slot::create($slotData);
            $slot->teachers()->sync($request->teacher_ids);

            // Charger les relations pour la réponse
            $slot->load(['teachers.user', 'substituteTeacher', 'teaching', 'promotion']);

            return response()->json([
                'message' => 'Slot créé avec succès',
                'slot' => $slot
            ], 201);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Met à jour un slot existant
     */
    public function updateSlot(Request $request, Slot $slot): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'duration' => 'required|numeric|min:0',
                'is_evaluation' => 'nullable|boolean',
                'is_replaced' => 'nullable|boolean',
                'is_neutralized' => 'nullable|boolean',
                'substitute_teacher_id' => 'nullable|exists:teachers,id',
                'teacher_ids' => 'sometimes|array|min:1',
                'teacher_ids.*' => 'exists:teachers,id',
                'room_ids' => 'nullable|array',
                'room_ids.*' => 'exists:rooms,id',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'error' => 'Données invalides',
                    'messages' => $validator->errors()
                ], 422);
            }

            $payload = $validator->validated();

            $teacherIds = $payload['teacher_ids'] ?? null;
            $roomIds = $payload['room_ids'] ?? null;
            unset($payload['teacher_ids']);
            unset($payload['room_ids']);

            $slot->fill($payload);
            $slot->save();

            if ($teacherIds !== null) {
                $slot->teachers()->sync($teacherIds);

                // Note: Timetable teacher/room updates are now handled separately
                // via the Timetable API. Slots and Timetables are independent.
            }

            // Room IDs are not directly stored on slots, only on timetables
            // If you need to update rooms, use the Timetable API

            $slot->load(['teachers.user', 'substituteTeacher', 'teaching', 'promotion']);

            return response()->json([
                'message' => 'Slot mis à jour avec succès',
                'slot' => $this->formatSlotWithRoomWhitelist($slot),
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Supprime un slot
     */
    public function destroySlot(Slot $slot): JsonResponse
    {
        try {
            $slot->delete();

            return response()->json([
                'message' => 'Slot supprimé avec succès'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function getCalendarData($teachingId): JsonResponse
    {
        try {
            $teaching = Teaching::findOrFail($teachingId);
            $structure = $this->resolvePromotionsStructure($teaching);
            $yearId = $teaching->year_id;

            // Récupérer les semaines avec leurs créneaux
            $weeks = Week::where('year_id', $yearId)
                        ->with([
                            'slots.teachers.user',
                            'slots.teaching',
                            'slots.substituteTeacher',
                            'slots.promotion.academicGroups.subgroups',
                            'slots.group.promotion',
                'slots.subgroup.group.promotion'
                        ])
                        ->orderBy('week_number')
                        ->get();

            $promotions = $structure['promotions'];

            if ($promotions->isEmpty()) {
                return response()->json([]);
            }

            $calendarData = $weeks->map(function ($week) use ($promotions, $teachingId, $structure) {
                $weekSlotsForTeaching = $week->slots
                    ->where('teaching_id', $teachingId);

                if ($structure['isFiltered']) {
                    $weekSlotsForTeaching = $weekSlotsForTeaching->filter(function ($slot) use ($structure) {
                        return $this->slotMatchesStructure($slot, $structure);
                    });
                }

                return [
                    'id' => $week->id,
                    'week' => $week->week_number,
                    'groups' => $this->formatPromotionsForWeek($weekSlotsForTeaching, $promotions),
                ];
            })->values()->all();

            return response()->json($calendarData);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    private function resolvePromotionsStructure(Teaching $teaching): array
    {
        $default = function () use ($teaching) {
            $promotions = Promotion::with(['academicGroups.subgroups'])
                ->where('year_id', $teaching->year_id)
                ->get();

            $groupIds = $promotions
                ->flatMap(fn ($promotion) => $promotion->academicGroups)
                ->pluck('id')
                ->unique()
                ->values();

            $subgroupIds = $promotions
                ->flatMap(fn ($promotion) => $promotion->academicGroups)
                ->flatMap(fn ($group) => $group->subgroups)
                ->pluck('id')
                ->unique()
                ->values();

            return [
                'promotions' => $promotions,
                'promotionIds' => $promotions->pluck('id')->unique()->values(),
                'groupIds' => $groupIds,
                'subgroupIds' => $subgroupIds,
                'isFiltered' => false,
            ];
        };

        if (!$teaching->semester_id) {
            return $default();
        }

        $teaching->loadMissing('semester.promotions.academicGroups.subgroups');
        $semester = $teaching->semester;

        if (!$semester || $semester->promotions->isEmpty()) {
            return $default();
        }

        $promotions = $semester->promotions;
        $promotionIds = $promotions->pluck('id')->unique()->values();
        $groupIds = $promotions
            ->flatMap(fn ($promotion) => $promotion->academicGroups)
            ->pluck('id')
            ->unique()
            ->values();
        $subgroupIds = $promotions
            ->flatMap(fn ($promotion) => $promotion->academicGroups)
            ->flatMap(fn ($group) => $group->subgroups)
            ->pluck('id')
            ->unique()
            ->values();

        $promotions = Promotion::query()
            ->whereIn('id', $promotionIds)
            ->with(['academicGroups' => function ($groupQuery) use ($groupIds, $subgroupIds) {
                $groupQuery->whereIn('id', $groupIds)
                    ->with(['subgroups' => function ($subgroupQuery) use ($subgroupIds) {
                        $subgroupQuery->whereIn('id', $subgroupIds);
                    }]);
            }])
            ->get();

        return [
            'promotions' => $promotions,
            'promotionIds' => $promotionIds,
            'groupIds' => $groupIds,
            'subgroupIds' => $subgroupIds,
            'isFiltered' => true,
        ];
    }

    private function slotMatchesStructure(Slot $slot, array $structure): bool
    {
        $promotionIds = $structure['promotionIds'] ?? collect();
        $groupIds = $structure['groupIds'] ?? collect();
        $subgroupIds = $structure['subgroupIds'] ?? collect();

        switch ($slot->type) {
            case 'CM':
                return $slot->promotion_id && $promotionIds->contains($slot->promotion_id);
            case 'TD':
                return $slot->group_id && $groupIds->contains($slot->group_id);
            case 'TP':
                return $slot->subgroup_id && $subgroupIds->contains($slot->subgroup_id);
            default:
                return true;
        }
    }

    private function formatPromotionsForWeek($slots, $promotions)
    {
        $promotionsWithSlots = $promotions->filter(function ($promotion) use ($slots) {
            return $slots->contains(fn ($slot) => $this->slotBelongsToPromotion($slot, $promotion));
        });

        if ($promotionsWithSlots->isEmpty()) {
            $defaultPromotion = $promotions->first();

            if (!$defaultPromotion) {
                return [];
            }

            return [[
                'id' => $defaultPromotion->id,
                'promotionId' => $defaultPromotion->id,
                'type' => 'CM',
                'contents' => [],
                'groups' => $this->formatGroups(collect(), $defaultPromotion->academicGroups, $defaultPromotion->id),
            ]];
        }

        return $promotionsWithSlots->map(function ($promotion) use ($slots) {
            $promotionSlots = $slots->filter(fn ($slot) => $this->slotBelongsToPromotion($slot, $promotion));

            return [
                'id' => $promotion->id,
                'promotionId' => $promotion->id,
                'type' => 'CM',
                'contents' => $this->formatSlotContents($promotionSlots->where('type', 'CM')),
                'groups' => $this->formatGroups($promotionSlots, $promotion->academicGroups, $promotion->id),
            ];
        })->values()->all();
    }

    private function slotBelongsToPromotion(Slot $slot, Promotion $promotion): bool
    {
        if ($slot->promotion_id && $slot->promotion_id === $promotion->id) {
            return true;
        }

        return match ($slot->type) {
            'TD' => optional($slot->group)->promotion_id === $promotion->id,
            'TP' => optional(optional($slot->subgroup)->group)->promotion_id === $promotion->id,
            default => false,
        };
    }

    private function formatGroups($promotionSlots, $groups, $promotionId)
    {
        return $groups->map(function ($group) use ($promotionSlots, $promotionId) {
            $groupSlots = $promotionSlots->where('group_id', $group->id);

            return [
                'id' => $group->id,
                'promotionId' => $promotionId,
                'type' => 'TD',
                'contents' => $this->formatSlotContents($groupSlots->where('type', 'TD')),
                'groups' => $this->formatSubgroups($promotionId, $promotionSlots, $group->subgroups),
            ];
        })->values()->all();
    }

    private function formatSubgroups($promotionId, $promotionSlots, $subgroups)
    {
        return $subgroups->map(function ($subgroup) use ($promotionSlots, $promotionId) {
            $subgroupSlots = $promotionSlots
                ->where('subgroup_id', $subgroup->id)
                ->where('type', 'TP');

            return [
                'id' => $subgroup->id,
                'promotionId' => $promotionId,
                'type' => 'TP',
                'contents' => $this->formatSlotContents($subgroupSlots->where('type', 'TP')),
            ];
        })->values()->all();
    }

    private function formatSlotContents($slots)
    {
        return $slots->map(function ($slot) {
            $teachers = $slot->teachers->map(function ($teacher) {
                return [
                    'id' => $teacher->id,
                    'code' => optional($teacher->user)->acronym,
                ];
            })->values();

            $data = [
                'id' => $slot->id,
                'hours' => $slot->duration,
                'type' => $slot->type,
                'teachers' => $teachers,
                'teacherIds' => $teachers->pluck('id'),
                'teacherCodes' => $teachers->pluck('code')->filter()->values(),
                'substituteId' => $slot->substituteTeacher ? $slot->substituteTeacher->id : null,
                'isNeutralized' => $slot->is_neutralized,
                'isEvaluation' => $slot->is_evaluation,
                'isReplaced' => $slot->is_replaced,
                'weekId' => $slot->week_id,
                'teachingId' => $slot->teaching_id,
            ];

            // Ajouter les IDs en fonction du type de slot
            switch($slot->type) {
                case 'CM':
                    $data['promotionId'] = $slot->promotion_id;
                    break;
                case 'TD':
                    $data['groupId'] = $slot->group_id;
                    break;
                case 'TP':
                    $data['subgroupId'] = $slot->subgroup_id;
                    break;
            }

            return $data;
        })->values()->all();
    }

    private function formatSlotWithRoomWhitelist($slot)
    {
        $slotData = $slot->toArray();
        
        $slotData['teachers'] = $slot->teachers->map(function ($teacher) {
            return [
                'id' => $teacher->id,
                'code' => optional($teacher->user)->acronym,
            ];
        })->toArray();

        // Note: Since timetables are now independent of slots, 
        // assigned rooms are stored in timetables, not in slots.
        // To get assigned rooms, query timetables directly.
        $slotData['assigned_rooms'] = [];

        $whitelistedRooms = TeachingRoomType::where('teaching_id', $slot->teaching_id)
            ->where('type_id', $this->getSlotTypeId($slot->type))
            ->pluck('room_id')
            ->toArray();

        $slotData['whitelisted_rooms'] = $whitelistedRooms;

        return $slotData;
    }

    private function getSlotTypeId($typeName)
    {
        $typeMap = [
            'CM' => 'CM',
            'TD' => 'TD',
            'TP' => 'TP'
        ];

        $slotType = SlotType::where('acronym', $typeMap[$typeName] ?? $typeName)->first();
        return $slotType ? $slotType->id : null;
    }

    public function checkAvailability(Request $request) {
        $weekId = $request->input('week_id');
        $dayId = $request->input('day_of_week');
        $startTime = $this->timeToMinutes($request->input('start_time'));
        $endTime = $this->timeToMinutes($request->input('end_time'));
        $teacherIds = $request->input('teacher_ids', []);
        $roomIds = $request->input('room_ids', []);
        $excludeTimetableId = $request->input('exclude_timetable_id');

        $busyTeachers = [];
        $busyRooms = [];

        $weekTimetables = \App\Models\Timetable::where('week_id', $weekId)
            ->where('day_id', $dayId)
            ->when($excludeTimetableId, function($q) use ($excludeTimetableId) {
                return $q->where('id', '!=', $excludeTimetableId);
            })
            ->with(['teachers', 'rooms'])
            ->get();
        
        $conflicts = $weekTimetables->filter(function($timetable) use ($startTime, $endTime) {
            $tStartTime = $this->timeToMinutes($timetable->start_time);
            $tEndTime = $tStartTime + $timetable->duration;

            return ($tStartTime < $endTime) && ($tEndTime > $startTime);
        });

        $allBusyTeacherIds = [];
        $allBusyRoomIds = [];

        foreach($conflicts as $timetable) {
            foreach($timetable->teachers as $teacher) {
                $allBusyTeacherIds[] = $teacher->id;
            }
            foreach($timetable->rooms as $room) {
                $allBusyRoomIds[] = $room->id;
            }
        }

        $allBusyTeacherIds = array_unique($allBusyTeacherIds);
        $allBusyRoomIds = array_unique($allBusyRoomIds);

        if (!empty($teacherIds)) {
            foreach($conflicts as $timetable) {
                foreach($timetable->teachers as $teacher) {
                    if (in_array($teacher->id, $teacherIds)) {
                         $name = $teacher->last_name . ' ' . $teacher->first_name;
                         if (!in_array($name, $busyTeachers)) {
                             $busyTeachers[] = $name;
                         }
                    }
                }
            }
        }

        if (!empty($roomIds)) {
            foreach($conflicts as $timetable) {
                foreach($timetable->rooms as $room) {
                    if (in_array($room->id, $roomIds)) {
                        if (!in_array($room->name, $busyRooms)) {
                            $busyRooms[] = $room->name;
                        }
                    }
                }
            }
        }

        return response()->json([
            'busy_teachers' => $busyTeachers,
            'busy_rooms' => $busyRooms,
            'all_busy_teacher_ids' => array_values($allBusyTeacherIds),
            'all_busy_room_ids' => array_values($allBusyRoomIds)
        ]);
    }

    private function timeToMinutes($time) {
        if (!$time) return 0;
        $parts = explode(':', $time);
        return ($parts[0] * 60) + $parts[1];
    }
}