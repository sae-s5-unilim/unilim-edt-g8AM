<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Timetable extends Model
{
    protected $fillable = [
        'week_id',
        'promotion_id',
        'day_id',
        'start_time',
        'duration',
        'group_id',
        'subgroup_id',
        'teaching_id',
        'is_neutralized',
        'is_evaluation',
        'is_replaced',
        'type',
    ];

    protected $casts = [
        'is_neutralized' => 'boolean',
        'is_evaluation' => 'boolean',
        'is_replaced' => 'boolean',
    ];

    public function week()
    {
        return $this->belongsTo(Week::class);
    }

    public function promotion()
    {
        return $this->belongsTo(Groups\Promotion::class);
    }

    public function group()
    {
        return $this->belongsTo(Groups\Group::class);
    }

    public function subgroup()
    {
        return $this->belongsTo(Groups\Subgroup::class);
    }

    public function teaching()
    {
        return $this->belongsTo(Teaching::class);
    }

    public function rooms()
    {
        return $this->belongsToMany(Room::class, 'timetable_room');
    }

    public function teachers()
    {
        return $this->belongsToMany(Teacher::class, 'timetable_teacher');
    }
}
