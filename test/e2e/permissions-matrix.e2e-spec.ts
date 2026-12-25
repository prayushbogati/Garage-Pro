import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../../src/common/interceptors/response.interceptor';
import { PrismaService } from '../../src/infra/prisma/prisma.service';

describe('Permissions role x endpoint matrix (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let customerToken: string;
  let mechanicToken: string;
  let prisma: PrismaService;
  let vehicleId: string;
  let catalogId: string;
  let requestId: string;
  let invoiceId: string;
  jest.setTimeout(90000);

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-this-development-password';
  const suffix = Date.now().toString();

  // forbiddenRoles = roles that the RolesGuard rejects with 403 on this route.
  // Empty array = open to every authenticated role. public = true means no token is required.
  const MATRIX: Array<{
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
    path: string;
    forbiddenRoles: Array<'CUSTOMER' | 'MECHANIC' | 'ADMIN'>;
    public: boolean;
  }> = [
    // auth (public)
    { method: 'POST', path: '/auth/signup', forbiddenRoles: [], public: true },
    { method: 'POST', path: '/auth/login', forbiddenRoles: [], public: true },
    { method: 'POST', path: '/auth/forgot-password', forbiddenRoles: [], public: true },
    // vehicles
    { method: 'GET', path: '/vehicles', forbiddenRoles: [], public: false },
    { method: 'POST', path: '/vehicles', forbiddenRoles: [], public: false },
    { method: 'GET', path: `/vehicles/${'VEHICLE_ID'}`, forbiddenRoles: [], public: false },
    {
      method: 'GET',
      path: '/vehicles/stats',
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    // catalog
    { method: 'GET', path: '/catalog', forbiddenRoles: [], public: false },
    { method: 'POST', path: '/catalog', forbiddenRoles: ['CUSTOMER', 'MECHANIC'], public: false },
    { method: 'GET', path: `/catalog/${'CATALOG_ID'}`, forbiddenRoles: [], public: false },
    {
      method: 'POST',
      path: `/catalog/${'CATALOG_ID'}/stock/receive`,
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    // service requests
    { method: 'GET', path: '/service-requests', forbiddenRoles: ['MECHANIC'], public: false },
    {
      method: 'POST',
      path: '/service-requests',
      forbiddenRoles: ['MECHANIC', 'ADMIN'],
      public: false,
    },
    { method: 'GET', path: `/service-requests/${'REQUEST_ID'}`, forbiddenRoles: [], public: false },
    {
      method: 'POST',
      path: `/service-requests/${'REQUEST_ID'}/approve`,
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    {
      method: 'POST',
      path: `/service-requests/${'REQUEST_ID'}/assign`,
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    {
      method: 'POST',
      path: `/service-requests/${'REQUEST_ID'}/cancel`,
      forbiddenRoles: ['MECHANIC'],
      public: false,
    },
    {
      method: 'PATCH',
      path: `/service-requests/${'REQUEST_ID'}/status`,
      forbiddenRoles: ['CUSTOMER'],
      public: false,
    },
    {
      method: 'POST',
      path: `/service-requests/${'REQUEST_ID'}/items`,
      forbiddenRoles: ['CUSTOMER'],
      public: false,
    },
    {
      method: 'GET',
      path: '/service-requests/mechanic/tasks',
      forbiddenRoles: ['CUSTOMER', 'ADMIN'],
      public: false,
    },
    // invoices
    { method: 'GET', path: '/invoices', forbiddenRoles: ['MECHANIC'], public: false },
    {
      method: 'GET',
      path: '/invoices/summary',
      forbiddenRoles: ['MECHANIC', 'ADMIN'],
      public: false,
    },
    {
      method: 'GET',
      path: `/invoices/${'INVOICE_ID'}`,
      forbiddenRoles: ['MECHANIC'],
      public: false,
    },
    {
      method: 'GET',
      path: `/invoices/${'INVOICE_ID'}/receipt`,
      forbiddenRoles: ['MECHANIC'],
      public: false,
    },
    {
      method: 'POST',
      path: `/invoices/${'INVOICE_ID'}/dispute`,
      forbiddenRoles: ['MECHANIC', 'ADMIN'],
      public: false,
    },
    {
      method: 'PATCH',
      path: `/invoices/${'INVOICE_ID'}`,
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    {
      method: 'POST',
      path: `/invoices/${'INVOICE_ID'}/issue`,
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    {
      method: 'POST',
      path: `/invoices/${'INVOICE_ID'}/record-payment`,
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    // dashboard
    {
      method: 'GET',
      path: '/dashboard/admin',
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    {
      method: 'GET',
      path: '/dashboard/customer',
      forbiddenRoles: ['MECHANIC', 'ADMIN'],
      public: false,
    },
    {
      method: 'GET',
      path: '/dashboard/mechanic',
      forbiddenRoles: ['CUSTOMER', 'ADMIN'],
      public: false,
    },
    // settings
    {
      method: 'GET',
      path: '/settings/garage',
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    {
      method: 'PUT',
      path: '/settings/garage',
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    // notifications
    { method: 'GET', path: '/notifications', forbiddenRoles: [], public: false },
    // me / profile
    { method: 'GET', path: '/me/profile', forbiddenRoles: [], public: false },
    { method: 'PATCH', path: '/me/profile', forbiddenRoles: [], public: false },
    // admins
    { method: 'POST', path: '/admins', forbiddenRoles: ['CUSTOMER', 'MECHANIC'], public: false },
    { method: 'GET', path: '/admins', forbiddenRoles: ['CUSTOMER', 'MECHANIC'], public: false },
    // mechanics
    { method: 'GET', path: '/mechanics', forbiddenRoles: ['CUSTOMER', 'MECHANIC'], public: false },
    {
      method: 'GET',
      path: '/mechanics/availability',
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
    // approvals
    {
      method: 'GET',
      path: '/admin/approvals',
      forbiddenRoles: ['CUSTOMER', 'MECHANIC'],
      public: false,
    },
  ];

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

    const loginAdmin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@garagepro.local',
        password,
        rememberMe: false,
      })
      .expect(201);
    adminToken = (loginAdmin.body.data ?? loginAdmin.body).accessToken;

    const custEmail = `pm-cust-${suffix}@garagepro.local`;
    const custPhone = `+97794${suffix.slice(-8)}`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'PM Customer',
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

    // create resources for parameterized routes
    const v = await request(app.getHttpServer())
      .post('/api/v1/vehicles')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: `PM Vehicle ${suffix}`,
        type: 'MOTORBIKE',
        plateNumber: `BA PM ${suffix.slice(-6)}`,
        brand: 'Bajaj',
        model: 'Pulsar',
      })
      .expect(201);
    vehicleId = (v.body.data ?? v.body).id;

    const c = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'PRODUCT',
        name: `PM Catalog ${suffix}`,
        description: 'permissions matrix catalog',
        price: 50,
        lowStockThreshold: 3,
      })
      .expect(201);
    catalogId = (c.body.data ?? c.body).id;

    const svc = await request(app.getHttpServer())
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'SERVICE',
        name: `PM Service ${suffix}`,
        description: 'service for matrix',
        price: 100,
        estimatedMinutes: 60,
      })
      .expect(201);
    const sreq = await request(app.getHttpServer())
      .post('/api/v1/service-requests')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ vehicleId, catalogItemId: svc.body.data.id })
      .expect(201);
    requestId = (sreq.body.data ?? sreq.body).id;

    await request(app.getHttpServer())
      .post(`/api/v1/service-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const mechanic = await prisma.db.mechanic.findFirst({ where: { code: 'MCH-0101' } });
    await request(app.getHttpServer())
      .post(`/api/v1/service-requests/${requestId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ mechanicId: mechanic!.id })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'COMPLETED' })
      .expect(200);
    const inv = await request(app.getHttpServer())
      .get(`/api/v1/service-requests/${requestId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    invoiceId = (inv.body.data ?? inv.body).invoice.id;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it.each(MATRIX)(
    'route $method $path: forbidden roles get 403, others do not',
    async ({ method, path, forbiddenRoles, public: isPublic }) => {
      const realPath = path
        .replace('VEHICLE_ID', vehicleId)
        .replace('CATALOG_ID', catalogId)
        .replace('REQUEST_ID', requestId)
        .replace('INVOICE_ID', invoiceId);
      const url = `/api/v1${realPath}`;

      // Test-agent method dispatch; HTTP methods are well known so this cast is safe in tests.
      const agent = request(app.getHttpServer()) as unknown as {
        get: (u: string) => request.Test;
        post: (u: string) => request.Test;
        patch: (u: string) => request.Test;
        delete: (u: string) => request.Test;
        put: (u: string) => request.Test;
      };
      const tokens: Record<string, string | undefined> = {
        PUBLIC: undefined,
        CUSTOMER: customerToken,
        MECHANIC: mechanicToken,
        ADMIN: adminToken,
      };

      for (const role of ['PUBLIC', 'CUSTOMER', 'MECHANIC', 'ADMIN'] as const) {
        const token = tokens[role];
        let req = agent[method.toLowerCase() as keyof typeof agent](url);
        if (token) req = req.set('Authorization', `Bearer ${token}`);
        if (method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE') {
          req = req.send({});
        }

        const res = await req;

        if (role === 'PUBLIC') {
          if (isPublic) {
            expect(res.status).not.toBe(401);
          } else {
            expect(res.status).toBe(401);
          }
        } else if (forbiddenRoles.includes(role)) {
          expect(res.status).toBe(403);
        } else {
          expect(res.status).not.toBe(403);
        }
      }
    },
  );
});
