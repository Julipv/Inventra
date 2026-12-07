// Conexión SMTP. Separada del servicio para que las pruebas la reemplacen sin red.
const nodemailer = require('nodemailer');

const transport = {
  create: (settings, password) =>
    nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      // TLS: cifrado desde el inicio (465). STARTTLS: exige subir a cifrado tras conectar (587).
      secure: settings.security === 'TLS',
      requireTLS: settings.security === 'STARTTLS',
      auth: { user: settings.username, pass: password },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    }),
};

module.exports = transport;
