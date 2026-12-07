// prisma/seed.js
// Crea una empresa demo con datos realistas de un supermercado colombiano.

const { hashPassword } = require('../src/core/security/passwords');
const prisma = require('../src/core/database/prisma');

const DEMO_COMPANY = process.env.SEED_COMPANY_NAME || 'Tienda La Esquina S.A.S';
const DEMO_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@laesquina.local';
const DEMO_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin12345';
const RESET = process.argv.includes('--reset');

async function main() {
  if (RESET && process.env.NODE_ENV === 'production') {
    console.error('--reset no permitido en produccion');
    process.exit(1);
  }
  const existing = await prisma.company.findFirst();
  if (existing && !RESET) {
    console.log(`Ya existe la empresa "${existing.name}". Nada que hacer (usa --reset para borrar y resembrar).`);
    return;
  }
  if (existing) {
    console.log(`Reiniciando empresa "${existing.name}"...`);
    await prisma.syncDiscrepancy.deleteMany({ where: { companyId: existing.id } });
    await prisma.saleItem.deleteMany({ where: { sale: { companyId: existing.id } } });
    await prisma.inventoryMovement.deleteMany({ where: { companyId: existing.id } });
    await prisma.sale.deleteMany({ where: { companyId: existing.id } });
    await prisma.physicalCountItem.deleteMany({ where: { physicalCount: { companyId: existing.id } } });
    await prisma.physicalCount.deleteMany({ where: { companyId: existing.id } });
    await prisma.inventoryStock.deleteMany({ where: { companyId: existing.id } });
    await prisma.product.deleteMany({ where: { companyId: existing.id } });
    await prisma.customer.deleteMany({ where: { companyId: existing.id } });
    await prisma.provider.deleteMany({ where: { companyId: existing.id } });
    await prisma.syncQueueEntry.deleteMany({ where: { companyId: existing.id } });
    await prisma.node.deleteMany({ where: { companyId: existing.id } });
    await prisma.user.deleteMany({ where: { companyId: existing.id } });
    await prisma.company.delete({ where: { id: existing.id } });
  }

  const passwordHash = await hashPassword(DEMO_ADMIN_PASSWORD);

  const company = await prisma.company.create({ data: { name: DEMO_COMPANY } });
  console.log(`Empresa: ${company.name}`);

  const admin = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Carlos Martinez',
      username: 'admin',
      email: DEMO_ADMIN_EMAIL,
      passwordHash,
      role: 'ADMIN',
    },
  });

  const supervisor = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Ana Lopez',
      username: 'ana.lopez',
      email: 'ana.lopez@laesquina.local',
      passwordHash: await hashPassword('supervisor123'),
      role: 'SUPERVISOR',
    },
  });

  const cajero1 = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Pedro Ramirez',
      username: 'pedro.ramirez',
      email: 'pedro.ramirez@laesquina.local',
      passwordHash: await hashPassword('cajero12345'),
      role: 'CASHIER',
    },
  });

  const cajero2 = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Lucia Gomez',
      username: 'lucia.gomez',
      email: 'lucia.gomez@laesquina.local',
      passwordHash: await hashPassword('cajero12345'),
      role: 'CASHIER',
    },
  });

  console.log('Usuarios creados:');
  console.log(`  Admin:      ${admin.username} / ${DEMO_ADMIN_PASSWORD}`);
  console.log(`  Supervisor: ${supervisor.username} / supervisor123`);
  console.log(`  Cajero 1:   ${cajero1.username} / cajero12345`);
  console.log(`  Cajero 2:   ${cajero2.username} / cajero12345`);

  const proveedores = await Promise.all([
    prisma.provider.create({
      data: {
        companyId: company.id,
        name: 'Distribuidora El Carmen',
        nit: '900000001-0',
        phone: '+57 601 000 0001',
        email: 'pedidos@elcarmen.example',
      },
    }),
    prisma.provider.create({
      data: {
        companyId: company.id,
        name: 'Cervecería del Valle (ficticia)',
        nit: '900000002-0',
        phone: '+57 601 000 0002',
        email: 'ventas@cerveceria.example',
      },
    }),
    prisma.provider.create({
      data: {
        companyId: company.id,
        name: 'Gaseosas La Montaña (ficticia)',
        nit: '900000003-0',
        phone: '+57 604 000 0003',
        email: 'contacto@gaseosas.example',
      },
    }),
  ]);

  const clientes = await Promise.all([
    prisma.customer.create({
      data: {
        companyId: company.id,
        name: 'Cliente Mostrador',
      },
    }),
    prisma.customer.create({
      data: {
        companyId: company.id,
        name: 'Maria Fernanda Restrepo',
        idNumber: '1.000.000.001',
        phone: '+57 300 000 0001',
        email: 'mafe.restrepo@example.com',
      },
    }),
    prisma.customer.create({
      data: {
        companyId: company.id,
        name: 'Jose Eduardo Vargas',
        idNumber: '1.000.000.002',
        phone: '+57 300 000 0002',
      },
    }),
  ]);

  const productos = [
    { code: '7702001001234', name: 'Coca-Cola 1.5L', category: 'Bebidas', unit: 'UNIT', price: 6500, taxRate: 19, quantity: 48, provider: proveedores[2] },
    { code: '7702001004567', name: 'Agua Cristal 600ml', category: 'Bebidas', unit: 'UNIT', price: 2200, taxRate: 19, quantity: 120, provider: proveedores[2] },
    { code: '7702001007890', name: 'Gaseosa Manzana 1.5L', category: 'Bebidas', unit: 'UNIT', price: 5800, taxRate: 19, quantity: 36, provider: proveedores[2] },
    { code: '7702001010011', name: 'Poker Cerveza 330ml', category: 'Bebidas alcoholicas', unit: 'UNIT', price: 3500, taxRate: 19, quantity: 72, provider: proveedores[1] },
    { code: '7702001010028', name: 'Aguila Light 330ml', category: 'Bebidas alcoholicas', unit: 'UNIT', price: 3200, taxRate: 19, quantity: 60, provider: proveedores[1] },

    { code: '7702002001234', name: 'Arroz Diana 1Kg', category: 'Granos', unit: 'PACK', price: 4800, taxRate: 0, quantity: 85, provider: proveedores[0] },
    { code: '7702002001241', name: 'Arroz Roa 1Kg', category: 'Granos', unit: 'PACK', price: 4600, taxRate: 0, quantity: 70, provider: proveedores[0] },
    { code: '7702002005678', name: 'Frijol Rojo 500g', category: 'Granos', unit: 'PACK', price: 5500, taxRate: 19, quantity: 40, provider: proveedores[0] },
    { code: '7702002007890', name: 'Lenteja 500g', category: 'Granos', unit: 'PACK', price: 4200, taxRate: 19, quantity: 35, provider: proveedores[0] },

    { code: '7702003001234', name: 'Aceite Girasol 1L', category: 'Aceites', unit: 'UNIT', price: 13500, taxRate: 19, quantity: 30, provider: proveedores[0] },
    { code: '7702003005678', name: 'Aceite de Oliva 500ml', category: 'Aceites', unit: 'UNIT', price: 28900, taxRate: 19, quantity: 12, provider: proveedores[0] },

    { code: '7702004001234', name: 'Azucar Manuelita 1Kg', category: 'Endulzantes', unit: 'PACK', price: 4200, taxRate: 5, quantity: 95, provider: proveedores[0] },
    { code: '7702004005678', name: 'Panela Cuadrada 500g', category: 'Endulzantes', unit: 'PACK', price: 3500, taxRate: 0, quantity: 60, provider: proveedores[0] },
    { code: '7702004007890', name: 'Miel de Abejas 250g', category: 'Endulzantes', unit: 'UNIT', price: 18500, taxRate: 19, quantity: 8, provider: proveedores[0] },

    { code: '7702005001234', name: 'Cafe Aguila Roja 500g', category: 'Cafe', unit: 'PACK', price: 12800, taxRate: 5, quantity: 25, provider: proveedores[0] },
    { code: '7702005005678', name: 'Cafe Colcafe 250g', category: 'Cafe', unit: 'PACK', price: 9500, taxRate: 5, quantity: 32, provider: proveedores[0] },
    { code: '7702005007890', name: 'Chocolate Luker 500g', category: 'Cafe', unit: 'PACK', price: 11200, taxRate: 5, quantity: 18, provider: proveedores[0] },

    { code: '7702006001234', name: 'Leche Alpina 1L', category: 'Lacteos', unit: 'UNIT', price: 4800, taxRate: 0, quantity: 45, provider: proveedores[0] },
    { code: '7702006005678', name: 'Yogurt Alpina Fresa 200ml', category: 'Lacteos', unit: 'UNIT', price: 2500, taxRate: 19, quantity: 30, provider: proveedores[0] },
    { code: '7702006007890', name: 'Queso Campesino 250g', category: 'Lacteos', unit: 'PACK', price: 8500, taxRate: 19, quantity: 15, provider: proveedores[0] },

    { code: '7702007001234', name: 'Pan Bimbo Tajado', category: 'Panaderia', unit: 'UNIT', price: 7200, taxRate: 19, quantity: 22, provider: proveedores[0] },
    { code: '7702007005678', name: 'Arepas de Maiz 5und', category: 'Panaderia', unit: 'PACK', price: 5500, taxRate: 19, quantity: 28, provider: proveedores[0] },

    { code: '7702008001234', name: 'Huevos Rojos AA 12und', category: 'Huevos', unit: 'PACK', price: 14500, taxRate: 0, quantity: 24, provider: proveedores[0] },

    { code: '7702009001234', name: 'Papel Higienico Familia 4und', category: 'Aseo personal', unit: 'PACK', price: 12800, taxRate: 19, quantity: 35, provider: proveedores[0] },
    { code: '7702009005678', name: 'Jabon Dove 100g', category: 'Aseo personal', unit: 'UNIT', price: 4500, taxRate: 19, quantity: 40, provider: proveedores[0] },
    { code: '7702009007890', name: 'Shampoo Head & Shoulders 400ml', category: 'Aseo personal', unit: 'UNIT', price: 18900, taxRate: 19, quantity: 12, provider: proveedores[0] },

    { code: '7702010001234', name: 'Detergente Fab 1Kg', category: 'Aseo hogar', unit: 'PACK', price: 11500, taxRate: 19, quantity: 20, provider: proveedores[0] },
    { code: '7702010005678', name: 'Cloro Blanco 1L', category: 'Aseo hogar', unit: 'UNIT', price: 5800, taxRate: 19, quantity: 26, provider: proveedores[0] },
  ];

  let productosCreados = 0;
  for (const p of productos) {
    const product = await prisma.product.create({
      data: {
        companyId: company.id,
        providerId: p.provider.id,
        code: p.code,
        name: p.name,
        category: p.category,
        unit: p.unit,
        price: p.price,
        taxRate: p.taxRate,
      },
    });
    await prisma.inventoryStock.create({
      data: { companyId: company.id, productId: product.id, quantity: p.quantity },
    });
    productosCreados++;
  }

  console.log(`\nProductos creados: ${productosCreados}`);
  console.log(`Proveedores:      ${proveedores.length}`);
  console.log(`Clientes:         ${clientes.length}`);

  console.log('\n[OK] Seed completado. Inventra listo para operar.');
}

main()
  .catch((err) => {
    console.error('Error en seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
