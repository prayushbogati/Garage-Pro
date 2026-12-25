import {
  INestApplication,
  RequestMethod,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

const validationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (errors) =>
    new UnprocessableEntityException({
      code: 'VALIDATION_FAILED',
      message: 'Request validation failed',
      details: errors.map((error) => {
        const constraint = Object.keys(error.constraints ?? {})[0];
        const code =
          constraint === 'isEmail' || constraint === 'matches'
            ? 'INVALID_FORMAT'
            : constraint === 'isIn'
              ? 'INVALID_ENUM'
              : constraint === 'minLength'
                ? 'TOO_SHORT'
                : constraint === 'isDefined'
                  ? 'REQUIRED'
                  : 'INVALID_FORMAT';
        return {
          field: error.property,
          code,
          message: Object.values(error.constraints ?? {}).join(', ') || 'Invalid value',
        };
      }),
    }),
});

describe('Catalog inventory ledger (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let customerToken: string;
  let mechanicToken: string;
  let productId: string;
  let concurrencyProductId: string;
  jest.setTimeout(90000);

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password';
  const suffix = Date.now().toString();

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://garage:garage@127.0.0.1:5432/garage_pro';
    process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1', {
      exclude: [{ path: 'health', method: RequestMethod.GET }],
    });
    app.useGlobalPipes(validationPipe);
    app.useGlobalFilters(app.get(AllExceptionsFilter));
    app.useGlobalInterceptors(app.get(ResponseInterceptor));
    await app.init();

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password,
        rememberMe: false,
      })
      .expect(201);
    adminToken = (loginAdmin.body.data ?? loginAdmin.body).accessToken;

    const custEmail = `cci-cust-${suffix}@garagepro.local`;
    const custPhone = `+97798${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'CCI Customer',
        email: custEmail,
        phone: custPhone,
        password,
        confirmPassword: password,
      })
      .expect(201);
    const loginCust = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: custEmail, password, rememberMe: false })
      .expect(201);
    customerToken = (loginCust.body.data ?? loginCust.body).accessToken;

    const loginMech = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'suman@garagepro.local', password, rememberMe: false })
      .expect(201);
    mechanicToken = (loginMech.body.data ?? loginMech.body).accessToken;

    const created = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'PRODUCT',
        name: `CCI Product ${suffix}`,
        description: 'inventory test product',
        price: 100,
        lowStockThreshold: 3,
      })
      .expect(201);
    productId = (created.body.data ?? created.body).id;

    const concurrencyCreated = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'PRODUCT',
        name: `CCI Concurrency Product ${suffix}`,
        description: 'concurrency test product',
        price: 50,
        lowStockThreshold: 3,
      })
      .expect(201);
    concurrencyProductId = (concurrencyCreated.body.data ?? concurrencyCreated.body).id;

    // seed exactly 1 unit for the concurrency test
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${concurrencyProductId}/stock/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 1 })
      .expect(201);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('receives +20 stock and ledger invariant holds', async () => {
    const received = await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 20 })
      .expect(201);
    expect((received.body.data ?? received.body).stockQty).toBe(20);

    const writtenOff = await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/write-off`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 5, reason: 'damaged in transit' })
      .expect(201);
    expect((writtenOff.body.data ?? writtenOff.body).stockQty).toBe(15);

    const adjusted = await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ delta: 3, reason: 'stock-take found 3 more' })
      .expect(201);
    expect((adjusted.body.data ?? adjusted.body).stockQty).toBe(18);

    const movements = await request(app.getHttpServer())
      .get(`/api/v1/catalog/${productId}/stock/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const list = movements.body.data as Array<{ quantityDelta: number }>;
    const sum = list.reduce((acc, m) => acc + m.quantityDelta, 0);
    const item = await request(app.getHttpServer())
      .get(`/api/v1/catalog/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(sum).toBe((item.body.data ?? item.body).stockQty);
  });

  it('rejects non-admin stock receive (customer)', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/receive`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ quantity: 5 })
      .expect(403);
  });

  it('rejects non-admin stock receive (mechanic)', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/receive`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ quantity: 5 })
      .expect(403);
  });

  it('rejects receive with zero quantity', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 0 })
      .expect(422)
      .expect(({ body }) => {
        expect(body.error.code).toBe('VALIDATION_FAILED');
      });
  });

  it('rejects adjust with both delta and newCountedQuantity', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ delta: 1, newCountedQuantity: 5, reason: 'both provided' })
      .expect(422)
      .expect(({ body }) => {
        expect(body.error.code).toBe('VALIDATION_FAILED');
      });
  });

  it('rejects adjust with neither delta nor newCountedQuantity', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'none provided' })
      .expect(422)
      .expect(({ body }) => {
        expect(body.error.code).toBe('VALIDATION_FAILED');
      });
  });

  it('rejects adjust with zero delta', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ delta: 0, reason: 'zero delta' })
      .expect(409);
  });

  it('rejects write-off exceeding stock balance', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/catalog/${productId}/stock/write-off`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 999999, reason: 'impossible write-off' })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('INSUFFICIENT_STOCK');
      });
  });

  it('last unit of stock bought twice: concurrency leaves exactly one success, never negative', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app.getHttpServer())
          .post(`/api/v1/catalog/${concurrencyProductId}/stock/write-off`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ quantity: 1, reason: 'concurrent write-off' }),
      ),
    );

    const successes = results.filter((r) => r.status === 201);
    const failures = results.filter((r) => r.status !== 201);
    expect(successes.length).toBe(1);
    expect(failures.length).toBe(4);

    for (const failure of failures) {
      if (failure.status === 409) {
        expect((failure.body as { error: { code: string } }).error.code).toBe('INSUFFICIENT_STOCK');
      } else {
        expect(failure.status).toBe(429); // rate-limited, did not deduct
      }
    }

    const item = await request(app.getHttpServer())
      .get(`/api/v1/catalog/${concurrencyProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((item.body.data ?? item.body).stockQty).toBe(0);

    const movements = await request(app.getHttpServer())
      .get(`/api/v1/catalog/${concurrencyProductId}/stock/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const list = movements.body.data as Array<{ quantityDelta: number }>;
    const sum = list.reduce((acc, m) => acc + m.quantityDelta, 0);
    expect(sum).toBe(0);
  });
});
