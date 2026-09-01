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
        if (Schema::hasTable('rooms_available')) {
            Schema::table('rooms_available', function (Blueprint $table) {
                // Evite les doublons pour la même salle/semaine/jour/creneau
                $table->unique(['room_id', 'week_id', 'day_id_enum', 'available_from', 'available_to'], 'rooms_available_unique_slot');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('rooms_available')) {
            Schema::table('rooms_available', function (Blueprint $table) {
                $table->dropUnique('rooms_available_unique_slot');
            });
        }
    }
};
