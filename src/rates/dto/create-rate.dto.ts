import { IsString, IsNumber, IsOptional, IsBoolean, Min } from 'class-validator';

export class CreateRateDto {
  @IsString()
  name: string;

  @IsNumber()
  @Min(0)
  basePrice: number;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}