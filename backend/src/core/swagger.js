// Definición OpenAPI 3.0 de los endpoints publicos del backend.
// Alimenta Swagger UI en /docs y la descripción JSON en /docs.json.

const buildSpec = () => ({
  openapi: '3.0.3',
  info: {
    title: 'Ivystock API',
    version: '1.0.0',
    description: 'API del sistema de gestión de inventario y POS Ivystock (Master/Secundarias).',
  },
  servers: [
    { url: `http://localhost:${process.env.PORT || 3000}`, description: 'Local' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      nodeToken: { type: 'apiKey', in: 'header', name: 'X-Node-Token' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          status: { type: 'string' },
          message: { type: 'string' },
          code: { type: 'string' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: { email: { type: 'string' }, password: { type: 'string' } },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          status: { type: 'string' },
          data: {
            type: 'object',
            properties: {
              token: { type: 'string' },
              user: { $ref: '#/components/schemas/User' },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          companyId: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          role: { type: 'string', enum: ['ADMIN', 'SUPERVISOR', 'CASHIER', 'BILLETERA', 'WORKER'] },
          isActive: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Product: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          companyId: { type: 'string' },
          providerId: { type: 'string', nullable: true },
          name: { type: 'string' },
          code: { type: 'string' },
          category: { type: 'string', nullable: true },
          unit: { type: 'string', enum: ['UNIT', 'KG', 'BOX', 'PACK', 'BUNDLE'] },
          price: { type: 'number' },
          isActive: { type: 'boolean' },
        },
      },
      Sale: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          companyId: { type: 'string' },
          total: { type: 'number' },
          status: { type: 'string', enum: ['COMPLETED', 'VOIDED'] },
          paymentMethod: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        responses: { 200: { description: 'Operativo' } },
      },
    },
    '/auth/setup': {
      post: {
        summary: 'Crea empresa y administrador inicial (solo primera vez)',
        tags: ['Auth'],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object' } } },
        },
        responses: {
          201: { description: 'Empresa creada' },
          400: { description: 'Términos no aceptados (TERMS_REQUIRED)' },
          409: { description: 'Ya existe' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Inicio de sesión',
        tags: ['Auth'],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { 200: { description: 'Token devuelto', content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginResponse' } } } } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Usuario actual',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/products': {
      get: {
        summary: 'Lista productos',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
      post: {
        summary: 'Crea producto',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Creado' } },
      },
    },
    '/products/{id}': {
      patch: {
        summary: 'Actualiza producto (Admin/Supervisor)',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK' } },
      },
      delete: {
        summary: 'Desactiva producto (soft delete)',
        tags: ['Products'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 204: { description: 'Sin contenido' } },
      },
    },
    '/sales': {
      get: {
        summary: 'Lista ventas',
        tags: ['Sales'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
      post: {
        summary: 'Crea venta POS (idempotente)',
        tags: ['Sales'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Venta creada' } },
      },
    },
    '/sales/{id}': {
      get: {
        summary: 'Detalle de venta',
        tags: ['Sales'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/inventory/stock': {
      get: {
        summary: 'Stock actual',
        tags: ['Inventory'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/inventory/movement': {
      post: {
        summary: 'Crea movimiento de inventario',
        tags: ['Inventory'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'OK' } },
      },
    },
    '/inventory/movements/pending': {
      get: {
        summary: 'Movimientos pendientes de aprobación',
        tags: ['Inventory'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/network/nodes': {
      get: { summary: 'Lista nodos', tags: ['Network'], security: [{ bearerAuth: [] }] },
      post: { summary: 'Registra nodo', tags: ['Network'], security: [{ bearerAuth: [] }] },
    },
    '/network/sync/submit': {
      post: {
        summary: 'Sincroniza operaciones (nodo secundario)',
        tags: ['Network'],
        security: [{ nodeToken: [] }, { bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
  },
});

module.exports = { buildSpec };
