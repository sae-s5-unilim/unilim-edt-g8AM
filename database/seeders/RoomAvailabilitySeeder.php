<?php

namespace Database\Seeders;

use App\Models\Room;
use App\Models\RoomAvailability;
use App\Models\Week;
use Illuminate\Database\Seeder;

class RoomAvailabilitySeeder extends Seeder
{
    public function run(): void
    {
        // Récupère la salle "AC" (Amphi C)
        $room = Room::where('name', 'AC')->first();

        if (!$room) {
            $this->command->warn('Room "AC" not found. Please ensure RoomSeeder has been run.');
            return;
        }

        // Récupère toutes les semaines
        $weeks = Week::all();

        $unavailabilities = [
            ['day_id_enum' => '0', 'available_from' => '08:00', 'available_to' => '12:30'],
			['day_id_enum' => '1', 'available_from' => '12:30', 'available_to' => '19:30'],
			['day_id_enum' => '2', 'available_from' => '12:30', 'available_to' => '19:30'],
			['day_id_enum' => '3', 'available_from' => '08:00', 'available_to' => '19:30'],
			['day_id_enum' => '4', 'available_from' => '08:00', 'available_to' => '12:30'],
			['day_id_enum' => '5', 'available_from' => '08:00', 'available_to' => '19:30']
        ];

        // Crée les indisponibilités pour chaque semaine
        foreach ($weeks as $week) {
            foreach ($unavailabilities as $unavailability) {
                RoomAvailability::updateOrCreate(
                    [
                        'room_id' => $room->id,
                        'week_id' => $week->id,
                        'day_id_enum' => $unavailability['day_id_enum'],
                        'available_from' => $unavailability['available_from'],
                        'available_to' => $unavailability['available_to'],
                    ]
                );
            }
        }
    }
}
