import {
  INestApplication,
  RequestMethod,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infra/prisma/prisma.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { RedisService } from '../src/infra/redis/redis.service';

interface AuthResponseBody {
  error?: { code: string };
  data?: { profileComplete?: boolean; [key: string]: unknown };
}

describe('Phase 2 authentication (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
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
    redis = app.get(RedisService);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('signs up and logs in a customer', async () => {
    const suffix = Date.now().toString();
    const email = `auth-customer-${suffix}@example.com`;
    const phone = `+97798${suffix.slice(-8)}`;

    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Auth Customer',
        email,
        phone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!', rememberMe: false })
      .expect(201);

    expect(login.body.data?.accessToken ?? login.body.accessToken).toBeDefined();
  });

  it('blocks mechanic login until approved and rejects public admin signup', async () => {
    const suffix = Date.now().toString();
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'MECHANIC',
        fullName: 'Pending Mechanic',
        email: `auth-mechanic-${suffix}@example.com`,
        phone: `+97797${suffix.slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `auth-mechanic-${suffix}@example.com`,
        password: 'Password123!',
      })
      .expect(403)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.error?.code).toBe('ACCOUNT_PENDING_APPROVAL');
      });

    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'ADMIN',
        fullName: 'Public Admin',
        email: `auth-admin-${suffix}@example.com`,
        phone: `+97796${suffix.slice(-8)}`,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(422);
  });

  it('rotates refresh tokens and rejects reuse after the grace window', async () => {
    const suffix = Date.now().toString();
    const email = `auth-refresh-${suffix}@example.com`;
    const phone = `+97795${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Refresh Customer',
        email,
        phone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(201);
    const firstBody = login.body.data ?? login.body;
    const firstRefresh = firstBody.refreshToken;

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh })
      .expect(201);
    expect((refreshed.body.data ?? refreshed.body).refreshToken).toBeDefined();

    const reused = await prisma.refreshToken.findFirst({
      where: { tokenHash: createHash('sha256').update(firstRefresh).digest('hex') },
    });
    if (reused) {
      await prisma.refreshToken.update({
        where: { id: reused.id },
        data: { revokedAt: new Date(Date.now() - 30_000) },
      });
    }

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh })
      .expect(401)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.error?.code).toBe('REFRESH_TOKEN_REUSED');
      });
  });

  it('blocks social users until profile completion', async () => {
    const suffix = Date.now().toString();
    const auth = app.get(AuthService);
    const social = await auth.socialLogin(
      'GOOGLE',
      `provider-${suffix}`,
      `auth-social-${suffix}@example.com`,
      'Social Customer',
    );

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${social.data.accessToken}`)
      .expect(200)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.data?.profileComplete).toBe(false);
      });

    await request(app.getHttpServer())
      .post('/api/v1/auth/complete-profile')
      .set('Authorization', `Bearer ${social.data.accessToken}`)
      .send({
        phone: `+97794${suffix.slice(-8)}`,
        fullName: 'Completed Social Customer',
        city: 'Kathmandu',
        streetAddress: 'Main Road',
      })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${social.data.accessToken}`)
      .expect(200)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.data?.profileComplete).toBe(true);
      });
  });

  it('rejects reuse of a reset token and expires it after its TTL', async () => {
    const suffix = Date.now().toString();
    const email = `auth-reset-${suffix}@example.com`;
    const phone = `+97793${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Reset Customer',
        email,
        phone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    const user = await prisma.db.user.findFirstOrThrow({ where: { email } });
    const reusableToken = `reset-reuse-${suffix}`;
    await redis.client.set(`password-reset:${reusableToken}`, user.id, 'EX', 60);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: reusableToken, newPassword: 'NewPassword123!' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: reusableToken, newPassword: 'AnotherPassword123!' })
      .expect(401)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.error?.code).toBe('TOKEN_INVALID');
      });

    const expiredToken = `reset-expired-${suffix}`;
    await redis.client.set(`password-reset:${expiredToken}`, user.id, 'EX', 1);
    await new Promise((resolve) => setTimeout(resolve, 1100));

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: expiredToken, newPassword: 'ExpiredPassword123!' })
      .expect(401)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.error?.code).toBe('TOKEN_INVALID');
      });
  });

  it('logout revokes the refresh token instead of allowing grace reuse', async () => {
    const suffix = Date.now().toString();
    const email = `auth-logout-${suffix}@example.com`;
    const phone = `+97792${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Logout Customer',
        email,
        phone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!', rememberMe: false })
      .expect(201);
    const refreshToken = (login.body.data ?? login.body).refreshToken;

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({ refreshToken })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401)
      .expect(({ body }: { body: AuthResponseBody }) => {
        expect(body.error?.code).toBe('REFRESH_TOKEN_INVALID');
      });
  });

  it('enforces authentication, role guards, forgot-password privacy, and login throttling', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

    await request(app.getHttpServer()).get('/api/v1/customers').expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: `unknown-${Date.now()}@example.com` })
      .expect(201);

    const suffix = Date.now().toString();
    const email = `throttled-${suffix}@example.com`;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'WrongPassword123!', rememberMe: false });
      if (attempt < 5) {
        expect([401, 429]).toContain(response.status);
      } else {
        expect(response.status).toBe(429);
      }
    }
  });
});
