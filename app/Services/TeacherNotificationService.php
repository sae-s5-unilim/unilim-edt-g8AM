<?php

namespace App\Services;

use App\Models\Teacher;
use App\Jobs\SendTeacherNotificationJob;
use Illuminate\Support\Facades\Cache;

class TeacherNotificationService
{
    const NOTIFICATION_DELAY = 300; // 5 minutes in seconds

    public function handleModification(Teacher $teacher)
    {
        $teacherId = $teacher->id;
        $cacheKey = "teacher_notification_{$teacherId}";

        Cache::put($cacheKey, $teacher, self::NOTIFICATION_DELAY);

        if (!Cache::has("notification_scheduled_{$teacherId}")) {
            Cache::put("notification_scheduled_{$teacherId}", true, self::NOTIFICATION_DELAY);
            SendTeacherNotificationJob::dispatch($teacherId)->delay(now()->addSeconds(self::NOTIFICATION_DELAY));
        }
    }
}
