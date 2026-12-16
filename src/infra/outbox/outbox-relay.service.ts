import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OutboxRelayService implements OnModuleInit, OnModuleDestroy {
  private interval?: ReturnType<typeof setInterval>;
  private readonly queues = new Map<string, Queue>();
  private destroyed = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.destroyed = false;
    const intervalMs = this.config.getOrThrow<number>('OUTBOX_POLL_INTERVAL_MS');
    void this.relayOnce().catch(() => undefined);
    this.interval = setInterval(() => {
      if (!this.destroyed) {
        void this.relayOnce().catch(() => undefined);
      }
    }, intervalMs);
  }

  async onModuleDestroy(): Promise<void> {
    this.destroyed = true;
    if (this.interval) {
      clearInterval(this.interval);
    }
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
  }

  async relayOnce(): Promise<void> {
    if (this.destroyed) return;
    const stuckMinutes = 5;
    await this.prisma.outboxEvent.updateMany({
      where: {
        status: 'PROCESSING',
        processingStartedAt: {
          lt: new Date(Date.now() - stuckMinutes * 60 * 1000),
        },
      },
      data: {
        status: 'PENDING',
        processingStartedAt: null,
        lastError: 'Relay claim expired; reset to PENDING',
      },
    });

    const events = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id"
      FROM "OutboxEvent"
      WHERE "status" = 'PENDING'
        AND "availableAt" <= NOW()
      ORDER BY "createdAt"
      FOR UPDATE SKIP LOCKED
      LIMIT 50
    `);

    for (const eventRef of events) {
      if (this.destroyed) return;
      await this.relayEvent(eventRef.id).catch(() => undefined);
    }
  }

  private async relayEvent(id: string): Promise<void> {
    const event = await this.prisma.outboxEvent.findFirst({
      where: { id, status: 'PENDING' },
    });
    if (!event) {
      return;
    }

    const claimed = await this.prisma.outboxEvent.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: 'PROCESSING',
        processingStartedAt: new Date(),
      },
    });
    if (claimed.count !== 1) {
      return;
    }

    try {
      const queueName = this.queueNameFor(event.type);
      const queue = this.getQueue(queueName);
      await queue.add(event.type, event.payload, {
        jobId: event.id,
        removeOnComplete: 1000,
        removeOnFail: 5000,
      });
      if (this.destroyed) return;
      await this.prisma.outboxEvent.update({
        where: { id },
        data: {
          status: 'PROCESSED',
          processedAt: new Date(),
          processingStartedAt: null,
          lastError: null,
        },
      });
    } catch (error: unknown) {
      if (this.destroyed) return;
      const attempts = event.attempts + 1;
      const maxAttempts = this.config.getOrThrow<number>('OUTBOX_MAX_ATTEMPTS');
      const message = error instanceof Error ? error.message : 'Outbox relay failed';

      if (attempts >= maxAttempts) {
        await this.prisma.outboxEvent.update({
          where: { id },
          data: {
            status: 'FAILED',
            attempts,
            processingStartedAt: null,
            lastError: message,
          },
        });
        return;
      }

      const delaySeconds = Math.min(60 * 2 ** (attempts - 1), 3600);
      await this.prisma.outboxEvent.update({
        where: { id },
        data: {
          status: 'PENDING',
          attempts,
          availableAt: new Date(Date.now() + delaySeconds * 1000),
          processingStartedAt: null,
          lastError: message,
        },
      });
    }
  }

  private queueNameFor(type: string): string {
    if (type.startsWith('invoice.') || type.startsWith('payment.')) {
      return 'billing';
    }
    if (type.startsWith('stock.') || type.startsWith('inventory.')) {
      return 'inventory';
    }
    if (type.startsWith('document.') || type.endsWith('.pdf')) {
      return 'documents';
    }
    if (type.startsWith('notification.') || type.endsWith('.notification')) {
      return 'notifications';
    }
    return 'mail';
  }

  private getQueue(name: string): Queue {
    const existing = this.queues.get(name);
    if (existing) {
      return existing;
    }

    const redisUrl = new URL(this.config.getOrThrow<string>('REDIS_URL'));
    const queue = new Queue(name, {
      connection: {
        host: redisUrl.hostname,
        port: Number(redisUrl.port || '6379'),
        password: redisUrl.password ? decodeURIComponent(redisUrl.password) : undefined,
      },
    });
    this.queues.set(name, queue);
    return queue;
  }
}
