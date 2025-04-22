import { IsNotEmpty, IsString, IsNumber, IsOptional, Min, Matches } from 'class-validator';

export class CreateRoomTypeDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  capacity: number;

  @IsNotEmpty()
  @IsString()
  // Regex que valida el formato de CUID en lugar de UUID
  @Matches(/^c[a-z0-9]+$/, { 
    message: 'baseRateId debe ser un ID válido'
  })
  baseRateId: string;
}