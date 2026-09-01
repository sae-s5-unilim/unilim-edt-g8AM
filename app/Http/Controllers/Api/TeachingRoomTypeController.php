<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SlotType;
use App\Models\Teaching;
use App\Models\TeachingRoomType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TeachingRoomTypeController extends Controller
{
    public function index(Teaching $teaching): JsonResponse
    {
        $assignments = $teaching
            ->roomTypeAssignments()
            ->with(['room', 'type'])
            ->get()
            ->groupBy('type_id');

        $slotTypes = SlotType::orderBy('order')->get();

        $response = $slotTypes->map(function (SlotType $slotType) use ($assignments) {
            $group = $assignments->get($slotType->id, collect());

            return [
                'type' => [
                    'id' => $slotType->id,
                    'name' => $slotType->name,
                    'acronym' => $slotType->acronym,
                    'color' => $slotType->color,
                    'order' => $slotType->order,
                ],
                'rooms' => $group->map(function (TeachingRoomType $assignment) {
                    $room = $assignment->room;

                    return [
                        'assignment_id' => $assignment->id,
                        'id' => $room->id,
                        'name' => $room->name,
                        'seat_capacity' => $room->seat_capacity,
                        'computer_capacity' => $room->computer_capacity,
                        'exam_capacity' => $room->exam_capacity,
                    ];
                })->values(),
            ];
        });

        return response()->json($response->values());
    }

    public function sync(Request $request, Teaching $teaching): JsonResponse
    {
        $validated = $request->validate([
            'assignments' => 'array',
            'assignments.*.type_id' => 'required|integer|exists:slot_types,id',
            'assignments.*.room_ids' => 'array',
            'assignments.*.room_ids.*' => 'integer|exists:rooms,id',
        ]);

        $assignments = collect($validated['assignments'] ?? [])
            ->map(function (array $assignment) {
                $roomIds = collect($assignment['room_ids'] ?? [])->unique()->values();

                return [
                    'type_id' => $assignment['type_id'],
                    'room_ids' => $roomIds,
                ];
            });

        $duplicateTypes = $assignments->pluck('type_id')->duplicates();
        if ($duplicateTypes->isNotEmpty()) {
            return response()->json([
                'error' => 'Chaque type de cours ne peut être fourni qu\'une seule fois.',
            ], 422);
        }

        DB::transaction(function () use ($assignments, $teaching) {
            $teaching->roomTypeAssignments()->delete();

            $rows = $assignments
                ->flatMap(function (array $assignment) use ($teaching) {
                    return $assignment['room_ids']->map(function ($roomId) use ($assignment, $teaching) {
                        return [
                            'teaching_id' => $teaching->id,
                            'room_id' => (int) $roomId,
                            'type_id' => (int) $assignment['type_id'],
                            'created_at' => now(),
                            'updated_at' => now(),
                        ];
                    });
                })
                ->values()
                ->all();

            if ($rows) {
                TeachingRoomType::insert($rows);
            }
        });

        return $this->index($teaching);
    }
}
