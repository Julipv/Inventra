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
});

module.exports = { updateCompanySchema };
