import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { AuditService } from '../../infra/audit/audit.service';
import { OutboxService } from '../../infra/outbox/outbox.service';
import { normalizeNepalPhone } from '../../common/utils/phone';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CreateMechanicDto, UpdateMechanicDto } from './dto/mechanic.dto';

@Injectable()
export class MechanicsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly codes: CodeSequenceService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async list(query: PaginationDto & { status?: 'active' | 'suspended' | 'all' }) {
    const allowedSort = new Set(['fullName', 'email', 'code', 'createdAt']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const sort = query.sort ?? 'createdAt';
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = {
      role: 'MECHANIC',
      ...(query.status === 'active' ? { status: 'ACTIVE' } : {}),
      ...(query.status === 'suspended' ? { status: 'SUSPENDED' } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, users] = await Promise.all([
      this.prisma.db.user.count({ where }),
      this.prisma.db.user.findMany({
        where,
        include: { mechanic: true },
        orderBy:
          sort === 'fullName'
            ? { fullName: query.order ?? 'desc' }
            : { [sort]: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: users.map((user) => ({
        id: user.mechanic?.id ?? user.id,
        code: user.mechanic?.code ?? user.code,
        userId: user.id,
        name: user.fullName,
        phone: user.phone,
        email: user.email,
        specialization: user.mechanic?.specialization ?? null,
        bay: user.mechanic?.bay ?? null,
        maxConcurrentJobs: user.mechanic?.maxConcurrentJobs ?? 4,
        isOnDuty: user.mechanic?.isOnDuty ?? false,
        status: user.status,
      })),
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

  async get(id: string) {
    const mechanic = await this.prisma.db.mechanic.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!mechanic)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
    return { data: this.map(mechanic) };
  }

  async create(dto: CreateMechanicDto, actorId: string) {
    const email = dto.email.trim().toLowerCase();
    const phone = normalizeNepalPhone(dto.phone);
    const existingEmail = await this.prisma.db.user.findFirst({ where: { email } });
    if (existingEmail)
      throw new ConflictException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email already exists',
      });
    const existingPhone = await this.prisma.db.user.findFirst({ where: { phone } });
    if (existingPhone)
      throw new ConflictException({
        code: 'PHONE_ALREADY_EXISTS',
        message: 'Phone already exists',
      });

    const created = await this.prisma.$transaction(async (tx) => {
      const { code: userCode } = await this.codes.next(tx, 'USR');
      const user = await tx.user.create({
        data: {
          code: userCode,
          role: 'MECHANIC',
          status: 'ACTIVE',
          fullName: dto.name.trim(),
          email,
          phone,
          profileComplete: true,
        },
      });
      const mechanicCode = (await this.codes.next(tx, 'MCH')).code;
      const mechanic = await tx.mechanic.create({
        data: {
          code: mechanicCode,
          userId: user.id,
          specialization: dto.specialization?.trim() || null,
          bay: dto.bay?.trim() || null,
          maxConcurrentJobs: dto.maxConcurrentJobs ?? 4,
          isOnDuty: dto.isOnDuty ?? true,
        },
        include: { user: true },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'mechanic.created',
        entity: 'Mechanic',
        entityId: mechanic.id,
      });
      const token = randomUUID();
      await this.redis.client.set(`invite:${token}`, user.id, 'EX', 604800);
      await this.outbox.add(tx, {
        type: 'mechanic.invite',
        aggregateType: 'User',
        aggregateId: user.id,
        payload: {
          to: email,
          subject: 'Set your Garage Pro mechanic password',
          text: `Set your password using invite token: ${token}`,
        },
      });
      return mechanic;
    });
    return { data: this.map(created) };
  }

  async update(id: string, dto: UpdateMechanicDto, actorId: string) {
    const mechanic = await this.prisma.db.mechanic.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!mechanic)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
    const email = dto.email ? dto.email.trim().toLowerCase() : mechanic.user.email;
    const phone = dto.phone ? normalizeNepalPhone(dto.phone) : mechanic.user.phone;
    if (email !== mechanic.user.email) {
      const existing = await this.prisma.db.user.findFirst({
        where: { email, NOT: { id: mechanic.userId } },
      });
      if (existing)
        throw new ConflictException({
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'Email already exists',
        });
    }
    if (phone && phone !== mechanic.user.phone) {
      const existing = await this.prisma.db.user.findFirst({
        where: { phone, NOT: { id: mechanic.userId } },
      });
      if (existing)
        throw new ConflictException({
          code: 'PHONE_ALREADY_EXISTS',
          message: 'Phone already exists',
        });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: mechanic.userId },
        data: {
          ...(dto.name !== undefined ? { fullName: dto.name.trim() } : {}),
          ...(dto.email !== undefined ? { email } : {}),
          ...(dto.phone !== undefined ? { phone } : {}),
        },
      });
      const result = await tx.mechanic.update({
        where: { id },
        data: {
          ...(dto.specialization !== undefined
            ? { specialization: dto.specialization.trim() || null }
            : {}),
          ...(dto.bay !== undefined ? { bay: dto.bay.trim() || null } : {}),
          ...(dto.maxConcurrentJobs !== undefined
            ? { maxConcurrentJobs: dto.maxConcurrentJobs }
            : {}),
          ...(dto.isOnDuty !== undefined ? { isOnDuty: dto.isOnDuty } : {}),
        },
        include: { user: true },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'mechanic.updated',
        entity: 'Mechanic',
        entityId: id,
      });
      return result;
    });
    return { data: this.map(updated) };
  }

  async delete(id: string, actorId: string) {
    const mechanic = await this.prisma.db.mechanic.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!mechanic)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: mechanic.userId },
        data: { deletedAt: new Date(), status: 'SUSPENDED' },
      });
      await tx.refreshToken.updateMany({
        where: { userId: mechanic.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'mechanic.deleted',
        entity: 'Mechanic',
        entityId: id,
      });
    });
    return { data: { deleted: true } };
  }

  async availability() {
    const mechanics = await this.prisma.db.mechanic.findMany({
      where: { user: { status: 'ACTIVE', deletedAt: null } },
      include: { user: true, tasks: { where: { status: { in: ['APPROVED', 'IN_PROGRESS'] } } } },
    });
    return {
      data: mechanics.map((mechanic) => {
        const currentJobs = mechanic.tasks.length;
        const status = !mechanic.isOnDuty
          ? 'OFF_DUTY'
          : currentJobs >= mechanic.maxConcurrentJobs
            ? 'BUSY'
            : 'AVAILABLE';
        return {
          id: mechanic.id,
          code: mechanic.code,
          name: mechanic.user.fullName,
          bay: mechanic.bay,
          specialization: mechanic.specialization,
          currentJobs,
          maxConcurrentJobs: mechanic.maxConcurrentJobs,
          isOnDuty: mechanic.isOnDuty,
          status,
        };
      }),
    };
  }

  private map(mechanic: {
    id: string;
    code: string;
    specialization: string | null;
    bay: string | null;
    maxConcurrentJobs: number;
    isOnDuty: boolean;
    user: {
      id: string;
      code: string;
      fullName: string;
      phone: string | null;
      email: string;
      status: string;
    };
  }) {
    return {
      id: mechanic.id,
      code: mechanic.code,
      userId: mechanic.user.id,
      name: mechanic.user.fullName,
      phone: mechanic.user.phone,
      email: mechanic.user.email,
      userStatus: mechanic.user.status,
      specialization: mechanic.specialization,
      bay: mechanic.bay,
      maxConcurrentJobs: mechanic.maxConcurrentJobs,
      isOnDuty: mechanic.isOnDuty,
    };
  }
}
