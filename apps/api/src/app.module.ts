import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthGuard } from './common/auth/auth.guard';
import { HttpExceptionFilter } from './common/errors/http-exception.filter';
import { CacheControlInterceptor } from './common/http/cache-control.interceptor';
import { ConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { DisplayModule } from './modules/display/display.module';
import { GenerationsModule } from './modules/generations/generations.module';
import { GroupsModule } from './modules/groups/groups.module';
import { RoomsModule } from './modules/rooms/rooms.module';
import { StatsModule } from './modules/stats/stats.module';
import { TeachersModule } from './modules/teachers/teachers.module';
import { TeachingsModule } from './modules/teachings/teachings.module';
import { TimetableModule } from './modules/timetable/timetable.module';
import { UsersModule } from './modules/users/users.module';
import { YearsModule } from './modules/years/years.module';
import { PrismaModule } from './prisma/prisma.module';
import { HoursOwedModule } from './modules/hours-owed/hours-owed.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    HealthModule,
    // Axe « Auth et utilisateurs »
    AuthModule,
    UsersModule,
    // Axe « Référentiels »
    YearsModule,
    GroupsModule,
    RoomsModule,
    TeachersModule,
    TeachingsModule,
    DisplayModule,
    // Axe « Calendrier et EDT »
    CalendarModule,
    TimetableModule,
    StatsModule,
    // Axe « Solveur »
    GenerationsModule,
    HoursOwedModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: CacheControlInterceptor },
  ],
})
export class AppModule {}
