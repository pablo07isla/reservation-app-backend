import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * DTO para crear un bloqueo de habitación
 * Contiene los datos necesarios para bloquear una habitación en un periodo específico
 */
export class CreateRoomBlockDto {
  @IsNotEmpty()
  @IsString()
  roomId: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsString()
  reason?: string;
}