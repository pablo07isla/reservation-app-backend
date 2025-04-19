import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { Room, RoomStatus, Prisma } from '@prisma/client';

@Injectable()
export class RoomsService {
  constructor(private prisma: PrismaService) {}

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

    // Check if room has future bookings
    const futureBookings = await this.prisma.booking.findFirst({
      where: {
        roomId: id,
        checkOut: {
          gte: new Date(),
        },
      },
    });

    if (futureBookings) {
      throw new BadRequestException('Cannot delete room with future bookings');
    }

    return this.prisma.room.delete({
      where: { id },
    });
  }

  async checkAvailability(
    startDate: Date,
    endDate: Date,
    roomTypeId?: string,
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

    if (roomTypeId) {
      where.roomTypeId = roomTypeId;
    }

    return this.prisma.room.findMany({
      where,
      include: {
        roomType: true,
      },
    });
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
}