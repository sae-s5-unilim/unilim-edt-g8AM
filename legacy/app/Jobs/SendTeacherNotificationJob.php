<?php

namespace App\Jobs;

use App\Mail\TeacherNotificationMail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;

class SendTeacherNotificationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public int $teacherId)
    {
    }

    public function handle(): void
    {
        $teacher = Cache::pull("teacher_notification_{$this->teacherId}");
        Cache::forget("notification_scheduled_{$this->teacherId}");

        if ($teacher && $teacher->user && $teacher->user->email) {
            Mail::to($teacher->user->email)->send(new TeacherNotificationMail($teacher));
        }
    }
}
