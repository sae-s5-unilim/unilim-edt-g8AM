<?php

namespace Database\Factories;

use App\Models\Room;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Room>
 */
class RoomFactory extends Factory
{
    protected $model = Room::class;

    public function definition(): array
    {
        $faker = $this->faker;
        $name = $this->generateRoomName();

        $seatCapacity = $faker->numberBetween(8, 200);
        $computerCapacity = $faker->numberBetween(8,200);
        $examCapacity = $faker->numberBetween((int) max(8, $seatCapacity * 0.5), $seatCapacity);

        return [
            'name' => $name,
            'seat_capacity' => $seatCapacity,
            'computer_capacity' => $computerCapacity,
            'exam_capacity' => $examCapacity,
        ];
    }

    private function generateRoomName(): string
    {
        $faker = $this->faker;

        $candidates = array_merge(
            array_map(fn (int $number) => 'R' . $number, range(40, 99)),
            array_map(fn (int $number) => (string) $number, range(100, 499)),
            array_map(fn (string $letter) => 'Amp' . $letter, ['A', 'B', 'C', 'D']),
            ['AC']
        );

        try {
            return $faker->unique()->randomElement($candidates);
        } catch (\OverflowException) {
            return 'Room-' . strtoupper($faker->unique()->bothify('??-###'));
        }
    }
}
