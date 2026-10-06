<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TeacherAvailability extends Model
{
    protected $table = 'teachers_available';

    protected $fillable = [
        'teacher_id',
        'week_id',
        'day_id_enum',
        'available_from',
        'available_to',
    ];

    public function teacher()
    {
        return $this->belongsTo(Teacher::class);
    }

    public function week()
    {
        return $this->belongsTo(Week::class);
    }
}
