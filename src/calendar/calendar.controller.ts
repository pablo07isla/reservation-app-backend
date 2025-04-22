import { Controller, Get, Post, Delete, Body, Query, Param, UseGuards, Request } from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { CalendarQueryDto } from './dto/calendar-query.dto';
import { CreateRoomBlockDto } from './dto/create-room-block.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('calendar')
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @ApiOperation({ summary: 'Obtiene los datos del calendario (reservas y bloqueos)' })
  @ApiResponse({ status: 200, description: 'Datos del calendario obtenidos correctamente' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get()
  getCalendarData(@Query() query: CalendarQueryDto) {
    return this.calendarService.getCalendarData(query);
  }

  @ApiOperation({ summary: 'Obtiene el resumen de disponibilidad por tipo de habitación' })
  @ApiResponse({ status: 200, description: 'Resumen de disponibilidad obtenido correctamente' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('availability')
  getAvailabilitySummary(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.calendarService.getAvailabilitySummary(startDate, endDate);
  }

  @ApiOperation({ summary: 'Crea un bloqueo de habitación' })
  @ApiResponse({ status: 201, description: 'Bloqueo de habitación creado correctamente' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('blocks')
  createRoomBlock(@Body() dto: CreateRoomBlockDto, @Request() req) {
    return this.calendarService.createRoomBlock(dto, req.user.userId);
  }

  @ApiOperation({ summary: 'Elimina un bloqueo de habitación' })
  @ApiResponse({ status: 200, description: 'Bloqueo de habitación eliminado correctamente' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete('blocks/:id')
  removeRoomBlock(@Param('id') id: string) {
    return this.calendarService.removeRoomBlock(id);
  }

  @ApiOperation({ summary: 'Obtiene estadísticas de ocupación para el dashboard' })
  @ApiResponse({ status: 200, description: 'Estadísticas de ocupación obtenidas correctamente' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('stats/occupancy')
  getOccupancyStats(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.calendarService.getOccupancyStats(startDate, endDate);
  }

  @ApiOperation({ summary: 'Obtiene llegadas y salidas para una fecha específica' })
  @ApiResponse({ status: 200, description: 'Llegadas y salidas obtenidas correctamente' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('arrivals-departures')
  getArrivalsAndDepartures(
    @Query('date') date: string,
  ) {
    return this.calendarService.getArrivalsAndDepartures(date);
  }
}