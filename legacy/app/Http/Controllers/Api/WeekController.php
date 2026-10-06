<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Week;

class WeekController extends Controller
{
    public function show($weekId)
    {
        $week = Week::with('year')->find($weekId);

        if (!$week) {
            return response()->json([
                'error' => 'Semaine non trouvée'
            ], 404);
        }

        return response()->json($week);
    }
}
