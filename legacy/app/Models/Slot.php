<?php

namespace App\Models;

use App\Models\Groups\Group;
use App\Models\Groups\Promotion;
use App\Models\Groups\Subgroup;
use Illuminate\Database\Eloquent\Model;

class Slot extends Model
{
    protected $fillable = [
        'duration',
        'teaching_id',
        'substitute_teacher_id',
        'promotion_id',
        'group_id',
        'subgroup_id',
        'is_neutralized',
        'is_evaluation',
        'is_replaced',
        'week_id',
        'type', // Ajout du type
    ];

    protected static function boot()
    {
        parent::boot();

        static::updated(function ($slot) {
            $teachers = $slot->teachers()->get();

            if ($slot->substituteTeacher) {
                $teachers->push($slot->substituteTeacher);
            }

            $teachers->unique('id')->each(function ($teacher) {
                app(\App\Services\TeacherNotificationService::class)->handleModification($teacher);
            });
        });
    }

    public function substituteTeacher()
    {
        return $this->belongsTo(Teacher::class, 'substitute_teacher_id');
    }

    public function teachers()
    {
        return $this->belongsToMany(Teacher::class, 'slots_teachers')->withTimestamps();
    }

    public function teaching()
    {
        return $this->belongsTo(Teaching::class);
    }

    public function promotion()
    {
        return $this->belongsTo(Promotion::class);
    }

    public function group()
    {
        return $this->belongsTo(Group::class);
    }

    public function subgroup()
    {
        return $this->belongsTo(Subgroup::class);
    }

    public function week()
    {
        return $this->belongsTo(Week::class);
    }
}
