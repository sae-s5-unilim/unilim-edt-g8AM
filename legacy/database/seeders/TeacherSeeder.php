<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Teacher;
use App\Models\Year;
use Illuminate\Database\Seeder;

class TeacherSeeder extends Seeder
{
    public function run(): void
    {
        // Vérifier si l'utilisateur existe
        $user = User::first();

        if (!$user) {
            // Si pas d'utilisateur, on lance d'abord le UserSeeder
            $this->call(UserSeeder::class);
            $user = User::first();
        }

        // Vérifier si l'année existe
        $year = Year::first();

        if (!$year) {
            // Si pas d'année, on lance d'abord le YearSeeder
            $this->call(YearSeeder::class);
            $year = Year::first();
        }

        // Créer les enseignants pour les utilisateurs 4 à 44
        for ($i = 4; $i <= 44; $i++) {
            Teacher::create([
                'user_id' => $i,
                'year_id' => $year->id
            ]);
        }
    }
}
