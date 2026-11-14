const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;
const DUMMY_HASH = bcrypt.hashSync('inventra-dummy-password', SALT_ROUNDS);

const hashPassword = (password) => bcrypt.hash(password, SALT_ROUNDS);

// Compara siempre contra un hash, incluso sin usuario, para igualar el tiempo de respuesta.
const verifyPassword = (password, hash) => bcrypt.compare(password, hash ?? DUMMY_HASH);

module.exports = { hashPassword, verifyPassword };
