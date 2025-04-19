// Script para inicializar la base de datos con datos de prueba
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  try {
    console.log('Iniciando script de inicialización de datos...');

    // Crear un usuario administrador
    const adminPassword = await bcrypt.hash('admin123', 10);
    const admin = await prisma.user.upsert({
      where: { email: 'admin@hotel.com' },
      update: {},
      create: {
        email: 'admin@hotel.com',
        name: 'Admin User',
        password: adminPassword,
        role: 'ADMIN',
      },
    });

    console.log(`Usuario administrador creado: ${admin.id}`);

    // Crear tarifas base
    const standardRate = await prisma.rate.create({
      data: {
        name: 'Tarifa Estándar',
        basePrice: 100.0,
        description: 'Tarifa base para todas las habitaciones',
        isActive: true,
      },
    });

    const deluxeRate = await prisma.rate.create({
      data: {
        name: 'Tarifa Deluxe',
        basePrice: 150.0,
        description: 'Tarifa para habitaciones de lujo',
        isActive: true,
      },
    });

    console.log('Tarifas base creadas');

    // Crear tipos de habitación
    const singleRoomType = await prisma.roomType.create({
      data: {
        name: 'Individual',
        description: 'Habitación con una cama individual',
        capacity: 1,
        baseRateId: standardRate.id,
      },
    });

    const doubleRoomType = await prisma.roomType.create({
      data: {
        name: 'Doble',
        description: 'Habitación con una cama doble o dos camas individuales',
        capacity: 2,
        baseRateId: standardRate.id,
      },
    });

    const suiteRoomType = await prisma.roomType.create({
      data: {
        name: 'Suite',
        description: 'Suite con dormitorio separado y sala de estar',
        capacity: 4,
        baseRateId: deluxeRate.id,
      },
    });

    console.log('Tipos de habitación creados');

    // Crear habitaciones
    let roomsCreated = 0;

    // Habitaciones individuales (101-105)
    for (let i = 1; i <= 5; i++) {
      await prisma.room.create({
        data: {
          number: `10${i}`,
          roomTypeId: singleRoomType.id,
          status: 'AVAILABLE',
          notes: `Habitación individual ${i} en la primera planta`,
        },
      });
      roomsCreated++;
    }

    // Habitaciones dobles (201-210)
    for (let i = 1; i <= 10; i++) {
      await prisma.room.create({
        data: {
          number: `20${i}`,
          roomTypeId: doubleRoomType.id,
          status: 'AVAILABLE',
          notes: `Habitación doble ${i} en la segunda planta`,
        },
      });
      roomsCreated++;
    }

    // Suites (301-305)
    for (let i = 1; i <= 5; i++) {
      await prisma.room.create({
        data: {
          number: `30${i}`,
          roomTypeId: suiteRoomType.id,
          status: 'AVAILABLE',
          notes: `Suite ${i} en la tercera planta`,
        },
      });
      roomsCreated++;
    }

    console.log(`${roomsCreated} habitaciones creadas`);
    console.log('Script de inicialización finalizado con éxito');
  } catch (error) {
    console.error('Error en el script de inicialización:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();