import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { StorageService } from '../../infra/storage/storage.service';
import { normalizePlateNumber } from '../../common/utils/plate';
import { CreateVehicleDto, UpdateVehicleDto, VehicleListDto } from './dto/vehicle.dto';

interface RequestUser {
  id: string;
  role: Role;
}

@Injectable()
export class VehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeSequenceService,
    private readonly storage: StorageService,
  ) {}

  async list(query: VehicleListDto, user: RequestUser) {
    const allowedSort = new Set(['name', 'plateNumber', 'brand', 'model', 'createdAt']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const search = query.search?.trim();
    const where: Prisma.VehicleWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { plateNumber: { contains: search, mode: 'insensitive' } },
              { brand: { contains: search, mode: 'insensitive' } },
              { model: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer)
        throw new ForbiddenException({
          code: 'PROFILE_INCOMPLETE',
          message: 'Complete your profile first',
        });
      where.customerId = customer.id;
    } else if (query.customerId) {
      where.customerId = query.customerId;
    }

    const [total, vehicles] = await Promise.all([
      this.prisma.db.vehicle.count({ where }),
      this.prisma.db.vehicle.findMany({
        where,
        include: { customer: true },
        orderBy: { [query.sort ?? 'createdAt']: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: await Promise.all(vehicles.map((vehicle) => this.map(vehicle))),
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
    const vehicle = await this.findOwned(id, user);
    return { data: await this.map(vehicle) };
  }

  async create(dto: CreateVehicleDto, user: RequestUser) {
    let customerId = dto.customerId;
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer)
        throw new ForbiddenException({
          code: 'PROFILE_INCOMPLETE',
          message: 'Complete your profile first',
        });
      customerId = customer.id;
    }
    if (!customerId) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'customerId is required',
        details: [{ field: 'customerId', code: 'REQUIRED', message: 'Customer is required' }],
      });
    }
    const customer = await this.prisma.db.customer.findUnique({ where: { id: customerId } });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });

    const plateNumber = normalizePlateNumber(dto.plateNumber);
    await this.ensurePlateAvailable(plateNumber);
    const nextServiceDueAt = dto.nextServiceDueAt
      ? this.parseDate(dto.nextServiceDueAt, 'nextServiceDueAt')
      : null;
    const vehicle = await this.prisma.$transaction(async (tx) => {
      const { code } = await this.codes.next(tx, 'VEH');
      return tx.vehicle.create({
        data: {
          code,
          customerId,
          name: dto.name.trim(),
          type: dto.type,
          plateNumber,
          brand: dto.brand.trim(),
          model: dto.model.trim(),
          modelYear: dto.modelYear,
          odometerKm: dto.odometerKm,
          nextServiceDueAt,
        },
        include: { customer: true },
      });
    });
    return { data: await this.map(vehicle) };
  }

  async update(id: string, dto: UpdateVehicleDto, user: RequestUser) {
    const vehicle = await this.findOwned(id, user);
    if (dto.plateNumber) {
      const plateNumber = normalizePlateNumber(dto.plateNumber);
      if (plateNumber !== vehicle.plateNumber) {
        await this.ensurePlateAvailable(plateNumber, id);
      }
    }
    const updated = await this.prisma.vehicle.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.plateNumber !== undefined
          ? { plateNumber: normalizePlateNumber(dto.plateNumber) }
          : {}),
        ...(dto.brand !== undefined ? { brand: dto.brand.trim() } : {}),
        ...(dto.model !== undefined ? { model: dto.model.trim() } : {}),
        ...(dto.modelYear !== undefined ? { modelYear: dto.modelYear } : {}),
        ...(dto.odometerKm !== undefined ? { odometerKm: dto.odometerKm } : {}),
        ...(dto.lastServicedAt !== undefined
          ? { lastServicedAt: this.parseDate(dto.lastServicedAt, 'lastServicedAt') }
          : {}),
        ...(dto.nextServiceDueAt !== undefined
          ? {
              nextServiceDueAt: dto.nextServiceDueAt
                ? this.parseDate(dto.nextServiceDueAt, 'nextServiceDueAt')
                : null,
            }
          : {}),
      },
      include: { customer: true },
    });
    return { data: await this.map(updated) };
  }

  async delete(id: string, user: RequestUser) {
    await this.findOwned(id, user);
    const openRequest = await this.prisma.db.serviceRequest.findFirst({
      where: {
        vehicleId: id,
        status: { in: ['PENDING', 'APPROVED', 'IN_PROGRESS'] },
      },
    });
    if (openRequest) {
      throw new ConflictException({
        code: 'VEHICLE_HAS_OPEN_REQUESTS',
        message: 'Vehicle cannot be deleted while it has open service requests',
      });
    }
    await this.prisma.vehicle.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { data: { deleted: true } };
  }

  async stats() {
    const now = new Date();
    const [totalRegistered, activeVehicles, dueVehicles] = await Promise.all([
      this.prisma.db.vehicle.count(),
      this.prisma.db.vehicle.findMany({
        where: {
          serviceRequests: { some: { status: { in: ['APPROVED', 'IN_PROGRESS'] } } },
        },
        select: { id: true },
      }),
      this.prisma.db.vehicle.count({
        where: {
          nextServiceDueAt: { lte: now },
          deletedAt: null,
        },
      }),
    ]);
    return {
      data: {
        totalRegistered,
        inActiveBays: activeVehicles.length,
        dueForService: dueVehicles,
      },
    };
  }

  async serviceLog(id: string, user: RequestUser) {
    await this.findOwned(id, user);
    const requests = await this.prisma.db.serviceRequest.findMany({
      where: { vehicleId: id },
      include: { mechanic: { include: { user: true } }, invoice: true },
      orderBy: { requestedAt: 'desc' },
    });
    return {
      data: requests.map((request) => ({
        id: request.id,
        code: request.code,
        status: request.status,
        title: request.title,
        issueDescription: request.issueDescription,
        requestedAt: request.requestedAt,
        approvedAt: request.approvedAt,
        startedAt: request.startedAt,
        completedAt: request.completedAt,
        mechanic: request.mechanic
          ? {
              id: request.mechanic.id,
              code: request.mechanic.code,
              name: request.mechanic.user.fullName,
            }
          : null,
        invoice: request.invoice
          ? { id: request.invoice.id, code: request.invoice.code, status: request.invoice.status }
          : null,
      })),
    };
  }

  async uploadPhoto(
    id: string,
    user: RequestUser,
    file: { size: number; mimetype: string; buffer: Buffer },
  ) {
    const vehicle = await this.findOwned(id, user);
    if (file.size > 5 * 1024 * 1024) {
      throw new PayloadTooLargeException({ code: 'FILE_TOO_LARGE', message: 'Photo is too large' });
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Unsupported photo type',
      });
    }
    const photoKey = await this.storage.put(`vehicles/${id}`, file.buffer, file.mimetype);
    await this.prisma.vehicle.update({ where: { id }, data: { photoKey } });
    if (vehicle.photoKey) await this.storage.delete(vehicle.photoKey).catch(() => undefined);
    const updated = await this.findOwned(id, user);
    return { data: await this.map(updated) };
  }

  private async findOwned(id: string, user: RequestUser) {
    const vehicle = await this.prisma.db.vehicle.findUnique({
      where: { id },
      include: { customer: true },
    });
    if (!vehicle) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vehicle not found' });
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer || vehicle.customerId !== customer.id) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vehicle not found' });
      }
    }
    return vehicle;
  }

  private async ensurePlateAvailable(plateNumber: string, exceptId?: string) {
    const existing = await this.prisma.db.vehicle.findFirst({
      where: {
        plateNumber,
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
    });
    if (existing)
      throw new ConflictException({
        code: 'PLATE_ALREADY_EXISTS',
        message: 'Plate number already exists',
      });
  }

  private parseDate(value: string, field: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid date',
        details: [{ field, code: 'INVALID_FORMAT', message: 'Enter a valid ISO date' }],
      });
    }
    return date;
  }

  private async map(vehicle: {
    id: string;
    code: string;
    customerId: string;
    name: string;
    type: string;
    plateNumber: string;
    brand: string;
    model: string;
    modelYear: number | null;
    photoKey: string | null;
    odometerKm: number | null;
    lastServicedAt: Date | null;
    nextServiceDueAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    customer: { id: string; code: string; name: string; phone: string };
  }) {
    return {
      id: vehicle.id,
      code: vehicle.code,
      customer: {
        id: vehicle.customer.id,
        code: vehicle.customer.code,
        name: vehicle.customer.name,
        phone: vehicle.customer.phone,
      },
      name: vehicle.name,
      type: vehicle.type,
      plateNumber: vehicle.plateNumber,
      brand: vehicle.brand,
      model: vehicle.model,
      modelYear: vehicle.modelYear,
      odometerKm: vehicle.odometerKm,
      lastServicedAt: vehicle.lastServicedAt,
      nextServiceDueAt: vehicle.nextServiceDueAt,
      photoUrl: vehicle.photoKey ? await this.storage.getSignedUrl(vehicle.photoKey) : null,
      createdAt: vehicle.createdAt,
      updatedAt: vehicle.updatedAt,
    };
  }
}
