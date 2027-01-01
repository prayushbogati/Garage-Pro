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
import { PrismaService } from '../../src/infra/prisma/prisma.service';

describe('Account lifecycle (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let adminId: string;
  let prisma: PrismaService;
  jest.setTimeout(90000);

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password';
  const suffix = Date.now().toString();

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
    prisma = app.get(PrismaService);

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password,
        rememberMe: false,
      })
      .expect(201);
    adminToken = (loginAdmin.body.data ?? loginAdmin.body).accessToken;

    // resolve the seeded admin's id for /admins/:id routes
    const admins = await request(app.getHttpServer())
      .get('/api/v1/admins')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const seeded = (admins.body.data as Array<{ id: string; email: string; role?: string }>).find(
      (a) => a.role === 'ADMIN' || a.email.includes(process.env.BOOTSTRAP_ADMIN_EMAIL ?? ''),
    );
    adminId = seeded!.id;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('public signup rejects role=ADMIN', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'ADMIN',
        fullName: 'Evil Admin',
        email: `evil-${suffix}@garagepro.local`,
        phone: `+97796${suffix.slice(-8)}`,
        password,
        confirmPassword: password,
      })
      .expect(422)
      .expect(({ body }) => {
        expect(body.error.code).toBe('VALIDATION_FAILED');
      });
  });

  it('last active admin cannot be suspended (LAST_ADMIN)', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/admins/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('LAST_ADMIN');
      });
  });

  it('last active admin cannot be deleted (LAST_ADMIN)', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/admins/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('LAST_ADMIN');
      });
  });

  it('after deleting a user, a new account can register with same email and phone; old cannot log in', async () => {
    const email = `reuse-${suffix}@garagepro.local`;
    const phone = `+97795${suffix.slice(-8)}`;

    // create a customer
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Reuse Customer',
        email,
        phone,
        password,
        confirmPassword: password,
      })
      .expect(201);

    const user = await prisma.db.user.findFirst({ where: { email } });
    expect(user).not.toBeNull();

    // soft-delete the user (bypasses API, exercises partial unique index)
    await prisma.db.user.update({
      where: { id: user!.id },
      data: { deletedAt: new Date(), status: 'SUSPENDED' },
    });

    // the old account cannot log in (soft-delete middleware excludes deleted rows)
    const oldLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, rememberMe: false })
      .expect(401);
    expect(['INVALID_CREDENTIALS', 'UNAUTHENTICATED']).toContain(oldLogin.body.error.code);

    // a new account can register with the same email and phone
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Reuse Customer New',
        email,
        phone,
        password,
        confirmPassword: password,
      })
      .expect(201);

    const newUser = await prisma.db.user.findFirst({ where: { email } });
    expect(newUser).not.toBeNull();
    expect(newUser!.id).not.toBe(user!.id);
  });
});
