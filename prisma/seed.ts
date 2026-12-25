/* eslint-disable no-console */

import argon2 from 'argon2';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required to run the Phase 1 seed`);
  }
  return value;
}

async function hashSeedPassword(): Promise<string> {
  return argon2.hash(requiredEnv('BOOTSTRAP_ADMIN_PASSWORD'));
}

async function upsertCodeSequences(tx: Prisma.TransactionClient): Promise<void> {
  const seeds: Array<[string, number]> = [
    ['USR', 2100],
    ['CUS', 1100],
    ['VEH', 200],
    ['MCH', 200],
    ['INV', 8500],
    ['SRQ', 200],
  ];
  for (const [key, value] of seeds) {
    await tx.codeSequence.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
  }
}

async function applyOpeningBalance(
  tx: Prisma.TransactionClient,
  input: {
    catalogItemId: string;
    quantity: number;
    createdById: string;
  },
): Promise<void> {
  await tx.$executeRaw`
    UPDATE "CatalogItem"
    SET "stockQty" = "stockQty" + ${input.quantity},
        "stockStatus" = CASE
          WHEN "stockQty" + ${input.quantity} = 0 THEN 'OUT_OF_STOCK'::"StockStatus"
          WHEN "lowStockThreshold" IS NOT NULL
            AND "stockQty" + ${input.quantity} <= "lowStockThreshold"
          THEN 'LOW_STOCK'::"StockStatus"
          ELSE 'IN_STOCK'::"StockStatus"
        END
    WHERE "id" = ${input.catalogItemId}
      AND "type" = 'PRODUCT'
  `;

  const item = await tx.catalogItem.findUniqueOrThrow({
    where: { id: input.catalogItemId },
  });

  await tx.stockMovement.create({
    data: {
      catalogItemId: input.catalogItemId,
      type: 'OPENING_BALANCE',
      quantityDelta: input.quantity,
      balanceAfter: item.stockQty ?? 0,
      createdById: input.createdById,
      idempotencyKey: `opening:${input.catalogItemId}`,
    },
  });
}

export async function bootstrapAdmin(): Promise<void> {
  const fullName = requiredEnv('BOOTSTRAP_ADMIN_FULL_NAME');
  const email = requiredEnv('BOOTSTRAP_ADMIN_EMAIL').trim().toLowerCase();
  const passwordHash = await hashSeedPassword();

  await prisma.$transaction(async (tx) => {
    await tx.user.upsert({
      where: { code: 'USR-1001' },
      create: {
        code: 'USR-1001',
        role: 'ADMIN',
        status: 'ACTIVE',
        fullName,
        email,
        profileComplete: true,
        passwordHash,
      },
      update: {
        role: 'ADMIN',
        status: 'ACTIVE',
        deletedAt: null,
        fullName,
        email,
        profileComplete: true,
        passwordHash,
      },
    });
  });

  await prisma.$disconnect();
}

export async function seed(): Promise<void> {
  const passwordHash = await hashSeedPassword();

  await prisma.$transaction(
    async (tx) => {
      await upsertCodeSequences(tx);

      const adminEmail = requiredEnv('BOOTSTRAP_ADMIN_EMAIL').trim().toLowerCase();
      const admin = await tx.user.upsert({
        where: { code: 'USR-1001' },
        create: {
          code: 'USR-1001',
          role: 'ADMIN',
          status: 'ACTIVE',
          fullName: requiredEnv('BOOTSTRAP_ADMIN_FULL_NAME'),
          email: adminEmail,
          profileComplete: true,
          passwordHash,
        },
        update: {
          role: 'ADMIN',
          status: 'ACTIVE',
          deletedAt: null,
          fullName: requiredEnv('BOOTSTRAP_ADMIN_FULL_NAME'),
          email: adminEmail,
          profileComplete: true,
          passwordHash,
        },
      });

      await tx.garageSettings.upsert({
        where: { id: 1 },
        create: {
          id: 1,
          garageName: 'Garage Pro',
          panNumber: '000000000',
          hotlinePhone: '+9779800000000',
          city: 'Kathmandu',
          streetAddress: 'Kathmandu, Nepal',
          defaultDueDays: 7,
          taxPercent: 0,
        },
        update: {},
      });

      const activeMechanics: Array<{
        userCode: string;
        mechanicCode: string;
        name: string;
        email: string;
        phone: string;
        bay: string;
      }> = [
        {
          userCode: 'USR-1011',
          mechanicCode: 'MCH-0101',
          name: 'Suman Shrestha',
          email: 'suman@garagepro.local',
          phone: '+9779800000111',
          bay: 'Bay 1',
        },
        {
          userCode: 'USR-1012',
          mechanicCode: 'MCH-0102',
          name: 'Ritika Gurung',
          email: 'ritika@garagepro.local',
          phone: '+9779800000112',
          bay: 'Bay 2',
        },
        {
          userCode: 'USR-1013',
          mechanicCode: 'MCH-0103',
          name: 'Anil Thapa',
          email: 'anil@garagepro.local',
          phone: '+9779800000113',
          bay: 'Bay 3',
        },
      ];

      for (const mechanic of activeMechanics) {
        const user = await tx.user.upsert({
          where: { code: mechanic.userCode },
          create: {
            code: mechanic.userCode,
            role: 'MECHANIC',
            status: 'ACTIVE',
            fullName: mechanic.name,
            email: mechanic.email,
            phone: mechanic.phone,
            profileComplete: true,
            passwordHash,
          },
          update: {},
        });
        await tx.mechanic.upsert({
          where: { code: mechanic.mechanicCode },
          create: {
            code: mechanic.mechanicCode,
            userId: user.id,
            bay: mechanic.bay,
            isOnDuty: true,
          },
          update: { bay: mechanic.bay, isOnDuty: true },
        });
      }

      for (let index = 1; index <= 5; index += 1) {
        await tx.user.upsert({
          where: { code: `USR-20${String(index).padStart(2, '0')}` },
          create: {
            code: `USR-20${String(index).padStart(2, '0')}`,
            role: 'MECHANIC',
            status: 'PENDING_APPROVAL',
            fullName: `Pending Mechanic ${index}`,
            email: `pending.mechanic${index}@garagepro.local`,
            phone: `+97798000002${String(index).padStart(2, '0')}`,
            profileComplete: true,
            passwordHash,
          },
          update: {},
        });
      }

      const customers = [];
      for (let index = 1; index <= 10; index += 1) {
        const customer = await tx.customer.upsert({
          where: { code: `CUS-${String(1000 + index).padStart(4, '0')}` },
          create: {
            code: `CUS-${String(1000 + index).padStart(4, '0')}`,
            kind: 'INDIVIDUAL',
            name: `Customer ${index}`,
            phone: `+9779800001${String(index).padStart(3, '0')}`,
            email: `customer${index}@garagepro.local`,
            city: 'Kathmandu',
            address: `Kathmandu Address ${index}`,
            isActive: true,
          },
          update: {},
        });
        customers.push(customer);

        await tx.vehicle.upsert({
          where: { code: `VEH-${String(100 + index).padStart(4, '0')}` },
          create: {
            code: `VEH-${String(100 + index).padStart(4, '0')}`,
            customerId: customer.id,
            name: `Demo Vehicle ${index}`,
            type: index % 3 === 0 ? 'CAR' : 'MOTORBIKE',
            plateNumber: `BA 1${index} JA ${1000 + index}`,
            brand: index % 3 === 0 ? 'Toyota' : 'Bajaj',
            model: index % 3 === 0 ? 'Corolla' : 'Pulsar',
            modelYear: 2018 + (index % 7),
          },
          update: {},
        });
      }

      const catalogDefinitions: Array<{
        name: string;
        type: 'PRODUCT' | 'SERVICE';
        price: string;
        stock: number;
      }> = [
        { name: 'Motul 20W50', type: 'PRODUCT', price: '1850.00', stock: 30 },
        { name: 'Bosch Oil Filter', type: 'PRODUCT', price: '850.00', stock: 20 },
        { name: 'Brembo Brake Pads', type: 'PRODUCT', price: '3200.00', stock: 15 },
        { name: 'NGK Iridium Plugs', type: 'PRODUCT', price: '1450.00', stock: 18 },
        { name: 'Castrol GTX 10W40', type: 'PRODUCT', price: '2100.00', stock: 24 },
        { name: 'Michelin Tyre 17 inch', type: 'PRODUCT', price: '7800.00', stock: 12 },
        { name: 'Yamalube Chain Lube', type: 'PRODUCT', price: '650.00', stock: 40 },
        { name: 'Bosch Battery 12V', type: 'PRODUCT', price: '8500.00', stock: 8 },
        { name: 'DOT4 Brake Fluid', type: 'PRODUCT', price: '550.00', stock: 25 },
        { name: 'Air Filter', type: 'PRODUCT', price: '950.00', stock: 22 },
        { name: 'Spark Plug Wrench', type: 'PRODUCT', price: '1200.00', stock: 10 },
        { name: 'Engine Oil & Filter Flush', type: 'SERVICE', price: '2500.00', stock: 0 },
        { name: 'Laser Wheel Alignment', type: 'SERVICE', price: '1800.00', stock: 0 },
        { name: 'OBD-II Scan', type: 'SERVICE', price: '1200.00', stock: 0 },
        { name: 'General Motorcycle Service', type: 'SERVICE', price: '2200.00', stock: 0 },
        { name: 'Full Car Service', type: 'SERVICE', price: '6500.00', stock: 0 },
        { name: 'Brake Inspection', type: 'SERVICE', price: '800.00', stock: 0 },
        { name: 'Battery Diagnostic', type: 'SERVICE', price: '600.00', stock: 0 },
        { name: 'Chain Adjustment', type: 'SERVICE', price: '450.00', stock: 0 },
        { name: 'AC Performance Check', type: 'SERVICE', price: '1500.00', stock: 0 },
      ];

      const catalogItems = [];
      for (let index = 0; index < catalogDefinitions.length; index += 1) {
        const definition = catalogDefinitions[index];
        const item = await tx.catalogItem.upsert({
          where: { id: `seed-catalog-${String(index + 1).padStart(2, '0')}` },
          create: {
            id: `seed-catalog-${String(index + 1).padStart(2, '0')}`,
            type: definition.type,
            name: definition.name,
            description: `${definition.name} seeded for development`,
            price: new Prisma.Decimal(definition.price),
            stockQty: definition.type === 'PRODUCT' ? 0 : null,
            stockStatus: definition.type === 'PRODUCT' ? 'OUT_OF_STOCK' : null,
            lowStockThreshold: definition.type === 'PRODUCT' ? 5 : null,
            estimatedMinutes: definition.type === 'SERVICE' ? 60 : null,
            isActive: true,
          },
          update: {},
        });
        catalogItems.push(item);

        if (definition.type === 'PRODUCT' && definition.stock > 0) {
          const existingMovement = await tx.stockMovement.findUnique({
            where: { idempotencyKey: `opening:${item.id}` },
          });
          if (!existingMovement) {
            await applyOpeningBalance(tx, {
              catalogItemId: item.id,
              quantity: definition.stock,
              createdById: admin.id,
            });
          }
        }
      }

      const mechanic = await tx.mechanic.findFirst({
        where: { code: 'MCH-0101' },
      });
      if (!mechanic) {
        throw new Error('Seed mechanic MCH-0101 was not created');
      }

      const vehicles = await tx.vehicle.findMany({
        where: { customerId: { in: customers.map((customer) => customer.id) } },
        orderBy: { code: 'asc' },
      });

      const statuses: Array<'PENDING' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'> = [
        'PENDING',
        'APPROVED',
        'IN_PROGRESS',
        'COMPLETED',
        'CANCELLED',
      ];
      for (let index = 0; index < statuses.length; index += 1) {
        const status = statuses[index];
        const customer = customers[index % customers.length];
        const vehicle = vehicles[index % vehicles.length];
        await tx.serviceRequest.upsert({
          where: { code: `SRQ-${String(100 + index).padStart(4, '0')}` },
          create: {
            code: `SRQ-${String(100 + index).padStart(4, '0')}`,
            customerId: customer.id,
            vehicleId: vehicle.id,
            mechanicId: status === 'PENDING' ? null : mechanic.id,
            status,
            title: catalogItems[index % catalogItems.length].name,
            issueDescription: `Development seed request: ${status}`,
            createdById: admin.id,
          },
          update: {},
        });
      }

      const completedRequest = await tx.serviceRequest.findUnique({
        where: { code: 'SRQ-0103' },
      });
      const issuedRequest = await tx.serviceRequest.findUnique({
        where: { code: 'SRQ-0102' },
      });
      const disputedRequest = await tx.serviceRequest.findUnique({
        where: { code: 'SRQ-0104' },
      });

      const invoiceSeeds = [
        { code: 'INV-8001', request: completedRequest, status: 'PAID' as const, total: '4850.00' },
        { code: 'INV-8002', request: issuedRequest, status: 'ISSUED' as const, total: '3200.00' },
        {
          code: 'INV-8003',
          request: disputedRequest,
          status: 'DISPUTED' as const,
          total: '1800.00',
        },
      ];

      for (const invoiceSeed of invoiceSeeds) {
        if (!invoiceSeed.request) {
          continue;
        }
        const invoice = await tx.invoice.upsert({
          where: { code: invoiceSeed.code },
          create: {
            code: invoiceSeed.code,
            serviceRequestId: invoiceSeed.request.id,
            customerId: invoiceSeed.request.customerId,
            status: invoiceSeed.status,
            subtotal: new Prisma.Decimal(invoiceSeed.total),
            discount: new Prisma.Decimal('0'),
            tax: new Prisma.Decimal('0'),
            total: new Prisma.Decimal(invoiceSeed.total),
            issuedAt: invoiceSeed.status === 'PAID' ? new Date() : null,
            paidAt: invoiceSeed.status === 'PAID' ? new Date() : null,
            disputeReason: invoiceSeed.status === 'DISPUTED' ? 'Development seed dispute' : null,
          },
          update: {},
        });

        await tx.invoiceItem.upsert({
          where: { id: `seed-invoice-item-${invoiceSeed.code}` },
          create: {
            id: `seed-invoice-item-${invoiceSeed.code}`,
            invoiceId: invoice.id,
            kind: 'OTHER',
            description: 'Development seed line',
            quantity: 1,
            unitPrice: new Prisma.Decimal(invoiceSeed.total),
            lineTotal: new Prisma.Decimal(invoiceSeed.total),
            sortOrder: 0,
          },
          update: {},
        });

        if (invoiceSeed.status === 'PAID') {
          await tx.payment.upsert({
            where: { idempotencyKey: `seed:${invoiceSeed.code}` },
            create: {
              invoiceId: invoice.id,
              provider: 'CASH',
              status: 'SUCCESS',
              amount: new Prisma.Decimal(invoiceSeed.total),
              receiptNo: `RCP-${invoiceSeed.code}`,
              recordedById: admin.id,
              completedAt: new Date(),
              idempotencyKey: `seed:${invoiceSeed.code}`,
            },
            update: {},
          });
        }
      }
    },
    { timeout: 30000 },
  );

  await prisma.$disconnect();
}

if (require.main === module) {
  seed().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
