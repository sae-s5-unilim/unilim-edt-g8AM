<?php

namespace Tests\Unit;

use App\Models\Room;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoomTest extends TestCase
{
    use RefreshDatabase;

    public function test_room_can_be_created_with_factory(): void
    {
        $room = Room::factory()->create();

        $this->assertInstanceOf(Room::class, $room);
        $this->assertGreaterThanOrEqual(0, $room->computer_capacity);
        $this->assertGreaterThan(0, $room->seat_capacity);
        $this->assertLessThanOrEqual($room->seat_capacity + $room->computer_capacity, $room->exam_capacity);
    }

    public function test_room_can_be_created_via_mass_assignment(): void
    {
        $data = [
            'name' => 'R50',
            'seat_capacity' => 120,
            'computer_capacity' => 40,
            'exam_capacity' => 110,
        ];

        $room = Room::create($data);

        $this->assertSame($data['name'], $room->name);
        $this->assertDatabaseHas('rooms', array_merge(['id' => $room->id], $data));
    }

    public function test_room_fillable_attributes_are_defined(): void
    {
        $room = new Room();

        $this->assertEquals([
            'name',
            'seat_capacity',
            'computer_capacity',
            'exam_capacity',
        ], $room->getFillable());
    }
}
