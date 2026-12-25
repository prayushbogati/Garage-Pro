import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { PrismaService } from '../src/infra/prisma/prisma.service';

describe('Phase 8 billing and manual payments (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let customerToken: string;
  let customerId: string;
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

    // Ensure tax is 0% for deterministic billing calculations in this test
    await prisma.db.garageSettings.update({
      where: { id: 1 },
      data: { taxPercent: 0 },
    });

    const suffix = Date.now().toString();
    const email = `phase8-${suffix}@garagepro.local`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: `Phase 8 Customer ${suffix}`,
        email,
        phone: `+97798${suffix.slice(-8)}`,
        password,
        confirmPassword: password,
      })
      .expect(201);
    const customerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password, rememberMe: false })
      .expect(201);
    customerToken = (customerLogin.body.data ?? customerLogin.body).accessToken;
    const customerUser = await prisma.db.user.findFirst({ where: { email } });
    const customerRecord = customerUser
      ? await prisma.db.customer.findUnique({ where: { userId: customerUser.id } })
      : null;
    if (!customerRecord) throw new Error('Phase 8 customer record missing');
    customerId = customerRecord.id;
  });

  afterAll(async () => {
    await app.close();
  });

  async function createDraftInvoice() {
    const customer = await prisma.db.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new Error('Seed customer missing');
    let vehicle = await prisma.db.vehicle.findFirst({ where: { customerId: customer.id } });
    if (!vehicle) {
      const suffix = Date.now().toString();
      vehicle = await prisma.db.vehicle.create({
        data: {
          code: `VEH-P8-${suffix}`,
          customerId: customer.id,
          name: 'Phase 8 Test Vehicle',
          type: 'MOTORBIKE',
          plateNumber: `BA P8 ${suffix.slice(-6)}`,
          brand: 'Test',
          model: 'Billing',
        },
      });
    }
    const admin = await prisma.db.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });
    if (!admin) throw new Error('Seed admin missing');
    const suffix = Date.now().toString();
    const requestRow = await prisma.db.serviceRequest.create({
      data: {
        code: `SRQ-P8-${suffix}`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: 'COMPLETED',
        title: 'Phase 8 Billing',
        completedAt: new Date(),
        createdById: admin.id,
      },
    });
    const invoice = await prisma.db.invoice.create({
      data: {
        code: `INV-P8-${suffix}`,
        serviceRequestId: requestRow.id,
        customerId: customer.id,
        status: 'DRAFT',
        subtotal: '100.00',
        discount: '0.00',
        tax: '0.00',
        total: '100.00',
        items: {
          create: {
            kind: 'OTHER',
            description: 'Phase 8 service',
            quantity: 1,
            unitPrice: '100.00',
            lineTotal: '100.00',
            sortOrder: 0,
          },
        },
      },
      include: { items: true },
    });
    return { invoice, customer };
  }

  it('edits and issues a DRAFT invoice, then records partial payments and pays once', async () => {
    const { invoice } = await createDraftInvoice();

    const edited = await request(app.getHttpServer())
      .patch(`/api/v1/invoices/${invoice.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ discount: 10 })
      .expect(200);
    expect(edited.body.data.discount).toBe('10.00');
    expect(edited.body.data.total).toBe('90.00');

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/issue`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dueDate: '2027-01-31T00:00:00.000Z' })
      .expect(201);

    const firstKey = `phase8-payment-${Date.now()}-1`;
    const first = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', firstKey)
      .send({
        amount: 40,
        method: 'CASH',
        reference: 'Cash 40',
        receivedAt: '2026-12-17T00:00:00.000Z',
      })
      .expect(201);
    expect(first.body.data.status).toBe('SUCCESS');

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', firstKey)
      .send({
        amount: 40,
        method: 'CASH',
        reference: 'Cash 40',
        receivedAt: '2026-12-17T00:00:00.000Z',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', firstKey)
      .send({ amount: 41, method: 'CASH', reference: 'Different body' })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
      });

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', `phase8-payment-${Date.now()}-2`)
      .send({ amount: 100, method: 'BANK_TRANSFER', reference: 'Exceeds balance' })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('PAYMENT_EXCEEDS_BALANCE');
      });

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', `phase8-payment-${Date.now()}-3`)
      .send({ amount: 50, method: 'CASH', reference: 'Cash final' })
      .expect(201);

    const paid = await request(app.getHttpServer())
      .get(`/api/v1/invoices/${invoice.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(paid.body.data.status).toBe('PAID');
    expect(paid.body.data.balance).toBe('0.00');

    await request(app.getHttpServer())
      .get(`/api/v1/invoices/${invoice.id}/receipt`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.downloadUrl).toContain('http');
      });

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', `phase8-payment-${Date.now()}-4`)
      .send({ amount: 1, method: 'CASH' })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('INVOICE_ALREADY_PAID');
      });
  });

  it('rejects DRAFT invoice payment and item edits after issue', async () => {
    const { invoice } = await createDraftInvoice();

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/record-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', `phase8-draft-${Date.now()}`)
      .send({ amount: 10, method: 'CASH' })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/issue`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/invoices/${invoice.id}/items/${invoice.items[0].id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ quantity: 2 })
      .expect(409)
      .expect(({ body }) => {
        expect(body.error.code).toBe('INVOICE_NOT_EDITABLE');
      });
  });

  it('supports customer dispute, ownership, summary, receipt, and exports', async () => {
    const { invoice, customer } = await createDraftInvoice();
    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/issue`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(201);

    const customerSession = await prisma.db.user.findFirst({
      where: { customer: { id: customer.id } },
    });
    expect(customerSession).not.toBeNull();

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/dispute`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Incorrect line item' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoice.id}/resolve-dispute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ISSUED', note: 'Adjusted and confirmed' })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/invoices/summary')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);

    const statement = await request(app.getHttpServer())
      .post('/api/v1/invoices/statement')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(201);
    expect(statement.body.data.jobId).toBeDefined();

    const ledger = await request(app.getHttpServer())
      .post('/api/v1/admin/payments/export')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    expect(ledger.body.data.jobId).toBeDefined();

    await request(app.getHttpServer())
      .get(`/api/v1/exports/${ledger.body.data.jobId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
