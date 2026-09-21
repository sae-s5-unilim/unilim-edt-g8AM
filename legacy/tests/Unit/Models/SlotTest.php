<?php

namespace Tests\Unit\Models;

use App\Models\Role;
use App\Models\Slot;
use App\Models\Teacher;
use App\Models\Teaching;
use App\Models\User;
use App\Models\Week;
use App\Models\Year;
use App\Models\Semester;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SlotTest extends TestCase
{
    use RefreshDatabase;

    private function createTeacherWithContext(): array
    {
        $role = Role::create([
            'level' => 1,
            'name' => 'Administrator',
        ]);

        $user = User::create([
            'username' => 'teacher1',
            'acronym' => 'TC1',
            'firstname' => 'Test',
            'lastname' => 'Teacher',
            'email' => 'teacher1@example.com',
            'role_id' => $role->id,
            'password' => 'password',
        ]);

        $year = Year::create([
            'name' => '2024-2025',
            'periodicity' => 'Semestrial',
        ]);

        $semester = Semester::create([
            'semester_number' => 1,
            'year_id' => $year->id,
        ]);

        $teaching = Teaching::create([
            'title' => 'Test Teaching',
            'apogee_code' => 'TEST101',
            'tp_hours_initial' => 10,
            'tp_hours_continued' => null,
            'td_hours_initial' => 5,
            'td_hours_continued' => null,
            'cm_hours_initial' => 3,
            'cm_hours_continued' => null,
            'semester_id' => $semester->id,
            'trimester_id' => null,
            'year_id' => $year->id,
        ]);

        $week = Week::create([
            'name' => 'S1',
            'week_number' => 1,
            'year_id' => $year->id,
        ]);

        $teacher = Teacher::create([
            'user_id' => $user->id,
            'year_id' => $year->id,
        ]);

        return [$teacher, $teaching, $week];
    }

    public function test_slot_can_attach_teachers(): void
    {
        [$teacher, $teaching, $week] = $this->createTeacherWithContext();

        $slot = Slot::create([
            'duration' => 2.5,
            'teaching_id' => $teaching->id,
            'substitute_teacher_id' => null,
            'promotion_id' => null,
            'group_id' => null,
            'subgroup_id' => null,
            'is_neutralized' => false,
            'is_evaluation' => false,
            'is_replaced' => false,
            'week_id' => $week->id,
            'type' => 'CM',
        ]);

        $slot->teachers()->attach($teacher->id);
        $slot->load('teachers');

        $this->assertTrue($slot->teachers->contains($teacher));
        $this->assertTrue($teacher->slots->contains($slot));
    }

    public function test_slot_syncs_multiple_teachers(): void
    {
        [$teacher, $teaching, $week] = $this->createTeacherWithContext();

        $secondTeacher = Teacher::create([
            'user_id' => User::create([
                'username' => 'teacher2',
                'acronym' => 'TC2',
                'firstname' => 'Second',
                'lastname' => 'Teacher',
                'email' => 'teacher2@example.com',
                'role_id' => $teacher->user->role_id,
                'password' => 'password',
            ])->id,
            'year_id' => $teacher->year_id,
        ]);

        $slot = Slot::create([
            'duration' => 1.5,
            'teaching_id' => $teaching->id,
            'substitute_teacher_id' => null,
            'promotion_id' => null,
            'group_id' => null,
            'subgroup_id' => null,
            'is_neutralized' => false,
            'is_evaluation' => false,
            'is_replaced' => false,
            'week_id' => $week->id,
            'type' => 'TD',
        ]);

        $slot->teachers()->sync([$teacher->id, $secondTeacher->id]);
        $slot->load('teachers');

        $this->assertCount(2, $slot->teachers);
        $this->assertTrue($slot->teachers->contains($teacher));
        $this->assertTrue($slot->teachers->contains($secondTeacher));
    }
}
