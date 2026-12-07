const { z } = require('zod');
const { nameField, blankToNull } = require('../../core/validation/fields');

const optionalText = (max) => blankToNull(z.string().trim().max(max).nullish());

const updateCompanySchema = z.object({
  name: nameField,
  nit: optionalText(30),
  address: optionalText(200),
  phone: optionalText(30),
  ivaResponsible: z.boolean().optional(),
  requireMovementApproval: z.boolean().optional(),
  salePrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,10}$/, 'El prefijo admite de 1 a 10 letras, números o guion').optional(),
  // ~300 KB de imagen: suficiente para un logo de comprobante.
  logo: blankToNull(
    z.string().max(400000, 'El logo es muy pesado: usa una imagen de menos de 300 KB')
      .regex(/^data:image\/(png|jpeg|webp);base64,/, 'El logo debe ser una imagen PNG, JPG o WEBP')
      .nullish(),
  ),
});

module.exports = { updateCompanySchema };
