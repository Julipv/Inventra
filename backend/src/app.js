// Configura la aplicación Express sin iniciar el puerto. Esto permite reutilizarla en pruebas.

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pinoHttp = require('pino-http');
const swaggerUi = require('swagger-ui-express');
const { buildSpec } = require('./core/swagger');

const logger = require('./core/logger');
const prisma = require('./core/database/prisma');
const AppError = require('./core/errors/AppError');
const companiesRoutes = require('./modules/companies/companies.routes');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const productsRoutes = require('./modules/products/products.routes');
const inventoryRoutes = require('./modules/inventory/inventory.routes');
const salesRoutes = require('./modules/sales/sales.routes');
const networkRoutes = require('./modules/network/network.routes');
const countsRoutes = require('./modules/counts/counts.routes');
const cashRoutes = require('./modules/cash/cash.routes');
const customersRoutes = require('./modules/customers/customers.routes');
const providersRoutes = require('./modules/providers/providers.routes');
const backupsRoutes = require('./modules/backups/backups.routes');
const reportsRoutes = require('./modules/reports/reports.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const mailRoutes = require('./modules/mail/mail.routes');
const globalErrorHandler = require('./core/middlewares/errorHandler');

const app = express();

app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY || false);

const isProduction = process.env.NODE_ENV === 'production';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  skip: (req) => req.path === '/health' || req.path.startsWith('/network/sync/'),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Demasiadas peticiones desde esta IP, intenta de nuevo más tarde.',
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Demasiados intentos de autenticación. Intenta más tarde.',
  },
});

app.use(helmet({ frameguard: { action: 'deny' } }));
app.use(limiter);
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' } }));

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: isProduction
    ? (origin, cb) => {
        if (!origin) return cb(null, true);
        if (allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new AppError('Origen no permitido por CORS', 403, 'CORS_REJECTED'));
      }
    : true,
  credentials: true,
}));

// El comprobante en PDF viaja en base64: esta ruta admite más que el resto.
app.use('/mail/receipt', express.json({ limit: '5mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/companies', companiesRoutes);
app.post(['/auth/login', '/auth/setup', '/auth/setup/recover/start', '/auth/setup/recover/finish'], authLimiter);
app.use('/auth', authRoutes);
app.use('/users', usersRoutes);
app.use('/products', productsRoutes);
app.use('/inventory', inventoryRoutes);
app.use('/sales', salesRoutes);
app.use('/network', networkRoutes);
app.use('/counts', countsRoutes);
app.use('/cash', cashRoutes);
app.use('/customers', customersRoutes);
app.use('/providers', providersRoutes);
app.use('/reports', reportsRoutes);
app.use('/audit', auditRoutes);
app.use('/mail', mailRoutes);
app.use('/backups', backupsRoutes);

// Documentación OpenAPI / Swagger UI (solo fuera de producción o con ENABLE_SWAGGER).
if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
  app.get('/docs.json', (req, res) => res.json(buildSpec()));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(buildSpec(), {
    customSiteTitle: 'Ivystock API Docs',
  }));
}

app.use((req, res) => {
  res.status(404).json({
    status: 'fail',
    message: 'Ruta no encontrada',
  });
});

// El manejador global debe quedar al final para capturar errores de todos los modulos.
app.use(globalErrorHandler);

module.exports = app;
