import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { CatalogItemType } from '@prisma/client';

export class CatalogDto {
  @IsEnum(CatalogItemType)
  type!: CatalogItemType;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  description!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price!: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  priceOnRequest?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  estimatedMinutes?: number;

  @IsOptional()
  @IsString()
  vendorId?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isActive?: boolean;
}

export class ReceiveStockDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @IsOptional()
  @IsString()
  vendorId?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  unitCost?: number;

  @IsOptional()
  @IsString()
  reference?: string;
}

export class AdjustStockDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  delta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  newCountedQuantity?: number;

  @IsString()
  @MinLength(2)
  reason!: string;
}

export class WriteOffStockDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @IsString()
  @MinLength(2)
  reason!: string;
}
