<?php

namespace App\Models\Groups;

use Illuminate\Database\Eloquent\Model;

class Subgroup extends Model
{
    protected $fillable = [
        'name',
        'group_id',
        'students_count',
    ];

    protected $casts = [
        'students_count' => 'integer',
    ];

    protected $with = ['group.promotion'];

    public function group()
    {
        return $this->belongsTo(Group::class);
    }
}
