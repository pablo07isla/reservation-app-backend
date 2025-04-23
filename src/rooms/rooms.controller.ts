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
  ): Promise<Room[]> {
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);
    return this.roomsService.checkAvailability(startDate, endDate, roomTypeId);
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