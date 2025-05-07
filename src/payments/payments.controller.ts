import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Payment } from './types/payment.types';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Crear un nuevo pago
   */
  @Post()
  async create(@Body() createPaymentDto: CreatePaymentDto, @Request() req): Promise<Payment> {
    // Añadir el ID del usuario que realiza el pago (si no viene en el DTO)
    if (!createPaymentDto.createdBy && req.user?.userId) {
      createPaymentDto.createdBy = req.user.userId;
    }
    
    return this.paymentsService.create(createPaymentDto);
  }

  /**
   * Obtener todos los pagos
   */
  @Get()
  async findAll(): Promise<Payment[]> {
    return this.paymentsService.findAll();
  }

  /**
   * Obtener todos los pagos de una reserva específica
   */
  @Get('booking/:bookingId')
  async findAllByBookingId(@Param('bookingId') bookingId: string): Promise<Payment[]> {
    return this.paymentsService.findAllByBookingId(bookingId);
  }

  /**
   * Obtener un pago específico por su ID
   */
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<Payment> {
    return this.paymentsService.findOne(id);
  }

  /**
   * Actualizar un pago existente
   */
  @Patch(':id')
  async update(@Param('id') id: string, @Body() updatePaymentDto: UpdatePaymentDto): Promise<Payment> {
    return this.paymentsService.update(id, updatePaymentDto);
  }

  /**
   * Eliminar un pago
   */
  @Delete(':id')
  async remove(@Param('id') id: string): Promise<Payment> {
    return this.paymentsService.remove(id);
  }
}