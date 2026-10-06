<?php

namespace Database\Seeders\Groups;

use Illuminate\Database\Seeder;
use App\Models\Groups\Promotion;
use App\Models\Semester;

class PromotionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $semestersByNumber = Semester::all()->keyBy('semester_number');

        $promotions = [
            ['name' => 'BUT1', 'year_id' => 1, 'semesters' => [1, 2]],
            ['name' => 'BUT2', 'year_id' => 1, 'semesters' => [3, 4]],
            ['name' => 'BUT3', 'year_id' => 1, 'semesters' => [5, 6]],
        ];

        foreach ($promotions as $data) {
            $semesterIds = collect($data['semesters'])
                ->map(function ($semesterNumber) use ($semestersByNumber) {
                    $semester = $semestersByNumber->get($semesterNumber);

                    if (!$semester) {
                        throw new \RuntimeException("Le semestre n°{$semesterNumber} est introuvable. Lancez le SemesterSeeder avant PromotionSeeder.");
                    }

                    return $semester->id;
                })
                ->all();

            $promotion = Promotion::create([
                'name' => $data['name'],
                'year_id' => $data['year_id'],
            ]);

            $promotion->semesters()->sync($semesterIds);
        }
    }
}
