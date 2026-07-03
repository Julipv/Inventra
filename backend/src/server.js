// src/server.js

require('dotenv').config();
const express = require('express');
const cors = require('cors');

const productsRoutes = require('./modules/products/products.routes');
const inventoryRoutes = require('./modules/inventory/inventory.routes');
const globalErrorHandler = require('./core/middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Declaración de Rutas Operativas
app.use('/products', productsRoutes);
app.use('/inventory', inventoryRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// El manejador global de errores se ubica AL FINAL de toda la cadena
app.use(globalErrorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo de forma segura en el puerto ${PORT}`);
});

const authRoutes = require('./modules/auth/auth.routes');

// Bajo tus app.use anteriores
app.use('/auth', authRoutes);