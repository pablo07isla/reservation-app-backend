import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { RatesService } from './rates.service';
import { CreateRateDto } from './dto/create-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { CreateRateSeasonDto } from './dto/create-rate-season.dto';
import { UpdateRateSeasonDto } from './dto/update-rate-season.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('rates')
@UseGuards(JwtAuthGuard)
export class RatesController {
  constructor(private readonly ratesService: RatesService) {}

  // Rate endpoints
  @Post()
  create(@Body() createRateDto: CreateRateDto) {
    return this.ratesService.create(createRateDto);
  }

  @Get()
  findAll() {
    return this.ratesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ratesService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRateDto: UpdateRateDto) {
    return this.ratesService.update(id, updateRateDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ratesService.remove(id);
  }

  // Rate Season endpoints
  @Post('seasons')
  createSeason(@Body() createRateSeasonDto: CreateRateSeasonDto) {
    return this.ratesService.createSeason(createRateSeasonDto);
  }

  @Get('seasons')
  findAllSeasons() {
    return this.ratesService.findAllSeasons();
  }

  @Get('seasons/:id')
  findOneSeason(@Param('id') id: string) {
    return this.ratesService.findOneSeason(id);
  }

  @Get(':id/seasons')
  findSeasonsByRate(@Param('id') id: string) {
    return this.ratesService.findSeasonsByRate(id);
  }

  @Patch('seasons/:id')
  updateSeason(@Param('id') id: string, @Body() updateRateSeasonDto: UpdateRateSeasonDto) {
    return this.ratesService.updateSeason(id, updateRateSeasonDto);
  }

  @Delete('seasons/:id')
  removeSeason(@Param('id') id: string) {
    return this.ratesService.removeSeason(id);
  }

  // Utility endpoints
  @Get(':id/calculate')
  calculatePrice(
    @Param('id') id: string,
    @Body() { startDate, endDate }: { startDate: Date; endDate: Date },
  ) {
    return this.ratesService.calculatePriceForPeriod(id, startDate, endDate);
  }
}