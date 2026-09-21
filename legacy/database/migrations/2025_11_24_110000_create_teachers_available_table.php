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
        // Vérifie si la table n'existe pas déjà
        if (!Schema::hasTable('teachers_available')) {
            Schema::create('teachers_available', function (Blueprint $table) {
                $table->id();
                $table->foreignId('teacher_id')->constrained('teachers')->onDelete('cascade');
                $table->foreignId('week_id')->constrained('weeks')->onDelete('cascade');
                $table->enum('day_id_enum', ['0', '1', '2', '3', '4', '5']); // 0=Lundi, ..., 5=Samedi
                $table->string('available_from', 5); // Format HH:MM
                $table->string('available_to', 5); // Format HH:MM
                $table->timestamps();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('teachers_available');
    }
};
