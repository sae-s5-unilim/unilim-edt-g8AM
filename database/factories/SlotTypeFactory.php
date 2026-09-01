<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\SlotType>
 */
class SlotTypeFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => $this->faker->unique()->word(),
            'acronym' => strtoupper($this->faker->unique()->lexify('??')),
            'color' => $this->faker->hexColor(),
            'order' => $this->faker->unique()->numberBetween(1, 100),
        ];
    }
}
