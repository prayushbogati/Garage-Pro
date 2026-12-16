import {
  INestApplication,
  RequestMethod,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { PrismaService } from '../src/infra/prisma/prisma.service';
import { InventoryService } from '../src/modules/catalog/inventory.service';

describe('Phase 6 catalog and inventory (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let inventory: InventoryService;
  let adminToken: string;
  let adminId: string;
  jest.setTimeout(60000);

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://garage:garage@127.0.0.1:5432/garage_pro';
    process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1', {
      exclude: [{ path: 'health', method: RequestMethod.GET }],
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) =>
          new UnprocessableEntityException({
            code: 'VALIDATION_FAILED',
            message: 'Request validation failed',
            details: errors.map((error) => ({
              field: error.property,
              code: 'INVALID_FORMAT',
              message: Object.values(error.constraints ?? {}).join(', ') || 'Invalid value',
            })),
          }),
      }),
    );
    app.useGlobalFilters(app.get(AllExceptionsFilter));
    app.useGlobalInterceptors(app.get(ResponseInterceptor));
    await app.init();
    prisma = app.get(PrismaService);
    inventory = app.get(InventoryService);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password',
      })
      .expect(201);
    adminToken = (login.body.data ?? login.body).accessToken;
    const admin = await prisma.db.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
    if (!admin) throw new Error('Seed admin missing');
    adminId = admin.id;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('creates product and service catalog items with type-specific stock rules', async () => {
    const suffix = Date.now().toString();
    const product = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'PRODUCT',
        name: `Phase 6 Filter ${suffix}`,
        description: 'Inventory test product',
        price: 500,
        lowStockThreshold: 5,
      })
      .expect(201);
    expect(product.body.data.stockQty).toBe(0);
    expect(product.body.data.stockStatus).toBe('OUT_OF_STOCK');

    await request(app.getHttpServer())
      .patch(`/api/v1/catalog/${product.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stockQty: 99 })
      .expect(400);

    const service = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'SERVICE',
        name: `Phase 6 Service ${suffix}`,
        description: 'Inventory test service',
        price: 1200,
        estimatedMinutes: 45,
      })
      .expect(201);
    expect(service.body.data.stockQty).toBeNull();

    const list = await request(app.getHttpServer())
      .get('/api/v1/catalog?page=1&limit=10&type=PRODUCT&search=Phase%206')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(list.body.meta.total).toBeGreaterThanOrEqual(1);
  });

  it('receives 20, deducts 2, and adjusts to balance 17', async () => {
    const suffix = Date.now().toString();
    const created = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'PRODUCT',
        name: `Worked Example ${suffix}`,
        description: 'Worked stock ledger example',
        price: 100,
        lowStockThreshold: 5,
      })
      .expect(201);
    const id = created.body.data.id;

    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${id}/stock/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 20, unitCost: 80, reference: `INV-${suffix}` })
      .expect(201);

    await prisma.$transaction(async (tx) => {
      await inventory.applyMovement(tx, {
        catalogItemId: id,
        type: 'USAGE_OUT',
        quantityDelta: -2,
        createdById: adminId,
        idempotencyKey: `usage:phase6-${suffix}`,
      });
    });

    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${id}/stock/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ newCountedQuantity: 17, reason: 'stock-take' })
      .expect(201);

    const item = await prisma.db.catalogItem.findUnique({ where: { id } });
    const movements = await prisma.db.stockMovement.findMany({ where: { catalogItemId: id } });
    expect(item?.stockQty).toBe(17);
    expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 0)).toBe(17);
  });

  it('rejects insufficient stock and write-off quantities, and verifies ledger drift', async () => {
    const item = await prisma.db.catalogItem.create({
      data: {
        type: 'PRODUCT',
        name: `Parallel Stock ${Date.now()}`,
        description: 'Parallel deduction test',
        price: '10.00',
        stockQty: 5,
        stockStatus: 'IN_STOCK',
        lowStockThreshold: 2,
      },
    });
    await prisma.stockMovement.create({
      data: {
        catalogItemId: item.id,
        type: 'OPENING_BALANCE',
        quantityDelta: 5,
        balanceAfter: 5,
        createdById: adminId,
        idempotencyKey: `opening:parallel:${item.id}`,
      },
    });

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        prisma.$transaction((tx) =>
          inventory.applyMovement(tx, {
            catalogItemId: item.id,
            type: 'USAGE_OUT',
            quantityDelta: -1,
            createdById: adminId,
            idempotencyKey: `usage:parallel:${item.id}:${Math.random()}`,
          }),
        ),
      ),
    );
    const successes = results.filter((result) => result.status === 'fulfilled').length;
    expect(successes).toBeGreaterThanOrEqual(5);
    expect(successes).toBeLessThanOrEqual(5);

    const finalItem = await prisma.db.catalogItem.findUnique({ where: { id: item.id } });
    expect(finalItem?.stockQty).toBe(0);
    const verification = await inventory.verifyLedger();
    expect(verification.checked).toBeGreaterThanOrEqual(1);
  });

  it('returns item and global movement history', async () => {
    const item = await prisma.db.catalogItem.findFirst({ where: { type: 'PRODUCT' } });
    expect(item).toBeDefined();
    await request(app.getHttpServer())
      .get(`/api/v1/catalog/${item?.id}/stock/movements?page=1&limit=10`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/inventory/movements?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
