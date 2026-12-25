import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { InventoryService } from './inventory.service';
import { AdjustStockDto, CatalogDto, ReceiveStockDto, WriteOffStockDto } from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly inventory: InventoryService,
  ) {}

  async list(query: {
    page?: number;
    limit?: number;
    search?: string;
    sort?: string;
    order?: 'asc' | 'desc';
    type?: 'PRODUCT' | 'SERVICE';
  }) {
    const allowedSort = new Set(['name', 'price', 'createdAt']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const search = query.search?.trim();
    const where: Prisma.CatalogItemWhereInput = {
      isActive: true,
      ...(query.type ? { type: query.type } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.db.catalogItem.count({ where }),
      this.prisma.db.catalogItem.findMany({
        where,
        include: { vendor: true },
        orderBy: { [query.sort ?? 'createdAt']: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: await Promise.all(items.map((item) => this.map(item))),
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
    const item = await this.prisma.db.catalogItem.findUnique({
      where: { id },
      include: { vendor: true },
    });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
    return { data: await this.map(item) };
  }

  async create(dto: CatalogDto) {
    this.validateType(dto);
    if (dto.vendorId) {
      const vendor = await this.prisma.db.vendor.findUnique({ where: { id: dto.vendorId } });
      if (!vendor) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }
    const item = await this.prisma.catalogItem.create({
      data: {
        type: dto.type,
        name: dto.name.trim(),
        description: dto.description.trim(),
        price: new Prisma.Decimal(dto.price),
        priceOnRequest: dto.priceOnRequest ?? false,
        stockStatus: dto.type === 'PRODUCT' ? 'OUT_OF_STOCK' : null,
        stockQty: dto.type === 'PRODUCT' ? 0 : null,
        lowStockThreshold: dto.type === 'PRODUCT' ? (dto.lowStockThreshold ?? 5) : null,
        estimatedMinutes: dto.type === 'SERVICE' ? (dto.estimatedMinutes ?? null) : null,
        vendorId: dto.vendorId,
        isActive: dto.isActive ?? true,
      },
      include: { vendor: true },
    });
    return { data: await this.map(item) };
  }

  async update(id: string, dto: Partial<CatalogDto>) {
    if (Object.prototype.hasOwnProperty.call(dto, 'stockQty')) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        message: 'stockQty cannot be updated directly',
      });
    }
    const item = await this.prisma.db.catalogItem.findUnique({
      where: { id },
      include: { vendor: true },
    });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
    const type = dto.type ?? item.type;
    this.validateType({ ...dto, type });
    if (dto.vendorId) {
      const vendor = await this.prisma.db.vendor.findUnique({ where: { id: dto.vendorId } });
      if (!vendor) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Vendor not found' });
    }
    const updated = await this.prisma.catalogItem.update({
      where: { id },
      data: {
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.price !== undefined ? { price: new Prisma.Decimal(dto.price) } : {}),
        ...(dto.priceOnRequest !== undefined ? { priceOnRequest: dto.priceOnRequest } : {}),
        ...(dto.lowStockThreshold !== undefined && type === 'PRODUCT'
          ? { lowStockThreshold: dto.lowStockThreshold }
          : {}),
        ...(dto.estimatedMinutes !== undefined && type === 'SERVICE'
          ? { estimatedMinutes: dto.estimatedMinutes }
          : {}),
        ...(dto.vendorId !== undefined ? { vendorId: dto.vendorId || null } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { vendor: true },
    });
    return { data: await this.map(updated) };
  }

  async delete(id: string) {
    const item = await this.prisma.db.catalogItem.findUnique({ where: { id } });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
    await this.prisma.catalogItem.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    return { data: { deleted: true } };
  }

  async uploadPhoto(id: string, file: { size: number; mimetype: string; buffer: Buffer }) {
    const item = await this.prisma.db.catalogItem.findUnique({ where: { id } });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
    if (file.size > 5 * 1024 * 1024)
      throw new PayloadTooLargeException({ code: 'FILE_TOO_LARGE', message: 'Photo is too large' });
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Unsupported photo type',
      });
    }
    const photoKey = await this.storage.put(`catalog/${id}`, file.buffer, file.mimetype);
    await this.prisma.catalogItem.update({ where: { id }, data: { photoKey } });
    if (item.photoKey) await this.storage.delete(item.photoKey).catch(() => undefined);
    return this.get(id);
  }

  async receive(id: string, dto: ReceiveStockDto, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.inventory.applyMovement(tx, {
        catalogItemId: id,
        type: 'PURCHASE_IN',
        quantityDelta: dto.quantity,
        createdById: actorId,
        unitCost: dto.unitCost === undefined ? undefined : new Prisma.Decimal(dto.unitCost),
        vendorId: dto.vendorId,
        reference: dto.reference,
      });
    });
    return this.get(id);
  }

  async adjust(id: string, dto: AdjustStockDto, actorId: string) {
    if ((dto.delta === undefined) === (dto.newCountedQuantity === undefined)) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_FAILED',
        message: 'Provide delta or newCountedQuantity',
        details: [
          { field: 'delta', code: 'MISMATCH', message: 'Provide exactly one stock count value' },
        ],
      });
    }
    let delta = dto.delta;
    if (dto.newCountedQuantity !== undefined) {
      const item = await this.prisma.db.catalogItem.findUnique({ where: { id } });
      if (!item || item.stockQty === null)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Product not found' });
      delta = dto.newCountedQuantity - item.stockQty;
    }
    if (delta === 0)
      throw new ConflictException({ code: 'CONFLICT', message: 'Adjustment delta cannot be zero' });
    await this.prisma.$transaction(async (tx) => {
      await this.inventory.applyMovement(tx, {
        catalogItemId: id,
        type: 'ADJUSTMENT',
        quantityDelta: delta!,
        createdById: actorId,
        reason: dto.reason,
      });
    });
    return this.get(id);
  }

  async writeOff(id: string, dto: WriteOffStockDto, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.inventory.applyMovement(tx, {
        catalogItemId: id,
        type: 'WRITE_OFF',
        quantityDelta: -dto.quantity,
        createdById: actorId,
        reason: dto.reason,
      });
    });
    return this.get(id);
  }

  async movements(id: string, page = 1, limit = 10, type?: string) {
    const item = await this.prisma.db.catalogItem.findUnique({ where: { id } });
    if (!item)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Catalog item not found' });
    const movementType = type as StockMovementType | undefined;
    const where: Prisma.StockMovementWhereInput = {
      catalogItemId: id,
      ...(movementType ? { type: movementType } : {}),
    };
    const [total, movements] = await Promise.all([
      this.prisma.db.stockMovement.count({ where }),
      this.prisma.db.stockMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: movements.map((movement) => ({
        id: movement.id,
        type: movement.type,
        quantityDelta: movement.quantityDelta,
        balanceAfter: movement.balanceAfter,
        unitCost: movement.unitCost?.toFixed(2) ?? null,
        vendorId: movement.vendorId,
        reference: movement.reference,
        reason: movement.reason,
        createdAt: movement.createdAt,
      })),
      meta: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  async globalMovements(page = 1, limit = 10, type?: string) {
    const where: Prisma.StockMovementWhereInput = {
      ...(type ? { type: type as StockMovementType } : {}),
    };
    const [total, movements] = await Promise.all([
      this.prisma.db.stockMovement.count({ where }),
      this.prisma.db.stockMovement.findMany({
        where,
        include: { catalogItem: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: movements.map((movement) => ({
        id: movement.id,
        catalogItemId: movement.catalogItemId,
        catalogItemName: movement.catalogItem.name,
        type: movement.type,
        quantityDelta: movement.quantityDelta,
        balanceAfter: movement.balanceAfter,
        createdAt: movement.createdAt,
      })),
      meta: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  async verifyLedger() {
    return this.inventory.verifyLedger();
  }

  private validateType(dto: Partial<CatalogDto>) {
    if (dto.type === 'PRODUCT') {
      if (dto.estimatedMinutes !== undefined) {
        throw new BadRequestException({
          code: 'VALIDATION_FAILED',
          message: 'Products cannot have estimatedMinutes',
        });
      }
    }
    if (dto.type === 'SERVICE') {
      if (dto.lowStockThreshold !== undefined) {
        throw new BadRequestException({
          code: 'VALIDATION_FAILED',
          message: 'Services cannot have lowStockThreshold',
        });
      }
    }
  }

  private async map(item: {
    id: string;
    type: 'PRODUCT' | 'SERVICE';
    name: string;
    description: string;
    price: Prisma.Decimal;
    priceOnRequest: boolean;
    stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | null;
    stockQty: number | null;
    lowStockThreshold: number | null;
    estimatedMinutes: number | null;
    photoKey: string | null;
    vendorId: string | null;
    isActive: boolean;
  }) {
    return {
      id: item.id,
      type: item.type,
      name: item.name,
      description: item.description,
      price: item.price.toFixed(2),
      priceOnRequest: item.priceOnRequest,
      stockStatus: item.stockStatus,
      stockQty: item.stockQty,
      lowStockQty: item.lowStockThreshold,
      estimatedMinutes: item.estimatedMinutes,
      photoUrl: item.photoKey ? await this.storage.getSignedUrl(item.photoKey) : null,
      vendorId: item.vendorId,
      isActive: item.isActive,
    };
  }
}
