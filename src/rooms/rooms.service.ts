import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { Room, RoomStatus, Prisma, RoomType } from '@prisma/client';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';
import { BlockRoomDto } from './dto/block-room.dto';
import { CreateRoomTypePhotoDto } from './dto/create-room-type-photo.dto';
import { UploadService } from '../upload/upload.service';

@Injectable()
export class RoomsService {
  constructor(
    private prisma: PrismaService,
    private uploadService: UploadService,
  ) {}

  // Room operations
  async create(createRoomDto: CreateRoomDto): Promise<Room> {
    // Check if room number already exists
    const existingRoom = await this.prisma.room.findUnique({
      where: { number: createRoomDto.number },
    });

    if (existingRoom) {
      throw new BadRequestException('Room number already exists');
    }

    // Verify if room type exists
    const roomType = await this.prisma.roomType.findUnique({
      where: { id: createRoomDto.roomTypeId },
    });

    if (!roomType) {
      throw new NotFoundException('Room type not found');
    }

    return this.prisma.room.create({
      data: {
        number: createRoomDto.number,
        roomTypeId: createRoomDto.roomTypeId,
        status: createRoomDto.status || RoomStatus.AVAILABLE,
        notes: createRoomDto.notes,
      },
      include: {
        roomType: true,
      },
    });
  }

  async findAll(): Promise<Room[]> {
    return this.prisma.room.findMany({
      include: {
        roomType: true,
      },
    });
  }

  async findOne(id: string): Promise<Room> {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        roomType: true,
        bookings: {
          where: {
            checkOut: {
              gte: new Date(),
            },
          },
          orderBy: {
            checkIn: 'asc',
          },
        },
      },
    });

    if (!room) {
      throw new NotFoundException(`Room with ID '${id}' not found`);
    }

    return room;
  }

  async update(id: string, updateRoomDto: UpdateRoomDto): Promise<Room> {
    // Check if room exists
    await this.findOne(id);

    // If updating room number, check if it's unique
    if (updateRoomDto.number) {
      const existingRoom = await this.prisma.room.findFirst({
        where: {
          number: updateRoomDto.number,
          id: { not: id },
        },
      });

      if (existingRoom) {
        throw new BadRequestException('Room number already exists');
      }
    }

    // If updating room type, verify it exists
    if (updateRoomDto.roomTypeId) {
      const roomType = await this.prisma.roomType.findUnique({
        where: { id: updateRoomDto.roomTypeId },
      });

      if (!roomType) {
        throw new NotFoundException('Room type not found');
      }
    }

    return this.prisma.room.update({
      where: { id },
      data: updateRoomDto,
      include: {
        roomType: true,
      },
    });
  }

  async remove(id: string): Promise<Room> {
    // Check if room exists
    await this.findOne(id);

    // Eliminar todos los bloques asociados a la habitación
    await this.prisma.roomBlock.deleteMany({
      where: { roomId: id },
    });

    // Eliminar todas las reservas asociadas a la habitación
    await this.prisma.booking.deleteMany({
      where: { roomId: id },
    });

    // Finalmente, eliminar la habitación
    return this.prisma.room.delete({
      where: { id },
    });
  }

  async checkAvailability(
    startDate: Date,
    endDate: Date,
    roomTypeId?: string,
    guests?: number,
  ): Promise<Room[]> {
    const where: Prisma.RoomWhereInput = {
      status: RoomStatus.AVAILABLE,
      bookings: {
        none: {
          OR: [
            {
              AND: [
                { checkIn: { lte: startDate } },
                { checkOut: { gt: startDate } },
              ],
            },
            {
              AND: [
                { checkIn: { lt: endDate } },
                { checkOut: { gte: endDate } },
              ],
            },
            {
              AND: [
                { checkIn: { gte: startDate } },
                { checkOut: { lte: endDate } },
              ],
            },
          ],
        },
      },
      roomBlocks: {
        none: {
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
      },
    };

    // Aplicar filtro por tipo de habitación si se proporciona
    if (roomTypeId) {
      where.roomTypeId = roomTypeId;
    }

    // Obtener todas las habitaciones disponibles
    const availableRooms = await this.prisma.room.findMany({
      where,
      include: {
        roomType: {
          include: {
            baseRate: true
          }
        },
      },
    });

    // Si se especifica número de huéspedes, filtrar por capacidad
    if (guests && guests > 0) {
      return availableRooms.filter(room => 
        room.roomType && room.roomType.capacity >= guests
      );
    }

    return availableRooms;
  }

  async blockRoom(
    roomId: string,
    startDate: Date,
    endDate: Date,
    reason: string,
    createdBy: string,
  ): Promise<Room> {
    // Check if room exists
    const room = await this.findOne(roomId);

    // Check for overlapping bookings
    const overlappingBookings = await this.prisma.booking.findFirst({
      where: {
        roomId,
        OR: [
          {
            AND: [
              { checkIn: { lte: startDate } },
              { checkOut: { gt: startDate } },
            ],
          },
          {
            AND: [
              { checkIn: { lt: endDate } },
              { checkOut: { gte: endDate } },
            ],
          },
          {
            AND: [
              { checkIn: { gte: startDate } },
              { checkOut: { lte: endDate } },
            ],
          },
        ],
      },
    });

    if (overlappingBookings) {
      throw new BadRequestException('Room has overlapping bookings');
    }

    // Create room block
    await this.prisma.roomBlock.create({
      data: {
        roomId,
        startDate,
        endDate,
        reason,
        createdBy,
      },
    });

    return room;
  }

  async unblockRoom(blockId: string, userId: string): Promise<{ message: string; room: Room }> {
    // Verificar que el bloqueo existe
    const block = await this.prisma.roomBlock.findUnique({
      where: { id: blockId },
      include: {
        room: true,
      },
    });

    if (!block) {
      throw new NotFoundException(`Room block with ID '${blockId}' not found`);
    }

    // Opcional: Verificar si el usuario tiene permisos para eliminar el bloqueo
    // Por ejemplo, solo permitir al creador o a un administrador
    // Esta validación depende de los requisitos específicos de la aplicación

    // Eliminar el bloqueo
    await this.prisma.roomBlock.delete({
      where: { id: blockId },
    });

    return {
      message: `Block removed successfully`,
      room: block.room,
    };
  }
  // Room Type operations
  async createRoomType(createRoomTypeDto: CreateRoomTypeDto): Promise<RoomType> {
    // Check if room type with same name already exists
    const existingType = await this.prisma.roomType.findFirst({
      where: { name: createRoomTypeDto.name },
    });

    if (existingType) {
      throw new BadRequestException('Room type with this name already exists');
    }

    // Verify if rate exists
    const rate = await this.prisma.rate.findUnique({
      where: { id: createRoomTypeDto.baseRateId },
    });

    if (!rate) {
      throw new NotFoundException('Base rate not found');
    }

    return this.prisma.roomType.create({
      data: {
        name: createRoomTypeDto.name,
        description: createRoomTypeDto.description,
        capacity: createRoomTypeDto.capacity,
        baseRateId: createRoomTypeDto.baseRateId,
        // Initialize with empty photos array
        photos: {
          create: [],
        },
      },
      include: {
        baseRate: true,
        photos: true,
      },
    });
  }
  async findAllRoomTypes(): Promise<RoomType[]> {
    return this.prisma.roomType.findMany({
      include: {
        baseRate: true,
        photos: true,
        rooms: {
          select: {
            id: true,
            number: true,
            status: true,
          },
        },
      },
    });
  }
  async findOneRoomType(id: string): Promise<RoomType> {
    const roomType = await this.prisma.roomType.findUnique({
      where: { id },
      include: {
        baseRate: true,
        photos: true,
        rooms: true,
      },
    });

    if (!roomType) {
      throw new NotFoundException(`Room type with ID '${id}' not found`);
    }

    return roomType;
  }

  async updateRoomType(id: string, updateRoomTypeDto: UpdateRoomTypeDto): Promise<RoomType> {
    // Check if room type exists
    await this.findOneRoomType(id);    // If updating name, check if it's unique
    if (updateRoomTypeDto.name) {
      const existingType = await this.prisma.roomType.findFirst({
        where: {
          name: updateRoomTypeDto.name,
          id: { not: id },
        },
      });

      if (existingType) {
        throw new BadRequestException('Room type with this name already exists');
      }
    }
    
    // If updating base rate, verify it exists
    if (updateRoomTypeDto.baseRateId) {
      const rate = await this.prisma.rate.findUnique({
        where: { id: updateRoomTypeDto.baseRateId },
      });
      
      if (!rate) {
        throw new NotFoundException('Base rate not found');
      }
    }
    
    return this.prisma.roomType.update({
      where: { id },
      data: updateRoomTypeDto,
      include: {
        baseRate: true,
        photos: true,
      },
    });
  }

  async removeRoomType(id: string): Promise<RoomType> {
    // Check if room type exists
    await this.findOneRoomType(id);
    
    // Check if there are rooms using this type
    const roomsWithType = await this.prisma.room.count({
      where: { roomTypeId: id },
    });
    
    if (roomsWithType > 0) {
      throw new BadRequestException(
        `Cannot delete room type: ${roomsWithType} room(s) are using this type`
      );
    }

    return this.prisma.roomType.delete({
      where: { id },
    });
  }

  // Room Type Photos operations
  async addRoomTypePhoto(
    roomTypeId: string,
    createRoomTypePhotoDto: CreateRoomTypePhotoDto,
  ): Promise<RoomType> {
    // Check if room type exists
    await this.findOneRoomType(roomTypeId);

    // Get current photos count
    const photosCount = await this.prisma.roomTypePhoto.count({
      where: { roomTypeId },
    });

    // Verify room type doesn't exceed max photos limit (5)
    if (photosCount >= 5) {
      throw new BadRequestException(
        'Room type already has the maximum number of photos (5)',
      );
    }

    // Create the photo
    await this.prisma.roomTypePhoto.create({
      data: {
        roomTypeId,
        url: createRoomTypePhotoDto.url,
        position: createRoomTypePhotoDto.position ?? photosCount,
      },
    });

    // Return the updated room type with photos
    return this.findOneRoomType(roomTypeId);
  }
  async removeRoomTypePhoto(photoId: string): Promise<void> {
    const photo = await this.prisma.roomTypePhoto.findUnique({
      where: { id: photoId },
    });

    if (!photo) {
      throw new NotFoundException(`Photo with ID '${photoId}' not found`);
    }

    // Delete the physical file if it exists
    try {
      await this.uploadService.deleteFile(photo.url);
    } catch (error) {
      console.error(`Failed to delete file for photo ${photoId}:`, error);
      // Continue with deletion from database even if file deletion fails
    }

    // Delete the database record
    await this.prisma.roomTypePhoto.delete({
      where: { id: photoId },
    });
  }
}