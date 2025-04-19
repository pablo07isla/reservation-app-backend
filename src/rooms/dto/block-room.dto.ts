import { IsNotEmpty, IsString, IsDateString } from 'class-validator';

export class BlockRoomDto {
  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @IsDateString()
  @IsNotEmpty()
  endDate: string;

  @IsString()
  @IsNotEmpty()
  reason: string;
}