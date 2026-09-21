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
        // Drop the old semester_subgroup junction table
        Schema::dropIfExists('semester_subgroup');

        // Create new promotion_semester junction table
        Schema::create('promotion_semester', function (Blueprint $table) {
            $table->foreignId('promotion_id')->constrained('promotions')->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained('semesters')->cascadeOnDelete();
            $table->primary(['promotion_id', 'semester_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('promotion_semester');

        // Recreate the old semester_subgroup junction table if needed
        Schema::create('semester_subgroup', function (Blueprint $table) {
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subgroup_id')->constrained()->cascadeOnDelete();
            $table->primary(['semester_id', 'subgroup_id']);
        });
    }
};
