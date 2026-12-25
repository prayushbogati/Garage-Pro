import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';

describe('Full end-to-end flow (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let customerToken: string;
  let mechanicToken: string;
  let productId: string;
  let serviceId: string;
  let vehicleId: string;
  let requestId: string;
  let invoiceId: string;
  let invoiceTotal: string;
  let mechanicId: string;
  let base: ReturnType<INestApplication['getHttpServer']>;
  jest.setTimeout(90000);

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
    base = app.getHttpServer();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password';
  const suffix = Date.now().toString();
  const customerEmail = `fullflow-${suffix}@garagepro.local`;
  const customerPhone = `+97798${suffix.slice(-8)}`;

  it('admin logs in', async () => {
    const res = await request(base)
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password,
        rememberMe: false,
      })
      .expect(201);
    adminToken = (res.body.data ?? res.body).accessToken;
    expect(adminToken).toBeDefined();
  });

  it('customer signs up and logs in', async () => {
    await request(base)
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: `Full Flow Customer ${suffix}`,
        email: customerEmail,
        phone: customerPhone,
        password,
        confirmPassword: password,
      })
      .expect(201);

    const res = await request(base)
      .post('/api/v1/auth/login')
      .send({ email: customerEmail, password, rememberMe: false })
      .expect(201);
    customerToken = (res.body.data ?? res.body).accessToken;
    expect(customerToken).toBeDefined();
  });

  it('customer adds a vehicle', async () => {
    const res = await request(base)
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: `Full Flow Vehicle ${suffix}`,
        type: 'MOTORBIKE',
        plateNumber: `BA FF ${suffix.slice(-6)}`,
        brand: 'Bajaj',
        model: 'Pulsar',
      })
      .expect(201);
    vehicleId = (res.body.data ?? res.body).id;
    expect(vehicleId).toBeDefined();
  });

  it('admin finds an active service catalog item', async () => {
    const res = await request(base)
      .get('/api/v1/catalog?type=SERVICE')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const service = (res.body.data as Array<{ id: string }>)[0];
    expect(service).toBeDefined();
    serviceId = service.id;
  });

  it('admin adds a product to the catalog', async () => {
    const res = await request(base)
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'PRODUCT',
        name: `Full Flow Product ${suffix}`,
        description: 'Oil filter for full flow test',
        price: 500,
        lowStockThreshold: 5,
      })
      .expect(201);
    productId = (res.body.data ?? res.body).id;
    expect(productId).toBeDefined();
  });

  it('admin receives +20 stock for the product', async () => {
    const res = await request(base)
      .post(`/api/v1/catalog/${productId}/stock/receive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 20 })
      .expect(201);
    expect((res.body.data ?? res.body).stockQty).toBe(20);
  });

  it('customer requests service', async () => {
    const res = await request(base)
      .post('/api/v1/service-requests')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', `ff-sr-${suffix}`)
      .send({ vehicleId, catalogItemId: serviceId })
      .expect(201);
    expect((res.body.data ?? res.body).status).toBe('PENDING');
    requestId = (res.body.data ?? res.body).id;
    expect(requestId).toBeDefined();
  });

  it('admin approves the service request', async () => {
    await request(base)
      .post(`/api/v1/service-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('admin lists mechanics and assigns suman', async () => {
    const res = await request(base)
      .get('/api/v1/mechanics?status=active')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const mechanics = res.body.data as Array<{
      id: string;
      code: string;
      status: string;
    }>;
    const suman = mechanics.find((m) => m.code === 'MCH-0101');
    expect(suman).toBeDefined();
    mechanicId = suman!.id;

    await request(base)
      .post(`/api/v1/service-requests/${requestId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ mechanicId })
      .expect(200);
  });

  it('mechanic logs in', async () => {
    const res = await request(base)
      .post('/api/v1/auth/login')
      .send({ email: 'suman@garagepro.local', password, rememberMe: false })
      .expect(201);
    mechanicToken = (res.body.data ?? res.body).accessToken;
    expect(mechanicToken).toBeDefined();
  });

  it('mechanic starts the request', async () => {
    const res = await request(base)
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'IN_PROGRESS', mechanicNotes: 'Started in bay' })
      .expect(200);
    expect((res.body.data ?? res.body).status).toBe('IN_PROGRESS');
  });

  it('mechanic adds one part (consumes stock)', async () => {
    const res = await request(base)
      .post(`/api/v1/service-requests/${requestId}/items`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ catalogItemId: productId, quantity: 1 })
      .expect(201);
    expect((res.body.data ?? res.body).items.length).toBeGreaterThanOrEqual(1);
  });

  it('mechanic completes the request and an invoice draft exists', async () => {
    const res = await request(base)
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'COMPLETED' })
      .expect(200);
    expect((res.body.data ?? res.body).status).toBe('COMPLETED');
    expect((res.body.data ?? res.body).invoice).not.toBeNull();
    expect((res.body.data ?? res.body).invoice.status).toBe('DRAFT');
    invoiceId = (res.body.data ?? res.body).invoice.id;
    expect(invoiceId).toBeDefined();
  });

  it('admin confirms the invoice draft exists', async () => {
    const res = await request(base)
      .get(`/api/v1/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).invoice.id).toBe(invoiceId);
    expect((res.body.data ?? res.body).invoice.status).toBe('DRAFT');
  });

  it('admin reads the invoice total', async () => {
    const res = await request(base)
      .get(`/api/v1/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).status).toBe('DRAFT');
    invoiceTotal = (res.body.data ?? res.body).total;
    expect(invoiceTotal).toBeDefined();
  });

  it('admin issues the invoice', async () => {
    const res = await request(base)
      .post(`/api/v1/invoices/${invoiceId}/issue`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dueDate: '2027-01-31T00:00:00.000Z' })
      .expect(201);
    expect((res.body.data ?? res.body).status).toBe('ISSUED');
  });

  it('admin records a payment for the full amount', async () => {
    const idempotencyKey = `ff-payment-${suffix}`;
    const res = await request(base)
      .post(`/api/v1/invoices/${invoiceId}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        amount: Number(invoiceTotal),
        method: 'CASH',
        reference: 'Cash full',
        receivedAt: '2026-12-25T00:00:00.000Z',
      })
      .expect(201);
    expect((res.body.data ?? res.body).status).toBe('SUCCESS');
    expect((res.body.data ?? res.body).amount).toBe(invoiceTotal);
  });

  it('invoice is PAID with zero balance', async () => {
    const res = await request(base)
      .get(`/api/v1/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).status).toBe('PAID');
    expect((res.body.data ?? res.body).balance).toBe('0.00');
  });

  it('stock balance equals SUM of movements', async () => {
    const item = await request(base)
      .get(`/api/v1/catalog/${productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const stockQty = (item.body.data ?? item.body).stockQty;

    const movements = await request(base)
      .get(`/api/v1/catalog/${productId}/stock/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const list = movements.body.data as Array<{ quantityDelta: number }>;
    const sum = list.reduce((acc, m) => acc + m.quantityDelta, 0);
    expect(sum).toBe(stockQty);
    expect(stockQty).toBe(19); // 20 received - 1 used
  });

  it('customer sees the invoice', async () => {
    const res = await request(base)
      .get(`/api/v1/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).id).toBe(invoiceId);
    expect((res.body.data ?? res.body).status).toBe('PAID');
  });

  it('customer sees the receipt', async () => {
    const res = await request(base)
      .get(`/api/v1/invoices/${invoiceId}/receipt`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect((res.body.data ?? res.body).downloadUrl).toContain('http');
  });
});
