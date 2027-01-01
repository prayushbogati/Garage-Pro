/* eslint-disable no-console */

import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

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
}

export async function seed(): Promise<void> {
  const sequences: Array<[string, number]> = [
    ['USR', 1001],
    ['CUS', 1000],
    ['VEH', 100],
    ['MCH', 100],
    ['INV', 8000],
    ['SRQ', 100],
  ];
  await prisma.$transaction(async (tx) => {
    for (const [key, value] of sequences) {
      await tx.codeSequence.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    }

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
  });

  await bootstrapAdmin();

  await prisma.$disconnect();
}

if (require.main === module) {
  seed().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
