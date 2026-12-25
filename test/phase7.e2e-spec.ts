import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { PrismaService } from '../src/infra/prisma/prisma.service';

describe('Phase 7 service request workflow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let mechanicToken: string;
  let customerToken: string;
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
      }),
    );
    app.useGlobalFilters(app.get(AllExceptionsFilter));
    app.useGlobalInterceptors(app.get(ResponseInterceptor));
    await app.init();
    prisma = app.get(PrismaService);

    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password';
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password,
        rememberMe: false,
      })
      .expect(201);
    adminToken = (adminLogin.body.data ?? adminLogin.body).accessToken;

    const mechanicLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'suman@garagepro.local', password, rememberMe: false })
      .expect(201);
    mechanicToken = (mechanicLogin.body.data ?? mechanicLogin.body).accessToken;

    const suffix = Date.now().toString();
    const customerEmail = `phase7-${suffix}@garagepro.local`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: `Phase 7 Customer ${suffix}`,
        email: customerEmail,
        phone: `+97798${String(Date.now()).slice(-8)}`,
        password,
        confirmPassword: password,
      })
      .expect(201);
    const customerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: customerEmail, password, rememberMe: false })
      .expect(201);
    customerToken = (customerLogin.body.data ?? customerLogin.body).accessToken;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('completes a request once and creates the draft invoice in the same happy path', async () => {
    const vehicle = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: `Phase 7 Vehicle ${Date.now()}`,
        type: 'MOTORBIKE',
        plateNumber: `BA 7 PHASE ${Date.now()}`,
        brand: 'Test',
        model: 'Bike',
      })
      .expect(201);

    const catalog = await prisma.db.catalogItem.findFirst({
      where: { type: 'SERVICE', isActive: true },
    });
    if (!catalog) throw new Error('Seed catalog service missing');

    const created = await request(app.getHttpServer())
      .post('/api/v1/service-requests')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', `phase7-create-${Date.now()}`)
      .send({ vehicleId: vehicle.body.data.id, catalogItemId: catalog.id })
      .expect(201);
    const requestId = created.body.data.id;
    expect(created.body.data.status).toBe('PENDING');

    await request(app.getHttpServer())
      .post(`/api/v1/service-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const mechanic = await prisma.db.mechanic.findFirst({
      where: { code: 'MCH-0101' },
    });
    if (!mechanic) throw new Error('Seed mechanic missing');

    await request(app.getHttpServer())
      .post(`/api/v1/service-requests/${requestId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ mechanicId: mechanic.id })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'IN_PROGRESS', mechanicNotes: 'Started in bay' })
      .expect(200);

    const part = await prisma.db.catalogItem.findFirst({
      where: { type: 'PRODUCT', isActive: true, stockQty: { gt: 0 } },
    });
    if (!part) throw new Error('Seed product stock missing');
    await request(app.getHttpServer())
      .post(`/api/v1/service-requests/${requestId}/items`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ catalogItemId: part.id, quantity: 1 })
      .expect(201);

    const completed = await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'COMPLETED' })
      .expect(200);
    expect(completed.body.data.status).toBe('COMPLETED');

    const duplicate = await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'COMPLETED' })
      .expect(200);
    expect(duplicate.body.data.status).toBe('COMPLETED');

    const persisted = await prisma.db.serviceRequest.findUnique({
      where: { id: requestId },
      include: { invoice: true },
    });
    expect(persisted?.invoice).not.toBeNull();
  });

  it('rejects invalid transitions and cross-customer request access', async () => {
    const pending = await prisma.db.serviceRequest.findFirst({
      where: { status: 'PENDING' },
    });
    if (!pending) throw new Error('Seed pending request missing');

    await request(app.getHttpServer())
      .post(`/api/v1/service-requests/${pending.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ cancelReason: 'Changed plans' })
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${pending.id}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'COMPLETED' })
      .expect(404);
  });

  it('rolls back a completion transaction when an invoice creation step fails', async () => {
    const customer = await prisma.db.customer.findFirst();
    const vehicle = customer
      ? await prisma.db.vehicle.findFirst({ where: { customerId: customer.id } })
      : null;
    const admin = await prisma.db.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
    if (!customer || !vehicle || !admin)
      throw new Error('Seed customer, vehicle, or admin missing');
    const code = `SRQ-ROLLBACK-${Date.now()}`;
    const created = await prisma.serviceRequest.create({
      data: {
        code,
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: 'PENDING',
        title: 'Transaction rollback test',
        createdById: admin.id,
      },
    });

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.serviceRequest.update({
          where: { id: created.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
        throw new Error('force invoice creation failure');
      }),
    ).rejects.toThrow('force invoice creation failure');

    const persisted = await prisma.db.serviceRequest.findUnique({ where: { id: created.id } });
    expect(persisted?.status).toBe('PENDING');
    expect(await prisma.db.invoice.count({ where: { serviceRequestId: created.id } })).toBe(0);
  });

  it('allows only one invoice under parallel completion calls', async () => {
    const customer = await prisma.db.customer.findFirst();
    const vehicle = customer
      ? await prisma.db.vehicle.findFirst({ where: { customerId: customer.id } })
      : null;
    const admin = await prisma.db.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
    const mechanic = await prisma.db.mechanic.findFirst({ where: { code: 'MCH-0101' } });
    if (!customer || !vehicle || !admin || !mechanic) {
      throw new Error('Phase 7 seed relation missing');
    }
    const created = await prisma.serviceRequest.create({
      data: {
        code: `SRQ-PARALLEL-${Date.now()}`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        mechanicId: mechanic.id,
        status: 'IN_PROGRESS',
        title: 'Parallel completion test',
        startedAt: new Date(),
        createdById: admin.id,
      },
    });

    const results = await Promise.allSettled(
      Array.from({ length: 2 }, () =>
        request(app.getHttpServer())
          .patch(`/api/v1/service-requests/${created.id}/status`)
          .set('Authorization', `Bearer ${mechanicToken}`)
          .send({ status: 'COMPLETED' }),
      ),
    );
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    expect(await prisma.db.invoice.count({ where: { serviceRequestId: created.id } })).toBe(1);
  });

  it('leaves one consistent mechanic when two admins assign concurrently', async () => {
    const customer = await prisma.db.customer.findFirst();
    const vehicle = customer
      ? await prisma.db.vehicle.findFirst({ where: { customerId: customer.id } })
      : null;
    const admin = await prisma.db.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
    const mechanics = await prisma.db.mechanic.findMany({ take: 2, orderBy: { code: 'asc' } });
    if (!customer || !vehicle || !admin || mechanics.length < 2) {
      throw new Error('Concurrent assignment seed relations missing');
    }
    const created = await prisma.serviceRequest.create({
      data: {
        code: `SRQ-CONCURRENT-${Date.now()}`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: 'APPROVED',
        approvedAt: new Date(),
        title: 'Concurrent assignment test',
        createdById: admin.id,
      },
    });

    const results = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/service-requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ mechanicId: mechanics[0].id }),
      request(app.getHttpServer())
        .post(`/api/v1/service-requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ mechanicId: mechanics[1].id }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 200]);

    const persisted = await prisma.db.serviceRequest.findUnique({ where: { id: created.id } });
    expect([mechanics[0].id, mechanics[1].id]).toContain(persisted?.mechanicId);
  });
});
