import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { normalizeNepalPhone } from '../../common/utils/phone';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { VendorDto } from './dto/vendor.dto';

@Injectable()
export class VendorsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationDto & { status?: 'active' | 'inactive' | 'all' }) {
    const allowedSort = new Set(['name', 'phone', 'createdAt']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const sort = query.sort ?? 'createdAt';
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const search = query.search?.trim();
    const where: Prisma.VendorWhereInput = {
      ...(query.status === 'active' ? { isActive: true } : {}),
      ...(query.status === 'inactive' ? { isActive: false } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, vendors] = await Promise.all([
      this.prisma.db.vendor.count({ where }),
      this.prisma.db.vendor.findMany({
        where,
        orderBy: { [sort]: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: vendors.map((vendor) => ({
        id: vendor.id,
        name: vendor.name,
        address: vendor.address,
        phone: vendor.phone,
        isActive: vendor.isActive,
        createdAt: vendor.createdAt,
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
    const vendor = await this.prisma.db.vendor.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vendor not found' });
    return { data: this.map(vendor) };
  }

  async create(dto: VendorDto) {
    const phone = normalizeNepalPhone(dto.phone);
    await this.ensurePhoneAvailable(phone);
    const vendor = await this.prisma.vendor.create({
      data: {
        name: dto.name.trim(),
        address: dto.address.trim(),
        phone,
        isActive: dto.isActive ?? true,
      },
    });
    return { data: this.map(vendor) };
  }

  async update(id: string, dto: VendorDto) {
    const vendor = await this.prisma.db.vendor.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vendor not found' });
    const phone = normalizeNepalPhone(dto.phone);
    if (phone !== vendor.phone) await this.ensurePhoneAvailable(phone, id);
    const updated = await this.prisma.vendor.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        address: dto.address.trim(),
        phone,
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return { data: this.map(updated) };
  }

  async delete(id: string) {
    const vendor = await this.prisma.db.vendor.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vendor not found' });
    await this.prisma.vendor.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    return { data: { deleted: true } };
  }

  private async ensurePhoneAvailable(phone: string, exceptId?: string) {
    const existing = await this.prisma.db.vendor.findFirst({
      where: { phone, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    });
    if (existing)
      throw new ConflictException({
        code: 'PHONE_ALREADY_EXISTS',
        message: 'Phone already exists',
      });
  }

  private map(vendor: {
    id: string;
    name: string;
    address: string;
    phone: string;
    isActive: boolean;
    createdAt: Date;
  }) {
    return {
      id: vendor.id,
      name: vendor.name,
      address: vendor.address,
      phone: vendor.phone,
      isActive: vendor.isActive,
      createdAt: vendor.createdAt,
    };
  }
}
