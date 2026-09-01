<?php

namespace Tests\Unit;

use Tests\TestCase;
use App\Models\Groups\Group;
use App\Models\Groups\Subgroup;
use Illuminate\Foundation\Testing\RefreshDatabase;

# TODO: Add test for semesters subgroups
class SubGroupTest extends TestCase
{
    use RefreshDatabase;

    public function test_academic_subgroup_creation()
    {
        // Exécuter les seeders nécessaires
        $this->seed([
            \Database\Seeders\YearSeeder::class,
            \Database\Seeders\Groups\PromotionSeeder::class,
            \Database\Seeders\Groups\GroupSeeder::class,
            \Database\Seeders\Groups\SubgroupSeeder::class
        ]);
        
        $subgroup = Subgroup::first();

        $this->assertInstanceOf(Subgroup::class, $subgroup);
        $this->assertEquals('G1A', $subgroup->name);
        $this->assertEquals(25, $subgroup->students_count);
        $this->assertInstanceOf(Group::class, $subgroup->group);
    }

    public function test_academic_subgroup_relationships()
    {
        // Exécuter les seeders nécessaires
        $this->seed([
            \Database\Seeders\YearSeeder::class,
            \Database\Seeders\Groups\PromotionSeeder::class,
            \Database\Seeders\Groups\GroupSeeder::class,
            \Database\Seeders\Groups\SubgroupSeeder::class
        ]);
        
        $subgroup = Subgroup::with('group.promotion')->first();

        // Test de la relation avec Groups
        $this->assertInstanceOf(Group::class, $subgroup->group);
        $this->assertEquals('G1', $subgroup->group->name);

        // Test de la relation imbriquée avec Promotion
        $this->assertEquals('BUT1', $subgroup->group->promotion->name);
    }

    public function test_academic_subgroup_validation()
    {
        $this->seed([
            \Database\Seeders\YearSeeder::class,
            \Database\Seeders\Groups\PromotionSeeder::class,
            \Database\Seeders\Groups\GroupSeeder::class
        ]);

        $group = Group::first();

        // Test de création avec des données valides
        $subgroup = Subgroup::create([
            'name' => 'Test Subgroup',
            'group_id' => $group->id,
            'students_count' => 30,
        ]);

        $this->assertDatabaseHas('subgroups', [
            'name' => 'Test Subgroup',
            'group_id' => $group->id,
            'students_count' => 30,
        ]);

        // Test de création avec un groupe inexistant
        $this->expectException(\Illuminate\Database\QueryException::class);
        
        Subgroup::create([
            'name' => 'Invalid Subgroup',
            'group_id' => 999, // ID inexistant
            'students_count' => 10,
        ]);
    }
}
