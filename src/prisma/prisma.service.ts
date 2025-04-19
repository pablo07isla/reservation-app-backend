/* eslint-disable prettier/prettier */
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient, User } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient<{
    log: Array<'query' | 'info' | 'warn' | 'error'>;
  }>
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      log: ['query', 'info', 'warn', 'error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  // Helper method for type safety
  async createUser(
    data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<User> {
    return this.user.create({
      data,
    });
  }

  // Helper method for finding user
  async findUserByEmail(email: string): Promise<User | null> {
    return this.user.findUnique({
      where: { email },
    });
  }
}
