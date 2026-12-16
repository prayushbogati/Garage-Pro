import { IsInt, IsNumber, IsString, Min, MinLength } from 'class-validator';

export class UpdateGarageSettingsDto {
  @IsString()
  @MinLength(2)
  garageName!: string;

  @IsString()
  panNumber!: string;

  @IsString()
  hotlinePhone!: string;

  @IsString()
  city!: string;

  @IsString()
  streetAddress!: string;

  @IsInt()
  @Min(0)
  defaultDueDays!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  taxPercent!: number;
}
