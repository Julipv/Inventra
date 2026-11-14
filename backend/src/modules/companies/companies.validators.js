const { z } = require('zod');
const { nameField } = require('../../core/validation/fields');

const updateCompanySchema = z.object({ name: nameField });

module.exports = { updateCompanySchema };
