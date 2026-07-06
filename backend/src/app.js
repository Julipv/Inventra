// src/app.js
// Configura la aplicacion Express sin iniciar el puerto. Esto permite reutilizarla en pruebas.

const express = require('express');
const cors = require('cors');

const companiesRoutes = require('./modules/companies/companies.routes');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const productsRoutes = require('./modules/products/products.routes');
const inventoryRoutes = require('./modules/inventory/inventory.routes');
const salesRoutes = require('./modules/sales/sales.routes');
const globalErrorHandler = require('./core/middlewares/errorHandler');

const app = express();

// Permite peticiones desde clientes externos como Bruno, SvelteKit o Tauri.
app.use(cors());

// Convierte cuerpos JSON y formularios en objetos disponibles en req.body.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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
