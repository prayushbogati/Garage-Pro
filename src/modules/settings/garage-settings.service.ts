import { Injectable } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../../infra/audit/audit.service';
import { UpdateGarageSettingsDto } from './dto/garage-settings.dto';

@Injectable()
export class GarageSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(): Promise<{ data: Record<string, unknown> }> {
    const settings = await this.prisma.db.garageSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      const created = await this.prisma.garageSettings.create({
        data: {
          id: 1,
          garageName: 'Garage Pro',
          panNumber: '',
          hotlinePhone: '',
          city: '',
          streetAddress: '',
          taxPercent: new Decimal(0),
        },
      });
      return { data: this.map(created) };
    }
    return { data: this.map(settings) };
  }

  async update(
    dto: UpdateGarageSettingsDto,
    actorId: string,
  ): Promise<{ data: Record<string, unknown> }> {
    const settings = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.garageSettings.upsert({
        where: { id: 1 },
        create: {
          id: 1,
          garageName: dto.garageName,
          panNumber: dto.panNumber,
          hotlinePhone: dto.hotlinePhone,
          city: dto.city,
          streetAddress: dto.streetAddress,
          defaultDueDays: dto.defaultDueDays,
          taxPercent: new Decimal(dto.taxPercent),
        },
        update: {
          garageName: dto.garageName,
          panNumber: dto.panNumber,
          hotlinePhone: dto.hotlinePhone,
          city: dto.city,
          streetAddress: dto.streetAddress,
          defaultDueDays: dto.defaultDueDays,
          taxPercent: new Decimal(dto.taxPercent),
        },
      });
      await this.audit.log(tx, {
        actorId,
        action: 'garage_settings.updated',
        entity: 'GarageSettings',
        entityId: '1',
      });
      return updated;
    });
    return { data: this.map(settings) };
  }

  private map(settings: {
    garageName: string;
    panNumber: string;
    hotlinePhone: string;
    city: string;
    streetAddress: string;
    logoKey: string | null;
    defaultDueDays: number;
    taxPercent: Decimal;
  }): Record<string, unknown> {
    return {
      garageName: settings.garageName,
      panNumber: settings.panNumber,
      hotlinePhone: settings.hotlinePhone,
      city: settings.city,
      streetAddress: settings.streetAddress,
      logoKey: settings.logoKey,
      defaultDueDays: settings.defaultDueDays,
      taxPercent: settings.taxPercent.toFixed(2),
    };
  }
}
