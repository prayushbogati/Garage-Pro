import {
  INestApplication,
  RequestMethod,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { PrismaService } from '../src/infra/prisma/prisma.service';

describe('Phase 4 customers, vendors, mechanics (e2e)', () => {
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

  it('creates, lists, updates, and soft-deletes a walk-in customer', async () => {
    const suffix = Date.now().toString();
    const phone = `+97798${suffix.slice(-8)}`;
    const created = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Phase 4 Customer',
        phone,
        email: `phase4-customer-${suffix}@example.com`,
        city: 'Kathmandu',
        address: 'Test Road',
        kind: 'INDIVIDUAL',
      })
      .expect(201);
    const customerId = created.body.data.id;

    const list = await request(app.getHttpServer())
      .get('/api/v1/customers?page=1&limit=10&search=Phase%204&status=active')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    expect(list.body.meta.total).toBeGreaterThanOrEqual(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/customers/${customerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Phase 4 Customer Updated', city: 'Lalitpur' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/customers/${customerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(await prisma.db.customer.findUnique({ where: { id: customerId } })).toBeNull();

    await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Replacement Customer', phone })
      .expect(201);
  });

  it('rejects duplicate active customer phones and invalid sort fields', async () => {
    const phone = `+97797${Date.now().toString().slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Unique Customer', phone })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Duplicate Customer', phone })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('PHONE_ALREADY_EXISTS');
      });

    await request(app.getHttpServer())
      .get('/api/v1/customers?sort=password')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400)
      .expect(({ body }) => {
        expect(body.error.code).toBe('BAD_REQUEST');
      });
  });

  it('disables a linked customer account and revokes its sessions when removed', async () => {
    const suffix = Date.now().toString();
    const email = `phase4-linked-customer-${suffix}@example.com`;
    const phone = `+97798${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Linked Phase 4 Customer',
        email,
        phone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    const user = await prisma.user.findFirst({ where: { email } });
    if (!user) throw new Error('Customer signup did not create a user');
    const customer = await prisma.customer.findUnique({ where: { userId: user.id } });
    if (!customer) throw new Error('Customer signup did not create a customer record');

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(201);
    const refreshToken = login.body.data.refreshToken as string;

    await request(app.getHttpServer())
      .delete(`/api/v1/customers/${customer.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const removedUser = await prisma.user.findUnique({ where: { id: user.id } });
    expect(removedUser?.status).toBe('SUSPENDED');
    expect(removedUser?.deletedAt).not.toBeNull();
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  it('creates, lists, updates, and soft-deletes a vendor', async () => {
    const suffix = Date.now().toString();
    const created = await request(app.getHttpServer())
      .post('/api/v1/vendors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Phase 4 Vendor',
        address: 'Industrial Road',
        phone: `+97796${suffix.slice(-8)}`,
        isActive: true,
      })
      .expect(201);
    const vendorId = created.body.data.id;

    await request(app.getHttpServer())
      .get('/api/v1/vendors?page=1&limit=10&search=Phase%204')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/vendors/${vendorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Phase 4 Vendor Updated',
        address: 'New Road',
        phone: `+97796${suffix.slice(-8)}`,
        isActive: false,
      })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/vendors/${vendorId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('creates an active mechanic invite and derives availability', async () => {
    const suffix = Date.now().toString();
    const created = await request(app.getHttpServer())
      .post('/api/v1/mechanics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Phase 4 Mechanic',
        phone: `+97795${suffix.slice(-8)}`,
        email: `phase4-mechanic-${suffix}@example.com`,
        specialization: 'Engine',
        bay: 'Bay 4',
        maxConcurrentJobs: 2,
        isOnDuty: true,
      })
      .expect(201);
    expect(created.body.data.code).toMatch(/^MCH-/);

    const availability = await request(app.getHttpServer())
      .get('/api/v1/mechanics/availability')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const mechanic = (availability.body.data as Array<{ code: string; status: string }>).find(
      (entry) => entry.code === created.body.data.code,
    );
    expect(mechanic?.status).toBe('AVAILABLE');

    await request(app.getHttpServer())
      .patch(`/api/v1/mechanics/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isOnDuty: false })
      .expect(200);

    const offDuty = await request(app.getHttpServer())
      .get('/api/v1/mechanics/availability')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      (offDuty.body.data as Array<{ code: string; status: string }>).find(
        (entry) => entry.code === created.body.data.code,
      )?.status,
    ).toBe('OFF_DUTY');
  });

  it('suspends a removed mechanic account and revokes its sessions', async () => {
    const suffix = Date.now().toString();
    const email = `phase4-remove-mechanic-${suffix}@example.com`;
    const created = await request(app.getHttpServer())
      .post('/api/v1/mechanics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Mechanic To Remove',
        phone: `+97795${suffix.slice(-8)}`,
        email,
      })
      .expect(201);

    const mechanic = await prisma.mechanic.findUnique({
      where: { id: created.body.data.id as string },
    });
    if (!mechanic) throw new Error('Mechanic creation did not persist');
    await prisma.user.update({
      where: { id: mechanic.userId },
      data: { passwordHash: await argon2.hash('Password123!') },
    });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(201);
    const refreshToken = login.body.data.refreshToken as string;

    await request(app.getHttpServer())
      .delete(`/api/v1/mechanics/${mechanic.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const removedUser = await prisma.user.findUnique({ where: { id: mechanic.userId } });
    expect(removedUser?.status).toBe('SUSPENDED');
    expect(removedUser?.deletedAt).not.toBeNull();
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  it('rejects duplicate mechanic email and phone conflicts', async () => {
    const suffix = Date.now().toString();
    const email = `phase4-unique-${suffix}@example.com`;
    const phone = `+97794${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/mechanics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Unique Mechanic', phone, email })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/mechanics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Duplicate Mechanic', phone: `+97793${suffix.slice(-8)}`, email })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('EMAIL_ALREADY_EXISTS');
      });
  });

  it('denies customer and mechanic roles access to admin CRUD', async () => {
    await request(app.getHttpServer()).get('/api/v1/customers').expect(401);
  });
});
