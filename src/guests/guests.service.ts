import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGuestDto } from './dto/create-guest.dto';
import { UpdateGuestDto } from './dto/update-guest.dto';
import { Guest, Prisma } from '@prisma/client';

@Injectable()
export class GuestsService {
  constructor(private prisma: PrismaService) {}

  async create(createGuestDto: CreateGuestDto): Promise<Guest> {
    // Crear un objeto de datos que coincida con el esquema de Prisma
    const guestData: Prisma.GuestCreateInput = {
      name: createGuestDto.name,
      email: createGuestDto.email,
      phone: createGuestDto.phone || null,
      documentType: createGuestDto.documentType || null,
      documentNumber: createGuestDto.documentNumber || null,
    };

    try {
      return await this.prisma.guest.create({
        data: guestData,
      });
    } catch (error) {
      // Manejar error de unicidad en la combinación documentType-documentNumber
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Guest with document ${createGuestDto.documentType} ${createGuestDto.documentNumber} already exists`);
      }
      throw error;
    }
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

  // Añadir este nuevo método
  async findByDocument(documentType: string, documentNumber: string): Promise<Guest | null> {
    if (!documentType || !documentNumber) {
      return null;
    }
    
    const guest = await this.prisma.guest.findFirst({
      where: {
        documentType,
        documentNumber,
      },
    });
    
    return guest;
  }

  async update(id: string, updateGuestDto: UpdateGuestDto): Promise<Guest> {
    // Preparar datos de actualización
    const updateData: Prisma.GuestUpdateInput = {
      name: updateGuestDto.name,
      email: updateGuestDto.email,
      phone: updateGuestDto.phone,
      documentType: updateGuestDto.documentType,
      documentNumber: updateGuestDto.documentNumber,
    };

    try {
      return await this.prisma.guest.update({
        where: { id },
        data: updateData,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`Guest with ID '${id}' not found`);
        } else if (error.code === 'P2002') {
          throw new ConflictException(`Guest with document ${updateGuestDto.documentType} ${updateGuestDto.documentNumber} already exists`);
        }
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