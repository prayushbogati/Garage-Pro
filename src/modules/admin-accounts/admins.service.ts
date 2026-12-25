import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { AuditService } from '../../infra/audit/audit.service';
import { OutboxService } from '../../infra/outbox/outbox.service';
import { CreateAdminDto, UpdateAccountStatusDto } from './dto/admin.dto';

@Injectable()
export class AdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly codes: CodeSequenceService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async create(dto: CreateAdminDto, actorId: string): Promise<{ id: string; code: string }> {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim();
    const existingEmail = await this.prisma.db.user.findFirst({ where: { email } });
    if (existingEmail)
      throw new ConflictException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email already exists',
      });
    if (phone) {
      const existingPhone = await this.prisma.db.user.findFirst({ where: { phone } });
      if (existingPhone)
        throw new ConflictException({
          code: 'PHONE_ALREADY_EXISTS',
          message: 'Phone already exists',
        });
    }

    return this.prisma.$transaction(async (tx) => {
      const { code } = await this.codes.next(tx, 'USR');
      const user = await tx.user.create({
        data: {
          code,
          role: 'ADMIN',
          status: 'ACTIVE',
          fullName: dto.fullName.trim(),
          email,
          phone,
          profileComplete: true,
        },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'admin.created',
        entity: 'User',
        entityId: user.id,
        meta: { role: 'ADMIN' },
      });
      const token = randomUUID();
      await this.redis.client.set(`invite:${token}`, user.id, 'EX', 604800);
      await this.outbox.add(tx, {
        type: 'admin.invite',
        aggregateType: 'User',
        aggregateId: user.id,
        payload: {
          to: email,
          subject: 'Set your Garage Pro admin password',
          text: `Set your password using invite token: ${token}`,
        },
      });
      return { id: user.id, code: user.code };
    });
  }

  async list(): Promise<{ data: Array<Record<string, unknown>> }> {
    const users = await this.prisma.db.user.findMany({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    });
    return {
      data: users.map((user) => ({
        id: user.id,
        code: user.code,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        status: user.status,
      })),
    };
  }

  async updateStatus(
    id: string,
    dto: UpdateAccountStatusDto,
    actorId: string,
  ): Promise<{ id: string; status: string }> {
    if (dto.status !== 'ACTIVE' && dto.status !== 'SUSPENDED') {
      throw new ConflictException({ code: 'CONFLICT', message: 'Invalid status' });
    }
    const user = await this.prisma.db.user.findFirst({ where: { id, role: 'ADMIN' } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Admin not found' });

    if (dto.status === 'SUSPENDED') {
      if (user.status === 'ACTIVE') {
        const activeAdmins = await this.prisma.user.count({
          where: { role: 'ADMIN', status: 'ACTIVE', deletedAt: null },
        });
        if (activeAdmins <= 1)
          throw new ConflictException({
            code: 'LAST_ADMIN',
            message: 'The last active admin cannot be suspended',
          });
      }
      if (user.status !== 'ACTIVE') return { id: user.id, status: user.status };
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { status: dto.status },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'admin.status_changed',
        entity: 'User',
        entityId: user.id,
        meta: { status: dto.status },
      });
      if (dto.status === 'SUSPENDED') {
        await tx.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return { id: updated.id, status: updated.status };
    });
  }

  async delete(id: string, actorId: string): Promise<{ deleted: boolean }> {
    const user = await this.prisma.db.user.findFirst({ where: { id, role: 'ADMIN' } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Admin not found' });
    if (user.status === 'ACTIVE') {
      const activeAdmins = await this.prisma.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE', deletedAt: null },
      });
      if (activeAdmins <= 1)
        throw new ConflictException({
          code: 'LAST_ADMIN',
          message: 'The last active admin cannot be deleted',
        });
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { deletedAt: new Date(), status: 'SUSPENDED' },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.oAuthAccount.deleteMany({ where: { userId: user.id } });
      await this.audit.log(tx, {
        actorId,
        action: 'admin.deleted',
        entity: 'User',
        entityId: user.id,
      });
    });
    return { deleted: true };
  }
}
