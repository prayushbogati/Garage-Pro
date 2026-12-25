import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { io as createClient } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { PrismaService } from '../src/infra/prisma/prisma.service';
import { User } from '@prisma/client';
import { RealtimeEvent } from '../src/infra/socket/realtime.events';

interface TestGlobals {
  __testEmails?: { customerEmail: string; mechanicEmail: string; pendingEmail: string };
  __testPhones?: { customerPhone: string; mechanicPhone: string; pendingPhone: string };
}

describe('Phase 9 dashboards notifications realtime (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let customerToken: string;
  let mechanicToken = '';
  let adminUser: User | null;
  let customerUser: User | null;
  let mechanicUser: User | null;
  let mechanicId: string;
  let vehicleId: string;
  let serviceRequestId = '';
  let customerId: string;
  let serverPort: number;
  jest.setTimeout(120000);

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
    await app.listen(0);
    const serverAddress = app.getHttpServer().address() as { port: number };
    serverPort = serverAddress.port;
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
    adminUser = await prisma.db.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' } });

    // Use unique suffix for this test run
    const suffix = Date.now().toString();
    const customerEmail = `customer-${suffix}@test.com`;
    const mechanicEmail = `mechanic-${suffix}@test.com`;
    const pendingEmail = `pending-${suffix}@test.com`;
    const phoneSuffix = suffix.slice(-8);
    const customerPhone = `+97798${phoneSuffix}`;
    const mechanicPhone = `+97797${phoneSuffix}`;
    const pendingPhone = `+97796${phoneSuffix}`;

    // Create a customer user
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'CUSTOMER',
        fullName: 'Test Customer',
        email: customerEmail,
        phone: customerPhone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);
    const custLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: customerEmail,
        password: 'Password123!',
        rememberMe: false,
      })
      .expect(201);
    customerToken = (custLogin.body.data ?? custLogin.body).accessToken;
    customerUser = await prisma.db.user.findFirst({ where: { email: customerEmail } });
    const customer = await prisma.db.customer.findFirst({ where: { userId: customerUser!.id } });
    customerId = customer?.id ?? '';

    // Create a vehicle for the customer
    const vehicle = await prisma.db.vehicle.create({
      data: {
        code: 'VEH-' + suffix.slice(-4),
        customerId,
        name: 'Test Vehicle',
        type: 'CAR',
        plateNumber: 'BA99TEST' + suffix.slice(-4),
        brand: 'TestBrand',
        model: 'TestModel',
      },
    });
    vehicleId = vehicle.id;

    // Create a mechanic user (admin creates, so status ACTIVE)
    await request(app.getHttpServer())
      .post('/api/v1/mechanics')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({
        name: 'Test Mechanic',
        email: mechanicEmail,
        phone: mechanicPhone,
      })
      .expect(201);
    mechanicUser = await prisma.db.user.findFirst({ where: { email: mechanicEmail } });
    const mechanic = await prisma.db.mechanic.findFirst({ where: { userId: mechanicUser!.id } });
    mechanicId = mechanic?.id ?? '';

    // Set mechanic password (simulating completed invite/set-password flow)
    const argon2 = await import('argon2');
    await prisma.db.user.update({
      where: { id: mechanicUser!.id },
      data: { passwordHash: await argon2.hash('Password123!') },
    });

    // Login as mechanic
    const mechLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: mechanicEmail,
        password: 'Password123!',
        rememberMe: false,
      })
      .expect(201);
    mechanicToken = (mechLogin.body.data ?? mechLogin.body).accessToken;

    // Create a service request for testing
    const sr = await request(app.getHttpServer())
      .post('/api/v1/service-requests')
      .set('Authorization', 'Bearer ' + customerToken)
      .send({
        vehicleId,
        catalogItemId: null,
        category: 'General Service',
        description: 'Test service request',
      })
      .expect(201);
    serviceRequestId = sr.body.data.id;

    // Admin approves the request
    await request(app.getHttpServer())
      .post('/api/v1/service-requests/' + serviceRequestId + '/approve')
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(200);

    // Admin assigns mechanic
    await request(app.getHttpServer())
      .post('/api/v1/service-requests/' + serviceRequestId + '/assign')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ mechanicId })
      .expect(200);

    // Store emails and phones for later use
    (global as TestGlobals).__testEmails = { customerEmail, mechanicEmail, pendingEmail };
    (global as TestGlobals).__testPhones = { customerPhone, mechanicPhone, pendingPhone };
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns admin dashboard counts matching database truth', async () => {
    const [customers, vehicles, mechanics, ongoing] = await Promise.all([
      prisma.db.customer.count(),
      prisma.db.vehicle.count(),
      prisma.db.mechanic.count(),
      prisma.db.serviceRequest.count({
        where: { status: { in: ['PENDING', 'APPROVED', 'IN_PROGRESS'] } },
      }),
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.data.counts.registeredCustomers).toBe(customers);
    expect(response.body.data.counts.registeredVehicles).toBe(vehicles);
    expect(response.body.data.counts.mechanics).toBe(mechanics);
    expect(response.body.data.counts.ongoingServices).toBe(ongoing);
  });

  it('returns customer dashboard with recent requests and status shortcuts', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/customer')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.data.recentRequests).toBeDefined();
    expect(response.body.data.shortcuts).toBeDefined();
    expect(response.body.data.shortcuts.pending).toBeDefined();
    expect(response.body.data.shortcuts.approved).toBeDefined();
    expect(response.body.data.shortcuts.inProgress).toBeDefined();
    expect(response.body.data.shortcuts.completed).toBeDefined();
    expect(response.body.data.shortcuts.cancelled).toBeDefined();
  });

  it('returns mechanic dashboard with task counts by status', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard/mechanic')
      .set('Authorization', `Bearer ${mechanicToken}`)
      .expect(200);

    expect(response.body.data.tasks).toBeDefined();
    expect(response.body.data.tasks.pending).toBeDefined();
    expect(response.body.data.tasks.inProgress).toBeDefined();
    expect(response.body.data.tasks.completed).toBeDefined();
    expect(response.body.data.tasks.cancelled).toBeDefined();
  });

  it('creates notification rows and supports read/read-all flows', async () => {
    if (!adminUser) throw new Error('Admin missing');

    const notification = await prisma.notification.create({
      data: {
        userId: adminUser.id,
        type: 'test.notification',
        title: 'Phase 9 test',
        body: 'Realtime notification test',
        data: { test: true },
      },
    });

    const list = await request(app.getHttpServer())
      .get('/api/v1/notifications?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);

    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
  });

  it('supports notification search', async () => {
    if (!adminUser) throw new Error('Admin missing');

    await prisma.notification.create({
      data: {
        userId: adminUser.id,
        type: 'searchable.test',
        title: 'Searchable notification',
        body: 'This should be found by search',
        data: { test: true },
      },
    });

    const list = await request(app.getHttpServer())
      .get('/api/v1/notifications?search=Searchable')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    expect(
      list.body.data.some((n: { title: string }) => n.title === 'Searchable notification'),
    ).toBe(true);
  });

  it('authenticates a Socket.IO client and joins the role room', async () => {
    const client = createClient(`http://127.0.0.1:${serverPort}/realtime`, {
      transports: ['websocket'],
      auth: { token: adminToken },
      reconnection: false,
      forceNew: true,
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Socket did not connect')), 5000);
      client.on('connect', () => {
        clearTimeout(timeout);
        resolve();
      });
      client.on('connect_error', (error: Error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });

    expect(client.connected).toBe(true);
    client.disconnect();
  });

  it('receives service_request.status_changed realtime event via Socket.IO', async () => {
    const mechClient = createClient(`http://127.0.0.1:${serverPort}/realtime`, {
      transports: ['websocket'],
      auth: { token: mechanicToken },
      reconnection: false,
      forceNew: true,
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Mechanic socket did not connect')), 5000);
      mechClient.on('connect', () => {
        clearTimeout(timeout);
        resolve();
      });
      mechClient.on('connect_error', (error: Error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });

    const adminClient = createClient(`http://127.0.0.1:${serverPort}/realtime`, {
      transports: ['websocket'],
      auth: { token: adminToken },
      reconnection: false,
      forceNew: true,
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Admin socket did not connect')), 5000);
      adminClient.on('connect', () => {
        clearTimeout(timeout);
        resolve();
      });
      adminClient.on('connect_error', (error: Error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });

    const mechEventPromise: Promise<RealtimeEvent<{ serviceRequestId: string; status: string }>> =
      new Promise((resolve) => {
        mechClient.on(
          'service_request.status_changed',
          (event: RealtimeEvent<{ serviceRequestId: string; status: string }>) => {
            resolve(event);
          },
        );
      });

    const adminEventPromise: Promise<RealtimeEvent<{ serviceRequestId: string; status: string }>> =
      new Promise((resolve) => {
        adminClient.on(
          'service_request.status_changed',
          (event: RealtimeEvent<{ serviceRequestId: string; status: string }>) => {
            resolve(event);
          },
        );
      });

    await request(app.getHttpServer())
      .patch(`/api/v1/service-requests/${serviceRequestId}/status`)
      .set('Authorization', `Bearer ${mechanicToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);

    const mechEvent: RealtimeEvent<{ serviceRequestId: string; status: string }> =
      await Promise.race([
        mechEventPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Mechanic event timeout')), 5000),
        ),
      ]);
    const adminEvent: RealtimeEvent<{ serviceRequestId: string; status: string }> =
      await Promise.race([
        adminEventPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Admin event timeout')), 5000),
        ),
      ]);

    expect(mechEvent).toBeDefined();
    expect(mechEvent.payload.serviceRequestId).toBe(serviceRequestId);
    expect(mechEvent.payload.status).toBe('IN_PROGRESS');
    expect(adminEvent).toBeDefined();
    expect(adminEvent.payload.serviceRequestId).toBe(serviceRequestId);
    expect(adminEvent.payload.status).toBe('IN_PROGRESS');

    mechClient.disconnect();
    adminClient.disconnect();
  });

  it('receives approval.approved realtime event when admin approves mechanic', async () => {
    const { pendingEmail } = (global as TestGlobals).__testEmails!;
    const { pendingPhone } = (global as TestGlobals).__testPhones!;
    // Create a new pending mechanic
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'MECHANIC',
        fullName: 'Pending Mechanic',
        email: pendingEmail,
        phone: pendingPhone,
        password: 'Password123!',
        confirmPassword: 'Password123!',
      })
      .expect(201);
    const pendingUser = await prisma.db.user.findFirst({ where: { email: pendingEmail } });

    const adminClient = createClient(`http://127.0.0.1:${serverPort}/realtime`, {
      transports: ['websocket'],
      auth: { token: adminToken },
      reconnection: false,
      forceNew: true,
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Admin socket did not connect')), 5000);
      adminClient.on('connect', () => {
        clearTimeout(timeout);
        resolve();
      });
      adminClient.on('connect_error', (error: Error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });

    const approvalEventPromise: Promise<RealtimeEvent<{ userId: string; code: string }>> =
      new Promise((resolve) => {
        adminClient.on(
          'approval.approved',
          (event: RealtimeEvent<{ userId: string; code: string }>) => {
            resolve(event);
          },
        );
      });

    await request(app.getHttpServer())
      .post(`/api/v1/admin/approvals/${pendingUser!.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const approvalEvent: RealtimeEvent<{ userId: string; code: string }> = await Promise.race([
      approvalEventPromise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Approval event timeout')), 5000),
      ),
    ]);

    expect(approvalEvent).toBeDefined();
    expect(approvalEvent.payload.userId).toBe(pendingUser!.id);
    expect(approvalEvent.payload.code).toBe(pendingUser!.code);

    adminClient.disconnect();
  });
});
