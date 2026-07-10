// src/app.js
// Configura la aplicacion Express sin iniciar el puerto. Esto permite reutilizarla en pruebas.

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const companiesRoutes = require('./modules/companies/companies.routes');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const productsRoutes = require('./modules/products/products.routes');
const inventoryRoutes = require('./modules/inventory/inventory.routes');
const salesRoutes = require('./modules/sales/sales.routes');
const networkRoutes = require('./modules/network/network.routes');
const globalErrorHandler = require('./core/middlewares/errorHandler');

const app = express();

const isProduction = process.env.NODE_ENV === 'production';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Demasiadas peticiones desde esta IP, intenta de nuevo más tarde.',
  },
});

// Permite peticiones desde clientes externos como Bruno, SvelteKit o Tauri.
app.use(helmet());
app.use(limiter);
app.use(cors({
  origin: isProduction ? process.env.CORS_ORIGIN || false : true,
  credentials: true,
}));

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

// Convierte cuerpos JSON y formularios en objetos disponibles en req.body.
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Ruta simple para verificar que la API esta levantada.
app.get('/health', async (req, res) => {
  try {
    const prisma = require('./core/database/prisma');
    const companyCount = await prisma.company.count();
    const productCount = await prisma.product.count();
    const movementCount = await prisma.inventoryMovement.count();
    const saleCount = await prisma.sale.count();

    res.status(200).json({
      status: 'ok',
      message: 'Servidor de Inventra operando correctamente',
      diagnostics: {
        database: 'connected',
        companyCount,
        productCount,
        movementCount,
        saleCount,
      },
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Fallo al diagnosticar la API',
      diagnostics: {
        database: 'disconnected',
        error: error.message,
      },
    });
  }
});

// Rutas funcionales del backend.
app.use('/companies', companiesRoutes);
app.use('/auth', authRoutes);
app.use('/users', usersRoutes);
app.use('/products', productsRoutes);
app.use('/inventory', inventoryRoutes);
app.use('/sales', salesRoutes);
app.use('/network', networkRoutes);

// Respuesta clara para rutas que no existen.
app.use((req, res) => {
  res.status(404).json({
    status: 'fail',
    message: 'Ruta no encontrada',
  });
});

// El manejador global debe quedar al final para capturar errores de todos los modulos.
app.use(globalErrorHandler);

module.exports = app;
