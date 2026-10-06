<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Teacher extends Model
{
    protected $fillable = [
        'user_id',
        'year_id'
    ];

    protected static function boot()
    {
        parent::boot();

        static::updated(function ($teacher) {
            app(\App\Services\TeacherNotificationService::class)->handleModification($teacher);
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function teachings()
    {
        return $this->belongsToMany(Teaching::class, 'teachers_teachings');
    }

    public function year()
    {
        return $this->belongsTo(Year::class);
    }

    public function slots()
    {
        return $this->belongsToMany(Slot::class, 'slots_teachers')->withTimestamps();
    }

    public function availabilities()
    {
        return $this->hasMany(TeacherAvailability::class);
    }

    public function timetables()
    {
        return $this->belongsToMany(Timetable::class, 'timetable_teacher');
    }
}
