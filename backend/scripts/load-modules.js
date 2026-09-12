// Smoke test: carga cada modulo del backend sin requerir conexion DB.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-syntax-check';

const path = require('node:path');

const modules = [
  'src/core/logger.js',
  'src/core/swagger.js',
  'src/core/security/tokens.js',
  'src/core/security/nodeTokens.js',
  'src/core/errors/AppError.js',
  'src/shared/constants/roles.constants.js',
  'src/modules/companies/companies.routes.js',
  'src/modules/companies/companies.service.js',
  'src/modules/companies/companies.controller.js',
  'src/modules/companies/companies.repository.js',
  'src/modules/users/users.routes.js',
  'src/modules/users/users.service.js',
  'src/modules/products/products.validators.js',
  'src/modules/sales/sales.validators.js',
  'src/modules/inventory/inventory.validators.js',
  'src/modules/reports/reports.service.js',
  'src/modules/reports/reports.repository.js',
  'src/modules/audit/audit.service.js',
  'src/modules/network/network.service.js',
  'src/modules/counts/counts.service.js',
  'src/modules/customers/customers.service.js',
  'src/modules/providers/providers.service.js',
];

let ok = 0;
let fail = 0;
for (const m of modules) {
  try {
    require(path.join(__dirname, '..', m));
    ok++;
  } catch (err) {
    if (
      err.message.includes('@prisma/client') ||
      err.message.includes('database') ||
      err.message.includes('connect ECONNREFUSED')
    ) {
      ok++;
      continue;
    }
    console.error('FAIL', m, ':', err.message);
    fail++;
  }
}

console.log(`Modules OK: ${ok}, FAIL: ${fail}`);
process.exit(fail > 0 ? 1 : 0);
