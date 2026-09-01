<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TeachingRoomType extends Model
{
    use HasFactory;

    protected $fillable = [
        'teaching_id',
        'room_id',
        'type_id',
    ];

    public function teaching()
    {
        return $this->belongsTo(Teaching::class);
    }

    public function room()
    {
        return $this->belongsTo(Room::class);
    }

    public function type()
    {
        return $this->belongsTo(SlotType::class, 'type_id');
    }
}
