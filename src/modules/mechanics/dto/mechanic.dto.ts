import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

export class CreateMechanicDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @Matches(/^\+977(?:98|97|96|95|94|93|92|91|90)\d{8}$|^01-\d{7}$|^\d{10}$/)
  phone!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  specialization?: string;

  @IsOptional()
  @IsString()
  bay?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxConcurrentJobs?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isOnDuty?: boolean;
}

export class UpdateMechanicDto {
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
  specialization?: string;

  @IsOptional()
  @IsString()
  bay?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxConcurrentJobs?: number;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isOnDuty?: boolean;
}
