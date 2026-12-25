import { Injectable } from '@nestjs/common';
import { RealtimeGateway } from '../../infra/socket/realtime.gateway';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationEmitterService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async create(
    userId: string,
    type: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ) {
    const notification = await this.notifications.create(userId, type, title, body, data);
    this.realtime.emit('notification.created', notification, [`user:${userId}`]);
    return notification;
  }
}
