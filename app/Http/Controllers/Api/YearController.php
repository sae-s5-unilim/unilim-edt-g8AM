<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Year;
use App\Services\YearCloneService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class YearController extends Controller
{
    public function index(): JsonResponse
    {
        try {
            $years = Year::with(['semesters', 'trimesters'])
                ->get()
                ->map(function ($year) {
                    return [
                        'id' => $year->id,
                        'name' => $year->name,
                        'periodicity' => $year->periodicity,
                        'periods' => $year->periodicity === 'Semestrial'
                            ? $year->semesters->map(fn($s) => ['id' => $s->id, 'number' => $s->semester_number])
                            : $year->trimesters->map(fn($t) => ['id' => $t->id, 'number' => $t->trimester_number])
                    ];
                });

            return response()->json($years);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function store(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'name' => 'required|string|max:255|unique:years,name',
                'periodicity' => 'required|in:Semestrial,Trimestrial'
            ]);

            $year = Year::create([
                'name' => $request->name,
                'periodicity' => $request->periodicity
            ]);

            return response()->json([
                'message' => 'Année créée avec succès',
                'year' => [
                    'id' => $year->id,
                    'name' => $year->name,
                    'periodicity' => $year->periodicity
                ]
            ], 201);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function show($id): JsonResponse
    {
        try {
            $year = Year::with(['semesters', 'trimesters', 'teachings', 'teachers', 'promotions'])
                ->find($id);

            if (!$year) {
                return response()->json([
                    'error' => 'Année non trouvée'
                ], 404);
            }

            return response()->json([
                'id' => $year->id,
                'name' => $year->name,
                'periodicity' => $year->periodicity,
                'periods' => $year->periodicity === 'Semestrial'
                    ? $year->semesters->map(fn($s) => ['id' => $s->id, 'number' => $s->semester_number])
                    : $year->trimesters->map(fn($t) => ['id' => $t->id, 'number' => $t->trimester_number]),
                'teachings_count' => $year->teachings->count(),
                'teachers_count' => $year->teachers->count(),
                'promotions_count' => $year->promotions->count()
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue',
                'message' => $e->getMessage()
            ], 500);
        }
    }

    public function clone(Request $request, $id, YearCloneService $cloneService): JsonResponse
    {
        try {
            $request->validate([
                'name' => 'required|string|max:255|unique:years,name',
            ]);

            $sourceYear = Year::find($id);
            if (!$sourceYear) {
                return response()->json([
                    'error' => 'Année source non trouvée'
                ], 404);
            }

            $newYear = $cloneService->duplicateYear($sourceYear, $request->name);

            return response()->json([
                'message' => 'Année dupliquée avec succès',
                'year' => [
                    'id' => $newYear->id,
                    'name' => $newYear->name,
                    'periodicity' => $newYear->periodicity
                ]
            ], 201);

        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'error' => 'Données invalides',
                'messages' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Une erreur est survenue lors de la duplication',
                'message' => $e->getMessage()
            ], 500);
        }
    }
}


