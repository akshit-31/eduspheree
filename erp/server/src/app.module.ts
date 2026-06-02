import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from './config/configuration';
import { PrismaModule } from './config/database/prisma.module';
import { LoggerModule } from './config/logger/logger.module';
import { RedisModule } from './config/redis/redis.module';
import { ScheduleModule } from '@nestjs/schedule';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { AcademicsModule } from './modules/academics/academics.module';
import { StudentsModule } from './modules/students/students.module';
import { ScannersModule } from './modules/scanners/scanners.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { ExamsModule } from './modules/exams/exams.module';
import { TimetableModule } from './modules/timetable/timetable.module';
import { FeesModule } from './modules/fees/fees.module';
import { HrModule } from './modules/hr/hr.module';
import { SocketModule } from './modules/socket/socket.module';
import { MediaModule } from './modules/media/media.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AiModule } from './modules/ai/ai.module';
import { TransportModule } from './modules/transport/transport.module';
import { LibraryModule } from './modules/library/library.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { AssignmentsModule } from './modules/assignments/assignments.module';
import { GradeScalesModule } from './modules/grade-scales/grade-scales.module';
import { TermsModule } from './modules/terms/terms.module';
import { ServicesModule } from './modules/services/services.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { SchoolConfigModule } from './modules/school-config/school-config.module';
import { TeachersModule } from './modules/teachers/teachers.module';
import { ReportCardsModule } from './modules/report-cards/report-cards.module';
import { EnquiriesModule } from './modules/enquiries/enquiries.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { CommunityModule } from './modules/community/community.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get('THROTTLE_TTL', 60000), // Default 1 minute
          limit: config.get('THROTTLE_LIMIT', 100), // Default 100 req per minute
        },
      ],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    LoggerModule,
    RedisModule,
    UsersModule,
    AuthModule,
    AcademicsModule,
    StudentsModule,
    ScannersModule,
    AttendanceModule,
    ExamsModule,
    TimetableModule,
    FeesModule,
    HrModule,
    SocketModule,
    MediaModule,
    DashboardModule,
    AiModule,
    TransportModule,
    LibraryModule,
    NotificationsModule,
    AnnouncementsModule,
    AssignmentsModule,
    GradeScalesModule,
    TermsModule,
    ServicesModule,
    PayrollModule,
    SchoolConfigModule,
    TeachersModule,
    ReportCardsModule,
    EnquiriesModule,
    InventoryModule,
    PaymentsModule,
    CommunityModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
