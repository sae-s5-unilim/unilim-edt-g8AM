<?php

namespace App\Models;

use App\Models\Groups\Promotion;
use Illuminate\Database\Eloquent\Model;

class Semester extends Model
{
    protected $fillable = [
        'semester_number',
        'year_id'
    ];

    public function year()
    {
        return $this->belongsTo(Year::class);
    }

    public function promotions()
    {
        return $this->belongsToMany(Promotion::class, 'promotion_semester');
    }

    public function teachings()
    {
        return $this->hasMany(Teaching::class);
    }
}
