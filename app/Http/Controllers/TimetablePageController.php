<?php

namespace App\Http\Controllers;

use Inertia\Inertia;

class TimetablePageController extends Controller
{
    public function show()
    {
        return Inertia::render('EDTPage');
    }
}
