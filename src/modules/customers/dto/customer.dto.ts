import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateCustomerDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @Matches(/^\+977(?:98|97|96|95|94|93|92|91|90)\d{8}$|^01-\d{7}$|^\d{10}$/)
  phone!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsIn(['INDIVIDUAL', 'FLEET_PARTNER'])
  kind?: 'INDIVIDUAL' | 'FLEET_PARTNER';
}

export class UpdateCustomerDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @Matches(/^\+977(?:98|97|96|95|94|93|92|91|90)\d{8}$|^01-\d{7}$|^\d{10}$/)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsIn(['INDIVIDUAL', 'FLEET_PARTNER'])
  kind?: 'INDIVIDUAL' | 'FLEET_PARTNER';

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isActive?: boolean;
}
