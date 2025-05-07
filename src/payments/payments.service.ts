import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { Prisma, Payment as PrismaPayment } from '@prisma/client';
import { Payment } from './types/payment.types';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Converts a Prisma Payment (which may have null values) to our Payment interface (with undefined values)
   */
  private mapPrismaPaymentToPayment(prismaPayment: PrismaPayment & { booking?: any }): Payment {
    return {
      ...prismaPayment,
      notes: prismaPayment.notes ?? undefined,
      createdBy: prismaPayment.createdBy ?? undefined,
    };
  }

  /**
   * Maps an array of Prisma Payment entities to our Payment interface type
   */
  private mapPrismaPaymentsToPayments(prismaPayments: (PrismaPayment & { booking?: any })[]): Payment[] {
    return prismaPayments.map(payment => this.mapPrismaPaymentToPayment(payment));
  }

  /**
   * Crea un nuevo pago y actualiza el balance de la reserva
   */
  async create(createPaymentDto: CreatePaymentDto): Promise<Payment> {
    this.logger.log(`Creando pago para reserva: ${createPaymentDto.bookingId}`);
    
    // Verificar que la reserva existe
    const booking = await this.prisma.booking.findUnique({
      where: { id: createPaymentDto.bookingId },
    });

    if (!booking) {
      throw new NotFoundException(`Reserva con ID ${createPaymentDto.bookingId} no encontrada`);
    }

    // Verificar que el monto no excede el balance pendiente
    if (createPaymentDto.amount > booking.balance) {
      throw new BadRequestException(
        `El monto del pago (${createPaymentDto.amount}) no puede exceder el balance pendiente (${booking.balance})`
      );
    }

    try {
      // Calcular el nuevo balance
      const newBalance = Math.max(0, booking.balance - createPaymentDto.amount);

      // Usar una transacción para garantizar que tanto el pago como la actualización del balance ocurren juntos
      const result = await this.prisma.$transaction(async (prisma) => {
        // Crear el pago
        const payment = await prisma.payment.create({
          data: {
            amount: createPaymentDto.amount,
            method: createPaymentDto.method,
            notes: createPaymentDto.notes,
            createdBy: createPaymentDto.createdBy,
            booking: { connect: { id: createPaymentDto.bookingId } },
          },
        });

        // Actualizar el balance de la reserva
        await prisma.booking.update({
          where: { id: createPaymentDto.bookingId },
          data: { balance: newBalance },
        });

        return payment;
      });
      
      return this.mapPrismaPaymentToPayment(result);
    } catch (error) {
      this.logger.error(`Error al crear pago: ${error.message}`, error.stack);
      throw new BadRequestException(`Error al crear pago: ${error.message}`);
    }
  }

  /**
   * Encuentra todos los pagos
   */
  async findAll(): Promise<Payment[]> {
    const payments = await this.prisma.payment.findMany({
      include: {
        booking: true,
      },
    });
    
    return this.mapPrismaPaymentsToPayments(payments);
  }

  /**
   * Encuentra todos los pagos de una reserva específica
   */
  async findAllByBookingId(bookingId: string): Promise<Payment[]> {
    // Verificar que la reserva existe
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException(`Reserva con ID ${bookingId} no encontrada`);
    }

    const payments = await this.prisma.payment.findMany({
      where: { bookingId },
      orderBy: { createdAt: 'desc' },
    });
    
    return this.mapPrismaPaymentsToPayments(payments);
  }

  /**
   * Encuentra un pago por su ID
   */
  async findOne(id: string): Promise<Payment> {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        booking: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Pago con ID ${id} no encontrado`);
    }

    return this.mapPrismaPaymentToPayment(payment);
  }

  /**
   * Actualiza un pago existente
   */
  async update(id: string, updatePaymentDto: UpdatePaymentDto): Promise<Payment> {
    // Verificar que el pago existe
    const existingPayment = await this.findOne(id);
    
    // Si se intenta cambiar la reserva, verificar que existe
    if (updatePaymentDto.bookingId && updatePaymentDto.bookingId !== existingPayment.bookingId) {
      const booking = await this.prisma.booking.findUnique({
        where: { id: updatePaymentDto.bookingId },
      });

      if (!booking) {
        throw new NotFoundException(`Reserva con ID ${updatePaymentDto.bookingId} no encontrada`);
      }
    }

    // Si se intenta cambiar el monto, recalcular el balance
    if (updatePaymentDto.amount && updatePaymentDto.amount !== existingPayment.amount) {
      const booking = await this.prisma.booking.findUnique({
        where: { id: existingPayment.bookingId },
      });

      if (!booking) {
        throw new NotFoundException(`Reserva asociada con ID ${existingPayment.bookingId} no encontrada`);
      }

      // Calcular la diferencia de balance
      const balanceDiff = existingPayment.amount - updatePaymentDto.amount;
      const newBalance = booking.balance + balanceDiff;

      // Verificar que el nuevo balance no sea negativo
      if (newBalance < 0) {
        throw new BadRequestException(
          `No se puede reducir el monto del pago a ${updatePaymentDto.amount} porque excedería el balance pendiente`
        );
      }

      // Actualizar el balance de la reserva
      await this.prisma.booking.update({
        where: { id: existingPayment.bookingId },
        data: { balance: newBalance },
      });
    }

    try {
      const updated = await this.prisma.payment.update({
        where: { id },
        data: {
          amount: updatePaymentDto.amount,
          method: updatePaymentDto.method,
          notes: updatePaymentDto.notes,
          // El campo bookingId y createdBy normalmente no deberían actualizarse
          // pero permitimos la posibilidad si es necesario
        },
      });
      
      return this.mapPrismaPaymentToPayment(updated);
    } catch (error) {
      this.logger.error(`Error al actualizar pago: ${error.message}`, error.stack);
      throw new BadRequestException(`Error al actualizar pago: ${error.message}`);
    }
  }

  /**
   * Elimina un pago y actualiza el balance de la reserva
   */
  async remove(id: string): Promise<Payment> {
    // Verificar que el pago existe
    const payment = await this.findOne(id);
    
    try {
      // Usar una transacción para garantizar que tanto la eliminación del pago como la actualización del balance ocurren juntos
      const result = await this.prisma.$transaction(async (prisma) => {
        // Obtener la reserva asociada al pago
        const booking = await prisma.booking.findUnique({
          where: { id: payment.bookingId },
        });

        if (!booking) {
          throw new NotFoundException(`Reserva asociada con ID ${payment.bookingId} no encontrada`);
        }

        // Actualizar el balance de la reserva (devolver el monto del pago al balance)
        await prisma.booking.update({
          where: { id: payment.bookingId },
          data: { balance: booking.balance + payment.amount },
        });

        // Eliminar el pago
        return prisma.payment.delete({
          where: { id },
        });
      });
      
      return this.mapPrismaPaymentToPayment(result);
    } catch (error) {
      this.logger.error(`Error al eliminar pago: ${error.message}`, error.stack);
      throw new BadRequestException(`Error al eliminar pago: ${error.message}`);
    }
  }
}