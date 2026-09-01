<?php

namespace Database\Seeders\Groups;

use Illuminate\Database\Seeder;
use App\Models\Groups\Subgroup;

class SubgroupSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $subgroups = [
            ['name' => 'G1A', 'group_id' => 1, 'students_count' => 12],
            ['name' => 'G1B', 'group_id' => 1, 'students_count' => 13],
            ['name' => 'G2A', 'group_id' => 2, 'students_count' => 12],
            ['name' => 'G2B', 'group_id' => 2, 'students_count' => 12],
            ['name' => 'G3A', 'group_id' => 3, 'students_count' => 12],
            ['name' => 'G3B', 'group_id' => 3, 'students_count' => 12],
            ['name' => 'G4A', 'group_id' => 4, 'students_count' => 12],
            ['name' => 'G4B', 'group_id' => 4, 'students_count' => 15],
            ['name' => 'G5A', 'group_id' => 5, 'students_count' => 14],
            ['name' => 'G5B', 'group_id' => 5, 'students_count' => 14],
            ['name' => 'G7A', 'group_id' => 6, 'students_count' => 14],
            ['name' => 'G7B', 'group_id' => 6, 'students_count' => 12],
            ['name' => 'G8A', 'group_id' => 7, 'students_count' => 16],
        ];

        foreach ($subgroups as $data) {
            Subgroup::create([
                'name' => $data['name'],
                'group_id' => $data['group_id'],
                'students_count' => $data['students_count'],
            ]);
        }
    }
}
