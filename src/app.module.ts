import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import appConfig from './config/app.config';
import { validateEnv } from './config/env.validation';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { HealthModule } from './infra/health/health.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { RedisModule } from './infra/redis/redis.module';
import { CodeSequenceModule } from './common/code-sequence/code-sequence.module';
import { OutboxModule } from './infra/outbox/outbox.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { ProfileCompleteGuard } from './common/guards/profile-complete.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AuditModule } from './infra/audit/audit.module';
import { MailModule } from './infra/mail/mail.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { AdminsModule } from './modules/admin-accounts/admins.module';
import { ProfileModule } from './modules/profile/profile.module';
import { SettingsModule } from './modules/settings/settings.module';
import { CustomersModule } from './modules/customers/customers.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { MechanicsModule } from './modules/mechanics/mechanics.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { StorageModule } from './infra/storage/storage.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { ServiceRequestsModule } from './modules/service-requests/service-requests.module';
import { BillingModule } from './modules/billing/billing.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RealtimeModule } from './infra/socket/realtime.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
      validate: validateEnv,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        genReqId: (request, response) => {
          const header = request.headers['x-request-id'];
          const requestId = typeof header === 'string' && header.length > 0 ? header : randomUUID();
          response.setHeader('x-request-id', requestId);
          return requestId;
        },
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.body.password',
            'req.body.confirmPassword',
            'req.body.token',
          ],
          censor: '[REDACTED]',
        },
      },
    }),
    ThrottlerModule.forRoot([{ ttl: 900000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    CodeSequenceModule,
    OutboxModule,
    AuditModule,
    MailModule,
    AuthModule,
    ApprovalsModule,
    AdminsModule,
    ProfileModule,
    SettingsModule,
    CustomersModule,
    VendorsModule,
    MechanicsModule,
    VehiclesModule,
    StorageModule,
    CatalogModule,
    ServiceRequestsModule,
    BillingModule,
    DashboardModule,
    NotificationsModule,
    RealtimeModule,
    HealthModule,
  ],
  providers: [
    AllExceptionsFilter,
    ResponseInterceptor,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ProfileCompleteGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
