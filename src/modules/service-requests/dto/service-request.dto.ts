import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateServiceRequestDto {
  @IsString()
  vehicleId!: string;

  @IsOptional()
  @IsString()
  catalogItemId?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  description?: string;
}

export class AssignMechanicDto {
  @IsString()
  mechanicId!: string;
}

export class UpdateServiceRequestStatusDto {
  @IsIn(['APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status!: 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

  @IsOptional()
  @IsString()
  mechanicNotes?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  cancelReason?: string;
}

export class CancelServiceRequestDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  cancelReason?: string;
}

export class AddServiceRequestItemDto {
  @IsOptional()
  @IsString()
  catalogItemId?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @Transform(({ value }) => (value === undefined ? 1 : Number(value)))
  @IsInt()
  @Min(1)
  quantity = 1;
}

export class ServiceRequestListDto {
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
  @IsIn(['PENDING', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status?: 'PENDING' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}
