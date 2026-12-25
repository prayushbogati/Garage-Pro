import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('Vehicles customer data ownership / IDOR (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let customerAToken: string;
  let customerBToken: string;
  let vehicleAId: string;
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

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password,
        rememberMe: false,
      })
      .expect(201);
    adminToken = (loginAdmin.body.data ?? loginAdmin.body).accessToken;

    const emailA = `idor-a-${suffix}@garagepro.local`;
    const phoneA = `+97798${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'IDOR Customer A',
        email: emailA,
        phone: phoneA,
        password,
        confirmPassword: password,
      })
      .expect(201);
    const loginA = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: emailA, password, rememberMe: false })
      .expect(201);
    customerAToken = (loginA.body.data ?? loginA.body).accessToken;

    const emailB = `idor-b-${suffix}@garagepro.local`;
    const phoneB = `+97797${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'IDOR Customer B',
        email: emailB,
        phone: phoneB,
        password,
        confirmPassword: password,
      })
      .expect(201);
    const loginB = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: emailB, password, rememberMe: false })
      .expect(201);
    customerBToken = (loginB.body.data ?? loginB.body).accessToken;

    const created = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        name: `IDOR Vehicle A ${suffix}`,
        type: 'MOTORBIKE',
        plateNumber: `BA IDOR ${suffix.slice(-6)} A`,
        brand: 'Bajaj',
        model: 'Pulsar',
      })
      .expect(201);
    vehicleAId = (created.body.data ?? created.body).id;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('customer B cannot read customer A vehicle', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(404)
      .expect(({ body }) => {
        expect(body.error.code).toBe('NOT_FOUND');
      });
  });

  it('customer B cannot update customer A vehicle', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({ name: 'tampered name' })
      .expect(404)
      .expect(({ body }) => {
        expect(body.error.code).toBe('NOT_FOUND');
      });
  });

  it('customer B cannot delete customer A vehicle', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(404)
      .expect(({ body }) => {
        expect(body.error.code).toBe('NOT_FOUND');
      });
  });

  it('customer B cannot read customer A vehicle service log', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/vehicles/${vehicleAId}/service-log`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(404)
      .expect(({ body }) => {
        expect(body.error.code).toBe('NOT_FOUND');
      });
  });

  it('customer B photo upload on customer A vehicle is rejected', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/vehicles/${vehicleAId}/photo`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .attach('photo', Buffer.from('fake'), 'photo.png')
      .expect(404)
      .expect(({ body }) => {
        expect(body.error.code).toBe('NOT_FOUND');
      });
  });

  it('customer A can read own vehicle', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).id).toBe(vehicleAId);
  });

  it('admin can read customer A vehicle (no IDOR for admins)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/vehicles/${vehicleAId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).id).toBe(vehicleAId);
  });

  it('customer B vehicle list does not expose customer A vehicle', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/vehicles')
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(200);
    const ids = (res.body.data as Array<{ id: string }>).map((v) => v.id);
    expect(ids).not.toContain(vehicleAId);
  });
});
