import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { normalizeNepalPhone } from '../../common/utils/phone';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CreateCustomerDto, UpdateCustomerDto } from './dto/customer.dto';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeSequenceService,
  ) {}

  async list(query: PaginationDto & { status?: 'active' | 'inactive' | 'all' }) {
    const allowedSort = new Set(['name', 'phone', 'code', 'createdAt']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const sort = query.sort ?? 'createdAt';
    const order = query.order ?? 'desc';
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const search = query.search?.trim();
    const where: Prisma.CustomerWhereInput = {
      ...(query.status === 'active' ? { isActive: true } : {}),
      ...(query.status === 'inactive' ? { isActive: false } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, customers] = await Promise.all([
      this.prisma.db.customer.count({ where }),
      this.prisma.db.customer.findMany({
        where,
        include: {
          vehicles: { where: { deletedAt: null }, take: 1, orderBy: { createdAt: 'desc' } },
        },
        orderBy: { [sort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: customers.map((customer) => ({
        id: customer.id,
        code: customer.code,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        kind: customer.kind,
        city: customer.city,
        address: customer.address,
        isActive: customer.isActive,
        joinedAt: customer.createdAt,
        primaryVehicle: customer.vehicles[0]
          ? {
              id: customer.vehicles[0].id,
              code: customer.vehicles[0].code,
              name: customer.vehicles[0].name,
              plateNumber: customer.vehicles[0].plateNumber,
            }
          : null,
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
    const customer = await this.prisma.db.customer.findUnique({
      where: { id },
      include: { vehicles: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } } },
    });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    return { data: this.map(customer) };
  }

  async create(dto: CreateCustomerDto) {
    const phone = normalizeNepalPhone(dto.phone);
    await this.ensurePhoneAvailable(phone);
    const customer = await this.prisma.$transaction(async (tx) => {
      const { code } = await this.codes.next(tx, 'CUS');
      return tx.customer.create({
        data: {
          code,
          name: dto.name.trim(),
          phone,
          email: dto.email?.trim().toLowerCase() || null,
          city: dto.city?.trim() || null,
          address: dto.address?.trim() || null,
          kind: dto.kind ?? 'INDIVIDUAL',
        },
      });
    });
    return { data: this.map(customer) };
  }

  async update(id: string, dto: UpdateCustomerDto) {
    const customer = await this.prisma.db.customer.findUnique({ where: { id } });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    const phone = dto.phone ? normalizeNepalPhone(dto.phone) : customer.phone;
    if (phone !== customer.phone) await this.ensurePhoneAvailable(phone, id);

    const updated = await this.prisma.customer.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone } : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim().toLowerCase() || null } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() || null } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { vehicles: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } } },
    });
    return { data: this.map(updated) };
  }

  async delete(id: string) {
    const customer = await this.prisma.db.customer.findUnique({ where: { id } });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    const deletedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id },
        data: { deletedAt, isActive: false },
      });
      if (customer.userId) {
        await tx.user.update({
          where: { id: customer.userId },
          data: { deletedAt, status: 'SUSPENDED' },
        });
        await tx.refreshToken.updateMany({
          where: { userId: customer.userId, revokedAt: null },
          data: { revokedAt: deletedAt },
        });
      }
    });
    return { data: { deleted: true } };
  }

  private async ensurePhoneAvailable(phone: string, exceptId?: string) {
    const existing = await this.prisma.db.customer.findFirst({
      where: { phone, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    });
    if (existing)
      throw new ConflictException({
        code: 'PHONE_ALREADY_EXISTS',
        message: 'Phone already exists',
      });
  }

  private map(
    customer:
      | Prisma.CustomerGetPayload<{ include: { vehicles: true } }>
      | Prisma.CustomerGetPayload<object>,
  ) {
    const vehicles = 'vehicles' in customer ? customer.vehicles : [];
    return {
      id: customer.id,
      code: customer.code,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      kind: customer.kind,
      city: customer.city,
      address: customer.address,
      isActive: customer.isActive,
      joinedAt: customer.createdAt,
      vehicles: vehicles.map((vehicle) => ({
        id: vehicle.id,
        code: vehicle.code,
        name: vehicle.name,
        plateNumber: vehicle.plateNumber,
      })),
    };
  }
}
