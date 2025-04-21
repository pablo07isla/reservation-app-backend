import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRateDto } from './dto/create-rate.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { CreateRateSeasonDto } from './dto/create-rate-season.dto';
import { UpdateRateSeasonDto } from './dto/update-rate-season.dto';
import { Rate, RateSeason } from '@prisma/client';

@Injectable()
export class RatesService {
  constructor(private prisma: PrismaService) {}

  // Rate operations
  async create(createRateDto: CreateRateDto): Promise<Rate> {
    // Check if rate with same name already exists
    const existingRate = await this.prisma.rate.findFirst({
      where: { name: createRateDto.name },
    });

    if (existingRate) {
      throw new BadRequestException('Rate with this name already exists');
    }

    return this.prisma.rate.create({
      data: {
        name: createRateDto.name,
        basePrice: createRateDto.basePrice,
        description: createRateDto.description,
        isActive: createRateDto.isActive ?? true,
      },
    });
  }

  async findAll(): Promise<Rate[]> {
    return this.prisma.rate.findMany({
      include: {
        seasons: true,
        roomTypes: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async findOne(id: string): Promise<Rate> {
    const rate = await this.prisma.rate.findUnique({
      where: { id },
      include: {
        seasons: true,
        roomTypes: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!rate) {
      throw new NotFoundException(`Rate with ID '${id}' not found`);
    }

    return rate;
  }

  async update(id: string, updateRateDto: UpdateRateDto): Promise<Rate> {
    // Check if rate exists
    await this.findOne(id);

    // If updating name, check if it's unique
    if (updateRateDto.name) {
      const existingRate = await this.prisma.rate.findFirst({
        where: {
          name: updateRateDto.name,
          id: { not: id },
        },
      });

      if (existingRate) {
        throw new BadRequestException('Rate with this name already exists');
      }
    }

    return this.prisma.rate.update({
      where: { id },
      data: updateRateDto,
      include: {
        seasons: true,
      },
    });
  }

  async remove(id: string): Promise<Rate> {
    // Check if rate exists
    await this.findOne(id);
    
    // Check if there are room types using this rate
    const roomTypesWithRate = await this.prisma.roomType.count({
      where: { baseRateId: id },
    });
    
    if (roomTypesWithRate > 0) {
      throw new BadRequestException(
        `Cannot delete rate: ${roomTypesWithRate} room type(s) are using this rate`
      );
    }

    // Delete all seasons associated with this rate
    await this.prisma.rateSeason.deleteMany({
      where: { rateId: id },
    });

    return this.prisma.rate.delete({
      where: { id },
    });
  }

  // Rate Season operations
  async createSeason(createRateSeasonDto: CreateRateSeasonDto): Promise<RateSeason> {
    // Check if rate exists
    await this.findOne(createRateSeasonDto.rateId);

    // Validate start date is before end date
    if (new Date(createRateSeasonDto.startDate) >= new Date(createRateSeasonDto.endDate)) {
      throw new BadRequestException('Start date must be before end date');
    }

    // Check for overlapping seasons for the same rate
    const overlappingSeason = await this.prisma.rateSeason.findFirst({
      where: {
        rateId: createRateSeasonDto.rateId,
        OR: [
          {
            AND: [
              { startDate: { lte: createRateSeasonDto.startDate } },
              { endDate: { gt: createRateSeasonDto.startDate } },
            ],
          },
          {
            AND: [
              { startDate: { lt: createRateSeasonDto.endDate } },
              { endDate: { gte: createRateSeasonDto.endDate } },
            ],
          },
          {
            AND: [
              { startDate: { gte: createRateSeasonDto.startDate } },
              { endDate: { lte: createRateSeasonDto.endDate } },
            ],
          },
        ],
      },
    });

    if (overlappingSeason) {
      throw new BadRequestException('There is an overlapping season for this rate');
    }

    return this.prisma.rateSeason.create({
      data: {
        rateId: createRateSeasonDto.rateId,
        startDate: createRateSeasonDto.startDate,
        endDate: createRateSeasonDto.endDate,
        multiplier: createRateSeasonDto.multiplier,
      },
    });
  }

  async findAllSeasons(): Promise<RateSeason[]> {
    return this.prisma.rateSeason.findMany({
      include: {
        rate: true,
      },
    });
  }

  async findOneSeason(id: string): Promise<RateSeason> {
    const season = await this.prisma.rateSeason.findUnique({
      where: { id },
      include: {
        rate: true,
      },
    });

    if (!season) {
      throw new NotFoundException(`Rate season with ID '${id}' not found`);
    }

    return season;
  }

  async findSeasonsByRate(rateId: string): Promise<RateSeason[]> {
    // Check if rate exists
    await this.findOne(rateId);

    return this.prisma.rateSeason.findMany({
      where: { rateId },
      orderBy: {
        startDate: 'asc',
      },
    });
  }

  async updateSeason(id: string, updateRateSeasonDto: UpdateRateSeasonDto): Promise<RateSeason> {
    // Check if season exists
    const existingSeason = await this.findOneSeason(id);

    const rateId = updateRateSeasonDto.rateId || existingSeason.rateId;
    const startDate = updateRateSeasonDto.startDate || existingSeason.startDate;
    const endDate = updateRateSeasonDto.endDate || existingSeason.endDate;
    
    // Validate start date is before end date
    if (new Date(startDate) >= new Date(endDate)) {
      throw new BadRequestException('Start date must be before end date');
    }

    // Check for overlapping seasons for the same rate
    const overlappingSeason = await this.prisma.rateSeason.findFirst({
      where: {
        rateId,
        id: { not: id },
        OR: [
          {
            AND: [
              { startDate: { lte: startDate } },
              { endDate: { gt: startDate } },
            ],
          },
          {
            AND: [
              { startDate: { lt: endDate } },
              { endDate: { gte: endDate } },
            ],
          },
          {
            AND: [
              { startDate: { gte: startDate } },
              { endDate: { lte: endDate } },
            ],
          },
        ],
      },
    });

    if (overlappingSeason) {
      throw new BadRequestException('There is an overlapping season for this rate');
    }

    return this.prisma.rateSeason.update({
      where: { id },
      data: updateRateSeasonDto,
      include: {
        rate: true,
      },
    });
  }

  async removeSeason(id: string): Promise<RateSeason> {
    // Check if season exists
    await this.findOneSeason(id);

    return this.prisma.rateSeason.delete({
      where: { id },
    });
  }

  // Helper method to calculate price for a given period
  async calculatePriceForPeriod(
    rateId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<number> {
    // Check if rate exists
    const rate = await this.findOne(rateId);
    
    // Convert to actual Date objects to ensure proper comparison
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Validate dates
    if (start >= end) {
      throw new BadRequestException('Start date must be before end date');
    }

    // Get all seasons that might overlap with the period
    const seasons = await this.prisma.rateSeason.findMany({
      where: {
        rateId,
        OR: [
          {
            AND: [
              { startDate: { lte: start } },
              { endDate: { gt: start } },
            ],
          },
          {
            AND: [
              { startDate: { lt: end } },
              { endDate: { gte: end } },
            ],
          },
          {
            AND: [
              { startDate: { gte: start } },
              { endDate: { lte: end } },
            ],
          },
        ],
      },
    });

    let totalPrice = 0;
    let currentDate = new Date(start);
    currentDate.setHours(0, 0, 0, 0); // Start at the beginning of the day
    
    const endDayStartTime = new Date(end);
    endDayStartTime.setHours(0, 0, 0, 0);  // To compare just dates, not times
    
    // For each day in the period
    while (currentDate < endDayStartTime) {
      // Check if the day falls in any season
      const applicableSeason = seasons.find(season => {
        const seasonStart = new Date(season.startDate);
        seasonStart.setHours(0, 0, 0, 0);
        
        const seasonEnd = new Date(season.endDate);
        seasonEnd.setHours(0, 0, 0, 0);
        
        return currentDate >= seasonStart && currentDate < seasonEnd;
      });
      
      // If it falls in a season, use the multiplier, otherwise use base price
      const dayPrice = applicableSeason 
        ? rate.basePrice * applicableSeason.multiplier
        : rate.basePrice;
      
      totalPrice += dayPrice;
      
      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return totalPrice;
  }
}