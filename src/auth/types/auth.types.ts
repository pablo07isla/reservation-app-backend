/* eslint-disable prettier/prettier */
import { User } from '@prisma/client';

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export interface LoginResponse {
  access_token: string;
  user: Omit<User, 'password'>;
}

export interface AuthUser extends Omit<User, 'password'> {}
