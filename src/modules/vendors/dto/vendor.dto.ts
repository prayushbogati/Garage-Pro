import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class VendorDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  address!: string;

  @Matches(/^\+977(?:98|97|96|95|94|93|92|91|90)\d{8}$|^01-\d{7}$|^\d{10}$/)
  phone!: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isActive?: boolean;
}
