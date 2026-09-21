<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Room extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'seat_capacity',
        'computer_capacity',
        'exam_capacity',
    ];

    public function teachingRoomTypes()
    {
        return $this->hasMany(TeachingRoomType::class);
    }

    public function teachings()
    {
        return $this->belongsToMany(Teaching::class, 'teaching_room_types')
            ->withPivot('type_id')
            ->withTimestamps();
    }

    public function timetables()
    {
        return $this->belongsToMany(Timetable::class, 'timetable_room');
    }

    public function availabilities()
    {
        return $this->hasMany(RoomAvailability::class);
    }

}
