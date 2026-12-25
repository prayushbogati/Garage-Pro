import { Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';

interface RequestUser {
  id: string;
  role: Role;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async admin() {
    const key = 'dashboard:admin';
    const cached = await this.redis.client.get(key);
    if (cached) return { data: JSON.parse(cached) };
    const [
      customerCount,
      vehicleCount,
      mechanicCount,
      ongoingServices,
      pendingApprovals,
      recentCustomers,
      recentVehicles,
      mechanics,
    ] = await Promise.all([
      this.prisma.db.customer.count(),
      this.prisma.db.vehicle.count(),
      this.prisma.db.mechanic.count({
        where: { user: { status: 'ACTIVE', deletedAt: null } },
      }),
      this.prisma.db.serviceRequest.count({
        where: { status: { in: ['PENDING', 'APPROVED', 'IN_PROGRESS'] } },
      }),
      this.prisma.db.user.findMany({
        where: { role: 'MECHANIC', status: 'PENDING_APPROVAL' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, code: true, fullName: true, email: true, createdAt: true },
      }),
      this.prisma.db.customer.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, code: true, name: true, phone: true, createdAt: true },
      }),
      this.prisma.db.vehicle.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { customer: true },
      }),
      this.prisma.db.mechanic.findMany({
        where: { user: { status: 'ACTIVE', deletedAt: null } },
        include: { user: true, tasks: { where: { status: { in: ['APPROVED', 'IN_PROGRESS'] } } } },
      }),
    ]);
    const data = {
      counts: {
        registeredCustomers: customerCount,
        registeredVehicles: vehicleCount,
        mechanics: mechanicCount,
        ongoingServices,
      },
      pendingApprovals,
      recentCustomers,
      recentVehicles: recentVehicles.map((vehicle) => ({
        id: vehicle.id,
        code: vehicle.code,
        name: vehicle.name,
        plateNumber: vehicle.plateNumber,
        customer: {
          id: vehicle.customer.id,
          code: vehicle.customer.code,
          name: vehicle.customer.name,
        },
      })),
      mechanics: mechanics.map((mechanic) => {
        const currentJobs = mechanic.tasks.length;
        return {
          id: mechanic.id,
          code: mechanic.code,
          name: mechanic.user.fullName,
          bay: mechanic.bay,
          currentJobs,
          maxConcurrentJobs: mechanic.maxConcurrentJobs,
          isOnDuty: mechanic.isOnDuty,
          status: !mechanic.isOnDuty
            ? 'OFF_DUTY'
            : currentJobs >= mechanic.maxConcurrentJobs
              ? 'BUSY'
              : 'AVAILABLE',
        };
      }),
    };
    await this.redis.client.set(key, JSON.stringify(data), 'EX', 30);
    return { data };
  }

  async customer(user: RequestUser) {
    const key = `dashboard:customer:${user.id}`;
    const cached = await this.redis.client.get(key);
    if (cached) return { data: JSON.parse(cached) };
    const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    const [requests, counts] = await Promise.all([
      this.prisma.db.serviceRequest.findMany({
        where: { customerId: customer.id },
        orderBy: { requestedAt: 'desc' },
        take: 5,
        include: { vehicle: true, mechanic: { include: { user: true } } },
      }),
      this.prisma.db.serviceRequest.groupBy({
        by: ['status'],
        where: { customerId: customer.id },
        _count: { _all: true },
      }),
    ]);
    const shortcuts = Object.fromEntries(counts.map((count) => [count.status, count._count._all]));
    const data = {
      recentRequests: requests,
      shortcuts: {
        pending: Number(shortcuts.PENDING ?? 0),
        approved: Number(shortcuts.APPROVED ?? 0),
        inProgress: Number(shortcuts.IN_PROGRESS ?? 0),
        completed: Number(shortcuts.COMPLETED ?? 0),
        cancelled: Number(shortcuts.CANCELLED ?? 0),
      },
    };
    await this.redis.client.set(key, JSON.stringify(data), 'EX', 30);
    return { data };
  }

  async mechanic(user: RequestUser) {
    const key = `dashboard:mechanic:${user.id}`;
    const cached = await this.redis.client.get(key);
    if (cached) return { data: JSON.parse(cached) };
    const mechanic = await this.prisma.db.mechanic.findUnique({ where: { userId: user.id } });
    if (!mechanic)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Mechanic not found' });
    const counts = await this.prisma.db.serviceRequest.groupBy({
      by: ['status'],
      where: { mechanicId: mechanic.id },
      _count: { _all: true },
    });
    const values = Object.fromEntries(counts.map((count) => [count.status, count._count._all]));
    const data = {
      tasks: {
        pending: Number(values.APPROVED ?? 0),
        inProgress: Number(values.IN_PROGRESS ?? 0),
        completed: Number(values.COMPLETED ?? 0),
        cancelled: Number(values.CANCELLED ?? 0),
      },
    };
    await this.redis.client.set(key, JSON.stringify(data), 'EX', 30);
    return { data };
  }

  async invalidateAll(): Promise<void> {
    await this.redis.client.del('dashboard:admin');
  }

  async invalidateUser(role: 'CUSTOMER' | 'MECHANIC', userId: string): Promise<void> {
    await this.redis.client.del(`dashboard:${role.toLowerCase()}:${userId}`);
  }
}
