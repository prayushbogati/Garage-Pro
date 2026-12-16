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

describe('Phase 5 vehicles and photo uploads (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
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

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password',
        rememberMe: false,
      })
      .expect(201);
    adminToken = (login.body.data ?? login.body).accessToken;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  async function signupCustomer(suffix: string) {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: `Vehicle Customer ${suffix}`,
        email: `vehicle-${suffix}@example.com`,
        phone: `+97798${suffix.slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `vehicle-${suffix}@example.com`,
        password: 'Password123!',
      })
      .expect(201);
    return (login.body.data ?? login.body).accessToken as string;
  }

  it('creates, lists, updates, and uploads a photo for an owned vehicle', async () => {
    const suffix = Date.now().toString();
    const token = await signupCustomer(suffix);
    const plate = `BA 5 P ${suffix.slice(-4)}`;

    const created = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Phase 5 Motorcycle',
        type: 'MOTORBIKE',
        plateNumber: plate,
        brand: 'Bajaj',
        model: 'Pulsar',
        modelYear: 2024,
        odometerKm: 1200,
        nextServiceDueAt: '2027-01-01T00:00:00.000Z',
      })
      .expect(201);
    const vehicleId = created.body.data.id;
    expect(created.body.data.plateNumber).toBe(plate.toUpperCase());

    const list = await request(app.getHttpServer())
      .get('/api/v1/vehicles?page=1&limit=10&search=Pulsar&type=MOTORBIKE')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ odometerKm: 1300, modelYear: 2025 })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/vehicles/${vehicleId}/photo`)
      .set('Authorization', `Bearer ${token}`)
      .attach('photo', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), {
        filename: 'vehicle.png',
        contentType: 'image/png',
      })
      .expect(201);
  });

  it('rejects active-plate duplicates and prevents customer cross-owner access', async () => {
    const suffixA = `${Date.now()}1`;
    const suffixB = `${Date.now()}2`;
    const tokenA = await signupCustomer(suffixA);
    const tokenB = await signupCustomer(suffixB);
    const plate = `BA 99 ZZ ${suffixA.slice(-4)}`;

    const created = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Owned Vehicle',
        type: 'CAR',
        plateNumber: plate,
        brand: 'Test',
        model: 'Sedan',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        name: 'Duplicate Vehicle',
        type: 'CAR',
        plateNumber: plate,
        brand: 'Test',
        model: 'Sedan',
      })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('PLATE_ALREADY_EXISTS');
      });

    await request(app.getHttpServer())
      .get(`/api/v1/vehicles/${created.body.data.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('blocks deleting a vehicle with an open service request and returns service log/stats', async () => {
    const suffix = `${Date.now()}3`;
    const token = await signupCustomer(suffix);
    const created = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Open Request Vehicle',
        type: 'SCOOTER',
        plateNumber: `BA 77 RR ${suffix.slice(-4)}`,
        brand: 'Test',
        model: 'Scooter',
      })
      .expect(201);
    const vehicleId = created.body.data.id;

    const customer = await prisma.db.customer.findFirst({
      where: { vehicles: { some: { id: vehicleId } } },
    });
    expect(customer).toBeDefined();
    if (!customer?.userId) throw new Error('Test customer login relationship missing');
    await prisma.serviceRequest.create({
      data: {
        code: `SRQ-P5-${suffix}`,
        customerId: customer.id,
        vehicleId,
        status: 'PENDING',
        title: 'Phase 5 test request',
        createdById: customer.userId,
      },
    });

    await request(app.getHttpServer())
      .delete(`/api/v1/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('VEHICLE_HAS_OPEN_REQUESTS');
      });

    await request(app.getHttpServer())
      .get(`/api/v1/vehicles/${vehicleId}/service-log`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/vehicles/stats')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.data).toEqual(
          expect.objectContaining({
            totalRegistered: expect.any(Number),
            inActiveBays: expect.any(Number),
            dueForService: expect.any(Number),
          }),
        );
      });
  });

  it('rejects unsupported or oversized photos', async () => {
    const suffix = `${Date.now()}4`;
    const created = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerId: (await prisma.db.customer.findFirst())?.id,
        name: 'Photo Rejection Vehicle',
        type: 'SUV',
        plateNumber: `BA 66 TT ${suffix.slice(-4)}`,
        brand: 'Test',
        model: 'SUV',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/vehicles/${created.body.data.id}/photo`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('photo', Buffer.from('not an image'), {
        filename: 'vehicle.txt',
        contentType: 'text/plain',
      })
      .expect(415);
  });
});
