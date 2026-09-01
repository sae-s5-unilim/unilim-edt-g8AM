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
        Schema::table('timetables', function (Blueprint $table) {
            // Rendre slot_id nullable (optionnel)
            $table->foreignId('slot_id')->nullable()->change();
            
            // Ajouter les nouveaux champs
            $table->foreignId('group_id')->nullable()->constrained('groups')->onDelete('set null');
            $table->foreignId('subgroup_id')->nullable()->constrained('subgroups')->onDelete('set null');
            $table->boolean('is_neutralized')->default(false);
            $table->boolean('is_evaluation')->default(false);
            $table->boolean('is_replaced')->default(false);
            $table->string('type')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('timetables', function (Blueprint $table) {
            // Supprimer les nouveaux champs
            $table->dropForeign(['group_id']);
            $table->dropForeign(['subgroup_id']);
            $table->dropColumn([
                'group_id',
                'subgroup_id',
                'is_neutralized',
                'is_evaluation',
                'is_replaced',
                'type'
            ]);
            
            // Remettre slot_id comme non-nullable
            $table->foreignId('slot_id')->nullable(false)->change();
        });
    }
};
