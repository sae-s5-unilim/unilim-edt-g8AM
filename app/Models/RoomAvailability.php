<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RoomAvailability extends Model
{
    protected $table = 'rooms_available';

    protected $fillable = [
        'room_id',
        'week_id',
        'day_id_enum',
        'available_from',
        'available_to',
    ];

    public function room()
    {
        return $this->belongsTo(Room::class);
    }

    public function week()
    {
        return $this->belongsTo(Week::class);
    }
}

