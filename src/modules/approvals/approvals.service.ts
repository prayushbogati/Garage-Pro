import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { AuditService } from '../../infra/audit/audit.service';
import { OutboxService } from '../../infra/outbox/outbox.service';
import { RealtimeGateway } from '../../infra/socket/realtime.gateway';
import { NotificationEmitterService } from '../notifications/notification-emitter.service';
import { DashboardService } from '../dashboard/dashboard.service';
import { BatchApproveDto, DeclineMechanicDto } from './dto/approval.dto';

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeSequenceService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationEmitterService,
    private readonly dashboard: DashboardService,
  ) {}

  async list(search?: string): Promise<{ data: Array<Record<string, unknown>> }> {
    const pending = await this.prisma.db.user.findMany({
      where: {
        role: 'MECHANIC',
        status: 'PENDING_APPROVAL',
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'asc' },
    });
    return {
      data: pending.map((user) => ({
        id: user.id,
        code: user.code,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
        createdAt: user.createdAt,
      })),
    };
  }

  async count(): Promise<{ data: { count: number } }> {
    const count = await this.prisma.db.user.count({
      where: { role: 'MECHANIC', status: 'PENDING_APPROVAL' },
    });
    return { data: { count } };
  }

  async approve(userId: string, actorId: string): Promise<{ id: string; status: string }> {
    const user = await this.prisma.db.user.findFirst({
      where: { id: userId, role: 'MECHANIC', status: 'PENDING_APPROVAL' },
    });
    if (!user)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Pending mechanic not found' });

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          status: 'ACTIVE',
          approvedById: actorId,
          approvedAt: new Date(),
          rejectionReason: null,
        },
      });
      const existingMechanic = await tx.mechanic.findUnique({ where: { userId: user.id } });
      if (!existingMechanic) {
        await tx.mechanic.create({
          data: {
            code: (await this.codes.next(tx, 'MCH')).code,
            userId: user.id,
          },
        });
      }
      await this.audit.log(tx, {
        actorId,
        action: 'mechanic.approved',
        entity: 'User',
        entityId: user.id,
      });
      await this.outbox.add(tx, {
        type: 'mail.approval_result',
        aggregateType: 'User',
        aggregateId: user.id,
        payload: {
          to: user.email,
          subject: 'Your mechanic account was approved',
          text: 'Your Garage Pro mechanic account is now active.',
        },
      });
    });
    // Emit realtime event to admins
    this.realtime.emit(
      'approval.approved',
      { userId: user.id, code: user.code, fullName: user.fullName },
      ['role:ADMIN'],
    );
    // Create in-app notification for the approved mechanic
    await this.notifications.create(
      user.id,
      'approval.approved',
      'Account approved',
      'Your mechanic account has been approved. You can now log in.',
      { userId: user.id, code: user.code },
    );
    // Invalidate admin dashboard cache
    await this.dashboard.invalidateAll();
    return { id: user.id, status: 'ACTIVE' };
  }

  async decline(
    userId: string,
    dto: DeclineMechanicDto,
    actorId: string,
  ): Promise<{ id: string; status: string }> {
    const user = await this.prisma.db.user.findFirst({
      where: { id: userId, role: 'MECHANIC', status: 'PENDING_APPROVAL' },
    });
    if (!user)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Pending mechanic not found' });

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          status: 'REJECTED',
          approvedById: actorId,
          approvedAt: new Date(),
          rejectionReason: dto.reason ?? null,
        },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'mechanic.declined',
        entity: 'User',
        entityId: user.id,
        meta: { reason: dto.reason ?? null },
      });
      await this.outbox.add(tx, {
        type: 'mail.approval_result',
        aggregateType: 'User',
        aggregateId: user.id,
        payload: {
          to: user.email,
          subject: 'Your mechanic account was declined',
          text: dto.reason
            ? `Reason: ${dto.reason}`
            : 'Your Garage Pro mechanic signup was declined.',
        },
      });
    });
    // Emit realtime event to admins
    this.realtime.emit(
      'approval.declined',
      { userId: user.id, code: user.code, fullName: user.fullName, reason: dto.reason ?? null },
      ['role:ADMIN'],
    );
    // Create in-app notification for the declined mechanic
    await this.notifications.create(
      user.id,
      'approval.declined',
      'Account declined',
      'Your mechanic account application was declined.',
      { userId: user.id, code: user.code, reason: dto.reason ?? null },
    );
    // Invalidate admin dashboard cache
    await this.dashboard.invalidateAll();
    return { id: user.id, status: 'REJECTED' };
  }

  async batchApprove(
    dto: BatchApproveDto,
    actorId: string,
  ): Promise<{ data: { approved: number } }> {
    let userIds = dto.userIds ?? [];
    if (dto.all) {
      const pending = await this.prisma.db.user.findMany({
        where: { role: 'MECHANIC', status: 'PENDING_APPROVAL' },
        select: { id: true },
      });
      userIds = pending.map((user) => user.id);
    }
    for (const userId of userIds) {
      await this.approve(userId, actorId);
    }
    return { data: { approved: userIds.length } };
  }
}
