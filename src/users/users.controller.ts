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
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto, UpdateUserDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Role, User } from '@prisma/client';
import { JwtPayload } from '../auth/types/auth.types';
import { User as UserDecorator } from '../auth/decorators/user.decorator';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Crear un nuevo usuario' })
  @ApiResponse({ status: 201, description: 'Usuario creado correctamente' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  async create(@Body() createUserDto: CreateUserDto, @UserDecorator() user: JwtPayload) {
    // Solo usuarios ADMIN pueden crear otros usuarios
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('No tienes permisos para crear usuarios');
    }
    
    return this.usersService.create(createUserDto);
  }

  @Get()
  @ApiOperation({ summary: 'Obtener todos los usuarios' })
  @ApiResponse({ status: 200, description: 'Lista de usuarios recuperada correctamente' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  async findAll(@UserDecorator() user: JwtPayload) {
    // Solo administradores pueden ver todos los usuarios
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('No tienes permisos para ver todos los usuarios');
    }
    
    return this.usersService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un usuario por ID' })
  @ApiResponse({ status: 200, description: 'Usuario recuperado correctamente' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  async findOne(@Param('id') id: string, @UserDecorator() user: JwtPayload) {
    // Los usuarios pueden ver su propia información o los administradores pueden ver cualquier usuario
    if (user.role !== Role.ADMIN && user.userId !== id) {
      throw new ForbiddenException('Solo puedes ver tu propia información de usuario');
    }
    
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar un usuario' })
  @ApiResponse({ status: 200, description: 'Usuario actualizado correctamente' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  async update(
    @Param('id') id: string, 
    @Body() updateUserDto: UpdateUserDto,
    @UserDecorator() user: JwtPayload
  ) {
    // Los usuarios pueden actualizar su propia información
    // Los administradores pueden actualizar cualquier usuario
    // PERO un usuario normal no puede cambiar su propio rol a ADMIN
    if (user.role !== Role.ADMIN && user.userId !== id) {
      throw new ForbiddenException('Solo puedes actualizar tu propia información de usuario');
    }

    if (user.role !== Role.ADMIN && updateUserDto.role === Role.ADMIN) {
      throw new ForbiddenException('No puedes asignarte el rol de administrador');
    }

    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar un usuario' })
  @ApiResponse({ status: 200, description: 'Usuario eliminado correctamente' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  async remove(@Param('id') id: string, @UserDecorator() user: JwtPayload) {
    // Solo administradores pueden eliminar usuarios
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('No tienes permisos para eliminar usuarios');
    }
    
    return this.usersService.remove(id, user.userId);
  }
}
