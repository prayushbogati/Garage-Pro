import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateAdminDto {
  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @Matches(/^\+977(?:98|97|96|95|94|93|92|91|90)\d{8}$|^01-\d{7}$/)
  phone?: string;
}

export class UpdateAccountStatusDto {
  @IsString()
  status!: 'ACTIVE' | 'SUSPENDED';
}
