import { IsNotEmpty, IsString, IsNumber, IsOptional, Min, IsUUID } from 'class-validator';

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
  @IsUUID()
  baseRateId: string;
}