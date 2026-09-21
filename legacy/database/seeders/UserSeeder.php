<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        // Création de l'admin avec son profil enseignant
        $admin = User::factory()->admin()->create([
            'username' => 'admin',
            'firstname' => 'Admin',
            'lastname' => 'System',
            'acronym' => 'AS',
            'email' => 'admin@example.com',
            'password' => bcrypt('admin123')
        ]);

        // Création du lecteur avec son profil enseignant
        $reader = User::factory()->reader()->create([
            'username' => 'reader',
            'firstname' => 'Basic',
            'lastname' => 'Reader',
            'acronym' => 'BR',
            'email' => 'reader@example.com',
            'password' => bcrypt('reader123')
        ]);


        // Création du lecteur étendu avec son profil enseignant
        $extended = User::factory()->extendedReader()->create([
            'username' => 'extended',
            'firstname' => 'Extended',
            'lastname' => 'Reader',
            'acronym' => 'ER',
            'email' => 'extended@example.com',
            'password' => bcrypt('extended123')
        ]);

        $teachers = [
            ['acronym' => 'TM', 'lastname' => 'Monedière', 'firstname' => 'Thierry'],
            ['acronym' => 'TH', 'lastname' => 'Huguel', 'firstname' => 'Thomas'],
            ['acronym' => 'LD', 'lastname' => 'Dubreuil', 'firstname' => 'Laurent'],
            ['acronym' => 'NM', 'lastname' => 'Merillou', 'firstname' => 'Nicolas'],
            ['acronym' => 'SM', 'lastname' => 'Merillou', 'firstname' => 'Stéphane'],
            ['acronym' => 'CO', 'lastname' => 'Onete', 'firstname' => 'Cristina'],
            ['acronym' => 'AP', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'IB', 'lastname' => 'Blasquez', 'firstname' => 'Isabelle'],
            ['acronym' => 'TB', 'lastname' => 'Berthier', 'firstname' => 'Thierry'],
            ['acronym' => 'VB', 'lastname' => 'Bauland', 'firstname' => 'Véronique'],
            ['acronym' => 'DM', 'lastname' => 'Mingo', 'firstname' => 'David'],
            ['acronym' => 'CB', 'lastname' => 'Bombeaux', 'firstname' => 'Claire'],
            ['acronym' => 'AT', 'lastname' => 'Théron', 'firstname' => 'Albert'],
            ['acronym' => 'AB', 'lastname' => 'Berjon', 'firstname' => 'Anne'],
            ['acronym' => 'MP', 'lastname' => 'Pichon', 'firstname' => 'M.'],
            ['acronym' => 'PK', 'lastname' => 'K', 'firstname' => 'P'],
            ['acronym' => 'JL', 'lastname' => 'Lairesse', 'firstname' => 'J.'],
            ['acronym' => 'GS', 'lastname' => 'Simonne', 'firstname' => 'G.'],
            ['acronym' => 'FLE', 'lastname' => 'E', 'firstname' => 'F. L'],
            ['acronym' => 'JDE', 'lastname' => 'E', 'firstname' => 'J. D'],
            ['acronym' => 'JP', 'lastname' => 'P', 'firstname' => 'J'],
            ['acronym' => 'AL', 'lastname' => 'L', 'firstname' => 'A'],
            ['acronym' => 'GC', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'KD', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'DP', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'DD', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'CE', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'CP', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'GH', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'JF', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'JPN', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'MA', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'CC', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'MBY', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'WA', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'OC', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'JD', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'BX', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'VN', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'BC', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
            ['acronym' => 'HP', 'lastname' => 'Poursat', 'firstname' => 'Anais'],
        ];

        foreach ($teachers as $teacher) {
            User::factory()->reader()->create([
                'username' => strtolower($teacher['acronym']),
                'firstname' => $teacher['firstname'],
                'lastname' => $teacher['lastname'],
                'acronym' => $teacher['acronym'],
                'email' => strtolower($teacher['acronym']) . '@example.com',
                'password' => bcrypt(strtolower($teacher['acronym']) . '123')
            ]);
        }
    }
}