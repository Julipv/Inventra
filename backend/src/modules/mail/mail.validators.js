const { z } = require('zod');
const { emailField, blankToNull } = require('../../core/validation/fields');

// Un comprobante en PDF pesa unos KB; con logo grande, algunos cientos. 4 MB en base64 sobra.
const MAX_PDF_BASE64 = 4 * 1024 * 1024;

const settingsSchema = z.object({
  enabled: z.boolean(),
  host: z.string().trim().min(3).max(200).regex(/^[a-zA-Z0-9.-]+$/, 'Escribe solo el nombre del servidor, por ejemplo smtp.gmail.com'),
  port: z.coerce.number().int().min(1).max(65535),
  security: z.enum(['TLS', 'STARTTLS']),
  username: z.string().trim().min(1).max(200),
  // Vacía o ausente: se conserva la contraseña guardada.
  password: z.string().max(200).optional(),
  // Remitente: por defecto el mismo correo de la cuenta, con el nombre de la empresa.
  fromAddress: blankToNull(emailField.nullish()),
  fromName: blankToNull(z.string().trim().max(120).nullish()),
});

// Sin destinatario, la prueba va al mismo correo del negocio.
const testSchema = z.object({ to: blankToNull(emailField.nullish()) });

const receiptSchema = z.object({
  saleId: z.string().trim().min(1).max(64),
  to: emailField,
  // Guardar este correo en el cliente de la venta si aún no tiene uno.
  saveToCustomer: z.boolean().default(false),
  pdfBase64: z.string().min(16).max(MAX_PDF_BASE64, 'El PDF es demasiado grande para enviarlo por correo'),
});

module.exports = { settingsSchema, testSchema, receiptSchema };
