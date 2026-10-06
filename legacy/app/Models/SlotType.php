<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SlotType extends Model
{
    /** @use HasFactory<\Database\Factories\SlotTypeFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'acronym',
        'color',
        'order',
    ];

    protected static function boot()
    {
        parent::boot();
    }

    public function teachingRoomTypes()
    {
        return $this->hasMany(TeachingRoomType::class, 'type_id');
    }

    public function teachings()
    {
        return $this->belongsToMany(Teaching::class, 'teaching_room_types', 'type_id', 'teaching_id')
            ->withPivot('room_id')
            ->withTimestamps();
    }
}
