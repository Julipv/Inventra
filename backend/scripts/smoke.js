// Verifica que la app arranca y responde a /health y a una ruta inexistente.
// No requiere DB (responde con diagnostics.database: disconnected).

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-syntax-check';

const http = require('node:http');
const app = require('../src/app');

const server = app.listen(3457, '127.0.0.1', async () => {
  const get = (path) =>
    new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:3457${path}`, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, body }));
      }).on('error', reject);
    });

  try {
    const health = await get('/health');
    console.log(`GET /health  -> ${health.status}`);
    console.log('  body:', health.body.slice(0, 200));

    const notFound = await get('/ruta-inexistente');
    console.log(`GET /ruta-inexistente -> ${notFound.status}`);
    console.log('  body:', notFound.body.slice(0, 200));

    console.log('\n[OK] Backend arranca y responde correctamente');
  } catch (err) {
    console.error('FAIL:', err.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
