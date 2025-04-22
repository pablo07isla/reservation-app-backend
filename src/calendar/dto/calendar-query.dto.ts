import { IsDateString, IsOptional, IsString } from 'class-validator';

/**
 * DTO para consultar los datos del calendario
 * Permite filtrar por fechas, tipo de habitación, habitación específica y estado
 */
export class CalendarQueryDto {
  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsString()
  roomTypeId?: string;

  @IsOptional()
  @IsString()
  roomId?: string;

  @IsOptional()
  @IsString()
  status?: string;
}