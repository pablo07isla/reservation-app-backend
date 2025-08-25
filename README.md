
# Backend – API de Gestión Hotelera

## Funcionalidades principales

- **API RESTful** para gestión de reservas, habitaciones, tarifas, huéspedes y usuarios.
- **Autenticación y autorización** basada en JWT y roles (admin, recepción).
- **Gestión de disponibilidad**: Endpoints para consultar y actualizar disponibilidad de habitaciones.
- **Gestión de pagos**: Registro y consulta de pagos asociados a reservas.
- **Carga y gestión de archivos**: Soporte para subir documentos e imágenes de huéspedes y habitaciones.
- **Reportes básicos**: Endpoints para reportes de ocupación y actividad.
- **Validación y seguridad**: Validación de datos, manejo centralizado de errores y protección contra ataques comunes.

## Tecnologías utilizadas

- **Node.js** + **TypeScript**
- **NestJS** – Framework modular y escalable para APIs.
- **Prisma ORM** – Acceso a base de datos PostgreSQL.
- **JWT** – Autenticación y control de sesiones.
- **Swagger** – Documentación automática de la API.
- **Jest** – Pruebas unitarias y e2e.

---

## Instalación y ejecución

```bash
npm install
npm run start:dev
```

El servidor se ejecuta por defecto en [http://localhost:3001](http://localhost:3001) (o el puerto configurado).

## Pruebas

```bash
# Pruebas unitarias
npm run test
# Pruebas end-to-end
npm run test:e2e
# Cobertura
npm run test:cov
```

## Despliegue

Se recomienda desplegar usando Railway, Fly.io o cualquier plataforma compatible con Node.js. Configura las variables de entorno necesarias para la base de datos y JWT.

---

## Licencia

MIT
