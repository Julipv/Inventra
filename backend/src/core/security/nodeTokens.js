// Utilidades para emitir y validar tokens de autenticación de nodos (cajas secundarias).
// A diferencia de las contraseñas de usuario, estos tokens son secretos de alta entropia
// generados por el servidor, por lo que un hash SHA-256 determinista es suficiente para
// buscarlos directamente en la base de datos (el mismo patron que usan las API keys de
// GitHub o Stripe) sin necesitar el costo de bcrypt.

const crypto = require('crypto');

const TOKEN_PREFIX = 'nsk_';
const TOKEN_BYTES = 32;

const generateNodeToken = () => {
  const token = `${TOKEN_PREFIX}${crypto.randomBytes(TOKEN_BYTES).toString('base64url')}`;
  return { token, tokenHash: hashNodeToken(token) };
};

const hashNodeToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

module.exports = {
  generateNodeToken,
  hashNodeToken,
};
