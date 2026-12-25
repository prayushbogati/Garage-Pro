import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ErrorCode } from './error-codes';

export class ErrorDetail {
  @ApiProperty()
  @IsString()
  field: string;

  @ApiProperty({ enum: ErrorCode })
  @IsString()
  code: string;

  @ApiProperty()
  @IsString()
  message: string;
}

export class ErrorResponse {
  @ApiProperty({ enum: ErrorCode })
  code: string;

  @ApiProperty()
  message: string;

  @ApiPropertyOptional({ type: [ErrorDetail] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ErrorDetail)
  details?: ErrorDetail[];

  @ApiProperty()
  @IsString()
  requestId: string;
}
