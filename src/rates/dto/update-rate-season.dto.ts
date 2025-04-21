import { PartialType } from '@nestjs/mapped-types';
import { CreateRateSeasonDto } from './create-rate-season.dto';

export class UpdateRateSeasonDto extends PartialType(CreateRateSeasonDto) {}