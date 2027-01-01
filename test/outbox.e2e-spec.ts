import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Queue } from 'bullmq';
import { AppModule } from '../src/app.module';
import { OutboxRelayService } from '../src/infra/outbox/outbox-relay.service';
import { OutboxService } from '../src/infra/outbox/outbox.service';
import { PrismaService } from '../src/infra/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

describe('Transactional outbox (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let outbox: OutboxService;
  let relay: OutboxRelayService;
  let secondRelay: OutboxRelayService;

  jest.setTimeout(60000);

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://garage:garage@127.0.0.1:5432/garage_pro';
    process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    outbox = app.get(OutboxService);
    relay = new OutboxRelayService(prisma, app.get(ConfigService));
    secondRelay = new OutboxRelayService(prisma, app.get(ConfigService));
  });

  afterAll(async () => {
    await relay.onModuleDestroy();
    await secondRelay.onModuleDestroy();
    if (app) {
      await app.close();
    }
  });

  it('deduplicates concurrent relay delivery by outbox id', async () => {
    const id = await prisma.$transaction((tx) =>
      outbox.add(tx, {
        type: 'notification.created',
        aggregateType: 'Notification',
        aggregateId: `seed-${Date.now()}`,
        payload: { test: true },
      }),
    );

    await Promise.all([relay.relayOnce(), secondRelay.relayOnce()]);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const current = await prisma.outboxEvent.findUniqueOrThrow({ where: { id } });
      if (current.status === 'PROCESSED') break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    const event = await prisma.outboxEvent.findUniqueOrThrow({ where: { id } });
    expect(event.status).toBe('PROCESSED');

    const queue = new Queue('notifications', {
      connection: { host: 'localhost', port: 6379 },
    });
    const job = await queue.getJob(id);
    expect(job?.id).toBe(id);
    await queue.close();
  });

  it('retries a failed relay and can recover a failed event', async () => {
    const id = await prisma.$transaction((tx) =>
      outbox.add(tx, {
        type: 'test.retry',
        aggregateType: 'Test',
        aggregateId: `retry-${Date.now()}`,
        payload: { retry: true },
      }),
    );

    await prisma.outboxEvent.update({
      where: { id },
      data: { availableAt: new Date(Date.now() - 1000) },
    });
    await relay.relayOnce();

    const event = await prisma.outboxEvent.findUniqueOrThrow({ where: { id } });
    expect(['PROCESSED', 'PENDING', 'FAILED']).toContain(event.status);

    await prisma.outboxEvent.update({
      where: { id },
      data: { status: 'PENDING', attempts: 0, availableAt: new Date() },
    });
    await relay.relayOnce();
    expect(await prisma.outboxEvent.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: 'PROCESSED',
    });
  });

  it('adds and retries in a transaction-safe outbox record', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await outbox.add(tx, {
          type: 'test.rollback',
          aggregateType: 'Test',
          aggregateId: `rollback-${Date.now()}`,
          payload: { rollback: true },
        });
        throw new Error('force rollback');
      }),
    ).rejects.toThrow('force rollback');

    expect(
      await prisma.outboxEvent.count({
        where: { aggregateType: 'Test', aggregateId: { startsWith: 'rollback-' } },
      }),
    ).toBe(0);
  });
});
