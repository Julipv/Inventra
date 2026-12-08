// Envío de comprobantes por correo (opcional). La contraseña SMTP se guarda cifrada y nunca sale de aquí.
const AppError = require('../../core/errors/AppError');
const logger = require('../../core/logger');
const validate = require('../../core/validation/validate');
const secretBox = require('../../core/security/secretBox');
const repository = require('./mail.repository');
const transport = require('./mail.transport');
const { settingsSchema, testSchema, receiptSchema } = require('./mail.validators');

const NETWORK_ERRORS = ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'EAI_AGAIN'];

// Lo que ve el frontend: todo menos la contraseña.
const toPublic = (s) =>
  s && {
    enabled: s.enabled,
    host: s.host,
    port: s.port,
    security: s.security,
    username: s.username,
    fromAddress: s.fromAddress,
    fromName: s.fromName,
    hasPassword: Boolean(s.passwordEncrypted),
  };

const getStatus = async (companyId) => {
  const s = await repository.findSettings(companyId);
  return { enabled: Boolean(s?.enabled) };
};

const getSettings = async (companyId) => toPublic(await repository.findSettings(companyId));

const saveSettings = async (companyId, body) => {
  const { password, ...input } = validate(settingsSchema, body);
  // El usuario de Gmail/Outlook es el correo: si no se indica otro remitente, se usa ese.
  const data = { ...input, fromAddress: input.fromAddress ?? input.username };
  const current = await repository.findSettings(companyId);
  const passwordEncrypted = password ? secretBox.encrypt(password) : (current?.passwordEncrypted ?? null);
  if (data.enabled && !passwordEncrypted) {
    throw new AppError('Escribe la contraseña del correo para activarlo', 400, 'MAIL_PASSWORD_REQUIRED');
  }
  return toPublic(await repository.saveSettings(companyId, { ...data, passwordEncrypted }));
};

// Mensaje claro según la falla, sin repetir la respuesta cruda del servidor.
const PROVIDERS = [
  [/gmail|google/i, 'Gmail'],
  [/outlook|hotmail|live|office365/i, 'Outlook'],
  [/yahoo/i, 'Yahoo'],
];

const friendlyError = (error, settings) => {
  if (error.code === 'EAUTH' || error.responseCode === 535) {
    const provider = PROVIDERS.find(([pattern]) => pattern.test(settings.host))?.[1];
    return new AppError(
      provider
        ? `${provider} rechazó la contraseña. Necesita una contraseña de aplicación, no la contraseña normal del correo.`
        : 'El servidor de correo rechazó el correo o la contraseña. Revisa que estén bien escritos.',
      502,
      'MAIL_AUTH_FAILED',
    );
  }
  if (NETWORK_ERRORS.includes(error.code)) {
    return new AppError('No hay conexión con el servidor de correo. Revisa internet, el servidor y el puerto.', 502, 'MAIL_UNREACHABLE');
  }
  if (error.responseCode >= 500 && error.responseCode < 600) {
    return new AppError('El servidor de correo no aceptó el mensaje. Revisa que el correo del destinatario exista.', 502, 'MAIL_REJECTED');
  }
  return new AppError('No se pudo enviar el correo. Revisa la configuración en Empresa → Correo.', 502, 'MAIL_SEND_FAILED');
};

const deliver = async (companyId, message) => {
  const s = await repository.findSettings(companyId);
  if (!s?.enabled) throw new AppError('El envío de correos no está activado', 409, 'MAIL_DISABLED');
  const company = await repository.findCompany(companyId);
  const password = s.passwordEncrypted ? secretBox.decrypt(s.passwordEncrypted) : null;
  if (!password) {
    throw new AppError('Vuelve a escribir la contraseña del correo en Empresa → Correo', 409, 'MAIL_PASSWORD_UNREADABLE');
  }
  try {
    await transport.create(s, password).sendMail({
      from: { name: s.fromName || company?.name || 'Ivystock', address: s.fromAddress },
      ...message,
    });
  } catch (error) {
    logger.warn({ code: error.code, responseCode: error.responseCode }, 'No se pudo enviar un correo');
    throw friendlyError(error, s);
  }
};

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const sendTest = async (companyId, body) => {
  const settings = await repository.findSettings(companyId);
  const to = validate(testSchema, body ?? {}).to ?? settings?.fromAddress;
  if (!to) throw new AppError('Escribe a qué correo enviar la prueba', 400, 'VALIDATION_ERROR');
  const company = await repository.findCompany(companyId);
  await deliver(companyId, {
    to,
    subject: `Correo de prueba — ${company?.name ?? 'Ivystock'}`,
    text: 'Este es un correo de prueba de Ivystock. Si lo recibes, el envío de comprobantes está listo.',
  });
  return { to };
};

const saleNumber = (sale) => (sale.number != null ? `${sale.numberPrefix ?? 'V'}-${sale.number}` : sale.id.slice(0, 8).toUpperCase());

const sendReceipt = async (companyId, body, user) => {
  const { saleId, to, saveToCustomer, pdfBase64 } = validate(receiptSchema, body);
  const pdf = Buffer.from(pdfBase64, 'base64');
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new AppError('El comprobante adjunto no es un PDF válido', 400, 'INVALID_PDF');
  }
  const sale = await repository.findSale(companyId, saleId);
  if (!sale) throw new AppError('La venta no existe', 404, 'SALE_NOT_FOUND');

  let savedToCustomer = false;
  if (saveToCustomer && sale.customer && !sale.customer.email) {
    await repository.setCustomerEmail(sale.customer.id, to);
    savedToCustomer = true;
  }

  const company = await repository.findCompany(companyId);
  const companyName = company?.name ?? 'Ivystock';
  const number = saleNumber(sale);
  const greeting = sale.customer?.name ? `Hola, ${sale.customer.name}:` : 'Hola:';
  const lines = [`Te enviamos el comprobante de tu compra ${number} en ${companyName}. Va adjunto en PDF.`, 'Gracias por tu compra.'];
  const log = (status, error = null) =>
    repository.logEmail({ companyId, saleId: sale.id, recipient: to, status, error, sentById: user.id });

  try {
    await deliver(companyId, {
      to,
      subject: `Comprobante ${number} — ${companyName}`,
      text: [greeting, '', ...lines].join('\n'),
      html: `<p>${escapeHtml(greeting)}</p>${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}`,
      attachments: [{ filename: `Comprobante-${number}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
  } catch (error) {
    await log('FAILED', error.code ?? 'MAIL_SEND_FAILED');
    throw error;
  }
  await log('SENT');
  return { to, savedToCustomer };
};

module.exports = { getStatus, getSettings, saveSettings, sendTest, sendReceipt, deliver };
