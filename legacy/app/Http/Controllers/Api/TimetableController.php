<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Timetable;
use App\Models\Week;
use App\Models\RoomAvailability;
use App\Models\TeacherAvailability;
use App\Models\Groups\Promotion;
use App\Models\Groups\Subgroup;
use App\Models\Slot;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class TimetableController extends Controller
{
    const GENERATION_TIMEOUT = 120; // seconds

    /**
     * Get list of available constraints from the generator API
     */
    public function getConstraints(): JsonResponse
    {
        try {
            $generatorApiUrl = config('app.timetable_generator.api_url');
            $response = Http::timeout(self::GENERATION_TIMEOUT)->get($generatorApiUrl . "/constraints");

            if ($response->successful()) {
                return response()->json($response->json(), 200);
            } else {
                return response()->json([
                    'error' => 'Impossible de récupérer les contraintes depuis le générateur d\'emploi du temps.'
                ], 500);
            }
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Impossible de récupérer les contraintes depuis le générateur d\'emploi du temps.'
            ], 500);
        }
    }

    /**
     * Process and save timetable events
     *
     * @param int $weekId
     * @param array $events
     * @return void
     */
    private function processAndSaveEvents(int $weekId, array $events): void
    {
        DB::transaction(function () use ($weekId, $events) {
            // Delete existing entries for this week (ALL promotions)
            Timetable::where('week_id', $weekId)->delete();

            foreach ($events as $event) {
                $hasTime = !empty($event['startTime']) && !empty($event['endTime']);
                $hasDay = isset($event['dayIndex']);

                if (($hasTime && !$hasDay) || (!$hasTime && $hasDay)) {
                    $eventId = $event['slotId'] ?? 'unknown';
                    abort(422, "Event {$eventId} has inconsistent scheduling data. Both Time and Day must be provided together.");
                }

                $isPlaced = $hasTime && $hasDay;

                // Get data directly from event (new way) or fall back to slot lookup (legacy)
                $promotionId = $event['promotionId'] ?? null;
                $groupId = $event['groupId'] ?? null;
                $subgroupId = $event['subgroupId'] ?? null;
                $teachingId = $event['teachingId'] ?? null;
                $type = $event['type'] ?? null;
                $isNeutralized = $event['isNeutralized'] ?? false;
                $isEvaluation = $event['isEvaluation'] ?? false;
                $isReplaced = $event['isReplaced'] ?? false;
                $duration = null;

                // Legacy fallback: if data not provided directly, fetch from slot
                if (!$promotionId && !$teachingId && isset($event['slotId'])) {
                    $slot = \App\Models\Slot::with(['promotion', 'group.promotion', 'subgroup.group.promotion', 'teaching', 'teachers'])->find($event['slotId']);

                    if (!$slot) {
                        continue; // Skip if slot not found
                    }

                    // Extract promotion ID from slot hierarchy
                    if ($slot->promotion_id) {
                        $promotionId = $slot->promotion_id;
                    } elseif ($slot->group_id && $slot->group->promotion_id) {
                        $promotionId = $slot->group->promotion_id;
                    } elseif ($slot->subgroup_id && $slot->subgroup->group->promotion_id) {
                        $promotionId = $slot->subgroup->group->promotion_id;
                    }

                    $groupId = $slot->group_id;
                    $subgroupId = $slot->subgroup_id;
                    $teachingId = $slot->teaching_id;
                    $type = $slot->type;
                    $isNeutralized = $slot->is_neutralized ?? false;
                    $isEvaluation = $slot->is_evaluation ?? false;
                    $isReplaced = $slot->is_replaced ?? false;
                }

                // Skip if we still don't have a promotion ID
                if (!$promotionId) {
                    continue;
                }

                // Calculate duration from event data
                if ($isPlaced) {
                    if (isset($event['duration'])) {
                        // Duration provided directly in hours, convert to minutes
                        $duration = (int) ($event['duration'] * 60);
                    } else {
                        // Calculate from start and end times
                        $start = \Carbon\Carbon::parse($event['startTime']);
                        $end = \Carbon\Carbon::parse($event['endTime']);
                        $duration = $start->diffInMinutes($end);
                    }
                }

                $timetable = Timetable::create([
                    'week_id' => $weekId,
                    'promotion_id' => $promotionId,
                    'day_id' => $isPlaced ? $event['dayIndex'] : null,
                    'start_time' => $isPlaced ? $event['startTime'] : null,
                    'duration' => $duration,
                    'group_id' => $groupId,
                    'subgroup_id' => $subgroupId,
                    'teaching_id' => $teachingId,
                    'is_neutralized' => $isNeutralized,
                    'is_evaluation' => $isEvaluation,
                    'is_replaced' => $isReplaced,
                    'type' => $type,
                ]);

                if ($isPlaced) {
                    if (!empty($event['roomIds'])) {
                        $timetable->rooms()->attach($event['roomIds']);
                    }

                    if (!empty($event['teacherIds'])) {
                        $timetable->teachers()->attach($event['teacherIds']);
                    }
                }
            }
        });
    }

    public function index(Request $request, $yearId, $promotionId, $weekId)
    {
        // Verify that the week belongs to the specified year
        $week = Week::where('id', $weekId)
            ->where('year_id', $yearId)
            ->firstOrFail();

        // Verify that the promotion exists
        Promotion::findOrFail($promotionId);

        $timetables = Timetable::with(['rooms', 'teachers', 'teaching', 'group', 'subgroup'])
            ->where('week_id', $weekId)
            ->where('promotion_id', $promotionId)
            ->get();

        return response()->json($timetables);
    }

    public function store(Request $request, $weekId)
    {
        $request->validate([
            'events' => 'array',
            'events.*.slotId' => 'nullable|exists:slots,id', // Made optional for new format
            'events.*.teacherIds' => 'array',
            'events.*.teacherIds.*' => 'exists:teachers,id',
            'events.*.roomIds' => 'array',
            'events.*.roomIds.*' => 'exists:rooms,id',
            'events.*.startTime' => 'nullable', // Format HH:mm
            'events.*.endTime' => 'nullable', // Format HH:mm
            'events.*.dayIndex' => 'nullable|integer|min:0|max:6',
            // New direct fields
            'events.*.promotionId' => 'nullable|exists:promotions,id',
            'events.*.groupId' => 'nullable|exists:groups,id',
            'events.*.subgroupId' => 'nullable|exists:subgroups,id',
            'events.*.teachingId' => 'nullable|exists:teachings,id',
            'events.*.duration' => 'nullable|numeric|min:0',
            'events.*.type' => 'nullable|string',
            'events.*.isNeutralized' => 'nullable|boolean',
            'events.*.isEvaluation' => 'nullable|boolean',
            'events.*.isReplaced' => 'nullable|boolean',
        ]);

        // Verify that the week exists
        \App\Models\Week::findOrFail($weekId);

        $events = $request->events ?? [];

        $this->processAndSaveEvents($weekId, $events);

        return response()->json(['message' => 'Timetable updated successfully']);
    }

    /**
     * Store a single timetable entry without clearing existing entries
     */
    public function storeOne(Request $request, $weekId): JsonResponse
    {
        $data = $request->validate([
            'promotionId' => 'required|exists:promotions,id',
            'groupId' => 'nullable|exists:groups,id',
            'subgroupId' => 'nullable|exists:subgroups,id',
            'teachingId' => 'required|exists:teachings,id',
            'duration' => 'required|numeric|min:0',
            'type' => 'required|string',
            'isEvaluation' => 'nullable|boolean',
            'isNeutralized' => 'nullable|boolean',
            'isReplaced' => 'nullable|boolean',
            'roomIds' => 'nullable|array',
            'roomIds.*' => 'exists:rooms,id',
            'teacherIds' => 'nullable|array',
            'teacherIds.*' => 'exists:teachers,id',
            'dayIndex' => 'nullable|integer|min:0|max:6',
            'startTime' => 'nullable|date_format:H:i',
        ]);

        // Verify that the week exists
        \App\Models\Week::findOrFail($weekId);

        // Convert duration from hours to minutes
        $durationInMinutes = (int) ($data['duration'] * 60);

        $timetable = Timetable::create([
            'week_id' => $weekId,
            'promotion_id' => $data['promotionId'],
            'group_id' => $data['groupId'] ?? null,
            'subgroup_id' => $data['subgroupId'] ?? null,
            'teaching_id' => $data['teachingId'],
            'duration' => $durationInMinutes,
            'type' => $data['type'],
            'is_evaluation' => $data['isEvaluation'] ?? false,
            'is_neutralized' => $data['isNeutralized'] ?? false,
            'is_replaced' => $data['isReplaced'] ?? false,
            'day_id' => $data['dayIndex'] ?? null,
            'start_time' => $data['startTime'] ?? null,
        ]);

        // Attach rooms if provided
        if (!empty($data['roomIds'])) {
            $timetable->rooms()->attach($data['roomIds']);
        }

        // Attach teachers if provided
        if (!empty($data['teacherIds'])) {
            $timetable->teachers()->attach($data['teacherIds']);
        }

        return response()->json([
            'message' => 'Timetable entry created successfully',
            'timetable' => $timetable->load(['rooms', 'teachers', 'teaching'])
        ], 201);
    }

    public function updatePlacement(Request $request, Timetable $timetable): JsonResponse
    {
        $data = $request->validate([
            'dayIndex' => 'nullable|integer|min:0|max:6',
            'startTime' => 'nullable|date_format:H:i',
            'duration' => 'nullable|integer|min:1',
            'isEvaluation' => 'nullable|boolean',
            'teacherIds' => 'nullable|array',
            'teacherIds.*' => 'exists:teachers,id',
            'roomIds' => 'nullable|array',
            'roomIds.*' => 'exists:rooms,id',
        ]);

        $hasDayPayload = array_key_exists('dayIndex', $data);
        $hasTimePayload = array_key_exists('startTime', $data);

        if (($hasDayPayload xor $hasTimePayload)) {
            return response()->json([
                'error' => 'Les champs dayIndex et startTime doivent être fournis ensemble.',
            ], 422);
        }

        // Validate placement constraints if moving to a new slot
        if ($hasDayPayload && $hasTimePayload && $data['dayIndex'] !== null && $data['startTime'] !== null) {
            $timetable->load([
                'teachers',
                'rooms',
                'group.promotion',
                'subgroup.group.promotion',
                'promotion'
            ]);

            $validationError = $this->validatePlacement(
                $timetable,
                $data['dayIndex'],
                $data['startTime'],
                $data['duration'] ?? $timetable->duration
            );

            if ($validationError) {
                return response()->json([
                    'error' => $validationError,
                ], 422);
            }
        }

        if ($hasDayPayload) {
            $timetable->day_id = $data['dayIndex'];
        }

        if ($hasTimePayload) {
            $timetable->start_time = $data['startTime'];
        }

        if (array_key_exists('duration', $data)) {
            $timetable->duration = $data['duration'];
        }

        if (array_key_exists('isEvaluation', $data)) {
            $timetable->is_evaluation = $data['isEvaluation'];
        }

        $timetable->save();

        // Update relations if provided
        if (array_key_exists('teacherIds', $data)) {
            $timetable->teachers()->sync($data['teacherIds']);
        }

        if (array_key_exists('roomIds', $data)) {
            $timetable->rooms()->sync($data['roomIds']);
        }

        $timetable->load(['rooms', 'teachers', 'teaching', 'teachers.user', 'group', 'subgroup']);

        return response()->json([
            'message' => 'Timetable updated successfully',
            'timetable' => $timetable,
        ]);
    }

    private function validatePlacement(Timetable $timetable, int $dayIndex, string $startTime, int $duration): ?string
    {
        $weekId = $timetable->week_id;

        // If the user drags the event back to the exact original slot,
        // the event is already valid there and must not be reinterpreted as
        // an enforced conflict against its own room/teacher relations.
        $storedDay = (int) $timetable->day_id;
        $storedStartTime = $this->normalizeTime($timetable->start_time);
        $incomingStartTime = $this->normalizeTime($startTime);

        if ($dayIndex === $storedDay && $incomingStartTime === $storedStartTime) {
            return null;
        }

        // Calculate end time
        $start = Carbon::parse($startTime);
        $end = $start->copy()->addMinutes($duration);

        if ($start->minute % 30 !== 0) {
            return 'Les créneaux doivent débuter à un multiple de 30 minutes.';
        }

        if ($duration % 30 !== 0) {
            return 'La durée doit être un multiple de 30 minutes.';
        }

        if ($this->violatesOperatingHours($dayIndex, $start, $end)) {
            return 'Ce créneau est en dehors des horaires autorisés.';
        }

        // 0. Check teacher and room availability windows.
        // Availability windows represent intervals where a resource is allowed.
        // A proposed slot must be fully contained in an availability record for each assigned resource.
        $dayKey = (string) $dayIndex;

        foreach ($timetable->teachers as $teacher) {
            $teacherAvailableWindows = TeacherAvailability::where('teacher_id', $teacher->id)
                ->where(function ($query) use ($weekId) {
                    $query->whereNull('week_id')
                        ->orWhere('week_id', $weekId);
                })
                ->where('day_id_enum', $dayKey)
                ->get();

            if ($teacherAvailableWindows->isNotEmpty()) {
                $fitsTeacherWindow = $teacherAvailableWindows->contains(function ($availability) use ($start, $end) {
                    return $this->slotFitsInsideWindow($start, $end, $availability->available_from, $availability->available_to);
                });

                if (!$fitsTeacherWindow) {
                    return "Le professeur {$teacher->user->acronym} n'est pas disponible sur ce créneau.";
                }
            }
        }

        foreach ($timetable->rooms as $room) {
            $roomAvailableWindows = RoomAvailability::where('room_id', $room->id)
                ->where(function ($query) use ($weekId) {
                    $query->whereNull('week_id')
                        ->orWhere('week_id', $weekId);
                })
                ->where('day_id_enum', $dayKey)
                ->get();

            if ($roomAvailableWindows->isNotEmpty()) {
                $fitsRoomWindow = $roomAvailableWindows->contains(function ($availability) use ($start, $end) {
                    return $this->slotFitsInsideWindow($start, $end, $availability->available_from, $availability->available_to);
                });

                if (!$fitsRoomWindow) {
                    return "La salle {$room->name} n'est pas disponible sur ce créneau.";
                }
            }
        }

        // 1. Check teacher availability
        foreach ($timetable->teachers as $teacher) {
            $conflict = Timetable::with(['teaching', 'group', 'subgroup', 'promotion'])
                ->where('week_id', $weekId)
                ->where('day_id', $dayIndex)
                ->where('id', '!=', $timetable->id)
                ->whereNotNull('start_time')
                ->whereHas('teachers', fn($q) => $q->where('teachers.id', $teacher->id))
                ->get()
                ->first(fn($existing) => $this->overlaps($start, $end, $existing));

            if ($conflict) {
                $conflictLabel = $this->describeTimetable($conflict);
                return "Le professeur {$teacher->user->acronym} est déjà affecté à {$conflictLabel}.";
            }
        }

        // 2. Check room availability
        foreach ($timetable->rooms as $room) {
            $conflict = Timetable::with(['teaching', 'group', 'subgroup', 'promotion'])
                ->where('week_id', $weekId)
                ->where('day_id', $dayIndex)
                ->where('id', '!=', $timetable->id)
                ->whereNotNull('start_time')
                ->whereHas('rooms', fn($q) => $q->where('rooms.id', $room->id))
                ->get()
                ->first(fn($existing) => $this->overlaps($start, $end, $existing));

            if ($conflict) {
                $conflictLabel = $this->describeTimetable($conflict);
                return "La salle {$room->name} est déjà utilisée pour {$conflictLabel}.";
            }
        }

        // 3. Check student group availability
        $scope = $this->determineScope($timetable);

        // Get all conflicting timetables
        $conflicts = Timetable::where('week_id', $weekId)
            ->where('day_id', $dayIndex)
            ->where('id', '!=', $timetable->id)
            ->whereNotNull('start_time')
            ->with(['promotion', 'group.promotion', 'subgroup.group.promotion'])
            ->get()
            ->filter(fn($existing) => $this->overlaps($start, $end, $existing));

        foreach ($conflicts as $conflict) {
            $conflictScope = $this->determineScope($conflict);

            if (
                $scope['promotionId'] &&
                $conflictScope['promotionId'] &&
                $scope['promotionId'] === $conflictScope['promotionId'] &&
                ($scope['level'] === 'promotion' || $conflictScope['level'] === 'promotion')
            ) {
                return "La promotion est déjà engagée sur ce créneau.";
            }

            if (
                $scope['level'] === 'group' && $scope['groupId'] &&
                (
                    $conflictScope['groupId'] === $scope['groupId'] ||
                    $conflictScope['parentGroupId'] === $scope['groupId']
                )
            ) {
                return "Ce groupe ou l'un de ses sous-groupes est déjà en cours sur ce créneau.";
            }

            if ($scope['level'] === 'subgroup' && $scope['subgroupId']) {
                if ($conflictScope['level'] === 'subgroup' && $conflictScope['subgroupId'] === $scope['subgroupId']) {
                    return "Ce sous-groupe est déjà occupé.";
                }

                if (
                    $conflictScope['level'] === 'group' &&
                    $conflictScope['groupId'] === $scope['parentGroupId']
                ) {
                    return "Le groupe parent de ce sous-groupe occupe déjà ce créneau.";
                }

                if (
                    $conflictScope['level'] === 'promotion' &&
                    $conflictScope['promotionId'] === $scope['promotionId']
                ) {
                    return "La promotion complète est déjà en cours.";
                }
            }
        }

        return null;
    }

    private function normalizeTime(?string $value): string
    {
        if ($value === null || trim($value) === '') {
            return '';
        }

        return Carbon::parse($value)->format('H:i');
    }

    private function slotFitsInsideWindow(Carbon $start, Carbon $end, string $availabilityFrom, string $availabilityTo): bool
    {
        $slotStartMinutes = ($start->hour * 60) + $start->minute;
        $slotEndMinutes = ($end->hour * 60) + $end->minute;

        $windowStartMinutes = Carbon::parse($availabilityFrom)->hour * 60 + Carbon::parse($availabilityFrom)->minute;
        $windowEndMinutes = Carbon::parse($availabilityTo)->hour * 60 + Carbon::parse($availabilityTo)->minute;

        return $slotStartMinutes >= $windowStartMinutes && $slotEndMinutes <= $windowEndMinutes;
    }

    public function checkAvailability(Request $request, $weekId): JsonResponse
    {
        $request->validate([
            'timetableId' => 'required|integer|exists:timetables,id',
        ]);

        $timetable = Timetable::with([
            'teachers',
            'rooms',
            'group.promotion',
            'subgroup.group.promotion',
            'promotion'
        ])->findOrFail($request->timetableId);

        $availability = [];

        for ($dayIndex = 0; $dayIndex < 6; $dayIndex++) {
            $availability[$dayIndex] = [];

            for ($hour = 8; $hour < 20; $hour++) {
                for ($minute = 0; $minute < 60; $minute += 30) {
                    if ($dayIndex === 5 && ($hour >= 12)) {
                        break 2;
                    }

                    if ($dayIndex < 5 && ($hour >= 19 && $minute >= 30)) {
                        break 2;
                    }

                    $startTime = sprintf('%02d:%02d', $hour, $minute);

                    $start = Carbon::parse($startTime);
                    $end = $start->copy()->addMinutes($timetable->duration);

                    $error = $this->validatePlacement(
                        $timetable,
                        $dayIndex,
                        $startTime,
                        $timetable->duration
                    );

                    $availability[$dayIndex][$startTime] = $error === null;
                }
            }
        }

        return response()->json([
            'availability' => $availability,
            'duration' => $timetable->duration,
        ]);
    }


    private function determineScope(Timetable $timetable): array
    {
        $promotionId = null;
        $groupId = null;
        $subgroupId = null;
        $parentGroupId = null;
        $level = 'promotion';

        $effectiveSubgroupId = $timetable->subgroup_id;
        $effectiveGroupId = $timetable->group_id;

        if ($effectiveSubgroupId) {
            $subgroupId = $effectiveSubgroupId;
            $subgroup = $timetable->subgroup;
            $parentGroupId = $subgroup?->group_id ?? $effectiveGroupId;
            $groupId = $parentGroupId;
            $promotionId = $subgroup?->group?->promotion_id
                ?? $timetable->group?->promotion_id
                ?? $timetable->promotion_id;
            $level = 'subgroup';
        } elseif ($effectiveGroupId) {
            $groupId = $effectiveGroupId;
            $parentGroupId = $groupId;
            $group = $timetable->group;
            $promotionId = $group?->promotion_id ?? $timetable->promotion_id;
            $level = 'group';
        } else {
            $promotionId = $timetable->promotion_id;
            $level = 'promotion';
        }

        return [
            'promotionId' => $promotionId,
            'groupId' => $groupId,
            'subgroupId' => $subgroupId,
            'parentGroupId' => $parentGroupId,
            'level' => $level,
        ];
    }

    private function violatesOperatingHours(int $dayIndex, Carbon $start, Carbon $end): bool
    {
        $opening = Carbon::parse($start->format('Y-m-d 08:00:00'))->setDate($start->year, $start->month, $start->day);
        $weekdayClosing = Carbon::parse($start->format('Y-m-d 19:30:00'));
        $saturdayClosing = Carbon::parse($start->format('Y-m-d 12:00:00'));

        if ($start->lt($opening)) {
            return true;
        }

        if ($dayIndex === 5) { // Saturday
            return $end->gt($saturdayClosing);
        }

        if ($dayIndex >= 0 && $dayIndex <= 4) {
            return $end->gt($weekdayClosing);
        }

        // Sunday or invalid day
        return true;
    }

    private function overlaps(Carbon $start, Carbon $end, Timetable $existing): bool
    {
        $existingStart = Carbon::parse($existing->start_time);
        $existingEnd = $existingStart->copy()->addMinutes($existing->duration);
        return $start->lt($existingEnd) && $existingStart->lt($end);
    }

    private function describeTimetable(Timetable $timetable): string
    {
        // Utiliser les champs du timetable directement
        $target = $timetable->subgroup?->name
            ?? $timetable->group?->name
            ?? $timetable->promotion?->name
            ?? 'la promotion concernée';

        $course = $timetable->teaching?->title ?? 'un cours';
        $start = Carbon::parse($timetable->start_time)->format('H:i');
        $end = Carbon::parse($timetable->start_time)->addMinutes($timetable->duration)->format('H:i');

        return sprintf('%s pour %s (%s-%s)', $course, $target, $start, $end);
    }

    public function events(Request $request): JsonResponse
    {
        $weekId = $request->query('weekId');
        $promotionId = $request->query('promotionId');
        $groupId = $request->query('groupId');
        $subGroupId = $request->query('subGroupId');

        if ($weekId && ($promotionId || $groupId || $subGroupId)) {
            // TODO: Remove personnal password field from final result
            $query = Timetable::with([
                'rooms',
                'teachers',
                'teaching',
                'group',
                'subgroup',
                'teachers.user',
                'promotion',
            ]);

            if ($promotionId) {
                $query->where(function ($q) use ($promotionId) {
                    // Timetables qui appartiennent directement à la promotion
                    $q->where('promotion_id', $promotionId);
                });
            } elseif ($groupId) {
                $group = \App\Models\Groups\Group::findOrFail($groupId);

                $query->where(function ($q) use ($groupId, $group) {
                    // Timetables qui appartiennent directement au groupe
                    $q->where('group_id', $groupId)
                        // OU qui appartiennent à la promotion parent (sans groupe/subgroup spécifique)
                        ->orWhere(function ($subQ) use ($group) {
                            $subQ->where('promotion_id', $group->promotion_id)
                            ->whereNull('group_id')
                                ->whereNull('subgroup_id');
                        });
                });
            } elseif ($subGroupId) {
                $subgroup = \App\Models\Groups\Subgroup::with('group')->findOrFail($subGroupId);
                $groupId = $subgroup->group_id;
                $promotionId = $subgroup->group->promotion_id;

                $query->where(function ($q) use ($subGroupId, $groupId, $promotionId) {
                    // Timetables qui appartiennent directement au sous-groupe
                    $q->where('subgroup_id', $subGroupId)
                        // OU qui appartiennent au groupe parent (sans subgroup spécifique)
                        ->orWhere(function ($subQ) use ($groupId) {
                        $subQ->where('group_id', $groupId)
                                ->whereNull('subgroup_id');
                        })
                        // OU qui appartiennent à la promotion (sans groupe/subgroup spécifique)
                        ->orWhere(function ($subQ) use ($promotionId) {
                            $subQ->where('promotion_id', $promotionId)
                            ->whereNull('group_id')
                                ->whereNull('subgroup_id');
                        });
                });
            }

            $timetables = $query->where('week_id', $weekId)->get();

            return response()->json($timetables);
        }

        return response()->json([
            'error' => 'weekId et promotionId/groupId/subGroupId sont requis pour récupérer les événements réels.',
        ], 422);
    }

    public function csvTeacher(Request $request): JsonResponse
    {
        // On valide que le front envoie bien un tableau d'identifiants
        $validated = $request->validate([
            'weekIdList'   => 'required|array',
            'weekIdList.*' => 'integer',
        ]);

        // Requête de base avec les relations nécessaires
        $query = Timetable::with([
            'teachers',
            'teaching',
            'teachers.user',
            'week',
        ]);

        // On applique le filtre sur la liste des semaines
        $timetables = $query->whereIn('week_id', $validated['weekIdList'])->get();

        return response()->json($timetables);
    }

    public function groups(Request $request, $yearId): JsonResponse
    {
        $promotions = Promotion::where('year_id', $yearId)
            ->with(['academicGroups' => function ($query) {
                $query->orderBy('name');
            }, 'academicGroups.subgroups' => function ($query) {
                $query->orderBy('name');
            }])
            ->get();

        $yearGroups = $promotions->map(function ($promotion) {
            $groups = [];

            foreach ($promotion->academicGroups as $group) {
                $groups[] = [
                    'name' => $group->name,
                    'id' => $group->id,
                    'type' => 'group',
                ];

                if ($group->subgroups && $group->subgroups->count() > 0) {
                    foreach ($group->subgroups as $subgroup) {
                        $groups[] = [
                            'name' => $subgroup->name,
                            'id' => $subgroup->id,
                            'type' => 'subgroup',
                        ];
                    }
                }
            }

            return [
                'id' => $promotion->id,
                'label' => $promotion->name,
                'groups' => $groups,
            ];
        })->filter(fn(array $year) => !empty($year['groups']))->values()->all();

        return response()->json([
            'years' => $yearGroups,
        ]);
    }

    public function weeks($yearId = null): JsonResponse
    {
        $query = Week::query()->orderBy('week_number');

        if (is_numeric($yearId)) {
            $query->where('year_id', (int) $yearId);
        }

        $weeks = $query->get()->map(fn(Week $week) => [
            'id' => $week->id,
            'name' => $week->name,
            'week_number' => $week->week_number,
        ]);

        return response()->json($weeks);
    }

    public function regenerate(Request $request): JsonResponse
    {
        $request->validate([
            'yearId' => 'required|integer',
            'weekId' => 'required|integer',
            'constraints' => 'nullable|array',
            'constraints.*' => 'string',
        ]);

        $yearId = $request->input('yearId');
        $weekId = $request->input('weekId');
        $selectedConstraints = $request->input('constraints', []);

        // Build complete constraints array to send to Python API
        $constraintsToSend = [
            'USE_CONSTRAINT_ASSIGN_EACH_COURSE' => true,
            'USE_CONSTRAINT_ROOM_NO_OVERLAP' => true,
            'USE_CONSTRAINT_TEACHER_NO_OVERLAP' => true,
            'USE_CONSTRAINT_STUDENT_NO_OVERLAP' => true,
            'USE_PREF' => true,
            'USE_CONSTRAINT_SATURDAY' => in_array('USE_CONSTRAINT_SATURDAY', $selectedConstraints),
            'USE_CONSTRAINT_INDISPO_TEACHERS' => in_array('USE_CONSTRAINT_INDISPO_TEACHERS', $selectedConstraints),
            'USE_CONSTRAINT_INDISPO_ROOMS' => in_array('USE_CONSTRAINT_INDISPO_ROOMS', $selectedConstraints),
            'USE_CONSTRAINT_ROOM_TOO_SMALL' => in_array('USE_CONSTRAINT_ROOM_TOO_SMALL', $selectedConstraints),
            'USE_CONSTRAINT_ROOM_TOO_SMALL_PC' => in_array('USE_CONSTRAINT_ROOM_TOO_SMALL_PC', $selectedConstraints),
            'USE_CONSTRAINT_REQUIRED_ROOM' => in_array('USE_CONSTRAINT_REQUIRED_ROOM', $selectedConstraints),
            'USE_PREF_CM_MORNING' => in_array('USE_PREF_CM_MORNING', $selectedConstraints),
            'USE_PREF_17_19H' => in_array('USE_PREF_17_19H', $selectedConstraints),
            'USE_PREF_GROUP_COURSES' => in_array('USE_PREF_GROUP_COURSES', $selectedConstraints),
            'USE_PREF_THURSDAY_AFTERNOON' => in_array('USE_PREF_THURSDAY_AFTERNOON', $selectedConstraints),
            'USE_PREF_COURSES_MORNING' => in_array('USE_PREF_COURSES_MORNING', $selectedConstraints),
        ];

        try {
            $generatorApiUrl = config('app.timetable_generator.api_url');
            $response = Http::timeout(self::GENERATION_TIMEOUT)->post(
                $generatorApiUrl . "/years/{$yearId}/weeks/{$weekId}/regenerate",
                [
                    'constraints' => $constraintsToSend,
                ]
            );

            $responseData = $response->json();

            // Guard against empty/invalid response body (e.g. timeout)
            if (!is_array($responseData)) {
                return response()->json([
                    'success' => false,
                    'errors' => ['Le générateur n\'a pas retourné de réponse valide. Il a peut-être dépassé le délai imparti.'],
                ], 504);
            }

            if ($responseData['success'] === false) {
                $errors = $responseData['errors'] ?? ['Une erreur inconnue s\'est produite lors de la régénération.'];
                return response()->json([
                    'success' => false,
                    'errors' => $errors,
                ], 422);
            }

            if ($responseData['success'] === true) {
                $events = $responseData['events'] ?? [];
                $errors = $responseData['errors'] ?? [];

                try {
                    if (!empty($events)) {
                        $this->processAndSaveEvents($weekId, $events);
                    }

                    return response()->json([
                        'success' => true,
                        'message' => count($errors) > 0
                            ? 'Emploi du temps régénéré et sauvegardé avec succès.'
                            : 'Régénération terminée sans erreurs critiques.',
                        'eventCount' => count($events),
                        'errorCount' => count($errors),
                        'errors' => $errors,
                    ], 200);
                } catch (\Exception $e) {
                    return response()->json([
                        'success' => false,
                        'errors' => ['Erreur lors de la sauvegarde des événements: ' . $e->getMessage()],
                    ], 422);
                }
            }

            return response()->json([
                'success' => false,
                'errors' => ['Réponse invalide du générateur d\'emploi du temps.'],
            ], 422);
        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            return response()->json([
                'success' => false,
                'errors' => ['Impossible de se connecter au générateur d\'emploi du temps.'],
            ], 503);
        } catch (\Illuminate\Http\Client\RequestException $e) {
            return response()->json([
                'success' => false,
                'errors' => ['Erreur lors de la communication avec le générateur.'],
            ], $e->response?->status() ?? 500);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'errors' => ['Erreur serveur.'],
            ], 500);
        }
    }

    public function generate(Request $request): JsonResponse
    {
        $request->validate([
            'yearId' => 'required|integer',
            'weekId' => 'required|integer',
            'constraints' => 'nullable|array',
            'constraints.*' => 'string',
        ]);

        $yearId = $request->input('yearId');
        $weekId = $request->input('weekId');
        $selectedConstraints = $request->input('constraints', []);

        // Build complete constraints array to send to Python API
        // All constraints start as false, then we enable the selected ones
        $constraintsToSend = [
            // Automatic constraints that are always enabled (cannot be disabled)
            'USE_CONSTRAINT_ASSIGN_EACH_COURSE' => true,
            'USE_CONSTRAINT_ROOM_NO_OVERLAP' => true,
            'USE_CONSTRAINT_TEACHER_NO_OVERLAP' => true,
            'USE_CONSTRAINT_STUDENT_NO_OVERLAP' => true,
            'USE_PREF' => true,

            // Optional constraints (false by default, true if selected)
            'USE_CONSTRAINT_SATURDAY' => in_array('USE_CONSTRAINT_SATURDAY', $selectedConstraints),
            'USE_CONSTRAINT_INDISPO_TEACHERS' => in_array('USE_CONSTRAINT_INDISPO_TEACHERS', $selectedConstraints),
            'USE_CONSTRAINT_INDISPO_ROOMS' => in_array('USE_CONSTRAINT_INDISPO_ROOMS', $selectedConstraints),
            'USE_CONSTRAINT_ROOM_TOO_SMALL' => in_array('USE_CONSTRAINT_ROOM_TOO_SMALL', $selectedConstraints),
            'USE_CONSTRAINT_ROOM_TOO_SMALL_PC' => in_array('USE_CONSTRAINT_ROOM_TOO_SMALL_PC', $selectedConstraints),
            'USE_CONSTRAINT_REQUIRED_ROOM' => in_array('USE_CONSTRAINT_REQUIRED_ROOM', $selectedConstraints),
            'USE_PREF_CM_MORNING' => in_array('USE_PREF_CM_MORNING', $selectedConstraints),
            'USE_PREF_17_19H' => in_array('USE_PREF_17_19H', $selectedConstraints),
            'USE_PREF_GROUP_COURSES' => in_array('USE_PREF_GROUP_COURSES', $selectedConstraints),
            'USE_PREF_THURSDAY_AFTERNOON' => in_array('USE_PREF_THURSDAY_AFTERNOON', $selectedConstraints),
            'USE_PREF_COURSES_MORNING' => in_array('USE_PREF_COURSES_MORNING', $selectedConstraints),
        ];

        try {
            $generatorApiUrl = config('app.timetable_generator.api_url');
            $response = Http::timeout(self::GENERATION_TIMEOUT)->post(
                $generatorApiUrl . "/years/{$yearId}/weeks/{$weekId}/generate",
                [
                    'constraints' => $constraintsToSend,
                ]
            );

            $responseData = $response->json();

            // Guard against empty/invalid response body (e.g. timeout)
            if (!is_array($responseData)) {
                return response()->json([
                    'success' => false,
                    'errors' => ['Le générateur n\'a pas retourné de réponse valide. Il a peut-être dépassé le délai imparti.'],
                ], 504);
            }

            // Handle error response from generator
            if ($responseData['success'] === false) {
                $errors = $responseData['errors'] ?? ['Une erreur inconnue s\'est produite lors de la génération.'];

                return response()->json([
                    'success' => false,
                    'errors' => $errors,
                ], 422);
            }

            // Handle success response from generator
            if ($responseData['success'] === true) {
                $events = $responseData['events'] ?? [];
                $errors = $responseData['errors'] ?? [];

                try {
                    // Save events if any
                    if (!empty($events)) {
                        $this->processAndSaveEvents($weekId, $events);
                    }

                    // Return both events count and errors
                    return response()->json([
                        'success' => true,
                        'message' => count($errors) > 0
                            ? 'Emploi du temps généré et sauvegardé avec succès.'
                            : 'Génération terminée sans erreurs critiques.',
                        'eventCount' => count($events),
                        'errorCount' => count($errors),
                        'errors' => $errors,
                    ], 200);
                } catch (\Exception $e) {
                    return response()->json([
                        'success' => false,
                        'errors' => ['Erreur lors de la sauvegarde des événements: ' . $e->getMessage()],
                    ], 422);
                }
            }

            return response()->json([
                'success' => false,
                'errors' => ['Réponse invalide du générateur d\'emploi du temps.'],
            ], 422);
        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            return response()->json([
                'success' => false,
                'errors' => ['Impossible de se connecter au générateur d\'emploi du temps:'],
            ], 503);
        } catch (\Illuminate\Http\Client\RequestException $e) {
            return response()->json([
                'success' => false,
                'errors' => ['Erreur lors de la communication avec le générateur:'],
            ], $e->response?->status() ?? 500);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'errors' => ['Erreur serveur:'],
            ], 500);
        }
    }
}
