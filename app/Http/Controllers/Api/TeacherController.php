<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Teacher;
use App\Models\TeacherAvailability;
use App\Models\Week;
use App\Models\Year;
use App\Models\Teaching;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class TeacherController extends Controller
{
    public function getTeachers($year): JsonResponse
    {
        try {
            $yearExists = Year::find($year);
            if (!$yearExists) {
                return response()->json([
                    'error' => 'Année non trouvée'
                ], 404);
            }

            $teachers = Teacher::with(['user'])
                ->where('year_id', $year)
                ->get()
                ->map(function ($teacher) {
                    return [
                        'id' => $teacher->id,
                        'code' => $teacher->user->acronym,
                        'firstname' => $teacher->user->firstname,
                        'lastname' => $teacher->user->lastname
                    ];
                });

            return response()->json($teachers);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function getTeachersByTeaching($teaching_id): JsonResponse
    {
        try {
            $teaching = Teaching::find($teaching_id);
            if (!$teaching) {
                return response()->json([
                    'error' => 'Enseignement non trouvé'
                ], 404);
            }

            $teachers = $teaching->teachers->map(function ($teacher) {
                return [
                    'id' => $teacher->id,
                    'acronym' => $teacher->acronym,
                    'first_name' => $teacher->first_name,
                    'last_name' => $teacher->last_name
                ];
            });

            return response()->json($teachers);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function getTeacher($teacher_id): JsonResponse
    {
        try {
            $teacher = Teacher::with(['teachings', 'year', 'availabilities.week'])
                ->find($teacher_id);

            if (!$teacher) {
                return response()->json([
                    'error' => 'Enseignant non trouvé'
                ], 404);
            }

            $allWeeks = \App\Models\Week::where('year_id', $teacher->year_id)->pluck('id')->toArray();
            $totalWeeks = count($allWeeks);

            $grouped = $teacher->availabilities->groupBy(function($availability) {
                return $availability->day_id_enum . '|' .
                       $availability->available_from . '|' .
                       $availability->available_to;
            });

            $recurringGroups = [];
            foreach ($grouped as $key => $group) {
                if ($group->count() === $totalWeeks) {
                    $recurringGroups[] = $key;
                }
            }

            $processedAvailabilities = $teacher->availabilities->map(function($availability) use ($recurringGroups) {
                $key = $availability->day_id_enum . '|' .
                       $availability->available_from . '|' .
                       $availability->available_to;

                return [
                    'id' => $availability->id,
                    'day_id_enum' => $availability->day_id_enum,
                    'available_from' => $availability->available_from,
                    'available_to' => $availability->available_to,
                    'week_id' => $availability->week_id,
                    'is_recurring' => in_array($key, $recurringGroups),
                ];
            });

            $response = [
                'id' => $teacher->id,
                'acronym' => $teacher->acronym,
                'user_id' => $teacher->user_id,
                'availabilities' => $processedAvailabilities
            ];

            return response()->json($response);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function storeTeacher(Request $request, $year): JsonResponse
    {
        try {
            $request->validate([
                'user_id' => 'required|exists:users,id|unique:teachers,user_id,NULL,id,year_id,' . $year
            ]);

            $yearExists = Year::find($year);
            if (!$yearExists) {
                return response()->json([
                    'error' => 'Année non trouvée'
                ], 404);
            }

            $teacher = Teacher::create([
                'user_id' => $request->user_id,
                'year_id' => $year
            ]);

            return response()->json([
                'message' => 'Enseignant créé avec succès',
                'teacher' => [
                    'id' => $teacher->id,
                    'acronym' => $teacher->acronym,
                    'first_name' => $teacher->first_name,
                    'last_name' => $teacher->last_name,
                    'user_id' => $teacher->user_id,
                    'year_id' => $teacher->year_id
                ]
            ], 201);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function updateTeacher(Request $request, $teacher_id): JsonResponse
    {
        try {
            $teacher = Teacher::find($teacher_id);
            if (!$teacher) {
                return response()->json([
                    'error' => 'Enseignant non trouvé'
                ], 404);
            }

            Log::info('Update teacher data:', [
                'teacher_id' => $teacher_id,
                'user_id' => $request->user_id,
                'availabilities' => $request->availabilities
            ]);

            $validated = $request->validate([
                'user_id' => 'sometimes|exists:users,id',
                'availabilities' => 'sometimes|array',
                'availabilities.*.day_id_enum' => 'required|string|in:0,1,2,3,4,5',
                'availabilities.*.available_from' => 'required|string',
                'availabilities.*.available_to' => 'required|string',
                'availabilities.*.week_id' => 'nullable|integer',
            ]);

            Log::info('Validation passed');

            if ($request->has('user_id')) {
                $teacher->user_id = $request->user_id;
                $teacher->save();
            }

            if ($request->has('availabilities') && is_array($request->input('availabilities'))) {
                $incoming = $request->input('availabilities');
                $countIncoming = count($incoming);
                Log::info('Processing availabilities (may be empty)', ['count' => $countIncoming]);

                $teacher->availabilities()->delete();

                $allWeeks = \App\Models\Week::where('year_id', $teacher->year_id)->get();
                Log::info('Weeks found', ['count' => $allWeeks->count()]);

                foreach ($incoming as $availabilityData) {
                    Log::info('Processing availability', ['data' => $availabilityData]);

                    $weekId = $availabilityData['week_id'] ?? null;

                    if ($weekId === null || $weekId === 'null' || empty($weekId)) {
                        Log::info('Creating recurring availability for all weeks');
                        foreach ($allWeeks as $week) {
                            TeacherAvailability::create([
                                'teacher_id' => $teacher->id,
                                'week_id' => $week->id,
                                'day_id_enum' => $availabilityData['day_id_enum'],
                                'available_from' => $availabilityData['available_from'],
                                'available_to' => $availabilityData['available_to'],
                            ]);
                        }
                    } else {
                        Log::info('Creating exception availability for week', ['week_id' => $weekId]);
                        TeacherAvailability::create([
                            'teacher_id' => $teacher->id,
                            'week_id' => (int)$weekId,
                            'day_id_enum' => $availabilityData['day_id_enum'],
                            'available_from' => $availabilityData['available_from'],
                            'available_to' => $availabilityData['available_to'],
                        ]);
                    }
                }
            }

            Log::info('Teacher updated successfully');

            return response()->json([
                'message' => 'Enseignant mis à jour avec succès',
                'teacher' => $teacher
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
            Log::error('Update teacher error:', [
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

    public function deleteTeacher($teacher_id): JsonResponse
    {
        try {
            $teacher = Teacher::find($teacher_id);
            if (!$teacher) {
                return response()->json([
                    'error' => 'Enseignant non trouvé'
                ], 404);
            }
            $teacher->delete();
            return response()->json([
                'message' => 'Enseignant supprimé avec succès'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function getTeacherAvailabilities($week_id): JsonResponse
    {
        try {
            $availabilities = TeacherAvailability::where('week_id', $week_id)
                ->with('teacher.user')
                ->get()
                ->map(function ($availability) {
                    return [
                        'id' => $availability->id,
                        'day_id_enum' => $availability->day_id_enum,
                        'available_from' => $availability->available_from,
                        'available_to' => $availability->available_to,
                        'teacher' => [
                            'id' => $availability->teacher->id,
                            'code' => optional($availability->teacher->user)->acronym,
                        ]
                    ];
                });

            return response()->json($availabilities);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }
}
