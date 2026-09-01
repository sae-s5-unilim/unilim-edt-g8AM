<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('teaching_room_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teaching_id')->constrained('teachings')->onDelete('cascade');
            $table->foreignId('room_id')->constrained('rooms')->onDelete('cascade');
            $table->foreignId('type_id')->constrained('slot_types')->onDelete('cascade');
            $table->timestamps();

            $table->unique(['teaching_id', 'room_id', 'type_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('teaching_room_types');
    }
};
