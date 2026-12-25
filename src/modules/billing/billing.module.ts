import { Module } from '@nestjs/common';
import { CodeSequenceModule } from '../../common/code-sequence/code-sequence.module';
import { AuditModule } from '../../infra/audit/audit.module';
import { OutboxModule } from '../../infra/outbox/outbox.module';
import { StorageModule } from '../../infra/storage/storage.module';
import {
  AdminPaymentsController,
  BillingController,
  ExportsController,
} from './billing.controller';
import { BillingService } from './billing.service';
import { DateService } from './date.service';
import { DocumentWorker } from './document.worker';
import { MoneyService } from './money.service';
import { RealtimeModule } from '../../infra/socket/realtime.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DashboardModule } from '../dashboard/dashboard.module';

@Module({
  imports: [
    CodeSequenceModule,
    AuditModule,
    OutboxModule,
    StorageModule,
    RealtimeModule,
    NotificationsModule,
    DashboardModule,
  ],
  controllers: [BillingController, AdminPaymentsController, ExportsController],
  providers: [MoneyService, DateService, BillingService, DocumentWorker],
  exports: [MoneyService, DateService, BillingService],
})
export class BillingModule {}
