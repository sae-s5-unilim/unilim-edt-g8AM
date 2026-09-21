<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SlotType;
use Illuminate\Http\JsonResponse;

class SlotTypeController extends Controller
{
    public function index(): JsonResponse
    {
        $slotTypes = SlotType::orderBy('order')->get();
        
        return response()->json($slotTypes);
    }
}
