import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { NotificationSortField } from './dto/notification.dto';

interface RequestUser {
  id: string;
  role: Role;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    user: RequestUser,
    page = 1,
    limit = 10,
    sort: NotificationSortField = NotificationSortField.CREATED_AT,
    order: 'asc' | 'desc' = 'desc',
    search?: string,
  ) {
    const where: Prisma.NotificationWhereInput = { userId: user.id };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { body: { contains: search, mode: 'insensitive' } },
        { type: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [total, notifications] = await Promise.all([
      this.prisma.db.notification.count({ where }),
      this.prisma.db.notification.findMany({
        where,
        orderBy: { [sort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: notifications,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async read(id: string, user: RequestUser) {
    const notification = await this.prisma.db.notification.findFirst({
      where: { id, userId: user.id },
    });
    if (!notification)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Notification not found' });
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
    return { data: updated };
  }

  async readAll(user: RequestUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { data: { updated: true } };
  }

  async create(
    userId: string,
    type: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ) {
    return this.prisma.notification.create({
      data: {
        userId,
        type,
        title,
        body,
        data: data ? (data as Prisma.InputJsonValue) : undefined,
      },
    });
  }
}
