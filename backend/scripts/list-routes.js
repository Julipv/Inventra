// scripts: lista todas las rutas registradas en la app (debug)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const app = require('../src/app');
const seen = new Set();

function walk(stack, prefix) {
  if (!stack) return;
  for (const layer of stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods).map((m) => m.toUpperCase()).join(',');
      seen.add(`${methods} ${prefix}${layer.route.path}`);
    } else if (layer.handle && layer.handle.stack) {
      walk(layer.handle.stack, prefix);
    }
  }
}

walk(app._router ? app._router.stack : [], '');

const out = [...seen].sort();
console.log(`ROUTES_TOTAL: ${out.length}`);
for (const r of out) console.log(' ', r);
