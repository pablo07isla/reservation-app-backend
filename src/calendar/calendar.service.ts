import { Injectable, BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CalendarQueryDto } from './dto/calendar-query.dto';
import { CreateRoomBlockDto } from './dto/create-room-block.dto';
import { BookingStatus, Prisma } from '@prisma/client';

// Interfaces para tipificación
interface RoomFilter {
  id?: string;
  roomTypeId?: string;
}

interface BookingFilter {
  OR: Array<{
    checkIn?: {
      gte?: Date;
      lte?: Date;
    };
    checkOut?: {
      gte?: Date;
      lte?: Date;
    };
    AND?: Array<{
      checkIn?: { lt?: Date };
      checkOut?: { gt?: Date };
    }>;
  }>;
  status?: BookingStatus | { in: BookingStatus[] };
}

interface DateRangeFilter {
  OR: Array<{
    startDate?: {
      gte?: Date;
      lte?: Date;
    };
    endDate?: {
      gte?: Date;
      lte?: Date;
    };
    AND?: Array<{
      startDate?: { lt?: Date };
      endDate?: { gt?: Date };
    }>;
  }>;
}

@Injectable()
export class CalendarService {
  constructor(private prisma: PrismaService) {}

  /**
   * Obtiene datos del calendario: reservas y bloqueos en un rango de fechas
   * @param query Parámetros para filtrar los datos del calendario
   * @returns Lista de habitaciones con sus reservas y bloqueos en el rango de fechas especificado
   */
  async getCalendarData(query: CalendarQueryDto) {
    const { startDate, endDate, roomTypeId, roomId, status } = query;
    
    // Validar fechas
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime())) {
        throw new BadRequestException(`Fecha de inicio inválida: ${startDate}`);
      }
      
      if (isNaN(end.getTime())) {
        throw new BadRequestException(`Fecha de fin inválida: ${endDate}`);
      }
      
      if (start > end) {
        throw new BadRequestException('La fecha de inicio debe ser anterior a la fecha de fin');
      }
      
      // Construir filtros para habitaciones
      const roomFilter: RoomFilter = {};
      if (roomId) {
        roomFilter.id = roomId;
      } else if (roomTypeId) {
        roomFilter.roomTypeId = roomTypeId;
      }
      
      // Construir filtro para reservas
      const bookingFilter: BookingFilter = {
        OR: [
          // Reservas que comienzan en el rango
          {
            checkIn: {
              gte: start,
              lte: end,
            },
          },
          // Reservas que terminan en el rango
          {
            checkOut: {
              gte: start,
              lte: end,
            },
          },
          // Reservas que abarcan todo el rango
          {
            AND: [
              { checkIn: { lt: start } },
              { checkOut: { gt: end } },
            ],
          },
        ],
      };
      
      if (status) {
        // Convertir el status string a BookingStatus o un objeto con in: []
        if (status === 'CONFIRMED,PENDING') {
          bookingFilter.status = { 
            in: [BookingStatus.CONFIRMED, BookingStatus.PENDING] 
          };
        } else if (Object.values(BookingStatus).includes(status as BookingStatus)) {
          bookingFilter.status = status as BookingStatus;
        }
      }
      
      // Definir filtro para bloqueos
      const blockFilter: DateRangeFilter = {
        OR: [
          // Bloqueos que comienzan en el rango
          {
            startDate: {
              gte: start,
              lte: end,
            },
          },
          // Bloqueos que terminan en el rango
          {
            endDate: {
              gte: start,
              lte: end,
            },
          },
          // Bloqueos que abarcan todo el rango
          {
            AND: [
              { startDate: { lt: start } },
              { endDate: { gt: end } },
            ],
          },
        ],
      };
      
      // Obtener habitaciones con sus reservas y bloqueos
      const rooms = await this.prisma.room.findMany({
        where: roomFilter,
        include: {
          roomType: true,
          bookings: {
            where: bookingFilter,
            include: {
              guest: true,
            },
          },
          roomBlocks: {
            where: blockFilter,
          },
        },
        orderBy: {
          number: 'asc',
        },
      });
      
      return rooms;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        throw new BadRequestException(`Error de base de datos: ${error.message}`);
      }
      throw new InternalServerErrorException(`Error al obtener datos del calendario: ${error.message}`);
    }
  }
  
  /**
   * Obtiene resumen de disponibilidad por tipo de habitación
   * @param startDate Fecha inicio para consultar disponibilidad
   * @param endDate Fecha fin para consultar disponibilidad
   * @returns Resumen de disponibilidad por tipo de habitación
   */
  async getAvailabilitySummary(startDate: string, endDate: string) {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime())) {
        throw new BadRequestException(`Fecha de inicio inválida: ${startDate}`);
      }
      
      if (isNaN(end.getTime())) {
        throw new BadRequestException(`Fecha de fin inválida: ${endDate}`);
      }
      
      if (start > end) {
        throw new BadRequestException('La fecha de inicio debe ser anterior a la fecha de fin');
      }
      
      // Obtener todos los tipos de habitación con conteo de habitaciones
      const roomTypes = await this.prisma.roomType.findMany({
        include: {
          rooms: {
            select: {
              id: true,
            },
          },
        },
      });
      
      // Para cada tipo de habitación, contar cuántas están ocupadas en el rango
      const availability = await Promise.all(
        roomTypes.map(async (roomType) => {
          const roomIds = roomType.rooms.map(room => room.id);
          
          // Definir el filtro de fechas para reservas
          const dateFilter: DateRangeFilter = {
            OR: [
              // Elementos que comienzan en el rango
              {
                startDate: {
                  gte: start,
                  lte: end,
                },
              },
              // Elementos que terminan en el rango
              {
                endDate: {
                  gte: start,
                  lte: end,
                },
              },
              // Elementos que abarcan todo el rango
              {
                AND: [
                  { startDate: { lt: start } },
                  { endDate: { gt: end } },
                ],
              },
            ],
          };
          
          // Contar reservas que se solapan con el rango de fechas
          const bookedRooms = await this.prisma.booking.findMany({
            where: {
              roomId: {
                in: roomIds,
              },
              OR: [
                // Reservas que comienzan en el rango
                {
                  checkIn: {
                    gte: start,
                    lte: end,
                  },
                },
                // Reservas que terminan en el rango
                {
                  checkOut: {
                    gte: start,
                    lte: end,
                  },
                },
                // Reservas que abarcan todo el rango
                {
                  AND: [
                    { checkIn: { lt: start } },
                    { checkOut: { gt: end } },
                  ],
                },
              ],
              status: {
                in: [BookingStatus.CONFIRMED]
              },
            },
            select: {
              roomId: true,
            },
          });
          
          // Contar bloqueos que se solapan con el rango de fechas
          const blockedRooms = await this.prisma.roomBlock.findMany({
            where: {
              roomId: {
                in: roomIds,
              },
              OR: [
                // Bloqueos que comienzan en el rango
                {
                  startDate: {
                    gte: start,
                    lte: end,
                  },
                },
                // Bloqueos que terminan en el rango
                {
                  endDate: {
                    gte: start,
                    lte: end,
                  },
                },
                // Bloqueos que abarcan todo el rango
                {
                  AND: [
                    { startDate: { lt: start } },
                    { endDate: { gt: end } },
                  ],
                },
              ],
            },
            select: {
              roomId: true,
            },
          });
          
          // Combinar IDs de habitaciones ocupadas (reservadas o bloqueadas)
          const occupiedRoomIds = new Set([
            ...bookedRooms.map(booking => booking.roomId),
            ...blockedRooms.map(block => block.roomId)
          ]);
          
          const totalRooms = roomType.rooms.length;
          const occupiedRooms = occupiedRoomIds.size;
          const availableRooms = totalRooms - occupiedRooms;
          
          return {
            id: roomType.id,
            name: roomType.name,
            totalRooms,
            availableRooms,
            occupiedRooms
          };
        })
      );
      
      return availability;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        throw new BadRequestException(`Error de base de datos: ${error.message}`);
      }
      throw new InternalServerErrorException(`Error al obtener resumen de disponibilidad: ${error.message}`);
    }
  }
  
  /**
   * Crea un nuevo bloqueo de habitación (por mantenimiento u otros motivos)
   * @param dto Datos para crear el bloqueo de habitación
   * @param userId ID del usuario que crea el bloqueo
   * @returns El bloqueo de habitación creado
   */
  async createRoomBlock(dto: CreateRoomBlockDto, userId: string) {
    try {
      const { roomId, startDate, endDate, reason } = dto;
      
      // Validar fechas
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime())) {
        throw new BadRequestException(`Fecha de inicio inválida: ${startDate}`);
      }
      
      if (isNaN(end.getTime())) {
        throw new BadRequestException(`Fecha de fin inválida: ${endDate}`);
      }
      
      if (start > end) {
        throw new BadRequestException('La fecha de inicio debe ser anterior a la fecha de fin');
      }
      
      // Verificar que la habitación existe
      const room = await this.prisma.room.findUnique({
        where: { id: roomId },
      });
      
      if (!room) {
        throw new NotFoundException(`Habitación con ID ${roomId} no encontrada`);
      }
      
      // Verificar si hay reservas en ese período
      const existingBookings = await this.prisma.booking.findMany({
        where: {
          roomId,
          OR: [
            // Reservas que comienzan en el rango
            {
              checkIn: {
                gte: start,
                lte: end,
              },
            },
            // Reservas que terminan en el rango
            {
              checkOut: {
                gte: start,
                lte: end,
              },
            },
            // Reservas que abarcan todo el rango
            {
              AND: [
                { checkIn: { lt: start } },
                { checkOut: { gt: end } },
              ],
            },
          ],
          status: {
            in: [BookingStatus.CONFIRMED]
          },
        },
      });
      
      if (existingBookings.length > 0) {
        throw new BadRequestException('No se puede bloquear la habitación: hay reservas existentes durante ese período');
      }
      
      // Verificar si ya existe un bloqueo en ese período
      const existingBlocks = await this.prisma.roomBlock.findMany({
        where: {
          roomId,
          OR: [
            // Bloqueos que comienzan en el rango
            {
              startDate: {
                gte: start,
                lte: end,
              },
            },
            // Bloqueos que terminan en el rango
            {
              endDate: {
                gte: start,
                lte: end,
              },
            },
            // Bloqueos que abarcan todo el rango
            {
              AND: [
                { startDate: { lt: start } },
                { endDate: { gt: end } },
              ],
            },
          ],
        },
      });
      
      if (existingBlocks.length > 0) {
        throw new BadRequestException('Ya existe un bloqueo para esta habitación durante ese período');
      }
      
      // Crear el bloqueo
      return this.prisma.roomBlock.create({
        data: {
          roomId,
          startDate: start,
          endDate: end,
          reason: reason || 'Sin razón especificada', // Proporcionar un valor predeterminado
          createdBy: userId,
        },
      });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        throw new BadRequestException(`Error al crear bloqueo: ${error.message}`);
      }
      throw new InternalServerErrorException(`Error al crear bloqueo de habitación: ${error.message}`);
    }
  }
  
  /**
   * Elimina un bloqueo de habitación
   * @param id ID del bloqueo a eliminar
   * @returns El bloqueo eliminado
   */
  async removeRoomBlock(id: string) {
    try {
      const block = await this.prisma.roomBlock.findUnique({
        where: { id },
      });
      
      if (!block) {
        throw new NotFoundException(`Bloqueo con ID ${id} no encontrado`);
      }
      
      return this.prisma.roomBlock.delete({
        where: { id },
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        throw new BadRequestException(`Error al eliminar bloqueo: ${error.message}`);
      }
      throw new InternalServerErrorException(`Error al eliminar bloqueo de habitación: ${error.message}`);
    }
  }
  
  /**
   * Obtiene estadísticas de ocupación para el dashboard
   * @param startDate Fecha inicio para las estadísticas
   * @param endDate Fecha fin para las estadísticas
   * @returns Estadísticas de ocupación por día
   */
  async getOccupancyStats(startDate: string, endDate: string) {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime())) {
        throw new BadRequestException(`Fecha de inicio inválida: ${startDate}`);
      }
      
      if (isNaN(end.getTime())) {
        throw new BadRequestException(`Fecha de fin inválida: ${endDate}`);
      }
      
      if (start > end) {
        throw new BadRequestException('La fecha de inicio debe ser anterior a la fecha de fin');
      }
      
      // Obtener total de habitaciones
      const totalRooms = await this.prisma.room.count();
      
      // Preparar array para almacenar estadísticas por día
      const dateRange = this.getDatesBetween(start, end);
      const stats: Array<{
        date: string;
        totalRooms: number;
        occupiedRooms: number;
        blockedRooms: number;
        availableRooms: number;
        occupancyRate: number;
      }> = [];
      
      for (const date of dateRange) {
        // Contar habitaciones ocupadas (con reservas) para este día
        const bookedRooms = await this.prisma.booking.findMany({
          where: {
            checkIn: {
              lte: date,
            },
            checkOut: {
              gt: date,
            },
            status: {
              in: [BookingStatus.CONFIRMED]
            },
          },
          select: {
            roomId: true
          }
        });
        
        // Eliminamos posibles duplicados manualmente
        const uniqueBookedRoomIds = new Set(bookedRooms.map(booking => booking.roomId));
        const bookedRoomsCount = uniqueBookedRoomIds.size;
        
        // Contar habitaciones bloqueadas para este día
        const blockedRoomsItems = await this.prisma.roomBlock.findMany({
          where: {
            startDate: {
              lte: date,
            },
            endDate: {
              gt: date,
            },
          },
          select: {
            roomId: true
          }
        });
        
        // Eliminamos posibles duplicados manualmente
        const uniqueBlockedRoomIds = new Set(blockedRoomsItems.map(block => block.roomId));
        const blockedRoomsCount = uniqueBlockedRoomIds.size;
        
        // Calcular estadísticas
        const occupiedRooms = bookedRoomsCount + blockedRoomsCount;
        const availableRooms = totalRooms - occupiedRooms;
        const occupancyRate = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;
        
        stats.push({
          date: date.toISOString().split('T')[0],
          totalRooms,
          occupiedRooms,
          blockedRooms: blockedRoomsCount,
          availableRooms,
          occupancyRate: Math.round(occupancyRate * 10) / 10, // Redondear a 1 decimal
        });
      }
      
      return stats;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Error al obtener estadísticas de ocupación: ${error.message}`);
    }
  }
  
  /**
   * Obtiene llegadas y salidas programadas para una fecha específica
   * @param date Fecha para consultar llegadas y salidas
   * @returns Información de llegadas y salidas para la fecha especificada
   */
  async getArrivalsAndDepartures(date: string) {
    try {
      const targetDate = new Date(date);
      
      if (isNaN(targetDate.getTime())) {
        throw new BadRequestException(`Fecha inválida: ${date}`);
      }
      
      // Establecer la hora a 00:00 para comparar solo la fecha
      targetDate.setHours(0, 0, 0, 0);
      
      const nextDay = new Date(targetDate);
      nextDay.setDate(nextDay.getDate() + 1);
      
      // Buscar llegadas (check-ins) para este día
      const arrivals = await this.prisma.booking.findMany({
        where: {
          checkIn: {
            gte: targetDate,
            lt: nextDay,
          },
          status: {
            in: [BookingStatus.CONFIRMED]
          },
        },
        include: {
          guest: true,
          room: true,
        },
        orderBy: {
          checkIn: 'asc',
        },
      });
      
      // Buscar salidas (check-outs) para este día
      const departures = await this.prisma.booking.findMany({
        where: {
          checkOut: {
            gte: targetDate,
            lt: nextDay,
          },
          status: {
            in: [BookingStatus.CONFIRMED]
          },
        },
        include: {
          guest: true,
          room: true,
        },
        orderBy: {
          checkOut: 'asc',
        },
      });
      
      return {
        date: targetDate.toISOString().split('T')[0],
        arrivals,
        departures,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Error al obtener llegadas y salidas: ${error.message}`);
    }
  }
  
  /**
   * Función auxiliar para generar un array de fechas entre dos fechas
   * @param startDate Fecha de inicio
   * @param endDate Fecha de fin
   * @returns Array de fechas entre startDate y endDate (inclusive)
   */
  private getDatesBetween(startDate: Date, endDate: Date): Date[] {
    const dates: Date[] = [];
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      dates.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return dates;
  }
}