import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  readonly db: PrismaClient;

  constructor() {
    super();
    this.db = this.$extends({
      name: 'garage-pro-soft-delete',
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const softDeleteModels = new Set([
              'User',
              'Customer',
              'Vehicle',
              'Vendor',
              'CatalogItem',
            ]);
            if (!softDeleteModels.has(model)) {
              return query(args);
            }

            if (
              operation === 'findUnique' ||
              operation === 'findUniqueOrThrow' ||
              operation === 'findFirst' ||
              operation === 'findFirstOrThrow' ||
              operation === 'findMany' ||
              operation === 'count' ||
              operation === 'aggregate' ||
              operation === 'groupBy' ||
              operation === 'update' ||
              operation === 'updateMany' ||
              operation === 'upsert'
            ) {
              const typedArgs = args as { where?: Record<string, unknown> };
              typedArgs.where = {
                ...(typedArgs.where ?? {}),
                deletedAt: null,
              };
            }

            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
