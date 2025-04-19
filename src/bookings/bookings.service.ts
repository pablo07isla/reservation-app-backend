/* eslint-disable prettier/prettier */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { Booking, BookingStatus, Prisma } from '@prisma/client';

@Injectable()
export class BookingsService {
  constructor(private prisma: PrismaService) {}

  async create(createBookingDto: CreateBookingDto): Promise<Booking> {
    await this.checkRoomAvailability(
      createBookingDto.roomId,
      new Date(createBookingDto.checkIn),
      new Date(createBookingDto.checkOut),
    );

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

    return this.prisma.booking.create({
      data: bookingData,
      include: {
        room: true,
        guest: true,
      },
    });
  }

  async findAll(): Promise<Booking[]> {
    return this.prisma.booking.findMany({
      include: {
        room: true,
        guest: true,
      },
    });
  }

  async findOne(id: string): Promise<Booking> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        room: true,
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

    const updateData: Prisma.BookingUpdateInput = {
      ...updateBookingDto,
      checkIn: updateBookingDto.checkIn
        ? new Date(updateBookingDto.checkIn)
        : undefined,
      checkOut: updateBookingDto.checkOut
        ? new Date(updateBookingDto.checkOut)
        : undefined,
      guest: updateBookingDto.guestId
        ? { connect: { id: updateBookingDto.guestId } }
        : undefined,
      room: updateBookingDto.roomId
        ? { connect: { id: updateBookingDto.roomId } }
        : undefined,
    };

    return this.prisma.booking.update({
      where: { id },
      data: updateData,
      include: {
        room: true,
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
