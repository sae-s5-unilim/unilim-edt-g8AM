<?php

namespace Database\Seeders;

use App\Models\Room;
use App\Models\SlotType;
use App\Models\Teaching;
use App\Models\TeachingRoomType;
use Illuminate\Database\Seeder;

class TeachingRoomTypeSeeder extends Seeder
{
    public function run(): void
    {
        $slotTypes = SlotType::all()->keyBy('acronym');
        $teachings = Teaching::all();

        if ($slotTypes->isEmpty() || $teachings->isEmpty()) {
            return;
        }

        $roomAssignments = [
            'CM' => ['AC', 'R46', 'R50'],
            'TD' => ['R46', 'R50', '103', '205', '206', '208', '209', 'R52', '111', '112', '108', '109'],
            'TP' => ['R51', '103', '104', '105', '108', '109', '111', '112', '205', 'R52', 'R46', 'R50'],
        ];

        $roomsByName = Room::whereIn(
            'name',
            collect($roomAssignments)->flatten()->all()
        )->get()->groupBy('name');

        foreach ($teachings as $teaching) {
            foreach ($roomAssignments as $acronym => $roomNames) {
                $slotType = $slotTypes->get($acronym);
                if (!$slotType) {
                    continue;
                }

                foreach ($roomNames as $roomName) {
                    $room = $roomsByName->get($roomName)?->first();
                    if (!$room) {
                        continue;
                    }

                    TeachingRoomType::firstOrCreate([
                        'teaching_id' => $teaching->id,
                        'room_id' => $room->id,
                        'type_id' => $slotType->id,
                    ]);
                }
            }
        }
    }
}
