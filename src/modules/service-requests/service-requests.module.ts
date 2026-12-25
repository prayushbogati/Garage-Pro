import { Module } from '@nestjs/common';
import { CodeSequenceModule } from '../../common/code-sequence/code-sequence.module';
import { AuditModule } from '../../infra/audit/audit.module';
import { OutboxModule } from '../../infra/outbox/outbox.module';
import { CatalogModule } from '../catalog/catalog.module';
import { RealtimeModule } from '../../infra/socket/realtime.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { ServiceRequestsController } from './service-requests.controller';
import { ServiceRequestsService } from './service-requests.service';

@Module({
  imports: [
    CodeSequenceModule,
    AuditModule,
    OutboxModule,
    CatalogModule,
    RealtimeModule,
    NotificationsModule,
    DashboardModule,
  ],
  controllers: [ServiceRequestsController],
  providers: [ServiceRequestsService],
  exports: [ServiceRequestsService],
})
export class ServiceRequestsModule {}
