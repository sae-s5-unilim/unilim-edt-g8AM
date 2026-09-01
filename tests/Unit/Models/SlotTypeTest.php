<?php

namespace Tests\Unit;

use App\Models\SlotType;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Database\QueryException;
use Tests\TestCase;

class SlotTypeTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_can_create_a_slot_type_with_factory(): void
    {
        $slotType = SlotType::factory()->create();

        $this->assertDatabaseHas('slot_types', [
            'id' => $slotType->id,
            'name' => $slotType->name,
            'acronym' => $slotType->acronym,
            'color' => $slotType->color,
            'order' => $slotType->order,
        ]);
    }

    public function test_name_must_be_unique(): void
    {
        $first = SlotType::factory()->create(['name' => 'Cours Magistral']);

        $this->expectException(QueryException::class);
        SlotType::factory()->create(['name' => $first->name]);
    }

    public function test_acronym_must_be_unique(): void
    {
        $first = SlotType::factory()->create(['acronym' => 'CM']);

        $this->expectException(QueryException::class);
        SlotType::factory()->create(['acronym' => $first->acronym]);
    }

    public function test_order_must_be_unique(): void
    {
        $first = SlotType::factory()->create(['order' => 10]);

        $this->expectException(QueryException::class);
        SlotType::factory()->create(['order' => $first->order]);
    }

    public function test_fillable_attributes_are_assignable(): void
    {
        $data = [
            'name' => 'Travaux Pratiques',
            'acronym' => 'TP',
            'color' => '#FF0000',
            'order' => 20,
        ];

        $slotType = SlotType::create($data);

        $this->assertEquals($data['name'], $slotType->name);
        $this->assertEquals($data['acronym'], $slotType->acronym);
        $this->assertEquals($data['color'], $slotType->color);
        $this->assertEquals($data['order'], $slotType->order);
    }

    public function test_factory_generates_unique_fields(): void
    {
        $collection = SlotType::factory()->count(5)->create();

        $this->assertCount(5, $collection);
        $this->assertEquals(5, $collection->pluck('name')->unique()->count());
        $this->assertEquals(5, $collection->pluck('acronym')->unique()->count());
        $this->assertEquals(5, $collection->pluck('order')->unique()->count());
    }
}
