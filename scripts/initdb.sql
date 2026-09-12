-- Script de inicializacion ejecutado por la imagen de postgres solo en el primer arranque.
-- Crea las extensiones que Prisma espera (uuid-ossp no es necesario porque Prisma genera UUIDs en JS).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
