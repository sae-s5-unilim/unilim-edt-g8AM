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
        Schema::create('slots', function (Blueprint $table) {
            $table->id();
            $table->decimal('duration', 3, 1);
            $table->foreignId('teacher_id')->constrained('teachers')->onDelete('cascade');
            $table->foreignId('teaching_id')->constrained('teachings')->onDelete('cascade');
            $table->foreignId('substitute_teacher_id')->nullable()->constrained('teachers');
            $table->foreignId('promotion_id')
                ->nullable()
                ->default(null)
                ->constrained('promotions')
                ->onDelete('cascade');

            $table->foreignId('group_id')
                ->nullable()
                ->default(null)
                ->constrained('groups')
                ->onDelete('cascade');

            $table->foreignId('subgroup_id')
                ->nullable()
                ->default(null)
                ->constrained('subgroups')
                ->onDelete('cascade');

            $table->boolean('is_neutralized')->default(false);
            $table->foreignId('week_id')->constrained('weeks');
            $table->enum('type', ['CM', 'TD', 'TP', 'SAE']);
            $table->timestamps();
        });


    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('slots');
    }
};
