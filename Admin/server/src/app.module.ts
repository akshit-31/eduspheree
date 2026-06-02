import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { CacheModule } from '@nestjs/cache-manager';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';
import { redisStore } from 'cache-manager-ioredis-yet';

import { AppController } from './app.controller';
import configuration from './config/configuration';
import { PrismaModule } from './config/prisma/prisma.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

// Feature Modules
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';

// Phase 2 Infrastructure Modules
import { StorageModule } from './modules/storage/storage.module';
import { MailerModule } from './modules/mailer/mailer.module';
import { DatabaseProvisionerModule } from './modules/database-provisioner/database-provisioner.module';

// Phase 3 Feature Modules
import { SchoolsModule } from './modules/schools/schools.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AdminUsersModule } from './modules/admin-users/admin-users.module';
import { ProfileModule } from './modules/profile/profile.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { CronModule } from './modules/cron/cron.module';
import { RequestLoggerMiddleware } from './common/middlewares/request-logger.middleware';
import { LegacyApiRedirectMiddleware } from './common/middlewares/legacy-api-redirect.middleware';
import { GlobalNotificationsModule } from './modules/global-notifications/global-notifications.module';
import { AdminCommunityModule } from './modules/community/admin-community.module';

@Module({
  imports: [
    // ── Core Config ────────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      cache: true,
    }),

    // ── Rate Limiting ─────────────────────────────────────────────────────
    ThrottlerModule.forRootAsync({
      useFactory: () => [
        {
          ttl:
            parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '900000', 10) / 1000,
          limit: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS ?? '100', 10),
        },
      ],
    }),

    // ── Redis Cache ───────────────────────────────────────────────────────
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        if (!config.get<boolean>('redis.enabled')) {
          return {}; // fallback to memory
        }
        return {
          store: await redisStore({
            url: config.get<string>('redis.url'),
          }),
        };
      },
    }),

    // ── BullMQ Queue ──────────────────────────────────────────────────────
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: config.get<boolean>('redis.enabled')
          ? config.get<string>('redis.url')
          : { host: 'localhost', port: 6379 },
      }),
    }),

    // ── Cron Schedule ─────────────────────────────────────────────────────
    ScheduleModule.forRoot(),

    // ── Global DB ─────────────────────────────────────────────────────────
    PrismaModule,

    // ── Phase 2: Infrastructure ───────────────────────────────────────────
    StorageModule,
    MailerModule,
    DatabaseProvisionerModule,

    // ── Phase 1: Core Features ────────────────────────────────────────────
    AuthModule,
    HealthModule,

    // Phase 3 modules will be added here:
    SchoolsModule,
    SubscriptionsModule,
    InvoicesModule,
    PaymentsModule,
    AdminUsersModule,
    ProfileModule,
    AnalyticsModule,
    WebhooksModule,
    CronModule,
    GlobalNotificationsModule,
    AdminCommunityModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LegacyApiRedirectMiddleware).forRoutes('*');
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
