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
        if (Schema::hasTable('rooms') && !Schema::hasColumn('rooms', 'year_id')) {
            Schema::table('rooms', function (Blueprint $table) {
                $table->foreignId('year_id')->nullable()->after('exam_capacity')->constrained('years');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('rooms') && Schema::hasColumn('rooms', 'year_id')) {
            Schema::table('rooms', function (Blueprint $table) {
                $table->dropForeign(['year_id']);
                $table->dropColumn('year_id');
            });
        }
    }
};
