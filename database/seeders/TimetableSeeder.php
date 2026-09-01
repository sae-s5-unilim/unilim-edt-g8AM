<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\Slot;
use App\Models\Timetable;

class TimetableSeeder extends Seeder
{
    public function run(): void
    {
        $timetables = [
            ['id' => 427, 'week_id' => 3, 'slot_id' => 1, 'day_id' => 3, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 428, 'week_id' => 3, 'slot_id' => 2, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 429, 'week_id' => 3, 'slot_id' => 3, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 430, 'week_id' => 3, 'slot_id' => 4, 'day_id' => 1, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 431, 'week_id' => 3, 'slot_id' => 5, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 432, 'week_id' => 3, 'slot_id' => 6, 'day_id' => 4, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 433, 'week_id' => 3, 'slot_id' => 7, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 434, 'week_id' => 3, 'slot_id' => 8, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 435, 'week_id' => 3, 'slot_id' => 9, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 436, 'week_id' => 3, 'slot_id' => 10, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 437, 'week_id' => 3, 'slot_id' => 11, 'day_id' => 0, 'start_time' => '10:00:00', 'duration' => 90],
            ['id' => 438, 'week_id' => 3, 'slot_id' => 12, 'day_id' => 2, 'start_time' => '10:00:00', 'duration' => 90],
            ['id' => 439, 'week_id' => 3, 'slot_id' => 13, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 440, 'week_id' => 3, 'slot_id' => 14, 'day_id' => 1, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 441, 'week_id' => 3, 'slot_id' => 15, 'day_id' => 1, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 442, 'week_id' => 3, 'slot_id' => 16, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 443, 'week_id' => 3, 'slot_id' => 17, 'day_id' => 1, 'start_time' => '10:00:00', 'duration' => 120],
            ['id' => 444, 'week_id' => 3, 'slot_id' => 18, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 445, 'week_id' => 3, 'slot_id' => 19, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 446, 'week_id' => 3, 'slot_id' => 20, 'day_id' => 3, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 447, 'week_id' => 3, 'slot_id' => 21, 'day_id' => 4, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 448, 'week_id' => 3, 'slot_id' => 22, 'day_id' => 3, 'start_time' => '10:00:00', 'duration' => 90],
            ['id' => 449, 'week_id' => 3, 'slot_id' => 23, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 90],
            ['id' => 450, 'week_id' => 3, 'slot_id' => 24, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 90],
            ['id' => 451, 'week_id' => 3, 'slot_id' => 25, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 90],
            ['id' => 452, 'week_id' => 3, 'slot_id' => 26, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 453, 'week_id' => 3, 'slot_id' => 27, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 90],
            ['id' => 454, 'week_id' => 3, 'slot_id' => 28, 'day_id' => 1, 'start_time' => '15:30:00', 'duration' => 90],
            ['id' => 455, 'week_id' => 3, 'slot_id' => 29, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 90],
            ['id' => 456, 'week_id' => 3, 'slot_id' => 30, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 457, 'week_id' => 3, 'slot_id' => 31, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 458, 'week_id' => 3, 'slot_id' => 32, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 459, 'week_id' => 3, 'slot_id' => 33, 'day_id' => 1, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 460, 'week_id' => 3, 'slot_id' => 34, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 461, 'week_id' => 3, 'slot_id' => 35, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 462, 'week_id' => 3, 'slot_id' => 36, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 463, 'week_id' => 3, 'slot_id' => 37, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 464, 'week_id' => 3, 'slot_id' => 38, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 465, 'week_id' => 3, 'slot_id' => 39, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 466, 'week_id' => 3, 'slot_id' => 40, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 467, 'week_id' => 3, 'slot_id' => 41, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 468, 'week_id' => 3, 'slot_id' => 42, 'day_id' => 1, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 469, 'week_id' => 3, 'slot_id' => 43, 'day_id' => 1, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 470, 'week_id' => 3, 'slot_id' => 44, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 471, 'week_id' => 3, 'slot_id' => 45, 'day_id' => 3, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 472, 'week_id' => 3, 'slot_id' => 46, 'day_id' => 1, 'start_time' => '15:00:00', 'duration' => 120],
            ['id' => 473, 'week_id' => 3, 'slot_id' => 47, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 474, 'week_id' => 3, 'slot_id' => 48, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 475, 'week_id' => 3, 'slot_id' => 49, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 476, 'week_id' => 3, 'slot_id' => 50, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 477, 'week_id' => 3, 'slot_id' => 51, 'day_id' => 4, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 478, 'week_id' => 3, 'slot_id' => 52, 'day_id' => 1, 'start_time' => '08:00:00', 'duration' => 90],
            ['id' => 479, 'week_id' => 3, 'slot_id' => 53, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 480, 'week_id' => 3, 'slot_id' => 54, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 481, 'week_id' => 3, 'slot_id' => 55, 'day_id' => 0, 'start_time' => '10:00:00', 'duration' => 60],
            ['id' => 482, 'week_id' => 3, 'slot_id' => 56, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 483, 'week_id' => 3, 'slot_id' => 57, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 484, 'week_id' => 3, 'slot_id' => 58, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 485, 'week_id' => 3, 'slot_id' => 59, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 486, 'week_id' => 3, 'slot_id' => 60, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 487, 'week_id' => 3, 'slot_id' => 61, 'day_id' => 2, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 488, 'week_id' => 3, 'slot_id' => 62, 'day_id' => 1, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 489, 'week_id' => 3, 'slot_id' => 63, 'day_id' => 3, 'start_time' => '10:00:00', 'duration' => 90],
            ['id' => 490, 'week_id' => 3, 'slot_id' => 64, 'day_id' => 3, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 491, 'week_id' => 3, 'slot_id' => 65, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 492, 'week_id' => 3, 'slot_id' => 66, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 493, 'week_id' => 3, 'slot_id' => 67, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 494, 'week_id' => 3, 'slot_id' => 68, 'day_id' => 0, 'start_time' => '10:00:00', 'duration' => 120],
            ['id' => 495, 'week_id' => 3, 'slot_id' => 69, 'day_id' => 1, 'start_time' => '16:00:00', 'duration' => 60],
            ['id' => 496, 'week_id' => 3, 'slot_id' => 70, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 497, 'week_id' => 3, 'slot_id' => 71, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 498, 'week_id' => 3, 'slot_id' => 72, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 499, 'week_id' => 3, 'slot_id' => 73, 'day_id' => 4, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 500, 'week_id' => 3, 'slot_id' => 74, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 501, 'week_id' => 3, 'slot_id' => 75, 'day_id' => 1, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 502, 'week_id' => 3, 'slot_id' => 76, 'day_id' => 2, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 503, 'week_id' => 3, 'slot_id' => 77, 'day_id' => 1, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 504, 'week_id' => 3, 'slot_id' => 78, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 505, 'week_id' => 3, 'slot_id' => 79, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 506, 'week_id' => 3, 'slot_id' => 80, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 507, 'week_id' => 3, 'slot_id' => 81, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 508, 'week_id' => 3, 'slot_id' => 82, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 509, 'week_id' => 3, 'slot_id' => 83, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 510, 'week_id' => 3, 'slot_id' => 84, 'day_id' => 4, 'start_time' => '08:00:00', 'duration' => 60],
            ['id' => 511, 'week_id' => 3, 'slot_id' => 85, 'day_id' => 3, 'start_time' => '08:00:00', 'duration' => 60],
            ['id' => 512, 'week_id' => 3, 'slot_id' => 86, 'day_id' => 1, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 513, 'week_id' => 3, 'slot_id' => 87, 'day_id' => 1, 'start_time' => '10:00:00', 'duration' => 120],
            ['id' => 514, 'week_id' => 3, 'slot_id' => 88, 'day_id' => 4, 'start_time' => '10:30:00', 'duration' => 60],
            ['id' => 515, 'week_id' => 3, 'slot_id' => 89, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 516, 'week_id' => 3, 'slot_id' => 90, 'day_id' => 2, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 517, 'week_id' => 3, 'slot_id' => 91, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 518, 'week_id' => 3, 'slot_id' => 92, 'day_id' => 0, 'start_time' => '10:00:00', 'duration' => 120],
            ['id' => 519, 'week_id' => 3, 'slot_id' => 93, 'day_id' => 0, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 520, 'week_id' => 3, 'slot_id' => 94, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 521, 'week_id' => 3, 'slot_id' => 95, 'day_id' => 4, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 522, 'week_id' => 3, 'slot_id' => 96, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 523, 'week_id' => 3, 'slot_id' => 97, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 524, 'week_id' => 3, 'slot_id' => 98, 'day_id' => 2, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 525, 'week_id' => 3, 'slot_id' => 99, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 526, 'week_id' => 3, 'slot_id' => 100, 'day_id' => 2, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 527, 'week_id' => 3, 'slot_id' => 101, 'day_id' => 3, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 528, 'week_id' => 3, 'slot_id' => 102, 'day_id' => 1, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 529, 'week_id' => 3, 'slot_id' => 103, 'day_id' => 0, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 530, 'week_id' => 3, 'slot_id' => 104, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 531, 'week_id' => 3, 'slot_id' => 105, 'day_id' => 1, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 532, 'week_id' => 3, 'slot_id' => 106, 'day_id' => 3, 'start_time' => '09:00:00', 'duration' => 120],
            ['id' => 533, 'week_id' => 3, 'slot_id' => 107, 'day_id' => 1, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 534, 'week_id' => 3, 'slot_id' => 108, 'day_id' => 1, 'start_time' => '09:00:00', 'duration' => 120],
            ['id' => 535, 'week_id' => 3, 'slot_id' => 109, 'day_id' => 3, 'start_time' => '08:00:00', 'duration' => 120],
            ['id' => 536, 'week_id' => 3, 'slot_id' => 110, 'day_id' => 2, 'start_time' => '10:00:00', 'duration' => 120],
            ['id' => 537, 'week_id' => 3, 'slot_id' => 111, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 538, 'week_id' => 3, 'slot_id' => 112, 'day_id' => 4, 'start_time' => '09:30:00', 'duration' => 120],
            ['id' => 539, 'week_id' => 3, 'slot_id' => 113, 'day_id' => 0, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 540, 'week_id' => 3, 'slot_id' => 114, 'day_id' => 4, 'start_time' => '15:30:00', 'duration' => 120],
            ['id' => 541, 'week_id' => 3, 'slot_id' => 115, 'day_id' => 4, 'start_time' => '13:30:00', 'duration' => 120],
            ['id' => 542, 'week_id' => 3, 'slot_id' => 116, 'day_id' => 0, 'start_time' => '09:00:00', 'duration' => 120],
        ];

        $createdCount = 0;
        $skippedCount = 0;

        foreach ($timetables as $oldData) {
            $slot = Slot::find($oldData['slot_id']);

            if (!$slot) {
                $this->command->warn("Slot #{$oldData['slot_id']} non trouvé, ignoré.");
                $skippedCount++;
                continue;
            }

            $promotionId = null;
            if ($slot->promotion_id) {
                $promotionId = $slot->promotion_id;
            } elseif ($slot->group_id && $slot->group) {
                $promotionId = $slot->group->promotion_id;
            } elseif ($slot->subgroup_id && $slot->subgroup) {
                $promotionId = $slot->subgroup->group->promotion_id;
            }

            if (!$promotionId) {
                $this->command->warn("Promotion non trouvée pour slot #{$oldData['slot_id']}, ignoré.");
                $skippedCount++;
                continue;
            }

            $timetable = Timetable::create([
                'id' => $oldData['id'],  // Préserver l'ID original
                'week_id' => $oldData['week_id'],
                'promotion_id' => $promotionId,
                'day_id' => $oldData['day_id'],
                'start_time' => $oldData['start_time'],
                'duration' => $oldData['duration'],
                'group_id' => $slot->group_id,
                'subgroup_id' => $slot->subgroup_id,
                'teaching_id' => $slot->teaching_id,
                'is_neutralized' => $slot->is_neutralized ?? false,
                'is_evaluation' => $slot->is_evaluation ?? false,
                'is_replaced' => $slot->is_replaced ?? false,
                'type' => $slot->type,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $createdCount++;
        }

        $this->command->info("✓ {$createdCount} timetables créés avec succès.");
        if ($skippedCount > 0) {
            $this->command->warn("⚠ {$skippedCount} timetables ignorés (slot ou promotion non trouvé).");
        }
    }
}
