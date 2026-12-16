import { ArrayUnique, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

export class DeclineMechanicDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class BatchApproveDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  userIds?: string[];

  @IsOptional()
  all?: boolean;
}
