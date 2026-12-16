import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export type CodePrefix = 'USR' | 'CUS' | 'VEH' | 'MCH' | 'INV' | 'SRQ';

@Injectable()
export class CodeSequenceService {
  async next(
    transaction: Prisma.TransactionClient,
    prefix: CodePrefix,
  ): Promise<{ code: string; value: number }> {
    const rows = await transaction.$queryRaw<Array<{ value: number }>>(Prisma.sql`
      INSERT INTO "CodeSequence" ("key", "value")
      VALUES (${prefix}, 1)
      ON CONFLICT ("key") DO UPDATE
      SET "value" = "CodeSequence"."value" + 1
      RETURNING "value"
    `);

    const value = Number(rows[0]?.value);
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new Error(`Failed to allocate ${prefix} code`);
    }

    return {
      code: `${prefix}-${String(value).padStart(4, '0')}`,
      value,
    };
  }
}
