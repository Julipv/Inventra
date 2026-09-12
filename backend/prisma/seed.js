// prisma/seed.js
// Crea una empresa demo con productos, proveedor, cliente y un admin.
// Uso: node prisma/seed.js (despues de npm run prisma:migrate)

const bcrypt = require('bcrypt');
const prisma = require('../src/core/database/prisma');

const DEMO_COMPANY = process.env.SEED_COMPANY_NAME || 'Empresa Demo';
const DEMO_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@inventra.local';
const DEMO_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin12345';

async function main() {
  const existing = await prisma.company.findFirst();
  if (existing) {
    console.log(`Ya existe una empresa (${existing.name}). Seed omitido.`);
    console.log(`Si necesitas reiniciar, elimina manualmente las tablas y vuelve a correr.`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_ADMIN_PASSWORD, 10);

  const company = await prisma.company.create({ data: { name: DEMO_COMPANY } });

  const admin = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Administrador',
      email: DEMO_ADMIN_EMAIL,
      passwordHash,
      role: 'ADMIN',
    },
  });

  const cashier = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Cajero Demo',
      email: 'cajero@inventra.local',
      passwordHash: await bcrypt.hash('cajero12345', 10),
      role: 'CASHIER',
    },
  });

  const provider = await prisma.provider.create({
    data: {
      companyId: company.id,
      name: 'Distribuidora Demo',
      nit: '900123456-7',
      phone: '+57 300 000 0000',
      email: 'proveedor@demo.com',
    },
  });

  const customer = await prisma.customer.create({
    data: {
      companyId: company.id,
      name: 'Cliente Mostrador',
      idNumber: '12345678',
    },
  });

  const products = [
    { code: 'ARROZ-1KG', name: 'Arroz 1Kg', category: 'Granos', unit: 'PACK', price: 4500, quantity: 100 },
    { code: 'AZUCAR-1KG', name: 'Azucar 1Kg', category: 'Endulzantes', unit: 'PACK', price: 3800, quantity: 80 },
    { code: 'ACEITE-1L', name: 'Aceite 1L', category: 'Aceites', unit: 'UNIT', price: 12500, quantity: 50 },
    { code: 'CAFE-500G', name: 'Cafe 500g', category: 'Bebidas', unit: 'PACK', price: 9800, quantity: 40 },
    { code: 'PAN-TAJADO', name: 'Pan tajado', category: 'Panaderia', unit: 'UNIT', price: 6500, quantity: 30 },
  ];

  for (const p of products) {
    const product = await prisma.product.create({
      data: {
        companyId: company.id,
        providerId: provider.id,
        code: p.code,
        name: p.name,
        category: p.category,
        unit: p.unit,
        price: p.price,
      },
    });
    await prisma.inventoryStock.create({
      data: { companyId: company.id, productId: product.id, quantity: p.quantity },
    });
  }

  console.log('Seed completado:');
  console.log(`  Empresa: ${company.name}`);
  console.log(`  Admin:   ${admin.email} / ${DEMO_ADMIN_PASSWORD}`);
  console.log(`  Cajero:  ${cashier.email} / cajero12345`);
  console.log(`  Productos: ${products.length}`);
}

main()
  .catch((err) => {
    console.error('Error en seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
