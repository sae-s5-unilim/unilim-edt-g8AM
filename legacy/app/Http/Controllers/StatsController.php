<?php

namespace App\Http\Controllers;

use App\Models\Groups\Promotion;
use App\Models\Room;
use App\Models\Teacher;
use App\Models\Timetable;
use App\Models\Week;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class StatsController extends Controller
{
    public function show(Request $request)
    {
        $weekIds = $request->input('weeks', []);
        // Convertir en tableau si ce n'est pas déjà le cas
        if (!is_array($weekIds)) {
            $weekIds = $weekIds ? [$weekIds] : [];
        }
        // Convertir les valeurs en entiers
        $weekIds = array_map('intval', array_filter($weekIds));
        
        $promotionId = $request->input('promotion');
        
        $weeks = Week::orderBy('week_number')->get(['id', 'week_number']);
        $promotions = Promotion::orderBy('name')->get(['id', 'name']);

        // Helper to filter timetables by week(s) and promotion
        $timetableFilter = function ($query) use ($weekIds, $promotionId) {
            if (!empty($weekIds)) {
                $query->whereIn('week_id', $weekIds);
            }
            if ($promotionId) {
                $query->where('promotion_id', $promotionId);
            }
        };

        // 1. Rooms Stats (Top 10)
        $roomsStats = Room::withSum(['timetables as total_minutes' => $timetableFilter], 'duration')
            ->orderByDesc('total_minutes')
            ->limit(10)
            ->get()
            ->map(function ($room) {
                return [
                    'label' => $room->name,
                    'total_hours' => round(($room->total_minutes ?? 0) / 60, 1),
                ];
            });

        // 2. Teachers Stats (Top 10)
        $teachersStats = Teacher::with('user')
            ->withSum(['timetables as total_minutes' => $timetableFilter], 'duration')
            ->orderByDesc('total_minutes')
            ->limit(10)
            ->get()
            ->map(function ($teacher) {
                // Utilisez firstname/lastname selon le modèle User
                $name = $teacher->user ? ($teacher->user->firstname . ' ' . $teacher->user->lastname) : 'Inconnu';
                return [
                    'label' => $name,
                    'total_hours' => round(($teacher->total_minutes ?? 0) / 60, 1),
                ];
            });

        // 3. Course Types
        $typeStats = Timetable::when(!empty($weekIds), function ($q) use ($weekIds) {
                $q->whereIn('week_id', $weekIds);
            })
            ->when($promotionId, function ($q) use ($promotionId) {
                $q->where('promotion_id', $promotionId);
            })
            ->select('type', DB::raw('SUM(duration) as total_minutes'))
            ->groupBy('type')
            ->orderByDesc('total_minutes')
            ->get()
            ->map(function ($item) {
                return [
                    'label' => $item->type ?? 'Non défini',
                    'total_hours' => round($item->total_minutes / 60, 1),
                ];
            });

        // 4. Day Distribution
        // Mapping assumes day_id 0=Lundi
        $daysMapping = [
            0 => 'Lundi', 1 => 'Mardi', 2 => 'Mercredi', 3 => 'Jeudi', 4 => 'Vendredi', 5 => 'Samedi', 6 => 'Dimanche'
        ];
        
        $dayStats = Timetable::when(!empty($weekIds), function ($q) use ($weekIds) {
                $q->whereIn('week_id', $weekIds);
            })
            ->when($promotionId, function ($q) use ($promotionId) {
                $q->where('promotion_id', $promotionId);
            })
            ->whereNotNull('day_id')
            ->select('day_id', DB::raw('SUM(duration) as total_minutes'))
            ->groupBy('day_id')
            ->orderBy('day_id')
            ->get()
            ->filter(function ($item) use ($daysMapping) {
                return isset($daysMapping[$item->day_id]);
            })
            ->map(function ($item) use ($daysMapping) {
                return [
                    'label' => $daysMapping[$item->day_id],
                    'total_hours' => round($item->total_minutes / 60, 1),
                ];
            })
            ->values();

        // 5. Promotion Stats
        // Need to join because we want promotion name
        $promotionStats = Timetable::join('promotions', 'timetables.promotion_id', '=', 'promotions.id')
            ->when($promotionId, function ($q) use ($promotionId) {
                $q->where('timetables.promotion_id', $promotionId);
            })
            ->when(!empty($weekIds), function ($q) use ($weekIds) {
                $q->whereIn('timetables.week_id', $weekIds);
            })
            ->select('promotions.name as promo_name', DB::raw('SUM(timetables.duration) as total_minutes'))
            ->groupBy('promotions.id', 'promotions.name')
            ->orderByDesc('total_minutes')
            ->get()
            ->map(function ($item) {
                 return [
                    'label' => $item->promo_name,
                    'total_hours' => round($item->total_minutes / 60, 1),
                ];
            });

        // 6. Evaluation Ratio
        $evalStats = Timetable::when($promotionId, function ($q) use ($promotionId) {
                $q->where('promotion_id', $promotionId);
            })
            ->when(!empty($weekIds), function ($q) use ($weekIds) {
                $q->whereIn('week_id', $weekIds);
            })
            ->select('is_evaluation', DB::raw('SUM(duration) as total_minutes'))
            ->groupBy('is_evaluation')
            ->get()
            ->map(function ($item) {
                return [
                    'label' => $item->is_evaluation ? 'Évaluation' : 'Cours',
                    'total_hours' => round($item->total_minutes / 60, 1),
                ];
            });

        return Inertia::render('StatsPage', [
            'roomsStats' => $roomsStats,
            'teachersStats' => $teachersStats,
            'typeStats' => $typeStats,
            'dayStats' => $dayStats,
            'promotionStats' => $promotionStats,
            'evalStats' => $evalStats,
            'weeks' => $weeks,
            'promotions' => $promotions,
            'selectedWeeks' => $weekIds,
            'selectedPromotion' => $promotionId,
        ]);
    }
}
