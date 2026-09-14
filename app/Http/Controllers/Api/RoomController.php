<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\Week;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class RoomController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Room::all());
    }

    public function show(Room $room): JsonResponse
    {
        return response()->json($room);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:rooms,name',
            'seat_capacity' => 'required|integer|min:0',
            'computer_capacity' => 'required|integer|min:0',
            'exam_capacity' => 'required|integer|min:0',
        ]);

        $room = Room::create($validated);

        return response()->json([
            'message' => 'Salle créée avec succès',
            'room' => $room,
        ], 201);
    }

    public function update(Request $request, Room $room): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255|unique:rooms,name,' . $room->id,
            'seat_capacity' => 'required|integer|min:0',
            'computer_capacity' => 'required|integer|min:0',
            'exam_capacity' => 'required|integer|min:0',
        ]);

        $room->update($validated);

        return response()->json([
            'message' => 'Salle mise à jour avec succès',
            'room' => $room->refresh(),
        ]);
    }

    public function destroy(Room $room): JsonResponse
    {
        $room->delete();

        return response()->json([
            'message' => 'Salle supprimée avec succès',
        ]);
    }

    public function getRoom($room_id): JsonResponse
    {
        try {
            $room = Room::with(['availabilities.week'])->find($room_id);

            if (!$room) {
                return response()->json(['error' => 'Salle non trouvée'], 404);
            }

            // Calcul du caractère récurrent par année, à l'image des enseignants
            // Regroupe par (day, from, to, year_id)
            $grouped = $room->availabilities->groupBy(function($availability) {
                $yearId = optional($availability->week)->year_id;
                return ($availability->day_id_enum . '|' .
                        $availability->available_from . '|' .
                        $availability->available_to . '|' . $yearId);
            });

            // Prépare un index des tailles de semaines par année
            $weeksCountByYear = \App\Models\Week::select('year_id', DB::raw('count(*) as c'))
                ->groupBy('year_id')
                ->pluck('c', 'year_id');

            $recurringKeys = [];
            foreach ($grouped as $key => $items) {
                /** @var \App\Models\RoomAvailability $first */
                $first = $items->first();
                $yearId = optional($first->week)->year_id;
                $totalWeeks = $yearId ? ($weeksCountByYear[$yearId] ?? null) : null;
                // Règle de récurrence plus tolérante:
                // - si on connaît le nombre total de semaines de l'année: récurrent si
                //   le motif couvre au moins la moitié des semaines (>= 50%) ou au moins totalWeeks - 1
                // - sinon: récurrent si au moins 2 occurrences
                $count = (int) $items->count();
                if ($totalWeeks !== null) {
                    $half = (int) floor(((int) $totalWeeks) / 2);
                    $threshold = max(2, $half);
                    if ($count >= $threshold || $count >= ((int) $totalWeeks - 1)) {
                        $recurringKeys[$key] = true;
                    }
                } else {
                    if ($count >= 2) {
                        $recurringKeys[$key] = true;
                    }
                }
            }

            $processedAvailabilities = $room->availabilities->map(function($availability) use ($recurringKeys) {
                $yearId = optional($availability->week)->year_id;
                $key = ($availability->day_id_enum . '|' .
                        $availability->available_from . '|' .
                        $availability->available_to . '|' . $yearId);

                return [
                    'id' => $availability->id,
                    'day_id_enum' => $availability->day_id_enum,
                    'available_from' => $availability->available_from,
                    'available_to' => $availability->available_to,
                    'week_id' => $availability->week_id,
                    'is_recurring' => array_key_exists($key, $recurringKeys),
                ];
            });

            return response()->json([
                'id' => $room->id,
                'name' => $room->name,
                'seat_capacity' => $room->seat_capacity,
                'computer_capacity' => $room->computer_capacity,
                'exam_capacity' => $room->exam_capacity,
                'availabilities' => $processedAvailabilities
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }


    public function updateRoom(Request $request, $room_id): JsonResponse
    {
        try {
            $room = Room::find($room_id);
            if (!$room) {
                return response()->json(['error' => 'Salle non trouvée'], 404);
            }

            Log::info('Update room data (received):', [
                'room_id' => $room_id,
                'payload' => $request->all(),
            ]);

            $validated = $request->validate([
                'name' => 'sometimes|string|max:255',
                'seat_capacity' => 'sometimes|integer|min:0',
                'computer_capacity' => 'sometimes|integer|min:0',
                'exam_capacity' => 'sometimes|integer|min:0',
                'year_id' => 'sometimes|integer|exists:years,id',
                'availabilities' => 'sometimes|array',
                'availabilities.*.day_id_enum' => 'required|string|in:0,1,2,3,4,5',
                'availabilities.*.available_from' => 'required|string',
                'availabilities.*.available_to' => 'required|string',
                // rendre week_id nullable pour gérer les récurrences (comme côté teacher)
                'availabilities.*.week_id' => 'nullable|integer|exists:weeks,id',
            ]);

            Log::info('Validation passed for room update', ['room_id' => $room_id]);

            if ($request->has('name')) {
                $room->name = $request->input('name');
            }
            if ($request->has('seat_capacity')) {
                $room->seat_capacity = $request->input('seat_capacity');
            }
            if ($request->has('computer_capacity')) {
                $room->computer_capacity = $request->input('computer_capacity');
            }
            if ($request->has('exam_capacity')) {
                $room->exam_capacity = $request->input('exam_capacity');
            }

            $room->save();

            // Traitement des dispo
            if ($request->has('availabilities') && is_array($request->input('availabilities'))) {
                $incoming = $request->input('availabilities');
                $countIncoming = count($incoming);
                Log::info('Processing availabilities (may be empty)', ['count' => $countIncoming]);

                DB::transaction(function () use ($incoming, $request, $room) {
                    // reset existants (permet de supprimer la dernière tâche si liste vide)
                    $room->availabilities()->delete();

                    if (count($incoming) === 0) {
                        // Rien à recréer: on a bien supprimé toutes les indisponibilités
                        return;
                    }

                    // Récupérer les semaines selon year_id fourni, sinon toutes les semaines
                    $yearIdForWeeks = $request->input('year_id');
                    $allWeeks = $yearIdForWeeks
                        ? Week::where('year_id', $yearIdForWeeks)->get()
                        : Week::all();

                    foreach ($incoming as $availabilityData) {
                        Log::info('Processing availability item', ['data' => $availabilityData]);

                        $startHour = Carbon::createFromFormat('H:i', $availabilityData['available_from']);
                        $endHour = Carbon::createFromFormat('H:i', $availabilityData['available_to']);

                        if ($startHour > $endHour || $startHour=="" || $endHour=="") {
                            return response()->json([
                                'error' => 'L\'heure de début de l\'indisponibilité est supérieur à l\'heure de début',
                            ], 422);
                        }

                        $weekIdRaw = $availabilityData['week_id'] ?? null;
                        // normaliser "null" string -> null
                        if (is_string($weekIdRaw) && strtolower($weekIdRaw) === 'null') {
                            $weekId = null;
                        } else {
                            $weekId = $weekIdRaw !== null ? (int)$weekIdRaw : null;
                        }

                        if ($weekId === null) {
                            Log::info('Creating recurring availability for all weeks', ['room_id' => $room->id]);
                            foreach ($allWeeks as $week) {
                                RoomAvailability::create([
                                    'room_id' => $room->id,
                                    'week_id' => $week->id,
                                    'day_id_enum' => $availabilityData['day_id_enum'],
                                    'available_from' => $availabilityData['available_from'],
                                    'available_to' => $availabilityData['available_to'],
                                ]);
                            }
                        } else {
                            Log::info('Creating availability for specific week', ['room_id' => $room->id, 'week_id' => $weekId]);
                            RoomAvailability::create([
                                'room_id' => $room->id,
                                'week_id' => $weekId,
                                'day_id_enum' => $availabilityData['day_id_enum'],
                                'available_from' => $availabilityData['available_from'],
                                'available_to' => $availabilityData['available_to'],
                            ]);
                        }
                    }
                });
            } else {
                Log::info('No availabilities field provided - keeping existing availabilities as-is', ['room_id' => $room->id]);
            }

            // reload relation pour renvoyer tout au front
            $room->load('availabilities.week');

            Log::info('Room updated successfully', ['room_id' => $room->id, 'availabilities_count' => $room->availabilities->count()]);

            return response()->json([
                'error' => 'Salle mise à jour avec succès',
                'room' => $room,
            ], 200);

        } catch (\Illuminate\Validation\ValidationException $e) {
            Log::error('Validation error:', [
                'errors' => $e->errors(),
                'message' => $e->getMessage()
            ]);
            return response()->json([
                'error' => 'Erreur de validation',
                'message' => $e->getMessage(),
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            Log::error('Update room error:', [
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine()
            ], 500);
        }
    }
}
