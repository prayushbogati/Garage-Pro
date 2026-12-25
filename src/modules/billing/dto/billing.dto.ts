import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { InvoiceItemKind, PaymentProvider } from '@prisma/client';

export class UpdateInvoiceDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  discount?: number;

  @IsOptional()
  @IsString()
  dueDate?: string;
}

export class InvoiceItemDto {
  @IsEnum(InvoiceItemKind)
  kind!: InvoiceItemKind;

  @IsString()
  @MinLength(2)
  description!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class IssueInvoiceDto {
  @IsOptional()
  @IsString()
  dueDate?: string;
}

export class RecordPaymentDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @IsEnum(PaymentProvider)
  method!: PaymentProvider;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  receivedAt?: string;
}

export class DisputeInvoiceDto {
  @IsString()
  @MinLength(2)
  reason!: string;
}

export class ResolveDisputeDto {
  @IsIn(['ISSUED', 'PAID', 'VOID'])
  status!: 'ISSUED' | 'PAID' | 'VOID';

  @IsString()
  @MinLength(2)
  note!: string;
}

export class InvoiceListDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  sort?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'desc';

  @IsOptional()
  @IsIn(['all', 'paid', 'pending', 'disputed'])
  status?: 'all' | 'paid' | 'pending' | 'disputed';
}
