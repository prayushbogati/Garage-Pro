import { Injectable } from '@nestjs/common';
import { ConflictException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { OutboxService } from '../../infra/outbox/outbox.service';

interface MovementInput {
  catalogItemId: string;
  type: StockMovementType;
  quantityDelta: number;
  createdById: string;
  unitCost?: Prisma.Decimal;
  vendorId?: string;
  reference?: string;
  serviceRequestItemId?: string;
  reason?: string;
  idempotencyKey?: string;
}

@Injectable()
export class InventoryService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(
      () => {
        void this.verifyLedger().catch(() => undefined);
      },
      24 * 60 * 60 * 1000,
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
  }

  async applyMovement(tx: Prisma.TransactionClient, input: MovementInput) {
    if (input.quantityDelta === 0) {
      throw new ConflictException({
        code: 'CONFLICT',
        message: 'Stock movement quantity cannot be zero',
      });
    }
    if (input.idempotencyKey) {
      const existing = await tx.stockMovement.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing;
    }

    const item = await tx.catalogItem.findUnique({ where: { id: input.catalogItemId } });
    if (!item || item.type !== 'PRODUCT') {
      throw new ConflictException({
        code: 'CONFLICT',
        message: 'Stock can only be moved for product items',
      });
    }

    const rows = await tx.$queryRaw<Array<{ stockQty: number }>>(Prisma.sql`
      UPDATE "CatalogItem"
      SET "stockQty" = "stockQty" + ${input.quantityDelta},
          "updatedAt" = NOW()
      WHERE "id" = ${input.catalogItemId}
        AND "stockQty" + ${input.quantityDelta} >= 0
      RETURNING "stockQty"
    `);
    if (rows.length !== 1) {
      throw new ConflictException({ code: 'INSUFFICIENT_STOCK', message: 'Insufficient stock' });
    }
    const balanceAfter = Number(rows[0].stockQty);
    let stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
    if (balanceAfter === 0) stockStatus = 'OUT_OF_STOCK';
    else if (item.lowStockThreshold !== null && balanceAfter <= item.lowStockThreshold)
      stockStatus = 'LOW_STOCK';
    else stockStatus = 'IN_STOCK';

    await tx.catalogItem.update({
      where: { id: input.catalogItemId },
      data: { stockStatus },
    });

    const movement = await tx.stockMovement.create({
      data: {
        catalogItemId: input.catalogItemId,
        type: input.type,
        quantityDelta: input.quantityDelta,
        balanceAfter,
        unitCost: input.unitCost,
        vendorId: input.vendorId,
        reference: input.reference,
        serviceRequestItemId: input.serviceRequestItemId,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey,
        createdById: input.createdById,
      },
    });

    if (stockStatus === 'LOW_STOCK' || stockStatus === 'OUT_OF_STOCK') {
      await this.outbox.add(tx, {
        type: 'stock.low',
        aggregateType: 'CatalogItem',
        aggregateId: input.catalogItemId,
        payload: { catalogItemId: input.catalogItemId, stockStatus, stockQty: balanceAfter },
      });
    }
    return movement;
  }

  async verifyLedger(): Promise<{ checked: number; drifts: number }> {
    const items = await this.prisma.db.catalogItem.findMany({
      where: { type: 'PRODUCT' },
      include: { movements: { orderBy: { createdAt: 'asc' } } },
    });
    let drifts = 0;
    for (const item of items) {
      const movementSum = item.movements.reduce((sum, movement) => sum + movement.quantityDelta, 0);
      const lastBalance = item.movements.at(-1)?.balanceAfter;
      if (movementSum !== item.stockQty || lastBalance !== item.stockQty) drifts += 1;
    }
    return { checked: items.length, drifts };
  }
}
