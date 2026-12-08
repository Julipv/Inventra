// Cifrado de secretos guardados en la base (p. ej. la contraseña del correo) con AES-256-GCM.
// La llave se deriva del JWT_SECRET del servidor: la base sola no basta para leerlos.
// Si JWT_SECRET cambia, lo cifrado ya no se puede leer y hay que volver a escribirlo.
const crypto = require('crypto');
const { getJwtSecret } = require('./tokens');

const VERSION = 'v1';

const key = (salt = 'ivystock') => Buffer.from(crypto.hkdfSync('sha256', getJwtSecret(), salt, 'secret-box', 32));
// Lo cifrado antes del cambio de nombre usa la llave con el nombre anterior del programa.
const LEGACY_SALT = 'inventra';

const encrypt = (plain) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data].map((part) => (typeof part === 'string' ? part : part.toString('base64'))).join(':');
};

// Devuelve null si el texto no se puede descifrar (llave distinta o dato alterado).
const decrypt = (sealed) => open(sealed, key()) ?? open(sealed, key(LEGACY_SALT));

const open = (sealed, k) => {
  try {
    const [version, iv, tag, data] = String(sealed).split(':');
    if (version !== VERSION) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
};

module.exports = { encrypt, decrypt };
