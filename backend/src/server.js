require('dotenv').config();

const express = require('express');
const cors = require('cors');

const productsRoutes = require('./modules/products/products.routes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',np
  });
});

app.use('/products', productsRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});

const inventoryRoutes = require('./modules/inventory/inventory.routes');
app.use('/inventory', inventoryRoutes);