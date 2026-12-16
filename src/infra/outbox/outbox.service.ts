import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface OutboxEventInput {
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: Prisma.InputJsonValue;
}

@Injectable()
export class OutboxService {
  async add(transaction: Prisma.TransactionClient, event: OutboxEventInput): Promise<string> {
    const created = await transaction.outboxEvent.create({
      data: {
        type: event.type,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        payload: event.payload,
        status: 'PENDING',
      },
    });

    return created.id;
  }
}
