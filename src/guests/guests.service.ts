import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGuestDto } from './dto/create-guest.dto';
import { UpdateGuestDto } from './dto/update-guest.dto';
import { Guest, Prisma } from '@prisma/client';

@Injectable()
export class GuestsService {
  constructor(private prisma: PrismaService) {}

  async create(createGuestDto: CreateGuestDto): Promise<Guest> {
    // Combinar documentType y documentNumber en un solo campo 'document' si ambos existen
    const documentValue = createGuestDto.documentType && createGuestDto.documentNumber
      ? `${createGuestDto.documentType}: ${createGuestDto.documentNumber}`
      : createGuestDto.documentNumber || null;

    // Crear un objeto de datos que coincida con el esquema de Prisma
    const guestData: Prisma.GuestCreateInput = {
      name: createGuestDto.name,
      email: createGuestDto.email,
      phone: createGuestDto.phone || null,
      document: documentValue,
    };

    return this.prisma.guest.create({
      data: guestData,
    });
  }

  async findAll(): Promise<Guest[]> {
    return this.prisma.guest.findMany();
  }

  async findOne(id: string): Promise<Guest> {
    const guest = await this.prisma.guest.findUnique({
      where: { id },
    });

    if (!guest) {
      throw new NotFoundException(`Guest with ID '${id}' not found`);
    }

    return guest;
  }

  async update(id: string, updateGuestDto: UpdateGuestDto): Promise<Guest> {
    // Preparar datos de actualización
    const updateData: Prisma.GuestUpdateInput = {
      name: updateGuestDto.name,
      email: updateGuestDto.email,
      phone: updateGuestDto.phone,
    };

    // Combinar documentType y documentNumber en un solo campo si ambos se proporcionan
    if (updateGuestDto.documentType && updateGuestDto.documentNumber) {
      updateData.document = `${updateGuestDto.documentType}: ${updateGuestDto.documentNumber}`;
    } else if (updateGuestDto.documentNumber) {
      updateData.document = updateGuestDto.documentNumber;
    }

    try {
      return await this.prisma.guest.update({
        where: { id },
        data: updateData,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`Guest with ID '${id}' not found`);
      }
      throw error;
    }
  }

  async remove(id: string): Promise<Guest> {
    try {
      return await this.prisma.guest.delete({
        where: { id },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`Guest with ID '${id}' not found`);
      }
      throw error;
    }
  }
}