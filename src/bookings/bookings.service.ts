/* eslint-disable prettier/prettier */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { Booking, BookingStatus, Prisma } from '@prisma/client';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);
  
  constructor(private prisma: PrismaService) {}

  async create(createBookingDto: CreateBookingDto): Promise<Booking> {
    this.logger.log(`Creating booking with data: ${JSON.stringify(createBookingDto)}`);
    
    try {
      // Verificar si el huésped existe
      const guest = await this.prisma.guest.findUnique({
        where: { id: createBookingDto.guestId },
      });
      
      if (!guest) {
        this.logger.error(`Guest with ID ${createBookingDto.guestId} not found`);
        throw new BadRequestException(`Guest with ID ${createBookingDto.guestId} not found`);
      }
      
      // Verificar si la habitación existe
      const room = await this.prisma.room.findUnique({
        where: { id: createBookingDto.roomId },
      });
      
      if (!room) {
        this.logger.error(`Room with ID ${createBookingDto.roomId} not found`);
        throw new BadRequestException(`Room with ID ${createBookingDto.roomId} not found`);
      }

      this.logger.log('Checking room availability...');
      await this.checkRoomAvailability(
        createBookingDto.roomId,
        new Date(createBookingDto.checkIn),
        new Date(createBookingDto.checkOut),
      );
      
      this.logger.log('Room is available, creating booking...');
      const bookingData: Prisma.BookingCreateInput = {
        checkIn: new Date(createBookingDto.checkIn),
        checkOut: new Date(createBookingDto.checkOut),
        totalAmount: createBookingDto.totalAmount,
        balance: createBookingDto.balance,
        notes: createBookingDto.notes,
        status: BookingStatus.PENDING,
        guest: {
          connect: { id: createBookingDto.guestId },
        },
        room: {
          connect: { id: createBookingDto.roomId },
        },
      };
      
      this.logger.log(`Final booking data: ${JSON.stringify(bookingData)}`);

      const result = await this.prisma.booking.create({
        data: bookingData,
        include: {
          room: true,
          guest: true,
        },
      });
      
      this.logger.log(`Booking created successfully with ID: ${result.id}`);
      return result;
    } catch (error) {
      this.logger.error(`Error creating booking: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findAll(): Promise<Booking[]> {
    return this.prisma.booking.findMany({
      include: {
        room: {
          include: {
            roomType: true  // Incluir explícitamente el tipo de habitación
          }
        },
        guest: true,
      },
    });
  }

  async findOne(id: string): Promise<Booking> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        room: {
          include: {
            roomType: true  // Incluir explícitamente el tipo de habitación
          }
        },
        guest: true,
      },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID '${id}' not found`);
    }

    return booking;
  }

  async update(
    id: string,
    updateBookingDto: UpdateBookingDto,
  ): Promise<Booking> {
    const booking = await this.findOne(id);

    if (
      updateBookingDto.roomId ||
      updateBookingDto.checkIn ||
      updateBookingDto.checkOut
    ) {
      await this.checkRoomAvailability(
        updateBookingDto.roomId || booking.roomId,
        updateBookingDto.checkIn
          ? new Date(updateBookingDto.checkIn)
          : booking.checkIn,
        updateBookingDto.checkOut
          ? new Date(updateBookingDto.checkOut)
          : booking.checkOut,
        id,
      );
    }

    // Crear una copia del DTO y eliminar roomId y guestId, ya que estos
    // se manejan a través de las relaciones room y guest
    const { roomId, guestId, ...otherFields } = updateBookingDto;

    const updateData: Prisma.BookingUpdateInput = {
      ...otherFields,
      checkIn: updateBookingDto.checkIn
        ? new Date(updateBookingDto.checkIn)
        : undefined,
      checkOut: updateBookingDto.checkOut
        ? new Date(updateBookingDto.checkOut)
        : undefined,
      guest: guestId
        ? { connect: { id: guestId } }
        : undefined,
      room: roomId
        ? { connect: { id: roomId } }
        : undefined,
    };

    this.logger.log(`Updating booking ${id} with data: ${JSON.stringify(updateData)}`);

    return this.prisma.booking.update({
      where: { id },
      data: updateData,
      include: {
        room: {
          include: {
            roomType: true  // Incluir explícitamente el tipo de habitación
          }
        },
        guest: true,
      },
    });
  }

  async remove(id: string): Promise<Booking> {
    return this.prisma.booking.delete({
      where: { id },
    });
  }

  private async checkRoomAvailability(
    roomId: string,
    checkIn: Date,
    checkOut: Date,
    excludeBookingId?: string,
  ): Promise<void> {
    if (checkIn >= checkOut) {
      throw new BadRequestException(
        'Check-out date must be after check-in date',
      );
    }

    const overlappingBookings = await this.prisma.booking.findMany({
      where: {
        roomId,
        status: {
          not: BookingStatus.CANCELLED,
        },
        id: {
          not: excludeBookingId,
        },
        OR: [
          {
            AND: [
              { checkIn: { lte: checkIn } },
              { checkOut: { gt: checkIn } },
            ],
          },
          {
            AND: [
              { checkIn: { lt: checkOut } },
              { checkOut: { gte: checkOut } },
            ],
          },
          {
            AND: [
              { checkIn: { gte: checkIn } },
              { checkOut: { lte: checkOut } },
            ],
          },
        ],
      },
    });

    const roomBlocks = await this.prisma.roomBlock.findMany({
      where: {
        roomId,
        OR: [
          {
            AND: [
              { startDate: { lte: checkIn } },
              { endDate: { gt: checkIn } },
            ],
          },
          {
            AND: [
              { startDate: { lt: checkOut } },
              { endDate: { gte: checkOut } },
            ],
          },
          {
            AND: [
              { startDate: { gte: checkIn } },
              { endDate: { lte: checkOut } },
            ],
          },
        ],
      },
    });

    if (overlappingBookings.length > 0 || roomBlocks.length > 0) {
      throw new BadRequestException(
        'Room is not available for the selected dates',
      );
    }
  }
}
