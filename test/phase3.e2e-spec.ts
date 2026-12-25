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

describe('Phase 3 admin operations (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminAccessToken: string;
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
    adminAccessToken = (login.body.data ?? login.body).accessToken;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('lists, approves, and declines pending mechanics', async () => {
    const suffix = Date.now().toString();
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'MECHANIC',
        fullName: 'Phase 3 Mechanic',
        email: `phase3-mechanic-${suffix}@example.com`,
        phone: `+97798${suffix.slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    const pending = await request(app.getHttpServer())
      .get('/api/v1/admin/approvals')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);
    const mechanic = (pending.body.data as Array<{ email: string; id: string }>).find(
      (entry) => entry.email === `phase3-mechanic-${suffix}@example.com`,
    );
    expect(mechanic).toBeDefined();

    await request(app.getHttpServer())
      .post(`/api/v1/admin/approvals/${mechanic?.id}/approve`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.status).toBe('ACTIVE');
      });

    const approvedUser = await prisma.db.user.findUnique({ where: { id: mechanic?.id } });
    expect(approvedUser?.status).toBe('ACTIVE');

    await request(app.getHttpServer())
      .get('/api/v1/admin/approvals/count')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'MECHANIC',
        fullName: 'Declined Mechanic',
        email: `phase3-decline-${suffix}@example.com`,
        phone: `+97796${suffix.slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);
    const declinedUser = await prisma.db.user.findFirst({
      where: { email: `phase3-decline-${suffix}@example.com` },
    });
    await request(app.getHttpServer())
      .post(`/api/v1/admin/approvals/${declinedUser?.id}/decline`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Incomplete workshop experience' })
      .expect(200);
    const refreshedDeclinedUser = await prisma.db.user.findUnique({
      where: { id: declinedUser?.id },
    });
    expect(refreshedDeclinedUser?.status).toBe('REJECTED');
  });

  it('creates an admin invite and prevents deleting the last active admin', async () => {
    const suffix = Date.now().toString();
    const created = await request(app.getHttpServer())
      .post('/api/v1/admins')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        fullName: 'Invited Admin',
        email: `phase3-admin-${suffix}@example.com`,
        phone: `+97797${suffix.slice(-8)}`,
      })
      .expect(201);
    expect(created.body.data.id).toBeDefined();

    const admins = await request(app.getHttpServer())
      .get('/api/v1/admins')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);
    expect(admins.body.data.length).toBeGreaterThanOrEqual(2);

    const bootstrap = await prisma.db.user.findFirst({
      where: { email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local' },
    });
    expect(bootstrap).toBeDefined();
    await request(app.getHttpServer())
      .delete(`/api/v1/admins/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/api/v1/admins/${bootstrap?.id}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('LAST_ADMIN');
      });
  });

  it('updates profile and garage settings', async () => {
    const admin = await prisma.db.user.findFirst({
      where: { email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local' },
    });
    expect(admin).toBeDefined();

    await request(app.getHttpServer())
      .get('/api/v1/me/profile')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .put('/api/v1/settings/garage')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        garageName: 'Garage Pro Test',
        panNumber: 'PAN-TEST',
        hotlinePhone: '+9779800000000',
        city: 'Kathmandu',
        streetAddress: 'Test Road',
        defaultDueDays: 7,
        taxPercent: 13,
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.taxPercent).toBe('13.00');
      });
  });

  it('records audit entries for approval and settings changes', async () => {
    const count = await prisma.auditLog.count({
      where: { action: { in: ['mechanic.approved', 'garage_settings.updated', 'admin.created'] } },
    });
    expect(count).toBeGreaterThanOrEqual(3);
  });
});
