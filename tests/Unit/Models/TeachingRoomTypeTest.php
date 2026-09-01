<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\Semester;
use App\Models\SlotType;
use App\Models\Teaching;
use App\Models\TeachingRoomType;
use App\Models\Year;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TeachingRoomTypeTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_returns_room_types_for_teaching(): void
    {
        $teaching = $this->createTeaching();
        $slotType = SlotType::factory()->create(['order' => 1]);
        $emptySlotType = SlotType::factory()->create(['order' => 2]);
        $roomA = Room::factory()->create(['name' => 'Room A']);
        $roomB = Room::factory()->create(['name' => 'Room B']);

        TeachingRoomType::create([
            'teaching_id' => $teaching->id,
            'room_id' => $roomA->id,
            'type_id' => $slotType->id,
        ]);

        TeachingRoomType::create([
            'teaching_id' => $teaching->id,
            'room_id' => $roomB->id,
            'type_id' => $slotType->id,
        ]);

        $response = $this->getJson("/api/teaching/{$teaching->id}/room-types");

        $response->assertOk();

        $data = $response->json();

        $this->assertIsArray($data);
        $this->assertCount(2, $data);

        $this->assertEquals($slotType->id, $data[0]['type']['id']);
        $this->assertEqualsCanonicalizing(
            [$roomA->id, $roomB->id],
            array_column($data[0]['rooms'], 'id')
        );

        $this->assertEquals($emptySlotType->id, $data[1]['type']['id']);
        $this->assertEmpty($data[1]['rooms']);
    }

    public function test_it_syncs_room_types_for_teaching(): void
    {
        $teaching = $this->createTeaching();
        $slotTypeTp = SlotType::factory()->create(['order' => 10]);
        $slotTypeTd = SlotType::factory()->create(['order' => 11]);
        $oldRoom = Room::factory()->create();

        TeachingRoomType::create([
            'teaching_id' => $teaching->id,
            'room_id' => $oldRoom->id,
            'type_id' => $slotTypeTp->id,
        ]);

        $roomOne = Room::factory()->create();
        $roomTwo = Room::factory()->create();

        $payload = [
            'assignments' => [
                [
                    'type_id' => $slotTypeTp->id,
                    'room_ids' => [$roomOne->id, $roomTwo->id],
                ],
                [
                    'type_id' => $slotTypeTd->id,
                    'room_ids' => [$roomTwo->id],
                ],
            ],
        ];

        $response = $this->putJson("/api/teaching/{$teaching->id}/room-types", $payload);

        $response
            ->assertOk()
            ->assertJsonCount(2)
            ->assertJsonFragment(['id' => $roomOne->id])
            ->assertJsonFragment(['id' => $roomTwo->id]);

        $this->assertDatabaseMissing('teaching_room_types', [
            'teaching_id' => $teaching->id,
            'room_id' => $oldRoom->id,
            'type_id' => $slotTypeTp->id,
        ]);

        $this->assertDatabaseHas('teaching_room_types', [
            'teaching_id' => $teaching->id,
            'room_id' => $roomOne->id,
            'type_id' => $slotTypeTp->id,
        ]);

        $this->assertDatabaseHas('teaching_room_types', [
            'teaching_id' => $teaching->id,
            'room_id' => $roomTwo->id,
            'type_id' => $slotTypeTd->id,
        ]);
    }

    public function test_it_rejects_duplicate_type_assignments(): void
    {
        $teaching = $this->createTeaching();
        $slotType = SlotType::factory()->create(['order' => 20]);
        $room = Room::factory()->create();

        $response = $this->putJson("/api/teaching/{$teaching->id}/room-types", [
            'assignments' => [
                ['type_id' => $slotType->id, 'room_ids' => [$room->id]],
                ['type_id' => $slotType->id, 'room_ids' => [$room->id]],
            ],
        ]);

        $response->assertStatus(422);

        $this->assertDatabaseCount('teaching_room_types', 0);
    }

    private function createTeaching(): Teaching
    {
        $year = Year::create([
            'name' => '2024/2025',
            'periodicity' => 'Semestrial',
        ]);

        $semester = Semester::create([
            'semester_number' => 1,
            'year_id' => $year->id,
        ]);

        return Teaching::create([
            'title' => 'Programmation',
            'apogee_code' => 'APO1234567',
            'tp_hours_initial' => 20,
            'tp_hours_continued' => 0,
            'td_hours_initial' => 20,
            'td_hours_continued' => 0,
            'cm_hours_initial' => 10,
            'cm_hours_continued' => 0,
            'semester_id' => $semester->id,
            'trimester_id' => null,
            'year_id' => $year->id,
        ]);
    }
}
