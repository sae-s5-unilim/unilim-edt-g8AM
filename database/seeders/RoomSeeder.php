<?php

namespace Database\Seeders;

use App\Models\Room;
use Illuminate\Database\Seeder;

class RoomSeeder extends Seeder
{
    public function run(): void
    {
        $rooms = [
            ['name' => 'R46', 'seat_capacity' => 60, 'computer_capacity' => 0, 'exam_capacity' => 60],
            ['name' => 'R50', 'seat_capacity' => 30, 'computer_capacity' => 15, 'exam_capacity' => 30],
            ['name' => 'R51', 'seat_capacity' => 16, 'computer_capacity' => 16, 'exam_capacity' => 16],
            ['name' => 'R52', 'seat_capacity' => 30, 'computer_capacity' => 0, 'exam_capacity' => 30],
            ['name' => '103', 'seat_capacity' => 30, 'computer_capacity' => 14, 'exam_capacity' => 30],
            ['name' => '104', 'seat_capacity' => 16, 'computer_capacity' => 16, 'exam_capacity' => 16],
            ['name' => '105', 'seat_capacity' => 14, 'computer_capacity' => 14, 'exam_capacity' => 14],
            ['name' => '108', 'seat_capacity' => 8, 'computer_capacity' => 8, 'exam_capacity' => 8],
            ['name' => '109', 'seat_capacity' => 8, 'computer_capacity' => 8, 'exam_capacity' => 8],
            ['name' => '111', 'seat_capacity' => 16, 'computer_capacity' => 14, 'exam_capacity' => 14],
            ['name' => '112', 'seat_capacity' => 16, 'computer_capacity' => 14, 'exam_capacity' => 14],
            ['name' => '205', 'seat_capacity' => 36, 'computer_capacity' => 16, 'exam_capacity' => 36],
            ['name' => '206', 'seat_capacity' => 14, 'computer_capacity' => 14, 'exam_capacity' => 14],
            ['name' => '208', 'seat_capacity' => 30, 'computer_capacity' => 0, 'exam_capacity' => 30],
            ['name' => '209', 'seat_capacity' => 30, 'computer_capacity' => 0, 'exam_capacity' => 30],
            ['name' => 'AmpA', 'seat_capacity' => 163, 'computer_capacity' => 0, 'exam_capacity' => 163],
            ['name' => 'AmpB', 'seat_capacity' => 156, 'computer_capacity' => 0, 'exam_capacity' => 156],
            ['name' => 'AC', 'seat_capacity' => 120, 'computer_capacity' => 0, 'exam_capacity' => 120],
        ];

        foreach ($rooms as $room) {
            Room::updateOrCreate(
                ['name' => $room['name']],
                [
                    'seat_capacity' => $room['seat_capacity'],
                    'computer_capacity' => $room['computer_capacity'],
                    'exam_capacity' => $room['exam_capacity'],
                ]
            );
        }
    }
}
