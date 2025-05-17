import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiProperty({ description: 'El nombre completo del usuario' })
  @IsOptional()
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  name?: string;

  @ApiProperty({ description: 'El email del usuario, debe ser único' })
  @IsOptional()
  @IsEmail({}, { message: 'El email no es válido' })
  email?: string;

  @ApiProperty({ description: 'La contraseña del usuario, mínimo 6 caracteres' })
  @IsOptional()
  @IsString({ message: 'La contraseña debe ser una cadena de texto' })
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password?: string;

  @ApiProperty({ enum: Role, description: 'El rol del usuario' })
  @IsOptional()
  @IsEnum(Role, { message: 'El rol debe ser ADMIN o RECEPTIONIST' })
  role?: Role;
}
