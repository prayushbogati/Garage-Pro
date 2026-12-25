import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { createHash } from 'node:crypto';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { AuditService } from '../../infra/audit/audit.service';
import { OutboxService } from '../../infra/outbox/outbox.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { InventoryService } from '../catalog/inventory.service';
import {
  AddServiceRequestItemDto,
  CancelServiceRequestDto,
  CreateServiceRequestDto,
  ServiceRequestListDto,
  UpdateServiceRequestStatusDto,
} from './dto/service-request.dto';
import { canTransition } from './service-request-state';
import { RealtimeGateway } from '../../infra/socket/realtime.gateway';
import { NotificationEmitterService } from '../notifications/notification-emitter.service';
import { DashboardService } from '../dashboard/dashboard.service';

interface RequestUser {
  id: string;
  role: Role;
}

interface RequestMap {
  id: string;
  code: string;
  status: 'PENDING' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  mechanicId: string | null;
  title: string;
  issueDescription: string | null;
  requestedAt: Date;
  approvedAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  mechanicNotes: string | null;
  customer: { id: string; code: string; name: string } | null;
  vehicle: { id: string; code: string; name: string; plateNumber: string } | null;
  mechanic: { id: string; code: string; user: { fullName: string } } | null;
  items: Array<{
    id: string;
    catalogItemId: string | null;
    description: string;
    quantity: number;
    unitPrice: Prisma.Decimal;
  }>;
  invoice: {
    id: string;
    code: string;
    status: 'DRAFT' | 'ISSUED' | 'PAID' | 'DISPUTED' | 'VOID';
  } | null;
}

@Injectable()
export class ServiceRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeSequenceService,
    private readonly inventory: InventoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly redis: RedisService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationEmitterService,
    private readonly dashboard: DashboardService,
  ) {}

  async create(dto: CreateServiceRequestDto, user: RequestUser, idempotencyKey?: string) {
    if (!dto.catalogItemId && !dto.category) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'catalogItemId or category is required',
        details: [
          { field: 'catalogItemId', code: 'REQUIRED', message: 'Choose a service or category' },
        ],
      });
    }
    const bodyHash = createHash('sha256').update(JSON.stringify(dto)).digest('hex');
    if (idempotencyKey) {
      const existing = await this.redis.client.get(`idempotency:service-request:${idempotencyKey}`);
      if (existing) {
        const parsed = JSON.parse(existing) as { hash: string; id: string };
        if (parsed.hash !== bodyHash) {
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED',
            message: 'Idempotency key was used with a different body',
          });
        }
        const original = await this.prisma.db.serviceRequest.findUnique({
          where: { id: parsed.id },
          include: this.requestIncludes,
        });
        if (original) return { data: await this.map(original, user) };
      }
    }

    const customer = await this.prisma.db.customer.findFirst({
      where: { userId: user.id },
    });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    const vehicle = await this.prisma.db.vehicle.findUnique({ where: { id: dto.vehicleId } });
    if (!vehicle || vehicle.customerId !== customer.id) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vehicle not found' });
    }

    const catalogItem = dto.catalogItemId
      ? await this.prisma.db.catalogItem.findUnique({ where: { id: dto.catalogItemId } })
      : null;
    if (dto.catalogItemId && (!catalogItem || !catalogItem.isActive)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const { code } = await this.codes.next(tx, 'SRQ');
      const request = await tx.serviceRequest.create({
        data: {
          code,
          customerId: customer.id,
          vehicleId: vehicle.id,
          status: 'PENDING',
          title: catalogItem?.name ?? dto.category ?? 'Other',
          issueDescription: dto.description?.trim() || null,
          createdById: user.id,
          items: catalogItem
            ? {
                create: {
                  catalogItemId: catalogItem.id,
                  description: catalogItem.name,
                  quantity: 1,
                  unitPrice: catalogItem.price,
                },
              }
            : undefined,
        },
        include: this.requestIncludes,
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.created',
        entity: 'ServiceRequest',
        entityId: request.id,
      });
      await this.outbox.add(tx, {
        type: 'service_request.created',
        aggregateType: 'ServiceRequest',
        aggregateId: request.id,
        payload: { serviceRequestId: request.id, customerId: customer.id },
      });
      return request;
    });

    if (idempotencyKey) {
      await this.redis.client.set(
        `idempotency:service-request:${idempotencyKey}`,
        JSON.stringify({ hash: bodyHash, id: created.id }),
        'EX',
        86400,
      );
    }
    await this.dashboard.invalidateAll();
    this.realtime.emit('service_request.created', { serviceRequestId: created.id }, ['role:ADMIN']);
    await this.notifications.create(
      user.id,
      'service_request.created',
      'Service request created',
      `Your request ${created.code} was created.`,
      { serviceRequestId: created.id },
    );
    return { data: await this.map(created, user) };
  }

  async list(query: ServiceRequestListDto, user: RequestUser) {
    const allowedSort = new Set(['code', 'title', 'status', 'requestedAt', 'completedAt']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const where: Prisma.ServiceRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
              { issueDescription: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
      where.customerId = customer.id;
    }
    const [total, requests] = await Promise.all([
      this.prisma.db.serviceRequest.count({ where }),
      this.prisma.db.serviceRequest.findMany({
        where,
        include: this.requestIncludes,
        orderBy: { [query.sort ?? 'requestedAt']: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: requests.map((request) => this.mapSync(request, user)),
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

  async mechanicTasks(query: ServiceRequestListDto, user: RequestUser) {
    const mechanic = await this.prisma.db.mechanic.findUnique({ where: { userId: user.id } });
    if (!mechanic)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const where: Prisma.ServiceRequestWhereInput = {
      mechanicId: mechanic.id,
      ...(query.status ? { status: query.status } : {}),
    };
    const [total, requests] = await Promise.all([
      this.prisma.db.serviceRequest.count({ where }),
      this.prisma.db.serviceRequest.findMany({
        where,
        include: this.requestIncludes,
        orderBy: { requestedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: requests.map((request) => this.mapSync(request, user)),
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

  async get(id: string, user: RequestUser) {
    const request = await this.findOwned(id, user);
    return { data: await this.map(request, user) };
  }

  async approve(id: string, user: RequestUser) {
    return this.transitionAdmin(id, 'APPROVED', user);
  }

  async assign(id: string, mechanicId: string, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "ServiceRequest" WHERE "id" = ${id} FOR UPDATE`,
      );
      const request = await tx.serviceRequest.findUnique({
        where: { id },
        include: this.requestIncludes,
      });
      if (!request)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
      if (request.status !== 'APPROVED' && request.status !== 'IN_PROGRESS') {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Mechanic can only be assigned in APPROVED or IN_PROGRESS',
        });
      }
      const mechanic = await tx.mechanic.findUnique({
        where: { id: mechanicId },
        include: { user: true, tasks: { where: { status: { in: ['APPROVED', 'IN_PROGRESS'] } } } },
      });
      if (!mechanic || mechanic.user.status !== 'ACTIVE' || mechanic.user.deletedAt) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
      }
      if (!mechanic.isOnDuty) {
        throw new ConflictException({
          code: 'MECHANIC_AT_CAPACITY',
          message: 'Mechanic is off duty',
        });
      }
      if (mechanic.tasks.length >= mechanic.maxConcurrentJobs) {
        throw new ConflictException({
          code: 'MECHANIC_AT_CAPACITY',
          message: 'Mechanic is at capacity',
        });
      }
      const updated = await tx.serviceRequest.update({
        where: { id },
        data: { mechanicId },
        include: this.requestIncludes,
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.assigned',
        entity: 'ServiceRequest',
        entityId: id,
        meta: { mechanicId },
      });
      await this.outbox.add(tx, {
        type: 'service_request.assigned',
        aggregateType: 'ServiceRequest',
        aggregateId: id,
        payload: { serviceRequestId: id, mechanicId },
      });
      return updated;
    });
    await this.dashboard.invalidateAll();
    this.realtime.emit(
      'service_request.assigned',
      { serviceRequestId: result.id, mechanicId: result.mechanicId },
      [`user:${user.id}`, `role:ADMIN`],
    );
    if (result.mechanic?.userId) {
      await this.notifications.create(
        result.mechanic.userId,
        'service_request.assigned',
        'New assigned task',
        `Service request ${result.code} was assigned to you.`,
        { serviceRequestId: result.id },
      );
    }
    return { data: await this.map(result, user) };
  }

  async updateAdminStatus(id: string, dto: UpdateServiceRequestStatusDto, user: RequestUser) {
    if (dto.status === 'CANCELLED') return this.cancelAdmin(id, dto, user);
    return this.transitionAdmin(id, dto.status, user, dto.mechanicNotes);
  }

  async updateMechanicStatus(id: string, dto: UpdateServiceRequestStatusDto, user: RequestUser) {
    const mechanic = await this.prisma.db.mechanic.findUnique({ where: { userId: user.id } });
    if (!mechanic)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
    const request = await this.prisma.db.serviceRequest.findUnique({
      where: { id },
      include: this.requestIncludes,
    });
    if (!request || request.mechanicId !== mechanic.id) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
    }
    if (request.status === 'COMPLETED' && dto.status === 'COMPLETED') {
      return { data: await this.map(request, user) };
    }
    if (!canTransition('MECHANIC', request.status, dto.status)) {
      throw new ConflictException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot transition ${request.status} to ${dto.status}`,
      });
    }
    if (dto.status === 'COMPLETED') return this.complete(id, user);
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.serviceRequest.update({
        where: { id },
        data: {
          status: 'IN_PROGRESS',
          startedAt: new Date(),
          mechanicNotes: dto.mechanicNotes?.trim() || request.mechanicNotes,
        },
        include: this.requestIncludes,
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.status_changed',
        entity: 'ServiceRequest',
        entityId: id,
        meta: { from: request.status, to: 'IN_PROGRESS' },
      });
      await this.outbox.add(tx, {
        type: 'service_request.status_changed',
        aggregateType: 'ServiceRequest',
        aggregateId: id,
        payload: { serviceRequestId: id, status: 'IN_PROGRESS' },
      });
      return result;
    });
    await this.dashboard.invalidateAll();
    this.realtime.emit(
      'service_request.status_changed',
      { serviceRequestId: updated.id, status: updated.status },
      [`user:${updated.customerId}`, `user:${user.id}`, 'role:ADMIN'],
    );
    await this.dashboard.invalidateUser('CUSTOMER', updated.customerId);
    await this.dashboard.invalidateUser('MECHANIC', user.id);
    return { data: await this.map(updated, user) };
  }

  async cancelCustomer(id: string, dto: CancelServiceRequestDto, user: RequestUser) {
    const request = await this.findOwned(id, user);
    if (!canTransition('CUSTOMER', request.status, 'CANCELLED')) {
      throw new ConflictException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot cancel ${request.status}`,
      });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.serviceRequest.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: dto.cancelReason?.trim() || null,
        },
        include: this.requestIncludes,
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.cancelled',
        entity: 'ServiceRequest',
        entityId: id,
      });
      await this.outbox.add(tx, {
        type: 'service_request.status_changed',
        aggregateType: 'ServiceRequest',
        aggregateId: id,
        payload: { serviceRequestId: id, status: 'CANCELLED' },
      });
      return result;
    });
    return { data: await this.map(updated, user) };
  }

  async cancelAdmin(id: string, dto: CancelServiceRequestDto, user: RequestUser) {
    const cancelReason = dto.cancelReason?.trim();
    if (!cancelReason) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'cancelReason is required',
        details: [
          { field: 'cancelReason', code: 'REQUIRED', message: 'Cancellation reason is required' },
        ],
      });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "ServiceRequest" WHERE "id" = ${id} FOR UPDATE`,
      );
      const request = await tx.serviceRequest.findUnique({
        where: { id },
        include: this.requestIncludes,
      });
      if (!request)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
      if (!canTransition('ADMIN', request.status, 'CANCELLED')) {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: `Cannot cancel ${request.status}`,
        });
      }
      await this.reverseUsedParts(tx, id, user.id);
      const result = await tx.serviceRequest.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason,
        },
        include: this.requestIncludes,
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.cancelled',
        entity: 'ServiceRequest',
        entityId: id,
        meta: { cancelReason },
      });
      await this.outbox.add(tx, {
        type: 'service_request.status_changed',
        aggregateType: 'ServiceRequest',
        aggregateId: id,
        payload: { serviceRequestId: id, status: 'CANCELLED' },
      });
      return result;
    });
    return { data: await this.map(updated, user) };
  }

  async addItem(id: string, dto: AddServiceRequestItemDto, user: RequestUser) {
    const request = await this.findOwned(id, user);
    if (request.status !== 'IN_PROGRESS') {
      throw new ConflictException({
        code: 'INVALID_STATE_TRANSITION',
        message: 'Items can only be changed while IN_PROGRESS',
      });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      let catalogItem: {
        id: string;
        name: string;
        price: Prisma.Decimal;
        type: 'PRODUCT' | 'SERVICE';
        isActive: boolean;
      } | null = null;
      if (dto.catalogItemId) {
        catalogItem = await tx.catalogItem.findUnique({ where: { id: dto.catalogItemId } });
        if (!catalogItem || !catalogItem.isActive)
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
        if (user.role === 'MECHANIC' && catalogItem.type !== 'PRODUCT') {
          throw new ConflictException({
            code: 'FORBIDDEN',
            message: 'Mechanics can only add product parts',
          });
        }
      } else if (!dto.description?.trim()) {
        throw new BadRequestException({
          code: 'VALIDATION_FAILED',
          message: 'description is required',
          details: [{ field: 'description', code: 'REQUIRED', message: 'Description is required' }],
        });
      }
      const item = await tx.serviceRequestItem.create({
        data: {
          serviceRequestId: id,
          catalogItemId: catalogItem?.id ?? null,
          description: catalogItem?.name ?? dto.description!.trim(),
          quantity: dto.quantity,
          unitPrice: catalogItem?.price ?? new Prisma.Decimal('0'),
        },
      });
      if (catalogItem?.type === 'PRODUCT') {
        await this.inventory.applyMovement(tx, {
          catalogItemId: catalogItem.id,
          type: 'USAGE_OUT',
          quantityDelta: -dto.quantity,
          createdById: user.id,
          serviceRequestItemId: item.id,
          idempotencyKey: `usage:${item.id}`,
        });
      }
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.item_added',
        entity: 'ServiceRequest',
        entityId: id,
        meta: { itemId: item.id, catalogItemId: catalogItem?.id ?? null, quantity: dto.quantity },
      });
      return tx.serviceRequest.findUnique({ where: { id }, include: this.requestIncludes });
    });
    if (!updated)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
    return { data: await this.map(updated, user) };
  }

  async removeItem(id: string, itemId: string, user: RequestUser) {
    const request = await this.findOwned(id, user);
    if (request.status !== 'IN_PROGRESS') {
      throw new ConflictException({
        code: 'INVALID_STATE_TRANSITION',
        message: 'Items can only be changed while IN_PROGRESS',
      });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const item = await tx.serviceRequestItem.findFirst({
        where: { id: itemId, serviceRequestId: id },
        include: { catalogItem: true, movements: true },
      });
      if (!item)
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Service request item not found',
        });
      const usage = item.movements.find((movement) => movement.type === 'USAGE_OUT');
      if (usage && item.catalogItem?.type === 'PRODUCT') {
        await this.inventory.applyMovement(tx, {
          catalogItemId: item.catalogItemId!,
          type: 'USAGE_REVERSAL',
          quantityDelta: Math.abs(usage.quantityDelta),
          createdById: user.id,
          serviceRequestItemId: item.id,
          idempotencyKey: `usage-reversal:${item.id}`,
        });
      }
      await tx.serviceRequestItem.delete({ where: { id: itemId } });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.item_removed',
        entity: 'ServiceRequest',
        entityId: id,
        meta: { itemId },
      });
      return tx.serviceRequest.findUnique({ where: { id }, include: this.requestIncludes });
    });
    if (!updated)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
    return { data: await this.map(updated, user) };
  }

  private async transitionAdmin(
    id: string,
    to: 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED',
    user: RequestUser,
    mechanicNotes?: string,
  ) {
    if (to === 'COMPLETED') return this.complete(id, user);
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "ServiceRequest" WHERE "id" = ${id} FOR UPDATE`,
      );
      const request = await tx.serviceRequest.findUnique({
        where: { id },
        include: this.requestIncludes,
      });
      if (!request)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
      if (!canTransition('ADMIN', request.status, to)) {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: `Cannot transition ${request.status} to ${to}`,
        });
      }
      if (to === 'IN_PROGRESS' && !request.mechanicId) {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Mechanic must be assigned before starting',
        });
      }
      const result = await tx.serviceRequest.update({
        where: { id },
        data: {
          status: to,
          ...(to === 'APPROVED' ? { approvedAt: new Date() } : {}),
          ...(to === 'IN_PROGRESS'
            ? {
                startedAt: new Date(),
                mechanicNotes: mechanicNotes?.trim() || request.mechanicNotes,
              }
            : {}),
        },
        include: this.requestIncludes,
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.status_changed',
        entity: 'ServiceRequest',
        entityId: id,
        meta: { from: request.status, to },
      });
      await this.outbox.add(tx, {
        type: 'service_request.status_changed',
        aggregateType: 'ServiceRequest',
        aggregateId: id,
        payload: { serviceRequestId: id, status: to },
      });
      return result;
    });
    await this.dashboard.invalidateAll();
    this.realtime.emit(
      'service_request.status_changed',
      { serviceRequestId: result.id, status: result.status },
      [`user:${result.customerId}`, 'role:ADMIN'],
    );
    return { data: await this.map(result, user) };
  }

  private async complete(id: string, user: RequestUser) {
    const completed = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "ServiceRequest" WHERE "id" = ${id} FOR UPDATE`,
      );
      const request = await tx.serviceRequest.findUnique({
        where: { id },
        include: {
          ...this.requestIncludes,
          items: { include: { catalogItem: true } },
          invoice: true,
        },
      });
      if (!request)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
      if (request.status === 'COMPLETED') {
        if (request.invoice) return request;
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Completed request is missing its draft invoice',
        });
      }
      const role: Role = user.role;
      if (!canTransition(role, request.status, 'COMPLETED')) {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: `Cannot transition ${request.status} to COMPLETED`,
        });
      }
      if (role === 'MECHANIC' && request.mechanicId) {
        const mechanic = await tx.mechanic.findUnique({
          where: { id: request.mechanicId },
          include: { user: true },
        });
        if (!mechanic || mechanic.userId !== user.id) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
        }
      }

      let subtotal = new Prisma.Decimal('0');
      const invoiceLines = request.items.map((item, index) => {
        const lineTotal = item.unitPrice.mul(item.quantity);
        subtotal = subtotal.add(lineTotal);
        const kind =
          item.catalogItem?.type === 'PRODUCT'
            ? 'PART'
            : item.catalogItem?.type === 'SERVICE'
              ? 'SERVICE'
              : 'OTHER';
        return {
          serviceRequestItemId: item.id,
          kind: kind as 'PART' | 'SERVICE' | 'OTHER',
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal,
          sortOrder: index,
        };
      });

      const { code } = await this.codes.next(tx, 'INV');
      await tx.serviceRequest.update({
        where: { id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      await tx.invoice.create({
        data: {
          code,
          serviceRequestId: id,
          customerId: request.customerId,
          status: 'DRAFT',
          subtotal,
          discount: new Prisma.Decimal('0'),
          tax: new Prisma.Decimal('0'),
          total: subtotal,
          items: { create: invoiceLines },
        },
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'service_request.completed',
        entity: 'ServiceRequest',
        entityId: id,
      });
      await this.outbox.add(tx, {
        type: 'service_request.completed',
        aggregateType: 'ServiceRequest',
        aggregateId: id,
        payload: { serviceRequestId: id, customerId: request.customerId },
      });
      return tx.serviceRequest.findUnique({
        where: { id },
        include: { ...this.requestIncludes, invoice: true },
      });
    });
    if (!completed)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
    await this.dashboard.invalidateAll();
    this.realtime.emit(
      'service_request.status_changed',
      { serviceRequestId: completed.id, status: 'COMPLETED' },
      [`user:${completed.customerId}`, `user:${user.id}`, 'role:ADMIN'],
    );
    await this.dashboard.invalidateUser('MECHANIC', user.id);
    return { data: await this.map(completed, user) };
  }

  private async reverseUsedParts(
    tx: Prisma.TransactionClient,
    serviceRequestId: string,
    actorId: string,
  ) {
    const items = await tx.serviceRequestItem.findMany({
      where: { serviceRequestId },
      include: { catalogItem: true, movements: true },
    });
    for (const item of items) {
      if (item.catalogItem?.type !== 'PRODUCT') continue;
      const netUsage = item.movements.reduce(
        (sum, movement) =>
          movement.type === 'USAGE_OUT'
            ? sum + movement.quantityDelta
            : movement.type === 'USAGE_REVERSAL'
              ? sum - movement.quantityDelta
              : sum,
        0,
      );
      if (netUsage < 0) {
        await this.inventory.applyMovement(tx, {
          catalogItemId: item.catalogItemId!,
          type: 'USAGE_REVERSAL',
          quantityDelta: Math.abs(netUsage),
          createdById: actorId,
          serviceRequestItemId: item.id,
          idempotencyKey: `usage-reversal-cancel:${item.id}`,
        });
      }
    }
  }

  private async findOwned(id: string, user: RequestUser) {
    const request = await this.prisma.db.serviceRequest.findUnique({
      where: { id },
      include: this.requestIncludes,
    });
    if (!request)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer || request.customerId !== customer.id) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
      }
    }
    if (user.role === 'MECHANIC') {
      const mechanic = await this.prisma.db.mechanic.findUnique({ where: { userId: user.id } });
      if (!mechanic || request.mechanicId !== mechanic.id) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Service request not found' });
      }
    }
    return request;
  }

  private readonly requestIncludes = {
    customer: true,
    vehicle: true,
    mechanic: { include: { user: true } },
    items: { include: { catalogItem: true }, orderBy: { id: 'asc' as const } },
    invoice: true,
  };

  private async map(request: RequestMap, user: RequestUser) {
    return this.mapSync(request, user);
  }

  private mapSync(request: RequestMap, user: RequestUser) {
    let displayStatus: string = request.status;
    if (user.role === 'ADMIN' && request.status === 'APPROVED' && !request.mechanicId)
      displayStatus = 'Unassigned';
    if (user.role === 'MECHANIC' && request.status === 'APPROVED') displayStatus = 'Pending';
    return {
      id: request.id,
      code: request.code,
      status: request.status,
      displayStatus,
      title: request.title,
      issueDescription: request.issueDescription,
      requestedAt: request.requestedAt,
      approvedAt: request.approvedAt,
      startedAt: request.startedAt,
      completedAt: request.completedAt,
      cancelledAt: request.cancelledAt,
      cancelReason: request.cancelReason,
      mechanicNotes: request.mechanicNotes,
      customer: request.customer
        ? { id: request.customer.id, code: request.customer.code, name: request.customer.name }
        : null,
      vehicle: request.vehicle
        ? {
            id: request.vehicle.id,
            code: request.vehicle.code,
            name: request.vehicle.name,
            plateNumber: request.vehicle.plateNumber,
          }
        : null,
      mechanic: request.mechanic
        ? {
            id: request.mechanic.id,
            code: request.mechanic.code,
            name: request.mechanic.user.fullName,
          }
        : null,
      items: request.items.map((item) => ({
        id: item.id,
        catalogItemId: item.catalogItemId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toFixed(2),
      })),
      invoice: request.invoice
        ? { id: request.invoice.id, code: request.invoice.code, status: request.invoice.status }
        : null,
    };
  }
}
