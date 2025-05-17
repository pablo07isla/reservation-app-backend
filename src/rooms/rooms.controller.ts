import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { BlockRoomDto } from './dto/block-room.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../auth/decorators/user.decorator';
import { JwtPayload } from '../auth/types/auth.types';
import { Room, RoomType } from '@prisma/client';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';
import { CreateRoomTypePhotoDto } from './dto/create-room-type-photo.dto';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  // Room endpoints
  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() createRoomDto: CreateRoomDto): Promise<Room> {
    return this.roomsService.create(createRoomDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async findAll(): Promise<Room[]> {
    return this.roomsService.findAll();
  }

  @Get('availability')
  @UseGuards(JwtAuthGuard)
  async checkAvailability(
    @Query('startDate') startDateStr: string,
    @Query('endDate') endDateStr: string,
    @Query('roomTypeId') roomTypeId?: string,
    @Query('guests') guestsStr?: string,
  ): Promise<Room[]> {
    // Validar y formatear fechas correctamente
    let startDate: Date;
    let endDate: Date;
    
    try {
      // Asegurar formato ISO añadiendo la parte de tiempo si no está presente
      startDate = new Date(startDateStr.includes('T') ? startDateStr : `${startDateStr}T00:00:00.000Z`);
      endDate = new Date(endDateStr.includes('T') ? endDateStr : `${endDateStr}T00:00:00.000Z`);
      
      // Validar que las fechas son válidas
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        throw new Error('Invalid date format');
      }
      
      console.log('Fechas procesadas:', {
        startDateInput: startDateStr,
        endDateInput: endDateStr,
        startDateParsed: startDate.toISOString(),
        endDateParsed: endDate.toISOString(),
      });
    } catch (error) {
      throw new BadRequestException(`Invalid date format: ${error.message}`);
    }
    
    // Procesar el parámetro de huéspedes
    const guests = guestsStr ? parseInt(guestsStr, 10) : undefined;
    
    return this.roomsService.checkAvailability(startDate, endDate, roomTypeId, guests);
  }

  // Room Type endpoints - Movidas antes de las rutas con parámetros
  @Post('types')
  @UseGuards(JwtAuthGuard)
  async createRoomType(@Body() createRoomTypeDto: CreateRoomTypeDto): Promise<RoomType> {
    return this.roomsService.createRoomType(createRoomTypeDto);
  }

  @Get('types')
  @UseGuards(JwtAuthGuard)
  async findAllRoomTypes(): Promise<RoomType[]> {
    return this.roomsService.findAllRoomTypes();
  }

  @Get('types/:id')
  @UseGuards(JwtAuthGuard)
  async findOneRoomType(@Param('id') id: string): Promise<RoomType> {
    return this.roomsService.findOneRoomType(id);
  }

  @Patch('types/:id')
  @UseGuards(JwtAuthGuard)
  async updateRoomType(
    @Param('id') id: string,
    @Body() updateRoomTypeDto: UpdateRoomTypeDto,
  ): Promise<RoomType> {
    return this.roomsService.updateRoomType(id, updateRoomTypeDto);
  }

  @Delete('types/:id')
  @UseGuards(JwtAuthGuard)
  async removeRoomType(@Param('id') id: string): Promise<RoomType> {
    return this.roomsService.removeRoomType(id);
  }

  @Post('types/:id/photos')
  @UseGuards(JwtAuthGuard)
  async addRoomTypePhoto(
    @Param('id') id: string,
    @Body() createRoomTypePhotoDto: CreateRoomTypePhotoDto,
  ): Promise<RoomType> {
    return this.roomsService.addRoomTypePhoto(id, createRoomTypePhotoDto);
  }

  @Delete('types/photos/:id')
  @UseGuards(JwtAuthGuard)
  async removeRoomTypePhoto(@Param('id') id: string): Promise<{ message: string }> {
    await this.roomsService.removeRoomTypePhoto(id);
    return { message: 'Photo removed successfully' };
  }

  // Rutas parametrizadas de rooms - Movidas después de las rutas específicas
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async findOne(@Param('id') id: string): Promise<Room> {
    return this.roomsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async update(
    @Param('id') id: string,
    @Body() updateRoomDto: UpdateRoomDto,
  ): Promise<Room> {
    return this.roomsService.update(id, updateRoomDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  async remove(@Param('id') id: string): Promise<Room> {
    return this.roomsService.remove(id);
  }

  @Post(':id/block')
  @UseGuards(JwtAuthGuard)
  async blockRoom(
    @Param('id') id: string,
    @Body() blockRoomDto: BlockRoomDto,
    @User() user: JwtPayload,
  ): Promise<Room> {
    console.log('Usuario autenticado:', user);
    
    if (!user || !user.userId) {
      throw new Error('User not authenticated or missing user ID');
    }
    
    // Ajustar las fechas para preservar el día correcto, independiente de la zona horaria
    const startDate = new Date(`${blockRoomDto.startDate}T00:00:00.000Z`);
    const endDate = new Date(`${blockRoomDto.endDate}T00:00:00.000Z`);
    
    console.log('Fechas de bloqueo:', {
      startDateInput: blockRoomDto.startDate,
      endDateInput: blockRoomDto.endDate,
      startDateParsed: startDate.toISOString(),
      endDateParsed: endDate.toISOString(),
    });
    
    return this.roomsService.blockRoom(
      id,
      startDate,
      endDate,
      blockRoomDto.reason,
      user.userId,
    );
  }

  @Delete('blocks/:blockId')
  @UseGuards(JwtAuthGuard)
  async unblockRoom(
    @Param('blockId') blockId: string,
    @User() user: JwtPayload,
  ) {
    if (!user || !user.userId) {
      throw new Error('User not authenticated or missing user ID');
    }
    
    return this.roomsService.unblockRoom(blockId, user.userId);
  }
}