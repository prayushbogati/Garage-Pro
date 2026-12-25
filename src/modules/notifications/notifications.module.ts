import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationEmitterService } from './notification-emitter.service';
import { RealtimeModule } from '../../infra/socket/realtime.module';

@Module({
  imports: [RealtimeModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationEmitterService],
  exports: [NotificationsService, NotificationEmitterService],
})
export class NotificationsModule {}
