import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { CodeSequenceService } from '../src/common/code-sequence/code-sequence.service';
import { PrismaService } from '../src/infra/prisma/prisma.service';

describe('Phase 1 database foundations (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let codes: CodeSequenceService;

  jest.setTimeout(60000);

  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://garage:garage@127.0.0.1:5432/garage_pro';
    process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    codes = app.get(CodeSequenceService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('allocates unique codes concurrently', async () => {
    await prisma.codeSequence.upsert({
      where: { key: 'INV' },
      create: { key: 'INV', value: 5000 },
      update: { value: 5000 },
    });

    const allocated = await Promise.all(
      Array.from({ length: 20 }, () => prisma.$transaction((tx) => codes.next(tx, 'INV'))),
    );

    expect(new Set(allocated.map((entry) => entry.code)).size).toBe(20);
  });

  it('allows an active user email and phone to be reused after soft delete', async () => {
    const suffix = Date.now().toString();
    const first = await prisma.user.create({
      data: {
        code: `USR-TEST-${suffix}-A`,
        role: 'CUSTOMER',
        status: 'ACTIVE',
        fullName: 'First User',
        email: `reuse-${suffix}@example.com`,
        phone: `+97798${suffix.slice(-8)}`,
        profileComplete: true,
      },
    });

    await prisma.db.user.update({
      where: { id: first.id },
      data: { deletedAt: new Date() },
    });

    expect(await prisma.db.user.findUnique({ where: { id: first.id } })).toBeNull();

    await expect(
      prisma.user.create({
        data: {
          code: `USR-TEST-${suffix}-B`,
          role: 'CUSTOMER',
          status: 'ACTIVE',
          fullName: 'Second User',
          email: first.email,
          phone: first.phone,
          profileComplete: true,
        },
      }),
    ).resolves.toBeDefined();
  });

  it('allows a vehicle plate to be reused after soft delete', async () => {
    const suffix = Date.now().toString();
    const customer = await prisma.customer.create({
      data: {
        code: `CUS-TEST-${suffix}`,
        name: 'Plate Test Customer',
        phone: `+97797${suffix.slice(-8)}`,
        isActive: true,
      },
    });

    const plate = `BA TEST ${suffix.slice(-6)}`;
    const vehicle = await prisma.vehicle.create({
      data: {
        code: `VEH-TEST-${suffix}-A`,
        customerId: customer.id,
        name: 'Plate Test Vehicle',
        type: 'MOTORBIKE',
        plateNumber: plate,
        brand: 'Test',
        model: 'Test',
      },
    });

    await prisma.db.vehicle.update({
      where: { id: vehicle.id },
      data: { deletedAt: new Date() },
    });

    await expect(
      prisma.vehicle.create({
        data: {
          code: `VEH-TEST-${suffix}-B`,
          customerId: customer.id,
          name: 'Replacement Vehicle',
          type: 'MOTORBIKE',
          plateNumber: plate,
          brand: 'Test',
          model: 'Test',
        },
      }),
    ).resolves.toBeDefined();
  });

  it('rejects invalid stock, movement, invoice, and payment invariants', async () => {
    const suffix = Date.now().toString();
    const actor = await prisma.user.create({
      data: {
        code: `USR-CONSTRAINT-${suffix}`,
        role: 'ADMIN',
        status: 'ACTIVE',
        fullName: 'Constraint Test Admin',
        email: `constraint-${suffix}@example.com`,
        profileComplete: true,
      },
    });
    const product = await prisma.catalogItem.create({
      data: {
        type: 'PRODUCT',
        name: `Constraint Product ${suffix}`,
        description: 'Constraint test',
        price: '100.00',
        stockQty: 10,
        stockStatus: 'IN_STOCK',
        isActive: true,
      },
    });

    await expect(
      prisma.catalogItem.update({
        where: { id: product.id },
        data: { stockQty: -1 },
      }),
    ).rejects.toBeDefined();

    await expect(
      prisma.stockMovement.create({
        data: {
          id: `stock-zero-${suffix}`,
          catalogItemId: product.id,
          type: 'ADJUSTMENT',
          quantityDelta: 0,
          balanceAfter: 10,
          reason: 'constraint test',
          createdById: actor.id,
        },
      }),
    ).rejects.toBeDefined();

    const movement = await prisma.stockMovement.create({
      data: {
        id: `stock-valid-${suffix}`,
        catalogItemId: product.id,
        type: 'ADJUSTMENT',
        quantityDelta: 1,
        balanceAfter: 11,
        reason: 'constraint test',
        createdById: actor.id,
      },
    });
    await expect(
      prisma.stockMovement.update({
        where: { id: movement.id },
        data: { quantityDelta: 2 },
      }),
    ).rejects.toBeDefined();

    const customer = await prisma.customer.create({
      data: {
        code: `CUS-CONSTRAINT-${suffix}`,
        name: 'Constraint Customer',
        phone: `+97796${suffix.slice(-8)}`,
      },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        code: `VEH-CONSTRAINT-${suffix}`,
        customerId: customer.id,
        name: 'Constraint Vehicle',
        type: 'MOTORBIKE',
        plateNumber: `BA TEST ${suffix.slice(-6)}`,
        brand: 'Test',
        model: 'Test',
      },
    });
    const serviceRequest = await prisma.serviceRequest.create({
      data: {
        code: `SRQ-CONSTRAINT-${suffix}`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: 'PENDING',
        title: 'Constraint Test',
        createdById: actor.id,
      },
    });
    const invoice = await prisma.invoice.create({
      data: {
        code: `INV-CONSTRAINT-${suffix}`,
        serviceRequestId: serviceRequest.id,
        customerId: customer.id,
        status: 'DRAFT',
        subtotal: '100.00',
        discount: '0.00',
        tax: '0.00',
        total: '100.00',
      },
    });

    await expect(
      prisma.invoiceItem.create({
        data: {
          id: `invoice-item-zero-${suffix}`,
          invoiceId: invoice.id,
          kind: 'OTHER',
          description: 'invalid',
          quantity: 0,
          unitPrice: '0.00',
          lineTotal: '0.00',
        },
      }),
    ).rejects.toBeDefined();

    const validItem = await prisma.invoiceItem.create({
      data: {
        id: `invoice-item-valid-${suffix}`,
        invoiceId: invoice.id,
        kind: 'OTHER',
        description: 'valid',
        quantity: 1,
        unitPrice: '100.00',
        lineTotal: '100.00',
      },
    });
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: 'ISSUED', issuedAt: new Date() },
    });
    await expect(
      prisma.invoiceItem.update({
        where: { id: validItem.id },
        data: { quantity: 2 },
      }),
    ).rejects.toBeDefined();

    await expect(
      prisma.payment.create({
        data: {
          id: `payment-zero-${suffix}`,
          invoiceId: invoice.id,
          provider: 'CASH',
          status: 'SUCCESS',
          amount: '0.00',
        },
      }),
    ).rejects.toBeDefined();

    await prisma.user.update({
      where: { id: actor.id },
      data: { deletedAt: new Date(), status: 'SUSPENDED' },
    });
  });
});
