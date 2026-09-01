<?php

namespace Database\Seeders;

use App\Models\SlotType;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class SlotTypeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        SlotType::updateOrCreate(
            ['acronym' => 'CM'],
            ['name' => 'Promotion entière', 'color' => '#ffff0c', 'order' => 1]
        );

        SlotType::updateOrCreate(
            ['acronym' => 'TD'],
            ['name' => 'Groupe de TD', 'color' => '#ffbbb4', 'order' => 2]
        );

        SlotType::updateOrCreate(
            ['acronym' => 'TP'],
            ['name' => 'Groupe de TP', 'color' => '#b4ffff', 'order' => 3]
        );

        // Suppression du type SAE s'il existe
        SlotType::where('acronym', 'SAE')->delete();
    }
}
